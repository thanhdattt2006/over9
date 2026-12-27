# SESSION_RULES — Hợp Đồng Chống Ảo Giác Cho Các Phiên Làm Việc Sau

Tài liệu này tồn tại để **ngăn chặn tuyệt đối** việc AI hoặc developer ở các phiên sau quên quyết định cũ, tự chế lại tính năng đã bị bác bỏ, hoặc làm hỏng hiệu năng/hình ảnh/deploy đã đạt chuẩn.

---

## 1. Quy Trình Bắt Buộc Khi Mở Phiên Mới (Read-Before-Edit)
1. Đọc **`HANDOFF.md`** (bức tranh toàn cảnh & trạng thái mới nhất), **`AGENTS.md`** và **`ROADMAP/README.md`** trước khi lập kế hoạch hay viết code.
2. Đọc file **`ROADMAP/PHASE_XX_*.md`** tương ứng với hạng mục đang làm.
3. Kiểm tra tọa độ thực tế trong `src/world/southernWorld.ts` trước khi thêm/sửa trigger trong `src/horror/tricksterDirector.ts` (tuyệt đối không đoán tọa độ `z` từ trí nhớ!).

---

## 2. Danh Sách 16 Điều CẤM TUYỆT ĐỐI (Regression Prohibitions)
Mỗi gạch đầu dòng dưới đây là một lỗi đã từng xảy ra hoặc quyết định đã được người dùng chốt — **tuyệt đối không lặp lại**:

1. **CẤM dùng lại tên cũ `QUÁ CHÍN GIỜ` hoặc xuống 2 dòng:** Tên chính thức là **HƠN CHÍN GIỜ** hiển thị gọn **1 hàng** duy nhất.
2. **CẤM gắn `REC ●`, nhiễu TV static snow, hay cảnh "camera rơi xuống đất":** Đây là **POV mắt người thật (Human First-Person POV)**, KHÔNG phải máy quay found-footage. Mọi cảnh bị bắt dùng 5 hoạt ảnh POV vật lý riêng (`beat4_pov_capture`, `uSubmergeTint`, `uEyelidBlackout`).
3. **CẤM lộ báo trước jumpscare bằng điện thoại đỏ / đồng hồ đỏ:** Trong pha An toàn giả (False Relief), điện thoại 3D và đồng hồ phải giữ bình thường 100% để người chơi mất cảnh giác rồi mới hù.
4. **CẤM để `4G` trên từng tin nhắn Zalo và CẤM dùng chữ `"đèn pin"`:**
   - Bong bóng tin nhắn & toast Zalo chỉ hiện **giờ** (`4G` / `✕ Không có dịch vụ` chỉ nằm ở thanh trạng thái trên cùng).
   - Toàn bộ giao diện/ending dùng **`đèn điện thoại`** (0 chữ `"đèn pin"`).
   - Pin bắt đầu ở `25%`, tụt thật về `0%` đồng bộ cả UI `[TAB]` lẫn `phoneRig.ts` (`<= 20%` vàng, `<= 5%` đỏ, `0%` tự tắt đèn điện thoại).
   - Ngoại thật nhắn **100% không dấu** trong 1 khung Zalo duy nhất; ma giả nhắn **có dấu**.
5. **CẤM rào tường gạch 2 bên đồng lúa:** Bối cảnh quê **Miền Nam / Miền Tây**, đường bờ đê mở toang giữa đồng lúa ngập nước, bãi dừa, kênh rạch và bãi mộ.
6. **CẤM đặt tấm lưới phẳng trong suốt cỡ lớn trên ruộng/trên trời:** Không bao giờ tạo lại `addWaterSheen` hay `mistPlanes` (gây dải sáng xanh cắt ngang màn hình).
7. **CẤM làm mặt nước kênh quá sáng xanh:** Nước dưới Cầu Kênh 4 bắt buộc dùng shader phù sa đen kịt ánh rêu tối (`src/render/waterMaterial.ts`), chỉ hắt nhẹ ánh đèn điện thoại.
8. **CẤM cho mặt trăng sáng trưng ngay từ điểm xuất phát hoặc để khoảng đen rỗng sau lưng spawn:**
   - Đoạn mở đầu là **Quán Cà Phê Võng Út Tư** (không có xe máy, không có tấm ván xanh lơ lửng không chân, bảng hiệu nhô hẳn ngoài mép mái, bóng đèn có dây treo, tự do xoay 360° + nhắc đi ngược khi `z > 6.1`).
   - Bầu trời dùng `src/render/skyDome.ts` nhiều mây trôi; trăng chỉ hé lộ dần sau khi qua Cầu Kênh 4 (`z < -252`).
