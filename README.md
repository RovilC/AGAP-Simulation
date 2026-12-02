# Project AGAP – Interactive 3D Simulation

## Run it
Double-click **`index.html`**. It runs in Chrome or Edge and works offline. Everything (three.js, your model, code, styles) is inside that one file, so no server or internet is needed.

For the expo: open `index.html`, press **F11** for full screen, and leave it. The **idle auto-tour** is an attract loop for the booth: after 60 seconds with no mouse or keyboard input, it plays Electrical (2×) → Exploded View (Drying Chamber, Biomass Stove, Control Panel in turn) → Measurements → Biomass → Solar → Brownout and repeats. It never interrupts a walkthrough that is still playing; it waits until the walkthrough ends (or starts right away on the Exploded / Measurements tabs). Any click or keypress stops it; the **Idle auto-tour** button turns it off.

## What's inside
| Tab | What it shows |
|---|---|
| **Process Walkthrough** | 4 scenarios: **Electrical** (≈68 °C, 4 h 26 m), **Alternative · Biomass** (≈78 °C, 8 h, 2 refuels, ash collection), **Alternative · Solar** (operator unclamps the stove duct and caps the fan inlet, the dryer moves outside, sunny day ~9 h), **Brownout → Biomass** drill (grid lost → battery → app asks → operator lights furnace → grid returns → back to heaters). |
| **Exploded View** | Starts fully assembled (0%). Hover the machine to highlight one of its three groups: **Control Panel**, **Drying Chamber** or **Biomass Stove**. Click one to explode only that group; the other two are hidden. Parts move into clusters by function (e.g. Controller & sensor boards, AC power & heater switching, Battery & DC power), each with a heading callout; every part has a name label (labels that would overlap are skipped, so zoom in to see more). Hover a part for its name; click it for its card. **Assemble** puts everything back; the slider and **Explode** act on the selected group. Layout: `src/groups.js`. |
| **Measurements** | Major dimensions from *Fabrication Dimensions & Component Updates* (Nov 11, 2026) drawn as 3D dimension lines on the assembled machine, in four groups (overall body · chamber + trays · compartment + stove · chimney, solar, full set-up). Toggle groups on the left; click a row on the right to fly the camera to it. |

### Environments
- **Indoor shed** (Electrical, Biomass, Brownout, and Solar before the move): an open-sided shed with no walls; the roof, trusses and pillars keep the house look. Concrete floor, woodpile, basins and tubs, with the same field, palms and sky visible around it (`src/env.js`).
- **Outdoor field** (Solar after the move): grass, coconut palms, treeline and cloudy sky, built from your sun-drying photo. The stove, duct collar and woodpile stay in the shed.
- Exploded View and Measurements keep the plain studio background.

### Screen controls (all tabs)
- **Full view** (or **F**): hides the tabs, side panels and readouts; only the 3D scene and the step pop-up stay. Move the mouse to the bottom edge for the floating play bar, which has the **Show panels** button (or press **F** / **Esc**).
- **Phone** (or **P**): shows or hides the app phone to widen the 3D view.
- **Low graphics**: turns off soft shadows and draws at normal resolution, for slower or school PCs. It switches on by itself the first time if the computer renders under about 22 frames per second (a short note says so), and the browser remembers your choice.
- Every button, tab, scenario and step can be reached with **Tab** and pressed with **Enter** or **Space**. Shortcuts ignore Ctrl/Cmd, so Ctrl+P prints normally.

### Screen sizes
- **Laptops and 1280/1024-wide projectors**: the side panels get narrower and the header shows icons only, so the 3D view stays wide.
- **Phones and portrait tablets**: the page stacks: 3D view on top, play bar, then scenarios and steps, then the app phone (scroll down). Tap a part in the Exploded View to open its card. In Full view, tap the bottom of the screen for the play bar.
- **4K screens and TVs**: the whole interface is enlarged so it can be read from a distance.

### Controls (walkthrough)
- **Play / pause**: ▶ button or **Space**. **⏮ / ⏭** jump between steps. Click a step on the left or anywhere on the timeline to jump.
- **Speed**: 0.5× to 8×. Time-lapse steps compress hours into seconds automatically.
- **Camera**: the auto-camera follows whatever is happening (heaters, fans, fish close-up through the glass roof, operator). Drag to orbit or scroll to zoom; it takes back over after about 6 s. Turn it off with **📷 Auto-camera**.
- **App mirror (right)**: the real, updated AGAP app (the HTML prototype in `assets/app-proto/`, in Filipino) runs inside the phone. The walkthrough drives it step by step: Start → login (SUBAD / PIN) → connect over Wi-Fi → + Bagong Batch → *Ihanda ang makina* (Sukatin ang tray → Ilagay ang isda → Kuryente → Unang timbang) → Bagong Batch form → Kumpirmahin → Subaybayan, plus the app's own heads-up notifications (power cut, temperature drop, power back, Tuyo na). Weight, temperature, humidity and elapsed time come from the simulation. A ring marks each tap. The mirror is view-only; the operator's 3D phone shows the current page's title.
- **X-ray**: only for the roof fans, heaters and load cells, during their own steps. Heater steps fade the coil cover and doors and hide the load cells; the load-cell step hides the heaters. The compartment and biomass stove are never X-rayed: the fire shows as a glow through the brick band, cleanout door and ash door, with chimney smoke.
- **Operator**: a stylised figure built in code (`src/person.js`, salakot hat, capsule body). Every pose is computed from the timeline, so scrubbing stays in sync; the phone, lighter, log and clamp are props held at the hand point. The arms end at the forearm (no fist spheres).

