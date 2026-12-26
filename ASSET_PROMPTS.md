# ASSET_PROMPTS — Hướng Dẫn Tự Generate Thêm Assets Cao Cấp Cho "QUÁ CHÍN GIỜ"

Game hiện đã chạy hoàn chỉnh bằng **Model 3D `.glb` CC0 từ Poly Haven + Ảnh kinh dị tự sinh + Web Audio 3D**.
Nếu bạn muốn nâng mức chân thực & ám ảnh lên tối đa (nhân vật 3D có hình khối thật, giọng thì thầm miền Nam thật, clip băng VHS cuối game), chỉ cần dùng các prompt bên dưới, quăng file vào đúng thư mục trong `public/assets/custom/`, rồi chạy:

```powershell
npm run sync-custom
```

(Hoặc nhắn mình *"đã bỏ file vào custom rồi, nối vào game đi"* — game sẽ tự nhận diện và ưu tiên dùng assets của bạn ngay lập tức!)

---

## 1. Thư mục `public/assets/custom/models/` (Model 3D `.glb` — Dùng Meshy / Tripo3D / Rodin)
*Khuyến nghị: xuất `.glb`, low/mid-poly (`< 15,000` tris), kích thước file `< 8 MB`, nhân vật đứng thẳng trục `+Y`, mặt hướng `+Z`.*

### `ghost_grandma.glb` (Bà Ngoại giả đứng vẫy tay ở Nhà Giả)
> **Prompt (Meshy / Tripo3D):**
> `Elderly Vietnamese rural woman wearing faded dark brown traditional Southern Vietnamese ao ba ba pajama shirt and loose black trousers, barefoot with dried mud on feet, slightly hunched unsettling posture, long graying unkempt hair hanging over pale gaunt hollow-eyed face, eerie horror game character, low-poly PS1 retro realistic texture, T-pose or standing stiff pose, no base pedestal`

### `ghost_nonla.glb` (Thực thể đội nón lá rách rình trong ruộng lúa & đoàn vong lúc chó tru)
> **Prompt (Meshy / Tripo3D):**
> `Tall gaunt creepy rural Vietnamese peasant ghost wearing a tattered weathered palm-leaf conical hat (non la) tilted low hiding the eyes, ragged dark mud-stained rural shirt and rolled trousers, pale skeletal hands, uncanny horror game entity, gritty PS1 low-poly style, standing still, no base pedestal`

### `stray_dog.glb` (Con chó đen / chó vàng quê)
> **Prompt (Meshy / Tripo3D):**
> `Thin rural Vietnamese village mongrel dog, dark muddy fur, alert eerie posture staring forward, weathered low-poly PS1 survival horror game asset, no base pedestal`

### `scarecrow.glb` (Con bù nhìn rơm đứng giữa cánh đồng lúa miền Nam)
> **Prompt (Meshy / Tripo3D):**
> `Creepy weathered Southern Vietnamese rice-field scarecrow built on crossed bamboo poles, dressed in a faded torn dark checkered shirt and battered conical hat (non la), tattered cloth hanging in the night wind, low-poly horror game prop, no base`

---

## 2. Thư mục `public/assets/custom/audio/` (Âm Thanh & Giọng Miền Nam `.mp3` / `.wav` — ElevenLabs / Suno / Freesound)
*Khuyến nghị: mono `.mp3` (cho tiếng 3D spatial) hoặc stereo `.mp3` (cho nền đêm & jumpscare).*

### `voice_call_ut_oi.mp3` (Tiếng ma giả giọng Ngoại/Má gọi sau lưng — 2 đến 4 giây, Mono)
> **Prompt (ElevenLabs / AI Voice Tiếng Việt miền Nam):**
> Giọng phụ nữ lớn tuổi miền Nam (miền Tây), hơi khàn, chậm rãi, nhẹ nhưng lạnh sống lưng, nói thì thầm như vọng trong sương:
> *"Út ơi... về tới chưa con... quay lại đây Ngoại biểu..."*

