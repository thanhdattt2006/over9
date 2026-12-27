# HƠN CHÍN GIỜ — Session Handoff & Current State Snapshot

> **Mục đích file này:** Cung cấp toàn bộ ngữ cảnh hiện tại, cấu trúc mã nguồn, tọa độ map, quy ước làm việc và các bước tiếp theo để **bất kỳ phiên chat mới nào** có thể tiếp quản ngay lập tức mà **không mất thông tin hay ảo giác**.
>
> **Cập nhật lần cuối:** 2026-12-27 (Hoàn tất **P0.1 Bật lửa 3D CC0 `[G]`** + **P0.2 Stamina ẩn không HUD**, chuẩn bị P0.3 Bộ sưu tập Kết cục)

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
| **Build & Hiệu năng đã kiểm chứng** | `npm run typecheck && npm run build` exit `0` (`index` ~`249 kB`, `three` ~`529 kB`), **`cpu 1.7–3.7ms`**, **`41–71 DRAW`**, **`52.6k–75.1k tris`** (`< 80k` budget), **`0` console/WebGL/404 errors** |
| **Trạng thái Git gần nhất** | `4229a2e` → `c269ce9` (GH Pages) → `149e613` (handoff/mobile docs + auto-commit rule) → `928cd5e` (P0.1 backup lighter) → commit P0.2 hidden stamina trên nhánh `main` (chưa push). |

---

## 2. Bản Đồ 720m & Bảng Tọa Độ `z` Chính Xác (`src/world/southernWorld.ts`)

Người chơi xuất phát ở `(x = 0, y = 1.65, z = +3.0)` và đi theo hướng **`-Z`** đến **`z = -696`**:

