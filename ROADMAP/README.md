# HƠN CHÍN GIỜ — Development Roadmap

Bản đồ phát triển dài hạn của **HƠN CHÍN GIỜ** (Game kinh dị tâm lý góc nhìn thứ nhất Retro PS1 bối cảnh đồng quê miền Nam Việt Nam, chơi trực tiếp trên trình duyệt tại https://over9.tdat.dev/).

> **QUY TẮC BẮT BUỘC:** Mọi phiên làm việc mới PHẢI đọc [HANDOFF.md](../HANDOFF.md), [AGENTS.md](../AGENTS.md) và [SESSION_RULES.md](./SESSION_RULES.md) trước khi chỉnh sửa bất kỳ mã nguồn nào.

---

## Trạng Thái Các Phase

| Phase | Tài liệu | Mục tiêu chính | Trạng thái |
|---|---|---|---|
| **Phase 0 (v1–v3)** | *(Baseline đã hoàn tất)* | Core PS1/VHS low-res renderer, 120 FPS optimization, unified terrain, FPS monitor bên trái, Pre-Game Settings, 3-tier assets (`custom/`), 4-beat delayed jumpscare | **DONE** |
| **Phase 1 (v4)** | [PHASE_01_CORE_FIXES_AND_LAMPS.md](./PHASE_01_CORE_FIXES_AND_LAMPS.md) | Xóa sạch dải sáng xanh (`addWaterSheen`/`mistPlanes`), sửa 100% collider rào B40, Nhà Ngoại có hiên + cửa mở + phòng khách ấm cúng bước vào trong, shader nước kênh phản chiếu, cơ chế đèn đường | **DONE** |
| **Phase 2 (v4)** | [PHASE_02_MAP_EXPANSION_600M.md](./PHASE_02_MAP_EXPANSION_600M.md) | Mở rộng map, tốc độ đi bộ/chạy thực tế, Tiệm Tạp Hóa Cô Ba, **Xóm 6 căn nhà** (3 nhà hàng xóm + 2 Nhà Giả + 1 Nhà Ngoại Thật), **Cuộc gọi Zalo giả** | **DONE** |
| **Phase 2.5 (v5)** | *(Đa Biome 720m & Ma Da)* | Mở rộng **720m (7 biome)**: Quán Cà Phê Võng mở đầu tự do xoay 360° + nhắc đi ngược, Đồng lúa, Bãi dừa + bẫy dừa rơi, Cầu Kênh 36m nước phù sa đen kịt + **Ma Da** (lan can hư 2 giai đoạn + khe ván toác), Bãi mộ vôi 16 ngôi + trăng lộ diện trễ, Bụi chuối hột + Ma Bụi Chuối, xóa dead code | **DONE** |
| **Phase 2.8 (v6)** | *(Assets 3D Chân Thực, 5 Kiểu Hù & 38 Audio CC0)* | Sửa đồng hồ kẹt `21:09`; dựng **cây dừa 3D 12 tàu lá + buồng dừa** (`3 InstancedMesh`), **mộ vôi mái vòm + bia + bát nhang**, **bụi chuối ảnh thực**, +5 model Poly Haven CC0; **5 kiểu hù độc bản** (Ending `6/6`); **38 file âm thanh CC0 thật + Reverb đêm + bước chân 4 bề mặt + thở giật mình & thở dốc cận ma** | **DONE** |
| **Phase 2.9 (v7)** | *(HƠN CHÍN GIỜ · POV Người Thật, Mây Trôi & Zalo Không Dấu)* | Đổi tên **HƠN CHÍN GIỜ** 1 hàng + bỏ `REC ●` + auto fullscreen; thay nhiễu TV/camera rơi bằng **5 cảnh POV mắt người** (`beat4_pov_capture`, `uSubmergeTint`, `uEyelidBlackout`); bỏ điện thoại đỏ báo trước jumpscare; thêm **3 sprite ma ngoài map riêng** (`banana`, `tall_shadow`, `mada_water`); dựng **bầu trời mây trôi & trăng xuyên mây** (`skyDome.ts`); xóa xe máy; auto-fit chống cắt chữ mọi biển báo; gộp **1 khung Zalo Ngoại không dấu + chi tiết ẩn** | **DONE** |
| **Phase 2.95 (v8)** | *(Zalo Sạch, Pin 25%→0%, Dọn Sạn Quán, Đèn Hù & Deploy GH Pages)* | Bỏ `4G` trên từng tin nhắn Zalo; pin thật `25% → 0%` đồng bộ `[TAB]` & `phoneRig.ts` (`<=20%` vàng, `<=5%` đỏ, `0%` tắt đèn điện thoại); đổi sạch `"đèn pin"` → `"đèn điện thoại"`; dọn sạch sạn Quán Cà Phê Út Tư, Tạp Hóa Cô Ba & dời dừa vướng mái; sửa 4 cột đèn có ma sáng bình thường → tới gần `< 10.5m` chớp 4 nhịp hù **không trừ vía** rồi sáng lại bình thường; cấu hình deploy GitHub Pages + custom domain `https://over9.tdat.dev/` (`base: './'`) | **DONE** |
| **Phase 3** | [PHASE_03_HORROR_AI_AND_ENDINGS.md](./PHASE_03_HORROR_AI_AND_ENDINGS.md) | Vòng lặp Xóm Ma Giấu kiểu P.T., tương tác vật phẩm dân gian (bật lửa/nhang), bảng sưu tầm Ending & chế độ Khó (Canh Ba) | **PLANNED** |
| **Phase 4** | [PHASE_04_CUSTOM_ASSETS_AND_RELEASE.md](./PHASE_04_CUSTOM_ASSETS_AND_RELEASE.md) | Tích hợp 9 custom `.glb` dựng bằng Blender (`SkeletonUtils` + `AnimationMixer`, **DONE**), lồng tiếng miền Nam DSP, tối ưu đóng gói & phát hành | **IN PROGRESS (3D `.glb` + `AnimationMixer` DONE)** |
| **Phase 5 (v9+)** | [PHASE_05_FEATURE_GAPS_AND_V9_BACKLOG.md](./PHASE_05_FEATURE_GAPS_AND_V9_BACKLOG.md) | Backlog 8 nhóm tính năng (P0–P2): **P0.1 Bật lửa dự phòng 3D CC0 (`DONE`)**, **P0.2 Stamina ẩn (`DONE`)**, P0.3 Bộ sưu tập Kết cục `X/6`, lồng tiếng miền Nam DSP, random vị trí nhà thật/giả kiểu P.T., cúi thấp (`Ctrl`/`C`), thắp nhang Miễu Ông Tà & chế độ `CANH BA` | **IN PROGRESS (P0.1–P0.2 DONE)** |
| **Phase 6 (Mobile)** | [PHASE_06_MOBILE_TOUCH_AND_RESPONSIVE.md](./PHASE_06_MOBILE_TOUCH_AND_RESPONSIVE.md) | Hỗ trợ chơi trực tiếp trên trình duyệt di động (iOS/Android): bộ điều khiển cảm ứng đa chạm (`TouchControls`), Responsive CSS (`100dvh` + `safe-area`), mặc định `216p` cho GPU mobile | **BACKLOG** |

---

## Kiến Trúc Cốt Lõi Hiện Tại (Không Phá Vỡ)
- `src/main.ts` — Vòng lặp zero-GC, Pointer Lock, input, inertia movement, hệ thống pin `25%→0%` (`0.095%/s`), bật lửa gas `66%→0%`, thể lực ẩn (`stamina.ts`), đồng hồ `5x`, query test (`?bat=`, `?gas=`, `?flames=`, `?lighter=`, `?stamina=`, `?z=`), kết nối directors & `#fps-monitor`.
- `src/render/vhsPass.ts` — True low-res `WebGLRenderTarget`, Bayer dithering, `uChroma <= 0.0025`, `uChill`, `uSubmergeTint`, `uEyelidBlackout`.
- `src/render/skyDome.ts` — Vòm trời đêm 1 draw call có 2 lớp mây trôi FBM, sao mờ, trăng xuyên mây & chiếu sáng khi chớp trời.
- `src/render/waterMaterial.ts` — Shader mặt nước kênh phù sa đen kịt gợn sóng phản chiếu ánh đèn & trăng.
- `src/render/phoneRig.ts` — Điện thoại 3D cầm tay phải (`smartphone_pov.glb` Blender, bỏ tay hộp) đồng bộ live đồng hồ, sóng, pin đổi màu (trắng/vàng/đỏ/tắt ở `0%`), thông báo Zalo & cuộc gọi đến.
- `src/render/lighterRig.ts` — Bật lửa 3D cầm tay trái (`[G]`, model CC0 `vintage_lighter`, gas `66%→0%` chớp tắt sắp cạn, luật Dương Khí `2/1`, shader lửa texture thật nghiêng hướng ma & đổi xanh lạnh, tái sử dụng `phoneSpillLight`).
- `src/world/southernWorld.ts` — Thế giới **720m (7 biome)** liền mạch, `LightPool` 4 đèn, 12 cột đèn đường (+3 ốc đảo an toàn `-62`, `-206`, `-536`), 12-frond instanced coconut palms, 16-tomb instanced cemetery, Cầu Kênh 4 (lục bình 3D `InstancedMesh`), Quán Cà Phê Út Tư (2 võng 3D đung đưa), Tạp Hóa Cô Ba, Xóm 6 nhà (Bàn Thiên 3D, chó làng có xương, bản lề cổng chuẩn cột trụ + culling nội thất Nhà Ngoại), đốm đèn dụ Ma Dắt Đường & 4 cột đèn hù có phục hồi.
- `src/world/entityMesh.ts` — Kết hợp model 3D có xương (`ghost_nonla.glb`, `ghost_grandma.glb` + `AnimationMixer`) với sprite ma dự phòng, cùng `StrikeFaceRig` gắn 6 ảnh jumpscare (gồm `darkness_lure`) và đôi tay Ma Da 3D (`mada_hands_pov.glb`).
- `src/world/paddyStalker.ts` — Bóng thụt xuống lúa, lội lúa song song, chớp trời lộ bóng người giữa đồng.
- `src/horror/tricksterDirector.ts` — Luật đi đêm tối giản, 4 cột đèn hù tâm lý không trừ vía, bẫy dừa rơi, 2 bẫy Ma Da cầu kênh, Ma Bụi Chuối, Chó Tru, Cuộc gọi Zalo giả, Ma Giấu & kiểm chứng nhà thật/giả.
- `src/horror/jumpscareDirector.ts` — Đạo diễn hù trễ 4 nhịp Stealth False-Relief → 5 kiểu hù & 5 cảnh bắt POV mắt người riêng biệt.
- `src/audio/audioEngine.ts` — Web Audio 3D HRTF + 38 file CC0 thật + Reverb đêm + bước chân 4 bề mặt + thở giật mình & thở dốc cận ma + `playLampGhostScare()`.
- `.github/workflows/deploy-pages.yml` & `vite.config.ts` — CI/CD GitHub Pages tự build & xuất bản ra `https://over9.tdat.dev/` với `base: './'`.
