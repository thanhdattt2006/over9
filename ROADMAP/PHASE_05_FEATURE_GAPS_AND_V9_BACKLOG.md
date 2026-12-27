# PHASE 05 — Feature-Gap Backlog & v9+ Expansion Plan

Tài liệu tổng hợp **8 nhóm tính năng còn thiếu** được phân tích sau khi hoàn tất v8 (chuẩn bị cho các phiên làm việc tiếp theo, bắt đầu từ v9).

> **QUY TẮC BẮT BUỘC:** Mọi phiên triển khai phải tuân thủ [SESSION_RULES.md](./SESSION_RULES.md) và [AGENTS.md](../AGENTS.md): giữ ngân sách `< 80k tris`, `< 180 draw calls`, mục tiêu `120 FPS`, chuẩn **Human First-Person POV** (không `REC ●`, không nhiễu TV, không đỏ điện thoại báo trước jumpscare), và giữ `public/assets/custom/` hoạt động nguyên vẹn.

---

## Bảng Tổng Quan Độ Ưu Tiên

| Mức | Hạng mục | Tác động trải nghiệm | Độ khó |
| :--- | :--- | :--- | :--- |
| **P0** | ~~1. Bật lửa dự phòng khi điện thoại cạn `0%` pin~~ **(DONE)** | Rất cao — Tránh kẹt tối đen khi hết pin, thêm cơ chế soi ma dân gian (`vintage_lighter` CC0) | Trung bình |
| **P0** | ~~2. Hệ thống Thể lực chạy (`Stamina`) ẩn không cần thanh HUD~~ **(DONE)** | Cao — Hết tình trạng giữ `Shift` chạy thẳng 720m né ma (`stamina.ts` + `breathing_tired.wav`) | Thấp |
| **P0** | 3. Bộ sưu tập Kết cục (`Đã mở X/6 Kết cục`) lưu `localStorage` | Cao — Tăng động lực chơi lại để mở đủ 6 ending & 5 kiểu jumpscare | Thấp |
| **P1** | 4. Giọng nói tiếng Việt miền Nam thật (Voice Acting / thì thầm rè) | Rất cao — Nâng độ chân thật của các câu gọi tên / hỏi đường / cuộc gọi giả | Trung bình |
| **P1** | 5. Biến thể ngẫu nhiên & Dị tượng P.T. cho lượt chơi thứ 2+ | Cao — Chống học thuộc lòng vị trí Nhà Thật / Nhà Giả / bẫy | Trung bình |
| **P1** | 6. Cúi thấp (`Ctrl`/`C`) & Hoàn thiện QoL Desktop | Trung bình-Cao — Nhập vai thân thể thật, tự pause/mute khi Alt-Tab | Thấp |
| **P1** | 7. Tương tác thắp nhang tại Miễu Ông Tà & Chế độ Khó (`CANH BA`) | Trung bình — Chiều sâu văn hóa + thử thách hardcore sau khi về nhà | Trung bình |
| **P2** | 8. Hoàn thiện đóng gói Web / Production UX | Trung bình — Thanh `%` loading, cảnh báo mobile, `AnimationMixer` cho `.glb` | Thấp |

---

## Chi Tiết Kỹ Thuật Từng Hạng Mục

### Nhóm P0 — Ưu Tiên Triển Khai Trước (Đề xuất v9)

#### 1. Bật Lửa Gas Cũ Dự Phòng (`[G]` hoặc tự rút ra khi `0%` pin)
- **Vấn đề giải quyết:** Từ v8, pin điện thoại có thể tụt về `0%` và tắt hẳn đèn điện thoại. Nếu cạn pin ở đoạn Bụi Chuối hoặc Xóm 6 Căn Nhà, người chơi rất dễ bị tối mịt không thấy Bàn Thiên / Nhà Ngoại.
- **Thiết kế:**
  - Dựng 1 rig 3D nhỏ gọn ở tay trái hoặc thay tay phải khi điện thoại cạn pin (`src/render/lighterRig.ts`), sử dụng 1 trong các slot đèn của `LightPool` hoặc `PointLight` nhỏ (`distance ~ 3.2m`, màu cam ấm `#ff8c32`).
  - **Cơ chế dân gian độc đáo:** Ngọn lửa chập chờn và **tự nghiêng nhẹ về hướng có linh hồn/ma đứng gần**, đồng thời ánh lửa ngả xanh lạnh thoáng qua khi tiến sát **Nhà Giả** hoặc **khe cầu Ma Da**.
  - Bật/tắt kèm tiếng đá lửa *xẹt-tách* chân thực (`audioEngine.ts`).

#### 2. Hệ Thống Thể Lực Chạy (`Stamina`) Ẩn — Không Thanh HUD
- **Vấn đề giải quyết:** Trong `src/main.ts`, giữ `Shift` hiện cho chạy `2.85 m/s` vô hạn.
- **Thiết kế:**
  - `stamina` từ `100 → 0`: chạy liên tục tiêu ~`12/s` (~8–9 giây là cạn), đứng yên hoặc đi bộ hồi ~`16/s` sau `1.0s` trễ.
  - **Tuyệt đối không vẽ thanh Stamina trên màn hình** (giữ POV sạch). Khi `stamina < 25`, tự phát tiếng thở dốc nặng dần từ bank CC0 `breathing_tired` sẵn có; khi chạm `0`, ép về tốc độ đi bộ cho đến khi hồi `>= 25`.

