# [Br]ewing [Ba]d — Part 1: The Desert Hustle (v1.0)

**BoostedByCaffeine Studios** · Desktop Web-First 3D First-Person Chemistry-Barista & Turf-War Simulation

*Brewing Bad* is a first-person 3D chemistry-barista and territory takeover game built with **React (Vite)**, **Three.js r187+ (`three/webgpu` & `three/tsl`)**, and synthesized **Web Audio API** soundscapes. Step inside a 1986 Bounder RV parked across the sun-scorched outskirts of Albuquerque, dial in $99.1\%$ Blue Crema precision under Bunsen pressure, out-brew rival storefronts, and survive high-stakes turf inspections.

---

## Scope: Part 1 (`v1.0` — The Desert Hustle)

This release completes **Part 1** of the 4-part Master Implementation Plan while keeping the `SaveManager` (`v1 -> v4`) and Territory Map forward-compatible with upcoming expansions:

| Stage | Territory | Rival / Boss | Theme & Environment |
| --- | --- | --- | --- |
| **Stage 1** | **To'hajiilee Desert** | **Krazy-Bake** (*Krazy Cake* plywood shack) | Scorched New Mexico mesas, highway power lines, moving desert traffic, Krazy-Bake donut tosses, and high-purity turf takeover. |
| **Stage 2** | **The Junkyard** | **Tuco Salamancafe** (*Gold Lowrider* & Old Joe Salvage) | Corrugated salvage yard, instanced crushed-car stacks, blinking magnet crane, hydraulic lowrider bounce, and timed **Tuco Taste Tests**. |
| **Stages 3–8** | *Car Wash, Pollos Cafe, Madrigal Pier, Laundry Basement, Cyber Lab, Neo-ABQ* | *Preview Locked (Parts 2–4)* | Visible as frosted expansion previews on the Territory Map and forward-compatible in save data. |

---

## Architecture & Technical Highlights

### 1. Strict React / 3D Engine Separation
- **Imperative 3D Engine (`src/game/`)**: Owns the Three.js scene graph, raycasting, 60 FPS animation loop, AI queues, and audio synthesis mounted through a single `<canvas>` ref. Zero Three.js objects live in React state, and zero per-frame React re-renders occur.
- **Native-DPI DOM HUD (`src/ui/`)**: Receives throttled UI snapshots (`~10 Hz` + immediate event snapshots) and projects 3D-to-2D customer order bubbles exclusively via `transform: translate3d(x, y, 0)`.
- **Zero-Emoji Duotone Icon System**: All HUD, recipe, modal, and dialogue iconography is rendered via a single inline `<svg><symbol>` sprite sheet (`src/ui/IconSprite.tsx`) combining Phosphor Duotone styling with 6 custom Brewing Bad SVGs (`ico-periodic-tile`, `ico-blue-crystal`, `ico-chili-p`, `ico-floorboard-hatch`, `ico-turret-keyfob`, `ico-pixelilo-badge`).

### 2. WebGPU + Three.js (`r187+`) Pipeline
- **Single Namespace**: Every 3D module imports strictly from `three/webgpu` and `three/tsl`.
- **Renderer & Post-Processing (`src/game/core/createBrewingBadRenderer.ts`)**:
  - `THREE.WebGPURenderer` initialized with `await renderer.init()`, `ACESFilmicToneMapping`, and `PCFSoftShadowMap`.
  - Single-pass MRT selective bloom via `THREE.RenderPipeline`: `pass(scene, camera)` + `mrt({ output, emissive })` + `bloom(emissiveTex)` + TSL vignette + `renderOutput` + `fxaa`.
  - Procedural studio environment via `THREE.PMREMGenerator` (zero external HDRI/CDN fetches).
  - Automatic software-WebGL detection for headless/low-GPU fallbacks and adaptive `FPSMonitor` graphics presets (`MEDIUM`, `HIGH`, `ULTRA`).
- **Custom TSL Shaders**: Procedural dual-cone Bunsen flame & boiling flask liquid (`BunsenBoiler.ts`) and swirling glowing Blue Crysta-Syrup vial (`PipetteRack.ts`).
- **4-Layer Anti-Void Horizon (`WorldComposer.ts`)**: Every stage composes a tactile foreground RV deck, active customer lot, instanced midground landmarks (`InstancedMesh`), raised perimeter skirt, 360° horizon cylinder, gradient sky dome, and color-matched `FogExp2`.

