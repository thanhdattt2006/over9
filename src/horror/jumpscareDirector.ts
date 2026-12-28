import * as THREE from 'three';
import type { DoomReason, EndingType, JumpscareArchetype } from '../game/types';
import type { VHSSpatialAudioEngine } from '../audio/audioEngine';
import type { SouthernWorld } from '../world/southernWorld';
import type { StrikeFaceRig } from '../world/entityMesh';
import type { PhoneHUD } from '../ui/phoneHUD';
import type { AssetManager } from '../assets/assetManager';

type SequenceStage =
  | 'idle'
  | 'exception_short_walk'
  | 'micro_hush'
  | 'beat4_rail_break'
  | 'beat4_strike'
  | 'beat4_pov_capture'
  | 'done';

export interface JumpscareVisualOutput {
  lockMovement: boolean;
  lockLook: boolean;
  trackingTear: number;
  flash: number;
  negativeFlash: number;
  submergeTint: number;
  eyelidBlackout: number;
  dreadOverride: number | null;
}

/**
 * Pure Human First-Person POV Jumpscare & Capture Director (v10 — Immediate-First Horror Matrix):
 * - Direct physical/confrontational threats STRIKE IMMEDIATELY (0s delay, ZERO immersion-breaking teleport!):
 *     ma_da_hole, ma_da_broken_rail, ma_da_rail_break (with visceral 0.38s wooden rail-snap POV!),
 *     nonla_answer (faceless grin), fake_home (after gate-slam & turn/3s), banana_ghost, knock_bait, total_darkness (0.5s hush).
 * - Only 3 indirect supernatural curses use a tense 3.5s short quiet walk (ZERO fake omniscient Zalo replies!):
 *     turned_back, answered_call / answered_zalo_call, zero_flames.
 */
export class DelayedJumpscareDirector {
  private stage: SequenceStage = 'idle';
  private reason: DoomReason = 'zero_flames';
  private archetype: JumpscareArchetype = 'ma_giau';
  private contextSide: -1 | 1 = -1;
  private stageTimer = 0;
  private hushDuration = 0.5;
  private strikeStartYaw = 0;
  private strikeStartPitch = 0;
  private captureStartPos = new THREE.Vector3();
  private captureStartYaw = 0;
  private strikeTriggered = false;
  private captureTriggered = false;
  private railBreakStarted = false;
  private exceptionFootstepsPlayed = false;
  private readonly videoEl: HTMLVideoElement;
  private customStrikeVideoUrl: string | null = null;
  private readonly _fwd = new THREE.Vector3();
  private readonly _right = new THREE.Vector3();
  private readonly _up = new THREE.Vector3();
  private readonly _out: JumpscareVisualOutput = {
    lockMovement: false,
    lockLook: false,
    trackingTear: 0,
    flash: 0,
    negativeFlash: 0,
    submergeTint: 0,
    eyelidBlackout: 0,
    dreadOverride: null,
  };

  constructor() {
    this.videoEl = document.getElementById('vhs-video-overlay') as HTMLVideoElement;
  }

  public initFromAssets(assets: AssetManager): void {
    this.customStrikeVideoUrl = assets.getVideoUrl('jumpscare_cut');
  }

  public get endingType(): EndingType {
    switch (this.reason) {
      case 'fake_home':
        return 'fake_home';
      case 'zero_flames':
        return 'lost_loop';
      case 'ma_da_hole':
      case 'ma_da_broken_rail':
      case 'ma_da_rail_break':
        return 'ma_da_canal';
      case 'banana_ghost':
        return 'banana_grove';
      case 'total_darkness':
        return 'darkness_lost';
      case 'nonla_answer':
      case 'answered_call':
      case 'answered_zalo_call':
      case 'turned_back':
      case 'knock_bait':
        return 'answered_call';
    }
  }

