# Model Railway Simulator
## Operations Manual & Guided Tutorial
**Edition Date:** 301226 (DDMMYY)

---

## 1. Welcome & Layout Overview

Inspired by classic 1970s–1980s **OO-Gauge** model train sets, **Model Railway Simulator** models an expanded **5-circuit grand club plywood baseboard** (`148 × 84` world scale) set inside a warm **heritage living room**—complete with oak hardwood flooring, a woven area rug, Georgian striped wallpaper with oak wainscoting and dado rail, deep burgundy velvet curtains on a brass pole, four framed vintage railway posters, a 3-seater sofa with a draped fringed throw blanket, accent armchairs, a side table with teacup and magazine, a bookcase with mantle clock and trailing ivy, a pleated floor lamp, and detailed **Monstera** and **Parlour Palm** houseplants.

- **Play Online / Install as a Web App:** Open **https://yorkietyke.github.io/Model-Railway/** in any modern browser (desktop, Chromebook, iPad, or Android). On **iPad / iPhone (Safari)** tap **Share → Add to Home Screen**; on **Chrome / Edge** click the **Install** icon in the address bar (or menu → *Install app*) to install it as a full-screen offline-capable app. You can also open **`Model_Railway_Sim.html`** directly from disk without an internet connection.

### Layout Zones (5 Circuits & 4 Stations)
- **Inner Mainline Oval (Circuit 1 — Up Line):** Concentric inner loop passing through **Oakworth Main Station Platform 2**, with a **Platform 3** passing/bay loop (`P7`–`P8`).
- **Outer Mainline Oval (Circuit 2 — Down Line):** Mainline loop passing through **Oakworth Main Station Platform 1**, linked to the Inner Loop via crossovers `P1`–`P6`. Its **South straight** (`o_bot_2`, running East → West opposite South Central) hosts the working lineside **Royal Mail Pick-Up Stanchion + Postal Hut** (east end) and **Drop-Off Receiving Net + Sorting Chest** (west end).
- **Circuit 3 (Express Loop 3):** Outer concentric loop serving **South Central Station** (island platform & glass shelter), linked to the Outer Loop via `P16`–`P19`.
- **Circuit 4 (Regional Loop 4):** Concentric regional loop serving **North Parkway Station** (island canopy & brick station house), linked to Circuit 3 via `P20`–`P23`.
- **Circuit 5 (Grand Perimeter Loop 5):** Full perimeter mainline serving **Southgate Station** (exterior platform & modern canopy building), linked to Circuit 4 via `P24`–`P27`.
- **Bidirectional Circuit Access:** Each adjacent pair of circuits now has one **outward** crossover and one **inward** crossover in the clockwise running direction. Inward routes are `C5 → C4` (`P26`/`P27`), `C4 → C3` (`P22`/`P23`), `C3 → Outer` (`P18`/`P19`), and `Outer → Inner` (`P1`/`P2`). Outward routes use `P24`/`P25`, `P20`/`P21`, `P16`/`P17`, and `P3`/`P4`.
- **Elevated Hillside Branch & 5-Arch Stone Viaduct (`P9`–`P10`):** Branches off the Inner Mainline, climbs graduated stone piers and ramp decks with realistic track and train **incline pitching** onto the 5-arch viaduct, passes through an open-bore hillside tunnel with stone portals, and descends back to the mainline.
- **Goods Yard & Coal Stage (`P11`–`P14`):** Four parallel dead-end sidings with buffer stops, pre-stocked with loose coal trucks, plank wagons, a brake van & a loose **Royal Mail TPO** sorting coach (**Siding 1**), and **2 loose LMS *Coronation Scot* coaches** (**Siding 4**) ready for *Duchess of Hamilton* to couple up, alongside the Goods Shed and an interactive **Coal Loader** (dark square tower with coal heap — click to refill steam coal).
- **Engine Shed, Turntable & Water Tower (`P15`):** Reached via a smooth sweeping curve off `P15` into a dead-straight `60°` radial lead, opening onto a full-diameter **88-unit** motorised 3D turntable (`Approach 0°` → `Shed Bay 1` → `Shed Bay 2` → `Approach 180°`) serving an enlarged open-front 2-road brick Engine Shed (stabling full-length Pacifics + tenders) and an interactive cylindrical **Water Tower / Water Crane** (click to refill steam water). Locomotives can drive off the turntable either forwards (`Approach 0°`) or in reverse (`Approach 180°`).
- **Village High Street & Interlocked East Level Crossing:** Yorkshire stone, brick, and rendered cottages with pitched slate roofs and smoking chimneys, realistic multi-branched trees, a red K6 telephone box, heritage telegraph poles, post-and-rail lineside fencing, vivid traffic-light signals, and an automated **East Level Crossing** with interlocked safety barriers and UK left-hand road traffic.

