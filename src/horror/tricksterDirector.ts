import * as THREE from 'three';
import { formatHorrorClock, type DoomReason } from '../game/types';
import type { SouthernWorld } from '../world/southernWorld';
import type { PaddyStalkerSystem } from '../world/paddyStalker';
import type { VHSSpatialAudioEngine } from '../audio/audioEngine';
import type { PhoneHUD } from '../ui/phoneHUD';
import type { LighterSpiritHint } from '../render/lighterRig';

export interface TricksterUpdateResult {
  dread: number;
  chill: number;
  trackingTear: number;
  fogDensity: number;
  processionProgress: number;
  cameraPitchKick: number;
  cameraShake: number;
  clockText: string;
  phoneClockText: string;
  clockGlitched: boolean;
  signalBars: number;
  incomingFakeCall: boolean;
  doomTriggered: DoomReason | null;
  trueEndingTriggered: boolean;
  activePromptLabel: string;
  activePromptBait: boolean;
  activePromptAction: (() => void) | null;
  spiritHint: LighterSpiritHint;
}

const WALK_BACK_REMINDERS = [
  'Ngoại dặn quá 9 giờ phải về liền rồi... giờ trễ lắm rồi, đi thẳng về nhà thôi.',
  'Tụi bạn cũng sắp dọn về, quay lại hồi Ngoại la chết.',
  'Trễ quá rồi, không quay lại quán nữa — đi thẳng về nhà Ngoại thôi.',
];

/**
 * Show-Don't-Tell Folklore & Trickster AI Director (v5 — 720m 7-Biome Southern Vietnam Route):
 * - Free 360° Opening Café Zone (`z > -12`) + gentle Grandma reminder when walking backwards (`z > +6.2`)
 * - Coconut Grove Falling-Coconut Reflex Traps (baiting Rule 1 turn-around!)
 * - 2-Hazard Ma Da Canal Bridge:
 *     (A) Sprinting over cracked/gapped bridge planks -> Ma Da ankle grab!
 *     (B) Peering down at dark water near broken railings -> 1.3s Ma Da surge startle -> +2.0s linger = dragged under!
 * - Delayed Moonrise ONLY after crossing the canal (`z < -252`) into the 16-tomb Mekong Cemetery
 * - Ma Bụi Chuối sobbing + leaf shaking inside dense banana groves
 * - Streetlamp Haunts, Fake Zalo Call, 6-House Hamlet & Walkable True House Finale
 */
export class TricksterDirector {
  public yangFlames = 3;
  public rulesBroken = 0;
  public elapsedSec = 0;

  private dread = 0.12;
  private trackingTear = 0;
  private maGiauActive = false;
  private maGiauTimer = 0;
  private maGiauCooldown = 0;
  private idleTimer = 0;
  private lookBackTimer = 0;
  private behindHauntTimer = 0;
  private baitCallTimer = 0;
  private baitCallPromptText = '';
  private baitCallIsBanana = false;
  private bananaStareTimer = 0;
  private answeredCallsCount = 0;
  private canalStareTimer = 0;
  private mieuLingerTimer = 0;
  private ruleViolationCooldown = 0;

  // Opening Café walk-back reminder state
  private walkBackReminderCooldown = 0;
  private walkBackReminderIdx = 0;

  // Delayed Moonrise state (0 until crossing z < -252!)
  private moonRiseStarted = false;
  private moonVisibility = 0;

  // Ma Da Bridge Hazard states
  private bridgeCrackCooldown = 0;
  private bridgeCrackHits = 0;
  private maDaRailStareTimer = 0;
  private maDaStartled = false;
  private maDaLingerAfterStartle = 0;
  private maDaActiveSide: -1 | 1 = -1;
  private maDaActiveZ = -228;
  private maDaRiseProgress = 0;

  // Story & Biome beats across 720m
  private sentIntroSms = false;
  private triggeredSlippers1 = false;
  private triggeredMamCungPenalty = false;
  private triggeredParallelRustle1 = false;
  private triggeredLamp1Haunt = false;
  private triggeredCoconut1 = false;
  private triggeredLamp2Haunt = false;
  private triggeredCoconut2 = false;
  private triggeredBridgeCreakSplash = false;
  private sentFakeSms1 = false;
  private triggeredBridgeGhostWhisper = false;
  private triggeredLamp3Domino = false;
  private triggeredLamp4Domino = false;
  private triggeredBananaGhost1 = false;
  private triggeredBananaPass1 = false;
  private triggeredLamp5Haunt = false;
  private triggeredBananaGhost2 = false;
  private triggeredBananaPass2 = false;
  private choTruState: 'pending' | 'active' | 'done' = 'pending';
  private choTruTimer = 0;
  private choTruViolated = false;
  private triggeredLamp6Domino = false;
  private fakeRingState: 'pending' | 'ringing' | 'done' = 'pending';
  private fakeRingTimer = 0;
  private fakeRingPulse = 0;
  private sentRealHouseHintSms = false;
  private triggeredLamp7Haunt = false;
  private sentFakeHouseSms = false;
  private triggeredFakeHouse1Taunt = false;
  private triggeredFakeHouse2Taunt = false;
  private playedTrueBark = false;
  private trueGateOpened = false;
  private trueFrontDoorOpened = false;
  private knockTestState: 'pending' | 'knocking' | 'done' = 'pending';
  private knockTestTimer = 0;
  private queuedDoom: DoomReason | null = null;
  private queuedTrueEnding = false;
  private choTruGustSent = false;
  private maDaGustSent = false;
  private darknessTimer = 0;
  private darknessLureWhispered = false;
  private readonly _spiritHint: LighterSpiritHint = {
    active: false,
    worldPos: new THREE.Vector3(),
    intensity: 0,
    coldBlue: 0,
    gustBlowOut: false,
  };

