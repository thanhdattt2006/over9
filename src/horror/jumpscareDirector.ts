import * as THREE from 'three';
import type { DoomReason, EndingType, JumpscareArchetype } from '../game/types';
import type { VHSSpatialAudioEngine } from '../audio/audioEngine';
import type { SouthernWorld } from '../world/southernWorld';
import type { StrikeFaceRig } from '../world/entityMesh';
import type { PhoneHUD } from '../ui/phoneHUD';
import type { AssetManager } from '../assets/assetManager';

type SequenceStage =
  | 'idle'
  | 'beat1_normal_walk'
  | 'beat2_false_safety'
  | 'beat3_micro_hush'
  | 'beat4_strike'
  | 'beat4_pov_capture'
  | 'done';

export interface JumpscareVisualOutput {
  lockMovement: boolean;
  lockLook: boolean;
  trackingTear: number;
  flash: number;
  negativeFlash: number;
  staticSnow: number;
  submergeTint: number;
  eyelidBlackout: number;
  dreadOverride: number | null;
  clockOverride: string | null;
}

/**
 * Pure Human First-Person POV Delayed Jumpscare & Capture Director (v7):
 * - ZERO red phone warning, ZERO frozen red clock, ZERO movement lock before the strike!
 *   Player genuinely keeps walking normally thinking they survived -> THEN gets blindsided!
 * - ZERO camcorder TV static snow or dropped-phone footage!
 *   Replaces aftermath with 5 bespoke visceral Human-POV Capture sequences:
 *     1. ma_da        : Physically dragged OFF bridge DOWN through canal water looking up as planks vanish!
 *     2. fake_grandma : Knocked backward onto dark courtyard tiles as iron gate slams & cackle closes overhead!
 *     3. banana_ghost : Pulled low & dragged sideways deep into the rustling banana thicket looking up at torn leaves!
 *     4. nonla        : Spun 180° & slammed onto wet dirt embankment staring up at towering nón lá silhouette!
 *     5. ma_giau      : Dizzy staggering collapse into dense fog surrounded by circling shadows!
 */
export class DelayedJumpscareDirector {
  private stage: SequenceStage = 'idle';
  private reason: DoomReason = 'zero_flames';
  private archetype: JumpscareArchetype = 'ma_giau';
  private stageTimer = 0;
  private beat3HoldDuration = 0.95;
  private strikeStartYaw = 0;
  private strikeStartPitch = 0;
  private captureStartPos = new THREE.Vector3();
  private captureStartYaw = 0;
  private strikeTriggered = false;
  private captureTriggered = false;
  private readonly videoEl: HTMLVideoElement;
  private customStrikeVideoUrl: string | null = null;

  constructor() {
    this.videoEl = document.getElementById('vhs-video-overlay') as HTMLVideoElement;
  }

  public initFromAssets(assets: AssetManager): void {
    this.customStrikeVideoUrl = assets.getVideoUrl('jumpscare_cut');
  }

  public get active(): boolean {
    return this.stage !== 'idle' && this.stage !== 'done';
  }

  public get endingType(): EndingType {
    switch (this.reason) {
      case 'fake_home':
        return 'fake_home';
      case 'zero_flames':
        return 'lost_loop';
      case 'ma_da_drag':
        return 'ma_da_canal';
      case 'banana_ghost':
        return 'banana_grove';
      case 'total_darkness':
        return 'darkness_lost';
      case 'answered_call':
      case 'turned_back':
      case 'knock_bait':
        return 'answered_call';
    }
  }

