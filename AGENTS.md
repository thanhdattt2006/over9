---
description: Mandatory core architecture rules, Southern Vietnamese creative invariants, Human-POV horror guidelines, performance budgets, deploy conventions, and anti-hallucination guardrails for HƠN CHÍN GIỜ.
---

# HƠN CHÍN GIỜ — Project Rules (ALWAYS-ON CONTRACT)

> **MANDATORY FIRST STEP FOR EVERY NEW SESSION:**
> Before planning or editing ANY file, read `HANDOFF.md`, `ROADMAP/README.md`, and `ROADMAP/SESSION_RULES.md`, plus the active `ROADMAP/PHASE_XX_*.md` file.

---

## 1. Locked Creative Identity (DO NOT DRIFT!)

- **Title:** **HƠN CHÍN GIỜ** (single line on Title Screen; renamed from *QUÁ CHÍN GIỜ* in v7).
- **Setting:** Rural **Southern Vietnam (Miền Nam / Miền Tây)** starting at `21:07`. An 18-year-old leaves *Quán Cà Phê Võng Út Tư* and walks **720 meters** home across 7 distinct biomes: Opening Café → Open Rice Paddies → Dense Coconut Grove → 36m *Cầu Kênh 4* → 16-Tomb Mekong Cemetery & *Miễu Ông Tà* → Banana Grove → *Tạp Hóa Cô Ba* & 6-House Hamlet.
- **Open Mekong Darkness:** **NEVER** build brick corridor walls along both sides of the rice paddies. Open flooded paddies/wetland darkness on both sides is a core pillar.
- **Pure Human First-Person POV (NO Found-Footage / Camera Gimmicks!):**
  - **NEVER** show `REC ●` on screen.
  - **NEVER** end fatal captures with TV static snow or a "dropped camcorder" shot. Every fatal capture uses bespoke **Human-POV physical captures** (`beat4_pov_capture` + `uSubmergeTint` underwater plunge / backward fall / sideways drag / `uEyelidBlackout`).
  - **Auto Fullscreen** on clicking Start (safely guarded for browsers without Fullscreen API).
