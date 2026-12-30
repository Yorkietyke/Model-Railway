#!/usr/bin/env python3
"""Build a print-ready 12-page A5 Booklet PDF with 3mm bleed (154mm x 216mm).

The booklet is written to ../Model_Railway_Sim_A5_Booklet.pdf.

Rendering uses a local Chromium/Chrome if one is installed; otherwise it falls
back to WeasyPrint. For the WeasyPrint path install:  pip install pillow weasyprint
"""

# WeasyPrint has weaker CSS grid/flex support, so the layout below intentionally
# uses block flow and floats for multi-column cards.
import atexit
import base64
import io
import os
import pathlib
import shutil
import subprocess
import tempfile
try:
    from PIL import Image, ImageDraw, ImageFont
    HAS_PIL = True
except ImportError:
    HAS_PIL = False

SOURCE_DIR = pathlib.Path(__file__).resolve().parent
COVER_IMG = SOURCE_DIR / "cover_oakworth.jpg"
_TMP_DIR = tempfile.TemporaryDirectory(prefix="modrail-booklet-")
atexit.register(_TMP_DIR.cleanup)
WORK_DIR = pathlib.Path(_TMP_DIR.name)
OUT_HTML = WORK_DIR / "model_railway_a5_booklet.html"
OUT_PDF = SOURCE_DIR.parent / "Model_Railway_Sim_A5_Booklet.pdf"


