# HƠN CHÍN GIỜ *(Past Nine O'Clock)*

> A first-person **Retro PS1** psychological horror browser game set along a dark rural road in Southern Vietnam after 9:00 PM — built with **Three.js**, **TypeScript**, and **Vite**.

---

## Premise

It is **21:07**. You have just left a small roadside café (*Cà Phê Võng Út Tư*) in the Mekong Delta, heading 720 meters down a narrow embankment back to your grandmother's house. Before leaving, your grandmother left you a few hurried, unaccented Zalo messages reminding you of the old rural night rules:

- **Walk straight home.** Never turn around when you hear footsteps, whispers, or your name called from behind.
- **Never answer back** to voices from the dark rice paddies, banana groves, or roadside strangers.
- **Never step over** roadside spirit offerings (*mâm cúng*) or pick up dropped items along the lane.
- **Verify what is real.** Check your grandmother's messages carefully — pay attention to Vietnamese accents, timestamps, signal bars, and the yellow porch light with the sky altar (*bàn thiên*) before stepping through any gate.

---

## Key Features

- **720m 7-Biome Southern Vietnam Route:**
  1. *Quán Cà Phê Võng Út Tư* — Warm roadside café opening with free 360° look.
  2. *Open Rice Paddies* — Wind-swaying instanced rice stalks, spirit offerings (*mâm cúng*), and rice-field watch hut.
  3. *Dense Coconut Grove* — 12-frond 3D instanced Mekong palms (*dừa cao* & *dừa xiêm lùn*) with falling-coconut reflex traps.
  4. *Cầu Kênh 4* — 36m weathered wooden canal bridge with murky dark water reflections, broken railings, cracked plank sprint hazards, and *Ma Da*.
  5. *Mekong Cemetery & Miễu Ông Tà* — 16 vaulted whitewashed tombs (*mộ vôi*), drifting *Ma Trơi* wisps, deceptive shortcuts, and delayed moonrise parting through storm clouds.
  6. *Banana Grove* — *Ma Bụi Chuối* sobbing/cackling encounters and the midnight *Chó Tru* spirit procession.
  7. *Tạp Hóa Cô Ba & 6-House Hamlet* — Fake incoming Zalo calls, two deceptive *Fake Houses*, and the walkable true grandmother house finale.
- **Retro PS1 Human-POV Renderer (`120 FPS` Target):**
  - True low-resolution `WebGLRenderTarget` (`216p / 288p / 360p`), Bayer ordered dithering, vertex-snapping shaders, pooled virtual lighting (`4` physical `PointLight` slots), procedural drifting storm-cloud sky dome, and zero camera-overlay gimmicks.
- **Stealth Delayed Jumpscares & 6 Endings:**
  - Five distinct folkloric apparitions (*Ma Da*, *Fake Grandma*, *Ma Bụi Chuối*, *Ông Chú Nón Lá*, *Ma Giấu*) with bespoke false-relief pacing and human-POV capture animations.
- **Diegetic Smartphone & Real Battery System:**
  - Unified in-hand 3D smartphone & `[TAB]` Zalo chat with unaccented real messages vs. accented deceptive lures, hidden clues, live `25% → 0%` battery drain with color thresholds (`≤ 20%` yellow, `≤ 5%` red), and automatic phone-light shutoff at `0%`.
- **Sample-Backed 3D Spatial Audio (Web Audio API + HRTF):**
  - 38 CC0 recorded clips layered with procedural night wetland reverb, 4-surface footsteps (`dirt`, `mud`, `wood`, `tile`), reactive player startle gasps, and proximity-driven heavy breathing.
- **Pre-Game & Pause Settings:**
  - Volume sliders (Master / Ambience / SFX), Brightness / Gamma, PS1 resolution preset, VHS intensity, mouse sensitivity, Invert Y, and real-time FPS / draw-call / triangle monitor.

---

## Controls

| Key | Action |
| :--- | :--- |
| `W` `A` `S` `D` / Arrow Keys | Move |
| `Mouse` | Look around (Pointer Lock) |
| `Shift` | Sprint |
| `F` | Toggle phone light (*Đèn điện thoại*) |
| `Tab` | Open / close Zalo smartphone |
| `E` | Interact (gates, doors, prompts) |
| `Esc` | Pause / close phone or settings |

*Recommended: Play on desktop with headphones in a dim room.*

---

## Tech Stack

