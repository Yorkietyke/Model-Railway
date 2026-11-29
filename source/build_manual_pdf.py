#!/usr/bin/env python3
"""Render MANUAL.md to a printable A4 PDF.

Uses python-markdown for the HTML conversion and WeasyPrint for pagination.
Run with the project PDF virtualenv, for example:

    /tmp/opencode/pdfvenv/bin/python source/build_manual_pdf.py
"""

import re
from pathlib import Path

import markdown
from weasyprint import HTML

SOURCE = Path(__file__).resolve().parent
INPUT = SOURCE / "MANUAL.md"
OUTPUT = SOURCE.parent / "Model_Railway_Sim_Manual.pdf"

COVER = """
<section class="cover">
  <div class="cover-kicker">Operator's Manual</div>
  <h1>Model Railway Simulator</h1>
  <p class="cover-sub">{subtitle}</p>
  <div class="cover-rule"></div>
  <p class="cover-note">
    5-circuit OO-gauge layout &bull; Timetable Service Mode &bull; Signaller AI
  </p>
  <p class="cover-edition">{edition}</p>
</section>
"""

STYLE = """
@page {
  size: A4;
  margin: 20mm 17mm 18mm 17mm;
  @top-left {
    content: "Model Railway Simulator";
    font-family: "DejaVu Sans", sans-serif;
    font-size: 7.5pt;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: #6b7a70;
  }
  @top-right {
    content: "Operator's Manual";
    font-family: "DejaVu Sans", sans-serif;
    font-size: 7.5pt;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: #6b7a70;
  }
  @bottom-center {
    content: "Page " counter(page) " of " counter(pages);
    font-family: "DejaVu Sans", sans-serif;
    font-size: 8pt;
    color: #6b7a70;
  }
}

@page :first {
  margin: 0;
  @top-left { content: none; }
  @top-right { content: none; }
  @bottom-center { content: none; }
}

html {
  font-family: "DejaVu Serif", Georgia, serif;
  font-size: 10pt;
  line-height: 1.48;
  color: #1d2722;
}

body { margin: 0; }

/* ---------- Cover ---------- */
.cover {
  page-break-after: always;
  height: 297mm;
  box-sizing: border-box;
  padding: 52mm 24mm 24mm;
  background: #10251c;
  color: #f2ece0;
  position: relative;
}

.cover::after {
  content: "";
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 14mm;
  background: #c9962c;
}

.cover-kicker {
  font-family: "DejaVu Sans", sans-serif;
  font-size: 9pt;
  letter-spacing: 0.24em;
  text-transform: uppercase;
  color: #d9b45a;
  margin-bottom: 10mm;
}

.cover h1 {
  font-family: "DejaVu Sans", sans-serif;
  font-size: 32pt;
  line-height: 1.08;
  margin: 0 0 5mm;
  color: #ffffff;
  border: 0;
  padding: 0;
}

.cover-sub {
  font-family: "DejaVu Sans", sans-serif;
  font-size: 14pt;
  color: #cfe0d6;
  margin: 0 0 12mm;
}

.cover-rule {
  width: 38mm;
  height: 1.6mm;
  background: #c9962c;
  margin-bottom: 12mm;
}

.cover-note {
  font-family: "DejaVu Sans", sans-serif;
  font-size: 9.5pt;
  color: #a9c4b5;
  line-height: 1.7;
  max-width: 120mm;
}

.cover-edition {
  position: absolute;
  left: 24mm;
  bottom: 26mm;
  font-family: "DejaVu Sans", sans-serif;
  font-size: 9pt;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: #d9b45a;
  margin: 0;
}

/* ---------- Headings ---------- */
h1, h2, h3, h4 {
  font-family: "DejaVu Sans", sans-serif;
  color: #17392a;
  page-break-after: avoid;
}

h2 {
  font-size: 17pt;
  line-height: 1.2;
  margin: 10mm 0 3mm;
  padding-bottom: 2mm;
  border-bottom: 0.5mm solid #c9962c;
  page-break-before: auto;
}

h3 {
  font-size: 12pt;
  margin: 7mm 0 2mm;
  color: #22513b;
}

h4 {
  font-size: 10.5pt;
  margin: 5mm 0 1.5mm;
}

p { margin: 0 0 2.6mm; }

/* ---------- Lists ---------- */
ul, ol {
  margin: 0 0 3mm;
  padding-left: 6mm;
}

li { margin-bottom: 1.6mm; }

li > ul, li > ol { margin-top: 1.4mm; }

ol + ul, ul + ol { margin-top: 2.5mm; }

/* ---------- Tables ---------- */
table {
  width: 100%;
  border-collapse: collapse;
  margin: 3mm 0 5mm;
  font-family: "DejaVu Sans", sans-serif;
  font-size: 8.4pt;
  line-height: 1.35;
  page-break-inside: auto;
}

thead { display: table-header-group; }

th {
  background: #17392a;
  color: #ffffff;
  text-align: left;
  padding: 2mm 2.2mm;
  font-weight: 700;
  border: 0.25mm solid #17392a;
}

td {
  padding: 1.8mm 2.2mm;
  border: 0.25mm solid #c7d2cb;
  vertical-align: top;
}

tbody tr:nth-child(even) { background: #f3f7f4; }

tr { page-break-inside: avoid; }

/* ---------- Code ---------- */
code {
  font-family: "DejaVu Sans Mono", "Courier New", monospace;
  font-size: 8.6pt;
  background: #eef3ef;
  color: #17392a;
  padding: 0.2mm 1mm;
  border-radius: 1mm;
}

pre {
  background: #10251c;
  color: #d9e6de;
  padding: 3mm 3.5mm;
  border-radius: 1.5mm;
  font-size: 8.2pt;
  line-height: 1.45;
  overflow-wrap: break-word;
  white-space: pre-wrap;
  page-break-inside: avoid;
}

pre code {
  background: none;
  color: inherit;
  padding: 0;
}

/* ---------- Rules & quotes ---------- */
hr {
  border: 0;
  border-top: 0.3mm solid #c7d2cb;
  margin: 6mm 0;
}

blockquote {
  margin: 3mm 0;
  padding: 2.5mm 4mm;
  border-left: 1.2mm solid #c9962c;
  background: #f7f4ea;
  color: #33443a;
}

blockquote p:last-child { margin-bottom: 0; }

strong { color: #10251c; }

a { color: #22513b; text-decoration: none; }

/* ---------- Print niceties ---------- */
img { max-width: 100%; }

.page-break { page-break-before: always; }

h2 + p, h3 + p { margin-top: 0; }
"""


