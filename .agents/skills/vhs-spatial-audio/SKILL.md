---
name: vhs-spatial-audio
description: >-
  Use this skill when building or tuning the Web Audio API 3D spatial sound
  engine, procedural Vietnamese village night ambience, reflex-bait directional
  sounds, dog howling cues, phone sounds, or VHS tape audio artifacts.
---

# VHS & Vietnamese Night Spatial Audio Skill

## Audio Architecture (`src/audio/audioEngine.ts`)
1. **Master Chain:**
   - `masterGain` → subtle VHS band-pass / tape-warmth filter → `DynamicsCompressorNode` (prevents clipping during jumpscare strikes) → `audioContext.destination`.
   - Unlock `AudioContext` strictly inside the player's "Bắt đầu / Click để chơi" user gesture.
   - Sync `audioContext.listener` position & forward/up orientation to Three.js `camera` every frame.
2. **Layered Vietnamese Village Soundscape (Procedural Web Audio):**
   - **Night Insects (Crickets & Frogs):** Rhythmic high-Q filtered oscillators/noise bursts panned wide. Expose `setNatureSilence(muted: boolean)` so insects can cut dead-silent instantly before a *Chó Tru* event or Beat 3 realization!
   - **Bamboo Wind Creak:** Slow pitch-modulated resonant wood groans triggered randomly along lane edges.
   - **Streetlamp Hum:** Subtle 50Hz/100Hz electrical buzz spatially attached to active lamp poles.
   - **Village Dogs:** Distinguish clearly between:
     - *Chó sủa thật* (short rhythmic barks near True House — comforting cue).
     - *Chó tru* (long eerie downward-gliding howl from afar — mechanical warning for Rule 6!).
   - **Distant Village Loudspeaker (*Loa Phường*):** Heavy bandpass (400Hz–2.2kHz) + crackle static + distorted speech-like formant drone when dread is high.
3. **3D Reflex-Bait Cues (`PannerNode` with `panningModel = 'HRTF'`):**
   - **Flip-Flop Shuffle Behind Neck (*Tiếng dép lẹt xẹt*):** Spawned at `camera.position - forward * 5.0`, rapidly advancing to `0.9m` behind the player and stopping dead to bait a camera turn!
   - **Pebble Toss (*Ném sỏi*):** Crisp dry impact + roll positioned `2.5m` directly behind left/right shoulder.
   - **Name Whisper / Call (*Tiếng gọi tên*):** Breathy formant-filtered noise bursts or synthesized eerie whisper oscillating left-to-right behind the player.
   - **3 Slow Knocks (*Gõ cửa 3 nhịp*):** Deep hollow wooden knock at `0.0s`, `1.1s`, `2.2s` during the final home sequence.
4. **Phone & VHS UI Audio:**
   - Authentic phone flashlight click, dull pocket-buzz notification vibration (distinct subtle pitch glitch on fake SMS), and subtle VHS hiss bed.

## Verification Checklist
- Confirm audio resumes cleanly after browser tab switch or Pointer Lock re-entry.
- Confirm spatial panning clearly differentiates left, right, front, and directly behind with headphones.
- Confirm `silenceAllHorror()` immediately cuts scary stems for Beat 1 of the Delayed Jumpscare Director.
