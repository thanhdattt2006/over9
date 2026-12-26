---
description: Mandatory core architecture rules, Southern Vietnamese creative invariants, performance budgets, and anti-hallucination guardrails for Quá Chín Giờ.
---

# QUÁ CHÍN GIỜ — Project Rules (ALWAYS-ON CONTRACT)

> **MANDATORY FIRST STEP FOR EVERY NEW SESSION:**
> Before editing ANY file, read `ROADMAP/README.md` and `ROADMAP/SESSION_RULES.md`, plus the active Phase markdown file.

## 1. Locked Creative Identity (DO NOT DRIFT!)
- **Setting:** Rural **Southern Vietnam (Miền Nam / Miền Tây)** at `21:07` night. An 18-year-old walks home across an **open dirt embankment cutting through flooded rice paddies, coconut palms, a black canal with a wooden bridge, Miễu Ông Tà, a rural grocery shop, and a 6-house hamlet**.
- **NEVER build brick corridor walls along both sides of the rice paddies.** Open darkness on both sides is a core identity pillar.
- **Minimalist UX (Show, Don't Tell):**
  - Keep ONLY **4 short Southern Vietnamese Zalo messages/notes** from *Ngoại* ("con", "Ngoại", "vô nhà", "bàn thiên").
  - **NEVER** re-introduce arcade health bars (`DƯƠNG KHÍ 🔥🔥🔥`), fixed bottom control banners, or babysitting subtitles telling the player which key to press (`"TẮT ĐÈN PIN [F]!"`).
  - Communicate Yang Flame loss diegetically: icy screen-edge chill (`uChill`), heartbeat, nervous breath, trembling 3D phone hand, and flashlight flicker.
- **Streetlamp Core Mechanic:**
  - Normal rural streetlamps shine **STEADY warm amber** over a ~12m pool of light (with subtle halo + orbiting moths).
  - **ONLY when a ghost/entity is messing with the player** does a streetlamp buzz loudly, scatter moths, flicker erratically, flash an apparition underneath, or black out in a domino chain!
- **Delayed / False-Relief Jumpscares:**
  - **NEVER** trigger an instant cheap scream on mistake. Every fatal failure routes through `DelayedJumpscareDirector` (4-beat cadence: Sudden Calm → False Relief → Dead Silence + Contradiction + Unpredictable Hold → Close-up Flash Strike + Dropped-Camera Aftermath).

## 2. Hard Performance & Visual Guardrails (Verified 120 FPS Target)
1. **Stack:** TypeScript (`strict: true`), Vite, Three.js. Zero new runtime dependencies without user approval.
2. **True Low-Res PS1/VHS Pipeline (`src/render/vhsPass.ts`):**
   - Render 3D `RenderPass` into a true low-res `NearestFilter` `WebGLRenderTarget` (`216p` / `288p` / `360p` selectable in Pre-Game Settings).
   - **Chroma Cap (No 7-Color Rainbow Poles!):** Keep `uChroma <= 0.0025` max (`0.00055` default in `'subtle'` mode).
   - **No Giant Transparent Flat Planes:** NEVER use huge 1×1 transparent `PlaneGeometry` sheets over fields (`addWaterSheen` / vertical `mistPlanes` caused ugly glowing blue bands).
3. **Geometry & Light Budgets:**
   - Total rendered scene triangles **< 80k tris**; draw calls **< 180**.
   - **NEVER** preload Poly Haven models > 20k tris (no 1.6M-tri `island_tree_01`, no 200k-tri pole kits). Keep `public/assets/models/manifest.json` strictly lightweight (< 3 MB total).
   - Use **Dynamic Light Pooling (max 4 physical `PointLight`s)** + 1 `SpotLight` (flashlight) + 1 `PointLight` (phone spill) + 1 `DirectionalLight` (lightning flash).
   - Zero per-frame `new THREE.Vector3()` allocations in `animate()` / `update()`.
   - Keep `renderer.info.autoReset = false` with manual `renderer.info.reset()` at frame start so `#fps-monitor` displays accurate 3D draw calls & triangles.
4. **Collider Integrity Rule:**
   - Every fence, wall, gate, bridge rail, and house exterior MUST register matching `BoxCollider`s in the exact same helper that builds the visual mesh — **never leave walkable gaps through fences!**
   - True House MUST have a walkable porch + opening door + warm interior room so the player physically steps inside to win.
5. **Custom Asset Drop-Zone (`public/assets/custom/`):**
   - Preserve `manifest.json` and `npm run sync-custom` auto-override hooks for user-provided `.glb`, `.png`, `.mp3/.wav`, and `.mp4`.

## 3. Verification Requirement
Before marking ANY task or phase done:
1. `npm run typecheck` and `npm run build` must exit `0`.
2. Playtest live in browser: `0` console/WebGL/404 errors, visual check of new features, and verify `#fps-monitor` stays within budget.
3. Update `ROADMAP/README.md` phase status cleanly.