### 3. Procedural Cast, Companions & Audio
- **Character & Vehicle Rigs (`src/game/assets/characters/`)**: Walter Roast (FPS hazmat arms & nitrile glove snap), Jesse Drinkman (yellow open hoodie, slouch beanie, BPM bob), Krazy-Bake ("8" jersey & donut toss), Batcher (parka + Terracotta Moped), Skinny Latte (sherpa hoodie + 20" BMX), Tuco Salamancafe (baroque shirt, gold chain, silver grillz flash + Pulsing Gold Lowrider), plus 4 distinct Secret NPC variants.
- **Zero-Asset-Failure Web Audio (`src/game/audio/`)**: `SFXSynth.ts` synthesizes grinder whir, Bunsen hiss, milk steam, glass clinks, cash chime, cyan 99.1% chord, and hydraulic horn, routed through separate Master / BGM / SFX gain buses in `AudioEngine.ts` with $-6\text{ dB}$ threat ducking and 3 Dashboard Stereo stations.

---

## Gameplay Loop & Controls

### Brewing Sequence
1. **Grind Beans (`1` or Click Grinder)** — Select roast/bean tier and grind a fresh dose into the portafilter.
2. **Bunsen Boiler (`2` / `Space` or Click Boiler)** — Toggle the Bunsen flame to heat the flask toward the recipe's target temperature ($85^\circ\text{C} - 96^\circ\text{C}$), then stop in the precision window.
3. **Steamer & Pipettes (`3` / `4` / `C` or Click Rack)** — Steam milk (`3`), add **Blue Crysta-Syrup** (`4`), or toss in Jesse's **Chili-P** (`C`).
4. **Edibles Case (`E` or Click Warmer)** — Optionally pair a baked edible when requested by a customer.
5. **Serve Window (`5` or Click Active Customer)** — Slide the cup through the RV serving window to score Purity, Payout, and Turf Dominance.

### Keyboard Shortcuts
| Key | Action |
| --- | --- |
| `1` | Grind Beans |
| `2` / `Space` | Toggle Bunsen Flame (Heat / Stop at Target Temp) |
| `3` | Steam Milk |
| `4` | Titrate Selected Pipette Reagent (Chili-P / Blue Crysta-Syrup) |
| `5` | Serve Active Customer |
| `R` | Open / Close Lab Recipe Book |
| `I` | Open Pantry & Restock Drawer |
| `M` | Open Territory Turf Map |
| `F` | Open Fixer Gear & Upgrades Shop |
| `Esc` | Pause / Close Active Modal |

---

## Chemistry & Balance Math (`src/game/systems/BalanceEngine.ts`)

All scoring, turf pressure, and boss validation math is centralized in `BalanceEngine.ts` and covered by automated unit tests (`BalanceEngine.test.ts`):

- **Purity Formula**:
  $$P = \operatorname{clamp}\!\big(100 - |\Delta T| \cdot 2.8 - \text{milkPenalty} - \text{syrupPenalty} - \text{beanPenalty} + \text{upgradeBonus},\ 0,\ 99.1\big)$$
- **Chili-P Cap**: Adding Chili-P hard-caps drink purity at **$72.0\%$** (`MAX_CHILI_P_PURITY = 72.0`)—useful for quick street orders, fatal for purists.
- **Payout Multiplier ($M_P$)**:
  - `>= 98.0%` (*Blue Sky Tier*): **$2.5\times$** payout + cyan particle burst
  - `>= 90.0%`: **$1.65\times$** payout
  - `>= 80.0%`: **$1.25\times$** payout
  - `>= 65.0%`: **$1.0\times$** payout
  - `< 65.0%`: **$0.6\times$** payout
- **Tuco Taste Test (Stage 2)**: Demands **zero Chili-P** and **$\ge 75\%$ purity** before the timer expires. Passing triggers a huge turf & cash surge; failing or sneaking Chili-P triggers Tuco's rage penalty.
- **EventDirector Lockout**: Timed rival interrupts, Tuco inspections, Street Runner waves (Batcher & Skinny Latte), and rare visits are coordinated through `EventDirector.ts` with a single-interrupt lockout and 35-second breathing cooldown.

---

## Easter Eggs & Studio Secrets

- **Jolz & Duminiki -> Lilo 3D**: Serve the rare studio couple within $\pm 1^\circ\text{C}$ of target temperature to permanently unlock **Lilo 3D**, an animated companion cat who perches on the RV counter.
- **Desert Sprout -> Pixelilo**: Spot and click the subtle glowing **Desert Sprout** outside the serving window to summon **Pixelilo** (pixel-art `NearestFilter` sprite cat) who awards clean-cup tips.
- **4 Secret NPC Variants**: Rare wandering visitors (*Original*, *Polo Cap*, *Skater*, *Hiker*) appear across shifts with custom nod-greeting animations.
- **Blue Jar Dev Lab**: Click the overhead **Blue Crystal Jar** inside the RV **7 times** (or type `HEISENBREW` anywhere in gameplay) to open the **Blue Jar Dev Drawer** for instant stage switching, Tuco Taste Tests, Street Runner spawns, Easter egg unlocks, and credits preview.

---

## Development & Verification

```bash
# Install dependencies
npm install

# Run development server (http://localhost:3000)
npm run dev

# Run BalanceEngine unit tests
npx tsx --test src/game/systems/BalanceEngine.test.ts

# Type-check & lint
npm run lint

# Production build
npm run build
```

---

## Roadmap (Parts 2–4)

- **Part 2 (`v1.5`)**: Car Wash & Los Pollos Cafe territories, Gus Fring precision inspections, DEA Heat meter & Hank Schrader stakeouts, Floorboard Cash Hatch laundering.
- **Part 3 (`v2.0`)**: Madrigal Pier & Superlab Underground Laundry Basement, multi-carafe batch chemistry, Saul Goodman fixer legal shields, mobile responsive touch port.
- **Part 4 (`v2.5`)**: Cyber Lab & Neo-ABQ finale, automated turret keyfob defense, endless Empire Prestige mode, and full cross-stage soundtrack expansion.
