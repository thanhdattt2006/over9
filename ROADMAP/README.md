# QUÁ CHÍN GIỜ — Development Roadmap

Bản đồ phát triển dài hạn của **Quá Chín Giờ** (Game kinh dị góc nhìn thứ nhất PS1/VHS bối cảnh đồng quê miền Nam Việt Nam).

> **QUY TẮC BẮT BUỘC:** Mọi phiên làm việc mới PHẢI đọc [SESSION_RULES.md](./SESSION_RULES.md) và [AGENTS.md](../AGENTS.md) trước khi chỉnh sửa bất kỳ mã nguồn nào.

---

## Trạng Thái Các Phase

| Phase | Tài liệu | Mục tiêu chính | Trạng thái |
|---|---|---|---|
| **Phase 0 (v1–v3)** | *(Baseline đã hoàn tất)* | Core PS1/VHS low-res renderer, 120 FPS optimization, unified terrain, FPS monitor bên trái, Pre-Game Settings, 3-tier assets (`custom/`), 4-beat delayed jumpscare | **DONE** |
| **Phase 1 (v4)** | [PHASE_01_CORE_FIXES_AND_LAMPS.md](./PHASE_01_CORE_FIXES_AND_LAMPS.md) | Xóa sạch dải sáng xanh (`addWaterSheen`/`mistPlanes`), sửa 100% collider rào B40, Nhà Ngoại có hiên + cửa mở + phòng khách ấm cúng bước vào trong, shader nước kênh phản chiếu sóng/trăng/đèn pin, cơ chế **Đèn Đường Sáng Ổn Định vs. Chớp Tắt Báo Ma** | **DONE** |
| **Phase 2 (v4)** | [PHASE_02_MAP_EXPANSION_600M.md](./PHASE_02_MAP_EXPANSION_600M.md) | Mở rộng map ~548m, tốc độ đi bộ/chạy thực tế, tiệm tạp hóa cũ, **Xóm 6 căn nhà** (nhà hàng xóm + 2 Nhà Giả + 1 Nhà Ngoại Thật), **Cuộc gọi Zalo giả** | **DONE** |
| **Phase 2.5 (v5)** | *(Hoàn thiện Đa Biome & Ma Da)* | Mở rộng map **~720m (7 biome)**: Quán Cà Phê Võng mở đầu tự do xoay 360° + nhắc đi ngược, Đồng lúa, Bãi dừa rậm + bẫy dừa rơi, Cầu Kênh 36m nước phù sa đen kịt + **Ma Da** (lan can hư 2 giai đoạn + khe ván toác), Bãi mộ vôi 16 ngôi + **mặt trăng lộ diện trễ**, Bụi chuối hột + Ma Bụi Chuối, Xóm 6 nhà, xóa dead code | **DONE** |
| **Phase 2.8 (v6)** | *(Assets Chân Thực, 5 Kiểu Hù & Audio CC0 Thật)* | Sửa triệt để đồng hồ kẹt `21:09`; dựng lại **cây dừa 3D 12 tàu lá + buồng dừa** (`3 InstancedMesh`), **mộ vôi mái vòm + bia chữ + bát nhang**, **bụi chuối ảnh thực**, cầu ván rời & +5 model Poly Haven CC0; **5 kiểu hù độc bản theo loại ma** (Ending `6/6`); đại phẫu audio bằng **38 file thu âm CC0 thật + Reverb đêm + bước chân 4 bề mặt + thở giật mình phản xạ** | **DONE** |
| **Phase 2.9 (v7)** | *(HƠN CHÍN GIỜ · POV Người Thật, Mây Trôi & Zalo Không Dấu)* | Đổi tên **HƠN CHÍN GIỜ** 1 hàng + bỏ `REC ●` + auto fullscreen; thay màn hình mất sóng camera bằng **5 cảnh POV mắt người bị kéo xuống nước / lôi vào bụi chuối / quật ngã thật**; bỏ điện thoại đỏ báo trước jumpscare; thêm **3 sprite ma đứng ngoài map riêng biệt** (`Ma Bụi Chuối`, `Ma Vườn Dừa/Cột Đèn`, `Ma Da`); dựng **bầu trời đêm có mây trôi & trăng xuyên mây** (`skyDome.ts`); xóa xe máy đầu game; sửa auto-fit chống cắt chữ mọi biển báo; gộp **1 khung Zalo Ngoại duy nhất** nhắn không dấu + chi tiết ẩn | **DONE** |
| **Phase 2.95 (v8)** | *(Zalo Sạch, Pin Thực Tế, Dọn Sạn Quán & Đèn Đường Hù Tâm Lý)* | Bỏ `4G` trên từng tin nhắn Zalo (chỉ giữ giờ); cơ chế pin sống `25% → 0%` đồng bộ cả UI `[TAB]` lẫn điện thoại 3D (`<= 20%` vàng, `<= 5%` đỏ, `0%` tự tắt đèn điện thoại); đổi toàn bộ `"đèn pin"` → `"đèn điện thoại"`; dọn sạch sạn Quán Cà Phê Út Tư & Tạp Hóa Cô Ba (xóa bàn xanh không chân, dời bảng hiệu ra ngoài mép mái, thêm dây treo bóng đèn, sửa cây dừa vướng mái nhà đối diện); sửa 4 cột đèn có ma sáng bình thường từ xa → tới gần `< 10.5m` chớp nháy 4 nhịp hù tâm lý **không trừ dương khí** rồi tắt ma & sáng bình thường lại | **DONE** |
| **Phase 3** | [PHASE_03_HORROR_AI_AND_ENDINGS.md](./PHASE_03_HORROR_AI_AND_ENDINGS.md) | Vòng lặp Xóm Ma Giấu kiểu P.T., tương tác vật phẩm dân gian (bật lửa/nhang/tỏi), bảng sưu tầm Ending & chế độ Khó (Ác Mộng) | **PLANNED** |
| **Phase 4** | [PHASE_04_CUSTOM_ASSETS_AND_RELEASE.md](./PHASE_04_CUSTOM_ASSETS_AND_RELEASE.md) | Tích hợp assets custom chất lượng cao (`.glb` có xương, giọng miền Nam thật, clip VHS `.mp4`), nén bundle & phát hành web/itch.io | **PLANNED** |
| **Phase 5 (v9+)** | [PHASE_05_FEATURE_GAPS_AND_V9_BACKLOG.md](./PHASE_05_FEATURE_GAPS_AND_V9_BACKLOG.md) | Backlog 8 nhóm tính năng còn thiếu (P0–P2): Bật lửa gas dự phòng khi `0%` pin, Stamina ẩn, Bộ sưu tập Kết cục `X/6`, lồng tiếng miền Nam, random vị trí nhà thật/giả kiểu P.T., cúi thấp (`Ctrl`/`C`), thắp nhang Miễu Ông Tà & chế độ `CANH BA` | **BACKLOG** |

