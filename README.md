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
| `source/renderer3d.js` | Three.js 3D scene, lighting, level crossing, minimap, incline pitching and cab camera. |
| `source/rollingstock.js` / `rs_*.js` | Fine-scale locomotive, tender, coach & wagon builders (`rs_core`, `rs_steam`, `rs_lner`, `rs_diesel47`, `rs_dieselbr`, `rs_coach`). |
| `source/scenery_models.js` | Multi-branched trees, bushes, stone walls, enlarged Engine Shed, water tower, coal loader & village models. |
| `source/room_furniture.js` | Detailed living room furniture & houseplants (sofa w/ throw, armchairs, bookcase, floor lamp, Monstera, Parlour Palm). |
| `source/main.js` | UI wiring, camera, controls, save/load, Visual Timetable Builder, Kid Mode and signaller panels. |
| `source/audio.js` | Spatial Web Audio effects and ambience (**ON by default**, press `M` to mute/unmute). |
| `Model_Railway_Sim_Manual.pdf` | Full illustrated operator's manual (A4). |
| `Model_Railway_Sim_A5_Booklet.pdf` | Print-ready A5 booklet edition. |
| `Model_Railway_Sim_QuickStart.pdf` | One-page A4 quick start guide (web access, device install, features, tutorials & all commands). |
| `Model_Railway_Sim_QuickRef.pdf` | One-page feature and tutorial quick reference. |
| `Model_Railway_Sim_HowToPlay.pdf` | One-page how-to-play and key-command guide. |
| `source/MANUAL.md` | Manual source (mirrored as `Model_Railway_Sim_Manual.md`). |

## Highlights

- **8 British locomotives:** *4472 Flying Scotsman*, *D3022 Class 08*, *47401 Class 47*, *4468 Mallard* (steep-nosed A4, 8-wheel tender, 52 coal blocks), *55009 Alycidon*, *6000 King George V*, *43002 InterCity 125*, and **6229 *Duchess of Hamilton*** (LMS Coronation Class in **Engine Shed Bay 1**, with her 2 *Coronation Scot* coaches on **Goods Yard Siding 4**).
- **Working Royal Mail TPO & Mailbag Catcher:** Post Office Red **`coach_tpo`** (available in **Consist Builder** and loose on **Yard Siding 1**) with a deployable brass catch net that collects a mail pouch at the **Outer Mainline South** postal hut and sets it down at the receiving net further west (with clatter/thump audio, auto-reload, and **Mission 5: Royal Mail Express**).
- **Animated Station Life & Guards:** 15 articulated passengers strolling platforms and stepping toward doors during dwells, plus 5 uniformed British Rail Station Guards waving green departure flags across all 4 stations.
- **Full-diameter 88-unit turntable:** Smooth `60°` radial curve off `P15` into a straight approach lead onto the bridge, comfortably fitting full-length Pacifics + tenders with gentle pit-wall stops; drive out **`FWD`** (`Approach 0°`) or **`REV`** (`Approach 180°`).
- **Timetable Builder & Kid Mode:** Visual trip cards with real-route auto-calculated arrivals, 5 templates (**Default Day**, **Gentle Branch**, **Busy Express**, **Grand Crossover**, **Blank Slate**), 3-step big-button **Kid Mode**, **Raw JSON** import/export, and **Station PA (`A`, ON by default)**.
- **Realism & Performance:** Fine-scale spoked wheels, working rods/valve gear, billboard steam chuffs, whistle steam bursts, incline pitching on viaduct ramps, realistic trees, detailed room furnishings, and **Audio ON by default**.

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

- `1`–`9` camera presets, `W`/`S` throttle, `Space` whistle (with steam burst), `X` All-Stop
- `Tab` / `[` / `]` cycle locomotives, `U` uncouple, `T` turntable
- `B` Signal Box, `Y` Signaller Auto/Manual, `G` grant route
- `F` cinema mode, `H` hide menus, `D` toggle Timetable (works in full-screen), `A` Station PA announcements, `L` weather, `M` mute/unmute audio (ON by default)
- **Touch / iPad:** 1-finger drag to orbit, 2-finger drag to pan, 2-finger pinch to zoom, tap to operate points/signals/trains, drag throttle dial or tap `−`/`+`, and tap **Exit Cinema** to restore panels

## Default timetable

The default Saturday diagram runs **24 services** across the five circuits. It opens with a cross-circuit express swap — Flying Scotsman runs Oakworth P1 → South Central while the Deltic runs South Central → Oakworth P1 — then each works local laps on its new circuit. Use **Timetable → Editor** to pick **Default Day**, **Gentle Branch**, **Busy Express**, **Grand Crossover** (16 services, 15 cross-line transitions across all 5 circuits & 6 stations), or **Blank Slate**, build trips visually with real-route timings, or toggle **Kid Mode**. Click **Stop** to return to manual driving (restoring off-stage trains) or press **`R`** (`Rerail / Reset`) to reset all trains to the default layout.

## Display & Installing as a Web App (PWA)

**1024×768** is the recommended comfortable minimum (8–10" tablet in landscape / Chromebook / small laptop), with **1280×720+** ideal and **1920×1080** optimal on desktop. Fast GPU instanced track rendering keeps performance smooth across Chromebooks, laptops, and iPads.

When hosted via GitHub Pages (HTTPS), the simulator is installable as an offline-capable Progressive Web App:
- **iPad / iPhone (Safari):** Open the page, tap **Share** → **Add to Home Screen**.
- **Desktop / Chromebook / Android (Chrome / Edge):** Click the **Install** icon in the address bar (or menu → *Install app*).

## License & Disclaimer

Released under the [MIT License](LICENSE). Third-party notices (including Three.js) are in [THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md).

This is a free, independent hobby model railway simulator. Any references to historical British railway classes, liveries, or station names are for nostalgic hobby enjoyment only and are not affiliated with or endorsed by any railway operator, museum, or trademark holder.
