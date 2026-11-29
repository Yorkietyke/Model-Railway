#!/usr/bin/env python3
"""Rebuild the single-file simulator (../Model_Railway_Sim.html) from source/.

The standalone build inlines styles.css, three.min.js and the ES modules into
index.html so the simulator can be opened directly from disk without a local
web server.
"""

from pathlib import Path

SOURCE = Path(__file__).resolve().parent
OUTPUT = SOURCE.parent / "Model_Railway_Sim.html"
MODULES = ["track.js", "audio.js", "trains.js", "router.js", "timetable.js", "renderer3d.js", "main.js"]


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

    html = html.replace(
        '  <link rel="stylesheet" href="styles.css" />',
        "  <style>\n" + css.rstrip("\n") + "\n</style>",
    )
    html = html.replace(
        '  <script src="three.min.js"></script>',
        "  <script>\n" + three.rstrip("\n") + "\n</script>",
    )
    html = html.replace(
        '  <script type="module" src="main.js"></script>',
        "  <script>\n" + inline_modules() + "\n</script>",
    )

    OUTPUT.write_text(html)
    print(f"Wrote {OUTPUT}")
    gh_index = SOURCE.parent / "index.html"
    gh_index.write_text(html)
    print(f"Wrote {gh_index}")


if __name__ == "__main__":
    main()
