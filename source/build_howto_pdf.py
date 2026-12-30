#!/usr/bin/env python3
"""Render a single-page A4 "How to Play & Key Commands" PDF.

A player-facing one-pager: quick start, driving/coupling basics, the full
keyboard map, mouse/touch/gamepad controls, and a short signals/timetable
primer. Run with the project PDF virtualenv:

    /tmp/opencode/pdfvenv/bin/python source/build_howto_pdf.py
"""

from pathlib import Path

from weasyprint import HTML

SOURCE = Path(__file__).resolve().parent
OUTPUT = SOURCE.parent / "Model_Railway_Sim_HowToPlay.pdf"

EDITION = "301226"

STYLE = """
@page {
  size: A4;
  margin: 7mm 8mm 6mm 8mm;
}

html {
  font-family: "DejaVu Sans", sans-serif;
  font-size: 7.8pt;
  line-height: 1.32;
  color: #1d2722;
}

body { margin: 0; }

/* ---------- Masthead ---------- */
.masthead {
  background: #10251c;
  color: #f2ece0;
  padding: 3.2mm 4.6mm 3.0mm;
  border-bottom: 1.4mm solid #c9962c;
  margin-bottom: 2.8mm;
  position: relative;
}

.kicker {
  font-size: 6.3pt;
  letter-spacing: 0.22em;
  text-transform: uppercase;
  color: #d9b45a;
  margin-bottom: 0.7mm;
}

.masthead h1 {
  font-size: 17pt;
  line-height: 1.0;
  margin: 0;
  color: #ffffff;
  font-weight: 700;
}

.masthead .sub {
  font-size: 7.5pt;
  color: #cfe0d6;
  margin-top: 1.0mm;
}

.masthead .edition {
  position: absolute;
  right: 4.6mm;
  bottom: 3.2mm;
  font-size: 6.4pt;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: #d9b45a;
}

/* ---------- Section headings ---------- */
h2 {
  font-size: 8.0pt;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: #17392a;
  margin: 0 0 1.2mm;
  padding-bottom: 0.6mm;
  border-bottom: 0.45mm solid #c9962c;
}

h2.spaced { margin-top: 2.6mm; }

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

table.grid td.col:first-child { padding-right: 4.0mm; }

/* ---------- Lists ---------- */
ol.steps {
  margin: 0;
  padding-left: 4.6mm;
}

ol.steps li {
  margin: 0 0 1.0mm;
  padding-left: 0.3mm;
}

ol.steps li::marker {
  color: #c9962c;
  font-weight: 700;
}

ul {
  margin: 0;
  padding-left: 3.4mm;
}

ul li {
  margin: 0 0 0.95mm;
  padding-left: 0.2mm;
}

ul li::marker { color: #c9962c; }

b, strong { color: #10251c; }

/* ---------- Key / mouse tables ---------- */
table.keys {
  width: 100%;
  border-collapse: collapse;
  table-layout: fixed;
  font-size: 7.2pt;
}

table.keys td {
  padding: 0.72mm 1.2mm;
  border-bottom: 0.2mm solid #d7e0d9;
  vertical-align: top;
}

table.keys tr:nth-child(even) td { background: #f3f7f4; }

table.keys td.k {
  width: 16mm;
  font-family: "DejaVu Sans Mono", monospace;
  font-weight: 700;
  color: #17392a;
  white-space: nowrap;
}

table.mouse {
  width: 100%;
  border-collapse: collapse;
  font-size: 7.2pt;
  margin-top: 0.4mm;
}

table.mouse td {
  padding: 0.72mm 1.2mm;
  border-bottom: 0.2mm solid #d7e0d9;
  vertical-align: top;
}

table.mouse tr:nth-child(even) td { background: #f3f7f4; }

table.mouse td.k {
  width: 33mm;
  font-weight: 700;
  color: #17392a;
}

/* ---------- Callout ---------- */
.callout {
  margin-top: 1.4mm;
  padding: 1.5mm 2.2mm;
  background: #f3f7f4;
  border-left: 0.9mm solid #c9962c;
  font-size: 7.2pt;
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
  <div class="kicker">Operator's One-Page Guide</div>
  <h1>How to Play &amp; Key Commands</h1>
  <div class="sub">Model Railway Simulator &bull; 5-Circuit OO-Gauge Layout &bull; Timetable &amp; Signaller AI</div>
  <div class="edition">Edition {edition}</div>
</section>

<table class="grid">
<tr>
<td class="col">

  <h2>Quick Start &mdash; 60 Seconds</h2>
  <ol class="steps">
    <li><b>Open</b> <b>https://yorkietyke.github.io/Model-Railway/</b> (or local <i>Model_Railway_Sim.html</i>). On iPad/Chrome you can install it offline. Press <b>1</b> for Overview; audio is <b>ON by default</b> (click once to unlock, <b>M</b> mutes).</li>
    <li><b>Choose a locomotive</b> (8 total, incl. <b>6229 Duchess</b> in Shed Bay 1) &mdash; click in 3D, pick a tab, or press <b>Tab</b> / <b>[</b> / <b>]</b>.</li>
    <li><b>Set direction</b> to <b>FWD</b> (or <b>REV</b>), then raise the throttle with <b>W</b> or drag the dial. <b>S</b> lowers it; <b>Space</b> sounds the whistle/horn (with steam burst on steam locos).</li>
    <li><b>Set the road</b> &mdash; click a turnout in 3D, or open the Signal Box (<b>B</b>) and click the point. Green = straight; amber = diverging.</li>
    <li><b>Stop safely</b> with <b>X</b> (All-Stop). <b>R</b> rerails or resets the layout. <b>?</b> opens the full controls guide.</li>
    <li><b>Try a run</b> &mdash; press <b>6</b> for <b>Duchess</b> on the shed turntable, or <b>4</b> for <b>Flying Scotsman</b> at Oakworth.</li>
  </ol>

  <h2 class="spaced">Driving &amp; Coupling</h2>
  <ul>
    <li>Throttle is <b>0&ndash;100%</b>. Opening it from <b>OFF</b> auto-selects <b>FWD</b>; <b>&ge;85%</b> from rest can cause wheel-slip sparks.</li>
    <li><b>Couple at 15&ndash;25% throttle</b> (speed &lt; 28). <b>Duchess&rsquo;s</b> 2 coaches wait on <b>Siding 4</b>; loose <b>Royal Mail TPO</b> waits on <b>Siding 1</b> (or <b>Consist &rarr; + Royal Mail TPO</b>).</li>
    <li><b>U</b> uncouples. <b>T</b> rotates the 88-unit turntable (exit <b>FWD</b> at <b>0&deg;</b> or <b>REV</b> at <b>180&deg;</b>). Click <b>Water Tower</b> / <b>Coal Loader</b> to refill.</li>
    <li>Click a signal to cycle <b>AUTO &rarr; RED &rarr; GREEN</b>. <b>ATP: On</b> brakes trains at red; <b>Interlock: On</b> locks points under trains.</li>
    <li>Camera: <b>1&ndash;9</b> presets, left-drag orbit, right-drag pan, wheel or <b>+</b>/<b>&minus;</b> zoom, <b>V</b> spotter, <b>P</b> PiP cab.</li>
    <li>Presentation: <b>F</b> cinema, <b>H</b> hide, <b>C</b> HUD, <b>Esc</b> exit, <b>L</b> weather, <b>M</b> mute, <b>Photo</b> PNG; <b>15 passengers &amp; 5 guards</b> wave green flags at stations.</li>
  </ul>

  <h2 class="spaced">Timetable, Royal Mail &amp; Kid Mode</h2>
  <ul>
    <li>Open <b>Timetable</b> &rarr; <b>Start Day</b> to run 24 booked services with <b>Station PA (A)</b> departure/arrival announcements.</li>
    <li>Press <b>Y</b> for Manual; approve requests with <b>G</b> (or <b>Shift+G</b> for all). <b>B</b> shows the live diagram.</li>
    <li><b>Mission 5 (Royal Mail Express):</b> attach <b>+ Royal Mail TPO</b> and run <b>FWD 40&ndash;65%</b> past the Outer South pick-up &amp; net.</li>
    <li><b>Editor</b> offers templates (<i>Default Day, Gentle Branch, Busy Express, Blank Slate</i>), <b>Kid Mode</b> &amp; <b>Raw JSON</b>. Click <b>Stop</b> for manual driving or <b>R</b> to reset to the default layout (<b>Default Day</b> restores 24 services).</li>
  </ul>

</td>
<td class="col">

  <h2>Key Commands</h2>
  <table class="keys">
    <tr><td class="k">1&ndash;9</td><td>Viewpoints (8 Cab, 9 Tour)</td></tr>
    <tr><td class="k">W / S</td><td>Throttle up / down</td></tr>
    <tr><td class="k">Space</td><td>Whistle / horn</td></tr>
    <tr><td class="k">Tab / [ / ]</td><td>Cycle selected locomotive</td></tr>
    <tr><td class="k">U</td><td>Uncouple rear vehicle</td></tr>
    <tr><td class="k">T</td><td>Rotate turntable</td></tr>
    <tr><td class="k">X</td><td>Emergency All-Stop</td></tr>
    <tr><td class="k">R</td><td>Rerail / reset layout</td></tr>
    <tr><td class="k">Arrows</td><td>Pan the layout</td></tr>
    <tr><td class="k">Q / E</td><td>Orbit yaw left / right</td></tr>
    <tr><td class="k">+ / &minus;</td><td>Zoom in / out</td></tr>
    <tr><td class="k">V</td><td>Trackside spotter tripod</td></tr>
    <tr><td class="k">P</td><td>PiP driver's cab</td></tr>
    <tr><td class="k">F</td><td>Full-screen cinema mode</td></tr>
    <tr><td class="k">H</td><td>Hide / show menus</td></tr>
    <tr><td class="k">C / D</td><td>Cinema HUD / Timetable overlay</td></tr>
    <tr><td class="k">Esc</td><td>Exit cinema mode</td></tr>
    <tr><td class="k">B</td><td>Signal Box diagram</td></tr>
    <tr><td class="k">Y</td><td>Signaller Auto / Manual</td></tr>
    <tr><td class="k">G / Shift+G</td><td>Grant next / all routes</td></tr>
    <tr><td class="k">L</td><td>Cycle 5 weather / time modes</td></tr>
    <tr><td class="k">M / A</td><td>Mute audio (ON default) / PA</td></tr>
    <tr><td class="k">?</td><td>Controls &amp; guide modal</td></tr>
  </table>

  <h2 class="spaced">Mouse, Touch &amp; Gamepad</h2>
  <table class="mouse">
    <tr><td class="k">Left-click</td><td>Select a loco, throw a point, cycle a signal, rotate the turntable, or refill water/coal.</td></tr>
    <tr><td class="k">Left-click &amp; drag</td><td>Orbit and tilt the 3D camera.</td></tr>
    <tr><td class="k">Right-drag</td><td>Pan the layout (or <b>Shift + left-drag</b>).</td></tr>
    <tr><td class="k">Mouse wheel</td><td>Zoom the scene; over the throttle dial it adjusts throttle.</td></tr>
    <tr><td class="k">Touch / iPad</td><td>1-finger drag orbits, 2-finger drag pans &amp; pinches to zoom, tap to operate; drag dial or tap <b>&minus;</b>/<b>+</b> for throttle; tap <b>Exit Cinema</b> to restore panels.</td></tr>
    <tr><td class="k">Gamepad</td><td>Left stick Y = throttle, <b>A</b> = whistle, <b>B</b> = All-Stop, <b>LB/RB</b> = switch loco.</td></tr>
  </table>

  <div class="callout">
    <b>Signals &amp; points:</b> green points are straight, amber points are diverging. A red signal means the route ahead is occupied; amber means a diverging route is clear. Turn on <b>ATP</b> for automatic braking and <b>Interlock</b> to protect points under trains.
  </div>

</td>
</tr>
</table>

<h2 class="spaced">First-Run Checklist &amp; Troubleshooting</h2>

<div class="callout" style="margin-top:0;margin-bottom:1.8mm;">
  <b>Layout at a glance:</b> five circuits &mdash; Inner (P2/P3), Outer (P1), Circuit 3 (South Central), Circuit 4 (North Parkway) and Circuit 5 (Southgate) &mdash; <b>8 locomotives</b>, <b>27 turnouts (P1&ndash;P27)</b> and an 88-unit turntable serving Shed Bays 1 &amp; 2.
</div>

<table class="grid">
<tr>
<td class="col">
  <ul>
    <li><b>Nothing moves?</b> Check the locomotive is selected, direction is <b>FWD</b> or <b>REV</b>, throttle is above 0, and the signal/route ahead is clear. Press <b>X</b>, then re-open the throttle.</li>
    <li><b>Points won&rsquo;t throw?</b> Turn off <b>Interlock</b> or wait for the train to clear; a locked point is protecting a train.</li>
    <li><b>Train derailed?</b> Press <b>R</b> to rerail or reset. Couple below speed 28 to avoid buffer collisions.</li>
  </ul>
</td>
<td class="col">
  <ul>
    <li><b>No sound?</b> Audio is ON by default; click once to unlock browser sound, or press <b>M</b> if muted.</li>
    <li><b>Wrong camera?</b> <b>1</b> overview, <b>4</b> station, <b>6</b> shed, <b>7</b> follow, <b>8</b> cab, <b>9</b> tour. <b>Esc</b> exits cinema.</li>
    <li><b>Want a challenge?</b> Open <b>Missions</b> or <b>Timetable &rarr; Start Day</b>, or try <b>Editor &rarr; Kid Mode</b>.</li>
  </ul>
</td>
</tr>
</table>

<div class="footer">
  <span><b>Guides:</b> Model_Railway_Sim_QuickStart.pdf &bull; Model_Railway_Sim_Manual.pdf</span>
  <span><b>Display:</b> 1280&times;720+ ideal &bull; 1024&times;768 minimum</span>
  <span>Edition {edition}</span>
</div>
"""


def main() -> None:
    html = f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Model Railway Simulator — How to Play &amp; Key Commands</title>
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