  private resolveArchetype(reason: DoomReason): JumpscareArchetype {
    switch (reason) {
      case 'ma_da_hole':
      case 'ma_da_broken_rail':
      case 'ma_da_rail_break':
        return 'ma_da';
      case 'fake_home':
      case 'answered_zalo_call':
        return 'fake_grandma';
      case 'banana_ghost':
        return 'banana_ghost';
      case 'nonla_answer':
        return 'nonla_faceless';
      case 'turned_back':
      case 'answered_call':
      case 'knock_bait':
        return 'nonla';
      case 'total_darkness':
        return 'darkness_lure';
      case 'zero_flames':
      default:
        return 'ma_giau';
    }
  }

  private isShortException(reason: DoomReason): boolean {
    return (
      reason === 'turned_back' ||
      reason === 'answered_call' ||
      reason === 'answered_zalo_call' ||
      reason === 'zero_flames'
    );
  }

  private stopVideo(): void {
    if (!this.videoEl) return;
    this.videoEl.pause();
    this.videoEl.classList.remove('visible');
    this.videoEl.removeAttribute('src');
  }

  public reset(world: SouthernWorld, strikeRig: StrikeFaceRig): void {
    this.stage = 'idle';
    this.stageTimer = 0;
    this.strikeTriggered = false;
    this.captureTriggered = false;
    this.railBreakStarted = false;
    this.exceptionFootstepsPlayed = false;
    strikeRig.group.visible = false;
    world.epilogueSilhouette.group.visible = false;
    world.epilogueSilhouette.setHorrorForm(false);
    world.epilogueSilhouette.group.scale.set(1, 1, 1);
    world.triggerBridgeRailSnap(-1, -220, 0, false);
    world.setFakeHouseBlackout(false);
    this.stopVideo();
  }

  public start(
    reason: DoomReason,
    camera: THREE.PerspectiveCamera,
    audio: VHSSpatialAudioEngine,
    hud: PhoneHUD,
    contextSide: -1 | 1 = -1
  ): void {
    this.reason = reason;
    this.archetype = this.resolveArchetype(reason);
    this.contextSide = contextSide;
    this.stageTimer = 0;
    this.strikeTriggered = false;
    this.captureTriggered = false;
    this.railBreakStarted = false;
    this.exceptionFootstepsPlayed = false;
    this.captureStartPos.copy(camera.position);
    this.strikeStartYaw = camera.rotation.y;
    this.strikeStartPitch = camera.rotation.x;
    hud.setPrompt('');

    if (reason === 'ma_da_rail_break') {
      // Immediate intact-rail snap POV: yanks camera sideways through breaking wooden railing into the canal!
      this.stage = 'beat4_rail_break';
      audio.setNatureSilence(true);
      audio.playWoodRailBreak(camera.position);
      audio.triggerPlayerStartle(1.0);
      return;
    }

    if (reason === 'total_darkness') {
      // 0.5s eerie hush after 6s wandering pitch-dark -> immediate darkness_lure strike!
      this.stage = 'micro_hush';
      this.hushDuration = 0.5;
      audio.setNatureSilence(true);
      audio.setSubBassPressure(0.24);
      return;
    }

    if (this.isShortException(reason)) {
      // Only 3 indirect curses get a tense 3.5s quiet walk (NO fake omniscient Zalo replies!)
      this.stage = 'exception_short_walk';
      audio.silenceAllHorror();
      audio.setSubBassPressure(0.08);
      audio.setNatureSilence(true);
      return;
    }

    // All direct physical/confrontation threats STRIKE IMMEDIATELY (0s delay!)
    this.stage = 'beat4_strike';
    audio.setNatureSilence(true);
    audio.setSubBassPressure(0);
  }

