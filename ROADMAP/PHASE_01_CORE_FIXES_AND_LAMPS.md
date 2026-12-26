# PHASE 01 — Core Visual Fixes, Reflective Canal Water & Haunted Streetlamps

## Mục tiêu
Xử lý triệt để toàn bộ lỗi thị giác/va chạm tồn đọng từ v3 và biến **Đèn Đường Quê** thành cơ chế kinh dị trung tâm.

## Hạng mục chi tiết
1. **Xóa sạch dải sáng xanh cắt ngang đồng lúa:**
   - Xóa hoàn toàn `addWaterSheen()` và `mistPlanes` dạng tấm phẳng dựng đứng khỏi `southernWorld.ts`.
   - Đảm bảo địa hình liền mạch tối tự nhiên dưới `FogExp2` mà không có bất kỳ tấm phẳng nào phản sáng lạ.
2. **Shader Nước Kênh Phản Chiếu (`src/render/waterMaterial.ts`):**
   - Sóng gợn 2 lớp chảy chậm theo dòng kênh miền Tây.
   - Phản chiếu ánh trăng lấp lánh + phản chiếu trực tiếp quầng đèn pin khi rọi xuống từ cầu ván.
   - Thêm cụm lục bình trôi chậm trên mặt kênh + 1 đoạn ván cầu gãy mục buộc người chơi lách nhẹ sang bên.
3. **Sửa Va Chạm Hàng Rào B40 & Nâng Cấp Nhà Ngoại Thật Vào Được Bên Trong:**
   - Mọi `addFencePanel()` tự động tạo `BoxCollider` kín khít (tuyệt đối không đi xuyên rào B40).
   - **Nhà Ngoại Thật:** Cổng sắt khóa kín → mở cổng bước vào sân có **Bàn Thiên đèn dầu đỏ ấm + ghế nhựa có bóng đổ** → bậc tam cấp & mái hiên lợp ngói sâu 2m → **cửa gỗ 2 cánh mở hẳn vào phòng khách ấm cúng ánh đèn vàng + bàn thờ tổ tiên đỏ ấm** → chốt then cửa gỗ bên trong nhà khi nghe 3 tiếng gõ ngoài cổng.
4. **Cơ Chế Đèn Đường Quê (`StreetlampHauntSystem`):**
   - Đèn bình thường: Sáng vàng ấm **ổn định** rọi rõ ~12m đường, có `halo` vàng dịu quanh bóng và thiêu thân nhỏ bay vòng.
   - Đèn bị ma dở trò: Chỉ kích hoạt khi có sự kiện ma quỷ — thiêu thân biến mất, tiếng rè điện tăng mạnh, đèn chớp tắt liên hồi kèm:
     - *Chớp–Hiện–Mất:* Hiện bóng áo bà ba/nón lá đúng 0.22s dưới ánh chớp rồi biến mất kèm tiếng dép sau lưng.
     - *Domino Blackout:* Cột đèn sau lưng nổ *BỤP!* tắt phụt rồi lan lên cột đèn trước mặt.

## Tiêu chí nghiệm thu
- Không còn dải xanh chắn ngang màn hình ở mọi góc quay.
- Đứng trên cầu nhìn xuống thấy rõ mặt nước gợn sóng, lục bình và phản chiếu đèn pin/trăng.
- Đâm thẳng vào lưới B40 bị chặn cứng 100%; mở cổng sắt và mở cửa gỗ bước được hẳn vào trong phòng khách ấm áp của Nhà Ngoại.
- Đèn bình thường không tự chớp bậy; đèn bị ám chớp rõ ràng kèm hiệu ứng ma trêu chọc.