### `voice_whisper_behind.mp3` (Tiếng thì thầm sát cổ tai phải/trái — 2 giây, Mono)
> **Prompt (ElevenLabs):**
> Giọng thì thầm khô khốc, hơi thở lạnh sát micro, giọng miền Nam:
> *"Sao không thưa...? Tao thấy mày rồi..."*

### `dog_howl_real.mp3` (Tiếng chó tru dài ban đêm báo vong đi ngang — 4 đến 6 giây, Mono)
> **Prompt (ElevenLabs SFX / Freesound):**
> `Eerie lonely village dog howling long and mournfully into the distant humid night countryside, haunting rural horror atmosphere, raw tape recording`

### `southern_night_ambience.mp3` (Âm thanh đồng ruộng miền Tây ban đêm — Loop 20–40 giây, Stereo)
> **Prompt (ElevenLabs SFX / Freesound):**
> `Humid Mekong Delta rice paddy field at night, distant croaking bullfrogs (enh uong), chirping crickets, gentle night breeze rustling wet rice stalks, ominous quiet countryside ambiance, no music`

### `slippers_mud.mp3` (Tiếng dép lê chạy dồn dập trên đường đất ướt sau gáy — 2.5 giây, Mono)
> **Prompt (ElevenLabs SFX):**
> `Wet rubber flip-flop slippers shuffling and running rapidly on damp dirt road approaching fast from behind then stopping dead abruptly, horror sound effect`

### `jumpscare_hit.mp3` (Âm thanh đánh dấu cú hù trễ Beat 4 — 1.2 giây, Stereo)
> **Prompt (ElevenLabs SFX):**
> `Sudden sharp distorted VHS tape screech combined with a cold metallic sub-bass horror stinger impact, abrupt cutoff, psychological horror`

---

## 3. Thư mục `public/assets/custom/video/` (Tùy chọn Clip VHS `.mp4` — Veo / Kling / Runway)
*Khuyến nghị: `720p` hoặc `480p`, 16:9, dung lượng `< 6 MB`, tắt watermark.*

### `jumpscare_cut.mp4` (Tùy chọn thay thế cảnh hù cận mặt Beat 4 — 2 đến 3 giây)
> **Prompt (Veo / Kling / Runway):**
> `1990s gritty VHS camcorder night footage, harsh phone LED flashlight suddenly illuminates a terrified close-up of a pale hollow-eyed ghostly Vietnamese elderly woman inches from the camera lens in a misty dark rice field, violent tape tracking glitch, stark white flash strobe, sudden cut to black static, raw found footage horror, no text`

### `ending_camera_drop.mp4` (Tùy chọn thay thế cảnh camera rơi dưới đường — 4 đến 5 giây)
> **Prompt (Veo / Kling / Runway):**
> `1990s VHS found footage, smartphone dropped sideways at ground level on a wet rural Vietnamese dirt lane next to flooded rice paddies at night, crooked dim flashlight beam pointing into thick ground fog, distant dark silhouette wearing a tattered conical hat slowly walking away into the dark rice field while night mist drifts past the lens, static timestamp vibe, haunting quiet lingering horror, no text`

---

## 4. Thư mục `public/assets/custom/images/` (Tùy chọn ghi đè ảnh 2D `.png`)
Nếu bạn muốn tự tạo ảnh riêng thay thế bản đã generate sẵn trong `public/assets/generated/`:
- `jumpscare_face.png` (Cận mặt Jumpscare flash đêm)
- `apparition_baba.png` (Bóng áo bà ba nền đen tuyệt đối `#000000`)
- `apparition_nonla.png` (Bóng nón lá rách nền đen tuyệt đối `#000000`)
- `canal_drowned_face.png` (Mặt chìm dưới nước kênh nền đen tuyệt đối `#000000`)
