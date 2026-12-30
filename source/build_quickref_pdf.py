#!/usr/bin/env python3
"""Render a single-page A4 quick-reference PDF.

Summarises the simulator's features, then details the guided tutorials and the
keyboard / mouse controls. Run with the project PDF virtualenv:

    /tmp/opencode/pdfvenv/bin/python source/build_quickref_pdf.py
"""

from pathlib import Path

from weasyprint import HTML

SOURCE = Path(__file__).resolve().parent
OUTPUT = SOURCE.parent / "Model_Railway_Sim_QuickRef.pdf"

EDITION = "301226"

STYLE = """
@page {
  size: A4;
  margin: 8mm 9mm 7mm 9mm;
}

html {
  font-family: "DejaVu Sans", sans-serif;
  font-size: 7.35pt;
  line-height: 1.3;
  color: #1d2722;
}

body { margin: 0; }

/* ---------- Masthead ---------- */
.masthead {
  background: #10251c;
  color: #f2ece0;
  padding: 3.4mm 5mm 3.2mm;
  border-bottom: 1.4mm solid #c9962c;
  margin-bottom: 3.2mm;
  position: relative;
}

.kicker {
  font-size: 6.4pt;
  letter-spacing: 0.22em;
  text-transform: uppercase;
  color: #d9b45a;
  margin-bottom: 0.8mm;
}

.masthead h1 {
  font-size: 17pt;
  line-height: 1.02;
  margin: 0;
  color: #ffffff;
  font-weight: 700;
}

.masthead .sub {
  font-size: 7.6pt;
  color: #cfe0d6;
  margin-top: 1.1mm;
}

.masthead .edition {
  position: absolute;
  right: 5mm;
  bottom: 3.4mm;
  font-size: 6.6pt;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: #d9b45a;
}

/* ---------- Section headings ---------- */
h2 {
  font-size: 8.2pt;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: #17392a;
  margin: 0 0 1.4mm;
  padding-bottom: 0.7mm;
  border-bottom: 0.45mm solid #c9962c;
}

h2.wide { margin-top: 2.6mm; }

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

table.grid td.col:first-child { padding-right: 3.4mm; }

/* ---------- Lists ---------- */
ul {
  margin: 0;
  padding-left: 3.4mm;
}

li {
  margin: 0 0 1.05mm;
  padding-left: 0.2mm;
}

li::marker { color: #c9962c; }

b, strong { color: #10251c; }

/* ---------- Tutorials ---------- */
.tut {
  margin: 0 0 1.5mm;
  padding-left: 6.4mm;
  position: relative;
}

.tut .tn {
  position: absolute;
  left: 0;
  top: 0;
  width: 4.6mm;
  height: 4.6mm;
  line-height: 4.6mm;
  text-align: center;
  border-radius: 50%;
  background: #17392a;
  color: #ffffff;
  font-size: 6.4pt;
  font-weight: 700;
}

.tut p { margin: 0; }

.tut .ttl { color: #17392a; font-weight: 700; }

/* ---------- Controls ---------- */
table.keys {
  width: 100%;
  border-collapse: collapse;
  table-layout: fixed;
  font-size: 7.2pt;
}

table.keys td {
  padding: 0.85mm 1.4mm;
  border-bottom: 0.2mm solid #d7e0d9;
  vertical-align: top;
}

table.keys tr:nth-child(even) td { background: #f3f7f4; }

table.keys td.k {
  width: 17mm;
  font-family: "DejaVu Sans Mono", monospace;
  font-weight: 700;
  color: #17392a;
  white-space: nowrap;
}

table.keys td.a { width: 47mm; }

table.keys td.gap { width: 3mm; background: none !important; border: 0; }

table.mouse {
  width: 100%;
  border-collapse: collapse;
  font-size: 7.2pt;
  margin-top: 1.6mm;
}

table.mouse td {
  padding: 0.85mm 1.4mm;
  border-bottom: 0.2mm solid #d7e0d9;
  vertical-align: top;
}

table.mouse tr:nth-child(even) td { background: #f3f7f4; }

table.mouse td.k {
  width: 42mm;
  font-weight: 700;
  color: #17392a;
}

/* ---------- Footer ---------- */
.footer {
  margin-top: 2.4mm;
  padding-top: 1.2mm;
  border-top: 0.3mm solid #c7d2cb;
  font-size: 6.4pt;
  color: #6b7a70;
  display: flex;
  justify-content: space-between;
}

.footer b { color: #17392a; }
"""

