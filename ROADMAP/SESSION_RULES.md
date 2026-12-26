# SESSION_RULES — Hợp Đồng Chống Ảo Giác Cho Các Phiên Làm Việc Sau

Tài liệu này tồn tại để **ngăn chặn tuyệt đối** việc AI hoặc developer ở các phiên sau quên quyết định cũ, tự chế lại tính năng đã bị bác bỏ, hoặc làm hỏng hiệu năng/hình ảnh đã đạt chuẩn.

---

## 1. Quy Trình Bắt Buộc Khi Mở Phiên Mới (Read-Before-Edit)
1. Đọc `AGENTS.md` và `ROADMAP/README.md` trước khi đưa ra kế hoạch hay viết code.
2. Đọc file `ROADMAP/PHASE_XX_*.md` tương ứng với hạng mục đang làm.
3. Kiểm tra tọa độ thực tế trong `src/world/southernWorld.ts` trước khi thêm/sửa trigger trong `src/horror/tricksterDirector.ts` (tuyệt đối không đoán tọa độ `z` từ trí nhớ!).

---

## 2. Danh Sách CẤM TUYỆT ĐỐI (Regression Prohibitions)
Mỗi gạch đầu dòng dưới đây là một lỗi đã từng xảy ra và bị người dùng bác bỏ — **tuyệt đối không lặp lại**:

1. **CẤM rào tường gạch 2 bên đồng lúa:** Bối cảnh là quê **Miền Nam (Nam Bộ / Miền Tây)**, đường bờ đê mở toang giữa cánh đồng lúa ngập nước và hàng dừa.
2. **CẤM đặt tấm lưới phẳng trong suốt cỡ lớn trên ruộng/trên trời:** Không bao giờ tạo lại `addWaterSheen` (`PlaneGeometry(31, len)`) hay các tấm `mistPlanes` dựng đứng — chúng tạo ra dải băng sáng xanh cắt ngang màn hình.
3. **CẤM dùng tấm màu đen lì không sóng HOẶC mặt nước quá sáng xanh như ban ngày:** Nước kênh rạch dưới cầu bắt buộc dùng shader nước động màu phù sa đen kịt ánh rêu tối (`src/render/waterMaterial.ts`), chỉ hắt ánh đèn pin nhẹ tại chùm rọi, tuyệt đối không nâng `skyRefl` hay `moonSpec` lên sáng xanh bệch phá hỏng màu kinh dị.
4. **CẤM cho mặt trăng hiện ngay từ điểm xuất phát hoặc để khoảng đen rỗng sau lưng spawn:** Đoạn mở đầu phải là **Quán Cà Phê Võng/Cóc** sáng đèn ấm với cảnh vật toàn map phía sau (tự do xoay 360° ngắm cảnh khi chưa rời quán); mặt trăng **chỉ lộ diện dần sau khi băng qua Cầu Kênh 4 (`z < -252`)** vào khu bãi mộ.
5. **CẤM cho đèn đường chớp tắt ngẫu nhiên suốt game:** Đèn đường bình thường phải sáng vàng ấm **ổn định** trong 1 khoảng đường (~12m). **Chỉ được chớp tắt / rè điện / tắt phụt khi có ma quỷ đang dở trò** để tạo cơ chế đọc tín hiệu cho người chơi!
6. **CẤM tạo hàng rào / tường / cửa không kèm collider:** Mọi `addFencePanel`, `addHouse`, `bridge` phải đăng ký `BoxCollider` ngay trong hàm dựng mesh; người chơi không bao giờ được đi xuyên qua lưới B40 vào sân!
7. **CẤM nạp model 3D quá nặng (> 20k tris/model):** Không bao giờ đưa lại `island_tree_01` (1.6M tris), `modular_electricity_poles` (200k tris), `dead_tree_trunk` (101k tris) vào `manifest.json`. Giữ tổng scene **< 80k tris** và **< 180 draw calls**.
8. **CẤM kéo quang sai màu `uChroma > 0.0025`:** Giữ chế độ mặc định `'subtle'` (`~0.00055`) để cột điện, tán cây và điện thoại không bao giờ bị cầu vồng 7 màu.
9. **CẤM nhét nhiều chữ / HUD game thùng:** Không khôi phục `DƯƠNG KHÍ 🔥🔥🔥`, không khôi phục 8 điều luật dài dòng, không hiện subtitle cầm tay chỉ phím (`"TẮT ĐÈN PIN [F]!"`). Giữ tối đa **4 câu dặn Zalo ngắn** đậm khẩu ngữ miền Nam.
10. **CẤM hù dọa tức thì rẻ tiền:** Mọi lỗi chết/bị bắt (kể cả Ma Da kéo chân) đều phải đi qua `DelayedJumpscareDirector` (4 nhịp An toàn giả → Trễ ngẫu nhiên → Flash/Video → Camera rơi).
11. **CẤM phá hỏng tương thích `public/assets/custom/`:** Giữ nguyên cấu trúc `custom/{models,images,audio,video}/manifest.json` và lệnh `npm run sync-custom`.

---

## 3. Tiêu Chuẩn Hoàn Thành Một Phase (Definition of Done)
Trước khi báo hoàn thành và cập nhật `ROADMAP/README.md`:
- [ ] `npm run typecheck` và `npm run build` đều exit code `0`.
- [ ] Playtest trực tiếp trên trình duyệt: `0` lỗi Console, `0` lỗi WebGL/GLSL, `0` lỗi mạng `404`.
- [ ] Kiểm tra trực quan bằng ảnh chụp: không có khe hở đất, không dải sáng xanh, không cầu vồng 7 màu, nước kênh có phản chiếu, va chạm hàng rào chặt chẽ.
- [ ] Kiểm tra `#fps-monitor`: `< 80k tris`, `< 180 draw calls`, `cpu < 8ms`.
- [ ] Cập nhật trạng thái Phase trong `ROADMAP/README.md` và ghi chú thay đổi tọa độ/kiến trúc nếu có.