---

## 2. 3D Camera & Viewpoint Angles

You can inspect your model railway from any angle in full 3D:

| Action | Mouse / Control |
| :--- | :--- |
| **Orbit / Tilt** | **Left-click & drag** anywhere on the 3D scene |
| **Pan** | **Right-click & drag** (or **Shift + Left-drag**) |
| **Zoom In / Out** | **Mouse scroll wheel**, **`+`** / **`−`** keys, or top-bar buttons |
| **Select / Toggle** | **Left-click** directly on a turnout, signal, turntable, water crane, coal loader, or locomotive |
| **Touch / Tablet (iPad)** | **1-finger drag** to orbit, **2-finger drag** to pan, **2-finger pinch** to zoom, **tap** to operate points/signals/locos |
| **Gamepad / USB Controller** | **Left Stick Y** throttle, **A** whistle, **B** All-Stop, **LB/RB** switch loco |

### Preset 3D Viewpoint Angles (`1`–`9`)
Use the top toolbar or press keys **`1`** through **`9`**:
1. **`1` — 3D Overview:** Classic 3/4 isometric view of the entire 5-circuit layout in the living room.
2. **`2` — Top-Down:** High overhead architectural plan view.
3. **`3` — Trackside:** Low, eye-level OO-gauge perspective looking across the station and viaduct.
4. **`4` — Station:** Angled close-up of Oakworth Main Station Platforms 1–3.
5. **`5` — Goods Yard:** Focused view of the 4 parallel shunting sidings.
6. **`6` — Shed:** Close-up of the Engine Shed, rotating turntable, water crane, and coal loader.
7. **`7` — Follow:** Dynamic 3D chase camera that smoothly tracks the currently selected locomotive.
8. **`8` — Driver's Cab:** True first-person view from inside the locomotive cab looking straight down the rails, with a live **Cab HUD** showing locomotive name, scale MPH, next signal aspect, and live **Coal % / Water %** gauges for steam locomotives.
9. **`9` — Auto-Tour:** Hands-free cinematic camera that smoothly glides between scenic layout highlights across all 5 circuits.
- **Picture-in-Picture (`PiP Cab` / `P`):** Opens a live bottom-right Driver's Cab 2nd camera feed while you manage the layout from any overview angle.
- **Trackside Spotter Tripod (`Spotter` / `V`):** Places a stationary camera tripod on the layout (click or tap any open ground area to relocate it) that automatically tracks approaching trains as they sweep past.
- **Keyboard Camera & Cinema Driving:** Use **`Arrow`** keys to pan, **`Q`/`E`** to orbit, **`Tab` / `[` / `]`** to switch locomotives, and **`C`** in Cinema Mode (`F`) to toggle the minimal floating driving HUD (which also provides touch-friendly direction and `−`/`+` throttle controls, plus a persistent **Exit Cinema** button in the top-right corner for touchscreen devices).

---

## 3. The Analogue Power Controller & Rolling Stock

The bottom control deck is modelled after a classic twin-track analogue railway power controller:

### Locomotive Selector (8 Trains)
Click or tap any of the eight locomotive tabs (or click/tap a locomotive directly in 3D):
- **4472 Flying Scotsman** *(LNER Class A3 • Express)* — Apple green steam locomotive + tender + 3 Pullman coaches with animated coupling rods, firebox glow, and chimney steam (starts on **Platform 1**, Circuit 2).
- **D3022 Class 08** *(BR Green • Shunter)* — Diesel shunter with wasp-stripe ends, plank wagon, and brake van (starts in **Goods Yard Siding 2**).
- **47401 Class 47** *(BR Blue • InterCity)* — Twin-cab diesel locomotive + 2 BR Blue/Grey Mk2 coaches (starts on **Inner Mainline South**, Circuit 1).
- **4468 Mallard** *(LNER Class A4 • Streamlined)* — Steep-nosed Garter Blue streamlined wedge-front steam locomotive with non-overlapping spoked wheels + 8-wheel rigid tender with 52 individual coal blocks + 2 LNER Teak coaches (starts on **Platform 3**).
- **55009 Alycidon** *(BR Class 55 Deltic • Circuit 3)* — Two-tone green twin-nose express diesel + 2 BR Mk2 coaches (starts at **South Central Station**, Circuit 3).
- **6000 King George V** *(GWR King Class • Circuit 4)* — Brunswick green & brass steam locomotive + tender + 2 GWR chocolate & cream coaches with chimney steam (starts at **North Parkway Station**, Circuit 4).
- **43002 InterCity 125** *(BR Class 43 HST • Circuit 5)* — Blue & yellow wedge-nose high-speed power car + 2 InterCity Mk3 coaches (starts at **Southgate Station**, Circuit 5).
- **6229 Duchess of Hamilton** *(LMS Coronation Class • Shed Bay 1)* — 1938 Crimson Lake & Gold bullet-nose streamlined Pacific with wrap-around gold speed-stripes + 6-wheel streamlined tender with 52 individual coal blocks (starts light-engine inside **Engine Shed Bay 1**, facing the turntable; her 2 **LMS *Coronation Scot* coaches** wait on **Goods Yard Siding 4**).