- **3D Engine:** [Three.js](https://threejs.org/) (`^0.172.0`)
- **Language:** TypeScript (`^5.7.3`, strict mode)
- **Build Tool:** Vite (`^6.1.0`) with manual Three.js chunk splitting
- **Audio:** Native Web Audio API (`PannerNode` HRTF + `ConvolverNode` reverb)
- **Deployment:** GitHub Actions → GitHub Pages

---

## Project Structure

```text
.
├── .github/workflows/deploy-pages.yml   # Automated GitHub Pages CI/CD
├── index.html                           # Entry HTML & minimal HUD/settings DOM
├── vite.config.ts                       # Relative base ('./') & chunk splitting
├── public/
│   ├── .nojekyll                        # Disable Jekyll on GitHub Pages
│   └── assets/
│       ├── audio/cc0/                   # 38 CC0 spatial audio clips + manifest
│       ├── cc0/                         # Poly Haven CC0 PBR surface textures
│       ├── models/                      # Poly Haven CC0 glTF rural props
│       ├── generated/                   # PS1-style folkloric sprites & portraits
│       └── custom/                      # Drop-zone for custom GLB/audio/video overrides
├── scripts/
│   ├── fetch-polyhaven.mjs              # Re-download CC0 Poly Haven textures/models
│   ├── fetch-audio-cc0.mjs              # Re-download CC0 audio banks
│   └── sync-custom.mjs                  # Auto-register files dropped into assets/custom/
├── ROADMAP/                             # Phase roadmap & AI session rules
└── src/
    ├── main.ts                          # Game loop, Pointer Lock, battery & input
    ├── style.css                        # Minimalist HUD, Zalo UI & menu styling
    ├── assets/                          # AssetManager & PS1 texture crunch pipeline
    ├── audio/                           # 3D HRTF Web Audio engine
    ├── game/                            # Settings persistence & ending definitions
    ├── horror/                          # TricksterDirector & DelayedJumpscareDirector
    ├── render/                          # VHS/PS1 post-process, sky dome, canal water, phone rig
    ├── ui/                              # Zalo PhoneHUD & live FPS telemetry monitor
    └── world/                           # 720m Southern Vietnam world, entities & stalker AI
```

---

## Getting Started

### Prerequisites

- **Node.js** `20+` and **npm**

### Local Development

```bash
npm install
npm run dev
```

Open `http://localhost:5173/` in a modern desktop browser.

### Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Start local Vite dev server |
| `npm run typecheck` | Run strict TypeScript type check (`tsc --noEmit`) |
| `npm run build` | Typecheck and build production bundle into `dist/` |
| `npm run preview` | Preview the production `dist/` build locally |
| `npm run sync-custom` | Scan `public/assets/custom/` and update its manifest |
| `npm run fetch-assets` | Fetch CC0 Poly Haven props & textures |
| `npm run fetch-audio` | Fetch CC0 spatial audio clips |

---

## Deploying to GitHub Pages

This repository is pre-configured for **zero-config GitHub Pages deployment** via GitHub Actions:

1. Push the `main` branch to your GitHub repository.
2. Open your repository on GitHub and navigate to **Settings → Pages**.
3. Under **Build and deployment → Source**, select **GitHub Actions**.
4. The workflow [`.github/workflows/deploy-pages.yml`](.github/workflows/deploy-pages.yml) will automatically run `npm ci && npm run build` and publish `dist/` to `https://<your-username>.github.io/<your-repo>/`.

All runtime asset paths use relative URLs (`./assets/...`) alongside `base: './'` in `vite.config.ts`, so the game works seamlessly on any repository subpath or custom domain.

---

## Custom Asset Drop-Zone

You can override built-in sprites, 3D models (`.glb`), audio clips, or VHS video cuts without editing source code:

1. Drop matching files into `public/assets/custom/{models,images,audio,video}/` (see [`ASSET_PROMPTS.md`](ASSET_PROMPTS.md) and `public/assets/custom/manifest.json` for slot names).
2. Run `npm run sync-custom`.
3. Rebuild or restart the dev server.

---

## Roadmap

Development milestones, architecture constraints, and the upcoming v9+ feature backlog (gas lighter fallback, diegetic stamina, Ending Gallery `X/6`, Southern Vietnamese voice acting, P.T.-style hamlet randomization, and Hardcore *Canh Ba* mode) are tracked in [`ROADMAP/README.md`](ROADMAP/README.md) and [`ROADMAP/PHASE_05_FEATURE_GAPS_AND_V9_BACKLOG.md`](ROADMAP/PHASE_05_FEATURE_GAPS_AND_V9_BACKLOG.md).

---

## Credits & Licensing

- **3D Props & Surface Textures:** CC0 Public Domain assets from [Poly Haven](https://polyhaven.com/).
- **Spatial Sound Effects & Ambience:** CC0 Public Domain recordings sourced for rural night ambience, footsteps, and horror cues.
