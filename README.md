# Model Railway Simulator

A browser-based 3D model railway simulator set on a 5-circuit OO-gauge club layout, with a full timetable service mode and a Signaller AI.

## Run it

- **Play online (GitHub Pages):** Open **https://yorkietyke.github.io/Model-Railway/** in Chrome, Edge, Firefox, or Safari (desktop or iPad) — or install it to your Home Screen / desktop as an offline-capable web app.
- **Run offline from disk:** Open **`Model_Railway_Sim.html`** directly in any modern browser. It is a single self-contained file — no server, build step or install is required.

## What's inside

| Path | Description |
| :--- | :--- |
| `Model_Railway_Sim.html` | Standalone single-file simulator (open this). |
| `source/` | Modular source: track, trains, router, timetable, renderer, UI and audio. |
| `source/index.html` | Source entry point (needs a local web server because it uses ES modules). |
| `source/track.js` | Track network, stations, crossovers, signals and turnouts. |
| `source/trains.js` | Locomotive physics, consist handling, auto-driver and station stops. |
| `source/router.js` | Signaller AI: route finding, reservation, conflicts and platform claims. |
| `source/timetable.js` | Timetable generation, service state machine, scoring and JSON import/export. |
| `source/renderer3d.js` | Three.js 3D scene, scenery, level crossing, minimap and cab camera. |
| `source/main.js` | UI wiring, camera, controls, save/load and timetable/signaller panels. |
| `source/audio.js` | Spatial Web Audio effects and ambience. |
| `Model_Railway_Sim_Manual.pdf` | Full illustrated operator's manual (A4). |
| `Model_Railway_Sim_A5_Booklet.pdf` | Print-ready A5 booklet edition. |
| `Model_Railway_Sim_QuickStart.pdf` | One-page A4 quick start guide (web access, device install, features, tutorials & all commands). |
| `Model_Railway_Sim_QuickRef.pdf` | One-page feature and tutorial quick reference. |
| `Model_Railway_Sim_HowToPlay.pdf` | One-page how-to-play and key-command guide. |
| `source/MANUAL.md` | Manual source (mirrored as `Model_Railway_Sim_Manual.md`). |

## Rebuilding

The simulator bundle is generated from `source/`:

```bash
python3 source/build_standalone.py
```

PDF targets (install dependencies first):

```bash
python3 -m pip install markdown weasyprint pillow

python3 source/build_manual_pdf.py      # A4 manual
python3 source/build_a5_booklet.py      # A5 booklet (uses Chromium if available)
python3 source/build_quickstart_pdf.py  # one-page A4 quick start guide
python3 source/build_quickref_pdf.py    # one-page quick reference
python3 source/build_howto_pdf.py       # one-page how-to-play guide
```

The A5 booklet builder looks for a local Chromium/Chrome or a Playwright Chromium install and falls back to WeasyPrint.

## Controls

See **`Model_Railway_Sim_QuickStart.pdf`** for a printable one-page A4 quick start guide (with web/device install, all features, tutorials, and commands), or **`Model_Railway_Sim_HowToPlay.pdf`** for the key map. The complete operating guide, tutorials and signal/turnout tables are in **`Model_Railway_Sim_Manual.pdf`**.

Key highlights:

- `1`–`9` camera presets, `W`/`S` throttle, `Space` whistle, `X` All-Stop
- `Tab` / `[` / `]` cycle locomotives, `U` uncouple, `T` turntable
- `B` Signal Box, `Y` Signaller Auto/Manual, `G` grant route
- `F` cinema mode, `H` hide menus, `D` toggle Timetable (works in full-screen), `A` Station PA announcements, `L` weather, `M` audio
- **Touch / iPad:** 1-finger drag to orbit, 2-finger drag to pan, 2-finger pinch to zoom, tap to operate points/signals/trains, drag throttle dial or tap `−`/`+`, and tap **Exit Cinema** to restore panels

## Default timetable

The default Saturday diagram runs **24 services** across the five circuits. It opens with a cross-circuit express swap — Flying Scotsman runs Oakworth P1 → South Central while the Deltic runs South Central → Oakworth P1 — then each works local laps on its new circuit.

## Display & Installing as a Web App (PWA)

**1024×768** is the recommended comfortable minimum (8–10" tablet in landscape / Chromebook / small laptop), with **1280×720+** ideal and **1920×1080** optimal on desktop. Fast GPU instanced track rendering keeps performance smooth across Chromebooks, laptops, and iPads.

When hosted via GitHub Pages (HTTPS), the simulator is installable as an offline-capable Progressive Web App:
- **iPad / iPhone (Safari):** Open the page, tap **Share** → **Add to Home Screen**.
- **Desktop / Chromebook / Android (Chrome / Edge):** Click the **Install** icon in the address bar (or menu → *Install app*).

## License & Disclaimer

Released under the [MIT License](LICENSE). Third-party notices (including Three.js) are in [THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md).

This is a free, independent hobby model railway simulator. Any references to historical British railway classes, liveries, or station names are for nostalgic hobby enjoyment only and are not affiliated with or endorsed by any railway operator, museum, or trademark holder.