### Throttle, Direction & Operations
- **Rotary Throttle Dial (0–100%):** Click or touch and drag vertically on the dial, tap/hold the **`−`** / **`+`** step buttons, scroll your mouse wheel over the dial, or press **`W`** (increase) / **`S`** (decrease). Applying heavy throttle (`≥ 85%`) from standstill produces realistic **wheel-slip sparks**.
- **Direction Switch (`FWD` / `OFF` / `REV`):** Sets travel direction. Moving the throttle above 0% while in `OFF` automatically engages `FWD`.
- **Whistle / Horn (`Space`):** Plays a synthesized steam chime whistle with a visible **whistle steam burst** (4472, 4468, 6000, 6229) or BR diesel horn (D3022, 47401, 55009, 43002).
- **AI Auto-Driver (`Auto-Drive`):** Toggle per locomotive to let it cruise automatically, stop at station platforms for `3.5s` with a gentle **Station Arrival Chime**, sound the **Guard's Whistle**, and depart (automatically obeying Red signals). When a locomotive is working a **Timetable service**, the timetable owns its platform calls, dwell and precise stop mark, and the **Signaller AI** clears its route.
- **Spot TT (`Spot TT`):** One-click helper that sets `P15` and the turntable to `Approach (0°)`, safely auto-uncouples any trailing coaches/wagons onto their current track (keeping the tender coupled on steam locos), and centres the locomotive (and tender) on the full-diameter **88-unit** turntable bridge for smooth, jerk-free rotation.
- **Turntable (`T`):** Rotates the full-diameter Engine Shed turntable bridge smoothly through **`Approach (0°)`** → **`Shed Bay 1`** (North bay) → **`Shed Bay 2`** (South bay) → **`Approach (180°)`**. Gentle virtual pit-wall stops keep locomotives safely on the bridge when approaching an unaligned end, and you can exit onto the approach track either **`FWD`** (`Approach 0°`) or **`REV`** (`Approach 180°`).
- **Steam Servicing (Coal & Water):** Steam locomotives gradually consume **Coal** and **Water** while running (visible in the **Driver's Cab HUD** `8`). Click the grey cylindrical **Water Tower** beside the Engine Shed (`6`) to refill **Water** to `100%`, or click the dark square **Coal Loader** (with black coal heap) next to the Goods Shed (`5`) to refill **Coal** to `100%`.
- **Consist Builder (`Consist`):** Couple extra Pullman, Teak, BR Mk2, GWR, InterCity Mk3, **LMS Coronation Scot**, or **Royal Mail TPO** (with deployable brass catch net) coaches and freight wagons onto the selected train (up to 8 vehicles), or spawn loose rolling stock directly into the Goods Yard.
- **Uncouple Rear (`U`):** Detaches the outermost carriage or wagon from the selected train, leaving it stationary on the track.
- **All Stop (`X`):** Immediately cuts throttle and sets direction to `OFF` for all trains.
- **Rerail / Reset (`R`):** Restores track power after a derailment (or resets all rolling stock to starting positions if no train is derailed).

### Coupling & Uncoupling Carriages / Wagons
- **To Uncouple:** Click **Uncouple Rear** (or press **`U`**) to detach the outermost carriage or wagon, leaving it stationary on the track.
- **To Couple / Re-Couple (Front or Rear Buffer):** Set direction to **`FWD`** or **`REV`** and drive **slowly** at **15%–25% throttle** (speed `< 28`) until your locomotive or rear vehicle gently touches the stationary carriage/wagon. It will **automatically couple** at exact buffer-to-buffer contact with a mechanical clink and a confirmation toast. Approaching at high speed (`>= 28`) will cause a collision derailment instead of coupling.

---

## 4. Signalling, Points & Safety Systems

### Points (Turnouts) & Signal Box Interlocking
- **27 Interactive Turnouts (`P1`–`P27`)** connect all 5 circuits, crossovers, Platform 3, the Viaduct, Goods Yard, and Engine Shed. Each turnout is marked by a point-motor box and glowing indicator sphere (**Green** = Normal/Straight, **Amber** = Diverging/Curved).
- Click any turnout in 3D or on the **Signal Box Diagram** (`B` — click **`⤢`** to expand full-screen) to throw the switch, or use the **One-Click Route Presets** (*All Straight*, *Outer → Inner*, *Inner → Outer*, *Outer → Viaduct*, *P3 Exit*, *Yard Out*) at the bottom of the diagram.
- The **Outer → Inner** and **Inner → Outer** presets line the clockwise ladder of crossovers across all five circuits. Their points **auto-normalise after the train has cleared them**, so the layout is ready for the next circuit instead of derailing on the following lap.
- **Signal Box Interlocking (`Interlock: On/Off`):** Enable **`Interlock: On`** in the top bar to lock any turnout while a train is passing over or closely approaching its blades, preventing accidental mid-train point switches.
- **Spring-Point Trailing Behaviour:** At low speeds (`< 30`), a train exiting a trailing turnout gently springs the blades into alignment; at high speeds (`>= 30`), running through a trailing point set against the train triggers a derailment.

### Route-Aware Signals (`S1`–`S12`) & ATP
The layout features **12 interactive signals** (semaphore arms and colour-light posts) across all 5 circuits combining **route-aware automatic block detection** with manual Signal Box overrides.

- **Cycling Signal Modes:** Click any signal in 3D or on the **Signal Box Diagram (`B`)** to cycle its operating mode:
  1. **`AUTO`** *(Default)* — Automatically checks the active route's blocks (checking the **diverging** route's blocks whenever a linked crossover/junction is set to `diverging`!).
  2. **`RED`** *(Manual Danger)* — Forces the signal to **Red** regardless of track occupancy.
  3. **`GREEN`** *(Manual Clear)* — Forces the signal to **Green** regardless of track occupancy.
