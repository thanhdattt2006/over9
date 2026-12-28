import * as THREE from 'three';
import { formatHorrorClock, type DoomReason } from '../game/types';
import type { SouthernWorld } from '../world/southernWorld';
import { MAP_LAYOUT } from '../world/worldLayout';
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
  doomContextSide: -1 | 1;
  trueEndingTriggered: boolean;
  lockMovement: boolean;
  speedMultiplier: number;
  eyeHeightOffset: number;
  forcedLookTarget: THREE.Vector3 | null;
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
  public elapsedSec = 0;

  private dread = 0.12;
  private trackingTear = 0;
  private maGiauActive = false;
  private maGiauTimer = 0;
  private maGiauCooldown = 0;
  private lookBackTimer = 0;
  private behindHauntTimer = 0;
  private baitCallTimer = 0;
  private baitCallPromptText = '';
  private bananaStareTimer = 0;
  private answeredCallsCount = 0;
  private canalStareTimer = 0;
  private mieuLingerTimer = 0;
  private ruleViolationCooldown = 0;

  // Ma Bụi Chuối 3D lunge-grab sequence state
  private bananaLungeActive = false;
  private bananaLungeIdx = 0;
  private bananaLungeSide: -1 | 1 = -1;
  private bananaLungeTimer = 0;
  private readonly _bananaStartPos = new THREE.Vector3();
  private readonly _bananaStopPos = new THREE.Vector3();

  // Opening Café walk-back reminder state
  private walkBackReminderCooldown = 0;
  private walkBackReminderIdx = 0;

  // Delayed Moonrise state (0 until crossing z < -252!)
  private moonRiseStarted = false;
  private moonVisibility = 0;

  // Ma Da Bridge Hazard states (3 independent hazards: plank holes, broken rails, intact rails)
  private bridgeHoleSnared = false;
  private bridgeSnareTimer = 0;
  private bridgeSnareSide: -1 | 1 = 1;
  private maDaRailStareTimer = 0;
  private maDaBrokenRailSurging = false;
  private maDaSurgeHoldTimer = 0;
  private maDaActiveSide: -1 | 1 = -1;
  private maDaActiveZ = -228;
  private maDaRiseProgress = 0;

  // Ông Chú Nón Lá faceless grin reveal state
  private nonLaRevealActive = false;
  private nonLaRevealTimer = 0;
  private readonly _nonLaStartPos = new THREE.Vector3(1.55, 0, -257);
  private readonly _nonLaStopPos = new THREE.Vector3(0.45, 0, -256);

  // Chó Tru progressive distant-to-close howl & strict rule states
  private triggeredChoTruFar = false;
  private triggeredChoTruMid = false;
  private choTruLookUpGrace = 0;

  // Fake House #1 & #2 gate-slam & beckon trap state
  private fakeHouseTrapState: 'idle' | 'gate_slammed' | 'beckoned' | 'reveal_hold' = 'idle';
  private fakeTrapHouseIdx: 1 | 2 = 1;
  private fakeTrapTimer = 0;

  // Scratch vectors & reusable update result (ZERO per-frame GC allocations!)
  private readonly _forward = new THREE.Vector3();
  private readonly _forcedLookVec = new THREE.Vector3();
  private readonly _toGhostXZ = new THREE.Vector3();
  private readonly _tmpSoundPos = new THREE.Vector3();
  private readonly _spiritHint: LighterSpiritHint = {
    active: false,
    worldPos: new THREE.Vector3(),
    intensity: 0,
    coldBlue: 0,
    gustBlowOut: false,
  };
  private _bestSpiritScore = 0;
  private _coldBlueAccum = 0;
  private _pendingShake = 0;
  private readonly _result: TricksterUpdateResult = {
    dread: 0.12,
    chill: 0,
    trackingTear: 0,
    fogDensity: 0.056,
    processionProgress: -1,
    cameraPitchKick: 0,
    cameraShake: 0,
    clockText: '21:07:00',
    phoneClockText: '21:07',
    clockGlitched: false,
    signalBars: 3,
    incomingFakeCall: false,
    doomTriggered: null,
    doomContextSide: -1,
    trueEndingTriggered: false,
    lockMovement: false,
    speedMultiplier: 1,
    eyeHeightOffset: 0,
    forcedLookTarget: null,
    activePromptLabel: '',
    activePromptBait: false,
    activePromptAction: null,
    spiritHint: this._spiritHint,
  };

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
  private queuedDoomSide: -1 | 1 = -1;
  private queuedTrueEnding = false;
  private maDaGustSent = false;
  private darknessTimer = 0;
  private darknessLureWhispered = false;

  public reset(world: SouthernWorld, hud: PhoneHUD, initialFlames = 3): void {
    this.yangFlames = THREE.MathUtils.clamp(Math.round(initialFlames), 1, 3);
    this.elapsedSec = 0;
    this.dread = 0.12;
    this.trackingTear = 0;
    this.maGiauActive = false;
    this.maGiauTimer = 0;
    this.maGiauCooldown = 0;
    this.lookBackTimer = 0;
    this.behindHauntTimer = 0;
    this.baitCallTimer = 0;
    this.baitCallPromptText = '';
    this.bananaStareTimer = 0;
    this.bananaLungeActive = false;
    this.bananaLungeIdx = 0;
    this.bananaLungeSide = -1;
    this.bananaLungeTimer = 0;
    this.answeredCallsCount = 0;
    this.canalStareTimer = 0;
    this.mieuLingerTimer = 0;
    this.ruleViolationCooldown = 0;
    this.darknessTimer = 0;
    this.darknessLureWhispered = false;
    this._pendingShake = 0;

    this.walkBackReminderCooldown = 0;
    this.walkBackReminderIdx = 0;
    this.moonRiseStarted = false;
    this.moonVisibility = 0;

    this.bridgeHoleSnared = false;
    this.bridgeSnareTimer = 0;
    this.bridgeSnareSide = 1;
    this.maDaRailStareTimer = 0;
    this.maDaBrokenRailSurging = false;
    this.maDaSurgeHoldTimer = 0;
    this.maDaRiseProgress = 0;

    this.nonLaRevealActive = false;
    this.nonLaRevealTimer = 0;
    this.triggeredChoTruFar = false;
    this.triggeredChoTruMid = false;
    this.choTruLookUpGrace = 0;
    this.fakeHouseTrapState = 'idle';
    this.fakeTrapHouseIdx = 1;
    this.fakeTrapTimer = 0;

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
    this.queuedDoomSide = -1;
    this.queuedTrueEnding = false;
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

  private triggerFakeHouseGateSlam(
    houseIdx: 1 | 2,
    world: SouthernWorld,
    audio: VHSSpatialAudioEngine,
    hud: PhoneHUD
  ): void {
    this.fakeHouseTrapState = 'gate_slammed';
    this.fakeTrapHouseIdx = houseIdx;
    this.fakeTrapTimer = 0;
    const gateZ = houseIdx === 1 ? MAP_LAYOUT.FAKE_HOUSE_1_Z : MAP_LAYOUT.FAKE_HOUSE_2_Z;
    world.slamFakeHouseGate(houseIdx);
    this._tmpSoundPos.set(2.9, 1.2, gateZ);
    audio.playIronGateSlam(this._tmpSoundPos);
    audio.triggerPlayerStartle(0.95);
    audio.setNatureSilence(true);
    this._pendingShake = Math.max(this._pendingShake, 0.85);
    this.trackingTear = Math.max(this.trackingTear, 0.55);
    hud.showSubtitle('Cánh cổng sắt sau lưng vừa sập mạnh!', 2.2, true);
  }

  private considerSpirit(
    px: number,
    pz: number,
    tx: number,
    ty: number,
    tz: number,
    maxRange: number,
    weight: number,
    blueWeight: number
  ): void {
    const dist = Math.hypot(px - tx, pz - tz);
    if (dist >= maxRange) return;
    const prox = 1 - dist / maxRange;
    const score = prox * weight;
    if (score > this._bestSpiritScore) {
      this._bestSpiritScore = score;
      this._spiritHint.worldPos.set(tx, ty, tz);
      this._spiritHint.active = true;
    }
    if (blueWeight > 0) {
      this._coldBlueAccum = Math.max(this._coldBlueAccum, Math.min(1, prox * blueWeight));
    }
  }

  private extinguishFlame(
    whisperCue: string,
    audio: VHSSpatialAudioEngine,
    hud: PhoneHUD,
    forceDoomIfZero: DoomReason = 'zero_flames'
  ): DoomReason | null {
    if (this.ruleViolationCooldown > 0) return null;
    this.ruleViolationCooldown = 2.6;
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
    _phoneOpen: boolean,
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

    const z = playerPos.z;
    const x = playerPos.x;
    const forward = this._forward.set(-Math.sin(cameraYaw), 0, -Math.cos(cameraYaw));

    let doomTriggered: DoomReason | null = this.queuedDoom;
    let doomContextSide: -1 | 1 = this.queuedDoomSide;
    let trueEndingTriggered = this.queuedTrueEnding;
    let lockMovement = false;
    let speedMultiplier = 1.0;
    let eyeHeightOffset = 0.0;
    let forcedLookTarget: THREE.Vector3 | null = null;
    this.queuedDoom = null;
    this.queuedDoomSide = -1;
    this.queuedTrueEnding = false;
    this._spiritHint.active = false;
    this._spiritHint.intensity = 0;
    this._spiritHint.coldBlue = 0;
    this._spiritHint.gustBlowOut = false;

    let cameraPitchKick = 0;
    let cameraShake = this._pendingShake;
    this._pendingShake = 0;

    const progress = THREE.MathUtils.clamp(-z / -MAP_LAYOUT.TRUE_HOUSE_Z, 0, 1);
    const inCafeSafeZone = z > MAP_LAYOUT.CAFE_SAFE_Z;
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
        text: 'con ve chua di thang ve lien nha ngoai mo den vang cho',
        timeLabel: '21:07',
      });
    }

    // === CHẶNG 1: ĐỒNG LÚA MỞ, MÂM CÚNG & ĐÈN #1 (z = 0 .. -115) ===
    if (!this.triggeredSlippers1 && z < -38) {
      this.triggeredSlippers1 = true;
      this.behindHauntTimer = 7.0;
      audio.playSlipperChaseBehind(playerPos, forward);
      audio.triggerPlayerStartle(0.55);
      this.baitCallTimer = 5.2;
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

    // === CHẶNG 3: CẦU KÊNH 4 (40m) — 3 INDEPENDENT MA DA HAZARDS (HOLE SNARE, 2s BROKEN RAIL, INTACT RAIL SNAP!) ===
    const onBridge = world.isOnWoodenBridge(x, z);
    if (!this.triggeredBridgeCreakSplash && z < -219) {
      this.triggeredBridgeCreakSplash = true;
      audio.playRiceSplash(new THREE.Vector3(1.8, -0.5, -225));
    }

    const canalMat = world.canalFaceMesh.material as THREE.MeshBasicMaterial;

    // Hazard A: Stepping onto EITHER rotten plank hole (at ANY speed!) -> Instant foot snare lock!
    // Look down at the hole -> pulled immediately (0s); otherwise pulled after 2.0s!
    if (this.bridgeHoleSnared) {
      lockMovement = true;
      eyeHeightOffset = -0.24;
      this.bridgeSnareTimer += dt;
      this.trackingTear = Math.max(this.trackingTear, 0.55 + this.bridgeSnareTimer * 0.2);
      cameraShake = Math.max(cameraShake, 0.35 + this.bridgeSnareTimer * 0.22);
      world.canalFaceMesh.position.set(x, -0.5, z - 0.1);
      canalMat.opacity = Math.min(0.92, 0.45 + this.bridgeSnareTimer * 0.3);

      if (cameraPitch < -0.42 || this.bridgeSnareTimer >= 2.0) {
        doomTriggered = 'ma_da_hole';
        doomContextSide = this.bridgeSnareSide;
      }
    } else if (onBridge && !this.maDaBrokenRailSurging) {
      for (const crack of world.bridgeCrackZones) {
        if (x >= crack.minX && x <= crack.maxX && z >= crack.minZ && z <= crack.maxZ) {
          this.bridgeHoleSnared = true;
          this.bridgeSnareTimer = 0;
          this.bridgeSnareSide = crack.side;
          lockMovement = true;
          eyeHeightOffset = -0.24;
          cameraPitchKick = -0.18;
          cameraShake = Math.max(cameraShake, 0.78);
          this.trackingTear = Math.max(this.trackingTear, 0.8);
          audio.playMaDaSplashGrab(new THREE.Vector3(x, -0.45, z), true);
          audio.triggerPlayerStartle(1.0);
          hud.showSubtitle('Chân bị kẹt cứng trong khe ván mục... có bàn tay lạnh đang nắm chặt cổ chân!', 2.4, true);
          break;
        }
      }
    }

    // Hazard B & C: Broken Railing (2.0s surge -> instant drag!) & Intact Railing (1.6s -> -1 Yang Flame, or rail-snap POV if Yang == 1!)
    // STRICTLY checks horizontal facing direction toward the canal edge so walking straight looking down at planks NEVER false-triggers!
    if (!this.bridgeHoleSnared) {
      let activeBrokenRail: { side: -1 | 1; z: number } | null = null;
      if (onBridge) {
        for (const rz of world.brokenRailZones) {
          if (x >= rz.minX && x <= rz.maxX && z >= rz.minZ && z <= rz.maxZ) {
            activeBrokenRail = { side: rz.side, z };
            break;
          }
        }
      }

      if (this.maDaBrokenRailSurging) {
        // 0.55s close-range Ma Da surge right at the broken edge -> instant drag into water!
        lockMovement = true;
        this.maDaSurgeHoldTimer += dt;
        this.maDaRiseProgress = 1.0;
        this.trackingTear = 0.9;
        cameraShake = Math.max(cameraShake, 0.65);
        this._forcedLookVec.set(this.maDaActiveSide * 1.48, 0.92, this.maDaActiveZ);
        forcedLookTarget = this._forcedLookVec;
        world.setMaDaSurge(this.maDaActiveSide, this.maDaActiveZ, 1.0, true);
        if (this.maDaSurgeHoldTimer >= 0.55) {
          doomTriggered = 'ma_da_broken_rail';
          doomContextSide = this.maDaActiveSide;
        }
      } else if (activeBrokenRail && forward.x * activeBrokenRail.side > 0.45 && cameraPitch < -0.32) {
        this.maDaActiveSide = activeBrokenRail.side;
        this.maDaActiveZ = z - 0.15;
        world.canalFaceMesh.position.set(activeBrokenRail.side * 1.65, -0.5, z - 0.35);
        this.maDaRailStareTimer += dt;
        canalMat.opacity = Math.min(0.9, this.maDaRailStareTimer * 0.48);
        this.trackingTear = Math.max(this.trackingTear, 0.25 + this.maDaRailStareTimer * 0.18);

        if (this.maDaRailStareTimer >= 2.0) {
          this.maDaBrokenRailSurging = true;
          this.maDaSurgeHoldTimer = 0;
          this.maDaRiseProgress = 1.0;
          this.trackingTear = 0.95;
          cameraShake = Math.max(cameraShake, 0.92);
          audio.playMaDaSplashGrab(new THREE.Vector3(this.maDaActiveSide * 1.4, 0.2, this.maDaActiveZ), false);
          audio.triggerPlayerStartle(1.0);
          hud.showSubtitle('Nó ngoi lên sát mép cầu!', 1.6, true);
          world.setMaDaSurge(this.maDaActiveSide, this.maDaActiveZ, 1.0, true);
        }
      } else {
        this.maDaRailStareTimer = Math.max(0, this.maDaRailStareTimer - dt * 1.6);
        this.maDaRiseProgress = Math.max(0, this.maDaRiseProgress - dt * 2.8);
        world.setMaDaSurge(
          this.maDaActiveSide,
          this.maDaActiveZ,
          this.maDaRiseProgress,
          this.maDaRiseProgress > 0.02
        );

        // Hazard C: Standing along INTACT bridge railing, turning outward toward the canal & peering down!
        // Yang > 1 -> -1 Yang Flame; Yang == 1 -> Ma Da violently snaps entire railing into water (0s immediate POV!)
        const lookingOutwardOverRail = onBridge && !activeBrokenRail && Math.abs(forward.x) > 0.55 && cameraPitch < -0.4;
        if (lookingOutwardOverRail) {
          const intactSide: -1 | 1 = forward.x < 0 ? -1 : 1;
          world.canalFaceMesh.position.set(intactSide * 1.85, -0.5, z - 0.45);
          this.canalStareTimer += dt;
          canalMat.opacity = Math.min(0.86, this.canalStareTimer * 0.56);
          this.trackingTear = Math.max(this.trackingTear, 0.3);

          if (this.canalStareTimer >= 1.6) {
            this.canalStareTimer = 0;
            if (this.yangFlames <= 1) {
              doomTriggered = 'ma_da_rail_break';
              doomContextSide = intactSide;
            } else {
              doomTriggered = this.extinguishFlame('Đó không phải bóng mình...', audio, hud, 'ma_da_rail_break') ?? doomTriggered;
              audio.playMaDaSplashGrab(new THREE.Vector3(intactSide * 1.8, -0.4, z), false);
              cameraShake = Math.max(cameraShake, 0.48);
            }
          }
        } else {
          this.canalStareTimer = Math.max(0, this.canalStareTimer - dt * 1.8);
          canalMat.opacity = Math.max(0, canalMat.opacity - dt * 1.4);
        }
      }
    }

    // === ÔNG CHÚ NÓN LÁ FACELESS GRIN REVEAL (z = -257) ===
    // Answering him even at Yang = 3 triggers immediate in-world head-raise revealing eyeless/noseless grin -> Instant Jumpscare!
    if (this.nonLaRevealActive) {
      lockMovement = true;
      this.nonLaRevealTimer += dt;
      // Switch from realistic farmer Disguise -> bone-white Faceless Grin Horror Form as he lifts his head!
      if (this.nonLaRevealTimer >= 0.22) {
        world.roadGhostRig.setHorrorForm(true);
      }
      if (this.nonLaRevealTimer > 0.32) {
        const rawT = Math.min(1, (this.nonLaRevealTimer - 0.32) / 0.85);
        const approachT = rawT * rawT * (3 - 2 * rawT);
        // Unnaturally stretches +14% taller & glides cleanly to exact 1.10m standoff directly in front of player (NEVER crosses camera!)
        world.roadGhostRig.group.scale.set(1.0, THREE.MathUtils.lerp(1.0, 1.14, approachT), 1.0);
        world.roadGhostRig.group.position.x = THREE.MathUtils.lerp(
          this._nonLaStartPos.x,
          this._nonLaStopPos.x,
          approachT
        );
        world.roadGhostRig.group.position.z = THREE.MathUtils.lerp(
          this._nonLaStartPos.z,
          this._nonLaStopPos.z,
          approachT
        );
      }
      this._forcedLookVec.set(
        world.roadGhostRig.group.position.x,
        1.62,
        world.roadGhostRig.group.position.z
      );
      forcedLookTarget = this._forcedLookVec;
      this.trackingTear = Math.max(this.trackingTear, 0.35 + this.nonLaRevealTimer * 0.42);
      if (this.nonLaRevealTimer >= 1.25) {
        this.nonLaRevealActive = false;
        doomTriggered = 'nonla_answer';
      }
    } else if (z < -274 && world.roadGhostRig.group.visible) {
      // Quietly vanishes behind you once you safely walk past without answering!
      world.roadGhostRig.group.visible = false;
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
        text: 'Đi lố đường vô nhà rồi con ơi! Quay đầu lại đi, Ngoại đứng ngay sau lưng rước nè.',
        timeLabel: '21:64',
      });
    }

    if (!this.triggeredBridgeGhostWhisper && z < -255 && z > -272) {
      this.triggeredBridgeGhostWhisper = true;
      this.behindHauntTimer = 6.5;
      audio.playEerieWhisper(playerPos, forward, 1, true);
      audio.triggerPlayerStartle(0.75);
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

    // Miễu Ông Tà (-342): atmospheric cold draft & eerie whisper only (no unfair Yang Flame deduction just for looking!)
    const distMieu = Math.hypot(x - (world.mieuCenter.x - 0.8), z - world.mieuCenter.z);
    if (distMieu < 2.9) {
      this.mieuLingerTimer += dt;
      this.trackingTear = Math.max(this.trackingTear, 0.22);
      if (this.mieuLingerTimer > 2.2) {
        this.mieuLingerTimer = -6.0;
        audio.playEerieWhisper(playerPos, forward, 1, false);
        hud.showSubtitle('Gió lạnh thoảng qua trước Miễu Ông Tà...', 2.6, false);
      }
    } else if (this.mieuLingerTimer > 0) {
      this.mieuLingerTimer = Math.max(0, this.mieuLingerTimer - dt);
    }

    // === CHẶNG 5: ĐOẠN BỤI CHUỐI HỘT — MA BỤI CHUỐI 3D (LAO RA CHỘP KÉO VÀO ĐÚNG PHÍA BỤI CHUỐI!) ===
    const ban0 = MAP_LAYOUT.BANANA_GHOSTS[0];
    const ban1 = MAP_LAYOUT.BANANA_GHOSTS[1];
    if (!this.triggeredBananaGhost1 && z < -374) {
      this.triggeredBananaGhost1 = true;
      world.bananaRustlePos.set(ban0.x, 0, ban0.z);
      world.bananaGhosts[0].group.visible = true;
      this._tmpSoundPos.set(ban0.x - 0.25, 1.4, ban0.z);
      audio.playBananaSobbing(this._tmpSoundPos, 0.9, false);
      audio.triggerPlayerStartle(0.72);
      hud.showSubtitle('Bụi chuối bên trái rung mạnh... có tiếng khóc nức nở.', 3.2, true);
    }
    if (!this.triggeredBananaPass1 && z < -383) {
      this.triggeredBananaPass1 = true;
      this._tmpSoundPos.set(ban0.x + 0.55, 1.5, ban0.z);
      audio.playBananaSobbing(this._tmpSoundPos, 1.45, true);
      audio.triggerPlayerStartle(0.9);
    }
    if (z < -392 && world.bananaGhosts[0].group.visible && !(this.bananaLungeActive && this.bananaLungeIdx === 0)) {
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
      world.bananaRustlePos.set(ban1.x, 0, ban1.z);
      world.bananaGhosts[1].group.visible = true;
      this._tmpSoundPos.set(ban1.x + 0.25, 1.4, ban1.z);
      audio.playBananaSobbing(this._tmpSoundPos, 1.0, false);
      audio.triggerPlayerStartle(0.78);
      this.behindHauntTimer = 5.5;
    }
    if (!this.triggeredBananaPass2 && z < -411) {
      this.triggeredBananaPass2 = true;
      this._tmpSoundPos.set(ban1.x - 0.55, 1.5, ban1.z);
      audio.playBananaSobbing(this._tmpSoundPos, 1.55, true);
      audio.triggerPlayerStartle(0.95);
    }
    if (z < -422 && world.bananaGhosts[1].group.visible && !(this.bananaLungeActive && this.bananaLungeIdx === 1)) {
      world.bananaGhosts[1].group.visible = false;
      world.bananaRustlePos.set(999, 0, 999);
    }

    // Active 0.78s 3D Ma Bụi Chuối Lunge-Out Grab scene right before Beat 4A Jumpscare & exact-side drag!
    if (this.bananaLungeActive) {
      lockMovement = true;
      this.bananaLungeTimer += dt;
      const bg = world.bananaGhosts[this.bananaLungeIdx];
      bg.group.visible = true;
      const rawT = Math.min(1, this.bananaLungeTimer / 0.72);
      // Accelerating lunge (ease-in) bursts out of the banana leaves directly into the player's face!
      const lungeT = rawT * rawT;
      bg.group.position.x = THREE.MathUtils.lerp(this._bananaStartPos.x, this._bananaStopPos.x, lungeT);
      bg.group.position.z = THREE.MathUtils.lerp(this._bananaStartPos.z, this._bananaStopPos.z, lungeT);
      bg.group.position.y = THREE.MathUtils.lerp(-0.1, 0.04, rawT);
      this._forcedLookVec.set(bg.group.position.x, 1.46, bg.group.position.z);
      forcedLookTarget = this._forcedLookVec;
      this.trackingTear = Math.max(this.trackingTear, 0.52 + rawT * 0.42);
      cameraShake = Math.max(cameraShake, 0.35 + rawT * 0.55);
      if (this.bananaLungeTimer >= 0.78) {
        this.bananaLungeActive = false;
        doomTriggered = 'banana_ghost';
        doomContextSide = this.bananaLungeSide;
      }
    } else {
      // Staring directly at a visible Ma Bụi Chuối (>= 1.35s within 6.5m) triggers her 3D lunge-out grab!
      let staredIdx = -1;
      for (let i = 0; i < world.bananaGhosts.length; i++) {
        const bg = world.bananaGhosts[i];
        if (!bg.group.visible) continue;
        const dx = bg.group.position.x - x;
        const dz = bg.group.position.z - z;
        const dist = Math.hypot(dx, dz);
        if (dist < 6.5 && dist > 0.01) {
          this._toGhostXZ.set(dx / dist, 0, dz / dist);
          if (forward.dot(this._toGhostXZ) > 0.55) {
            staredIdx = i;
            break;
          }
        }
      }
      if (staredIdx >= 0 && playerSpeed < 1.85) {
        this.bananaStareTimer += dt;
        this.trackingTear = Math.max(this.trackingTear, 0.32 + this.bananaStareTimer * 0.32);
        if (this.bananaStareTimer >= 1.35) {
          this.bananaStareTimer = 0;
          const bg = world.bananaGhosts[staredIdx];
          this.bananaLungeActive = true;
          this.bananaLungeIdx = staredIdx;
          this.bananaLungeSide = MAP_LAYOUT.BANANA_GHOSTS[staredIdx].side;
          this.bananaLungeTimer = 0;
          this.baitCallTimer = 0;
          this._bananaStartPos.copy(bg.group.position);
          const dx = this._bananaStartPos.x - playerPos.x;
          const dz = this._bananaStartPos.z - playerPos.z;
          const dist = Math.max(0.01, Math.hypot(dx, dz));
          const standoff = Math.min(dist, 0.95);
          this._bananaStopPos.set(
            playerPos.x + (dx / dist) * standoff,
            0.04,
            playerPos.z + (dz / dist) * standoff
          );
          bg.setHorrorForm(true);
          bg.playClip('LungeGrab', { loopOnce: true, forceRestart: true });
          audio.setNatureSilence(true);
          audio.playBananaSobbing(bg.group.position, 1.85, true);
          audio.triggerPlayerStartle(1.0);
          hud.showSubtitle('Nó lao ra khỏi bụi chuối!', 1.2, true);
        }
      } else {
        this.bananaStareTimer = Math.max(0, this.bananaStareTimer - dt * 1.8);
      }
    }

    let processionProgress = -1;
    let fogDensity = this.maGiauActive ? 0.084 : 0.055 + this.dread * 0.022;

    // Progressive 3-stage Chó Tru howling warning from afar -> medium -> close crossing!
    if (!this.triggeredChoTruFar && z < -404) {
      this.triggeredChoTruFar = true;
      audio.playDogHowl(new THREE.Vector3(-20, 1, -442), 0.25);
      hud.showSubtitle('Đằng xa có tiếng chó tru dài...', 3.2, false);
    }
    if (!this.triggeredChoTruMid && z < -420) {
      this.triggeredChoTruMid = true;
      audio.playDogHowl(new THREE.Vector3(-12, 1, -442), 0.52);
    }
    if (this.choTruState === 'pending' && z < -430) {
      this.choTruState = 'active';
      this.choTruTimer = 0;
      this.choTruViolated = false;
      this.choTruLookUpGrace = 0;
      audio.setNatureSilence(true);
      audio.playDogHowl(new THREE.Vector3(-8, 1, -442), 0.9);
      audio.triggerPlayerStartle(0.82);
      hud.showSubtitle('Ếch nhái im bặt... tiếng chó tru sát ngay trước mặt. Cúi mặt xuống đi chậm thôi!', 3.6, true);
    }

    if (this.choTruState === 'active') {
      this.choTruTimer += dt;
      fogDensity = 0.095;
      processionProgress = THREE.MathUtils.clamp((this.choTruTimer - 1.2) / 9.2, 0, 1);

      // Slow cautious pace when keeping head lowered!
      if (cameraPitch <= -0.35) {
        speedMultiplier = 0.7;
      }

      if (Math.abs(this.choTruTimer - 5.0) < dt) {
        audio.playDogHowl(new THREE.Vector3(8, 1, -442), 0.85);
      }

      // Chó Tru rules: NO phone flashlight, NO sprinting (slow/normal walk OK!), MUST keep head lowered (pitch <= -0.35).
      // Lighter [G] IS ALLOWED (NOT blown out!). Any violation drops Yang Flames straight to 1!
      if (!this.choTruViolated && this.choTruTimer > 1.8 && this.choTruTimer < 9.6 && z > -456) {
        const sprinting = playerSpeed > 2.08;
        const phoneBeamOn = flashlightOn;
        if (cameraPitch > -0.35) {
          this.choTruLookUpGrace += dt;
        } else {
          this.choTruLookUpGrace = Math.max(0, this.choTruLookUpGrace - dt * 2.0);
        }
        const lookedStraight = this.choTruLookUpGrace >= 0.85;

        if (phoneBeamOn || sprinting || lookedStraight) {
          this.choTruViolated = true;
          this.yangFlames = Math.min(this.yangFlames, 1);
          this.trackingTear = 0.95;
          this.dread = Math.min(1, this.dread + 0.35);
          cameraShake = Math.max(cameraShake, 0.72);
          audio.playFlameExtinguish();
          audio.triggerPlayerStartle(1.0);
          hud.setRulesCorrupted(true);
          hud.showSubtitle('Nó quay sang nhìn thẳng vô mình... hơi lạnh thấu tận xương!', 3.4, true);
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
          hud.showSubtitle('Tối thui không thấy đường... có đốm đèn mờ phía trước đang vẫy...', 3.2, true);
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

    // === MA GIẤU LOOP (ONLY TRIGGERED BY ACTUALLY ENTERING THE CEMETERY SHORTCUT TRAP AT -295!) ===
    const inForbiddenPath =
      x <= world.forbiddenPathZone.maxX &&
      z >= world.forbiddenPathZone.minZ &&
      z <= world.forbiddenPathZone.maxZ;

    if (this.maGiauCooldown <= 0 && inForbiddenPath) {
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

    // === RULE 1: DO NOT TURN AROUND (DISABLED IN CAFÉ SAFE ZONE & DURING FORCED REVEAL / TRAP CUTSCENES!) ===
    const normYaw = Math.atan2(Math.sin(cameraYaw), Math.cos(cameraYaw));
    const inHouseYard = x > 3.2;
    const inForcedScene =
      this.nonLaRevealActive ||
      this.bananaLungeActive ||
      this.fakeHouseTrapState !== 'idle' ||
      this.bridgeHoleSnared ||
      this.maDaBrokenRailSurging;
    const lookingBackward = !inHouseYard && !inForcedScene && Math.abs(normYaw) > 1.9;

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
        text: 'toi xom chua coi ky ban thien den vang nha minh dung vo lon nha kia',
        timeLabel: phoneClockText,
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

    // FAKE HOUSE GATE-SLAM TRAP:
    // Step inside -> Gate slams shut "ĐÙNG!" trapping you inside -> Turn toward gate (or 2.5s) ->
    // Hear "Đi vào nhà thôi con..." right behind your back -> Turn back toward house (or 3.0s) -> IMMEDIATE JUMPSCARE!
    if (this.fakeHouseTrapState === 'idle' && (inFake1 || inFake2)) {
      this.triggerFakeHouseGateSlam(inFake1 ? 1 : 2, world, audio, hud);
    } else if (this.fakeHouseTrapState === 'gate_slammed') {
      this.fakeTrapTimer += dt;
      if (forward.x < -0.55 || this.fakeTrapTimer >= 2.5) {
        this.fakeHouseTrapState = 'beckoned';
        this.fakeTrapTimer = 0;
        // Guarantee >= 1.50m separation even if player walked flush against the fake house wall (x > 6.5)!
        if (playerPos.x > 6.45) {
          playerPos.x = 6.45;
        }
        const behindX = Math.min(8.15, Math.max(playerPos.x + 1.55, 5.4));
        world.moveFakeGrandmaBehind(this.fakeTrapHouseIdx, behindX, z, playerPos);
        audio.playEerieWhisper(playerPos, forward, 1, true);
        audio.triggerPlayerStartle(0.9);
        hud.showSubtitle('"Đi vô nhà thôi con..."', 3.0, true);
      }
    } else if (this.fakeHouseTrapState === 'beckoned') {
      this.fakeTrapTimer += dt;
      this.trackingTear = Math.max(this.trackingTear, 0.42 + this.fakeTrapTimer * 0.16);
      if ((this.fakeTrapTimer >= 0.25 && forward.x > 0.45) || this.fakeTrapTimer >= 3.0) {
        this.fakeHouseTrapState = 'reveal_hold';
        this.fakeTrapTimer = 0;
        const rig = this.fakeTrapHouseIdx === 1 ? world.fakeHouse1Grandma : world.fakeHouse2Ghost;
        audio.playNonLaRevealLaugh(rig.group.position);
        audio.triggerPlayerStartle(1.0);
      }
    } else if (this.fakeHouseTrapState === 'reveal_hold') {
      // Brief 0.45s heart-stopping 3D close-up locking straight onto Grandma's transformed black-eyed grinning face!
      lockMovement = true;
      this.fakeTrapTimer += dt;
      const rig = this.fakeTrapHouseIdx === 1 ? world.fakeHouse1Grandma : world.fakeHouse2Ghost;
      this._forcedLookVec.set(rig.group.position.x, 1.48, rig.group.position.z);
      forcedLookTarget = this._forcedLookVec;
      this.trackingTear = 0.88;
      cameraShake = Math.max(cameraShake, 0.55);
      if (this.fakeTrapTimer >= 0.45) {
        doomTriggered = 'fake_home';
      }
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
        if (item.id === 'true_gate_open') {
          if (this.knockTestState === 'knocking') {
            // Only show the bait prompt once knocking has begun AND player walks back facing the closed iron gate!
            if (this.knockTestTimer < 1.1 || forward.x > -0.45) continue;
            activePromptLabel = '[E] Mở cổng ra coi';
            activePromptBait = true;
            activePromptAction = () => {
              world.openTrueGate();
              audio.playIronGateCreak(item.position);
              this.queuedDoom = 'knock_bait';
            };
            break;
          }
          // Already unlocked & walking inside yard before gate shuts -> hide prompt cleanly
          if (this.trueGateOpened) continue;
        }
        if (item.id === 'fake_house_1_enter' && this.fakeHouseTrapState !== 'idle') continue;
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
            const d = this.extinguishFlame('Cầm lên mới thấy... là tờ giấy tiền vàng bạc!', audio, hud);
            if (d) this.queuedDoom = d;
          } else if (item.id === 'fake_house_1_enter') {
            item.consumed = true;
            if (playerPos.x < 4.2) playerPos.x = 4.2;
            if (this.fakeHouseTrapState === 'idle') {
              this.triggerFakeHouseGateSlam(1, world, audio, hud);
            }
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
      activePromptLabel = '[E] Bắt máy: Ngoại đang gọi...';
      activePromptBait = true;
      activePromptAction = () => {
        this.fakeRingState = 'done';
        this.answeredCallsCount++;
        audio.playEerieWhisper(playerPos, forward, 1, false);
        if (this.answeredCallsCount >= 2 || this.yangFlames <= 1) {
          this.queuedDoom = 'answered_zalo_call';
        } else {
          const d = this.extinguishFlame('Đầu dây bên kia chỉ toàn tiếng thở...', audio, hud, 'answered_zalo_call');
          if (d) this.queuedDoom = d;
        }
      };
    }

    // Ông Chú Nón Lá prompt stays cleanly scoped near him (z in [-263.5, -252.0], dist <= 5.2m) — NEVER from far past the sign!
    const distToNonLa = Math.hypot(
      x - world.roadGhostRig.group.position.x,
      z - world.roadGhostRig.group.position.z
    );
    const nearNonLa =
      !this.nonLaRevealActive &&
      world.roadGhostRig.group.visible &&
      z <= -252.0 &&
      z >= -263.5 &&
      distToNonLa <= 5.2;
    if (!activePromptLabel && nearNonLa) {
      activePromptLabel = '[E] Chỉ đường: "Dạ chú đi hướng này..."';
      activePromptBait = true;
      activePromptAction = () => {
        this.baitCallTimer = 0;
        this.nonLaRevealActive = true;
        this.nonLaRevealTimer = 0;
        this._nonLaStartPos.copy(world.roadGhostRig.group.position);
        // Compute exact 1.10m standoff directly along player -> ghost direction so he NEVER glides through the camera!
        const dx = this._nonLaStartPos.x - playerPos.x;
        const dz = this._nonLaStartPos.z - playerPos.z;
        const dist = Math.max(0.01, Math.hypot(dx, dz));
        const standoff = Math.min(dist, 1.1);
        this._nonLaStopPos.set(
          playerPos.x + (dx / dist) * standoff,
          0,
          playerPos.z + (dz / dist) * standoff
        );
        world.roadGhostRig.playClip('LookUpGrin', { loopOnce: true, forceRestart: true });
        audio.setNatureSilence(true);
        audio.playNonLaRevealLaugh(world.roadGhostRig.group.position);
        audio.triggerPlayerStartle(1.0);
        hud.showSubtitle('"...Cảm ơn con..."', 1.4, true);
      };
    }

    if (!activePromptLabel && !this.nonLaRevealActive && !this.bananaLungeActive && this.baitCallTimer > 0 && this.baitCallPromptText) {
      activePromptLabel = this.baitCallPromptText;
      activePromptBait = true;
      activePromptAction = () => {
        this.baitCallTimer = 0;
        this.answeredCallsCount++;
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
    this._bestSpiritScore = 0;
    this._coldBlueAccum = 0;
    let gustBlowOut = false;
    this._spiritHint.active = false;

    if (!inCafeSafeZone) {
      // 1. Haunted flickering streetlamp with ghost underneath
      for (const sl of world.streetlamps) {
        if (sl.state === 'haunted_flicker') {
          const d = Math.abs(z - sl.z);
          if (d < 18) uncleanProximity = Math.max(uncleanProximity, 1 - d / 18);
          this.considerSpirit(x, z, sl.ghostBaseX, 1.3, sl.z - 0.55, 18, 0.95, 0.42);
        }
      }
      // 2. Ma Da canal cracks, broken rails & surge
      if (z < -208 && z > -256) {
        for (const rz of world.brokenRailZones) {
          const rx = rz.side * 1.45;
          const rzm = (rz.minZ + rz.maxZ) * 0.5;
          this.considerSpirit(x, z, rx, -0.2, rzm, 11.5, 0.85, 0.85);
        }
        for (const cz of world.bridgeCrackZones) {
          const cx = (cz.minX + cz.maxX) * 0.5;
          const czm = (cz.minZ + cz.maxZ) * 0.5;
          this.considerSpirit(x, z, cx, -0.3, czm, 9.5, 0.78, 0.78);
        }
      }
      if (this.maDaBrokenRailSurging || this.maDaRailStareTimer > 0.35 || this.bridgeHoleSnared) {
        uncleanProximity = Math.max(uncleanProximity, this.maDaBrokenRailSurging || this.bridgeHoleSnared ? 1.0 : 0.65);
        if (this.maDaBrokenRailSurging) {
          this._bestSpiritScore = 1.0;
          this._spiritHint.worldPos.set(this.maDaActiveSide * 1.48, 0.3, this.maDaActiveZ);
          this._spiritHint.active = true;
          this._coldBlueAccum = 1.0;
          if (!this.maDaGustSent) {
            this.maDaGustSent = true;
            gustBlowOut = true;
          }
        }
      } else {
        this.maDaGustSent = false;
      }
      // 3. Bridge Non La ghost (ONLY while visible — prevents phantom pull after Ma Giấu teleport!)
      if (world.roadGhostRig.group.visible) {
        const dRoadGhost = Math.hypot(x - world.roadGhostRig.group.position.x, z - world.roadGhostRig.group.position.z);
        if (dRoadGhost < 14) uncleanProximity = Math.max(uncleanProximity, 1 - dRoadGhost / 14);
        this.considerSpirit(
          x,
          z,
          world.roadGhostRig.group.position.x,
          1.4,
          world.roadGhostRig.group.position.z,
          15,
          0.85,
          0.38
        );
      }
      // 4. Visible Ma Bụi Chuối
      for (const bg of world.bananaGhosts) {
        if (bg.group.visible) {
          const d = Math.hypot(x - bg.group.position.x, z - bg.group.position.z);
          if (d < 16) uncleanProximity = Math.max(uncleanProximity, 1 - d / 16);
          this.considerSpirit(x, z, bg.group.position.x, 1.2, bg.group.position.z, 17, 0.96, 0.68);
        }
      }
      // 5. Chó Tru crossing procession (lighter STAYS LIT — bends strongly & turns cold spectral blue!)
      if (this.choTruState === 'active') {
        uncleanProximity = Math.max(uncleanProximity, 0.9);
        this.considerSpirit(x, z, 0, 1.2, MAP_LAYOUT.CHO_TRU_Z, 24, 1.0, 0.85);
      }
      // 6. Fake House shadowless figures (turns flame spectral blue, while True House at -674 stays warm!)
      const dFake1 = Math.hypot(x - world.fakeHouse1Grandma.group.position.x, z - world.fakeHouse1Grandma.group.position.z);
      const dFake2 = Math.hypot(x - world.fakeHouse2Ghost.group.position.x, z - world.fakeHouse2Ghost.group.position.z);
      if (dFake1 < 13) uncleanProximity = Math.max(uncleanProximity, 1 - dFake1 / 13);
      if (dFake2 < 13) uncleanProximity = Math.max(uncleanProximity, 1 - dFake2 / 13);
      this.considerSpirit(
        x,
        z,
        world.fakeHouse1Grandma.group.position.x,
        1.3,
        world.fakeHouse1Grandma.group.position.z,
        20,
        0.96,
        0.95
      );
      this.considerSpirit(
        x,
        z,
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
        this.considerSpirit(x, z, x - forward.x * 2.2, 1.4, z - forward.z * 2.2, 8, 0.72, 0.25);
      }
    }
    this._spiritHint.intensity = THREE.MathUtils.clamp(this._bestSpiritScore, 0, 1);
    this._spiritHint.coldBlue = THREE.MathUtils.clamp(this._coldBlueAccum, 0, 1);
    this._spiritHint.gustBlowOut = gustBlowOut;
    audio.updateUncleanProximity(dt, uncleanProximity);

    const r = this._result;
    r.dread = this.dread;
    r.chill = chill;
    r.trackingTear = this.trackingTear;
    r.fogDensity = fogDensity;
    r.processionProgress = processionProgress;
    r.cameraPitchKick = cameraPitchKick;
    r.cameraShake = cameraShake;
    r.clockText = clockText;
    r.phoneClockText = phoneClockText;
    r.clockGlitched = clockGlitched;
    r.signalBars = signalBars;
    r.incomingFakeCall = this.fakeRingState === 'ringing';
    r.doomTriggered = doomTriggered;
    r.doomContextSide = doomContextSide;
    r.trueEndingTriggered = trueEndingTriggered;
    r.lockMovement = lockMovement;
    r.speedMultiplier = speedMultiplier;
    r.eyeHeightOffset = eyeHeightOffset;
    r.forcedLookTarget = forcedLookTarget;
    r.activePromptLabel = activePromptLabel;
    r.activePromptBait = activePromptBait;
    r.activePromptAction = activePromptAction;
    r.spiritHint = this._spiritHint;
    return r;
  }
}