BODY = """
<section class="masthead">
  <div class="kicker">Operator's Quick Reference</div>
  <h1>Model Railway Simulator</h1>
  <div class="sub">5-Circuit OO-Gauge Layout &bull; Timetable Service Mode &bull; Signaller AI</div>
  <div class="edition">Edition {edition}</div>
</section>

<table class="grid">
<tr>
<td class="col">
  <h2>Layout &amp; Features</h2>
  <ul>
    <li><b>Five concentric OO circuits</b> &amp; four stations on a 148&times;84 baseboard in a furnished heritage living room (curved blanket, bookcase, floor lamp, Monstera &amp; Parlour Palm).</li>
    <li><b>Eight locomotives:</b> Flying Scotsman, Class 08, Class 47, Mallard (steep A4, 52 coal blocks), Deltic <i>Alycidon</i>, King George V, HST 43002 &amp; <b>Duchess of Hamilton</b> (Shed Bay 1; coaches on Siding 4).</li>
    <li><b>27 turnouts and 12 vivid signals</b>, viaduct w/ incline pitching, yard (loose <b>Royal Mail TPO</b> Siding 1), shed, 88-unit turntable, water tower, coal loader &amp; UK crossing.</li>
    <li><b>Driving detail:</b> throttle &amp; direction, wheel-slip sparks, coupling (15&ndash;25%), coal/water use, overload, derailment and rerail.</li>
    <li><b>Living layout:</b> 5 weather modes, <b>15 passengers &amp; 5 guards</b> (green flags), <b>Royal Mail</b> stanchion &amp; net (Outer South), billboard chuffs &amp; audio (<b>ON</b>; clatter/thump).</li>
    <li><b>Photo mode, High/Eco graphics (instanced track), Save/Load</b> and portable JSON export/import.</li>
  </ul>
</td>
<td class="col">
  <h2>Operations &amp; Systems</h2>
  <ul>
    <li><b>Signal Box diagram (B):</b> click any turnout or signal, use one-click route presets, interlocking and spring-point trailing protection.</li>
    <li><b>Route-aware signals S1&ndash;S12:</b> AUTO / RED / GREEN modes, block and diverging-route detection, optional ATP braking.</li>
    <li><b>Signaller AI:</b> atomic whole-route reservation, platform claims, release-behind, priority and aging, alternative paths, Auto/Manual working.</li>
    <li><b>Timetable Service Mode:</b> 24 booked Saturday services (P1 &harr; South Central swap), live status, Pause, 0.5&times;&ndash;4&times; speed, Restart/Stop, and <b>Station PA (A, ON)</b>.</li>
    <li><b>Timetable Builder, Kid Mode &amp; Debrief:</b> 0&ndash;100 score; real-route cards, templates (<i>Default Day, Gentle Branch, Busy Express, Grand Crossover, Blank Slate</i>), <b>Kid Mode</b> &amp; <b>Raw JSON</b>.</li>
    <li><b>Departure board, 5 Missions</b> (incl. <i>Royal Mail Express</i>), <b>+ Royal Mail TPO</b>, Inglenook orders, cinema mode, PiP cab, spotter tripod &amp; cab HUD.</li>
  </ul>
</td>
</tr>
</table>

<h2 class="wide">Guided Tutorials</h2>

<table class="grid">
<tr>
<td class="col">

  <div class="tut"><span class="tn">1</span>
    <p><span class="ttl">Express over the Stone Viaduct.</span> Click once to start audio (<b>ON by default</b>; <b>M</b> mutes) and press <b>1</b>. Select <b>4472 Flying Scotsman</b>, <b>FWD 65%</b>, <b>Space</b>; ride with <b>7</b> or <b>8</b>. Set <b>P1</b>, <b>P2</b> and <b>P9</b> Diverging (amber) to climb the viaduct &amp; tunnel.</p>
  </div>

  <div class="tut"><span class="tn">2</span>
    <p><span class="ttl">Mallard Sprint.</span> Press <b>4</b> for Station and select <b>4468 Mallard</b> on <b>Platform 3</b>. Check the Class 47 is clear, set <b>P8 Platform 3 East</b> to Diverging, then <b>FWD</b> at <b>80%</b> and watch the streamlined nose sweep round the East curve.</p>
  </div>

  <div class="tut"><span class="tn">3</span>
    <p><span class="ttl">Goods Yard Shunting.</span> Press <b>5</b> and select <b>D3022 Class 08</b>. Press <b>U</b> to leave the brake van on Siding 2, run <b>FWD 35%</b> clear of P12, stop, then set <b>P12</b> and <b>P13</b> for Siding 3. Reverse at <b>20%</b> into the two loose wagons &mdash; they couple automatically with a clink.</p>
  </div>

</td>
<td class="col">

  <div class="tut"><span class="tn">4</span>
    <p><span class="ttl">Duchess, Turntable &amp; Servicing.</span> Press <b>6</b>, select <b>6229 Duchess</b>, align <b>T</b> to <b>Shed Bay 1</b> and drive <b>FWD 25%</b> onto the 88-unit bridge. Exit <b>FWD</b> at <b>Approach 0&deg;</b> or <b>REV</b> at <b>180&deg;</b> &mdash; couple her coaches on <b>Siding 4</b>! Click <b>Water Tower</b> / <b>Coal Loader</b> to refill.</p>
  </div>

  <div class="tut"><span class="tn">5</span>
    <p><span class="ttl">Clearing Stock off the Main Line.</span> Uncouple with <b>U</b> (or <b>Spot TT</b>), then take <b>D3022</b> out via <b>P11</b> Diverging. Couple at <b>15&ndash;25%</b> throttle (below speed 28), haul the coaches into <b>Platform 3</b> or the Goods Yard sidings, stop and press <b>U</b> to detach.</p>
  </div>

  <div class="tut"><span class="tn">6</span>
    <p><span class="ttl">Timetable, Kid Mode &amp; Royal Mail TPO.</span> Press <b>Timetable &rarr; Start Day</b> (<b>Y</b>/<b>G</b> manual; <b>Editor</b> templates/<b>Kid Mode</b>). Click <b>Stop</b> for manual or <b>R</b> for default layout (<b>Default Day</b> restores 24 services). <b>Mission 5:</b> <b>+ Royal Mail TPO</b> on <i>Scotsman</i>, <b>FWD 40&ndash;65%</b>.</p>
  </div>

</td>
</tr>
</table>

<h2 class="wide">Keyboard</h2>

<table class="keys">
<tr>
  <td class="k">1&ndash;9</td><td class="a">Viewpoints (8 Cab, 9 Tour)</td>
  <td class="gap"></td>
  <td class="k">W / S</td><td class="a">Throttle up / down</td>
</tr>
<tr>
  <td class="k">Arrows</td><td class="a">Pan the layout</td>
  <td class="gap"></td>
  <td class="k">Space</td><td class="a">Whistle / horn</td>
</tr>
<tr>
  <td class="k">Q / E</td><td class="a">Orbit yaw left / right</td>
  <td class="gap"></td>
  <td class="k">U</td><td class="a">Uncouple rear vehicle</td>
</tr>
<tr>
  <td class="k">+ / &minus;</td><td class="a">Zoom in / out</td>
  <td class="gap"></td>
  <td class="k">T</td><td class="a">Rotate turntable</td>
</tr>
<tr>
  <td class="k">Tab / [ / ]</td><td class="a">Cycle selected locomotive</td>
  <td class="gap"></td>
  <td class="k">X</td><td class="a">Emergency All-Stop</td>
</tr>
<tr>
  <td class="k">P</td><td class="a">PiP driver's cab</td>
  <td class="gap"></td>
  <td class="k">R</td><td class="a">Rerail / reset layout</td>
</tr>
<tr>
  <td class="k">V</td><td class="a">Trackside spotter tripod</td>
  <td class="gap"></td>
  <td class="k">L</td><td class="a">Cycle 5 weather / time modes</td>
</tr>
<tr>
  <td class="k">F</td><td class="a">Full-screen cinema mode</td>
  <td class="gap"></td>
  <td class="k">M / A</td><td class="a">Mute audio (ON default) / PA</td>
</tr>
<tr>
  <td class="k">H</td><td class="a">Hide / show menus</td>
  <td class="gap"></td>
  <td class="k">B</td><td class="a">Toggle Signal Box diagram</td>
</tr>
<tr>
  <td class="k">C / D</td><td class="a">Cinema HUD / Timetable overlay</td>
  <td class="gap"></td>
  <td class="k">Y</td><td class="a">Signaller Auto / Manual</td>
</tr>
<tr>
  <td class="k">Esc</td><td class="a">Exit cinema mode</td>
  <td class="gap"></td>
  <td class="k">G</td><td class="a">Grant next route</td>
</tr>
<tr>
  <td class="k">?</td><td class="a">Controls &amp; guide modal</td>
  <td class="gap"></td>
  <td class="k">Shift + G</td><td class="a">Grant all clearable routes</td>
</tr>
</table>

<h2 class="wide">Mouse, Touch &amp; Gamepad</h2>

<table class="mouse">
<tr>
  <td class="k">Left-click</td>
  <td>Select a locomotive, throw a turnout, cycle a signal, rotate the turntable, or refill the water tower / coal loader.</td>
</tr>
<tr>
  <td class="k">Left-click &amp; drag</td>
  <td>Orbit and tilt the 3D camera. <b>Right-click &amp; drag</b> (or <b>Shift + left-drag</b>) pans the layout.</td>
</tr>
<tr>
  <td class="k">Mouse wheel</td>
  <td>Zoom in / out over the scene; over the rotary throttle dial it adjusts throttle instead.</td>
</tr>
<tr>
  <td class="k">Touch / iPad</td>
  <td>1-finger drag orbits, 2-finger drag pans &amp; pinches to zoom, tap to operate; drag dial or tap <b>&minus;</b>/<b>+</b> for throttle; tap <b>Exit Cinema</b> to restore panels.</td>
</tr>
<tr>
  <td class="k">Gamepad</td>
  <td>Left stick Y = throttle, <b>A</b> = whistle, <b>B</b> = All-Stop, <b>LB / RB</b> = switch locomotive.</td>
</tr>
</table>

<div class="footer">
  <span><b>Play / Install Online:</b> https://yorkietyke.github.io/Model-Railway/</span>
  <span><b>Manual:</b> Model_Railway_Sim_Manual.pdf</span>
  <span>Edition {edition}</span>
</div>
"""


def main() -> None:
    html = f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Model Railway Simulator — Quick Reference</title>
<style>{STYLE}</style>
</head>
<body>
{BODY.format(edition=EDITION)}
</body>
</html>
"""
    HTML(string=html, base_url=str(SOURCE)).write_pdf(str(OUTPUT))
    print(f"Wrote {OUTPUT}")


if __name__ == "__main__":
    main()