  public update(
    dt: number,
    _time: number,
    camera: THREE.PerspectiveCamera,
    flashlight: THREE.SpotLight,
    strikeRig: StrikeFaceRig,
    world: SouthernWorld,
    audio: VHSSpatialAudioEngine,
    hud: PhoneHUD,
    onComplete: (ending: EndingType) => void
  ): JumpscareVisualOutput {
    const out = this._out;
    out.lockMovement = false;
    out.lockLook = false;
    out.trackingTear = 0;
    out.flash = 0;
    out.negativeFlash = 0;
    out.submergeTint = 0;
    out.eyelidBlackout = 0;
    out.dreadOverride = null;

    if (this.stage === 'idle' || this.stage === 'done') return out;
    this.stageTimer += dt;

    // === SHORT EXCEPTION WALK (3.5s — ONLY turned_back, answered_call/zalo, zero_flames; ZERO fake Zalo replies!) ===
    if (this.stage === 'exception_short_walk') {
      out.dreadOverride = THREE.MathUtils.lerp(0.22, 0.72, Math.min(1, this.stageTimer / 3.5));
      out.trackingTear = this.stageTimer > 2.4 ? (this.stageTimer - 2.4) * 0.45 : 0.04;

      if (!this.exceptionFootstepsPlayed && this.stageTimer >= 1.85) {
        this.exceptionFootstepsPlayed = true;
        audio.restoreHorrorBus();
        audio.setSubBassPressure(0.22);
        this._fwd.set(-Math.sin(camera.rotation.y), 0, -Math.cos(camera.rotation.y));
        if (this.reason === 'zero_flames') {
          audio.playEerieWhisper(camera.position, this._fwd, -1, false);
        } else {
          audio.playSlipperChaseBehind(camera.position, this._fwd);
          audio.playEerieWhisper(camera.position, this._fwd, 1, false);
        }
      }

      if (this.stageTimer >= 3.5) {
        this.stage = 'beat4_strike';
        this.stageTimer = 0;
        this.strikeTriggered = false;
      }
      return out;
    }

    // === BRIEF 0.5s HUSH FOR TOTAL DARKNESS (7/7) ===
    if (this.stage === 'micro_hush') {
      out.dreadOverride = 0.45;
      if (this.stageTimer >= this.hushDuration) {
        this.stage = 'beat4_strike';
        this.stageTimer = 0;
        this.strikeTriggered = false;
      }
      return out;
    }

    // === VISCERAL 0.38s INTACT RAILING SNAP POV (Yang = 1 looking over intact bridge rail!) ===
    if (this.stage === 'beat4_rail_break') {
      out.lockMovement = true;
      out.lockLook = true;
      out.dreadOverride = 1.0;
      out.trackingTear = 0.92;

      if (!this.railBreakStarted) {
        this.railBreakStarted = true;
        this.captureStartPos.copy(camera.position);
        this.strikeStartYaw = camera.rotation.y;
        this.strikeStartPitch = camera.rotation.x;
        hud.setHudVisible(false);
      }

      const p = Math.min(1, this.stageTimer / 0.38);
      const ease = p * p;
      const side = this.contextSide;
      // Visually snap & tumble wooden railing outward right in front of the falling player!
      world.triggerBridgeRailSnap(side, this.captureStartPos.z, p, true);
      // Yank camera violently over the broken edge toward the black canal surface
      camera.position.x = THREE.MathUtils.lerp(this.captureStartPos.x, side * 1.48, ease);
      camera.position.y = THREE.MathUtils.lerp(this.captureStartPos.y, 0.72, ease);
      camera.rotation.x = THREE.MathUtils.lerp(this.strikeStartPitch, -0.78, p);
      camera.rotation.z = -side * p * 0.46 + Math.sin(this.stageTimer * 52) * 0.14;
      flashlight.position.copy(camera.position);

      if (this.stageTimer >= 0.38) {
        this.stage = 'beat4_strike';
        this.stageTimer = 0;
        this.strikeTriggered = false;
      }
      return out;
    }

    // === BEAT 4A: BESPOKE GHOST-SPECIFIC CLOSE-UP STRIKE (1.12s) ===
    if (this.stage === 'beat4_strike') {
      out.lockMovement = true;
      out.lockLook = true;
      out.dreadOverride = 1.0;
      out.trackingTear = 0.85;

      if (!this.strikeTriggered) {
        this.strikeTriggered = true;
        this.strikeStartYaw = camera.rotation.y;
        this.strikeStartPitch = camera.rotation.x;
        if (this.reason !== 'ma_da_rail_break') {
          this.captureStartPos.copy(camera.position);
        }
        hud.setHudVisible(false);
        audio.setSubBassPressure(0);
        audio.restoreHorrorBus();
        audio.playGhostJumpscareStrike(this.archetype);

        // Hide active world ghosts immediately so NO 3D arms/bodies ever clip or double up during strike & POV capture!
        world.roadGhostRig.group.visible = false;
        world.fakeHouse1Grandma.group.visible = false;
        world.fakeHouse2Ghost.group.visible = false;
        world.maDaGroup.visible = false;
        for (let i = 0; i < world.bananaGhosts.length; i++) {
          world.bananaGhosts[i].group.visible = false;
        }

        if (this.customStrikeVideoUrl && this.videoEl) {
          this.videoEl.src = this.customStrikeVideoUrl;
          this.videoEl.currentTime = 0;
          this.videoEl.classList.add('visible');
          void this.videoEl.play().catch(() => undefined);
        } else {
          strikeRig.setArchetype(this.archetype);
          strikeRig.group.visible = true;
        }
      }

      if (!this.customStrikeVideoUrl) {
        const t = this.stageTimer;
        const p = Math.min(1, t / 0.28);

        let dist = THREE.MathUtils.lerp(0.48, 0.27, p);
        let sideOffset = (Math.random() - 0.5) * 0.04;
        let upOffset = (Math.random() - 0.5) * 0.03;

        if (this.archetype === 'ma_da') {
          // MA DA: Lunges up from canal gripping lens & yanking head down!
          const dragP = Math.min(1, t / 0.45);
          camera.rotation.x = THREE.MathUtils.lerp(this.strikeStartPitch, -0.78, dragP);
          camera.rotation.z = Math.sin(t * 44) * 0.16;
          upOffset = THREE.MathUtils.lerp(-0.34, 0.02, p) + (Math.random() - 0.5) * 0.03;
          dist = THREE.MathUtils.lerp(0.45, 0.24, p);
          strikeRig.maDaHands.position.y = THREE.MathUtils.lerp(-0.22, 0.05, p);
          if (this.reason === 'ma_da_rail_break') {
            world.triggerBridgeRailSnap(this.contextSide, this.captureStartPos.z, 1.0, true);
          }
        } else if (this.archetype === 'fake_grandma') {
          // If player was still facing away toward the closed gate (3s timeout), snap-turn them toward Grandma!
          const curFwdX = -Math.sin(this.strikeStartYaw);
          if (this.reason === 'fake_home' && curFwdX < 0.2) {
            const spinP = Math.min(1, t / 0.16);
            const targetYaw = -Math.PI * 0.5;
            const delta = Math.atan2(
              Math.sin(targetYaw - this.strikeStartYaw),
              Math.cos(targetYaw - this.strikeStartYaw)
            );
            camera.rotation.y = this.strikeStartYaw + delta * (spinP * spinP * (3 - 2 * spinP));
          }
          dist = THREE.MathUtils.lerp(0.42, 0.27, p);
          camera.rotation.z = Math.sin(t * 28) * 0.07;
          const headTilt = t < 0.24 ? 0.08 : THREE.MathUtils.lerp(0.08, 0.72, Math.min(1, (t - 0.24) / 0.14));
          strikeRig.mainFace.rotation.z = headTilt;
        } else if (this.archetype === 'banana_ghost') {
          // Whip & lunge strictly matching the banana ghost's real side (`contextSide`: -1 left / +1 right)!
          const side = this.contextSide;
          const whipP = Math.min(1, t / 0.18);
          camera.rotation.y = this.strikeStartYaw + THREE.MathUtils.lerp(0, -side * 0.55, whipP);
          camera.rotation.z = side * 0.18 * whipP + Math.sin(t * 52) * 0.08;
          sideOffset = THREE.MathUtils.lerp(side * 0.38, 0.0, Math.min(1, t / 0.22)) + (Math.random() - 0.5) * 0.04;
          dist = THREE.MathUtils.lerp(0.44, 0.25, p);
        } else if (this.archetype === 'nonla_faceless') {
          // FACELESS GRINNING NON LA: Lunges straight into lens after lifting conical hat — razor-close grin!
          camera.rotation.x = THREE.MathUtils.lerp(this.strikeStartPitch, 0.06, p);
          camera.rotation.z = Math.sin(t * 52) * 0.11;
          dist = THREE.MathUtils.lerp(0.44, 0.22, p);
          upOffset = THREE.MathUtils.lerp(-0.08, 0.02, p);
          const tilt = t < 0.22 ? -0.08 : THREE.MathUtils.lerp(-0.08, 0.26, Math.min(1, (t - 0.22) / 0.18));
          strikeRig.mainFace.rotation.z = tilt;
        } else if (this.archetype === 'nonla') {
          const spinP = Math.min(1, t / 0.18);
          const smoothSpin = spinP * spinP * (3 - 2 * spinP);
          camera.rotation.y = this.strikeStartYaw + Math.PI * smoothSpin;
          camera.rotation.x = THREE.MathUtils.lerp(this.strikeStartPitch, 0.08, spinP);
          camera.rotation.z = Math.sin(t * 48) * 0.09;
          upOffset = THREE.MathUtils.lerp(-0.14, 0.03, p);
          dist = THREE.MathUtils.lerp(0.38, 0.24, p);
        } else if (this.archetype === 'darkness_lure') {
          const whipP = Math.min(1, t / 0.2);
          camera.rotation.y = this.strikeStartYaw + THREE.MathUtils.lerp(0, -0.55, whipP);
          camera.rotation.x = THREE.MathUtils.lerp(this.strikeStartPitch, -0.1, whipP);
          camera.rotation.z = Math.sin(t * 46) * 0.14;
          dist = THREE.MathUtils.lerp(0.46, 0.24, p);
          upOffset = THREE.MathUtils.lerp(-0.1, 0.02, p);
        } else {
          dist = THREE.MathUtils.lerp(0.56, 0.27, Math.min(1, t / 0.4));
          camera.rotation.z = Math.sin(t * 36) * 0.11;
          strikeRig.flankFaces.scale.setScalar(THREE.MathUtils.lerp(1.25, 0.86, Math.min(1, t / 0.4)));
          strikeRig.flankFaces.visible = Math.sin(t * 42) > -0.35;
        }

        this._fwd.set(0, 0, -1).applyQuaternion(camera.quaternion);
        this._right.set(1, 0, 0).applyQuaternion(camera.quaternion);
        this._up.set(0, 1, 0).applyQuaternion(camera.quaternion);

        strikeRig.group.position
          .copy(camera.position)
          .addScaledVector(this._fwd, dist)
          .addScaledVector(this._right, sideOffset)
          .addScaledVector(this._up, upOffset);
        strikeRig.group.lookAt(camera.position);

        if (this.archetype === 'fake_grandma' || this.archetype === 'nonla_faceless') {
          out.flash = Math.sin(t * 48) > 0.72 ? 0.26 : 0.0;
          out.negativeFlash = t > 0.25 && t < 0.34 ? 0.85 : 0.0;
        } else if (this.archetype === 'ma_da') {
          out.negativeFlash = t < 0.08 ? 0.8 : 0.0;
          out.flash = t < 0.2 ? 0.48 : 0.0;
        } else {
          if (t < 0.09) out.negativeFlash = 0.92;
          else if (t < 0.18) out.flash = 0.72;
          else out.flash = Math.sin(t * 54) > 0.38 ? 0.28 : 0.0;
        }
      }

      const strikeDur = this.customStrikeVideoUrl ? 2.4 : 1.12;
      if (this.stageTimer >= strikeDur) {
        strikeRig.group.visible = false;
        this.stopVideo();
        this.stage = 'beat4_pov_capture';
        this.stageTimer = 0;
        this.captureTriggered = false;
      }
      return out;
    }

    // === BEAT 4B: VISCERAL HUMAN FIRST-PERSON POV CAPTURE & BLACKOUT (3.2s — NO TV STATIC!) ===
    if (this.stage === 'beat4_pov_capture') {
      out.lockMovement = true;
      out.lockLook = true;
      out.dreadOverride = 0.9;

      const dur = 3.2;
      const p = Math.min(1, this.stageTimer / dur);

      if (!this.captureTriggered) {
        this.captureTriggered = true;
        this.captureStartYaw = camera.rotation.y;
        this.setupHumanPovCapture(camera, flashlight, world, audio);
      }

      if (this.archetype === 'ma_da') {
        // MA DA: Physically yanked DOWN beneath murky canal water looking UP at bridge planks & broken rail!
        const plunge = Math.min(1, this.stageTimer / 1.35);
        const smoothPlunge = plunge * plunge * (3 - 2 * plunge);
        const isHole = this.reason === 'ma_da_hole';
        const targetX = isHole ? this.captureStartPos.x : this.contextSide * 1.62;
        camera.position.x = THREE.MathUtils.lerp(camera.position.x, targetX, Math.min(1, p * 1.6));
        camera.position.y = THREE.MathUtils.lerp(isHole ? 1.35 : 0.9, -2.2, smoothPlunge);
        camera.position.z = this.captureStartPos.z + Math.sin(this.stageTimer * 5.2) * 0.12;
        camera.rotation.x = THREE.MathUtils.lerp(-0.45, 1.18, Math.min(1, this.stageTimer / 0.8));
        camera.rotation.z = Math.sin(this.stageTimer * 6.5) * 0.28 * (1 - p * 0.5);
        flashlight.intensity = THREE.MathUtils.lerp(42, 4, p);
        flashlight.position.copy(camera.position);

        const underDepth = THREE.MathUtils.clamp((-0.48 - camera.position.y) / 1.1, 0, 1);
        out.submergeTint = underDepth;
        out.eyelidBlackout = THREE.MathUtils.smoothstep(p, 0.52, 1.0);
      } else if (this.archetype === 'fake_grandma') {
        // FAKE GRANDMA: Slammed BACKWARD (-X away from house wall) onto dark tiled yard!
        const fall = Math.min(1, this.stageTimer / 0.65);
        camera.position.y = THREE.MathUtils.lerp(1.62, 0.34, fall * fall);
        camera.position.x = Math.max(3.6, this.captureStartPos.x - fall * 0.75);
        camera.rotation.x = THREE.MathUtils.lerp(0.05, 0.78, fall);
        camera.rotation.z = THREE.MathUtils.lerp(0, 0.78, fall) + Math.sin(this.stageTimer * 4) * 0.04;
        flashlight.intensity = THREE.MathUtils.lerp(35, 0, Math.min(1, p * 1.8));
        out.eyelidBlackout = THREE.MathUtils.smoothstep(p, 0.45, 1.0);
      } else if (this.archetype === 'banana_ghost') {
        // MA BỤI CHUỐI: Pulled low & physically dragged STRAIGHT INTO the ghost's exact banana grove (`this.contextSide`)!
        const fall = Math.min(1, this.stageTimer / 0.55);
        const dragSide = this.contextSide;
        camera.position.y = THREE.MathUtils.lerp(1.55, 0.44, fall);
        camera.position.x = this.captureStartPos.x + dragSide * p * 5.2;
        camera.position.z = this.captureStartPos.z - p * 1.2;
        camera.rotation.x = THREE.MathUtils.lerp(0.1, 0.68, fall);
        camera.rotation.z = dragSide * 0.35 + Math.sin(this.stageTimer * 9.0) * 0.14;
        flashlight.intensity = THREE.MathUtils.lerp(44, 6, p);
        flashlight.position.copy(camera.position);
        out.eyelidBlackout = THREE.MathUtils.smoothstep(p, 0.5, 1.0);
      } else if (this.archetype === 'nonla' || this.archetype === 'nonla_faceless') {
        // MA NÓN LÁ: Slammed onto wet dirt road staring up at ONE towering nón lá silhouette above you!
        const fall = Math.min(1, this.stageTimer / 0.58);
        camera.position.y = THREE.MathUtils.lerp(1.62, 0.3, fall * fall);
        camera.rotation.x = THREE.MathUtils.lerp(0.08, 0.68, fall);
        camera.rotation.z = THREE.MathUtils.lerp(0, -0.42, fall) + Math.sin(this.stageTimer * 3.5) * 0.03;
        flashlight.intensity = THREE.MathUtils.lerp(38, 6, p);
        flashlight.position.copy(camera.position);
        out.eyelidBlackout = THREE.MathUtils.smoothstep(p, 0.48, 1.0);
      } else if (this.archetype === 'darkness_lure') {
        // MA DẮT ĐƯỜNG (Ending 7/7): Staggers off the road embankment down into the pitch-black rice paddy!
        const driftSide = this.captureStartPos.x >= 0 ? -1 : 1;
        const sink = Math.min(1, this.stageTimer / 1.8);
        camera.position.x = this.captureStartPos.x + driftSide * p * 4.4;
        camera.position.z = this.captureStartPos.z - p * 2.4;
        camera.position.y = THREE.MathUtils.lerp(1.58, 0.18, sink * sink);
        camera.rotation.y = this.captureStartYaw + driftSide * p * 0.65;
        camera.rotation.x = THREE.MathUtils.lerp(-0.1, 0.32, sink);
        camera.rotation.z = Math.sin(this.stageTimer * 3.8) * 0.34;
        flashlight.intensity = 0;
        out.eyelidBlackout = THREE.MathUtils.smoothstep(p, 0.45, 1.0);
      } else {
        // MA GIẤU: Knees buckle dizzyingly in thick fog as vision swims & eyelids shut!
        const collapse = Math.min(1, this.stageTimer / 1.6);
        camera.position.y = THREE.MathUtils.lerp(1.62, 0.42, collapse);
        camera.rotation.y = this.captureStartYaw + Math.sin(this.stageTimer * 2.2) * 0.48;
        camera.rotation.x = THREE.MathUtils.lerp(0.0, 0.42, collapse);
        camera.rotation.z = Math.sin(this.stageTimer * 3.4) * 0.42;
        flashlight.intensity = THREE.MathUtils.lerp(36, 2, p);
        flashlight.position.copy(camera.position);
        out.eyelidBlackout = THREE.MathUtils.smoothstep(p, 0.42, 1.0);
      }

      if (this.stageTimer >= dur) {
        this.stage = 'done';
        world.epilogueSilhouette.group.visible = false;
        world.triggerBridgeRailSnap(-1, -220, 0, false);
        onComplete(this.endingType);
      }
      return out;
    }

    return out;
  }