### Handy links (add after `index.html`)
- `#sc=biomass` opens the biomass scenario. Use `electric`, `biomass`, `solar` or `brownout`.
- `#sc=electric&t=75&pause` jumps to second 75 and pauses.
- `#tab=explode` or `#tab=measure` opens those tabs.
- `&notour` disables the idle tour (useful for user testing).
- `&low` starts in Low graphics. `&debug` exposes `window.__agap` for testing.
- Unknown values in a link are ignored.

## Editing / rebuilding (`source/` folder)
```
cd source
npm install
npm run build        # writes dist/index.html
```
**No internet?** `node build-offline.mjs` builds the same `dist/index.html` using the copies of three.js r170 and the Lucide icons in `assets/vendor/`; only esbuild is needed. The included `index.html` was built this way. `build-proto.mjs` (shared by both builds) inlines the app prototype.
- **Scenario steps, timing, captions, numbers**: `src/scenarios.js`. Each `beat(title, description, seconds, camera, fn)` is one step.
- **Component info (exploded view)**: `src/explode.js`, in the `INFO` list. **Groups, function clusters and where parts move**: `src/groups.js` (`MGROUPS`, `CLUSTERS`).
- **App**: `assets/app-proto/` is your prototype as delivered; `build.mjs` inlines it (fonts and logos as data URLs) into `src/appproto.js` and adds two small hooks (the app's own clock and auto-hide timers pause while the simulation drives it). The driver is `src/appdriver.inline.js`; the mapping from walkthrough steps to app screens is in `src/scenarios.js` (`bConnect`, `bTare`, `bCloseDetect`, `bNewBatch`, …) and `src/phone.js`. To use a newer prototype, replace `assets/app-proto/` and rebuild.
- **Fish** (shape, colours, 27 per tray): `src/fish.js`. **Operator**: `src/person.js`. **Camera angles**: `PRESETS` in `src/main.js`.
- **Dimensions**: `src/measure.js` (`DIMS`: label, value, two model points and an offset). **Icons**: Lucide, via `src/icons.js`.
- **Environments**: `src/env.js` (`buildIndoor`, `buildOutdoor`, `ENV_LOOK`).
- **New Blender export**: replace `assets/ProjectAGAP.glb` and rebuild. Keep the object names (`Mesh_Tray_1…6`, `Door_Leaf_Left/Right`, `Chamber_Fan_1/2`, `Hopper_Lid`, `Finned_Tubular_Heater_*`, `Touchscreen_7in_Pi_Touch_Display_2`, etc.), because the animations find parts by name.

## Values used (from your proposal and app)
- Galunggong 26.4 kg → target 17.2 kg (your app screens).
- Electric ≈70 °C (Technical finalization; the batch form in the walkthrough types 70), 4 h 26 m (Table 2). Your app prototype's own default is still 68 °C. Biomass ≈78 °C, 8 h (Table 1). Solar ~45–55 °C, ~9 h: a sunny-day **estimate**, since the proposal gives no figure.
- Endpoint: at or below the target weight **and** stable for 30 min (Ampuan & Oquiño 2026).
- Whole set-up length: shown as 360 cm (model, and 200 + 54 + 96.4 + 10 cm from the doc's own parts). The doc's overall table says 2.56 m; please confirm.

## v11 changes
- **Biomass · Collect the ash:** the operator crouches beside the ash door with his hands down at the pan and steps back as it slides out, so the pan never passes through his feet.
- **Solar · after moving the dryer outside:** the operator starts again in front of the dryer instead of at the duct side.
- **Brownout · Power cut!:** the front panel stays solid; the camera closes in on the touchscreen showing the red AC POWER LOST warning.
- **Stickers:** only the control panel (TOUCHSCREEN, ON / OFF, EMERGENCY STOP, MAIN SWITCH, AIR INTAKE) and one sticker in the upper-left corner of the left door glass (CAUTION: HOT · Keep closed while drying) keep labels, about 1.5× larger than before, in a safety-yellow warning-sticker style with a black edge and corner stripes (`PLATES` / `plateTexture()` in `src/guide.js`).

## v10 changes
- **Step cards:** every step card sits at the bottom centre. Result steps (e.g. *Target weight reached*) are **green**, warning steps (e.g. *Power cut!*) are **red**, each with a chip naming the component. The moving arrow card was removed; it re-projected and ray-cast the whole model several times a second, which dropped the frame rate on those steps.
- **Phone steps:** the operator stands straight with both arms relaxed at the sides; the phone **floats in front of the chest** (gentle bob) showing the live app. The over-the-shoulder camera is raised and to the right so the hat and shoulder frame the phone instead of hiding it (`camFor('shoulder')` in `src/main.js`, `Phone_Use` in `src/person.js`).
- **Waiting pose:** the operator no longer stays half-crouched after loading the lowest tray (`usePhone()` resets crouch, lean and arms).
- **Measure the empty trays:** the camera moved out of the fish cart's footprint, so no cart post blocks the view (`PRESETS.tare`).

## Touchscreen (control panel)
- The model is **AGAPanimatedupdated.glb** (saved as `assets/ProjectAGAP.glb`). It has the revised control panel: **Raspberry Pi 4B (4 GB)** + **Raspberry Pi Touch Display 2 (7")** with DSI ribbons, a GPIO breakout header and a **12 V → 5 V 5 A buck**. The ESP32, 20×4 LCD, UP/DOWN/MENU/SELECT buttons and pilot lights are gone. Only the **ON/OFF** button and the **E-stop** stay physical.
- The touchscreen shows a live UI drawn in code (`drawLCD()` in `src/main.js`). It shows a status/prompt screen for the walkthrough messages (`s.lcdMsg` in `src/scenarios.js`) and the live **Subaybayan** dashboard (temperature, humidity, weight vs target, time left, progress) once the batch is confirmed. Major warnings (e.g. AC power lost) flash full-screen red at 2 Hz (≤ 3 Hz, WCAG 2.3.1). The model's placeholder UI tiles are hidden under it.
- Panel nameplates: **TOUCHSCREEN**, **ON / OFF**, **EMERGENCY STOP**, **MAIN SWITCH**, **AIR INTAKE** (`PLATES` in `src/guide.js`).
- Amber cards are warnings that were acknowledged or are minor (temperature dropping, power lost after "Ano ang susunod?"): no flashing. The brownout drill now shows the biomass prompts (fuel, fire, attach furnace, HANDA NA) on the touchscreen, then the dashboard in **Biomass** mode.

## Spec follows the revised proposal
Cards, labels and captions follow *Project AGAP – Proposal Revised* and the Technical finalization (Nov 2026): LiFePO4 bank 2 × 12.8 V 100 Ah (2,560 Wh, ≈10 h), 14.6 V 20 A LiFePO4 charger, INA226, 2 × MAX31855 thermocouples, 3 × 12 V fans on the battery bus, KSD301 80 °C cutoffs, RCBO 30 A and a NEMA L6-30 30 A circuit, SIM7600G-H 4G/SMS. Parts that are still in the 3D model but removed from the revised design (automatic transfer switch, blocking-diode module, temperature-control relay, separate BMS) are labelled **"not used in revised design"**.

## Notes about the model
- No animations were exported in the GLB; every motion is done in code.
- `Firebrick_Masonry` had no exportable colour, so the bricks are coloured in code.
- Fish and the operator are generated in code (no extra files).

## Step arrows (walkthrough)
- Only **red (alert)** and **green (confirmation)** step cards get an arrow; blue instruction cards stay at the bottom with no arrow.
- The arrow is white and points at the **sensor in charge** of that event: load cell (target weight reached), K-type thermocouple (temperature dropping), AC mains detector (power cut, "Nawalan ng Kuryente", grid restored).
- The card turns compact (step, title, component) and slides beside the component, on the spot that covers the least of the machine and operator; hover it for the full description.
- Edit the list in `src/guide.js` (`LINKS`); placement logic is `pickCapSpot()` / `updateStepArrow()` in `src/main.js`.
- For the AC mains detector steps the front panel and operator turn see-through (`xray` option in `src/scenarios.js`) and the `mains` camera preset is used.

## Tray weighing and fish loading (walkthrough)
- The 6 empty trays start inside the rack. "Measure the empty trays": the load cells read 2.52 kg, then the app zeroes the scale (0.00 kg) with the trays still inside.
- The raw fish wait on the cart rack outside the chamber, 27 per level (one level per chamber tray).
- "Place the fish on the trays" (24 s): top to bottom, the operator slides a tray out, turns to the cart, takes that level's fish, turns back, lays them on the tray one by one and slides it back. Weight = fish on the trays only (6 x 27 fish = 26.4 kg).
- The app's "Ilagay ang isda" row shows the tray number, the live fish weight and a progress bar; "Unang timbang" shows the scale. Both come from the simulation (`prep` in `src/phone.js`, `showPrep()` in `src/appdriver.inline.js`).
- Code: `fillCycle()` / `bTare()` / `bLoadTrays()` in `src/scenarios.js`; `cartHolders`, `fishHolders`, `heldFish` in `src/main.js`.

## View Components: Control Panel
- Wires, harnesses, conduits and cables (`CP_WIRES` in `src/main.js`) are hidden only in this view; the 7" touchscreen floats in front of the compartment (`LCD_FLOAT`), so the Raspberry Pi behind it is visible.