- **Automatic Aspect Rules (`AUTO` Mode):**
  - **Red (Danger):** One or more blocks on the active route ahead (straight or diverted) is occupied by a train or loose wagon.
  - **Amber (Caution):** The diverging route ahead is clear, and a linked turnout is set to **`diverging`**.
  - **Green (Clear):** All straight-ahead blocks are clear and the linked turnout is **`normal`**.
- **ATP (`ATP: On/Off`):** By default, signals are visual driver indicators (like a real DC model railway). Enable **`ATP: On`** in the top bar to automatically brake trains smoothly to a halt before any **Red** signal and resume when it clears.

| Signal | Name | Type | Watched Blocks & Turnout |
| :--- | :--- | :--- | :--- |
| **`S1`** | Outer West Home | Semaphore | `station_p1` / diverging via `P1` (`o_xo_tl`) |
| **`S2`** | Platform 1 Starter | Colour-Light | `outer_ne`, `outer_e` / diverging via `P16` |
| **`S3`** | Outer South Home | Colour-Light | `outer_s`, `outer_sw` / diverging via `P5` |
| **`S4`** | Inner P2 Starter | Colour-Light | `inner_ne`, `inner_e` |
| **`S5`** | Viaduct Approach | Semaphore | `inner_nw`, `station_p2` / diverging via `P9` |
| **`S6`** | Goods Yard Shunt | Colour-Light | `inner_s` / diverging via `P11` |
| **`S7`** | South Central Starter | Colour-Light | `c3_sw`, `c3_w` / diverging via `P19` |
| **`S8`** | Circuit 3 NW Home | Semaphore | `c3_n`, `c3_ne` / diverging via `P20` |
| **`S9`** | North Parkway Starter | Colour-Light | `c4_ne`, `c4_e` / diverging via `P24` |
| **`S10`** | Circuit 4 South Home | Colour-Light | `c4_s`, `c4_sw` / diverging via `P23` |
| **`S11`** | Southgate Starter | Colour-Light | `c5_sw`, `c5_w` / diverging via `P27` |
| **`S12`** | Perimeter North Home | Semaphore | `c5_ne`, `c5_e` / diverging via `P25` |

### Signaller AI, Route Reservation & Safe Working
The **Signaller AI** sits between the timetable/auto-driver and the track. Instead of guessing which way the points should lie, each train **requests a route** to its next destination platform; the signaller either clears it as one safe path or holds the train at the protecting signal.

