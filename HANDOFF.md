# HƠN CHÍN GIỜ — Session Handoff & Current State Snapshot

> **Mục đích file này:** Cung cấp toàn bộ ngữ cảnh hiện tại, cấu trúc mã nguồn, tọa độ map, quy ước làm việc và các bước tiếp theo để **bất kỳ phiên chat mới nào** có thể tiếp quản ngay lập tức mà **không mất thông tin hay ảo giác**.
>
> **Cập nhật lần cuối:** 2026-12-28 (Hoàn tất gói **SEO, Open Graph (`public/og-cover.jpg` `1200×630`), Bộ Web Avatar / Favicon / PWA (`favicon.ico`, `favicon-32x32.png`, `apple-touch-icon.png`, `icon-192.png`, `icon-512.png`, `site.webmanifest`, `robots.txt`, `sitemap.xml`) và xác minh Google Search Console**; cùng với đợt **Ma Bụi Chuối 3D `ghost_banana.glb` + cảnh lao ra kéo đúng hướng `contextSide` + dọn 18 mục Dead Code & tối ưu Zero-GC**)

---

## 1. Thông Tin Dự Án & Deploy Hiện Tại

| Thuộc tính | Giá trị thực tế |
|---|---|
| **Tên game** | **HƠN CHÍN GIỜ** *(Past Nine O'Clock)* |
| **Thể loại / Phong cách** | First-person psychological horror, **Retro PS1**, **Human First-Person POV** (không phải camera `REC ●`), bối cảnh quê **Miền Nam / Miền Tây** sau `21:07` |
| **Thư mục local** | `C:\Users\Dave\Desktop\Aptech\my-project\qua9gio` |
| **GitHub Repo** | https://github.com/thanhdattt2006/over9 (nhánh `main`) |
| **Live Production URL** | **https://over9.tdat.dev/** (GitHub Pages qua `.github/workflows/deploy-pages.yml`) |
| **Stack** | Three.js `^0.172.0` · TypeScript `^5.7.3` (`strict`) · Vite `^6.1.0` · Native Web Audio API (HRTF + Convolver Reverb) |
| **Build & Hiệu năng đã kiểm chứng** | `npm run typecheck && npm run build` exit `0` (`index` ~`273 kB`, `three` ~`543 kB`), **`36–126 DRAW`**, **`51.6k–72.4k tris`** (`< 80k` toàn map, `93–120 FPS` trên các cảnh nhân vật mới), **`0` console/WebGL/404 errors** |
| **Trạng thái Git gần nhất** | `cbb22e8` → `01b299d` (3 nhân vật 3D UV ảnh thật) → `767279b` (jumpscare depth/Non La/cổng Nhà Thật/Miền Tây) → `9d9a48c` (Ma Bụi Chuối 3D `ghost_banana.glb`, dọn dead code & Zero-GC) → gói SEO, Open Graph, Favicon/Avatar & Google Search Console verification (đã push `origin/main`). |

---

## 2. Bản Đồ 720m & Bảng Tọa Độ `z` Chính Xác (`src/world/southernWorld.ts`)

Người chơi xuất phát ở `(x = 0, y = 1.65, z = +3.0)` và đi theo hướng **`-Z`** đến **`z = -696`**:

| Chặng | Tọa độ `z` | Nội dung & Cơ chế đã hoàn thiện |
|---|---|---|
| **0. Quán Cà Phê Võng Út Tư** | `+26 .. 0` | Khu an toàn mở đầu (tự do xoay 360°, tắt luật Rule 1 khi `z > -12`), có nhắc của Ngoại nếu đi ngược (`z > +6.1`). Quán ở bên phải `(5.8, 0, 14.0)` với bàn ghế nhựa/gỗ CC0, TV CRT, bảng hiệu nhô ngoài mép mái, bóng đèn dây treo. Đối diện có nhà phía sau (`-7.6, 18.0`), đã dời cây dừa tránh mái. |
| **1. Đồng Lúa Mở & Mâm Cúng** | `0 .. -115` | Biển bảng `ẤP 3 — XÃ TÂN PHÚ` (`-12`), tiếng dép đuổi sau lưng (`-38`), **Mâm Cúng** (`x=0.65, z=-54`), Chòi Canh Lúa (`x=8.4, z=-72`), Chùm chìa khóa bẫy 3D `0.025` không tờ tiền dưới đất (`x=-0.9, z=-84`, `[E] Lượm chùm chìa khóa`), **Đèn đường #1** (`-102`, có ma hù tâm lý `< 10.5m`). |
| **2. Bãi Dừa Rậm** | `-115 .. -212` | Cây dừa 3D 12 tàu lá + buồng 7 trái (`3 InstancedMesh`, xen kẽ dừa cao `8.2–9.6m` & *dừa xiêm lùn* `5.5–6.6m`), **2 bẫy dừa rơi bất ngờ** (`-148`, `-186`) dụ quay đầu, **Đèn đường #2** (`-168`, có ma hù tâm lý). |
| **3. Cầu Kênh 4 (40m)** | `-212 .. -252` | Cầu ván gỗ tách rạch ròi 4 vị trí bẫy (không trùng Z) + 20 cụm lục bình 3D `InstancedMesh`: **(A) 2 hố ván mục** (`-219.5..-221.7` phải, `-235.0..-237.2` trái) đạp vào (mọi tốc độ) khóa chân tại chỗ → cúi nhìn hố bị kéo ngay, không nhìn `2.0s` kéo luôn; **(B) 2 chỗ lan can gãy** (`-226.5..-231.5` trái, `-242.0..-247.0` phải) quay mặt ra sông nhìn `2.0s` → Ma Da ngoi hù `0.55s` kéo ngay; **(C) Lan can nguyên** quay mặt ra sông nhìn `1.6s` trừ 1 Dương khí, nếu `Dương khí = 1` → POV **kéo gãy cả lan can gỗ** rơi xuống kênh ngay. Cuối cầu (`-257`) gặp **Ông Chú Nón Lá** (`BowIdle` cúi giấu mặt): bấm `[E]` trả lời dù còn `3/3` Dương khí → ngẩng mặt vô diện không mắt không mũi cười creepy (`LookUpGrin`) → jumpscare ngay (`jumpscare_nonla_faceless.jpg`). |
| **4. Bãi Mộ Miền Tây & Miễu Ông Tà** | `-252 .. -360` | **Trăng chỉ bắt đầu hé xuyên mây sau `z < -252`** (`skyDome.ts`). 16 ngôi mộ vôi mái vòm + bia + bát nhang (`4 InstancedMesh`), **Ma Trơi** xanh lơ lửng, lối tắt ảo giác kích **Ma Giấu** (`max 15s`), **Miễu Ông Tà** (`-342`), tin nhắn Zalo giả đầu tiên (`-258`, giờ `21:64`), đèn domino #3 (`-268`) & #4 (`-334`). |
| **5. Đoạn Bụi Chuối Hột** | `-360 .. -474` | Bụi chuối ảnh thực (`banana_clump.jpg`), **2 điểm Ma Bụi Chuối 3D (`ghost_banana.glb`)** (`-386` trái, `-414` phải — nhìn thẳng `< 6.5m` đủ `1.35s` → biến hình `LungeGrab` lao vọt ra khỏi tán chuối vươn 2 tay chộp mặt `0.78s` → Beat 4A giật đúng hướng `contextSide` → Beat 4B kéo lê thẳng vào đúng bụi chuối có con ma!), **Đèn đường #5** (`-398`, dùng `ghost_banana.glb` + audio CC0 thật), đoàn **Chó Tru** (`-442`, nghe chó tru xa từ `-404` → rõ dần `-420` → áp sát `-430`; đi chậm/đứng yên + tắt đèn điện thoại + **chỉ xài hột quẹt `[G]`** + cúi góc nhìn thấp `<= -0.35`, vi phạm tụt thẳng `Dương khí = 1`). |
| **6. Tiệm Tạp Hóa Cô Ba & Cuộc Gọi Giả** | `-474 .. -565` | Đèn domino #6 (`-486`), **Tiệm Tạp Hóa Cô Ba** bên trái (`-510`, mái & bảng hiệu đã chỉnh sạch + cột chống), **Cuộc gọi Zalo giả từ "Ngoại"** (`-524`). |
| **7. Xóm 6 Căn Nhà** | `-565 .. -685` | 3 nhà hàng xóm (có nhà ánh TV xanh), **Đèn đường #7** (`-586`, có ma hù tâm lý), **Nhà Giả #1 (`-600`) & Nhà Giả #2 (`-638`)** đồng bộ Ngoại Giả `ghost_grandma.glb`: bước vô sân (`x >= 3.95`) → cổng tự sập mạnh `"ĐÙNG!"` khóa lối thoát → quay ra cổng nghe `"Đi vô nhà thôi con..."` sau gáy (giữ khoảng cách an toàn `>= 1.50m`) → quay lại (hoặc hết `3s`) bị jumpscare ngay! **Nhà Ngoại Thật (`z = -674`)**: cổng đóng kín, đèn vàng ấm, **Bàn Thiên 3D** + chó làng, ngưỡng đóng cổng `x >= 4.2` (chống kẹt collider cổng sắt `2.6..3.3`), gõ cổng 3 nhịp (chỉ hiện `[E] Mở cổng ra coi` khi đã gõ `>= 1.1s` & quay mặt về phía cổng) → mở cửa đôi bước vô phòng khách (`[E] Đóng & gài then cửa`) → **Ending 1/7 (`VỀ TỚI NHÀ`)**. |

**Danh sách 12 cột đèn đường (`polePositionsZ`):**
`[-18, -62 (an toàn), -102★, -168★, -206 (an toàn), -268, -334, -398★, -486, -536 (an toàn), -586★, -654]`
- `★` = 4 cột có ma đứng dưới đèn (đánh dấu theo tọa độ `z`, không lệch index): sáng vàng đều từ xa → tới gần `< 10.5m` chớp 4 nhịp lộ ma (`2.65s`, **không trừ dương khí**) → ma biến mất & đèn sáng lại bình thường.
- Tầm chiếu đèn đường tăng `+15%` (`22m`), đèn điện thoại `+13%` (`43m`), bật lửa `+12%` (`9.4m`). Cổng Nhà Giả #1 (`-600`), Nhà Giả #2 (`-638`) và Nhà Ngoại Thật (`-674`) đều gắn bản lề `Group` chuẩn vào cột nam (`x = 2.9, z = houseZ + 2.25`).

---

## 3. Kho Tài Nguyên & Hệ Thống Đã Hoàn Thiện (v1–v8)

- **10 Model 3D PS1 Tự Dựng Trong Blender 5.3 (`public/assets/custom/models/`) & `AnimationMixer` (`SkeletonUtils.clone`):**
  - **POV & Jumpscare:** `smartphone_pov.glb` (580 tris, bỏ khối tay hộp), `mada_hands_pov.glb` (728 tris, hai bàn tay Ma Da có móng vuốt bám ống kính).
  - **Đạo cụ miền Tây:** `hammock_cafe.glb` (856 tris, 2 võng đung đưa từ móc cột ở Cà Phê Út Tư), `ban_thien_shrine.glb` (384 tris, Bàn Thiên mái cong + 3 nén nhang cháy đỏ), `bait_keys.glb` (480 tris, chùm 3 chìa khóa rơi ở `-84`, size `0.025`, không tờ tiền dưới đất), `water_hyacinth.glb` (196 tris, 20 cụm lục bình `InstancedMesh` 1 draw call trên Cầu Kênh 4).
  - **Nhân vật 3D có xương (`THREE.AnimationMixer`, Gouraud Smooth PS1 Shading + UV Texture ảnh thật đóng gói trong `.glb` + biến hình 2 Dạng `setHorrorForm`):**
    - `ghost_nonla.glb` (`BowIdle`/`LookUpGrin`/`Walk`/`Idle`): chiếu từ `apparition_nonla.jpg` → biến sang mặt vô diện chiếu từ `jumpscare_nonla_faceless.jpg` + kéo cao `+14%`.
    - `ghost_grandma.glb` (`Wave`/`Idle`/`HorrorLunge`): chiếu từ `apparition_baba.jpg` + mặt Ngoại hiền → biến sang mặt mắt đen cười ngoác từ `jumpscare_fake_grandma.jpg`, cổ ngoẹo & hai tay chộp tới.
    - `ghost_banana.glb` (`2,340 tris`, `WeepIdle`/`LungeGrab`): chiếu từ `apparition_banana.jpg` (khom vai khóc tóc ướt che mặt, áo bà ba trắng lấm bùn) → biến sang mặt mắt đỏ há miệng hét chiếu từ `jumpscare_banana_ghost.jpg` lao vọt ra vươn 10 ngón tay gầy chộp mặt!
    - `stray_dog.glb` (`Idle`): *chó cỏ* vàng đeo vòng cổ đỏ ở sân Nhà Ngoại (`-676.6`), và biến thể phủ bùn tối + mắt phát sáng mờ ven bụi chuối Chó Tru (`-434`).
- **6 Ảnh Jumpscare Độc Bản (`public/assets/generated/`) + Cảnh Bắt POV Mắt Người (`jumpscareDirector.ts`):**
  1. `jumpscare_mada.jpg` + `mada_hands_pov.glb` → Kéo tụt xuống nước (`uSubmergeTint`).
  2. `jumpscare_fake_grandma.jpg` → Ngã ngửa ra sân tối sầm.
  3. `jumpscare_banana_ghost.jpg` → Kéo nghiêng lôi vào bụi chuối.
  4. `jumpscare_nonla.jpg` → Đè sấp dưới bóng nón lá cao lêu nghêu.
  5. `jumpscare_face_vhs.jpg` → Choáng váng ngã giữa sương mù Ma Giấu.
  6. `jumpscare_darkness_lure.jpg` (`'darkness_lure'`) → Hù cận mặt ánh đèn vàng mờ cho **Kết cục `7/7 — MA DẮT ĐƯỜNG`** kèm âm thanh đánh riêng trong `audioEngine.ts`.
- **7 Kết Cục (`src/game/types.ts`):** `true_home` (1/7), `fake_home` (2/7), `lost_loop` (3/7), `answered_call` (4/7), `ma_da_canal` (5/7), `banana_grove` (6/7), `darkness_lost` (7/7 — **MA DẮT ĐƯỜNG** khi ở tối thui `>= 6.0s` ngoài vùng đèn đường/Quán/Chó Tru/sân Nhà Ngoại).
- **Đồng hồ tốc độ `5x` (`CLOCK_TIME_SCALE = 5`):** `5 giây` trong game = `1 giây` thực (trôi mượt `+1s` mỗi `0.2s` thực), đồng bộ HUD, điện thoại 3D, `doom_sequence` và epilogue Ending `1/7`.
- **41 File Audio CC0 Thật (`public/assets/audio/cc0/manifest.json`):** Dế/ếch đêm, bước chân 4 bề mặt (`dirt`, `mud`, `wood`, `tile`), khóc/rên/cười ma, nước bắn/sặc nước Ma Da, chó sủa/sói tru, sấm xa, thở giật mình (`triggerPlayerStartle`) & thở dốc cận ma (`updateUncleanProximity`), bật nắp/đánh đá/bùng lửa/cháy êm bật lửa (`lighter_flick`, `lighter_ignite`, `lighter_burn`), cộng hưởng `ConvolverNode` reverb đêm.
- **11 Model 3D CC0 Poly Haven (`public/assets/models/manifest.json`):** `vintage_oil_lamp`, `plastic_monobloc_chair_01`, `wooden_bowl_01`, `pot_enamel_01`, `fern_02`, `WoodenTable_01`, `Television_01`, `chinese_tea_table`, `chinese_console_table`, `brass_vase_03`, `vintage_lighter` (3.4k tris, 4 node cơ khí tách rời: nắp bản lề + bánh xe đá lửa).
- **7 Texture Bề Mặt CC0 (`public/assets/cc0/`):** bê tông đường, bùn đất, vỏ cây, tôn sóng, tường vữa cũ, ngói đất nung, ván gỗ mục.
- **Zalo, Pin Điện Thoại (v8) & Bật Lửa Dự Phòng (v9 P0.1):**
  - 1 khung chat `Zalo · Ngoại` duy nhất, Ngoại thật nhắn không dấu, bỏ `4G` trên từng tin nhắn (chỉ giữ giờ; `4G` / `✕ Không có dịch vụ` chỉ nằm ở thanh trạng thái trên cùng).
  - Pin khởi điểm `25%` (`0.095%/s` khi bật đèn điện thoại ~`4p23s`, `0.008%/s` khi tắt) → `<= 20%` vàng, `<= 5%` đỏ, `0%` tự tắt đèn & chặn `F`/`TAB`, nhắc bấm `[G]` bật bật lửa dự phòng.
  - **Bật lửa dự phòng (`[G]`, `src/render/lighterRig.ts`):** Model 3D thật `vintage_lighter` (có slot override `custom/models/gas_lighter.glb`), **gas khởi điểm `66%`** (`0.55%/s` ~`2p00s` đốt, `0.4%`/lần đánh), chớp tắt yếu dần dưới `18%` / dồn dập dưới `7%` → tắt hẳn ở `0%` (bấm `[G]` chỉ xẹt tia lửa & nhắc dùng `[F]`). **Luật Dương Khí:** `= 2` → 50% đánh xịt + chỉ cháy ngắn `3.5–4.5s` rồi phụt tắt; `= 1` → tắt hẳn không bật lại được nữa. Tái sử dụng `phoneSpillLight` (`0` thêm `PointLight`), luân phiên `[F]`/`[G]` + tắt đèn dưới 12 cột đèn đường để về nhà an toàn; ngọn lửa nghiêng hướng ma & đổi xanh lạnh gần Nhà Giả / Ma Da / Ma Bụi Chuối.
  - **Thể lực chạy ẩn (`src/game/stamina.ts`, v9 P0.2):** Chạy nước rút tối đa ~`8.0s` (`12.5/s`), trễ hồi `0.95s`, đứng nghỉ hồi `22/s` / đi bộ hồi `13.5/s` / lội bùn hồi `10/s`, khóa chống spam `Shift` đến khi hồi `>= 28%`; truyền đạt 100% phi giao diện (0 thanh HUD) qua thở mệt CC0 `breathing_tired.wav`, FOV giãn `72° → 75.5°`, nhấp nhô lồng ngực & viền mắt mỏi nhẹ.
  - Hỗ trợ URL query test nhanh khi QA: `?bat=`, `?gas=`, `?flames=`, `?lighter=1`, `?stamina=`, `?z=` (mặc định: `z=3.0, bat=25, gas=66, flames=3, stamina=100`).

---

## 4. Quy Ước Làm Việc Với Người Dùng & Kế Hoạch Tiếp Theo

### Phong cách làm việc đã thống nhất
- **Ngôn ngữ giao tiếp:** Tiếng Việt tự nhiên, ngắn gọn, thẳng thắn, trung thực (nói rõ hạn chế thay vì chém gió).
- **Quy trình `/plan`:** Với mọi thay đổi lớn/nhiều file, nghiên cứu kỹ codebase rồi lập `implementation_plan.md` chi tiết cho người dùng duyệt trước khi sửa code.
- **Commit Git:** Dùng tiếng Anh chuyên nghiệp (Conventional Commits: `feat:`, `fix:`, `chore:`, `docs:`). Chỉ `git push` khi người dùng yêu cầu.
- **Lồng tiếng Miền Nam (đã thống nhất):** Người dùng có thể cung cấp file giọng nữ miền Nam/miền Tây bình thường (và tùy chọn giọng nam miền Nam cho ông chú nón lá) — AI sẽ viết pipeline DSP (`ffmpeg`/Web Audio: làm chậm `0.82–0.88x`, hạ pitch `-2..-3.5` bán cung, chỉnh formant già/khàn, tremolo run giọng, lọc băng tần loa điện thoại `350Hz–2.8kHz` + rớt sóng, vang sương đêm) để biến đổi thành giọng bà Ngoại giả / thì thầm / cuộc gọi Zalo rùng rợn.

### Hàng Đợi Phát Triển (Ưu Tiên Tiếp Theo)
1. **Commit các file tài liệu/handoff mới cập nhật** (`AGENTS.md`, `HANDOFF.md`, `ROADMAP/*`) khi người dùng muốn đồng bộ lên GitHub.
2. **[PHASE_05_FEATURE_GAPS_AND_V9_BACKLOG.md](./ROADMAP/PHASE_05_FEATURE_GAPS_AND_V9_BACKLOG.md) — Đề xuất v9 (Nhóm P0 tiếp theo):**
   - ~~**P0.1:** Bật lửa gas cũ dự phòng khi điện thoại cạn `0%` pin~~ → **DONE** (`lighterRig.ts` + `vintage_lighter` CC0 + 3 audio CC0 + cảm biến hướng ma & lửa xanh lạnh).
   - ~~**P0.2:** Thể lực chạy (`Stamina`) ẩn không cần HUD~~ → **DONE** (`stamina.ts` + thở mệt CC0 `breathing_tired.wav` + FOV kick + viền mắt mỏi + hysteresis `>= 28%`).
   - **P0.3:** Bộ sưu tập Kết cục (`Đã mở X/6 Kết cục`) lưu `localStorage` ngay Menu.
   - **P1:** Giọng nói miền Nam xử lý DSP, Random vị trí Nhà Thật/Giả & dị tượng P.T., Cúi thấp (`Ctrl`/`C`) + auto-pause/mute khi Alt-Tab + Brightness Calibration, Thắp nhang Miễu Ông Tà & chế độ `CANH BA`.
3. **[PHASE_06_MOBILE_TOUCH_AND_RESPONSIVE.md](./ROADMAP/PHASE_06_MOBILE_TOUCH_AND_RESPONSIVE.md) — Làm sau khi Desktop hoàn thiện:**
   - Bộ điều khiển cảm ứng đa chạm (`src/ui/touchControls.ts` chỉ hiện trên thiết bị cảm ứng) + Responsive CSS (`100dvh`, `safe-area`, Portrait/Landscape) + mặc định `216p` cho mobile.

---

## 5. Prompt Mẫu Để Mở Phiên Chat Mới (Copy-Paste Nhanh)

```text
Đọc HANDOFF.md, AGENTS.md, ROADMAP/SESSION_RULES.md và ROADMAP/README.md trong C:\Users\Dave\Desktop\Aptech\my-project\qua9gio trước khi làm việc. Tuân thủ đúng toàn bộ quy ước dự án. Hôm nay mình sẽ làm tiếp: [ghi hạng mục muốn làm, ví dụ: /plan triển khai nhóm P0 trong PHASE_05...]
```
