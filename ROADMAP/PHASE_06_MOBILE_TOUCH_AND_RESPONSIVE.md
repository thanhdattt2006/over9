# PHASE 06 — Mobile Browser Support (Multi-Touch Controls & Responsive UI)

Kế hoạch phát triển hỗ trợ chơi mượt trên trình duyệt di động (**iOS Safari / Android Chrome**) sau khi hoàn thiện gameplay cốt lõi trên Desktop.

> **QUY TẮC BẮT BUỘC:** Mọi phiên triển khai phải tuân thủ [SESSION_RULES.md](./SESSION_RULES.md) và [AGENTS.md](../AGENTS.md). Bộ nút cảm ứng **chỉ hiển thị trên thiết bị cảm ứng (`pointer: coarse` / `maxTouchPoints > 0`)** — tuyệt đối không làm rối giao diện Desktop.

---

## Vấn Đề Hiện Tại Trên Mobile Browser
1. **Không có điều khiển cảm ứng:** Xoay góc nhìn phụ thuộc `Pointer Lock API` (`mousemove`) không tồn tại trên iOS/Android; di chuyển & hành động phụ thuộc bàn phím (`WASD`, `Shift`, `F`, `Tab`, `E`, `Esc`).
2. **Menu / Settings / HUD quá lớn trên màn hình nhỏ & xoay ngang (Landscape):** `.menu-box` padding rộng, `h1` dễ tràn viền dọc, `.settings-card` chưa có `max-height: 90dvh; overflow-y: auto` nên bị cắt nút khi xoay ngang; chưa dùng `100dvh` + `safe-area-inset` + `touch-action: none`.
3. **Khung Zalo chưa có nút đóng cảm ứng:** `.phone-footer` đang là chữ tĩnh `[TAB] cất điện thoại`.

---

## Hạng Mục Triển Khai

### 1. Module Điều Khiển Cảm Ứng Đa Chạm (`src/ui/touchControls.ts`)
- Tự nhận diện thiết bị cảm ứng (`matchMedia('(pointer: coarse)') || navigator.maxTouchPoints > 0`).
- **Nửa trái màn hình — Virtual Analog Joystick:**
  - Theo dõi `touch.identifier` độc lập, trả về vector chuẩn hóa `moveX`, `moveY` (`-1..1`).
  - Kéo nhẹ = đi bộ; kéo sát viền (`> 84%`) hoặc bật nút **`CHẠY`** = chạy nước rút (`sprint`).
- **Nửa phải màn hình — Touch Look Pad:**
  - Vuốt tự do bằng ngón phải (độc lập với joystick trái) để xoay `yaw` & `pitch`, dùng chung `mouseSensitivity` & `invertY` từ Settings.
- **Cụm nút hành động tối giản phong cách PS1 (góc phải & góc trên):**
  - **`ĐÈN`** (`F`): bật/tắt đèn điện thoại (tự mờ khi `0%` pin).
  - **`ZALO`** (`TAB`): mở/đóng khung Zalo (có chấm sáng khi nhận tin mới).
  - **`CHẠY`** (`Shift`): giữ hoặc toggle chạy nhanh.
  - **`[E] TƯƠNG TÁC`**: tự hiện nổi bật khi có `activePromptLabel` (chạm thẳng vào `#interact-prompt` cũng tương tác được).
  - **`⏸`**: nút Pause nhỏ gọn cạnh đồng hồ góc trên phải.

### 2. Tích Hợp Vào `src/main.ts`, `index.html` & `src/ui/phoneHUD.ts`
- Cộng gộp input cảm ứng (`moveX`, `moveY`, `sprint`, `lookDeltaX`, `lookDeltaY`) vào vòng lặp di chuyển inertia chung (cả `playing` lẫn `doom_sequence` trước nhịp khóa góc nhìn).
- Bỏ qua `requestPointerLock()` và auto-pause `pointerlockchange` trên thiết bị cảm ứng; safe-guard `requestFullscreen()` cho iOS Safari.
- Tách hàm dùng chung `toggleFlashlight()` & `toggleZaloPhone()` để bàn phím và cảm ứng chạy cùng 1 logic pin `0%`.
- Biến `.phone-footer` thành nút bấm đóng Zalo (`#btn-close-phone`) + cho phép chạm vùng nền tối ngoài khung điện thoại để đóng Zalo.
- Mặc định `renderScale = 'low'` (`216p`) lần đầu trên thiết bị cảm ứng để giữ ổn định 60 FPS và mát máy.

### 3. Responsive CSS (`src/style.css` & `index.html`)
- Thêm `viewport-fit=cover, maximum-scale=1.0, user-scalable=no` vào `<meta name="viewport">`.
- Áp dụng `height: 100dvh; touch-action: none; overscroll-behavior: none;` chống kéo-refresh & tránh thanh địa chỉ mobile che HUD.
- Breakpoint `@media (max-width: 820px), (max-height: 520px)`:
  - Thu gọn `.menu-box`, `.pause-card`, `.settings-card`, `.ending-box` (`max-height: 90dvh; overflow-y: auto`), co chữ `h1` vừa gọn 1 hàng.
  - Thu gọn `#fps-monitor`, `#vhs-clock`, đẩy `#subtitle-bar` cao hơn vùng joystick (`bottom: 118px`).
  - Thêm dải nhắc nhẹ không chặn chơi (*"Xoay ngang điện thoại để có góc nhìn rộng hơn"*) khi cầm dọc hẹp.

---

## Tiêu Chí Kiểm Thử Khi Triển Khai
- Build `npm run typecheck && npm run build` đạt `0` lỗi.
- Test mô phỏng **Mobile Landscape (`844×390`, `hasTouch: true`)** & **Mobile Portrait (`390×844`, `hasTouch: true`)**: Menu/Settings/Zalo gọn gàng không cắt nút, Joystick + Touch Look hoạt động đa chạm đồng thời, các nút `ĐÈN`/`ZALO`/`E`/`⏸` nhạy và không đè phụ đề.
- Test lại **Desktop (`1280×720`)**: `0` nút cảm ứng hiện ra, chuột + bàn phím giữ nguyên 100%.
