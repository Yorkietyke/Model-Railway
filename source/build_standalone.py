#!/usr/bin/env python3
"""Rebuild the single-file simulator (../Model_Railway_Sim.html) from source/.

The standalone build inlines styles.css, three.min.js and the ES modules into
index.html so the simulator can be opened directly from disk without a local
web server.
"""

import base64
import hashlib
import re
from pathlib import Path

SOURCE = Path(__file__).resolve().parent
OUTPUT = SOURCE.parent / "Model_Railway_Sim.html"
MODULES = [
    "track.js", "audio.js", "trains.js", "router.js", "timetable.js",
    "rs_core.js", "rs_steam.js", "rs_lner.js", "rs_diesel47.js",
    "rs_dieselbr.js", "rs_coach.js", "rollingstock.js", "scenery_models.js",
    "room_furniture.js", "renderer3d.js", "main.js",
]


def _csp_sha256(content: str) -> str:
    digest = hashlib.sha256(content.encode("utf-8")).digest()
    return f"'sha256-{base64.b64encode(digest).decode('ascii')}'"


def inline_modules() -> str:
    chunks = []
    for name in MODULES:
        lines = []
        for line in (SOURCE / name).read_text().splitlines():
            stripped = line.strip()
            if stripped.startswith("import "):
                continue
            if stripped.startswith("export "):
                line = line.replace("export ", "", 1)
            lines.append(line)
        chunks.append(f"// --- {name} ---\n" + "\n".join(lines).rstrip("\n") + "\n")
    return "(function() {\n" + "\n\n".join(chunks) + "})();"


def main() -> None:
    html = (SOURCE / "index.html").read_text()
    css = (SOURCE / "styles.css").read_text()
    three = (SOURCE / "three.min.js").read_text()
    app_js = inline_modules()

    if re.search(r"</style", css, re.I):
        raise ValueError("Refusing to inline styles.css: contains closing </style tag")
    if re.search(r"</script", three, re.I):
        raise ValueError("Refusing to inline three.min.js: contains closing </script tag")
    if re.search(r"</script", app_js, re.I):
        raise ValueError("Refusing to inline app modules: contains closing </script tag")

    three_body = "\n" + three.rstrip("\n") + "\n"
    app_body = "\n" + app_js + "\n"
    three_hash = _csp_sha256(three_body)
    app_hash = _csp_sha256(app_body)

    csp_target = "script-src 'self'"
    csp_replacement = f"script-src 'self' {three_hash} {app_hash}"
    if csp_target not in html:
        raise ValueError(f"Expected CSP directive {csp_target!r} not found in source/index.html")
    html = html.replace(csp_target, csp_replacement, 1)

    html = html.replace(
        '  <link rel="stylesheet" href="styles.css" />',
        "  <style>\n" + css.rstrip("\n") + "\n</style>",
    )
    html = html.replace(
        '  <script src="three.min.js"></script>',
        "  <script>" + three_body + "</script>",
    )
    html = html.replace(
        '  <script type="module" src="main.js"></script>',
        "  <script>" + app_body + "</script>",
    )

    OUTPUT.write_text(html)
    print(f"Wrote {OUTPUT}")
    gh_index = SOURCE.parent / "index.html"
    gh_index.write_text(html)
    print(f"Wrote {gh_index}")


if __name__ == "__main__":
    main()
