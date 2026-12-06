#!/usr/bin/env python3
"""Render a single-page A4 Quick Start Guide PDF.

Includes web access & multi-device installation instructions at the top,
a complete summary of all features and operations, all 6 guided tutorials,
and every keyboard, mouse, touch/iPad, and gamepad command on one A4 page.

Run with:
    python3 source/build_quickstart_pdf.py
"""

from pathlib import Path

from weasyprint import HTML

SOURCE = Path(__file__).resolve().parent
OUTPUT = SOURCE.parent / "Model_Railway_Sim_QuickStart.pdf"

EDITION = "2026"

STYLE = """
@page {
  size: A4;
  margin: 6.2mm 7.5mm 5.5mm 7.5mm;
}

html {
  font-family: "DejaVu Sans", sans-serif;
  font-size: 6.85pt;
  line-height: 1.28;
  color: #1d2722;
}

body { margin: 0; }

/* ---------- Masthead ---------- */
.masthead {
  background: #10251c;
  color: #f2ece0;
  padding: 2.6mm 4.2mm 2.4mm;
  border-bottom: 1.2mm solid #c9962c;
  margin-bottom: 2.2mm;
  position: relative;
}

.kicker {
  font-size: 5.8pt;
  letter-spacing: 0.2em;
  text-transform: uppercase;
  color: #d9b45a;
  margin-bottom: 0.5mm;
}

.masthead h1 {
  font-size: 14.5pt;
  line-height: 1.02;
  margin: 0;
  color: #ffffff;
  font-weight: 700;
}

.masthead .sub {
  font-size: 6.8pt;
  color: #cfe0d6;
  margin-top: 0.8mm;
}

.masthead .url-badge {
  position: absolute;
  right: 4.2mm;
  top: 2.6mm;
  text-align: right;
  font-size: 6.4pt;
  line-height: 1.3;
}

.masthead .url-badge .live {
  font-family: "DejaVu Sans Mono", monospace;
  font-weight: 700;
  color: #f6d57a;
  font-size: 7.0pt;
}

.masthead .url-badge .repo {
  color: #cfe0d6;
  font-size: 5.8pt;
}

/* ---------- Install banner ---------- */
.install-box {
  background: #f3f7f4;
  border: 0.35mm solid #c5d4cb;
  border-left: 1.1mm solid #c9962c;
  padding: 1.6mm 2.4mm 1.5mm;
  margin-bottom: 2.2mm;
}

.install-title {
  font-size: 7.0pt;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: #17392a;
  margin: 0 0 1.0mm;
}

table.install-grid {
  width: 100%;
  border-collapse: collapse;
  table-layout: fixed;
  font-size: 6.35pt;
}

table.install-grid td {
  width: 33.33%;
  vertical-align: top;
  padding: 0 2.0mm 0 0;
}

table.install-grid td:last-child { padding-right: 0; }

.dev-h {
  font-weight: 700;
  color: #10251c;
  margin-bottom: 0.3mm;
}

.install-note {
  margin-top: 0.9mm;
  padding-top: 0.7mm;
  border-top: 0.2mm solid #d3dfd7;
  font-size: 6.1pt;
  color: #36473e;
}

/* ---------- Section headings ---------- */
h2 {
  font-size: 7.2pt;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: #17392a;
  margin: 0 0 1.0mm;
  padding-bottom: 0.5mm;
  border-bottom: 0.4mm solid #c9962c;
}

h2.wide { margin-top: 2.0mm; }

/* ---------- Two-column grid ---------- */
table.grid {
  width: 100%;
  border-collapse: collapse;
  table-layout: fixed;
}

table.grid td.col {
  width: 50%;
  vertical-align: top;
  padding: 0;
}

table.grid td.col:first-child { padding-right: 3.0mm; }

/* ---------- Lists ---------- */
ul {
  margin: 0;
  padding-left: 3.0mm;
}

li {
  margin: 0 0 0.75mm;
  padding-left: 0.15mm;
}

li::marker { color: #c9962c; }

b, strong { color: #10251c; }

/* ---------- Tutorials ---------- */
.tut {
  margin: 0 0 1.05mm;
  padding-left: 5.4mm;
  position: relative;
}

.tut .tn {
  position: absolute;
  left: 0;
  top: 0.15mm;
  width: 3.9mm;
  height: 3.9mm;
  line-height: 3.9mm;
  text-align: center;
  border-radius: 50%;
  background: #17392a;
  color: #ffffff;
  font-size: 5.8pt;
  font-weight: 700;
}

.tut p { margin: 0; }

.tut .ttl { color: #17392a; font-weight: 700; }

/* ---------- Controls ---------- */
table.keys {
  width: 100%;
  border-collapse: collapse;
  table-layout: fixed;
  font-size: 6.55pt;
}

table.keys td {
  padding: 0.6mm 1.1mm;
  border-bottom: 0.18mm solid #d7e0d9;
  vertical-align: top;
}

table.keys tr:nth-child(even) td { background: #f3f7f4; }

table.keys td.k {
  width: 15.5mm;
  font-family: "DejaVu Sans Mono", monospace;
  font-weight: 700;
  color: #17392a;
  white-space: nowrap;
}

table.keys td.a { width: 47.5mm; }

table.keys td.gap { width: 2.6mm; background: none !important; border: 0; }

table.mouse {
  width: 100%;
  border-collapse: collapse;
  font-size: 6.55pt;
  margin-top: 1.2mm;
}

table.mouse td {
  padding: 0.6mm 1.1mm;
  border-bottom: 0.18mm solid #d7e0d9;
  vertical-align: top;
}

table.mouse tr:nth-child(even) td { background: #f3f7f4; }

table.mouse td.k {
  width: 32mm;
  font-weight: 700;
  color: #17392a;
  white-space: nowrap;
}

/* ---------- Footer ---------- */
.footer {
  margin-top: 1.6mm;
  padding-top: 0.9mm;
  border-top: 0.25mm solid #c7d2cb;
  font-size: 5.8pt;
  color: #627368;
  display: flex;
  justify-content: space-between;
}

.footer b { color: #17392a; }
"""