  private resolveArchetype(reason: DoomReason): JumpscareArchetype {
    switch (reason) {
      case 'ma_da_drag':
        return 'ma_da';
      case 'fake_home':
        return 'fake_grandma';
      case 'banana_ghost':
        return 'banana_ghost';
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
    strikeRig.group.visible = false;
    world.epilogueSilhouette.group.visible = false;
    world.setFakeHouseBlackout(false);
    this.stopVideo();
  }

  public start(
    reason: DoomReason,
    _camera: THREE.PerspectiveCamera,
    audio: VHSSpatialAudioEngine,
    hud: PhoneHUD
  ): void {
    this.reason = reason;
    this.archetype = this.resolveArchetype(reason);
    this.stage = 'beat1_normal_walk';
    this.stageTimer = 0;
    this.strikeTriggered = false;
    this.captureTriggered = false;
    this.beat3HoldDuration = 0.65 + Math.random() * 0.75;

    // BEAT 1: Sudden natural calm — scary cues vanish, normal rural night returns ("Whew, I'm fine!")
    // For total_darkness (Ma Dắt Đường), player already wandered 6s in pitch blackness — jump straight to Beat 3 hush!
    if (reason === 'total_darkness') {
      this.stage = 'beat3_micro_hush';
      this.beat3HoldDuration = 0.75;
      audio.setNatureSilence(true);
      audio.setSubBassPressure(0.22);
      hud.setPrompt('');
      return;
    }

    audio.silenceAllHorror();
    audio.setSubBassPressure(0);
    audio.setNatureSilence(false);
    hud.setPrompt('');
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
    const out: JumpscareVisualOutput = {
      lockMovement: false,
      lockLook: false,
      trackingTear: 0,
      flash: 0,
      negativeFlash: 0,
      staticSnow: 0,
      submergeTint: 0,
      eyelidBlackout: 0,
      dreadOverride: null,
      clockOverride: null,
    };

    if (this.stage === 'idle' || this.stage === 'done') return out;
    this.stageTimer += dt;

    // === BEAT 1: COMPLETELY NORMAL WALKING (0 -> 2.3s) — ZERO RED PHONE, ZERO WARNING ===
    if (this.stage === 'beat1_normal_walk') {
      out.dreadOverride = 0.08;
      if (this.stageTimer >= 2.3) {
        this.stage = 'beat2_false_safety';
        this.stageTimer = 0;
        this.enterBeat2FalseSafety(hud, audio, world);
      }
      return out;
    }

    // === BEAT 2: FALSE SAFETY — PLAYER KEEPS WALKING NORMALLY (2.3s -> 6.1s) ===
    if (this.stage === 'beat2_false_safety') {
      out.dreadOverride = 0.06;
      if (this.stageTimer >= 3.8) {
        this.stage = 'beat3_micro_hush';
        this.stageTimer = 0;
        this.enterBeat3MicroHush(camera, audio, world);
      }
      return out;
    }

    // === BEAT 3: SPLIT-SECOND DEAD HUSH (0.65s..1.4s) — STILL UNLOCKED, NO RED CLOCK GIVEAWAY! ===
    if (this.stage === 'beat3_micro_hush') {
      out.dreadOverride = 0.22;
      if (this.stageTimer >= this.beat3HoldDuration) {
        this.stage = 'beat4_strike';
        this.stageTimer = 0;
        this.strikeTriggered = false;
      }
      return out;
    }

    // === BEAT 4A: BESPOKE GHOST-SPECIFIC CLOSE-UP STRIKE (1.15s) ===
    if (this.stage === 'beat4_strike') {
      out.lockMovement = true;
      out.lockLook = true;
      out.dreadOverride = 1.0;
      out.trackingTear = 0.85;

      if (!this.strikeTriggered) {
        this.strikeTriggered = true;
        this.strikeStartYaw = camera.rotation.y;
        this.strikeStartPitch = camera.rotation.x;
        this.captureStartPos.copy(camera.position);
        hud.setHudVisible(false);
        audio.setSubBassPressure(0);
        audio.restoreHorrorBus();
        audio.playGhostJumpscareStrike(this.archetype);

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
          // MA DA: Lunges up from water grabbing ankles & yanking head down!
          const dragP = Math.min(1, t / 0.45);
          camera.rotation.x = THREE.MathUtils.lerp(this.strikeStartPitch, -0.78, dragP);
          camera.rotation.z = Math.sin(t * 44) * 0.16;
          upOffset = THREE.MathUtils.lerp(-0.34, 0.02, p) + (Math.random() - 0.5) * 0.03;
          dist = THREE.MathUtils.lerp(0.45, 0.24, p);
          strikeRig.maDaHands.position.y = THREE.MathUtils.lerp(-0.22, 0.05, p);
        } else if (this.archetype === 'fake_grandma') {
          dist = THREE.MathUtils.lerp(0.42, 0.28, p);
          camera.rotation.z = Math.sin(t * 28) * 0.06;
          const headTilt = t < 0.26 ? 0.08 : THREE.MathUtils.lerp(0.08, 0.72, Math.min(1, (t - 0.26) / 0.14));
          strikeRig.mainFace.rotation.z = headTilt;
        } else if (this.archetype === 'banana_ghost') {
          const whipP = Math.min(1, t / 0.18);
          camera.rotation.y = this.strikeStartYaw + THREE.MathUtils.lerp(0, 0.68, whipP);
          camera.rotation.z = -0.18 * whipP + Math.sin(t * 52) * 0.08;
          sideOffset = THREE.MathUtils.lerp(0.44, 0.0, Math.min(1, t / 0.22)) + (Math.random() - 0.5) * 0.04;
          dist = THREE.MathUtils.lerp(0.44, 0.25, p);
        } else if (this.archetype === 'nonla') {
          const spinP = Math.min(1, t / 0.18);
          const smoothSpin = spinP * spinP * (3 - 2 * spinP);
          camera.rotation.y = this.strikeStartYaw + Math.PI * smoothSpin;
          camera.rotation.x = THREE.MathUtils.lerp(this.strikeStartPitch, 0.08, spinP);
          camera.rotation.z = Math.sin(t * 48) * 0.09;
          upOffset = THREE.MathUtils.lerp(-0.14, 0.03, p);
          dist = THREE.MathUtils.lerp(0.38, 0.24, p);
        } else if (this.archetype === 'darkness_lure') {
          // MA DẮT ĐƯỜNG (7/7): Yanked abruptly toward the lantern face lunging out of pitch darkness!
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

        const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
        const right = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
        const up = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion);

        strikeRig.group.position
          .copy(camera.position)
          .addScaledVector(forward, dist)
          .addScaledVector(right, sideOffset)
          .addScaledVector(up, upOffset);
        strikeRig.group.lookAt(camera.position);

        if (this.archetype === 'fake_grandma') {
          out.flash = Math.sin(t * 48) > 0.1 ? 0.62 : 0.05;
          out.negativeFlash = t > 0.25 && t < 0.34 ? 0.88 : 0.0;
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

    // === BEAT 4B: VISCERAL HUMAN FIRST-PERSON POV CAPTURE & BLACKOUT (3.3s — NO TV STATIC!) ===
    if (this.stage === 'beat4_pov_capture') {
      out.lockMovement = true;
      out.lockLook = true;
      out.dreadOverride = 0.9;

      const dur = 3.3;
      const p = Math.min(1, this.stageTimer / dur);

      if (!this.captureTriggered) {
        this.captureTriggered = true;
        this.captureStartYaw = camera.rotation.y;
        this.setupHumanPovCapture(camera, flashlight, world, audio);
      }

      if (this.archetype === 'ma_da') {
        // MA DA: Physically yanked OFF the bridge DOWN deep beneath murky canal water looking UP at bridge planks!
        const plunge = Math.min(1, this.stageTimer / 1.45);
        const smoothPlunge = plunge * plunge * (3 - 2 * plunge);
        const sidePull = this.captureStartPos.x >= 0 ? 1.55 : -1.55;
        camera.position.x = THREE.MathUtils.lerp(this.captureStartPos.x, sidePull, Math.min(1, p * 1.4));
        camera.position.y = THREE.MathUtils.lerp(1.55, -2.15, smoothPlunge);
        camera.position.z = this.captureStartPos.z + Math.sin(this.stageTimer * 5.2) * 0.12;
        // Desperate upward gaze watching wooden bridge planks & moon vanish above the water!
        camera.rotation.x = THREE.MathUtils.lerp(-0.45, 1.18, Math.min(1, this.stageTimer / 0.85));
        camera.rotation.z = Math.sin(this.stageTimer * 6.5) * 0.28 * (1 - p * 0.5);
        flashlight.intensity = THREE.MathUtils.lerp(42, 4, p);
        flashlight.position.copy(camera.position);

        // Murky green-black underwater tint kicks in the exact instant head breaks y < -0.52!
        const underDepth = THREE.MathUtils.clamp((-0.48 - camera.position.y) / 1.1, 0, 1);
        out.submergeTint = underDepth;
        out.eyelidBlackout = THREE.MathUtils.smoothstep(p, 0.52, 1.0);
      } else if (this.archetype === 'fake_grandma') {
        // FAKE GRANDMA: Slammed backward onto dark tiled yard as iron gate shuts & shadow looms overhead!
        const fall = Math.min(1, this.stageTimer / 0.65);
        camera.position.y = THREE.MathUtils.lerp(1.62, 0.34, fall * fall);
        camera.position.x = this.captureStartPos.x + fall * 0.85;
        camera.rotation.x = THREE.MathUtils.lerp(0.05, 0.78, fall);
        camera.rotation.z = THREE.MathUtils.lerp(0, 0.78, fall) + Math.sin(this.stageTimer * 4) * 0.04;
        flashlight.intensity = THREE.MathUtils.lerp(35, 0, Math.min(1, p * 1.8));
        out.eyelidBlackout = THREE.MathUtils.smoothstep(p, 0.45, 1.0);
      } else if (this.archetype === 'banana_ghost') {
        // MA BỤI CHUỐI: Pulled low & physically dragged sideways deep into the dense banana grove!
        const fall = Math.min(1, this.stageTimer / 0.55);
        const dragSide = this.captureStartPos.x <= 0 ? -1 : 1;
        camera.position.y = THREE.MathUtils.lerp(1.55, 0.44, fall);
        camera.position.x = this.captureStartPos.x + dragSide * p * 5.2;
        camera.position.z = this.captureStartPos.z - p * 1.2;
        // Looking up through overhead swaying tattered banana leaves rushing past your face!
        camera.rotation.x = THREE.MathUtils.lerp(0.1, 0.68, fall);
        camera.rotation.z = dragSide * 0.35 + Math.sin(this.stageTimer * 9.0) * 0.14;
        flashlight.intensity = THREE.MathUtils.lerp(44, 6, p);
        flashlight.position.copy(camera.position);
        out.eyelidBlackout = THREE.MathUtils.smoothstep(p, 0.5, 1.0);
      } else if (this.archetype === 'nonla') {
        // MA NÓN LÁ: Slammed onto wet dirt embankment staring up at clouds & towering nón lá silhouette above you!
        const fall = Math.min(1, this.stageTimer / 0.58);
        camera.position.y = THREE.MathUtils.lerp(1.62, 0.28, fall * fall);
        camera.rotation.x = THREE.MathUtils.lerp(0.08, 0.88, fall);
        camera.rotation.z = THREE.MathUtils.lerp(0, -0.52, fall) + Math.sin(this.stageTimer * 3.5) * 0.03;
        flashlight.intensity = THREE.MathUtils.lerp(38, 5, p);
        flashlight.position.copy(camera.position);
        out.eyelidBlackout = THREE.MathUtils.smoothstep(p, 0.48, 1.0);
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
        onComplete(this.endingType);
      }
      return out;
    }

    return out;
  }

  private enterBeat2FalseSafety(hud: PhoneHUD, audio: VHSSpatialAudioEngine, world: SouthernWorld): void {
    // Calm unaccented message from "Ngoại" with normal 4G bars so player truly believes they're safe!
    audio.playPhoneBuzz(false);
    if (this.reason === 'fake_home') {
      hud.setSignalAndBattery(3, 21);
      hud.pushMessage({
        id: 'relief_fake_home',
        sender: 'Ngoại',
        text: 'vo dong cua di con ngoai dong lanh lam',
        timeLabel: '21:14',
        isFake: false,
        signalLabel: '▮▮▮▯ 4G',
      });
    } else if (this.reason === 'ma_da_drag') {
      hud.setSignalAndBattery(2, 18);
      hud.pushMessage({
        id: 'relief_mada',
        sender: 'Ngoại',
        text: 'hu hon con suyt hut chan tren cau ha rang buoc len bo di tiep ve nha nha con',
        timeLabel: '21:13',
        isFake: false,
        signalLabel: '▮▮▯▯ 4G',
      });
    } else if (this.reason === 'banana_ghost') {
      hud.setSignalAndBattery(2, 19);
      hud.pushMessage({
        id: 'relief_banana',
        sender: 'Ngoại',
        text: 'tieng khoc im roi ha con rang di qua khuc bui chuoi la toi tiem tap hoa roi',
        timeLabel: '21:15',
        isFake: false,
        signalLabel: '▮▮▯▯ 4G',
      });
    } else if (this.reason === 'zero_flames') {
      world.corruptMilestoneSign(false);
      hud.setSignalAndBattery(3, 19);
      hud.pushMessage({
        id: 'relief_loop',
        sender: 'Ngoại',
        text: 'sap toi nha roi do con rang di them chut nua',
        timeLabel: '21:15',
        isFake: false,
        signalLabel: '▮▮▮▯ 4G',
      });
    } else {
      hud.setSignalAndBattery(3, 20);
      hud.pushMessage({
        id: 'relief_generic',
        sender: 'Ngoại',
        text: 'on roi con oi cu di binh tinh ve nha nha',
        timeLabel: '21:14',
        isFake: false,
        signalLabel: '▮▮▮▯ 4G',
      });
    }
  }

  private enterBeat3MicroHush(
    camera: THREE.PerspectiveCamera,
    audio: VHSSpatialAudioEngine,
    world: SouthernWorld
  ): void {
    // Split-second eerie hush right before strike — NO red phone / NO red clock giveaway!
    audio.setNatureSilence(true);
    audio.setSubBassPressure(0.2);

    const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
    if (this.reason === 'fake_home') {
      world.setFakeHouseBlackout(true);
      audio.playFlashlightClick();
    } else if (this.reason === 'ma_da_drag') {
      audio.playMaDaSplashGrab(camera.position, false);
    } else if (this.reason === 'banana_ghost') {
      audio.playBananaSobbing(camera.position, 1.35, true);
    } else {
      audio.playEerieWhisper(camera.position, fwd, -1, false);
    }
  }

  private setupHumanPovCapture(
    camera: THREE.PerspectiveCamera,
    _flashlight: THREE.SpotLight,
    world: SouthernWorld,
    audio: VHSSpatialAudioEngine
  ): void {
    audio.setSubBassPressure(0.14);

    if (this.archetype === 'ma_da') {
      // Anchor right at canal bridge edge so plunging down goes physically beneath the wooden planks!
      this.captureStartPos.z = THREE.MathUtils.clamp(this.captureStartPos.z, -249, -215);
      camera.position.z = this.captureStartPos.z;
      audio.playMaDaSplashGrab(camera.position, true);
    } else if (this.archetype === 'fake_grandma') {
      world.setFakeHouseBlackout(true);
      audio.playIronGateCreak(camera.position);
      audio.triggerPlayerStartle(1.0);
    } else if (this.archetype === 'banana_ghost') {
      audio.playBananaSobbing(camera.position, 1.5, true);
      audio.triggerPlayerStartle(1.0);
    } else if (this.archetype === 'nonla') {
      // Position looming silhouette right above fallen player's feet looking down!
      const fwd = new THREE.Vector3(-Math.sin(camera.rotation.y), 0, -Math.cos(camera.rotation.y));
      world.epilogueSilhouette.group.visible = true;
      world.epilogueSilhouette.group.position
        .copy(camera.position)
        .addScaledVector(fwd, 1.55);
      world.epilogueSilhouette.group.position.y = 0;
      audio.triggerPlayerStartle(1.0);
    } else {
      audio.triggerPlayerStartle(0.95);
    }
  }
}
