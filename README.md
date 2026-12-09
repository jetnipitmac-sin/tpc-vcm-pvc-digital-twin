# TPC VCM/PVC Process Digital Twin Prototype

**Prepared for the SCG EIP 2027 interview · by Jetnipit** · ProSim v2

### 🔗 Live demo: **https://jetnipitmac-sin.github.io/tpc-vcm-pvc-digital-twin/**
Works on desktop and phones. Scan to open:

<img src="renders/qr-live.png" width="170" alt="QR code linking to the live demo">

![Plant overview](renders/preview-overview.jpg)

| E-301 shell side, live 2D lattice-Boltzmann CFD | R-402 PVC reactor | F-201 EDC cracking furnace |
|---|---|---|
| ![HX CFD](renders/preview-hx-cfd.jpg) | ![Reactor](renders/preview-reactor.jpg) | ![Furnace](renders/preview-furnace.jpg) |

An interactive 3D miniature of a **balanced-process vinyl chain** (ethylene + chlorine → EDC →
cracking → VCM → suspension PVC), laid out in the style of the Thai Plastic & Chemicals (TPC)
complex at Map Ta Phut. Every major unit is modelled in code, so it can be **cut open live**. Inside,
the fluid moves according to an engineering model running in real time.

> Layout, tags and numbers are illustrative. They are not actual plant data.

ProSim v1 is the multi-process simulator in `../chemplant-sim`.

## Run it

```bash
cd prosim-v2
npm install
npm run dev          # http://localhost:5320
```

On this Mac, use the working Node first: `export PATH="/opt/homebrew/opt/node@20/bin:$PATH"`.

Other scripts: `npm run build` (static site in `dist/`), `npm run preview`, `npm test` (physics checks).

### Open it on a phone
The dev server listens on your local network (`host: true` in `vite.config.js`). With the phone on the **same Wi-Fi**
as the Mac, open `http://<Mac's IP>:5320` (find the IP with `ipconfig getifaddr en0`; Vite also prints it as "Network").
If macOS asks whether `node` may accept incoming connections, click **Allow**.

On phones, the unit panel turns into a bottom sheet: it **peeks** with the live readout and tabs, opens to **half** height when you
tap a tab, and goes **full** height if you drag it up. The 3D view shifts the selected unit into the free space above the sheet.

## What's on the board

| Area | Units |
|---|---|
| Feedstock | 2 ethylene spheres, chlorine bullets |
| EDC unit | direct chlorinator, oxychlorination reactor, **EDC purification column (C-101)** |
| Cracking | **EDC cracking furnace (F-201)** + stack, quench tower, **3 shell-and-tube exchangers (E-301/302/303)** |
| VCM purification | **HCl column (C-301)**, **VCM column (C-302)**, condenser structure, VCM spheres |
| PVC | **3 suspension reactors (R-401/402/403)** in a steel structure, slurry stripper, dryer + cyclone, 4 resin silos |
| Utilities | 3-cell cooling tower (spinning fans, vapour plume), flare (live flame), EDC tank farm, control room, fire station |

Pipe colours: orange = process, blue = cooling water, grey = HCl/slurry/flare, aluminium = steam, red = fire water.
Animated stripes show the flow direction (toggle **Flow**).

## The cut-aways (units with an orange dot)

Click a unit and the camera flies in. The unit is sliced on its section plane, and cut faces are painted in
the usual engineering-cutaway orange.

### Shell-and-tube exchanger: live CFD
* Real 1″ tubes on a 1.25 triangular pitch (483 tubes, 0.8 m × 4.8 m shell); the front row is cut open so tube-side flow is visible.
* **Shell side: 2D lattice-Boltzmann (D2Q9, BGK) solver** in a Web Worker on a 320 × 75 grid. Segmental
  baffles (25 % cut) are bounce-back walls. The tube bundle is a porous zone with a Brinkman-type momentum sink.
