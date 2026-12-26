# PHASE 04 — Custom High-Detail Assets, Audio Mastering & Release (Planned)

## Mục tiêu
Hoàn thiện chất lượng phát hành web/desktop và tích hợp trọn bộ tài nguyên chất lượng cao do người dùng bổ sung qua `public/assets/custom/`.

## Hạng mục
1. **Tích hợp Custom Rigged 3D Characters (`.glb`):**
   - Hỗ trợ `THREE.AnimationMixer` tự động phát animation (`Idle`, `Wave`, `Walk`) nếu các file `ghost_grandma.glb` / `ghost_nonla.glb` / `stray_dog.glb` trong `public/assets/custom/models/` có kèm skeleton animations.
2. **Lồng Tiếng Miền Nam & Master Audio:**
   - Gắn đầy đủ các câu thoại thì thầm miền Tây (`voice_call_ut_oi.mp3`, `voice_whisper_behind.mp3`, `voice_phone_call_fake.mp3`) với hiệu ứng lọc loa điện thoại & vang sương mù.
3. **Tối Ưu Đóng Gói & Kiểm Thử Đa Máy:**
   - Tách chunk Three.js trong `vite.config.ts` (`manualChunks`), nén texture WebP/KTX2 nếu cần, kiểm thử 60 FPS ổn định trên laptop card onboard và xuất bản build tĩnh (itch.io / Vercel / Cloudflare Pages).