  private setupHumanPovCapture(
    camera: THREE.PerspectiveCamera,
    _flashlight: THREE.SpotLight,
    world: SouthernWorld,
    audio: VHSSpatialAudioEngine
  ): void {
    audio.setSubBassPressure(0.14);

    if (this.archetype === 'ma_da') {
      this.captureStartPos.z = THREE.MathUtils.clamp(this.captureStartPos.z, -250.5, -213.5);
      camera.position.z = this.captureStartPos.z;
      audio.playMaDaSplashGrab(camera.position, true);
    } else if (this.archetype === 'fake_grandma') {
      world.setFakeHouseBlackout(true);
      audio.triggerPlayerStartle(1.0);
    } else if (this.archetype === 'banana_ghost') {
      audio.playBananaSobbing(camera.position, 1.5, true);
      audio.triggerPlayerStartle(1.0);
    } else if (this.archetype === 'nonla' || this.archetype === 'nonla_faceless') {
      this._fwd.set(-Math.sin(camera.rotation.y), 0, -Math.cos(camera.rotation.y));
      world.roadGhostRig.group.visible = false;
      world.epilogueSilhouette.setHorrorForm(this.archetype === 'nonla_faceless');
      world.epilogueSilhouette.playClip('Idle', { forceRestart: true });
      world.epilogueSilhouette.group.scale.set(
        1.0,
        this.archetype === 'nonla_faceless' ? 1.12 : 1.0,
        1.0
      );
      world.epilogueSilhouette.group.visible = true;
      world.epilogueSilhouette.group.position
        .copy(camera.position)
        .addScaledVector(this._fwd, 1.65);
      world.epilogueSilhouette.group.position.y = 0;
      world.epilogueSilhouette.faceCameraY(camera.position);
      audio.triggerPlayerStartle(1.0);
    } else {
      audio.triggerPlayerStartle(0.95);
    }
  }
}
