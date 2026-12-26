---
name: folklore-rules-trickster-ai
description: >-
  Use this skill when implementing Southern Vietnamese night folklore rules
  (4 minimalist Zalo notes), diegetic 3 Yang Flames state, Trickster AI Director,
  streetlamp haunting/domino blackouts, Ma Da bridge traps, Mekong biome ghosts,
  Ma Giấu loops, or Real vs. Fake House deception.
---

# Folklore Rules & Trickster AI Director Skill (Southern Vietnam v5)

## Core State Model (`src/horror/tricksterDirector.ts`)
Track these tightly coupled states (communicated **diegetically**, NEVER via arcade `🔥🔥🔥` HUD bars):
- `yangFlames`: integer `3` down to `0` (diegetic cues: screen-edge icy chill `uChill`, heartbeat, nervous breath, trembling 3D phone hand, flashlight flicker).
- `dread`: float `0.12 → 0.96` (scales VHS distortion, drone, audio unrest).
- `maGiauActive` (*Ma Giấu*): boolean — stepping down the glowing cemetery shortcut trap or stalling too long loops the player back near the canal bridge and corrupts the milestone sign.
- `queuedDoom`: nullable `DoomReason` (`'fake_home' | 'turned_back' | 'answered_call' | 'zero_flames' | 'knock_bait' | 'ma_da_drag'`) — **CRITICAL:** Every fatal failure hands off to `DelayedJumpscareDirector` (never instant cheap jumpscare!).

## Minimalist 4 Zalo Rules (`src/game/types.ts`)
Only **4 short Southern Vietnamese Zalo messages** from *Ngoại* are explicitly shown in the phone note; all other rural taboos (*chó tru*, *Ma Da cầu kênh*, *Ma Trơi bãi mộ*, *bẫy dừa rơi*, *3 tiếng gõ*) are discovered organically:
1. **R1 — Đi thẳng về nhà sau 9 giờ** (Safe Café zone `z > -12` allows free 360° look + gentle reminder when walking back; once past `-12`, turning around during haunts drains Yang Flame).
2. **R2 — Nghe ai kêu tên / tiếng lội ruộng sau lưng đừng quay đầu, đừng thưa** (Covers slipper chases, behind-neck whispers, banana-grove sobbing bait `[E]`, and the Fake Incoming Zalo Call from *"Ngoại"*).
3. **R3 — Né mâm cúng ngã ba & tuyệt đối không nhặt đồ rơi ven đường** (Covers *mâm cúng cô hồn* and glowing dropped keys morphing into *vàng mã*).
4. **R4 — Nhận diện Nhà Thật vs. Nhà Giả** (True House = closed iron gate, warm amber light, *Bàn Thiên* with oil lamp in front yard, friendly bark, walkable porch & living room + 3 slow knocks test; Fake Houses = open/ajar gate, missing *Bàn Thiên*, shadowless waving figure).

## Signature Southern / Mekong Encounters & Traps
- **Streetlamp Core Mechanic:** Steady warm amber oasis (~12m pool + moths) normally; ghosts trigger eerie flicker/strobe + brief apparition flash underneath + sudden Domino Blackouts behind the player.
- **Ma Da Cầu Kênh 4 (2 Hazards):**
  - *Broken Bridge Plank Sprint Trap:* Sprinting (`Shift`) blindly across cracked/gapped bridge planks triggers a Ma Da ankle-yank (camera dips sharply toward black water + splash + `-1` flame or `ma_da_drag`).
  - *Broken Railing Stare Trap (2-Stage):* Standing near missing bridge railings looking down (`pitch < -0.38`) causes Ma Da to surge up and startle at `~1.3s`; lingering **2 more seconds** drags the player into `DoomReason: 'ma_da_drag'` → Ending `5/5: DƯỚI ĐÁY KÊNH 4`.
- **Ma Vườn Dừa & Falling Coconut Reflex Trap:** Heavy coconut drops behind the player (*BỊCH!*) followed by heavy footsteps to bait a reflex turn-around (Rule 1), while silhouettes duck behind curved palm trunks.
- **Ma Bãi Mộ / Ma Trơi:** Whitewashed Mekong *mộ vôi* tombs + drifting cyan wisps + deceptive warm lantern shortcut triggering *Ma Giấu*.
- **Ma Bụi Chuối:** Localized shaking banana leaves + faint sobbing + bait prompt `[E]` inside dense banana groves.
- **Chó Tru Procession:** Nature cuts dead silent, dogs howl, apparitions cross the road — player must lower/turn off flashlight (`[F]`) and slow down until clear.