def paint_oakworth_sign(im):
    """Replace the small garbled platform sign text with crisp perspective-matched 'OAKWORTH'."""
    im = im.convert("RGBA")
    # Sign interior in 896x1200 coordinates (verified from sign_crop.png: crop was x=430..520, y=840..912)
    # Four corners of the dark green interior board (TL, TR, BR, BL)
    poly = [(445, 859), (496, 871), (496, 882), (445, 869)]
    draw = ImageDraw.Draw(im)
    draw.polygon(poly, fill=(22, 46, 18, 255))

    # Render crisp OAKWORTH onto a high-res transparent strip, then shear/tilt to match sign angle
    strip_w, strip_h = 320, 72
    strip = Image.new("RGBA", (strip_w, strip_h), (0, 0, 0, 0))
    sdraw = ImageDraw.Draw(strip)
    font_path = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
    try:
        font = ImageFont.truetype(font_path, 42)
    except OSError:
        font = ImageFont.load_default()

    text = "OAKWORTH"
    bbox = sdraw.textbbox((0, 0), text, font=font)
    tw_txt = bbox[2] - bbox[0]
    th_txt = bbox[3] - bbox[1]
    sdraw.text(
        ((strip_w - tw_txt) // 2, (strip_h - th_txt) // 2 - bbox[1]),
        text,
        fill=(242, 236, 212, 255),
        font=font,
    )

    # Rotate slightly clockwise (~ -13.2 deg) to match the exact rail/sign perspective
    tilted = strip.rotate(-13.2, resample=Image.Resampling.BICUBIC, expand=True)
    # Resize to fit neatly inside the 51x12 sign board
    target_w = 48
    scale = target_w / tilted.width
    target_h = max(1, int(tilted.height * scale))
    tilted = tilted.resize((target_w, target_h), Image.Resampling.LANCZOS)

    # Paste centered on the green sign interior (center ~ 470, 870)
    im.alpha_composite(tilted, (471 - tilted.width // 2, 870 - tilted.height // 2))
    return im.convert("RGB")


def build_flat_cover_uri(img_path: pathlib.Path) -> str:
    """Fix OAKWORTH sign, fit to A5 + 3mm bleed (154x216mm @ 300 DPI), and bake dark scrims."""
    if not HAS_PIL:
        cached = WORK_DIR / "cover_flat-000.jpg"
        if not cached.exists() and OUT_PDF.exists() and shutil.which("pdfimages"):
            subprocess.run(
                ["pdfimages", "-j", "-f", "1", "-l", "1", str(OUT_PDF), str(WORK_DIR / "cover_flat")],
                check=False,
            )
        src = cached if cached.exists() else img_path
        b64 = base64.b64encode(src.read_bytes()).decode("ascii")
        return f"data:image/jpeg;base64,{b64}"

    im = Image.open(img_path).convert("RGB")
    im = paint_oakworth_sign(im)

    # Exact A5 + 3mm bleed on all 4 sides: 154mm x 216mm at 300 DPI = 1819 x 2551 px
    tw, th = 1819, 2551
    cur_w, cur_h = im.size
    target_ratio = tw / th
    cur_ratio = cur_w / cur_h
    if cur_ratio > target_ratio:
        new_w = int(cur_h * target_ratio)
        left = (cur_w - new_w) // 2
        im = im.crop((left, 0, left + new_w, cur_h))
    else:
        new_h = int(cur_w / target_ratio)
        top = (cur_h - new_h) // 2
        im = im.crop((0, top, cur_w, top + new_h))
    im = im.resize((tw, th), Image.Resampling.LANCZOS).convert("RGBA")

    # Bake top & bottom dark evening scrims directly into flat RGB bitmap (zero PDF transparency)
    overlay = Image.new("RGBA", (tw, th), (0, 0, 0, 0))
    px = overlay.load()
    top_h = int(th * 0.39)
    for y in range(top_h):
        t = y / top_h
        alpha = int(224 * ((1.0 - t) ** 1.35))
        for x in range(tw):
            px[x, y] = (10, 18, 14, alpha)

    bot_h = int(th * 0.17)
    for dy in range(bot_h):
        t = dy / bot_h
        alpha = int(218 * ((1.0 - t) ** 1.4))
        y = th - 1 - dy
        for x in range(tw):
            px[x, y] = (10, 18, 14, alpha)

    flat = Image.alpha_composite(im, overlay).convert("RGB")
    buf = io.BytesIO()
    flat.save(buf, format="JPEG", quality=93, subsampling=0)
    b64 = base64.b64encode(buf.getvalue()).decode("ascii")
    return f"data:image/jpeg;base64,{b64}"


cover_uri = build_flat_cover_uri(COVER_IMG)

HTML = f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<title>Model Railway Simulator — Operator's Manual (A5 Booklet + 3mm Bleed)</title>
<style>
  /* A5 (148mm x 210mm) + 3mm bleed on all 4 edges = 154mm x 216mm */
  @page {{
    size: 154mm 216mm;
    margin: 0;
  }}

  * {{
    box-sizing: border-box;
    margin: 0;
    padding: 0;
  }}

  body {{
    font-family: 'Inter', 'Segoe UI', 'Liberation Sans', system-ui, -apple-system, sans-serif;
    color: #1f2421;
    background: #ffffff;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }}

  .page {{
    width: 154mm;
    height: 216mm;
    position: relative;
    overflow: hidden;
    page-break-after: always;
    break-after: page;
    background: #fbf9f4;
  }}

  .page:last-child {{
    page-break-after: auto;
    break-after: auto;
  }}

  /* ===== PAGE 1: FULL-BLEED FRONT COVER ===== */
  .cover-page {{
    background: #101914;
    color: #f8f4ea;
  }}

  .cover-bg {{
    position: absolute;
    top: 0;
    right: 0;
    bottom: 0;
    left: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
    object-position: center center;
  }}

  .cover-frame {{
    position: absolute;
    top: 11mm; /* 3mm bleed + 8mm safe margin */
    right: 11mm;
    bottom: 11mm;
    left: 11mm;
    border: 0.4mm solid #b8983b;
    pointer-events: none;
  }}

  .cover-title-block {{
    position: absolute;
    top: 18mm;
    left: 15mm;
    right: 15mm;
    text-align: center;
  }}

  .cover-kicker {{
    font-size: 7.5pt;
    letter-spacing: 2.4pt;
    text-transform: uppercase;
    color: #e4c56b;
    font-weight: 700;
    margin-bottom: 3mm;
  }}

  .cover-title {{
    font-family: Georgia, 'Times New Roman', 'Liberation Serif', serif;
    font-size: 27pt;
    line-height: 1.06;
    font-weight: 700;
    color: #fdfaf2;
    margin-bottom: 3.5mm;
  }}

  .cover-rule {{
    width: 34mm;
    height: 0.6mm;
    background: #d4af37;
    margin: 0 auto 3mm auto;
  }}

  .cover-subtitle {{
    font-size: 9.5pt;
    letter-spacing: 0.6pt;
    color: #e9e4d8;
    font-weight: 500;
  }}

  .cover-footer {{
    position: absolute;
    bottom: 14.5mm;
    left: 15mm;
    right: 15mm;
    display: flex;
    justify-content: space-between;
    align-items: center;
    font-size: 7.5pt;
    letter-spacing: 1pt;
    text-transform: uppercase;
    color: #e4c56b;
    font-weight: 600;
  }}

  /* ===== INTERIOR PAGES (3mm bleed + 13mm quiet zone = 16mm padding) ===== */
  .interior {{
    padding: 16mm 16mm 18mm 16mm;
  }}

  .running-header {{
    display: flex;
    justify-content: space-between;
    align-items: center;
    border-bottom: 0.35mm solid #c8c1b2;
    padding-bottom: 2mm;
    margin-bottom: 4.2mm;
    font-size: 6.8pt;
    letter-spacing: 1pt;
    text-transform: uppercase;
    color: #5c6860;
    font-weight: 600;
  }}

  .running-footer {{
    position: absolute;
    bottom: 10.5mm;
    left: 16mm;
    right: 16mm;
    display: flex;
    justify-content: space-between;
    align-items: center;
    border-top: 0.25mm solid #d8d2c5;
    padding-top: 2mm;
    font-size: 7pt;
    color: #6b736d;
  }}

  .page-num {{
    font-weight: 700;
    color: #1f3b28;
  }}

  h1.sec-title {{
    font-family: Georgia, 'Times New Roman', 'Liberation Serif', serif;
    font-size: 14pt;
    color: #1a3826;
    margin-bottom: 2.2mm;
    line-height: 1.15;
  }}

  h2.sub-title {{
    font-size: 9pt;
    font-weight: 700;
    color: #274a34;
    margin-top: 3mm;
    margin-bottom: 1.4mm;
    text-transform: uppercase;
    letter-spacing: 0.5pt;
  }}

  p {{
    font-size: 8.1pt;
    line-height: 1.42;
    margin-bottom: 2.2mm;
    color: #262b28;
  }}

  ul, ol {{
    margin-left: 4.5mm;
    margin-bottom: 2.2mm;
  }}

  li {{
    font-size: 7.9pt;
    line-height: 1.4;
    margin-bottom: 1.2mm;
    color: #262b28;
  }}

  strong {{
    color: #152b1d;
  }}

  code, .kbd {{
    font-family: 'Courier New', 'Liberation Mono', monospace;
    font-size: 7.1pt;
    font-weight: 700;
    background: #eae4d6;
    color: #1a3524;
    padding: 0.2mm 1.1mm;
    border-radius: 1mm;
    border: 0.2mm solid #cfc6b2;
  }}

  .callout {{
    background: #eff3ee;
    border-left: 1mm solid #264d36;
    padding: 2.4mm 3mm;
    margin: 2.2mm 0;
    border-radius: 0 1.2mm 1.2mm 0;
  }}

  .callout-title {{
    font-size: 7.4pt;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.5pt;
    color: #1b3d29;
    margin-bottom: 0.8mm;
  }}

  .callout p {{
    margin-bottom: 0;
    font-size: 7.6pt;
  }}

  .callout.warn {{
    background: #fcf4e8;
    border-left-color: #b87318;
  }}

  .callout.warn .callout-title {{
    color: #8a530d;
  }}

  table {{
    width: 100%;
    border-collapse: collapse;
    margin: 1.8mm 0 2.5mm 0;
    font-size: 7pt;
  }}

  th, td {{
    border: 0.25mm solid #cfc8b8;
    padding: 1.1mm 1.5mm;
    text-align: left;
    vertical-align: top;
  }}

  th {{
    background: #203d2b;
    color: #f7f4ec;
    font-weight: 600;
    font-size: 6.8pt;
    letter-spacing: 0.3pt;
  }}

  tr:nth-child(even) td {{
    background: #f3efe6;
  }}

  .toc-list {{
    list-style: none;
    margin: 1.8mm 0 3.5mm 0;
  }}

  .toc-item {{
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    padding: 1.3mm 0;
    border-bottom: 0.25mm dotted #bfb7a6;
    font-size: 8.2pt;
  }}

  .toc-item span.t-pg {{
    font-weight: 700;
    color: #1e3d2a;
    margin-left: 3mm;
  }}

  .spec-grid {{
    margin: 2.2mm 0 0.4mm 0;
  }}

  .spec-grid::after {{
    content: '';
    display: block;
    clear: both;
  }}

  .spec-card {{
    float: left;
    width: 47.5%;
    margin: 0 2.4% 2.3mm 0;
    background: #f2ede2;
    border: 0.25mm solid #d4ccba;
    border-radius: 1.5mm;
    padding: 2mm 2.6mm;
  }}

  .spec-card:nth-child(even) {{
    margin-right: 0;
  }}

  .spec-label {{
    font-size: 6.4pt;
    text-transform: uppercase;
    letter-spacing: 0.6pt;
    color: #5b665f;
    font-weight: 700;
  }}

  .spec-val {{
    font-size: 8.5pt;
    font-weight: 700;
    color: #193624;
    margin-top: 0.4mm;
  }}

  .fleet-card {{
    border: 0.28mm solid #cfc8b8;
    border-radius: 1.5mm;
    padding: 1.2mm 2.2mm;
    margin-bottom: 1.2mm;
    background: #ffffff;
    display: flex;
    gap: 2.2mm;
    align-items: flex-start;
  }}

  .swatch {{
    width: 2.8mm;
    align-self: stretch;
    border-radius: 0.8mm;
    flex-shrink: 0;
  }}

  .fleet-body h3 {{
    font-size: 7.5pt;
    color: #162e20;
    margin-bottom: 0.2mm;
  }}

  .fleet-meta {{
    font-size: 6.4pt;
    color: #57635c;
    font-weight: 600;
    margin-bottom: 0.2mm;
  }}

  .fleet-body p {{
    font-size: 6.7pt;
    margin-bottom: 0;
    line-height: 1.24;
  }}

  .map-box {{
    background: #141c18;
    border: 0.5mm solid #2c4a36;
    border-radius: 2mm;
    padding: 2mm;
    margin: 1.8mm 0 2.6mm 0;
  }}

  .dot {{
    display: inline-block;
    width: 2mm;
    height: 2mm;
    border-radius: 50%;
    vertical-align: middle;
    margin-right: 1mm;
  }}

  /* ===== PAGE 12: BACK COVER (CREDITS) ===== */
  .back-cover {{
    background: #14281d;
    color: #f4efe4;
    padding: 19mm 18mm; /* 3mm bleed + 16mm/15mm quiet zone */
    display: flex;
    flex-direction: column;
    justify-content: space-between;
  }}

  .back-cover strong {{
    color: #f6e7b8;
  }}

  .back-frame {{
    position: absolute;
    top: 11mm; /* 3mm bleed + 8mm inside trim */
    right: 11mm;
    bottom: 11mm;
    left: 11mm;
    border: 0.4mm solid #8f7b37;
    pointer-events: none;
  }}

  .back-badge {{
    display: inline-block;
    border: 0.35mm solid #d4af37;
    color: #e6c86e;
    font-size: 7pt;
    letter-spacing: 1.8pt;
    text-transform: uppercase;
    font-weight: 700;
    padding: 1.2mm 3.5mm;
    border-radius: 1mm;
    margin-bottom: 4mm;
  }}

  .back-title {{
    font-family: Georgia, 'Times New Roman', 'Liberation Serif', serif;
    font-size: 19pt;
    color: #fdfaf2;
    line-height: 1.15;
    margin-bottom: 3mm;
  }}

  .back-lead {{
    font-size: 8.5pt;
    line-height: 1.48;
    color: #dbe3dc;
    margin-bottom: 4.2mm;
  }}

  .credit-panel {{
    background: #1c3628;
    border: 0.3mm solid #7a6b35;
    border-radius: 2mm;
    padding: 3.6mm 4mm;
    margin-bottom: 3.2mm;
  }}

  .credit-panel h3 {{
    font-size: 8pt;
    text-transform: uppercase;
    letter-spacing: 1pt;
    color: #e6c86e;
    margin-bottom: 1.6mm;
  }}

  .credit-panel p, .credit-panel li {{
    font-size: 7.8pt;
    line-height: 1.42;
    color: #e7ede8;
  }}

  .credit-panel ul {{
    margin-left: 4mm;
    margin-bottom: 0;
  }}

  .back-colophon {{
    border-top: 0.3mm solid #7a6b35;
    padding-top: 3.2mm;
    display: flex;
    justify-content: space-between;
    align-items: flex-end;
    font-size: 7pt;
    color: #b7c7bc;
  }}

  .back-colophon strong {{
    color: #f3e4b2;
  }}
</style>
</head>
<body>

<!-- ==================== PAGE 1: FRONT COVER ==================== -->
<section class="page cover-page">
  <img class="cover-bg" src="{cover_uri}" alt="Model Railway Simulator Cover" />
  <div class="cover-frame"></div>

  <div class="cover-title-block">
    <div class="cover-kicker">3D OO-Gauge Interactive Layout</div>
    <h1 class="cover-title">Model Railway<br />Simulator</h1>
    <div class="cover-rule"></div>
    <div class="cover-subtitle">Operator's Manual &amp; Signal Box Guide</div>
  </div>

  <div class="cover-footer">
    <span>5-Circuit Grand Layout</span>
    <span>Edition 301226</span>
  </div>
</section>

<!-- ==================== PAGE 2: CONTENTS & WELCOME ==================== -->
<section class="page interior">
  <div class="running-header">
    <span>Model Railway Simulator</span>
    <span>Contents</span>
  </div>

  <h1 class="sec-title">Welcome to the Footplate</h1>
  <p>
    Inspired by classic 1970s&ndash;1980s British OO-gauge tabletop layouts,
    <strong>Model Railway Simulator</strong> places an expanded 5-circuit
    grand club baseboard inside a warm heritage living room. Operate eight
    independent locomotives with a vintage rotary power controller, throw
    27 interactive turnouts, manage 12 vivid signals, turn steam engines 180&deg; on
    the motorised turntable, and shunt freight across the Goods Yard.
  </p>

  <div class="spec-grid">
    <div class="spec-card">
      <div class="spec-label">Layout Scale</div>
      <div class="spec-val">5 Circuits &bull; 4 Stations</div>
    </div>
    <div class="spec-card">
      <div class="spec-label">Fleet &amp; Rolling Stock</div>
      <div class="spec-val">8 Locos + 5 Yard Consists</div>
    </div>
    <div class="spec-card">
      <div class="spec-label">Track Control</div>
      <div class="spec-val">27 Turnouts &bull; 12 Signals</div>
    </div>
    <div class="spec-card">
      <div class="spec-label">3D Engine &amp; Sound</div>
      <div class="spec-val">WebGL 3D &bull; Web Audio</div>
    </div>
  </div>

  <h2 class="sub-title">Manual Contents</h2>
  <ul class="toc-list">
    <li class="toc-item"><span>1. Layout Overview &amp; 5-Circuit Track Plan</span><span class="t-pg">3</span></li>
    <li class="toc-item"><span>2. 3D Viewpoints, Lighting, Audio &amp; Save/Load</span><span class="t-pg">4</span></li>
    <li class="toc-item"><span>3. Fleet Roster (8 Locomotives &amp; Yard Stock)</span><span class="t-pg">5</span></li>
    <li class="toc-item"><span>4. Power Controller &amp; Driving Basics</span><span class="t-pg">6</span></li>
    <li class="toc-item"><span>5. Coupling, Uncoupling &amp; Mainline Shunting</span><span class="t-pg">7</span></li>
    <li class="toc-item"><span>6. Points (P1&ndash;P27) &amp; Signal Box Diagram</span><span class="t-pg">8</span></li>
    <li class="toc-item"><span>7. Signalling (S1&ndash;S12) &amp; Safety Systems</span><span class="t-pg">9</span></li>
    <li class="toc-item"><span>8. Engine Shed, Turntable &amp; 180&deg; Turning</span><span class="t-pg">10</span></li>
    <li class="toc-item"><span>9. Guided Tutorials &amp; Keyboard Reference</span><span class="t-pg">11</span></li>
    <li class="toc-item"><span>10. Credits &amp; Built with Antigravity / Gemini</span><span class="t-pg">12</span></li>
  </ul>

  <div class="callout">
    <div class="callout-title">Play Online, Install as Web App, or Run Offline</div>
    <p>
      Play directly at <strong>https://yorkietyke.github.io/Model-Railway/</strong>
      on desktop or iPad (tap <strong>Share &rarr; Add to Home Screen</strong> in
      Safari, or <strong>Install</strong> in Chrome/Edge for an offline web app),
      or open the self-contained <strong>Model_Railway_Sim.html</strong> file from disk.
    </p>
  </div>

  <div class="running-footer">
    <span>Operator's Manual &bull; Edition 301226</span>
    <span class="page-num">2</span>
  </div>
</section>

<!-- ==================== PAGE 3: LAYOUT OVERVIEW ==================== -->
<section class="page interior">
  <div class="running-header">
    <span>Model Railway Simulator</span>
    <span>1. Layout Overview</span>
  </div>

  <h1 class="sec-title">5-Circuit Layout &amp; 4 Stations</h1>
  <p>
    Five concentric mainlines are linked by nine crossover routes&mdash;each
    circuit pair now working both inward and outward in the clockwise running
    direction&mdash;so trains can move freely between every circuit, serving four
    distinct stations alongside the elevated viaduct, Goods Yard, and Engine Shed.
  </p>

  <div class="map-box">
    <svg viewBox="0 0 460 226" width="100%" style="display:block;">
      <!-- 5 Concentric Ovals (C5, C4, C3, Outer, Inner) -->
      <rect x="10" y="10" width="440" height="206" rx="96" ry="96" fill="none" stroke="#6bb589" stroke-width="2.2" />
      <rect x="20" y="20" width="420" height="186" rx="86" ry="86" fill="none" stroke="#5aa377" stroke-width="2.2" />
      <rect x="30" y="30" width="400" height="166" rx="76" ry="76" fill="none" stroke="#4d9168" stroke-width="2.2" />
      <rect x="40" y="40" width="380" height="146" rx="66" ry="66" fill="none" stroke="#3f7f59" stroke-width="2.4" />
      <rect x="50" y="50" width="360" height="126" rx="56" ry="56" fill="none" stroke="#356e4c" stroke-width="2.4" />
      <!-- 4 Station Markers -->
      <rect x="180" y="12.5" width="100" height="6" rx="2" fill="#d8c39e" />
      <text x="230" y="17.2" font-size="5" fill="#1a1c19" text-anchor="middle" font-weight="bold">NORTH PARKWAY (C4)</text>
      <rect x="180" y="42.5" width="100" height="6" rx="2" fill="#e4c56b" />
      <text x="230" y="47.2" font-size="5" fill="#1a1c19" text-anchor="middle" font-weight="bold">MAIN STATION P1&ndash;P3</text>
      <rect x="180" y="187.5" width="100" height="6" rx="2" fill="#d8c39e" />
      <text x="230" y="192.2" font-size="5" fill="#1a1c19" text-anchor="middle" font-weight="bold">SOUTH CENTRAL (C3)</text>
      <rect x="180" y="217.5" width="100" height="6" rx="2" fill="#9bc2e0" />
      <text x="230" y="222.2" font-size="5" fill="#1a1c19" text-anchor="middle" font-weight="bold">SOUTHGATE (C5)</text>
      <!-- Elevated Viaduct & Tunnel -->
      <path d="M 125 50 C 134 86, 146 86, 170 86 L 285 86 C 310 86, 320 86, 330 50" fill="none" stroke="#d4af37" stroke-width="3" stroke-dasharray="5,2" />
      <rect x="266" y="77" width="38" height="17" rx="7" fill="#3a5e32" stroke="#84b375" stroke-width="1" />
      <text x="220" y="82" font-size="5.6" fill="#f0d57d" text-anchor="middle" font-weight="bold">5-ARCH VIADUCT</text>
      <text x="285" y="87.5" font-size="5" fill="#e6f2e2" text-anchor="middle" font-weight="bold">TUNNEL</text>
      <!-- Engine Shed & Turntable -->
      <circle cx="122" cy="126" r="14" fill="#2a241f" stroke="#c89e52" stroke-width="1.8" />
      <line x1="110" y1="126" x2="134" y2="126" stroke="#e4c56b" stroke-width="2.2" />
      <rect x="80" y="114" width="24" height="24" rx="2" fill="#8b3f34" stroke="#d9a08b" stroke-width="0.8" />
      <text x="92" y="128" font-size="5" fill="#fff" text-anchor="middle" font-weight="bold">SHED</text>
      <!-- Goods Yard -->
      <path d="M 210 176 Q 222 154 245 154 L 335 154" fill="none" stroke="#99a89f" stroke-width="1.8" />
      <path d="M 228 158 Q 240 142 260 142 L 335 142" fill="none" stroke="#99a89f" stroke-width="1.8" />
      <path d="M 244 146 Q 256 130 276 130 L 335 130" fill="none" stroke="#99a89f" stroke-width="1.8" />
      <path d="M 260 134 Q 272 118 292 118 L 335 118" fill="none" stroke="#99a89f" stroke-width="1.8" />
      <text x="295" y="164" font-size="5.5" fill="#c7d8cd" text-anchor="middle" font-weight="bold">GOODS YARD (4 SIDINGS)</text>
      <!-- Crossovers -->
      <line x1="145" y1="40" x2="155" y2="50" stroke="#e89b3c" stroke-width="2" />
      <line x1="312" y1="40" x2="322" y2="30" stroke="#e89b3c" stroke-width="2" />
      <line x1="145" y1="30" x2="155" y2="20" stroke="#e89b3c" stroke-width="2" />
      <line x1="312" y1="20" x2="322" y2="10" stroke="#e89b3c" stroke-width="2" />
      <line x1="158" y1="186" x2="148" y2="196" stroke="#e89b3c" stroke-width="2" />
      <line x1="302" y1="196" x2="292" y2="206" stroke="#e89b3c" stroke-width="2" />
      <line x1="158" y1="206" x2="148" y2="216" stroke="#e89b3c" stroke-width="2" />
    </svg>
  </div>

  <h2 class="sub-title">Key Layout Districts</h2>
  <ul>
    <li><strong>Circuits 1 &amp; 2 (Inner &amp; Outer Mainlines):</strong> Serve <strong>Main Station (Platforms 1&ndash;3)</strong> with footbridge, linked via <code>P1</code>&ndash;<code>P6</code>.</li>
    <li><strong>Circuits 3, 4 &amp; 5 (Outer Express Loops):</strong> Serve <strong>South Central</strong>, <strong>North Parkway</strong>, and <strong>Southgate</strong> stations, linked by 6 crossovers (<code>P16</code>&ndash;<code>P27</code>)&mdash;one outward and one inward for each circuit pair.</li>
    <li><strong>Bidirectional Circuit Access:</strong> Clockwise inward moves run <code>C5 &rarr; C4 &rarr; C3 &rarr; Outer &rarr; Inner</code>; outward moves reverse the ladder. The Signal Box presets line up the whole route in one click.</li>
    <li><strong>Viaduct &amp; Tunnel (<code>P9</code>&ndash;<code>P10</code>):</strong> Graduated stone piers &amp; sloped ramp decks carry trains across the 5-arch viaduct and open-bore tunnel.</li>
    <li><strong>Goods Yard &amp; Engine Shed (<code>P11</code>&ndash;<code>P15</code>):</strong> 4 freight sidings (loose <strong>Royal Mail TPO</strong> on Siding 1, 2 <i>Coronation Scot</i> coaches on Siding 4), 88-unit turntable, and two-bay brick Engine Shed.</li>
    <li><strong>Living Stations &amp; Royal Mail:</strong> 15 animated passengers &amp; 5 uniformed guards waving green departure flags across all 4 stations, plus the working <strong>Royal Mail Pick-Up Stanchion &amp; Drop-Off Net</strong> on Outer Mainline South (<code>Circuit 2</code>).</li>
  </ul>

  <div class="running-footer">
    <span>Operator's Manual &bull; Edition 301226</span>
    <span class="page-num">3</span>
  </div>
</section>

<!-- ==================== PAGE 4: VIEWPOINTS, AUDIO & SAVE/LOAD ==================== -->
<section class="page interior">
  <div class="running-header">
    <span>Model Railway Simulator</span>
    <span>2. Viewpoints &amp; Environment</span>
  </div>

  <h1 class="sec-title">3D Viewpoints &amp; Controls</h1>
  <p>
    Explore the 5-circuit layout from nine 3D camera angles (including First-Person
    Driver&#39;s Cab &amp; Cinematic Auto-Tour) or freely orbit the living room table.
  </p>

  <table>
    <thead>
      <tr>
        <th style="width:12%;">Key</th>
        <th style="width:30%;">Preset</th>
        <th>Best Used For</th>
      </tr>
    </thead>
    <tbody>
      <tr><td><code>1</code></td><td><strong>3D Overview</strong></td><td>Full 5-circuit grand baseboard &amp; living room</td></tr>
      <tr><td><code>2</code></td><td><strong>Tabletop</strong></td><td>Overhead architectural view of all 5 loops</td></tr>
      <tr><td><code>3</code></td><td><strong>Trackside</strong></td><td>Low eye-level view across station &amp; viaduct</td></tr>
      <tr><td><code>4</code></td><td><strong>Station</strong></td><td>Oakworth Main Platforms 1&ndash;3 &amp; footbridge</td></tr>
      <tr><td><code>5</code></td><td><strong>Goods Yard</strong></td><td>Shunting Sidings 1&ndash;4 &amp; Goods Shed <strong>Coal Loader</strong></td></tr>
      <tr><td><code>6</code></td><td><strong>Engine Shed</strong></td><td>Turntable, Shed Bays 1&ndash;2 &amp; cylindrical <strong>Water Tower</strong></td></tr>
      <tr><td><code>7</code></td><td><strong>Follow</strong></td><td>Dynamic 3D chase camera tracking your selected loco</td></tr>
      <tr><td><code>8</code></td><td><strong>Driver&#39;s Cab</strong></td><td>First-person HUD (MPH, Signal, Coal/Water) &bull; <code>P</code>=PiP</td></tr>
      <tr><td><code>9</code></td><td><strong>Auto-Tour</strong></td><td>Hands-free cinematic tour of layout highlights</td></tr>
    </tbody>
  </table>

  <h2 class="sub-title">Camera, Touch, Cinema Mode &amp; Direct Clicking</h2>
  <ul>
    <li><strong>Mouse / Touch / Keys:</strong> Drag/1-finger orbit, right-drag/2-finger pan, wheel/pinch or <code>+</code>/<code>&minus;</code> zoom; <code>Arrows</code>, <code>Q</code>/<code>E</code>, <code>V</code> <strong>Spotter</strong>, <code>Tab</code>/<code>[</code>/<code>]</code> switch loco.</li>
    <li><strong>Cinema &amp; Gamepad:</strong> <code>F</code> full-screen (<code>H</code> menus, <code>C</code> HUD, <code>D</code> Timetable, tap <strong>Exit Cinema</strong>); drag dial or <code>&minus;</code>/<code>+</code>; Gamepad (Stick Y, A whistle, B Stop, LB/RB).</li>
    <li><strong>Direct 3D Click / Tap:</strong> Locos, turnouts, signals, turntable, <strong>Water Crane</strong>, or <strong>Coal Loader</strong> (steam coal &amp; yard coal wagons).</li>
  </ul>

  <h2 class="sub-title">Weather, Spatial Audio, Timetable &amp; Save</h2>
  <ul>
    <li><strong>5 Weather Modes (<code>L</code>):</strong> Daylight, Dusk, Rainy Night, <strong>Winter Snow</strong> (frost &amp; wind), and Morning (birdsong).</li>
    <li><strong>Spatial Audio (<code>M</code>, ON default) &amp; Timetable:</strong> Chuffs, diesel thrum, whistles, bell, tunnel acoustics; <strong>Timetable</strong> (PA <code>A</code>, Pause, 0.5&times;&ndash;4&times;, Debrief, <strong>Builder</strong> templates, <strong>Kid Mode</strong>, <strong>Raw JSON</strong>), <strong>Inglenook</strong> &amp; <strong>+ Save Route</strong>.</li>
    <li><strong>Photo, GFX &amp; Save:</strong> PNG postcards (<strong>Photo</strong>), <strong>GFX: High/Eco</strong> (instanced track), <strong>Save/Load</strong> &amp; <strong>Export/Import</strong> <code>.json</code>.</li>
  </ul>

  <div class="callout">
    <div class="callout-title">Display &amp; Performance</div>
    <p>
      <strong>Desktop / Chromebook:</strong> 1280&times;720+ ideal (1024&times;768 min; 1920&times;1080 optimal).
      <strong>Tablets / iPads:</strong> Supported in landscape &amp; portrait with scrollable toolbars,
      touch-sized controls, and auto-collapsed Signal Box on narrow screens.
    </p>
  </div>

  <div class="running-footer">
    <span>Operator's Manual &bull; Edition 301226</span>
    <span class="page-num">4</span>
  </div>
</section>

<!-- ==================== PAGE 5: FLEET ROSTER (8 TRAINS) ==================== -->
<section class="page interior">
  <div class="running-header">
    <span>Model Railway Simulator</span>
    <span>3. Fleet Roster</span>
  </div>

  <h1 class="sec-title">Fleet Roster (8 Locomotives)</h1>
  <p>
    Select any of the eight locomotives on the Power Controller deck or click directly
    in 3D. Every vehicle features 3D wheels, bogies, and steam coupling rods.
  </p>

  <div class="fleet-card">
    <div class="swatch" style="background:#3b8c36;"></div>
    <div class="fleet-body">
      <h3>4472 Flying Scotsman &mdash; LNER Class A3 (Steam)</h3>
      <div class="fleet-meta">Outer Loop (Platform 1) &bull; Loco + Tender + 3 Pullman Coaches</div>
      <p>Apple Green Pacific express with chime whistle and puffing chimney steam.</p>
    </div>
  </div>

  <div class="fleet-card">
    <div class="swatch" style="background:#1f4d32;"></div>
    <div class="fleet-body">
      <h3>D3022 Class 08 &mdash; BR Green Diesel Shunter</h3>
      <div class="fleet-meta">Goods Yard Siding 2 &bull; Shunter + Plank Wagon + Brake Van</div>
      <p>0-6-0 yard workhorse for shunting wagons and clearing uncoupled coaches.</p>
    </div>
  </div>

  <div class="fleet-card">
    <div class="swatch" style="background:#1a4c8a;"></div>
    <div class="fleet-body">
      <h3>47401 Class 47 &mdash; BR Blue Diesel</h3>
      <div class="fleet-meta">Inner Loop South &bull; Loco + 2 BR Mk2 Coaches</div>
      <p>Brush Type 4 mainline diesel with twin-tone horn and yellow cab ends.</p>
    </div>
  </div>

  <div class="fleet-card">
    <div class="swatch" style="background:#1e5aa8;"></div>
    <div class="fleet-body">
      <h3>4468 Mallard &mdash; LNER Class A4 Streamlined (Steam)</h3>
      <div class="fleet-meta">Main Station Platform 3 &bull; Steep A4 + 8-Wheel Tender (52 Coal Blocks) + 2 Teak</div>
      <p>Garter Blue wedge-nose record-breaker; throw <code>P8</code> to enter the Inner Loop.</p>
    </div>
  </div>

  <div class="fleet-card">
    <div class="swatch" style="background:#1b5e3a;"></div>
    <div class="fleet-body">
      <h3>55009 Alycidon &mdash; BR Class 55 Deltic (Diesel)</h3>
      <div class="fleet-meta">Circuit 3 (South Central) &bull; Twin-Nose Deltic + 2 BR Mk2 Coaches</div>
      <p>Two-tone green express diesel with sculpted noses and lime waist stripe.</p>
    </div>
  </div>

  <div class="fleet-card">
    <div class="swatch" style="background:#1d4d2c;"></div>
    <div class="fleet-body">
      <h3>6000 King George V &mdash; GWR King Class (Steam)</h3>
      <div class="fleet-meta">Circuit 4 (North Parkway) &bull; 4-6-0 Steam + Tender + 2 GWR Coaches</div>
      <p>Brunswick green &amp; brass Great Western flagship with chocolate &amp; cream coaches.</p>
    </div>
  </div>

  <div class="fleet-card">
    <div class="swatch" style="background:#1b4985;"></div>
    <div class="fleet-body">
      <h3>43002 InterCity 125 &mdash; BR Class 43 HST (Diesel)</h3>
      <div class="fleet-meta">Circuit 5 (Southgate) &bull; High-Speed Power Car + 2 InterCity Mk3 Coaches</div>
      <p>Iconic blue &amp; yellow wedge-nose express built for fast Grand Perimeter running.</p>
    </div>
  </div>

  <div class="fleet-card">
    <div class="swatch" style="background:#8b1824;"></div>
    <div class="fleet-body">
      <h3>6229 Duchess of Hamilton &mdash; LMS Coronation Class (Steam)</h3>
      <div class="fleet-meta">Engine Shed Bay 1 &bull; Bullet-Nose Pacific + 6-Wheel Tender (52 Coal Blocks)</div>
      <p>1938 Crimson Lake &amp; Gold streamliner; her 2 <i>Coronation Scot</i> coaches wait on Yard Siding 4.</p>
    </div>
  </div>

  <div class="running-footer">
    <span>Operator's Manual &bull; Edition 301226</span>
    <span class="page-num">5</span>
  </div>
</section>

<!-- ==================== PAGE 6: ANALOGUE POWER CONTROLLER ==================== -->
<section class="page interior">
  <div class="running-header">
    <span>Model Railway Simulator</span>
    <span>4. Power Controller</span>
  </div>

  <h1 class="sec-title">Driving with the Power Controller</h1>
  <p>
    The bottom console replicates a classic vintage British analogue power
    controller. Each of the eight locomotives maintains its own independent
    throttle and direction setting, allowing you to run up to eight trains at
    once across all five circuits.
  </p>

  <h2 class="sub-title">Controller Functions</h2>
  <ul>
    <li><strong>Locomotive Selector (8 Tabs):</strong> Click any of the eight loco cards to attach the rotary dial to that train. Other trains keep running at their last set speed.</li>
    <li><strong>Direction Switch (<code>FWD</code> / <code>OFF</code> / <code>REV</code>):</strong> Select forward travel, neutral cut-off, or reverse. Setting <code>OFF</code> coasts the locomotive smoothly to a halt.</li>
    <li><strong>Rotary Speed Dial (0%&ndash;100%):</strong> Drag up/down, scroll, or press <code>W</code> / <code>S</code>. Heavy starts (<code>&ge; 85%</code>) emit realistic <strong>wheel-slip sparks</strong>.</li>
    <li><strong>Whistle / Horn (<code>Space</code>):</strong> Steam chime whistle w/ steam burst on 4472 / 4468 / 6000 / 6229 or BR diesel horn on D3022 / 47401 / 55009 / 43002.</li>
    <li><strong>AI Auto-Driver (<code>Auto-Drive</code>):</strong> Cruises automatically, pauses 3.5s at stations with an arrival chime &amp; guard&#39;s whistle, and obeys Red signals.</li>
    <li><strong>Consist Builder (<code>Consist</code>) &amp; <code>Spot TT</code>:</strong> Add extra coaches (incl. <i>LMS Coronation Scot</i> &amp; <i>Royal Mail TPO</i>) or wagons (up to 8), spawn yard stock, or centre your loco on the 88-unit turntable bridge.</li>
    <li><strong>All-Stop (<code>X</code>) &amp; Rerail (<code>R</code>):</strong> Cut power to all eight locos immediately, or clear overloads and reset derailed trains.</li>
  </ul>

  <div class="callout">
    <div class="callout-title">Recommended Operating Speeds</div>
    <p>
      <strong>Shunting &amp; Coupling:</strong> 15%&ndash;25% throttle (under 28 speed units) &bull;
      <strong>Crossovers / Shed Entry:</strong> 20%&ndash;30% &bull;
      <strong>Mainline Cruise:</strong> 55%&ndash;75% &bull;
      <strong>Express Sprint:</strong> 80%&ndash;100%.
    </p>
  </div>

  <h2 class="sub-title">Living Layout &amp; Interlocked Level Crossing</h2>
  <p>
    Steam coupling rods oscillate with glowing fireboxes past 3D station boards,
    telegraph poles, fencing, smoking Yorkshire village cottages, and the <strong>Interlocked East
    Level Crossing</strong> (with UK left-hand Routemaster bus &amp; saloon car traffic) where barriers lower on train approach and give a vehicle already on the rails a short grace period to clear.
  </p>

  <div class="running-footer">
    <span>Operator's Manual &bull; Edition 301226</span>
    <span class="page-num">6</span>
  </div>
</section>

<!-- ==================== PAGE 7: COUPLING & SHUNTING ==================== -->
<section class="page interior">
  <div class="running-header">
    <span>Model Railway Simulator</span>
    <span>5. Coupling &amp; Shunting</span>
  </div>

  <h1 class="sec-title">Coupling, Uncoupling &amp; Shunting</h1>
  <p>
    Rolling stock can be uncoupled anywhere on the layout and re-coupled from
    either the front or rear buffer using exact buffer-to-buffer OBB contact
    detection.
  </p>

  <h2 class="sub-title">Uncoupling Rolling Stock</h2>
  <ol>
    <li>Bring your train to a smooth stop (0% throttle).</li>
    <li>Click <strong>Uncouple Rear</strong> or press <code>U</code> to detach the outermost carriage or wagon, leaving it stationary on the track.</li>
    <li>Repeat <code>U</code> to detach additional carriages. The simulator always keeps the locomotive (and tender on steam locos) intact.</li>
  </ol>

  <h2 class="sub-title">Coupling (Front or Rear Buffer)</h2>
  <ol>
    <li>Align the track route toward the stationary carriages or wagons.</li>
    <li>Approach slowly at <strong>15%&ndash;25% throttle</strong> (speed <code>&lt; 28</code>) in either <code>FWD</code> (front buffer) or <code>REV</code> (rear buffer).</li>
    <li>The moment the buffers touch, the vehicles <strong>automatically couple</strong> with a metallic clink and the locomotive halts cleanly&mdash;never clipping through carriages.</li>
    <li>You can now haul the carriages behind the engine or propel them ahead of it.</li>
  </ol>

  <div class="callout warn">
    <div class="callout-title">Watch Your Approach Speed</div>
    <p>
      Hitting stationary rolling stock at speed <code>&ge; 28</code> triggers a
      collision derailment and cuts track power instead of coupling.
    </p>
  </div>

  <h2 class="sub-title">Clearing Carriages Off the Main Line</h2>
  <p>
    When you uncouple an express locomotive to send it to the turntable or
    Engine Shed, dispatch <strong>D3022 Class 08</strong> (or <strong>47401</strong>)
    to clear the stationary coaches:
  </p>
  <ol>
    <li>Set <code>P11</code> to Diverging and drive <code>D3022</code> out of the Goods Yard (use crossovers <code>P1</code>&ndash;<code>P6</code> and <code>P16</code>&ndash;<code>P27</code> to reach any circuit).</li>
    <li>Couple gently at 15%&ndash;25% throttle, then stow the coaches inside <strong>Platform 3 (<code>P7/P8</code>)</strong> or <strong>Goods Yard Sidings 1&ndash;4</strong>.</li>
    <li>Press <code>U</code> to detach the coaches and return <code>D3022</code> to the yard.</li>
  </ol>

  <div class="running-footer">
    <span>Operator's Manual &bull; Edition 301226</span>
    <span class="page-num">7</span>
  </div>
</section>

<!-- ==================== PAGE 8: POINTS & SIGNAL BOX ==================== -->
<section class="page interior">
  <div class="running-header">
    <span>Model Railway Simulator</span>
    <span>6. Points &amp; Signal Box</span>
  </div>

  <h1 class="sec-title">Points (P1&ndash;P27) &amp; Signal Box</h1>
  <p>
    Twenty-seven powered turnouts control every junction across all five
    circuits. Each point has a 3D point-motor box and glowing indicator:
    <span class="dot" style="background:#2ecc71;"></span><strong>Green</strong> = Normal,
    <span class="dot" style="background:#f39c12;"></span><strong>Amber</strong> = Diverging.
  </p>

  <h2 class="sub-title">Turnout Directory (P1&ndash;P27)</h2>
  <table>
    <thead>
      <tr><th style="width:22%;">Points</th><th>Location &amp; Function</th></tr>
    </thead>
    <tbody>
      <tr><td><code>P1</code>&ndash;<code>P6</code></td><td>NW &amp; SE inward, SW outward crossovers (Outer &harr; Inner Loop)</td></tr>
      <tr><td><code>P7</code> / <code>P8</code></td><td>Main Station Platform 3 West &amp; East Loop</td></tr>
      <tr><td><code>P9</code> / <code>P10</code></td><td>Elevated Stone Viaduct West Climb &amp; East Descent</td></tr>
      <tr><td><code>P11</code>&ndash;<code>P14</code></td><td>Goods Yard Entry &amp; Sidings 1&ndash;4 Fan Switches</td></tr>
      <tr><td><code>P15</code></td><td>Engine Shed &amp; Turntable Lead (Inner SW)</td></tr>
      <tr><td><code>P16</code>&ndash;<code>P19</code></td><td>NE outward &amp; SW inward crossovers (Outer &harr; Circuit 3)</td></tr>
      <tr><td><code>P20</code>&ndash;<code>P23</code></td><td>NW outward &amp; SE inward crossovers (Circuit 3 &harr; Circuit 4)</td></tr>
      <tr><td><code>P24</code>&ndash;<code>P27</code></td><td>NE outward &amp; SW inward crossovers (Circuit 4 &harr; Circuit 5)</td></tr>
    </tbody>
  </table>

  <h2 class="sub-title">Signal Box Diagram (<code>B</code>) &amp; Interlocking</h2>
  <p>
    Press <code>B</code> (or click <strong>Signal Box</strong>) to toggle the
    live 5-circuit diagram showing block occupancy, all 8 trains, 27 points, and
    12 signals. Click <strong>Expand (<code>&#10530;</code>)</strong> for full-screen
    control, use the <strong>One-Click Route Presets</strong> (<em>All Straight</em>,
    <em>Outer &rarr; Inner</em>, <em>Inner &rarr; Outer</em>, <em>Outer &rarr; Viaduct</em>,
    <em>P3 Exit</em>, <em>Yard Out</em>), or open <strong>Departures</strong>
    (with live <strong>Timetable Clock</strong>) and <strong>Missions</strong>.
    Active signaller routes glow in train colours and pending requests appear as
    dashed amber lines; grant them here or with <code>G</code>/<code>Y</code>.
  </p>

  <div class="callout">
    <div class="callout-title">Signal Box Interlocking &amp; Spring Points</div>
    <p>
      Enable <strong><code>Interlock: On</code></strong> to lock turnouts under
      occupying trains. At low speeds (<code>&lt; 30</code>), trailing through a
      point set against your train springs the blades safely; at speed (<code>&ge; 30</code>), it derails.
      Route-preset points <strong>auto-normalise</strong> once the train has fully
      cleared them, so the next lap stays safe.
    </p>
  </div>

  <div class="running-footer">
    <span>Operator's Manual &bull; Edition 301226</span>
    <span class="page-num">8</span>
  </div>
</section>

<!-- ==================== PAGE 9: SIGNALLING & SAFETY ==================== -->
<section class="page interior">
  <div class="running-header">
    <span>Model Railway Simulator</span>
    <span>7. Signalling &amp; Safety</span>
  </div>

  <h1 class="sec-title">Signalling (S1&ndash;S12) &amp; Safety</h1>
  <p>
    Twelve interactive signals (semaphore arms and colour-light posts) cover
    all five circuits. Click any signal in 3D or on the Signal Box Diagram to
    cycle: <code>AUTO</code> &rarr; <code>RED</code> &rarr; <code>GREEN</code>.
    <strong>Route-Aware <code>AUTO</code>:</strong> checks the active route (including diverging blocks!).
    <span class="dot" style="background:#e74c3c;"></span><strong>Red</strong> = occupied,
    <span class="dot" style="background:#f39c12;"></span><strong>Amber</strong> = clear diverge,
    <span class="dot" style="background:#2ecc71;"></span><strong>Green</strong> = clear.
  </p>

  <table>
    <thead>
      <tr><th style="width:10%;">ID</th><th style="width:33%;">Signal Name</th><th style="width:17%;">Type</th><th>Watched Blocks / Point</th></tr>
    </thead>
    <tbody>
      <tr><td><code>S1</code></td><td>Outer West Home</td><td>Semaphore</td><td><code>station_p1</code> + <code>P1</code></td></tr>
      <tr><td><code>S2</code></td><td>Platform 1 Starter</td><td>Colour</td><td><code>outer_ne</code>, <code>outer_e</code></td></tr>
      <tr><td><code>S3</code></td><td>Outer South Home</td><td>Colour</td><td><code>outer_s</code>, <code>outer_sw</code> + <code>P5</code></td></tr>
      <tr><td><code>S4</code></td><td>Inner P2 Starter</td><td>Colour</td><td><code>inner_ne</code>, <code>inner_e</code></td></tr>
      <tr><td><code>S5</code></td><td>Viaduct Approach</td><td>Semaphore</td><td><code>viaduct_main</code>, <code>station_p2</code></td></tr>
      <tr><td><code>S6</code></td><td>Goods Yard Shunt</td><td>Colour</td><td><code>inner_s</code> + <code>P11</code></td></tr>
      <tr><td><code>S7</code></td><td>South Central Starter</td><td>Colour</td><td><code>c3_sw</code>, <code>c3_w</code> + <code>P19</code></td></tr>
      <tr><td><code>S8</code></td><td>Circuit 3 NW Home</td><td>Semaphore</td><td><code>c3_n</code>, <code>c3_ne</code> + <code>P20</code></td></tr>
      <tr><td><code>S9</code></td><td>North Parkway Starter</td><td>Colour</td><td><code>c4_ne</code>, <code>c4_e</code> + <code>P24</code></td></tr>
      <tr><td><code>S10</code></td><td>Circuit 4 South Home</td><td>Colour</td><td><code>c4_s</code>, <code>c4_sw</code> + <code>P23</code></td></tr>
      <tr><td><code>S11</code></td><td>Southgate Starter</td><td>Colour</td><td><code>c5_sw</code>, <code>c5_w</code> + <code>P27</code></td></tr>
      <tr><td><code>S12</code></td><td>Perimeter North Home</td><td>Semaphore</td><td><code>c5_ne</code>, <code>c5_e</code> + <code>P25</code></td></tr>
    </tbody>
  </table>

  <div class="callout">
    <div class="callout-title">Signaller AI &amp; Route Reservation</div>
    <p>
      Every train requests a safe path. The signaller checks block occupancy,
      platform claims and point locks, reserves the <strong>whole route</strong>
      atomically, then releases it behind the train. <code>Y</code> toggles
      <strong>AUTO / MANUAL</strong>; in manual mode grant each request in the
      Signal Box panel or press <code>G</code> (<code>Shift+G</code> grants all).
      A train with no clear road holds at the protecting signal.
    </p>
  </div>

  <div class="callout warn">
    <div class="callout-title">ATP Auto-Stop, Speed Limits &amp; Overload</div>
    <p>
      Enable <strong><code>ATP: On</code></strong> to auto-brake trains before Red signals, and
      <strong><code>Speed Limit: On</code></strong> for realistic crossover/yard overspeed derailments.
      Collisions or buffer strikes above <code>20</code> flash Overload; press <code>R</code> to rerail.
    </p>
  </div>

  <div class="running-footer">
    <span>Operator's Manual &bull; Edition 301226</span>
    <span class="page-num">9</span>
  </div>
</section>

<!-- ==================== PAGE 10: ENGINE SHED & TURNTABLE ==================== -->
<section class="page interior">
  <div class="running-header">
    <span>Model Railway Simulator</span>
    <span>8. Engine Shed &amp; Turntable</span>
  </div>

  <h1 class="sec-title">Engine Shed, Turntable &amp; Servicing</h1>
  <p>
    The south-west depot is reached via a smooth <code>60&deg;</code> sweeping curve
    into a dead-straight radial lead onto the full-diameter <strong>88-unit</strong> motorised
    turntable bridge (fitting full-length Pacifics + tenders with gentle
    pit-wall stops), alongside an open-front two-bay brick Engine Shed and interactive
    <strong>Water Crane</strong> &amp; <strong>Coal Loader</strong> for steam servicing.
  </p>

  <h2 class="sub-title">Turntable Alignment Cycle (<code>T</code>)</h2>
  <p>
    Press <code>T</code> or click the turntable pit in 3D to step smoothly
    through its four indexed positions:
  </p>
  <ol>
    <li><strong>Approach (0&deg;):</strong> Aligned with the shed entry road from <code>P15</code> (exit <code>FWD</code>).</li>
    <li><strong>Shed Bay 1:</strong> Northern covered bay&mdash;home to <strong>6229 Duchess of Hamilton</strong>.</li>
    <li><strong>Shed Bay 2:</strong> Southern covered bay&mdash;drive <code>FWD</code> nose-first straight in.</li>
    <li><strong>Approach (180&deg;):</strong> Full half-turn back to <code>P15</code> (exit <code>FWD</code> turned, or <code>REV</code> from Shed Bay 1!).</li>
  </ol>

  <h2 class="sub-title">Driving Duchess Out &amp; Using <code>Spot TT</code></h2>
  <ol>
    <li>Press <code>6</code> for the <strong>Engine Shed</strong> camera and select <strong>6229 Duchess of Hamilton</strong>.</li>
    <li>Press <code>T</code> to align <strong>Shed Bay 1</strong>, then drive <code>FWD</code> (<code>~25%</code>) &mdash; she stops cleanly on the 88-unit bridge. Align <strong>Approach (0&deg;)</strong> and drive <code>FWD</code> (or <strong>180&deg;</strong> and <code>REV</code>) onto <code>P15</code>, then couple her 2 <i>Coronation Scot</i> coaches on <strong>Yard Siding 4</strong>!</li>
    <li>For any other loco, click <strong><code>Spot TT</code></strong> to align <code>P15</code> &amp; the turntable to <strong>Approach (0&deg;)</strong>, uncouple trailing coaches, and centre the loco (and tender) on the 88-unit bridge.</li>
  </ol>

  <div class="callout">
    <div class="callout-title">Interactive Steam Servicing (Coal &amp; Water)</div>
    <p>
      Steam locos consume <strong>Coal</strong> &amp; <strong>Water</strong> (live in
      <code>8</code> Driver&#39;s Cab). Click the grey cylindrical <strong>Water
      Tower</strong> beside the Engine Shed (<code>6</code>) to refill Water, or the
      square <strong>Coal Loader</strong> by the Goods Shed (<code>5</code>) to refill Coal to <code>100%</code>!
    </p>
  </div>

  <div class="running-footer">
    <span>Operator's Manual &bull; Edition 301226</span>
    <span class="page-num">10</span>
  </div>
</section>

<!-- ==================== PAGE 11: TUTORIALS & SHORTCUTS ==================== -->
<section class="page interior">
  <div class="running-header">
    <span>Model Railway Simulator</span>
    <span>9. Tutorials &amp; Shortcuts</span>
  </div>

  <h1 class="sec-title">Guided Operating Sessions</h1>

  <h2 class="sub-title">Session A: Express Run Over the Stone Viaduct</h2>
  <p>
    Click once to start audio (<strong>ON by default</strong>; <code>M</code> mutes) and press <code>1</code> for Overview. Select
    <strong>4472 Flying Scotsman</strong>, set <code>FWD</code> at 65%
    throttle, and press <code>Space</code>. Throw <code>P1</code> &amp;
    <code>P2</code> to Diverging to cross onto the Inner Loop, then throw
    <code>P9</code> to Diverging so Scotsman climbs onto the 5-arch viaduct and
    through the tunnel. Switch to <code>8</code> for Cab View or <code>F</code>
    for full-screen Cinema Mode!
  </p>

  <h2 class="sub-title">Session B: Timetable Service Mode, Builder &amp; Kid Mode</h2>
  <p>
    Open <strong>Timetable &rarr; Start Day</strong> for <strong>24 booked services</strong>
    (opening with the P1 &harr; South Central swap), live status, <strong>Pause</strong>,
    <strong>Speed</strong>, <strong>Debrief</strong>, and <strong>Station PA</strong>
    (<code>A</code>, ON). Toggle <strong>MANUAL</strong> (<code>Y</code>) and grant
    routes with <code>G</code>; use <strong>Editor</strong> for templates (<em>Default Day,
    Gentle Branch, Busy Express, Grand Crossover, Blank Slate</em>), <strong>Kid Mode</strong>, or
    <strong>Raw JSON</strong>. Click <strong>Stop</strong> for manual driving (restores
    off-stage trains) or <code>R</code> (<strong>Rerail / Reset</strong>) for the default layout.
  </p>

  <h2 class="sub-title">Session C: Goods Yard Shunting, Coal &amp; Royal Mail TPO</h2>
  <p>
    Press <code>5</code> (Goods Yard) and select <strong>D3022</strong>. Check
    <strong>Missions</strong> for an <strong>Inglenook Shunting Order</strong>,
    click the <strong>Coal Loader</strong> to load coal wagons, couple rakes at
    20% throttle, and press <code>U</code> to uncouple on target sidings. For
    <strong>Mission 5 (Royal Mail Express)</strong>, add
    <strong><code>+ Royal Mail TPO</code></strong> to <strong>4472 Flying Scotsman</strong>
    and run <code>FWD</code> at 40%&ndash;65% past the Outer South pick-up &amp; net.
  </p>

  <h2 class="sub-title">Keyboard Quick Reference</h2>
  <table style="font-size:7.4pt;">
    <thead>
      <tr><th style="width:18%;">Key</th><th style="width:32%;">Action</th><th style="width:19%;">Key</th><th>Action</th></tr>
    </thead>
    <tbody>
      <tr><td><code>1</code>&ndash;<code>9</code> / <code>V</code></td><td>Views (<code>8</code>=Cab) / Spotter</td><td><code>Space</code></td><td>Whistle / Horn</td></tr>
      <tr><td><code>Arrows</code> / <code>Q</code> <code>E</code></td><td>Pan / Orbit Yaw</td><td><code>+</code> / <code>&minus;</code></td><td>Zoom In / Out</td></tr>
      <tr><td><code>Tab</code> / <code>[</code> / <code>]</code></td><td>Switch Locomotive</td><td><code>W</code> / <code>S</code></td><td>Throttle Up / Down</td></tr>
      <tr><td><code>F</code> / <code>H</code> / <code>Esc</code></td><td>Cinema / Hide / Exit</td><td><code>C</code> / <code>D</code></td><td>Cinema HUD / Timetable</td></tr>
      <tr><td><code>L</code> / <code>M</code> / <code>A</code></td><td>Weather / Mute Audio (ON) / PA</td><td><code>U</code> / <code>T</code></td><td>Uncouple / Turntable</td></tr>
      <tr><td><code>B</code> / <code>P</code></td><td>Signal Box / PiP Cab</td><td><code>R</code> / <code>X</code> / <code>?</code></td><td>Reset / Stop / Help</td></tr>
      <tr><td><code>G</code> / <code>Shift+G</code></td><td>Grant Route / Grant All</td><td><code>Y</code></td><td>Signaller Auto / Manual</td></tr>
    </tbody>
  </table>

  <div class="running-footer">
    <span>Operator's Manual &bull; Edition 301226</span>
    <span class="page-num">11</span>
  </div>
</section>

<!-- ==================== PAGE 12: BACK COVER (CREDITS) ==================== -->
<section class="page back-cover">
  <div class="back-frame"></div>

  <div>
    <div class="back-badge">Credits &amp; Colophon</div>
    <h1 class="back-title">Built with Google's<br />Antigravity &amp; Gemini AI</h1>
    <p class="back-lead">
      <strong>Model Railway Simulator</strong> was conceived, engineered,
      visually refined, and documented through an interactive pair-programming
      collaboration powered by <strong>Google's Antigravity</strong> agentic
      coding platform and <strong>Google Gemini AI models</strong>.
    </p>

    <div class="credit-panel">
      <h3>How It Was Created</h3>
      <ul>
        <li><strong>Agentic Architecture (Antigravity):</strong> Iterative code generation, 3D geometry &amp; clearance verification, automated headless browser testing, and single-file HTML5 bundling.</li>
        <li><strong>Intelligence &amp; Design (Gemini AI Models):</strong> 5-circuit spline track graph math, 2D OBB buffer-to-buffer collision physics, Three.js living-room scenery, procedural Web Audio synthesis, and bespoke cover illustration.</li>
        <li><strong>Human Direction:</strong> Layout authenticity, British OO-gauge 8-train fleet selection, signal-box usability, turntable mechanics, and continuous hands-on playtesting.</li>
      </ul>
    </div>

    <div class="credit-panel">
      <h3>Technical Highlights</h3>
      <p>
        Built with pure JavaScript, HTML5 Canvas, WebGL via Three.js (r128),
        and zero-dependency Web Audio API synthesis&mdash;packaged into a
        portable standalone HTML5 application alongside this print-ready
        12-page A5 operator's booklet (with 3mm print bleed).
      </p>
    </div>
  </div>

  <div class="back-colophon">
    <div>
      <strong>Model Railway Simulator</strong><br />
      5-Circuit 3D OO-Gauge Layout<br />
      A5 + 3mm Bleed (154mm &times; 216mm)
    </div>
    <div style="text-align:right;">
      <strong>Edition 301226</strong><br />
      Google Antigravity &bull; Gemini AI<br />
      Print-Ready A5 Booklet
    </div>
  </div>
</section>

</body>
</html>
"""

OUT_HTML.parent.mkdir(parents=True, exist_ok=True)
OUT_HTML.write_text(HTML, encoding="utf-8")

# Prefer a real Chromium if present (pixel-identical to the original build);
# otherwise fall back to cached Playwright Chromium or WeasyPrint.
browser = next(
    (
        name
        for name in (
            "chromium",
            "chromium-browser",
            "google-chrome",
            "google-chrome-stable",
        )
        if shutil.which(name)
    ),
    None,
)
if not browser:
    pw_shell = sorted(pathlib.Path.home().glob(".cache/ms-playwright/chromium_headless_shell-*/chrome-headless-shell-linux64/chrome-headless-shell"))
    if pw_shell:
        browser = str(pw_shell[-1])
if not browser:
    pw_hits = sorted(pathlib.Path.home().glob(".cache/ms-playwright/chromium-*/chrome-linux64/chrome"))
    if pw_hits:
        browser = str(pw_hits[-1])

if browser:
    profile_dir = WORK_DIR / "chrome-profile"
    profile_dir.mkdir(parents=True, exist_ok=True)
    env = os.environ.copy()
    env["XDG_CONFIG_HOME"] = str(WORK_DIR)
    env["XDG_CACHE_HOME"] = str(WORK_DIR)
    subprocess.run(
        [
            browser,
            "--headless",
            "--no-sandbox",
            "--disable-gpu",
            "--disable-dev-shm-usage",
            f"--user-data-dir={profile_dir}",
            "--no-pdf-header-footer",
            f"--print-to-pdf={OUT_PDF}",
            f"file://{OUT_HTML}",
        ],
        env=env,
        check=True,
    )
else:
    try:
        from weasyprint import HTML as WeasyHTML
    except ImportError as exc:  # pragma: no cover
        raise SystemExit(
            "No Chromium found and WeasyPrint is not installed. "
            "Install one of them, or run: pip install weasyprint"
        ) from exc
    WeasyHTML(filename=str(OUT_HTML)).write_pdf(str(OUT_PDF))

print("Generated:", OUT_PDF, OUT_PDF.stat().st_size, "bytes")
