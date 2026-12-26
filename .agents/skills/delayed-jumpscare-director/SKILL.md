---
name: delayed-jumpscare-director
description: >-
  Use this skill when designing or coding death sequences, capture events,
  false-relief psychological scares, delayed jumpscares, and lingering VHS
  camera-drop aftermath endings in Quá Chín Giờ.
---

# Delayed / False-Relief Jumpscare Director Skill

## Golden Rule
**NEVER** fire an instant loud jumpscare on the exact frame the player breaks a fatal rule or gets caught. Cheap instant pops break immersion and fade in 1 second. Every fatal outcome MUST execute a curated **4-Beat False-Relief Sequence (8–18 seconds total)**.

## The 4-Beat Architecture (`src/horror/jumpscareDirector.ts`)

### Beat 1 — Expectation Subversion (0s → 3.5s)
- The instant `triggerDoom(reason)` fires, **fade out all scary audio** (chasing footsteps, dog howling, VHS static, heartbeat) within 400ms.
- Restore clean visual tracking (drop chromatic aberration & grain temporarily).
- The player should think: *"Wait... nothing happened? Did I survive?"*

### Beat 2 — False Relief (3.5s → 9.5s)
- Feed a tailored **fake safety payoff** based on the failure cause:
  - `fake_home`: The yard looks cozy; warm text softly appears (`"Cuối cùng cũng về tới nhà..."`); crickets chirp peacefully; player can walk a few steps toward the front door.
  - `turned_back` / `answered_call`: Phone signal suddenly jumps to 4 bars; a comforting SMS arrives (`"Ổn rồi, sắp tới cổng nhà rồi cháu"`), and a warm yellow porch light appears just ahead.
  - `zero_flames` (`Ma Giấu`): Fog briefly parts revealing what looks like the village exit gate and normal clock time ticking forward again.
- Allow the player brief agency (walking forward / checking the phone / closing the gate) so their guard physically drops.

### Beat 3 — Uncanny Micro-Realization + Unpredictable Hold (9.5s → 12.5s–14.5s)
- Drop ambient crickets to **100% dead silence** (subtle sub-bass pressure `38 Hz` barely audible).
- Reveal ONE bone-chilling contradiction without a scream:
  - A new SMS pops on screen: **"Bà đang ngủ trong phòng. Người vừa vẫy tay ngoài sân là ai?"** or **"Sao mày lại trả lời nó?"**
  - Or the warm porch bulb clicks OFF, revealing bare muddy feet hovering 15cm off the tiles right in front of the door.
  - Or a dry whisper right next to the ear: *"Về rồi à..."*
- **Randomized Delay Hold:** Wait `1.4s + Math.random() * 1.8s` (or wait until the player moves the mouse/camera > 18°!) so even repeat players cannot predict the exact millisecond!

### Beat 4 — The Strike & Lingering VHS Aftermath (14s → 20s)
- **The Strike (0.9s):**
  - Lock camera abruptly onto the entity's close-up low-poly PS1 face (`0.35m` from camera) illuminated by a harsh phone-LED camera flash strobe (120ms stark white freeze-frame, then flickering blue-white light).
  - Audio: Sharp high-contrast VHS tape screech + metallic low-end thud (properly compressed so it's terrifying without clipping speaker hardware).
  - Heavy VHS horizontal tear + inverted luminance flash.
- **Lingering Aftermath (NEVER show "Game Over" immediately!):**
  - Cut to **1.8s pure black VHS static**.
  - Cut to **4.0s "Dropped Phone Camera" epilogue**: camera lies tilted (`roll ~ 68°`, `y = 0.14m`) on the wet concrete lane, flashlight beam rolling sideways, VHS clock stuck blinking `21:09:00`, showing a chilling distant silhouette (e.g., dragging a limp shadow into the bamboo grove, or your own silhouette standing at the crossroads beckoning the next traveler) while normal village crickets calmly resume.
  - Only after this lingering shot fades slowly to black, reveal the Vietnamese Ending Title & Replay button.

## Verification Checklist
- Verify every `DoomTrigger` (`fake_home`, `turned_back`, `answered_call`, `zero_flames`) has a distinct False-Relief script.
- Verify input locks cleanly during Beat 4 without stranding Pointer Lock or throwing errors on replay reset.
- Test audio gain levels so silence-to-strike contrast is sharp without harsh digital clipping (`DynamicsCompressorNode` on master bus).