  public reset(world: SouthernWorld, hud: PhoneHUD, initialFlames = 3): void {
    this.yangFlames = THREE.MathUtils.clamp(Math.round(initialFlames), 1, 3);
    this.rulesBroken = 0;
    this.elapsedSec = 0;
    this.dread = 0.12;
    this.trackingTear = 0;
    this.maGiauActive = false;
    this.maGiauTimer = 0;
    this.maGiauCooldown = 0;
    this.idleTimer = 0;
    this.lookBackTimer = 0;
    this.behindHauntTimer = 0;
    this.baitCallTimer = 0;
    this.baitCallPromptText = '';
    this.baitCallIsBanana = false;
    this.bananaStareTimer = 0;
    this.answeredCallsCount = 0;
    this.canalStareTimer = 0;
    this.mieuLingerTimer = 0;
    this.ruleViolationCooldown = 0;
    this.darknessTimer = 0;
    this.darknessLureWhispered = false;

    this.walkBackReminderCooldown = 0;
    this.walkBackReminderIdx = 0;
    this.moonRiseStarted = false;
    this.moonVisibility = 0;

    this.bridgeCrackCooldown = 0;
    this.bridgeCrackHits = 0;
    this.maDaRailStareTimer = 0;
    this.maDaStartled = false;
    this.maDaLingerAfterStartle = 0;
    this.maDaRiseProgress = 0;

    this.sentIntroSms = false;
    this.triggeredSlippers1 = false;
    this.triggeredMamCungPenalty = false;
    this.triggeredParallelRustle1 = false;
    this.triggeredLamp1Haunt = false;
    this.triggeredCoconut1 = false;
    this.triggeredLamp2Haunt = false;
    this.triggeredCoconut2 = false;
    this.triggeredBridgeCreakSplash = false;
    this.sentFakeSms1 = false;
    this.triggeredBridgeGhostWhisper = false;
    this.triggeredLamp3Domino = false;
    this.triggeredLamp4Domino = false;
    this.triggeredBananaGhost1 = false;
    this.triggeredBananaPass1 = false;
    this.triggeredLamp5Haunt = false;
    this.triggeredBananaGhost2 = false;
    this.triggeredBananaPass2 = false;
    this.choTruState = 'pending';
    this.choTruTimer = 0;
    this.choTruViolated = false;
    this.triggeredLamp6Domino = false;
    this.fakeRingState = 'pending';
    this.fakeRingTimer = 0;
    this.fakeRingPulse = 0;
    this.sentRealHouseHintSms = false;
    this.triggeredLamp7Haunt = false;
    this.sentFakeHouseSms = false;
    this.triggeredFakeHouse1Taunt = false;
    this.triggeredFakeHouse2Taunt = false;
    this.playedTrueBark = false;
    this.trueGateOpened = false;
    this.trueFrontDoorOpened = false;
    this.knockTestState = 'pending';
    this.knockTestTimer = 0;
    this.queuedDoom = null;
    this.queuedTrueEnding = false;
    this.choTruGustSent = false;
    this.maDaGustSent = false;
    this._spiritHint.active = false;
    this._spiritHint.intensity = 0;
    this._spiritHint.coldBlue = 0;
    this._spiritHint.gustBlowOut = false;

    world.resetAllLamps();
    world.resetDynamicProps();
    world.corruptMilestoneSign(false);
    world.closeTrueGate();
    world.closeTrueFrontDoor();
    world.baitItemMesh.visible = true;
    world.interactables.forEach((it) => {
      it.consumed = false;
    });
    (world.canalFaceMesh.material as THREE.MeshBasicMaterial).opacity = 0;
    hud.setRulesCorrupted(false);
  }

  private extinguishFlame(
    whisperCue: string,
    audio: VHSSpatialAudioEngine,
    hud: PhoneHUD,
    forceDoomIfZero: DoomReason = 'zero_flames'
  ): DoomReason | null {
    if (this.ruleViolationCooldown > 0) return null;
    this.ruleViolationCooldown = 2.6;
    this.rulesBroken++;
    this.yangFlames = Math.max(0, this.yangFlames - 1);
    this.trackingTear = 0.9;
    this.dread = Math.min(1, this.dread + 0.25);

    audio.playFlameExtinguish();
    if (whisperCue) {
      hud.showSubtitle(whisperCue, 2.8, true);
    }

    if (this.yangFlames <= 2) {
      hud.setRulesCorrupted(true);
    }

    if (this.yangFlames <= 0) {
      return forceDoomIfZero;
    }
    return null;
  }

