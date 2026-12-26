---
name: ps1-vhs-renderer
description: >-
  Use this skill when building or tuning the Three.js PS1/VHS rendering pipeline,
  vertex snapping materials, low-resolution dithered post-processing, lighting,
  fog, or VHS corruption effects tied to horror tension and hallucinations.
---

# PS1 / VHS Rendering Pipeline Skill

## Core Setup
1. **Renderer Configuration:**
   - Create `new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' })`.
   - Set `renderer.setPixelRatio(1)`.
   - Apply CSS `image-rendering: pixelated` on the canvas element.
   - Render the 3D scene either to a low-res `WebGLRenderTarget` (e.g., `426x240` or `480x270` with `NearestFilter`) or quantize UVs cleanly in the post-processing pass.
2. **PS1 Material Factory (`src/render/ps1Material.ts`):**
   - Prefer `MeshLambertMaterial` or `MeshBasicMaterial` with `flatShading: true`.
   - Inject vertex snapping via `onBeforeCompile` (snap `gl_Position.xy / gl_Position.w` to grid `uSnapRes`, default `vec2(240.0, 180.0)` — subtle enough to read village signs while keeping classic PS1 wobble).
   - Set every texture's `minFilter = THREE.NearestFilter`, `magFilter = THREE.NearestFilter`, `generateMipmaps = false`.
3. **VHS & Dithering Post-Process (`src/render/vhsPass.ts`):**
   - Single combined `ShaderPass` (avoid chaining 4+ heavy passes) performing:
     1. 15-bit color quantization (24–32 levels per channel) + 4x4 Bayer ordered dithering.
     2. Subtle chromatic aberration (`uChromaOffset`) that increases when `yangFlames` drops or an entity approaches.
     3. Horizontal VHS tracking tear (`uTrackingTear`) triggered briefly during hallucinations, fake messages, or Ma Giấu segment swaps.
     4. Soft scanlines, luminance grain, and heavy radial vignette to focus the player's tunnel vision on the phone flashlight cone.
4. **Darkness & Readability Balance (Crucial):**
   - Night must feel oppressive, **never pitch-black unreadable**:
     - Fog: `THREE.FogExp2(0x06080b, 0.11)` (dynamically thickened to `0.17` during Ma Giấu / dog howling events).
     - Base ambient: cold moonlit slate-blue (`0x182030`, intensity `0.35–0.50`) so silhouettes of bamboo and roof eaves remain barely discernible outside the flashlight.
     - Phone Flashlight: `THREE.SpotLight` attached to camera with slight lag/sway (inertia), warm-white tint (`0xfff2dc`), narrow cone (`angle ~ 0.42`, `penumbra ~ 0.55`, `distance ~ 22`), flickers subtly when battery is low or an entity breaches proximity.
     - Village Streetlamps: sparse warm sodium/incandescent `PointLight`s (`0xffa642`, small radius `11–14`) with realistic electrical buzz/flicker.
5. **Shadow Trick for Folklore Authenticity:**
   - Do **not** cast expensive dynamic shadows on every prop.
   - Attach simple dark radial-gradient **blob shadow planes** beneath *real* props and *real* NPCs/dogs.
   - **Ghosts and hallucinations intentionally OMIT the blob shadow plane** (or invert/freeze its direction), making the folklore rule *"kẻ giả dạng không có bóng"* both 60 FPS and visually unmistakable when inspected with the flashlight!

## Verification Checklist
- Confirm `npm run build` succeeds with zero GLSL compilation errors in browser console.
- Confirm village lane signs, mâm cúng obstacles, and ground shadows are readable under the phone flashlight at 426x240–480x270.
- Confirm frame time stays under 16.6 ms (`>= 60 FPS`) with 3 road segments active.