| Chặng | Tọa độ `z` | Nội dung & Cơ chế đã hoàn thiện |
|---|---|---|
| **0. Quán Cà Phê Võng Út Tư** | `+26 .. 0` | Khu an toàn mở đầu (tự do xoay 360°, tắt luật Rule 1 khi `z > -12`), có nhắc của Ngoại nếu đi ngược (`z > +6.1`). Quán ở bên phải `(5.8, 0, 14.0)` với bàn ghế nhựa/gỗ CC0, TV CRT, bảng hiệu nhô ngoài mép mái, bóng đèn dây treo. Đối diện có nhà phía sau (`-7.6, 18.0`), đã dời cây dừa tránh mái. |
| **1. Đồng Lúa Mở & Mâm Cúng** | `0 .. -115` | Biển bảng `ẤP 3 — XÃ TÂN PHÚ` (`-12`), tiếng dép đuổi sau lưng (`-38`), **Mâm Cúng** (`x=0.65, z=-54`), Chòi Canh Lúa (`x=8.4, z=-72`), Chìa khóa bẫy (`x=-0.9, z=-84`), **Đèn đường #1** (`-102`, có ma hù tâm lý `< 10.5m`). |
| **2. Bãi Dừa Rậm** | `-115 .. -212` | Cây dừa 3D 12 tàu lá + buồng 7 trái (`3 InstancedMesh`, xen kẽ dừa cao `8.2–9.6m` & *dừa xiêm lùn* `5.5–6.6m`), **2 bẫy dừa rơi bất ngờ** (`-148`, `-186`) dụ quay đầu, **Đèn đường #2** (`-168`, có ma hù tâm lý). |
| **3. Cầu Kênh 4 (36m)** | `-212 .. -252` | Cầu ván gỗ bắc qua nước kênh phù sa đen kịt (`waterMaterial.ts`) + lục bình trôi. **2 bẫy Ma Da:** (A) Chạy nhanh `> 2.2 m/s` qua 2 đoạn ván mục bị túm chân; (B) Đứng sát 2 đoạn lan can gãy nhìn xuống nước `1.3s` Ma Da ngoi lên hù, nán thêm `2.0s` bị kéo chìm xuống đáy kênh. Cuối cầu (`-255`) gặp **Ông Chú Nón Lá** hỏi đường (`"Con ơi... cho chú hỏi đường ra lộ lớn..."`). |
| **4. Bãi Mộ Miền Tây & Miễu Ông Tà** | `-252 .. -360` | **Trăng chỉ bắt đầu hé xuyên mây sau `z < -252`** (`skyDome.ts`). 16 ngôi mộ vôi mái vòm + bia + bát nhang (`4 InstancedMesh`), **Ma Trơi** xanh lơ lửng, lối tắt ảo giác kích **Ma Giấu** (`max 15s`), **Miễu Ông Tà** (`-342`), tin nhắn Zalo giả đầu tiên (`-258`, giờ `21:64`), đèn domino #3 (`-268`) & #4 (`-334`). |
| **5. Đoạn Bụi Chuối Hột** | `-360 .. -474` | Bụi chuối ảnh thực (`banana_clump.jpg`), **2 điểm Ma Bụi Chuối** (`-386` trái, `-414` phải — khóc rồi cười lớn dần khi đi ngang không dùng `[E]`, đứng nhìn gần `>= 3s` bị bắt), **Đèn đường #5** (`-398`, có ma hù tâm lý), đoàn **Chó Tru** đi ngang đường (`-442`, tắt đèn + đứng yên/đi chậm). |
| **6. Tiệm Tạp Hóa Cô Ba & Cuộc Gọi Giả** | `-474 .. -565` | Đèn domino #6 (`-486`), **Tiệm Tạp Hóa Cô Ba** bên trái (`-510`, mái & bảng hiệu đã chỉnh sạch + cột chống), **Cuộc gọi Zalo giả từ "Ngoại"** (`-524`). |
| **7. Xóm 6 Căn Nhà** | `-565 .. -685` | 3 nhà hàng xóm (có nhà ánh TV xanh), **Đèn đường #7** (`-586`, có ma hù tâm lý), **Nhà Giả #1** (`-600`, đèn trắng mở cổng + Ngoại giả không bóng), **Nhà Giả #2** (`-638`), và **Nhà Ngoại Thật (`z = -674`)** bên phải: cổng sắt đóng kín, đèn vàng ấm, **Bàn Thiên** trước sân, bước qua cổng → gõ cửa 3 nhịp chậm → mở cửa đôi bước vào phòng khách ấm cúng (bàn thờ CC0, bình đồng, bàn trà) → **Ending 1/6 (`VỀ TỚI NHÀ`)**. |

**Danh sách 9 cột đèn đường (`polePositionsZ`):**
`[-18 (#0), -102 (#1★), -168 (#2★), -268 (#3), -334 (#4), -398 (#5★), -486 (#6), -586 (#7★), -654 (#8)]`
- `★` = 4 cột có ma đứng dưới đèn: sáng vàng đều từ xa → tới gần `< 10.5m` chớp 4 nhịp lộ ma (`2.65s`, **không trừ dương khí**) → ma biến mất & đèn sáng lại bình thường.

---

## 3. Kho Tài Nguyên & Hệ Thống Đã Hoàn Thiện (v1–v8)

- **5 Sprite Ma Ngoài Map (`public/assets/generated/`):** `apparition_baba.jpg`, `apparition_nonla.jpg`, `apparition_banana.jpg`, `apparition_tall_shadow.jpg`, `apparition_mada_water.jpg`.
- **5 Ảnh Jumpscare + 5 Cảnh Bắt POV Mắt Người (`jumpscareDirector.ts`):**
  1. `jumpscare_mada.jpg` → Kéo tụt xuống nước (`uSubmergeTint` xanh đen bọt nước).
  2. `jumpscare_fake_grandma.jpg` → Ngã ngửa ra sân tối sầm.
  3. `jumpscare_banana_ghost.jpg` → Kéo nghiêng lôi vào bụi chuối.
  4. `jumpscare_nonla.jpg` → Đè sấp dưới bóng nón lá cao lêu nghêu.
  5. `jumpscare_face_vhs.jpg` → Choáng váng ngã giữa sương mù Ma Giấu.