- **Atomic Route Reservation:** The whole path is checked before it is granted. Every block must be clear or already reserved by the same route, every required point must be free and not locked by another route, and no two active routes may need the same crossover in opposite positions. If any check fails, **no part of the route is taken** — this prevents two trains from each owning half of a junction.
- **Platform Claims:** A destination platform is claimed by one train at a time. If it is still occupied, the approaching train is held at the home signal and the platform is only taken once it is clear, avoiding the classic "everyone reserves everyone else's platform" deadlock.
- **Release Behind:** Blocks behind the train are released as it runs, and points are handed to the next route or allowed to spring back to normal only after every vehicle has cleared the blades.
- **Priority & Aging:** Express services outrank passenger and freight workings, late-running trains gain priority, and a train that has waited longer gradually moves up the queue. The signaller also tries alternative paths if a block is blocked.
- **Auto / Manual Working (`Y`):** In **AUTO** the signaller grants routes itself. In **MANUAL** every request appears in the **Signal Box** panel under *Route Requests*; click **Grant** on a row, press **`G`** to grant the oldest/highest-priority request, or **`Shift + G`** to grant all that can be cleared safely.
- **Signal Box Display:** Active routes are drawn over the track diagram in a bright train colour; pending requests are dashed amber. Cab HUD view (`8`) also shows the current route, request, or hold reason.
- **Holding Behaviour:** A train with no route applies its brakes and waits. A train with a set route is protected by the signaller, so ATP will not stop it at an intermediate red aspect that belongs to another train's block.

### Derailments, Speed Limits & Overload
The **Overload LED** flashes red and track power cuts out if a train:
1. **Runs through a trailing turnout at speed** (`>= 30`) while set against its path.
2. **Collides** with another train or hits loose wagons at excessive speed (`>= 28`).
3. **Hits a buffer stop** (`> 20`) or unaligned turntable bridge.
4. **Overspeed Realism (`Speed Limit: On`):** When enabled, taking crossovers above speed `56` or tight yard/shed curves above speed `42` causes a derailment.

Click **Rerail & Reset Power** (or press **`R`**) to recover.

---

## 5. Weather, Living Layout, Audio, Photo/Graphics & Shortcuts