---

## Kiến Trúc Cốt Lõi Hiện Tại (Không Phá Vỡ)
- `src/main.ts` — Vòng lặp zero-GC, Pointer Lock, input, inertia movement, kết nối directors & `#fps-monitor`.
- `src/render/vhsPass.ts` — True low-res `WebGLRenderTarget` + Bayer dithering + controlled chroma (`<= 0.0025`).
- `src/render/waterMaterial.ts` — Shader mặt nước kênh rạch gợn sóng phản chiếu ánh trăng & đèn pin.
- `src/render/phoneRig.ts` — Điện thoại 3D cầm tay phải có màn hình live (đồng hồ, Zalo, màn hình cuộc gọi đến).
- `src/world/southernWorld.ts` — Địa hình liền mạch ~540m, biển lúa `InstancedMesh`, dừa miền Nam low-poly, cầu ván nước phản chiếu, `LightPool` 4 đèn, cơ chế đèn đường & xóm 6 căn nhà.
- `src/world/paddyStalker.ts` — Bóng thụt xuống lúa, lội lúa song song, chớp trời lộ bóng người giữa đồng.
- `src/horror/tricksterDirector.ts` — Luật đi đêm tối giản, đèn đường báo ma, cuộc gọi Zalo giả, Ma Giấu & kiểm chứng thật–giả.
- `src/horror/jumpscareDirector.ts` — Đạo diễn hù trễ 4 nhịp (An toàn giả → Trễ bất ngờ → Cận mặt flash / Video → Dư âm camera rơi).
- `src/audio/audioEngine.ts` — Web Audio 3D HRTF đồng quê miền Nam + tự nạp file trong `public/assets/custom/audio/`.