LIST_RE = re.compile(r"^(\d+\.|[-*+])\s+")


def _list_kind(line: str):
    match = LIST_RE.match(line.lstrip())
    if not match:
        return None
    return "ol" if match.group(1)[0].isdigit() else "ul"


def normalise_lists(text: str) -> str:
    """Insert blank lines so lists are not swallowed by the preceding paragraph.

    Python-Markdown (unlike CommonMark) needs a blank line before a list that
    follows a paragraph, and between an ordered and an unordered list.
    """
    out = []
    prev = ""
    for line in text.splitlines():
        kind = _list_kind(line)
        if kind:
            prev_stripped = prev.strip()
            prev_kind = _list_kind(prev) if prev_stripped else None
            if prev_stripped and prev_kind is None:
                out.append("")
            elif prev_kind and prev_kind != kind:
                out.append("")
        out.append(line)
        prev = line
    return "\n".join(out)


def convert() -> str:
    text = INPUT.read_text()
    lines = text.splitlines()

    # Pull the cover text out of the Markdown so it is not repeated on page 2.
    title = "Model Railway Simulator"
    subtitle = "Operations Manual & Guided Tutorial"
    edition = ""
    body_start = 0
    # Only the front-matter block before the first rule belongs on the cover.
    for i, line in enumerate(lines):
        stripped = line.strip()
        if stripped == "---":
            body_start = i + 1
            break
        if stripped.startswith("# "):
            title = stripped[2:].strip()
        elif stripped.startswith("## "):
            subtitle = stripped[3:].strip()
        elif stripped.lower().startswith("**edition date:**"):
            edition = stripped.split(":", 1)[1].strip().strip("*").strip()

    body_md = "\n".join(lines[body_start:]).lstrip("\n-")
    body_md = normalise_lists(body_md)

    html_body = markdown.markdown(
        body_md,
        extensions=["tables", "fenced_code", "sane_lists", "nl2br"],
        output_format="html5",
        tab_length=2,
    )

    edition_text = f"Edition {edition}" if edition else ""
    cover = COVER.format(subtitle=subtitle, edition=edition_text)

    return f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>{title} — {subtitle}</title>
<style>{STYLE}</style>
</head>
<body>
{cover}
<main class="content">
{html_body}
</main>
</body>
</html>
"""


def main() -> None:
    if not INPUT.exists():
        raise SystemExit(f"Missing {INPUT}")
    html = convert()
    HTML(string=html, base_url=str(SOURCE)).write_pdf(str(OUTPUT))
    print(f"Wrote {OUTPUT}")


if __name__ == "__main__":
    main()