- **5 Weather & Time-of-Day Presets (`L`):** Cycles **Daylight** → **Golden Dusk** → **Rainy Night** (animated 3D falling rain streaks, glowing locomotive headlamps with light cones, warm station lamp halos, illuminated coach windows, and soft rain ambience) → **Winter Snow** (animated 3D falling snowflakes, frost-covered baseboard grass, snow-dusted roofs, and crisp winter wind ambience) → **Morning** (warm dawn light and gentle birdsong).
- **Living Scenery, Animated Station Life, Interlocked Level Crossing & Signage:** Features a rippling viaduct river, realistic multi-branched swaying trees, **15 animated strolling/boarding passengers** and **5 uniformed British Rail Station Guards** waving green departure flags across all 4 stations (Oakworth P1 & P2/P3, South Central, North Parkway, Southgate), a working **Royal Mail TPO** lineside pick-up stanchion + postal hut and drop-off receiving net + sorting chest on Outer Mainline South (`o_bot_2`), fine-scale rolling stock with wheel-synced billboard steam chuffs, whistle steam bursts & animated coupling rods/valve gear, flickering firebox glow, wheel-slip sparks, throttle-weighted diesel exhaust, realistic **incline pitching** on the viaduct ramps, heritage telegraph poles with drooping catenary wires & wooden post-and-rail fencing, an animated **Oakworth Station Clock**, brass baseboard club plaque, trackside relay cabinets & mileposts, red buffer-stop lamps, 3D station nameboards (*Oakworth*, *South Central*, *North Parkway*, *Southgate*), speed (`25`) & tunnel whistle (`W`) signs, smoking Yorkshire village chimneys, and an **Interlocked East Level Crossing** with UK left-hand road traffic whose barriers lower as soon as a train approaches the east-side curves, giving a **Red Routemaster Double-Decker Bus** or **1970s Saloon Car** already on the rails a short grace period to clear instead of holding the barriers up indefinitely.
- **Enhanced Spatial Web Audio (`M`):** **ON by default** (activates on your first click, tap, or keypress; press **`M`** to mute/unmute). Distance-attenuated, stereo-panned synthesized steam chuffs, a soft rhythmic diesel-electric thrum, rail-joint **clickety-clack**, hollow **viaduct bridge rumble**, whistles/horns, guard's pea-whistle, station arrival chime, **Royal Mail catch/drop-off metallic clatter & leather thump**, level-crossing bell, coal/water servicing effects, curve flange squeal, weather soundscapes, and muffled **tunnel acoustics**.
- **Timetable Service Mode (`Timetable`):** Open the panel and press **Start Day** to run a booked Saturday diagram with **24 services** across the five circuits. Each service has a headcode, origin/destination platform, booked departure/arrival and stock allocation; diagrams chain so the next working starts where the previous one finished. The default day opens with a **cross-circuit express swap** — Scotsman runs Oakworth P1 → South Central while the Deltic runs South Central → Oakworth P1 — before each works local laps on its new circuit. The panel shows every service live, with **Station PA (`A`, ON by default)** for authentic British Rail departure & arrival chimes, voice announcements and caption banner, plus **Pause**, **0.5×–4× Speed**, **Restart Day**, **Stop**, and **Debrief** (operating score out of 100, completed, cancelled, punctuality, average/worst delay). Open the **Timetable Builder** (**Editor**) for one-click templates (**Default Day**, **Gentle Branch**, **Busy Express**, **Grand Crossover** — 16 services & 15 cross-line transitions across all 5 circuits — or **Blank Slate**), simple visual trip cards with realistic arrival times auto-calculated from real track distance, locomotive speed & service type, **Kid Mode** (3-step big-button train picker with *Do a Loop!*, *Right Now / In 2 Mins*, and *Send a Train!*), or switch to **Raw JSON** to import/export custom timetables. When a timetable finishes (or at any time), click **Stop** to return to manual driving (restoring any unscheduled trains staged off-layout), or click **Rerail / Reset** (**`R`**) to reset all 8 trains and yard stock to the default layout (use **Editor → Default Day → Apply Timetable** to restore the 24-service diagram). The signaller clears routes automatically, and the retro amber **Station Departure Board** switches to booked departures while the day runs. **5 Dispatch Missions** (including **Mission 5: Royal Mail Express**) and dynamic **Inglenook Shunting Orders** remain available alongside the timetable.
- **Photo Mode (`Photo`) & Graphics Quality (`GFX: High / Eco`):** Click **`Photo`** to download a crisp PNG postcard snapshot of your current 3D view; toggle **`GFX: High / Eco`** to reduce shadow and particle load on lower-power laptops or tablets (track ballast, rails, and sleepers use fast GPU instanced rendering for smooth frame rates even on Chromebooks and tablets).
- **Save / Load & Export / Import (`.json`):** Quick-save in the browser with **Save / Load**, or download and reload portable `.json` layout snapshots across any computer with **Export / Import**.

| Key | Action | Key | Action |
| :--- | :--- | :--- | :--- |
| **`1`–`9`** | Switch 3D Viewpoint (`8` = Cab, `9` = Auto-Tour) | **`Space`** | Sound Whistle / Horn |
| **`V`** | Trackside Spotter Tripod Cam | **`Tab` / `[` / `]`** | Cycle Selected Locomotive |
| **`Arrows` / `Q` `E`** | Pan Layout / Orbit Yaw | **`W` / `S`** | Throttle Up / Down |
| **`U`** | Uncouple Rear Vehicle | **`T`** | Rotate Turntable |
| **`L`** | Cycle 5 Weather / Time Modes | **`M` / `A`** | Mute/Unmute Audio / Station PA (Timetable) |
| **`B`** | Toggle Signal Box Diagram | **`R`** | Rerail / Reset Layout |
| **`P`** | Toggle PiP Driver's Cab | **`X`** | Emergency All-Stop |
| **`F`** | Toggle Full-Screen Cinema Mode | **`C`** | Toggle Cinema Driving HUD |
| **`H`** | Hide / Show Menus (no full-screen) | **`Esc`** | Exit Cinema Mode |
| **`G`** | Grant Next Route (`Shift+G` = All) | **`Y`** | Signaller Auto / Manual |
| **`D`** | Toggle Timetable (works in full-screen) | **`+` / `−`** | Zoom In / Out (`?` = Guide) |

---

## 6. Guided Tutorials