#### 3. Bộ Sưu Tập Kết Cục (`X/6 KẾT CỤC`) Lưu `localStorage`
- **File dự kiến:** `src/game/progress.ts`, `index.html`, `src/style.css`, `src/main.ts`.
- **Thiết kế:**
  - Lưu mảng `unlockedEndings: EndingType[]` và thống kê lần chơi (`bestTimeSec`, `totalRuns`) vào `localStorage`.
  - Hiển thị nút/nhãn gọn **`KẾT CỤC: X/6`** ngay màn hình Menu chính; bấm vào mở bảng liệt kê 6 ô kết cục (ô đã mở hiện tên + mô tả ngắn, ô chưa mở hiện `???` kèm gợi ý mờ).
  - Mở khóa dòng thưởng ẩn hoặc chế độ `CANH BA` khi hoàn thành `true_home` (hoặc đủ `6/6`).

---

### Nhóm P1 — Nâng Tầm Kinh Dị & Giá Trị Chơi Lại (Đề xuất v10)

#### 4. Lồng Tiếng Miền Nam Thật (Voice Acting / Muffled Whisper)
- Bổ sung 6–8 clip thoại ngắn miền Nam qua bộ lọc sương đêm / loa điện thoại (`public/assets/audio/voice/` hoặc slot `public/assets/custom/audio/`):
  - Tiếng gọi tên sau lưng (*"Út ơi..."*, *"Về chưa con..."*).
  - Ông chú nón lá cuối cầu (*"Con ơi... cho chú hỏi đường ra lộ lớn..."*).
  - Giọng Ngoại giả trong cuộc gọi Zalo & trước Nhà Giả (*"Vô nhà đi con, ngoài đó lạnh lắm..."*).
  - Tiếng khóc / cười thì thầm trong bụi chuối hột.

#### 5. Biến Thể Ngẫu Nhiên & Dị Tượng P.T. (Anti-Memorization)
- Mỗi lượt chơi sinh 1 `runSeed` mới:
  - Hoán đổi vị trí **Nhà Thật** và **2 Nhà Giả** giữa 3 lô nhà phía phải con xóm (`-600`, `-642`, `-674`) — người chơi buộc phải **quan sát thật kỹ Bàn Thiên + đèn vàng + cổng đóng** thay vì nhớ tọa độ.
  - Đảo ngẫu nhiên vị trí trái/phải của bẫy dừa rơi & khe ván cầu mục.
  - Bổ sung 2–3 dị tượng ngẫu nhiên: bóng người lướt sau cửa sổ TV xanh nhà hàng xóm, tiếng radio cải lương vọng ra từ Tiệm Tạp Hóa Cô Ba rồi méo dần khi đi ngang.

#### 6. Cúi Thấp (`Ctrl`/`C`) & Hoàn Thiện QoL Desktop
- Giữ hoặc bấm `Ctrl`/`C` hạ mượt `EYE_HEIGHT` từ `1.65m → 1.12m` (tốc độ đi chậm lại `0.55x`, bước chân êm hơn) để soi sát khe cầu mục, mâm cúng hoặc nhìn qua khe cổng sắt.
- Lắng nghe `document.addEventListener('visibilitychange')`: tự động **Pause game + giảm master gain về `0`** khi chuyển tab/Alt-Tab, khôi phục khi quay lại.
- Thêm **ô mẫu hiệu chỉnh Độ Sáng (Brightness Calibration)** ngay trong Settings (*"Chỉnh thanh độ sáng đến khi vừa thấy lờ mờ bóng người trong ô"*).

#### 7. Tương Tác Tại Miễu Ông Tà & Chế Độ Khó (`CANH BA`)
- Tại **Miễu Ông Tà (`z = -342`)**: Nếu đứng cách miễu `1.8–2.6m` mà không nhìn chằm chằm vào tượng quá lâu, cho phép bấm `[E] Thắp 1 nén nhang` → khôi phục toàn bộ tin nhắn Zalo đã bị ma sửa chữ về nguyên bản & giảm nhẹ `dread`.
- **Chế độ `CANH BA`** (mở sau khi hoàn thành `Kết cục 1/6`): pin khởi điểm chỉ `15%`, tắt phụ đề cảnh báo bẫy, ma rình dày hơn, tăng xác suất dị tượng.

---

### Nhóm P2 — Hoàn Thiện Phát Hành Web & Custom 3D Assets (Đề xuất v11)

#### 8. Tối Ưu Tải Trang & Hỗ Trợ Custom Rigged GLB
- *(Đã xong phần tách chunk `three` trong `vite.config.ts` & CI GitHub Pages ở đợt setup repo!)*
- Thay nút `ĐANG TẢI...` tĩnh bằng **thanh tiến trình `%` thực tế** theo tiến độ tải model + audio CC0 + texture.
- Thêm khung thông báo lịch sự cho người truy cập từ **thiết bị di động** (game tối ưu cho chuột + bàn phím + Pointer Lock trên máy tính).
- Tích hợp `THREE.AnimationMixer` trong `src/world/entityMesh.ts` để tự động phát animation (`Idle`, `Walk`, `Wave`) nếu người dùng thả file `.glb` có xương vào `public/assets/custom/models/`.