BODY = """
<section class="masthead">
  <div class="kicker">One-Page A4 Quick Start Guide</div>
  <h1>Model Railway Simulator</h1>
  <div class="sub">5-Circuit OO-Gauge 3D Layout &bull; Timetable Service Mode &bull; Signaller AI &bull; Spatial Web Audio</div>
  <div class="url-badge">
    <div class="live">https://yorkietyke.github.io/Model-Railway/</div>
    <div class="repo">Source &amp; Guides: github.com/Yorkietyke/Model-Railway</div>
  </div>
</section>

<section class="install-box">
  <div class="install-title">Web Access &amp; Installing as an Offline App on Your Device</div>
  <table class="install-grid">
    <tr>
      <td>
        <div class="dev-h">Windows / macOS / Linux / Chromebook</div>
        Open <b>https://yorkietyke.github.io/Model-Railway/</b> in Chrome or Edge. Click the <b>Install</b> icon in the address bar (or menu &rarr; <i>Install app</i>) to add an offline desktop icon. Alternatively, download and double-click <b>Model_Railway_Sim.html</b> to run locally with no internet.
      </td>
      <td>
        <div class="dev-h">iPad &amp; iPhone (Safari)</div>
        Open the web address in <b>Safari</b>, tap the <b>Share</b> button (square with up-arrow), and choose <b>Add to Home Screen</b>. Launches full-screen with offline support and full touch controls. Use <b>landscape</b> orientation for the best layout view.
      </td>
      <td>
        <div class="dev-h">Android Tablets &amp; Phones (Chrome)</div>
        Open the web address in <b>Chrome</b>, tap the <b>&#8942;</b> menu and select <b>Install app</b> (or <i>Add to Home screen</i>). Runs full-screen offline with pinch-zoom, orbit and tap controls. <b>Landscape</b> orientation recommended.
      </td>
    </tr>
  </table>
  <div class="install-note">
    <b>First 30 seconds:</b> Press <b>1</b> for Overview &amp; <b>M</b> to enable sound (tap/click once if muted by browser) &bull; Select a loco tab, choose <b>FWD</b>, raise throttle (<b>W</b> or drag dial) &bull; Click turnouts in 3D or press <b>B</b> for the Signal Box &bull; <b>Recommended display:</b> 1024&times;768+ (8&ndash;10&Prime; tablet landscape / Chromebook; 1280&times;720+ ideal).
  </div>
</section>

<table class="grid">
<tr>
<td class="col">
  <h2>Layout, Fleet &amp; Features</h2>
  <ul>
    <li><b>Five concentric OO circuits &amp; four stations:</b> Oakworth (P1&ndash;P3), South Central, North Parkway and Southgate on a 148&times;84 baseboard inside a furnished heritage living room.</li>
    <li><b>Seven British locomotives:</b> <i>4472 Flying Scotsman</i>, <i>D3022 Class 08</i>, <i>47401 Class 47</i>, <i>4468 Mallard</i>, <i>55009 Deltic Alycidon</i>, <i>6000 King George V</i> and <i>HST 43002</i>, with coaches, wagons and brake vans.</li>
    <li><b>27 turnouts (P1&ndash;P27) &amp; 12 vivid signals (S1&ndash;S12):</b> 5-arch stone viaduct &amp; tunnel, goods yard, engine shed, turntable, water tower, coal loader, Yorkshire village cottages and UK left-hand interlocked level crossing.</li>
    <li><b>Driving physics:</b> 0&ndash;100% throttle &amp; FWD/OFF/REV, wheel-slip sparks (&ge;85% from rest), auto-coupling at 15&ndash;25% throttle (speed &lt;28), steam coal/water consumption, overload, derailment and rerail.</li>
    <li><b>Living scenery &amp; audio:</b> 5 weather/time atmospheres (Daylight, Morning, Dusk, Rainy Night, Winter Snow), smoke, swaying trees, working clock, spatial Web Audio (steam chuffs, rhythmic diesel thrum, whistles/horns, crossing bell, tunnel acoustics).</li>
    <li><b>Utilities:</b> PNG Photo mode, High / Eco graphics toggle (fast instanced track rendering), Save/Load slots and portable JSON export/import.</li>
  </ul>
</td>
<td class="col">
  <h2>Operations, Signalling &amp; Modes</h2>
  <ul>
    <li><b>Signal Box Diagram (B):</b> Click any turnout (green = straight, amber = diverging) or signal; one-click route presets, custom saved routes, interlocking and spring-point trailing protection.</li>
    <li><b>Route-Aware Signals (S1&ndash;S12):</b> Click to cycle <b>AUTO &rarr; RED &rarr; GREEN</b>; block &amp; diverging-route detection, optional <b>ATP</b> automatic braking at red and <b>Interlock</b> point locking under trains.</li>
    <li><b>Signaller AI:</b> Atomic whole-route reservation, platform claims, release-behind, priority &amp; aging, alternative paths, and instant <b>Auto / Manual (Y)</b> working with <b>Grant (G / Shift+G)</b>.</li>
    <li><b>Timetable Service Mode:</b> 24 booked Saturday services (P1 &harr; South Central swap), live status, Pause, 0.5&times;&ndash;4&times; speed, Restart/Stop, <b>D</b> full-screen overlay, and toggleable <b>Station PA (A)</b>.</li>
    <li><b>Debrief &amp; Timetable Editor:</b> 0&ndash;100 operating score (completions, cancellations, punctuality, average/worst delay) plus built-in JSON <b>Editor</b> for custom timetables.</li>
    <li><b>Challenges &amp; Views:</b> Station departure board, guided Missions, Inglenook shunting orders, 9 camera presets (including Cab &amp; Tour), PiP cab (P), Spotter tripod (V), Cinema mode (F) and Cinema HUD (C).</li>
  </ul>
</td>
</tr>
</table>

<h2 class="wide">Guided Tutorials (1&ndash;6)</h2>

<table class="grid">
<tr>
<td class="col">
  <div class="tut"><span class="tn">1</span>
    <p><span class="ttl">Express over the Stone Viaduct.</span> Press <b>M</b> for audio and <b>1</b> for Overview. Select <b>4472 Flying Scotsman</b>, set <b>FWD</b>, open to <b>65%</b> and press <b>Space</b>; ride along with <b>7</b> or <b>8</b>. Approaching the north-west crossover, set <b>P1</b>, <b>P2</b> and <b>P9 Viaduct West Jct</b> to Diverging (amber) to climb the viaduct, pass the tunnel and rejoin the Inner Mainline.</p>
  </div>
  <div class="tut"><span class="tn">2</span>
    <p><span class="ttl">Mallard Sprint.</span> Press <b>4</b> for Station and select <b>4468 Mallard</b> on <b>Platform 3</b>. Check the Class 47 is clear, set <b>P8 Platform 3 East</b> to Diverging, then <b>FWD</b> at <b>80%</b> and watch the streamlined A4 sweep round the East curve.</p>
  </div>
  <div class="tut"><span class="tn">3</span>
    <p><span class="ttl">Goods Yard Shunting.</span> Press <b>5</b> and select <b>D3022 Class 08</b>. Press <b>U</b> to leave the brake van on Siding 2, run <b>FWD 35%</b> clear of P12, stop, then set <b>P12</b> and <b>P13</b> for Siding 3. Reverse at <b>20%</b> into the two loose wagons &mdash; they couple automatically with a clink.</p>
  </div>
</td>
<td class="col">
  <div class="tut"><span class="tn">4</span>
    <p><span class="ttl">Shed, Turntable &amp; Steam Servicing.</span> Press <b>6</b>. Click <b>Spot TT</b> to align P15 and the turntable to Approach 0&deg; and centre the loco. Press <b>T</b> to cycle Shed Bay 1, Shed Bay 2 or Approach 180&deg;, then drive in at <b>20%</b>. Click the <b>Water Tower</b> and <b>Coal Loader</b> to refill, and watch the gauges on <b>8</b>.</p>
  </div>
  <div class="tut"><span class="tn">5</span>
    <p><span class="ttl">Clearing Stock off the Main Line.</span> Uncouple with <b>U</b> (or <b>Spot TT</b>), then bring <b>D3022</b> out via <b>P11</b> Diverging. Approach at <b>15&ndash;25%</b> throttle (below speed 28) to couple, haul coaches into <b>Platform 3</b> or the Goods Yard sidings, stop and press <b>U</b> to detach.</p>
  </div>
  <div class="tut"><span class="tn">6</span>
    <p><span class="ttl">Timetable Day &amp; the Signaller.</span> Open <b>Timetable</b> and press <b>Start Day</b>; routes highlight in train colours on the Signal Box (<b>B</b>). Press <b>Y</b> for Manual, then <b>Grant</b> or <b>G</b> (<b>Shift+G</b> for all). Use Pause / 0.5&times;&ndash;4&times; Speed to inspect moves, <b>Debrief</b> for your score, and <b>Editor</b> for JSON.</p>
  </div>
</td>
</tr>
</table>

<h2 class="wide">All Commands &mdash; Keyboard, Mouse, Touch &amp; Gamepad</h2>

<table class="keys">
<tr>
  <td class="k">1&ndash;9</td><td class="a">Cameras (1 Overview, 4 Station, 7 Follow, 8 Cab, 9 Tour)</td>
  <td class="gap"></td>
  <td class="k">W / S</td><td class="a">Throttle up / down (opening from OFF selects FWD)</td>
</tr>
<tr>
  <td class="k">Arrows</td><td class="a">Pan the 3D layout</td>
  <td class="gap"></td>
  <td class="k">Space</td><td class="a">Sound whistle / horn</td>
</tr>
<tr>
  <td class="k">Q / E</td><td class="a">Orbit camera yaw left / right</td>
  <td class="gap"></td>
  <td class="k">U</td><td class="a">Uncouple rear vehicle</td>
</tr>
<tr>
  <td class="k">+ / &minus;</td><td class="a">Zoom camera in / out</td>
  <td class="gap"></td>
  <td class="k">T</td><td class="a">Rotate turntable</td>
</tr>
<tr>
  <td class="k">Tab / [ / ]</td><td class="a">Cycle selected locomotive</td>
  <td class="gap"></td>
  <td class="k">X</td><td class="a">Emergency All-Stop</td>
</tr>
<tr>
  <td class="k">P</td><td class="a">Toggle PiP driver&rsquo;s cab window</td>
  <td class="gap"></td>
  <td class="k">R</td><td class="a">Rerail / reset layout</td>
</tr>
<tr>
  <td class="k">V</td><td class="a">Trackside spotter tripod camera</td>
  <td class="gap"></td>
  <td class="k">L</td><td class="a">Cycle 5 weather / time-of-day modes</td>
</tr>
<tr>
  <td class="k">F / Esc</td><td class="a">Enter / exit full-screen Cinema Mode</td>
  <td class="gap"></td>
  <td class="k">M / A</td><td class="a">Web Audio / Station PA announcements (Timetable)</td>
</tr>
<tr>
  <td class="k">H</td><td class="a">Hide / show menus</td>
  <td class="gap"></td>
  <td class="k">B</td><td class="a">Toggle Signal Box diagram</td>
</tr>
<tr>
  <td class="k">C / D</td><td class="a">Toggle Cinema HUD / Full-screen Timetable overlay</td>
  <td class="gap"></td>
  <td class="k">Y</td><td class="a">Toggle Signaller Auto / Manual</td>
</tr>
<tr>
  <td class="k">?</td><td class="a">Open in-app Controls &amp; Guide modal</td>
  <td class="gap"></td>
  <td class="k">G / Shift+G</td><td class="a">Grant next clearable route / grant all routes</td>
</tr>
</table>

<table class="mouse">
<tr>
  <td class="k">Mouse</td>
  <td><b>Left-click:</b> select loco, throw turnout, cycle signal, rotate turntable, refill water/coal &bull; <b>Left-drag:</b> orbit/tilt &bull; <b>Right-drag</b> (or Shift+left-drag): pan &bull; <b>Wheel:</b> zoom (or adjust throttle over dial).</td>
</tr>
<tr>
  <td class="k">Touch / iPad</td>
  <td><b>Tap:</b> operate locos/points/signals/turntable &bull; <b>1-finger drag:</b> orbit &bull; <b>2-finger drag / pinch:</b> pan &amp; zoom &bull; <b>Throttle:</b> drag dial or hold <b>&minus;</b>/<b>+</b> &bull; <b>Cinema:</b> tap direction pill, <b>&minus;</b>/<b>+</b>, <b>Timetable</b> or <b>&times; Exit Cinema</b>.</td>
</tr>
<tr>
  <td class="k">Gamepad</td>
  <td><b>Left stick Y:</b> throttle &bull; <b>A:</b> whistle / horn &bull; <b>B:</b> Emergency All-Stop &bull; <b>LB / RB:</b> previous / next locomotive.</td>
</tr>
</table>

<div class="footer">
  <span><b>Play Online:</b> https://yorkietyke.github.io/Model-Railway/</span>
  <span><b>Full Manual:</b> Model_Railway_Sim_Manual.pdf &bull; <b>A5 Booklet:</b> Model_Railway_Sim_A5_Booklet.pdf</span>
  <span>MIT Open Source &bull; Edition {edition}</span>
</div>
"""


def main() -> None:
    html = f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Model Railway Simulator — Quick Start Guide</title>
<style>{STYLE}</style>
</head>
<body>
{BODY.replace("{edition}", EDITION)}
</body>
</html>
"""
    HTML(string=html, base_url=str(SOURCE)).write_pdf(str(OUTPUT))
    print(f"Wrote {OUTPUT}")


if __name__ == "__main__":
    main()