### Tutorial 1: Express Run Over the Stone Viaduct
1. Click/tap once to start audio (**ON by default**; press **`M`** to mute/unmute) and press **`1`** for **3D Overview**.
2. Select **4472 Flying Scotsman** on the Power Controller.
3. Set Direction to **`FWD`**, drag the throttle to **`65%`**, and press **`Space`** for the chime whistle. Press **`7`** (**Follow**) or **`8`** (**Driver's Cab**) to ride along in 3D.
4. To route onto the **Elevated Stone Viaduct**, throw **`P1`** and **`P2`** to **Diverging** (Amber) as Scotsman approaches the north-west crossover, then throw **`P9 Viaduct West Jct`** to **Diverging** so it climbs onto the 5-arch viaduct, passes through the open-bore tunnel, and rejoins the Inner Mainline.

### Tutorial 2: High-Speed Run with 4468 Mallard
1. Press **`4`** to view **Station** and select **4468 Mallard** on the controller (parked on **Platform 3**).
2. Check **`P8 Platform 3 East`** and throw it to **Diverging** (Amber) so Mallard can exit Platform 3 onto the Inner Mainline (make sure **47401 Class 47** is stopped or clear!).
3. Set Direction to **`FWD`**, open the throttle to **`80%`**, and watch Mallard's streamlined Garter Blue wedge nose sweep around the East curve.

### Tutorial 3: Goods Yard Shunting & Coupling
1. Press **`5`** for the **Goods Yard** viewpoint and select **D3022 Class 08**.
2. Press **`U`** (**Uncouple Rear**) to leave the Brake Van on Siding 2.
3. Set Direction to **`FWD`** at **`35%`** throttle to pull clear of **`P12 Siding 1/2 Switch`**, then stop (`0%`).
4. Click **`P12`** and **`P13`** so the route leads into **Siding 3** (where two loose wagons wait).
5. Set Direction to **`REV`** and back slowly at **`20%`** throttle into Siding 3—the shunter will **automatically couple** with a mechanical clink!

### Tutorial 4: Engine Shed, Turntable & 6229 *Duchess of Hamilton* (`Spot TT`)
The full-diameter **88-unit** turntable cycles smoothly through **`Approach (0°)`** → **`Shed Bay 1`** (North bay) → **`Shed Bay 2`** (South bay) → **`Approach (180°)`**. Both shed bays comfortably house full-length Pacifics + tenders (including **6229 *Duchess of Hamilton***, parked light-engine in **Shed Bay 1**).

1. Press **`6`** to focus on the **Engine Shed & Turntable** and select **6229 Duchess of Hamilton** on the Power Controller.
2. **Drive Out of Shed Bay 1:** Press **`T`** (or click the turntable) until it aligns with **`Shed Bay 1`**. Apply gentle **`FWD`** throttle (`~25%`) — Duchess rolls onto the turntable and stops cleanly against the gentle pit-wall stop.
3. **Exit onto the Connecting Track:** Press **`T`** to align **`Approach (0°)`** and drive **`FWD`** nose-first onto the siding, **or** align **`Approach (180°)`** and **`REV`** off the bridge. Both directions clear smoothly onto `P15`. *(To collect her **2 LMS Coronation Scot coaches**, head out via `P15` and `P11` into **Goods Yard Siding 4** and couple at `15%–25%` throttle!)*
4. **Quick Setup (`Spot TT`):** For any other locomotive, click **`Spot TT`** in the top bar to align `P15` and the turntable to **`Approach (0°)`**, safely uncouple any trailing coaches, and centre the locomotive (and tender) dead-centre on the bridge.
5. **Steam Servicing:** Click the grey cylindrical **Water Tower** beside the Engine Shed (`6`) to refill **Water** to `100%`, or press **`5` (Goods Yard)** and click the dark square **Coal Loader** (with black coal heap) next to the Goods Shed to refill **Coal** to `100%` (check live gauges in **`8` Driver's Cab**).

### Tutorial 5: Clearing Uncoupled Carriages Off the Main Line
When you uncouple a locomotive (manually with **`U`** or automatically via **`Spot TT`**) to send it to the turntable or engine shed, use **`D3022` Class 08** (or **`47401` Class 47**) to shunt the stationary carriages off the main running lines:

1. **Uncouple the Express Loco:** Stop your express train, press **`U`** (**Uncouple Rear**) for each carriage you want to leave behind (or click **`Spot TT`**), leaving the coaches safely parked.
2. **Send in the Shunter (`D3022`):** Select **`D3022` Class 08** on the Power Controller, set **`P11`** (`i_yard_jct`) to **Diverging** (Amber), and drive out onto the Inner Loop (use crossovers **`P1`/`P2`**, **`P3`/`P4`**, or **`P5`/`P6`** if the carriages are on the Outer Loop).
3. **Couple Up:** Approach the stationary carriages **slowly at 15%–25% throttle** (speed `< 28`) until `D3022` touches them—it will **automatically couple** with a mechanical clink.
4. **Stow Off the Main Line:** Haul or push the carriages into **Platform 3 (`P7`/`P8`)** (ideal for passenger coaches) or **Goods Yard Sidings 1–4 (`P11`–`P14`)** (ideal for wagons or spare stock). Stop, press **`U`** to detach them, and pull `D3022` back out.

### Tutorial 6: Running a Timetable Day, Builder Templates & Kid Mode
1. Open **`Timetable`** in the top bar and press **Start Day**. The clock is deliberately slowed so a circuit takes about ten sim-minutes; the day is watchable in a few real minutes.
2. Watch the **Signal Box** diagram: active routes light up in train colours, and each service appears in the timetable panel with its booked times and live status.
3. Press **`Y`** to switch the signaller to **MANUAL**. The next departures will appear under *Route Requests*; click **Grant** or press **`G`**. If a request cannot be cleared, the reason (platform occupied, block reserved, points locked) is shown in the row.
4. Use **Pause** and **Speed** to inspect a movement, then **Debrief** for punctuality, average/worst delay and cancellations. **Restart Day** resets every diagram to its booked state.
5. Open **Editor** (**Timetable Builder**) to build a day visually: pick a one-click template (**Default Day**, **Gentle Branch**, **Busy Express**, **Grand Crossover**, or **Blank Slate**), add trips with **+ Add Train Trip** (arrival times are auto-calculated from real track distance, locomotive speed & service type), and press **Apply Timetable**. For novices or children, click **Kid Mode** for a 3-step big-button picker (*Pick a Train! → Pick a Station / Do a Loop! → Right Now / In 2 Mins → Send a Train!*). Advanced users can switch to **Raw JSON** to import/export files. Unscheduled mainline trains are automatically staged off-layout during Timetable mode so custom schedules never get blocked, and return when you press **Stop** or **`R`**.
6. **Returning to the Default Layout:** Click **Stop** to exit Timetable mode and keep driving from where trains finished (any unscheduled trains staged off-layout return automatically), or press **`R` (Rerail / Reset)** to return all 8 trains and yard stock to their default starting tracks. To restore the 24-service diagram after clearing/editing it, open **Editor → Default Day → Apply Timetable**.

### Tutorial 7: Royal Mail TPO Express (Pick-Up & Drop-Off)
1. Select **4472 Flying Scotsman** on **Circuit 2 (Outer Mainline)** (Platform 1).
2. Click **`Consist → + Royal Mail TPO`** to attach the crimson-and-cream Travelling Post Office sorting coach (with its deployable brass catch net). *(Alternatively, shunt the loose **Royal Mail TPO** waiting on **Goods Yard Siding 1** onto your train!)*
3. Press **`7`** (**Follow**) to watch the coach closely, set Direction to **`FWD`**, and cruise at **`40%–65%` throttle** around the east curve onto the **Outer Mainline South straight** (`o_bot_2`, running East → West opposite South Central).
4. Passing the **postal hut & pick-up stanchion**, the TPO swings out its brass net and snatches the hanging mailbag with a crisp metallic clatter (**Mission 5: Royal Mail Express**).
5. Continuing west along the same straight, the coach drops off the pouch into the **lineside receiving net & sorting chest** with a leather thump. The apparatus automatically resets and reloads after **`8` seconds** for the next lap!

---

## Appendix: Display & Performance

The interface adapts cleanly from tablets up to desktop monitors, with **landscape orientation** recommended. Fast GPU instanced track rendering keeps frame rates smooth on Chromebooks, laptops, and iPads.

| Display Resolution | Suitability |
| :--- | :--- |
| **1920 × 1080** | **Optimal Desktop** — spacious 3D view, full top bar, Signal Box completely clear of the controller dock. |
| **1280 × 720 – 1600 × 900** | **Ideal Laptop / Chromebook / iPad Air & Pro** — clean layout with generous 3D viewport and no crowding. |
| **1024 × 768** | **Recommended Minimum** — comfortable on 8–10" tablets in landscape (e.g. iPad mini / standard iPad) with scrollable toolbars. |
| **Below 900 px wide** | **Compact / Mobile** — Signal Box auto-collapses to keep the 3D scene clear; use **Cinema Mode (`F`)** on phones. |

**Touchscreens & iPads:** The interface adapts automatically for tablets and touchscreens in both landscape and portrait orientations—with horizontally scrollable toolbars and locomotive tabs, touch-sized controls, vertical drag or `−`/`+` throttle step buttons, full 1-finger orbit / 2-finger pan & pinch-zoom, and an on-screen **Exit Cinema** button. For a single-page printable summary, see **`Model_Railway_Sim_QuickStart.pdf`**.