- **Minimalist Diegetic UX (Show, Don't Tell):**
  - **1 Unified Zalo · Ngoại chat (`[TAB]`):** Real *Ngoại* ALWAYS writes **100% unaccented Vietnamese** (authentic rural grandmother texting) with subtle hidden clues (*"Ngoại đã thu hồi một tin nhắn"*, *"Đang soạn tin..."* on 0 bars, *thằng Út xóm trên*). Fake ghost lures use **full Vietnamese diacritics** and/or impossible timestamps (`21:64`).
  - **NO `4G` on individual Zalo bubbles or toasts:** Show **timestamp ONLY** on messages (`4G` / `✕ Không có dịch vụ` belongs EXCLUSIVELY on the top phone status bar).
  - **Terminology:** Always write **`đèn điện thoại`** — **NEVER** write `"đèn pin"` anywhere in UI or endings.
  - **Live Battery (`25% → 0%`):** Synced across `main.ts`, `phoneHUD.ts`, and 3D `phoneRig.ts` (never hardcode `'24%'`!). Color thresholds: `> 20%` neutral, `<= 20%` **yellow** (`.bat-warn`), `<= 5%` **red** (`.bat-crit`), `0%` **automatically turns off phone light** and blocks `F`/`TAB` until restart.
  - **NEVER** re-introduce arcade health bars (`DƯƠNG KHÍ 🔥🔥🔥`) or babysitting key-prompt subtitles. Communicate Yang Flame loss diegetically (`uChill`, heartbeat, escalating heavy breathing, trembling 3D hand, subtle light flicker).
- **Streetlamp Ghost Cycle (v8 Rule):**
  - Normal rural streetlamps shine **steady warm amber** from afar.
  - Haunted poles (`#1 -102`, `#2 -168`, `#5 -398`, `#7 -586`) stay **steady warm amber** until the player approaches within **`< 10.5m`**, then trigger a **`2.65s` 4-flash ghost scare burst** (`triggerLampGhostBurst` + `playLampGhostScare`) that is **purely psychological (ZERO Yang Flame deduction, ZERO death!)**, after which the ghost vanishes and the lamp **restores cleanly to steady warm amber**.
- **Stealth Delayed Jumpscares (5 Bespoke Ghosts, 7 Endings):**
  - **NEVER** telegraph an upcoming jumpscare with a glowing red phone, red clock, or early movement lock during False Relief!
  - Every fatal mistake (including `6.0s` continuous pitch darkness outside lit streetlamps/Café/True House/Chó Tru → `KẾT CỤC 7/7 — MA DẮT ĐƯỜNG`) routes through `DelayedJumpscareDirector` with bespoke Human-POV capture.
- **Dialogue & Folklore Accuracy:**
  - Keep authentic Southern Vietnamese phrasing (*"Con ơi... cho chú hỏi đường..."*, *"Ngoại"*, *"bàn thiên"*, *"mâm cúng"*, *"Ma Da"*, *"Ma Bụi Chuối"*, *"Ma Giấu"*, *"Chó Tru"*, *"Ma Dắt Đường"*).
  - Display clock ticks smoothly at **5x speed (`5 in-game seconds = 1 real second`)** from `21:07:00` via `formatHorrorClock()`; *Ma Giấu* interference ONLY triggers on cemetery shortcut trap or `> 38s` idle and lasts max `15s` (never freezes permanently at `21:09`).

---

## 2. Hard Performance, Visual & Build Guardrails (120 FPS Target)

1. **Stack:** TypeScript (`strict: true`, `noUnusedLocals`, `noUnusedParameters`), Vite 6, Three.js (`^0.172.0`). Zero new runtime dependencies without user approval.
2. **True Low-Res PS1 Renderer (`src/render/vhsPass.ts`):**
   - Render 3D scene into a true low-res `NearestFilter` `WebGLRenderTarget` (`216p` / `288p` / `360p` selectable in Settings).
   - **Chroma Cap:** Keep `uChroma <= 0.0025` max (`0.00055` default in `'subtle'` mode) — zero 7-color rainbow poles.
   - **No Giant Transparent Flat Planes:** NEVER recreate `addWaterSheen` or vertical `mistPlanes` over fields (causes bright blue bands).
   - **Night Sky Dome (`src/render/skyDome.ts`):** 1 draw call drifting storm-cloud shader; moon starts veiled behind clouds (`uCloudCover = 0.84`) and parts organically after crossing *Cầu Kênh 4* (`z < -252`).
3. **Geometry & Light Budgets:**
   - Total rendered scene triangles **< 80k tris**; draw calls **< 180**; CPU frame `< 8ms`.
   - **NEVER** preload Poly Haven models > 20k tris. Keep `public/assets/models/manifest.json` strictly lightweight.
   - Use **Dynamic Light Pooling (max 4 physical `PointLight`s)** + 1 `SpotLight` (phone torch) + 1 `PointLight` (phone spill) + 1 `DirectionalLight` (heat lightning).
   - Zero per-frame `new THREE.Vector3()` allocations inside `animate()` / `update()`.
   - Keep `renderer.info.autoReset = false` with manual `renderer.info.reset()` at frame start so `#fps-monitor` stays accurate.
4. **Collider & Prop Clearance Integrity:**
   - Every fence, wall, gate, bridge rail, and house exterior MUST register matching `BoxCollider`s in the exact same helper that builds the visual mesh.
   - True House (`z = -674`) MUST remain walkable inside (porch + opening double doors + warm interior altar/living room).
   - Mount signs cleanly OUTSIDE roof eaves (`cafeSign`, `shopSign`) and use `createSignTexture` auto-fit (`512×256` / `640×160`) so zero posts, roofs, or borders ever clip text.
5. **GitHub Pages & Custom Domain Deploy Convention:**
   - Deployed at **`https://over9.tdat.dev/`** (repo: `https://github.com/thanhdattt2006/over9`) via `.github/workflows/deploy-pages.yml`.
   - **ALWAYS keep `base: './'` in `vite.config.ts`** (NEVER hardcode `base: '/over9/'`, which breaks the custom domain at root `/`) and keep `public/.nojekyll` + relative `./assets/...` URLs everywhere in `src/` and `manifest.json`.
   - Keep `manualChunks: { three: ['three'] }` in `vite.config.ts`.
6. **Custom Asset Drop-Zone (`public/assets/custom/`):**
   - Preserve `public/assets/custom/{models,images,audio,video}/.gitkeep`, `manifest.json`, and `npm run sync-custom`.

---

## 3. Workflow & Verification Requirement

- Use `/plan` (research → write plan → get explicit approval before editing code) for multi-file features or architectural changes.
- Before marking ANY task or phase done:
  1. `npm run typecheck` and `npm run build` must exit `0`.
  2. Live browser QA: `0` console/WebGL/GLSL/404 errors, visual screenshot verification, and `#fps-monitor` within budget (`< 80k tris`, `< 180 draw calls`, `115–120 FPS`).
  3. Update `ROADMAP/README.md` and `HANDOFF.md` with any coordinate, architecture, or phase status changes.
  4. **Mandatory Local Git Commit (Standard English):** After completing and verifying ANY task or feature, automatically create a clean local Git commit using concise, professional standard English (**Conventional Commits**: `feat:`, `fix:`, `refactor:`, `chore:`, `docs:`). Group unrelated docs/features into separate logical commits when practical. **NEVER** force-push or `git push` to remote unless explicitly requested by the user.