  public update(
    dt: number,
    playerPos: THREE.Vector3,
    cameraYaw: number,
    cameraPitch: number,
    playerSpeed: number,
    flashlightOn: boolean,
    hasAnyPersonalLight: boolean,
    phoneOpen: boolean,
    world: SouthernWorld,
    stalker: PaddyStalkerSystem,
    audio: VHSSpatialAudioEngine,
    hud: PhoneHUD
  ): TricksterUpdateResult {
    this.elapsedSec += dt;
    this.trackingTear = Math.max(0, this.trackingTear - dt * 0.9);
    this.ruleViolationCooldown = Math.max(0, this.ruleViolationCooldown - dt);
    this.maGiauCooldown = Math.max(0, this.maGiauCooldown - dt);
    this.behindHauntTimer = Math.max(0, this.behindHauntTimer - dt);
    this.baitCallTimer = Math.max(0, this.baitCallTimer - dt);
    this.walkBackReminderCooldown = Math.max(0, this.walkBackReminderCooldown - dt);
    this.bridgeCrackCooldown = Math.max(0, this.bridgeCrackCooldown - dt);

    const z = playerPos.z;
    const x = playerPos.x;
    const forward = new THREE.Vector3(-Math.sin(cameraYaw), 0, -Math.cos(cameraYaw)).normalize();

    let doomTriggered: DoomReason | null = this.queuedDoom;
    let trueEndingTriggered = this.queuedTrueEnding;
    this.queuedDoom = null;
    this.queuedTrueEnding = false;
    this.choTruGustSent = false;
    this.maDaGustSent = false;
    this._spiritHint.active = false;
    this._spiritHint.intensity = 0;
    this._spiritHint.coldBlue = 0;
    this._spiritHint.gustBlowOut = false;

    let cameraPitchKick = 0;
    let cameraShake = 0;

    const progress = THREE.MathUtils.clamp(-z / 674, 0, 1);
    const inCafeSafeZone = z > -12;
    const targetDread = inCafeSafeZone
      ? 0.08
      : THREE.MathUtils.clamp(
          0.14 + progress * 0.44 + (3 - this.yangFlames) * 0.2 + (this.maGiauActive ? 0.2 : 0),
          0.12,
          0.96
        );
    this.dread = THREE.MathUtils.lerp(this.dread, targetDread, dt * 1.4);
    const chill = this.yangFlames === 3 ? 0 : this.yangFlames === 2 ? 0.42 : 0.85;

    // Realistic rural signal pockets across 720m
    let signalBars = z > -24 ? 3 : z > -550 ? 0 : z > -585 ? 2 : z > -650 ? 0 : 2;
    if (this.maGiauActive || this.fakeRingState === 'ringing') signalBars = 0;

    // Fast-ticking 5x horror clock (5 in-game seconds = 1 real second, smoothly +1s every 0.2s real time!).
    // During active Ma Giấu (max 15s), briefly flickers to 21:09:00 then resumes ticking normally.
    const liveClock = formatHorrorClock(this.elapsedSec);
    const glitchFlicker = this.maGiauActive && Math.sin(this.elapsedSec * 7.5) > 0.25;
    const clockGlitched = this.maGiauActive;
    const clockText = glitchFlicker ? '21:09:00' : liveClock.full;
    const phoneClockText = glitchFlicker ? '21:09' : liveClock.short;

    // === CHẶNG 0: QUÁN CÀ PHÊ MỞ ĐẦU — FREE 360° LOOK + WALK-BACK REMINDER ===
    if (z > 6.1 && this.walkBackReminderCooldown <= 0) {
      this.walkBackReminderCooldown = 4.2;
      const line = WALK_BACK_REMINDERS[this.walkBackReminderIdx % WALK_BACK_REMINDERS.length];
      this.walkBackReminderIdx++;
      hud.showSubtitle(line, 3.4, false);
    }

    // Real Ngoại intro check-in message (100% UNACCENTED like an authentic Mekong grandmother!)
    if (!this.sentIntroSms && (z < -6 || this.elapsedSec > 8.5)) {
      this.sentIntroSms = true;
      audio.playPhoneBuzz(false);
      hud.pushMessage({
        id: 'intro_real',
        sender: 'Ngoại',
        text: 'con roi quan chua di thang ve lien nha ngoai mo san den vang trong nha cho',
        timeLabel: '21:07',
        isFake: false,
        signalLabel: '▮▮▮▯ 4G',
      });
    }

    // === CHẶNG 1: ĐỒNG LÚA MỞ, MÂM CÚNG & ĐÈN #1 (z = 0 .. -115) ===
    if (!this.triggeredSlippers1 && z < -38) {
      this.triggeredSlippers1 = true;
      this.behindHauntTimer = 7.0;
      audio.playSlipperChaseBehind(playerPos, forward);
      audio.triggerPlayerStartle(0.55);
      this.baitCallTimer = 5.2;
      this.baitCallIsBanana = false;
      this.baitCallPromptText = '[E] "Ai đi sau vậy?"';
    }

    const distMam = Math.hypot(x - world.mamCungPos.x, z - world.mamCungPos.z);
    if (!this.triggeredMamCungPenalty && distMam < 1.05) {
      this.triggeredMamCungPenalty = true;
      this.behindHauntTimer = 6.5;
      audio.playPebbleBehind(playerPos, forward, 1);
      doomTriggered = this.extinguishFlame('Vai lạnh buốt...', audio, hud) ?? doomTriggered;
    }

    if (!this.triggeredParallelRustle1 && z < -68) {
      this.triggeredParallelRustle1 = true;
      stalker.triggerParallelRustle(-1, 7.5);
      audio.playRiceSplash(new THREE.Vector3(-4.5, 0.2, z - 2));
      hud.showSubtitle('Có thứ gì đang lội trong ruộng lúa...', 3.0, true);
    }

    // Haunted pole (-102): normal warm light from afar -> close-range (< 10.5m) non-lethal ghost flicker scare -> restores normal!
    if (!this.triggeredLamp1Haunt && z < -91.5 && z > -104) {
      this.triggeredLamp1Haunt = true;
      const idx = world.getLampIndexByZ(-102);
      if (idx >= 0) {
        world.triggerLampGhostBurst(idx);
        audio.playLampGhostScare(world.streetlamps[idx].pos);
      }
      audio.triggerPlayerStartle(0.88);
      cameraShake = Math.max(cameraShake, 0.45);
      this.trackingTear = Math.max(this.trackingTear, 0.56);
    }

    // === CHẶNG 2: BÃI / VƯỜN DỪA RẬM RẠP — FALLING COCONUT REFLEX TRAPS & MA VƯỜN DỪA ===
    if (!this.triggeredCoconut1 && z < -148) {
      this.triggeredCoconut1 = true;
      const dropX = THREE.MathUtils.clamp(x + 0.65, -1.3, 1.3);
      const dropZ = z + 2.1;
      world.triggerCoconutDrop(0, dropX, dropZ);
      audio.playCoconutDrop(new THREE.Vector3(dropX, 0.3, dropZ));
      audio.triggerPlayerStartle(0.85);
      cameraShake = Math.max(cameraShake, 0.42);
      // Immediately follow the sudden coconut thud with footsteps behind neck to bait a reflex turn-around!
      this.behindHauntTimer = 6.5;
      audio.playSlipperChaseBehind(playerPos, forward);
    }

    // Haunted pole (-168): normal warm light -> close-range (< 10.5m) non-lethal ghost flicker scare -> restores normal!
    if (!this.triggeredLamp2Haunt && z < -157.5 && z > -170) {
      this.triggeredLamp2Haunt = true;
      const idx = world.getLampIndexByZ(-168);
      if (idx >= 0) {
        world.triggerLampGhostBurst(idx);
        audio.playLampGhostScare(world.streetlamps[idx].pos);
      }
      audio.triggerPlayerStartle(0.88);
      cameraShake = Math.max(cameraShake, 0.45);
      this.trackingTear = Math.max(this.trackingTear, 0.56);
    }

    if (!this.triggeredCoconut2 && z < -186) {
      this.triggeredCoconut2 = true;
      const dropX = THREE.MathUtils.clamp(x - 0.65, -1.3, 1.3);
      const dropZ = z + 1.9;
      world.triggerCoconutDrop(1, dropX, dropZ);
      audio.playCoconutDrop(new THREE.Vector3(dropX, 0.3, dropZ));
      audio.triggerPlayerStartle(0.8);
      cameraShake = Math.max(cameraShake, 0.38);
      this.behindHauntTimer = 6.0;
      audio.playEerieWhisper(playerPos, forward, -1, false);
    }

    // === CHẶNG 3: CẦU KÊNH 4 (36m) — MA DA CRACKED PLANK SPRINT TRAP & 2-STAGE BROKEN RAILING TRAP! ===
    const onBridge = world.isOnWoodenBridge(x, z);
    if (!this.triggeredBridgeCreakSplash && z < -219) {
      this.triggeredBridgeCreakSplash = true;
      audio.playRiceSplash(new THREE.Vector3(1.8, -0.5, -225));
    }

    // Hazard A: Sprinting blindly across either cracked/gapped plank section -> Ma Da ankle grab!
    if (onBridge && this.bridgeCrackCooldown <= 0 && playerSpeed > 2.2) {
      for (const crack of world.bridgeCrackZones) {
        if (x >= crack.minX && x <= crack.maxX && z >= crack.minZ && z <= crack.maxZ) {
          this.bridgeCrackCooldown = 3.5;
          this.bridgeCrackHits++;
          cameraPitchKick = -0.52;
          cameraShake = Math.max(cameraShake, 0.85);
          this.trackingTear = Math.max(this.trackingTear, 0.9);
          audio.playMaDaSplashGrab(new THREE.Vector3(x, -0.45, z), true);
          audio.triggerPlayerStartle(1.0);

          if (this.bridgeCrackHits >= 2 || this.yangFlames <= 1) {
            doomTriggered = 'ma_da_drag';
          } else {
            doomTriggered =
              this.extinguishFlame('Có bàn tay lạnh ngắt dưới khe cầu túm cổ chân!', audio, hud, 'ma_da_drag') ??
              doomTriggered;
          }
          break;
        }
      }
    }

    // Hazard B: Standing beside a BROKEN railing section & peering down at dark water!
    // 1.3s -> Ma Da surges up to startle! Linger +2.0s more -> Ma Da grabs ankle & drags player under!
    let activeBrokenRail: { side: -1 | 1; z: number } | null = null;
    if (onBridge) {
      for (const rz of world.brokenRailZones) {
        if (x >= rz.minX && x <= rz.maxX && z >= rz.minZ && z <= rz.maxZ) {
          activeBrokenRail = { side: rz.side, z };
          break;
        }
      }
    }

    const canalMat = world.canalFaceMesh.material as THREE.MeshBasicMaterial;
    if (activeBrokenRail && cameraPitch < -0.34) {
      this.maDaActiveSide = activeBrokenRail.side;
      this.maDaActiveZ = z - 0.25;
      world.canalFaceMesh.position.set(activeBrokenRail.side * 1.65, -0.5, z - 0.6);

      if (!this.maDaStartled) {
        this.maDaRailStareTimer += dt;
        canalMat.opacity = Math.min(0.88, this.maDaRailStareTimer * 0.72);
        this.trackingTear = Math.max(this.trackingTear, 0.34);

        if (this.maDaRailStareTimer >= 1.3) {
          // STAGE 1 CLIMAX: Ma Da surges up right beside the broken railing!
          this.maDaStartled = true;
          this.maDaLingerAfterStartle = 0;
          this.maDaRiseProgress = 1.0;
          this.trackingTear = 0.9;
          cameraShake = Math.max(cameraShake, 0.9);
          audio.playMaDaSplashGrab(
            new THREE.Vector3(this.maDaActiveSide * 1.4, 0.2, this.maDaActiveZ),
            false
          );
          audio.triggerPlayerStartle(0.95);
          hud.showSubtitle('Nó ngoi lên sát mép cầu!', 2.2, true);
        }
      } else {
        // STAGE 2: 2.0-SECOND GRACE WINDOW — lingering 2 more seconds triggers ankle drag capture!
        this.maDaLingerAfterStartle += dt;
        this.maDaRiseProgress = Math.min(1.0, this.maDaRiseProgress + dt * 4.0);
        this.trackingTear = Math.max(this.trackingTear, 0.52 + this.maDaLingerAfterStartle * 0.22);
        cameraShake = Math.max(cameraShake, 0.28 + this.maDaLingerAfterStartle * 0.2);

        if (this.maDaLingerAfterStartle >= 2.0) {
          cameraPitchKick = -0.68;
          audio.playMaDaSplashGrab(new THREE.Vector3(x, -0.4, z), true);
          doomTriggered = 'ma_da_drag';
        }
      }
      world.setMaDaSurge(this.maDaActiveSide, this.maDaActiveZ, this.maDaRiseProgress, this.maDaStartled);
    } else {
      // Player pulled back or looked away -> Ma Da sinks smoothly back below dark water!
      this.maDaRailStareTimer = Math.max(0, this.maDaRailStareTimer - dt * 1.5);
      if (this.maDaStartled) {
        this.maDaRiseProgress = Math.max(0, this.maDaRiseProgress - dt * 2.6);
        this.maDaLingerAfterStartle = Math.max(0, this.maDaLingerAfterStartle - dt * 1.4);
        if (this.maDaRiseProgress <= 0.02) {
          this.maDaStartled = false;
          this.maDaLingerAfterStartle = 0;
        }
      }
      world.setMaDaSurge(
        this.maDaActiveSide,
        this.maDaActiveZ,
        this.maDaRiseProgress,
        this.maDaRiseProgress > 0.02
      );

      // General bridge stare down (away from broken railings) still shows eerie drowned reflection
      if (onBridge && flashlightOn && cameraPitch < -0.48) {
        world.canalFaceMesh.position.set(x < 0 ? -1.9 : 1.9, -0.5, z - 1.0);
        this.canalStareTimer += dt;
        canalMat.opacity = Math.min(0.84, this.canalStareTimer * 0.7);
        this.trackingTear = Math.max(this.trackingTear, 0.3);
        if (this.canalStareTimer > 1.75) {
          this.canalStareTimer = 0;
          doomTriggered = this.extinguishFlame('Đó không phải bóng mình...', audio, hud, 'ma_da_drag') ?? doomTriggered;
        }
      } else {
        this.canalStareTimer = Math.max(0, this.canalStareTimer - dt * 1.8);
        canalMat.opacity = Math.max(0, canalMat.opacity - dt * 1.4);
      }
    }

    // === CHẶNG 4: BÃI MỘ MIỀN TÂY & DELAYED MOONRISE (z = -252 .. -360) ===
    if (!this.moonRiseStarted && z < -252) {
      this.moonRiseStarted = true;
    }
    if (this.moonRiseStarted && this.moonVisibility < 1.0) {
      this.moonVisibility = Math.min(1.0, this.moonVisibility + dt / 6.5);
      world.setMoonVisibility(this.moonVisibility);
    }

    if (!this.sentFakeSms1 && z < -258) {
      this.sentFakeSms1 = true;
      audio.playPhoneBuzz(true);
      this.trackingTear = 0.42;
      hud.pushMessage({
        id: 'fake_sms_1',
        sender: 'Ngoại',
        text: 'Đi lố ngõ rồi con ơi! Quay đầu lại đi, Ngoại đứng ngay sau lưng đón nè.',
        timeLabel: '21:64',
        isFake: true,
        signalLabel: '✕ Không có dịch vụ',
      });
    }

    if (!this.triggeredBridgeGhostWhisper && z < -255) {
      this.triggeredBridgeGhostWhisper = true;
      this.behindHauntTimer = 6.5;
      audio.playEerieWhisper(playerPos, forward, 1, true);
      audio.triggerPlayerStartle(0.75);
      this.baitCallTimer = 6.0;
      this.baitCallIsBanana = false;
      this.baitCallPromptText = '[E] Chỉ đường: "Dạ chú đi hướng này..."';
      hud.showSubtitle('"Con ơi... cho chú hỏi đường ra lộ lớn..." — Không có bóng dưới chân.', 3.8, true);
    }

    // Domino Blackout pole (-268) behind you as you enter the whitewashed cemetery
    if (!this.triggeredLamp3Domino && z < -278) {
      this.triggeredLamp3Domino = true;
      const idx = world.getLampIndexByZ(-268);
      if (idx >= 0) {
        world.setLampState(idx, 'blackout', false);
        audio.playLampPop(world.streetlamps[idx].pos, true);
      }
      this.behindHauntTimer = 5.5;
    }

    // Domino Blackout pole (-334) right near Miễu Ông Tà (-342)
    if (!this.triggeredLamp4Domino && z < -344) {
      this.triggeredLamp4Domino = true;
      const idx = world.getLampIndexByZ(-334);
      if (idx >= 0) {
        world.setLampState(idx, 'blackout', false);
        audio.playLampPop(world.streetlamps[idx].pos, true);
      }
    }

    const distMieu = Math.hypot(x - (world.mieuCenter.x - 0.8), z - world.mieuCenter.z);
    if (distMieu < 2.9) {
      this.mieuLingerTimer += dt;
      this.trackingTear = Math.max(this.trackingTear, 0.25);
      if (this.mieuLingerTimer > 2.0) {
        this.mieuLingerTimer = 0;
        audio.playEerieWhisper(playerPos, forward, 1, false);
        doomTriggered = this.extinguishFlame('Gió lạnh sau gáy...', audio, hud) ?? doomTriggered;
      }
    } else {
      this.mieuLingerTimer = Math.max(0, this.mieuLingerTimer - dt);
    }

    // === CHẶNG 5: ĐOẠN BỤI CHUỐI HỘT — MA BỤI CHUỐI (KHÓC & CƯỜI LỚN DẦN KHI ĐI NGANG, KHÔNG DÙNG [E]!) ===
    if (!this.triggeredBananaGhost1 && z < -374) {
      this.triggeredBananaGhost1 = true;
      world.bananaRustlePos.set(-3.2, 0, -386);
      world.bananaGhosts[0].group.visible = true;
      audio.playBananaSobbing(new THREE.Vector3(-3.4, 1.4, -386), 0.9, false);
      audio.triggerPlayerStartle(0.72);
      hud.showSubtitle('Bụi chuối bên trái rung mạnh... có tiếng khóc nức nở.', 3.2, true);
    }
    // Walking right past Banana Ghost #1: weeping swells MUCH louder & shifts into eerie cackle right beside ear!
    if (!this.triggeredBananaPass1 && z < -383) {
      this.triggeredBananaPass1 = true;
      audio.playBananaSobbing(new THREE.Vector3(-2.6, 1.5, -386), 1.45, true);
      audio.triggerPlayerStartle(0.9);
    }
    if (z < -392 && world.bananaGhosts[0].group.visible) {
      world.bananaGhosts[0].group.visible = false;
    }

    // Haunted pole (-398): normal warm light -> close-range (< 10.5m) non-lethal banana-ghost flicker scare -> restores normal!
    if (!this.triggeredLamp5Haunt && z < -387.5 && z > -400) {
      this.triggeredLamp5Haunt = true;
      const idx = world.getLampIndexByZ(-398);
      if (idx >= 0) {
        world.triggerLampGhostBurst(idx);
        audio.playLampGhostScare(world.streetlamps[idx].pos);
      }
      audio.triggerPlayerStartle(0.9);
      cameraShake = Math.max(cameraShake, 0.48);
      this.trackingTear = Math.max(this.trackingTear, 0.58);
    }

    if (!this.triggeredBananaGhost2 && z < -404) {
      this.triggeredBananaGhost2 = true;
      world.bananaRustlePos.set(3.2, 0, -414);
      world.bananaGhosts[1].group.visible = true;
      audio.playBananaSobbing(new THREE.Vector3(3.4, 1.4, -414), 1.0, false);
      audio.triggerPlayerStartle(0.78);
      this.behindHauntTimer = 5.5;
    }
    if (!this.triggeredBananaPass2 && z < -411) {
      this.triggeredBananaPass2 = true;
      audio.playBananaSobbing(new THREE.Vector3(2.6, 1.5, -414), 1.55, true);
      audio.triggerPlayerStartle(0.95);
    }
    if (z < -422 && world.bananaGhosts[1].group.visible) {
      world.bananaGhosts[1].group.visible = false;
      world.bananaRustlePos.set(999, 0, 999);
    }

    // Lingering right next to a visible Ma Bụi Chuối while staring into the shaking clump triggers her bespoke scare!
    let nearBananaGhost = false;
    for (const bg of world.bananaGhosts) {
      if (bg.group.visible && Math.hypot(x - bg.group.position.x, z - bg.group.position.z) < 4.2) {
        nearBananaGhost = true;
        break;
      }
    }
    if (nearBananaGhost && playerSpeed < 0.45) {
      this.bananaStareTimer += dt;
      this.trackingTear = Math.max(this.trackingTear, 0.35 + this.bananaStareTimer * 0.15);
      if (this.bananaStareTimer >= 3.0) {
        this.bananaStareTimer = 0;
        doomTriggered = 'banana_ghost';
      }
    } else {
      this.bananaStareTimer = Math.max(0, this.bananaStareTimer - dt * 1.5);
    }

    let processionProgress = -1;
    let fogDensity = this.maGiauActive ? 0.084 : 0.055 + this.dread * 0.022;

    if (this.choTruState === 'pending' && z < -428) {
      this.choTruState = 'active';
      this.choTruTimer = 0;
      this.choTruViolated = false;
      audio.setNatureSilence(true);
      audio.playDogHowl(new THREE.Vector3(-10, 1, -442));
      audio.triggerPlayerStartle(0.8);
      hud.showSubtitle('Ếch nhái im bặt hết rồi...', 2.8, true);
    }

    if (this.choTruState === 'active') {
      this.choTruTimer += dt;
      fogDensity = 0.095;
      processionProgress = THREE.MathUtils.clamp((this.choTruTimer - 1.2) / 9.2, 0, 1);

      if (Math.abs(this.choTruTimer - 5.0) < dt) {
        audio.playDogHowl(new THREE.Vector3(8, 1, -442));
      }

      if (!this.choTruViolated && this.choTruTimer > 2.3 && this.choTruTimer < 9.5) {
        const tooFast = playerSpeed > 1.85;
        const shiningAtGhosts = flashlightOn && z < -430 && z > -450;
        if (shiningAtGhosts || tooFast) {
          this.choTruViolated = true;
          doomTriggered = this.extinguishFlame('Nó quay sang nhìn bạn...', audio, hud) ?? doomTriggered;
        }
      }

      if (this.choTruTimer >= 10.8) {
        this.choTruState = 'done';
        audio.setNatureSilence(false);
        if (this.maGiauActive) {
          this.maGiauActive = false;
          world.corruptMilestoneSign(false);
        }
      }
    }

    // === CHẶNG 6: TIỆM TẠP HÓA CÔ BA (-510) & FAKE INCOMING ZALO CALL ===
    if (!this.triggeredLamp6Domino && z < -496) {
      this.triggeredLamp6Domino = true;
      const idx = world.getLampIndexByZ(-486);
      if (idx >= 0) {
        world.setLampState(idx, 'blackout', false);
        audio.playLampPop(world.streetlamps[idx].pos, true);
      }
      stalker.triggerParallelRustle(1, 6.5);
    }

    if (this.fakeRingState === 'pending' && z < -524) {
      this.fakeRingState = 'ringing';
      this.fakeRingTimer = 0;
      this.fakeRingPulse = 0;
      audio.playFakePhoneRing();
      audio.triggerPlayerStartle(0.68);
    }
    if (this.fakeRingState === 'ringing') {
      this.fakeRingTimer += dt;
      this.fakeRingPulse += dt;
      if (this.fakeRingPulse >= 2.2) {
        this.fakeRingPulse = 0;
        audio.playFakePhoneRing();
      }
      if (this.fakeRingTimer >= 8.5) {
        this.fakeRingState = 'done';
      }
    }

    // === 6s TOTAL DARKNESS ("MA DẮT ĐƯỜNG" — ENDING 7/7) ===
    // Exempt inside Café, True House yard, lit streetlamp pools (<14.5m), or during Chó Tru blackout!
    // Staying in pitch darkness >= 6.0s (whether intentionally turning off lights OR running out of battery+gas) leads to Ma Dắt Đường!
    const inPitchDarkness =
      !hasAnyPersonalLight &&
      !world.isInLitEnvironment(x, z) &&
      this.choTruState !== 'active';

    if (inPitchDarkness) {
      this.darknessTimer += dt;
      fogDensity = Math.max(fogDensity, 0.088);
      if (this.darknessTimer >= 2.0) {
        const lureX = x >= 0 ? -3.4 : 3.4;
        world.setDarknessLure(true, lureX, z - 8.8);
        this.trackingTear = Math.max(this.trackingTear, 0.35 + (this.darknessTimer - 2.0) * 0.12);
        if (!this.darknessLureWhispered) {
          this.darknessLureWhispered = true;
          audio.setNatureSilence(true);
          audio.playEerieWhisper(playerPos, forward, -1, true);
          audio.triggerPlayerStartle(0.86);
          hud.showSubtitle('Tối om không thấy đường... có đốm đèn mờ phía trước đang vẫy...', 3.2, true);
        }
      }
      if (this.darknessTimer >= 6.0) {
        this.darknessTimer = 0;
        doomTriggered = 'total_darkness';
      }
    } else if (this.darknessTimer > 0 || this.darknessLureWhispered) {
      this.darknessTimer = Math.max(0, this.darknessTimer - dt * 3.5);
      if (this.darknessTimer <= 0.1 && this.darknessLureWhispered) {
        this.darknessLureWhispered = false;
        world.setDarknessLure(false);
        if (this.choTruState !== 'active') {
          audio.setNatureSilence(false);
        }
      }
    }

    // === MA GIẤU LOOP (ONLY TRIGGERED BY CEMETERY SHORTCUT TRAP OR EXTREME 38s IDLE!) ===
    const inForbiddenPath =
      x <= world.forbiddenPathZone.maxX &&
      z >= world.forbiddenPathZone.minZ &&
      z <= world.forbiddenPathZone.maxZ;

    const safeToPause =
      inCafeSafeZone || phoneOpen || this.choTruState === 'active' || z < -660 || onBridge;
    if (!safeToPause && playerSpeed < 0.2) {
      this.idleTimer += dt;
    } else {
      this.idleTimer = Math.max(0, this.idleTimer - dt * 2.5);
    }

    if (this.maGiauCooldown <= 0 && (inForbiddenPath || this.idleTimer > 38.0)) {
      this.idleTimer = 0;
      this.maGiauActive = true;
      this.maGiauTimer = 15.0; // Max 15s clock interference so clock NEVER stays frozen permanently!
      this.maGiauCooldown = 45.0;
      this.trackingTear = 0.92;
      world.corruptMilestoneSign(true);
      playerPos.set(0, playerPos.y, -256);
      audio.playEerieWhisper(playerPos, forward, -1, false);
      audio.triggerPlayerStartle(0.85);
      hud.showSubtitle('Lối tắt dẫn ngược về ngay cầu kênh 4...?', 3.4, true);
      if (this.yangFlames > 1) {
        doomTriggered = this.extinguishFlame('', audio, hud) ?? doomTriggered;
      }
    }

    if (this.maGiauActive) {
      this.maGiauTimer -= dt;
      if (this.maGiauTimer <= 0 || (z < -290 && !inForbiddenPath)) {
        this.maGiauActive = false;
        world.corruptMilestoneSign(false);
      }
    }

    // === RULE 1: DO NOT TURN AROUND (DISABLED INSIDE OPENING CAFÉ SAFE ZONE z > -14!) ===
    const normYaw = Math.atan2(Math.sin(cameraYaw), Math.cos(cameraYaw));
    const inHouseYard = x > 3.2;
    const lookingBackward = !inHouseYard && Math.abs(normYaw) > 1.9;

    if (!inCafeSafeZone && lookingBackward && (this.behindHauntTimer > 0 || z < -34)) {
      this.lookBackTimer += dt;
      this.trackingTear = Math.max(this.trackingTear, 0.52);
      if (this.lookBackTimer > 0.46) {
        this.lookBackTimer = 0;
        const fatal = this.behindHauntTimer > 0 && this.yangFlames <= 1;
        doomTriggered =
          this.extinguishFlame('Đừng quay đầu lại...', audio, hud, 'turned_back') ?? doomTriggered;
        if (fatal) doomTriggered = 'turned_back';
      }
    } else {
      this.lookBackTimer = Math.max(0, this.lookBackTimer - dt * 2.0);
    }

    // Hidden Zalo Detail: even with 0 signal bars, Zalo subtly shows "Đang soạn tin..." when dread/haunt rises!
    hud.setZaloGhostTyping(signalBars <= 0 && (this.dread > 0.42 || this.behindHauntTimer > 0 || z < -250));

    // === CHẶNG 7: CON XÓM 6 CĂN NHÀ (2 FAKE HOUSES + WALKABLE TRUE GRANDMA HOUSE AT -674) ===
    if (!this.sentRealHouseHintSms && z < -556) {
      this.sentRealHouseHintSms = true;
      audio.playPhoneBuzz(false);
      hud.pushMessage({
        id: 'real_house_hint',
        sender: 'Ngoại',
        text: 'toi xom roi do con nho coi ky ban thien truoc san nha minh den vang am dung vo lon nha kia nghe con',
        timeLabel: phoneClockText,
        isFake: false,
        signalLabel: '▮▮▯▯ 4G',
      });
    }

    // Haunted pole (-586): normal warm light -> close-range (< 10.5m) non-lethal ghost flicker scare -> restores normal!
    if (!this.triggeredLamp7Haunt && z < -575.5 && z > -588) {
      this.triggeredLamp7Haunt = true;
      const idx = world.getLampIndexByZ(-586);
      if (idx >= 0) {
        world.triggerLampGhostBurst(idx);
        audio.playLampGhostScare(world.streetlamps[idx].pos);
      }
      audio.triggerPlayerStartle(0.9);
      cameraShake = Math.max(cameraShake, 0.48);
      this.trackingTear = Math.max(this.trackingTear, 0.58);
    }

    if (!this.sentFakeHouseSms && z < -588) {
      this.sentFakeHouseSms = true;
      audio.playPhoneBuzz(true);
      hud.pushMessage({
        id: 'fake_house_lure',
        sender: 'Ngoại',
        text: 'Ngoại mở sẵn cổng đèn sáng trưng đứng chờ nè, vô nhanh đi con!',
        timeLabel: '21:09',
        isFake: true,
        signalLabel: '✕ Không có dịch vụ',
      });
    }

    const inFake1 =
      x >= world.fakeHouse1Zone.minX &&
      x <= world.fakeHouse1Zone.maxX &&
      z >= world.fakeHouse1Zone.minZ &&
      z <= world.fakeHouse1Zone.maxZ;
    const inFake2 =
      x >= world.fakeHouse2Zone.minX &&
      x <= world.fakeHouse2Zone.maxX &&
      z >= world.fakeHouse2Zone.minZ &&
      z <= world.fakeHouse2Zone.maxZ;
    if (inFake1 || inFake2) {
      doomTriggered = 'fake_home';
    }

    if (!this.triggeredFakeHouse1Taunt && z < -612) {
      this.triggeredFakeHouse1Taunt = true;
      const idx = world.getLampIndexByZ(-586);
      if (idx >= 0) {
        world.setLampState(idx, 'blackout', false);
        audio.playLampPop(world.streetlamps[idx].pos, true);
      }
      this.behindHauntTimer = 7.0;
      audio.playSlipperChaseBehind(playerPos, forward);
      audio.playEerieWhisper(playerPos, forward, -1, true);
      this.baitCallTimer = 5.0;
      this.baitCallPromptText = '[E] "Ngoại ơi...?"';
    }

    if (!this.triggeredFakeHouse2Taunt && z < -650) {
      this.triggeredFakeHouse2Taunt = true;
      this.behindHauntTimer = 6.0;
      audio.playEerieWhisper(playerPos, forward, 1, false);
    }

    const tZ = world.trueHouseZ;
    if (!this.playedTrueBark && z < tZ + 14) {
      this.playedTrueBark = true;
      audio.playFriendlyBark(new THREE.Vector3(7.2, 0.6, tZ));
    }

    const inTrueYard =
      x >= world.trueHouseYardZone.minX &&
      x <= world.trueHouseYardZone.maxX &&
      z >= world.trueHouseYardZone.minZ &&
      z <= world.trueHouseYardZone.maxZ;

    const inTrueInterior =
      x >= world.trueHouseInteriorZone.minX &&
      x <= world.trueHouseInteriorZone.maxX &&
      z >= world.trueHouseInteriorZone.minZ &&
      z <= world.trueHouseInteriorZone.maxZ;

    if (inTrueYard && this.trueGateOpened && this.knockTestState === 'pending') {
      this.knockTestState = 'knocking';
      this.knockTestTimer = 0;
      world.closeTrueGate();
      audio.playIronGateCreak(new THREE.Vector3(2.9, 1.2, tZ));
      audio.playThreeSlowKnocks(new THREE.Vector3(2.9, 1.2, tZ));
    }

    if (this.knockTestState === 'knocking') {
      this.knockTestTimer += dt;
      if (Math.abs(this.knockTestTimer - 4.2) < dt) {
        audio.playEerieWhisper(playerPos, forward, -1, true);
      }
    }

    // === INTERACTABLE & BAIT PROMPTS ===
    let activePromptLabel = '';
    let activePromptBait = false;
    let activePromptAction: (() => void) | null = null;

    for (const item of world.interactables) {
      if (item.consumed) continue;
      if (playerPos.distanceTo(item.position) <= item.radius) {
        if (item.id === 'true_gate_open' && this.knockTestState === 'knocking') {
          activePromptLabel = '[E] Mở cổng ra xem';
          activePromptBait = true;
          activePromptAction = () => {
            world.openTrueGate();
            audio.playIronGateCreak(item.position);
            this.queuedDoom = 'knock_bait';
          };
          break;
        }
        if (item.id === 'true_front_door_open' && (!inTrueYard || this.trueFrontDoorOpened)) continue;
        if (item.id === 'true_front_door_latch' && (!inTrueInterior || !this.trueFrontDoorOpened)) continue;

        activePromptLabel = item.label;
        activePromptBait = Boolean(item.isBait);
        activePromptAction = () => {
          if (item.id === 'bait_key') {
            item.consumed = true;
            world.baitItemMesh.visible = false;
            this.behindHauntTimer = 6.5;
            audio.playSlipperChaseBehind(playerPos, forward);
            const d = this.extinguishFlame('Là tờ tiền vàng mã...', audio, hud);
            if (d) this.queuedDoom = d;
          } else if (item.id === 'fake_house_1_enter') {
            item.consumed = true;
            this.queuedDoom = 'fake_home';
          } else if (item.id === 'true_gate_open') {
            this.trueGateOpened = true;
            world.openTrueGate();
            audio.playIronGateCreak(item.position);
          } else if (item.id === 'true_front_door_open') {
            this.trueFrontDoorOpened = true;
            item.consumed = true;
            world.openTrueFrontDoor();
            audio.playDoorLatch();
          } else if (item.id === 'true_front_door_latch') {
            item.consumed = true;
            this.knockTestState = 'done';
            world.closeTrueFrontDoor();
            audio.playDoorLatch();
            this.queuedTrueEnding = true;
          }
        };
        break;
      }
    }

    if (!activePromptLabel && this.fakeRingState === 'ringing') {
      activePromptLabel = '[E] Nghe máy: Ngoại đang gọi...';
      activePromptBait = true;
      activePromptAction = () => {
        this.fakeRingState = 'done';
        this.answeredCallsCount++;
        audio.playEerieWhisper(playerPos, forward, 1, false);
        if (this.answeredCallsCount >= 2 || this.yangFlames <= 1) {
          this.queuedDoom = 'answered_call';
        } else {
          const d = this.extinguishFlame('Đầu dây bên kia chỉ toàn tiếng thở...', audio, hud, 'answered_call');
          if (d) this.queuedDoom = d;
        }
      };
    }

    if (!activePromptLabel && this.baitCallTimer > 0 && this.baitCallPromptText) {
      activePromptLabel = this.baitCallPromptText;
      activePromptBait = true;
      const isBananaBait = this.baitCallIsBanana;
      activePromptAction = () => {
        this.baitCallTimer = 0;
        this.baitCallIsBanana = false;
        this.answeredCallsCount++;
        if (isBananaBait) {
          audio.playBananaSobbing(playerPos);
          audio.triggerPlayerStartle(0.95);
          this.queuedDoom = 'banana_ghost';
          return;
        }
        audio.playEerieWhisper(playerPos, forward, 1, false);
        audio.triggerPlayerStartle(0.8);
        if (this.answeredCallsCount >= 2 || this.yangFlames <= 1) {
          this.queuedDoom = 'answered_call';
        } else {
          const d = this.extinguishFlame('Đừng lên tiếng nữa...', audio, hud, 'answered_call');
          if (d) this.queuedDoom = d;
        }
      };
    }

    // === ESCALATING HEAVY BREATHING PROXIMITY SENSOR & FOLKLORE LIGHTER GHOST COMPASS ===
    let uncleanProximity = 0;
    let bestSpiritScore = 0;
    let coldBlue = 0;
    let gustBlowOut = false;
    this._spiritHint.active = false;

    const considerSpirit = (
      tx: number,
      ty: number,
      tz: number,
      maxRange: number,
      weight: number,
      blueWeight: number
    ): void => {
      const dist = Math.hypot(x - tx, z - tz);
      if (dist >= maxRange) return;
      const prox = 1 - dist / maxRange;
      const score = prox * weight;
      if (score > bestSpiritScore) {
        bestSpiritScore = score;
        this._spiritHint.worldPos.set(tx, ty, tz);
        this._spiritHint.active = true;
      }
      if (blueWeight > 0) {
        coldBlue = Math.max(coldBlue, Math.min(1, prox * blueWeight));
      }
    };

    if (!inCafeSafeZone) {
      // 1. Haunted flickering streetlamp with ghost underneath
      for (const sl of world.streetlamps) {
        if (sl.state === 'haunted_flicker') {
          const d = Math.abs(z - sl.z);
          if (d < 18) uncleanProximity = Math.max(uncleanProximity, 1 - d / 18);
          considerSpirit(sl.ghostBaseX, 1.3, sl.z - 0.55, 18, 0.95, 0.42);
        }
      }
      // 2. Ma Da canal cracks, broken rails & surge
      if (z < -208 && z > -256) {
        for (const rz of world.brokenRailZones) {
          const rx = rz.side * 1.45;
          const rzm = (rz.minZ + rz.maxZ) * 0.5;
          considerSpirit(rx, -0.2, rzm, 11.5, 0.85, 0.85);
        }
        for (const cz of world.bridgeCrackZones) {
          const cx = (cz.minX + cz.maxX) * 0.5;
          const czm = (cz.minZ + cz.maxZ) * 0.5;
          considerSpirit(cx, -0.3, czm, 9.5, 0.78, 0.78);
        }
      }
      if (this.maDaStartled || this.maDaRailStareTimer > 0.35) {
        uncleanProximity = Math.max(uncleanProximity, this.maDaStartled ? 1.0 : 0.65);
        if (this.maDaStartled) {
          bestSpiritScore = 1.0;
          this._spiritHint.worldPos.set(this.maDaActiveSide * 1.48, 0.3, this.maDaActiveZ);
          this._spiritHint.active = true;
          coldBlue = 1.0;
          if (!this.maDaGustSent) {
            this.maDaGustSent = true;
            gustBlowOut = true;
          }
        }
      } else {
        this.maDaGustSent = false;
      }
      // 3. Bridge Non La ghost
      const dRoadGhost = Math.hypot(x - world.roadGhostRig.group.position.x, z - world.roadGhostRig.group.position.z);
      if (dRoadGhost < 14) uncleanProximity = Math.max(uncleanProximity, 1 - dRoadGhost / 14);
      considerSpirit(
        world.roadGhostRig.group.position.x,
        1.4,
        world.roadGhostRig.group.position.z,
        15,
        0.85,
        0.38
      );
      // 4. Visible Ma Bụi Chuối
      for (const bg of world.bananaGhosts) {
        if (bg.group.visible) {
          const d = Math.hypot(x - bg.group.position.x, z - bg.group.position.z);
          if (d < 16) uncleanProximity = Math.max(uncleanProximity, 1 - d / 16);
          considerSpirit(bg.group.position.x, 1.2, bg.group.position.z, 17, 0.96, 0.68);
        }
      }
      // 5. Chó Tru crossing procession (cold supernatural draft extinguishes open flame!)
      if (this.choTruState === 'active') {
        uncleanProximity = Math.max(uncleanProximity, 0.9);
        considerSpirit(0, 1.2, -442, 24, 1.0, 0.8);
        if (processionProgress > 0.08 && !this.choTruGustSent) {
          this.choTruGustSent = true;
          gustBlowOut = true;
        }
      }
      // 6. Fake House shadowless figures (turns flame spectral blue, while True House at -674 stays warm!)
      const dFake1 = Math.hypot(x - world.fakeHouse1Grandma.group.position.x, z - world.fakeHouse1Grandma.group.position.z);
      const dFake2 = Math.hypot(x - world.fakeHouse2Ghost.group.position.x, z - world.fakeHouse2Ghost.group.position.z);
      if (dFake1 < 13) uncleanProximity = Math.max(uncleanProximity, 1 - dFake1 / 13);
      if (dFake2 < 13) uncleanProximity = Math.max(uncleanProximity, 1 - dFake2 / 13);
      considerSpirit(
        world.fakeHouse1Grandma.group.position.x,
        1.3,
        world.fakeHouse1Grandma.group.position.z,
        20,
        0.96,
        0.95
      );
      considerSpirit(
        world.fakeHouse2Ghost.group.position.x,
        1.3,
        world.fakeHouse2Ghost.group.position.z,
        20,
        0.96,
        0.9
      );
      // 7. Active behind-the-back haunt
      if (this.behindHauntTimer > 0) {
        uncleanProximity = Math.max(uncleanProximity, 0.55);
        considerSpirit(x - forward.x * 2.2, 1.4, z - forward.z * 2.2, 8, 0.72, 0.25);
      }
    }
    this._spiritHint.intensity = THREE.MathUtils.clamp(bestSpiritScore, 0, 1);
    this._spiritHint.coldBlue = THREE.MathUtils.clamp(coldBlue, 0, 1);
    this._spiritHint.gustBlowOut = gustBlowOut;
    audio.updateUncleanProximity(dt, uncleanProximity);

    return {
      dread: this.dread,
      chill,
      trackingTear: this.trackingTear,
      fogDensity,
      processionProgress,
      cameraPitchKick,
      cameraShake,
      clockText,
      phoneClockText,
      clockGlitched,
      signalBars,
      incomingFakeCall: this.fakeRingState === 'ringing',
      doomTriggered,
      trueEndingTriggered,
      activePromptLabel,
      activePromptBait,
      activePromptAction,
      spiritHint: this._spiritHint,
    };
  }
}
