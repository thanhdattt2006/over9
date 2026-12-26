---
name: vn-rural-assets
description: >-
  Use this skill when building Southern Vietnamese (Miền Nam / Miền Tây) PS1
  rural environments, lightweight CC0 Poly Haven props (<15k tris), procedural
  cultural textures, murky horror canal water, multi-biome wetlands (rice paddies,
  coconut groves, whitewashed Mekong tombs, banana groves, roadside café), and
  custom user asset overrides.
---

# Southern Vietnamese Rural Asset Pipeline Skill (v5)

## Locked Creative Identity & Hard Budgets
- **Region:** Rural **Southern Vietnam (Miền Nam / Miền Tây)** at night (`21:07`). Open embankment road cutting through flooded wetlands — **NEVER** enclose rice paddies with brick corridor walls!
- **Performance Caps (120 FPS Target):** Total rendered scene **< 80k tris** and **< 180 draw calls**. Never load Poly Haven models > 20k tris. Use `InstancedMesh` for repeated foliage (rice stalks, banana groves) and 4-light dynamic pooling (`LightPool`).

## 3-Tier Asset Architecture
1. **Lightweight CC0 3D Models (`public/assets/models/manifest.json`, < 15k tris each):**
   - `vintage_oil_lamp` (7.2k), `plastic_monobloc_chair_01` (3.3k), `wooden_bowl_01` (14.1k), `pot_enamel_01` (11.4k), `fern_02` (6.2k).
   - CC0 textures in `public/assets/cc0/`: `concrete_floor_02`, `brown_mud_02`, `bark_brown_02`, `weathered_brown_planks`, `corrugated_iron_02`, `damaged_plaster`, `clay_roof_tiles`. Downscale to `128–160px` with `NearestFilter`.
2. **Generated Horror & Wetland Cutouts (`public/assets/generated/`):**
   - `apparition_baba.jpg`, `apparition_nonla.jpg`, `canal_drowned_face.jpg`, `jumpscare_face_vhs.jpg`, `rice_stalks.jpg`, `nipa_palm.jpg` (flood-fill black keying for characters; luma keying for foliage).
3. **Custom User Drop-Zone (`public/assets/custom/`):**
   - Drop-in `.glb`, `.png`, `.mp3/.wav`, `.mp4` overrides auto-indexed by `npm run sync-custom`.

## 7 Southern Biomes & Visual Invariants (`src/world/southernWorld.ts`)
- **Quán Cà Phê Võng Đầu Xóm:** Warm lit roadside café behind spawn (`z = +7..+21`) with corrugated tin roof, plastic tables/chairs, coffee cups, hammock, parked motorbike silhouette, and warm string bulbs so turning 360° at spawn shows rich scenery (never a black void!).
- **Đồng Lúa Mở:** Unified profiled embankment mesh (zero gaps, zero giant flat water-sheen/mist planes) + wind-swaying `InstancedMesh` rice stalks + stilt watch hut + *mâm cúng cô hồn*.
- **Bãi Dừa Rậm:** Dense low-poly curved coconut palms (~160 tris each) forming an oppressive canopy + falling 3D coconuts.
- **Kênh Rạch & Cầu Ván Mục (36m):** **Murky near-black olive-silt water shader** (`src/render/waterMaterial.ts` — never bright cyan!) with subtle flashlight ripple glints, dark drifting *lục bình*, 2 broken missing railing gaps, and 2 snapped plank cracks.
- **Bãi Mộ Miền Tây (*Mộ Vôi*):** 14–16 low-poly whitewashed Mekong tombs + cyan *Ma Trơi* wisps + **Delayed Moonrise** (`moonSoft` hidden at spawn, slowly emerging ONLY after crossing the canal!).
- **Đoạn Bụi Chuối Hột:** Procedural torn banana-leaf PS1 texture (`bananaLeaf`) + instanced dense banana clumps with localized ghostly leaf-rustle shader.
- **Tiệm Tạp Hóa & Xóm 6 Nhà:** Closed metal-shutter grocery + 3 neighbor houses + 2 Fake Houses + 1 walkable Cozy True Grandma House (solid B40 fence colliders, *Bàn Thiên*, opening double wooden doors, warm ancestral altar living room).