- **6 Kết Cục (`src/game/types.ts`):** `true_home` (1/6), `fake_home` (2/6), `lost_loop` (3/6), `answered_call` (4/6), `ma_da_canal` (5/6), `banana_grove` (6/6).
- **41 File Audio CC0 Thật (`public/assets/audio/cc0/manifest.json`):** Dế/ếch đêm, bước chân 4 bề mặt (`dirt`, `mud`, `wood`, `tile`), khóc/rên/cười ma, nước bắn/sặc nước Ma Da, chó sủa/sói tru, sấm xa, thở giật mình (`triggerPlayerStartle`) & thở dốc cận ma (`updateUncleanProximity`), bật nắp/đánh đá/bùng lửa/cháy êm bật lửa (`lighter_flick`, `lighter_ignite`, `lighter_burn`), cộng hưởng `ConvolverNode` reverb đêm.
- **11 Model 3D CC0 Poly Haven (`public/assets/models/manifest.json`):** `vintage_oil_lamp`, `plastic_monobloc_chair_01`, `wooden_bowl_01`, `pot_enamel_01`, `fern_02`, `WoodenTable_01`, `Television_01`, `chinese_tea_table`, `chinese_console_table`, `brass_vase_03`, `vintage_lighter` (3.4k tris, 4 node cơ khí tách rời: nắp bản lề + bánh xe đá lửa).
- **7 Texture Bề Mặt CC0 (`public/assets/cc0/`):** bê tông đường, bùn đất, vỏ cây, tôn sóng, tường vữa cũ, ngói đất nung, ván gỗ mục.
- **Zalo, Pin Điện Thoại (v8) & Bật Lửa Dự Phòng (v9 P0.1):**
  - 1 khung chat `Zalo · Ngoại` duy nhất, Ngoại thật nhắn không dấu, bỏ `4G` trên từng tin nhắn (chỉ giữ giờ; `4G` / `✕ Không có dịch vụ` chỉ nằm ở thanh trạng thái trên cùng).
  - Pin khởi điểm `25%` (`0.068%/s` khi bật đèn điện thoại, `0.008%/s` khi tắt) → `<= 20%` vàng, `<= 5%` đỏ, `0%` tự tắt đèn & chặn `F`/`TAB`, nhắc bấm `[G]` bật bật lửa dự phòng.
  - **Bật lửa dự phòng (`[G]`, `src/render/lighterRig.ts`):** Model 3D thật `vintage_lighter` (có slot override `custom/models/gas_lighter.glb`), tái sử dụng `phoneSpillLight` (`0` thêm `PointLight`), luân phiên với `[F]` giúp tiết kiệm pin; ngọn lửa shader texture lửa thật tự nghiêng về hướng ma gần nhất & chuyển **xanh lạnh** khi gần Nhà Giả / Ma Da / Ma Bụi Chuối (giữ cam ấm ở Nhà Ngoại Thật, bị gió lạnh Chó Tru / Ma Da thổi tắt tạm thời, giữ Stealth không báo trước trong False Relief).
  - **Thể lực chạy ẩn (`src/game/stamina.ts`, v9 P0.2):** Chạy nước rút tối đa ~`8.0s` (`12.5/s`), trễ hồi `0.95s`, đứng nghỉ hồi `22/s` / đi bộ hồi `13.5/s` / lội bùn hồi `10/s`, khóa chống spam `Shift` đến khi hồi `>= 28%`; truyền đạt 100% phi giao diện (0 thanh HUD) qua thở mệt CC0 `breathing_tired.wav`, FOV giãn `72° → 75.5°`, nhấp nhô lồng ngực & viền mắt mỏi nhẹ.
  - Hỗ trợ URL query test nhanh khi QA: `?bat=18`, `?bat=4`, `?bat=0`, `?lighter=1`, `?stamina=0`, `?z=-592`, `?z=-668` (mặc định không có query là `z=3.0, bat=25, stamina=100`).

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