* Temperature is an upwind advection–diffusion field. Heat sinks to the local tube-wall temperature with a film
  coefficient ∝ |u|^0.55 (Kern's Re^0.55). The sink strength **self-calibrates** so the CFD mixed outlet matches the design duty.
* Design numbers come from the **Kern method** (shell side), **Gnielinski** (tube side) and **ε-NTU** (1-1 counter-current).
  You get U, Q, ε, NTU, LMTD, ΔP, Re and the axial temperature profile.
* Change the **baffle spacing** and the CFD mesh rebuilds live: watch dead zones form behind the baffles.

### PVC suspension reactor: agitation + runaway
* Twin Rushton turbines, 4 baffles, jacket. Beads (PVC grains coloured by local speed, VCM droplets in yellow)
  ride an axisymmetric **Stokes-streamfunction circulation field** (two loops per impeller, sized by the pumping number)
  plus a Rankine swirl and turbulent diffusion.
* Turn the **baffles off** and the free surface pulls down into a vortex. The depth comes from the Rankine model.
* A dynamic **batch heat balance**: Arrhenius heat release with auto-acceleration, jacket heat removal (Chilton–Drew–Jebens
  inside film), and a **PI controller** on the jacket inlet. Push the initiator or starve the cooling to trigger a runaway alarm,
  then hit **Short-stop**.

### Distillation columns: tray hydraulics
* Sieve trays with weirs and downcomers alternating sides. Liquid beads cross each tray, spill over the weir and fall down the
  downcomer, while vapour bubbles rise through the froth.
* Sinnott / Coulson & Richardson method: **Fair flooding** (Lygeros–Magoulas fit), Francis weir crest, weep point,
  dry-plate ΔP, downcomer back-up, Bennett froth density. You can see **weeping**, **entrainment** and **flooding**.
* There's also an operating-window chart (% flood and weep margin against throughput).

### EDC cracking furnace: kinetics
* A serpentine radiant coil, cut open. EDC beads cross the coil in the **real residence time τ**, coloured by temperature.
  Floor burners with flames, flue gas rising into the convection bank.
* First-order plug-flow kinetics (Eₐ = 230 kJ/mol) on a linear coil temperature ramp, closed by a radiant-section energy
  balance. This gives COT, conversion, selectivity, VCM/HCl make, tube-metal temperature, coke index and run length.

## Sharp stills (Render 4K)

The **◎ Render 4K** button in the top bar re-renders the current view at up to 3840 px wide, with full-resolution,
high-quality ambient occlusion, stamps the project title in the corner, and downloads a PNG. Panels and tags are DOM
overlays, so they are left out and the image stays clean. Compressed previews are in [`renders/`](renders/).
Full 3600×2250 stills are generated locally with the button and kept out of git.

Live rendering uses the screen's real pixel ratio (up to 2×). If the frame rate drops below about 42 fps, an adaptive
monitor steps the resolution down, but never below 1.25×.

## Project structure

```
src/
  data/plant.js          unit list, layout, Thai/English text, design presets
  sim/                   pure physics (unit-tested)
    hx.js                Kern + ε-NTU rating, axial profile
    lbm.worker.js        D2Q9 lattice-Boltzmann + temperature field (Web Worker)
    column.js            sieve-tray hydraulics
    reactor.js           agitation, jacket heat transfer, dynamic batch + PI control
    furnace.js           EDC cracking kinetics + energy balance
  scene/
    geo.js               merged-geometry Builder, vessel profiles, pipes, ladders, platforms
    equipment.js         parametric equipment library (spheres, columns, furnace, HX, reactors …)
    layout.js            board, roads, pipe rack, piping network, structures, trees
    Units.jsx            clickable units (hover tint, section-plane clipping)
    Ambient.jsx          fans, plumes, flare flame, trucks
    cutaways/            HX, reactor, column and furnace cut-away models
    Scene.jsx            canvas, lighting, N8AO + bloom, camera rig, adaptive DPR
  ui/                    top bar, process strip, unit panels, charts
tests/physics.test.js    energy-balance closure and design-point checks
```

## Tech

Vite · React 18 · three.js r170 · @react-three/fiber · drei (CameraControls, Html, BVH) ·
@react-three/postprocessing (N8AO ambient occlusion, bloom, SMAA) · zustand.
All geometry is procedural. There are no model files and no network assets; fonts are bundled.

## Controls

Drag to orbit · right-drag to pan · scroll to zoom · click a unit · **Esc** or ✕ goes back to the overview ·
**TH/EN** switches language.