9. **CẤM cho 4 cột đèn có ma (`#1, #2, #5, #7`) tắt vĩnh viễn hoặc trừ dương khí:**
   - Từ xa 4 cột này sáng vàng bình thường (`steady`).
   - Tới gần (`< 10.5m`) mới chớp 4 nhịp rõ ràng lộ ma hù tâm lý (`2.65s`, **KHÔNG trừ dương khí**, **KHÔNG giết**), xong ma biến mất và đèn **sáng vàng bình thường trở lại**.
10. **CẤM tạo hàng rào / tường / cửa không kèm collider:** Mọi `addSolidFencePanel`, nhà, cổng, cầu phải đăng ký `BoxCollider` trong cùng hàm dựng mesh; Nhà Ngoại thật (`z = -674`) phải mở cổng & mở cửa bước hẳn vào phòng khách.
11. **CẤM để chữ trên biển báo bị cắt viền hoặc mái/cột/cây xuyên qua công trình:** Dùng `createSignTexture` có `measureText()` auto-fit (`512×256` / `640×160`) và kiểm tra va chạm vị trí cột/mái/cây dừa.
12. **CẤM nạp model 3D quá nặng (> 20k tris/model):** Giữ tổng scene **< 80k tris** và **< 180 draw calls**; giữ cây dừa 3D 12 tàu lá (`3 InstancedMesh`) và mộ vôi (`4 InstancedMesh`).
13. **CẤM kéo quang sai màu `uChroma > 0.0025`:** Giữ `'subtle'` (`~0.00055`) để không bị cột điện 7 màu.
14. **CẤM nhét HUD game thùng hoặc để đồng hồ kẹt vĩnh viễn ở `21:09`:** Không vẽ `DƯƠNG KHÍ 🔥🔥🔥`, không nhét hướng dẫn cầm tay chỉ phím; đồng hồ chạy liên tục từ `21:07:00`, hiệu ứng Ma Giấu tối đa `15s`.
15. **CẤM hardcode `base: '/over9/'` trong `vite.config.ts` hoặc `/assets/` có dấu `/` ở đầu:** Web đang chạy trên custom domain **`https://over9.tdat.dev/`** (root `/`) — bắt buộc giữ **`base: './'`** và đường dẫn tương đối `./assets/...` + `public/.nojekyll`.
16. **CẤM phá hỏng tương thích `public/assets/custom/`:** Giữ nguyên cấu trúc `custom/{models,images,audio,video}/` (kèm `.gitkeep`), `manifest.json` và lệnh `npm run sync-custom`.

---

## 3. Tiêu Chuẩn Hoàn Thành Một Phase (Definition of Done)
Trước khi báo hoàn thành và cập nhật `ROADMAP/README.md` + `HANDOFF.md`:
- [ ] `npm run typecheck` và `npm run build` đều exit code `0`.
- [ ] Playtest trực tiếp trên trình duyệt: `0` lỗi Console, `0` lỗi WebGL/GLSL, `0` lỗi mạng `404`.
- [ ] Kiểm tra trực quan bằng ảnh chụp: không khe hở đất, không dải sáng xanh, không cầu vồng 7 màu, không vật thể lơ lửng/xuyên bảng hiệu.
- [ ] Kiểm tra `#fps-monitor`: `< 80k tris`, `< 180 draw calls`, `cpu < 8ms`, `115–120 FPS`.
- [ ] Cập nhật trạng thái Phase trong `ROADMAP/README.md` và `HANDOFF.md`.
- [ ] Tạo commit Git cục bộ bằng **tiếng Anh chuẩn** (Conventional Commits: `feat:`, `fix:`, `refactor:`, `chore:`, `docs:`) ngay sau khi hoàn tất và kiểm chứng xong công việc (chỉ `git push` khi người dùng yêu cầu).
