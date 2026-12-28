import './style.css';
import * as THREE from 'three';
import { createVHSPipeline } from './render/vhsPass';
import { setPS1DreadWobble } from './render/ps1Material';
import { InHandPhoneRig } from './render/phoneRig';
import { InHandLighterRig } from './render/lighterRig';
import { AssetManager } from './assets/assetManager';
import { createRuralTextures } from './assets/textures';
import { buildSouthernWorld, TRUE_HOUSE_Z, type SouthernWorld } from './world/southernWorld';
import { PaddyStalkerSystem } from './world/paddyStalker';
import { createStrikeFaceRig, type StrikeFaceRig } from './world/entityMesh';
import { VHSSpatialAudioEngine } from './audio/audioEngine';
import { PhoneHUD } from './ui/phoneHUD';
import { FPSMonitor } from './ui/fpsMonitor';
import { TricksterDirector } from './horror/tricksterDirector';
import { DelayedJumpscareDirector } from './horror/jumpscareDirector';
import {
  loadSettings,
  saveSettings,
  type GameSettings,
  type RenderScalePreset,
  type VHSIntensityPreset,
} from './game/settings';
import { ENDINGS, formatHorrorClock, type DoomReason, type EndingType, type GamePhase } from './game/types';
import { StaminaSystem } from './game/stamina';

// === LOAD PERSISTED SETTINGS ===
const settings: GameSettings = loadSettings();

// === CORE THREE.JS PS1/VHS SETUP ===
const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: false,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(1);
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.info.autoReset = false;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x050911);
const fog = new THREE.FogExp2(0x050911, 0.056);
scene.fog = fog;

const camera = new THREE.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.08, 62);
camera.rotation.order = 'YXZ';
scene.add(camera);

// Moody Southern night moonlight
const ambientLight = new THREE.AmbientLight(0x1f2d47, 0.46);
scene.add(ambientLight);
const hemiLight = new THREE.HemisphereLight(0x2d4368, 0x0f1712, 0.38);
scene.add(hemiLight);

// Punchy wide smartphone LED flashlight (+13% reach: 43m) + close-range spill fill onto flanking rice stalks
const flashlight = new THREE.SpotLight(0xfff1d8, 78, 43, 0.62, 0.68, 1.02);
const flashlightTarget = new THREE.Object3D();
scene.add(flashlight, flashlightTarget);
flashlight.target = flashlightTarget;

const phoneSpillLight = new THREE.PointLight(0xaec4db, 5.4, 12.0, 1.35);
phoneSpillLight.position.set(0.18, -0.1, -0.35);
camera.add(phoneSpillLight);

// 3D In-hand smartphone rig attached to camera
const phoneRig = new InHandPhoneRig(camera);
phoneRig.setVisible(false);

const vhsPipeline = createVHSPipeline(renderer, scene, camera, settings.renderScale);
const audio = new VHSSpatialAudioEngine();
const hud = new PhoneHUD();
const fpsMonitor = new FPSMonitor();
const trickster = new TricksterDirector();
const jumpscareDirector = new DelayedJumpscareDirector();
const stamina = new StaminaSystem();
const assetManager = new AssetManager();

hud.onMessagePushed = (msg) => {
  phoneRig.notifySms(msg.text);
};

let world: SouthernWorld | null = null;
let stalker: PaddyStalkerSystem | null = null;
let strikeRig: StrikeFaceRig | null = null;
let lighterRig: InHandLighterRig | null = null;

// === GAME & PLAYER STATE ===
let phase: GamePhase = 'loading';
let isPaused = false;
let yaw = 0;
let pitch = -0.02;
const playerPos = new THREE.Vector3(0, 1.65, 3.0);
let velX = 0;
let velZ = 0;
let activeShake = 0;
const PLAYER_RADIUS = 0.34;
const EYE_HEIGHT = 1.65;
const BASE_FOV = 72;
let currentFov = BASE_FOV;

let flashlightOn = true;
let batteryPct = 25.0;
let batteryDeadNotified = false;
let lastSignalBars = 3;
let lastLockMovement = false;
let lastSpeedMult = 1.0;
let lastEyeOffset = 0.0;
let headBobPhase = 0;
let stepSoundCooldown = 0;
let currentPromptAction: (() => void) | null = null;

const keys = new Set<string>();
const menuOverlay = document.getElementById('menu-overlay')!;
const pauseOverlay = document.getElementById('pause-overlay')!;
const settingsOverlay = document.getElementById('settings-overlay')!;
const btnStart = document.getElementById('btn-start') as HTMLButtonElement;
const btnResume = document.getElementById('btn-resume') as HTMLButtonElement;
const btnRestartPause = document.getElementById('btn-restart-pause') as HTMLButtonElement;
const btnReplay = document.getElementById('btn-replay') as HTMLButtonElement;
const btnOpenSettingsMenu = document.getElementById('btn-open-settings-menu') as HTMLButtonElement;
const btnOpenSettingsPause = document.getElementById('btn-open-settings-pause') as HTMLButtonElement;
const btnCloseSettings = document.getElementById('btn-close-settings') as HTMLButtonElement;
const btnTestAudio = document.getElementById('btn-test-audio') as HTMLButtonElement;

// Settings inputs
const optMaster = document.getElementById('opt-master') as HTMLInputElement;
const optAmbience = document.getElementById('opt-ambience') as HTMLInputElement;
const optSfx = document.getElementById('opt-sfx') as HTMLInputElement;
const optBrightness = document.getElementById('opt-brightness') as HTMLInputElement;
const optScale = document.getElementById('opt-scale') as HTMLSelectElement;
const optVhs = document.getElementById('opt-vhs') as HTMLSelectElement;
const optSens = document.getElementById('opt-sens') as HTMLInputElement;
const optFps = document.getElementById('opt-fps') as HTMLInputElement;
const optInvert = document.getElementById('opt-invert') as HTMLInputElement;

const valMaster = document.getElementById('val-master')!;
const valAmbience = document.getElementById('val-ambience')!;
const valSfx = document.getElementById('val-sfx')!;
const valBrightness = document.getElementById('val-brightness')!;
const valSens = document.getElementById('val-sens')!;

function applySettingsToUIAndEngine(): void {
  optMaster.value = String(settings.masterVolume);
  optAmbience.value = String(settings.ambienceVolume);
  optSfx.value = String(settings.sfxVolume);
  optBrightness.value = String(settings.brightness);
  optScale.value = settings.renderScale;
  optVhs.value = settings.vhsIntensity;
  optSens.value = String(settings.mouseSensitivity);
  optFps.checked = settings.showFps;
  optInvert.checked = settings.invertY;

  valMaster.textContent = `${Math.round(settings.masterVolume * 100)}%`;
  valAmbience.textContent = `${Math.round(settings.ambienceVolume * 100)}%`;
  valSfx.textContent = `${Math.round(settings.sfxVolume * 100)}%`;
  valBrightness.textContent = `${Math.round(settings.brightness * 100)}%`;
  valSens.textContent = `${settings.mouseSensitivity.toFixed(1)}x`;

  audio.setVolumes(settings.masterVolume, settings.ambienceVolume, settings.sfxVolume);
  fpsMonitor.setVisible(settings.showFps);
  vhsPipeline.resize(window.innerWidth, window.innerHeight, settings.renderScale);
  saveSettings(settings);
}

applySettingsToUIAndEngine();

// Bind Pre-Game & Pause Settings Controls
optMaster.addEventListener('input', () => {
  settings.masterVolume = parseFloat(optMaster.value);
  applySettingsToUIAndEngine();
});
optAmbience.addEventListener('input', () => {
  settings.ambienceVolume = parseFloat(optAmbience.value);
  applySettingsToUIAndEngine();
});
optSfx.addEventListener('input', () => {
  settings.sfxVolume = parseFloat(optSfx.value);
  applySettingsToUIAndEngine();
});
optBrightness.addEventListener('input', () => {
  settings.brightness = parseFloat(optBrightness.value);
  applySettingsToUIAndEngine();
});
optScale.addEventListener('change', () => {
  settings.renderScale = optScale.value as RenderScalePreset;
  applySettingsToUIAndEngine();
});
optVhs.addEventListener('change', () => {
  settings.vhsIntensity = optVhs.value as VHSIntensityPreset;
  applySettingsToUIAndEngine();
});
optSens.addEventListener('input', () => {
  settings.mouseSensitivity = parseFloat(optSens.value);
  applySettingsToUIAndEngine();
});
optFps.addEventListener('change', () => {
  settings.showFps = optFps.checked;
  applySettingsToUIAndEngine();
});
optInvert.addEventListener('change', () => {
  settings.invertY = optInvert.checked;
  applySettingsToUIAndEngine();
});

btnOpenSettingsMenu.addEventListener('click', () => {
  settingsOverlay.classList.add('visible');
});
btnOpenSettingsPause.addEventListener('click', () => {
  settingsOverlay.classList.add('visible');
});
btnCloseSettings.addEventListener('click', () => {
  settingsOverlay.classList.remove('visible');
});
btnTestAudio.addEventListener('click', () => {
  audio.unlock();
  audio.setVolumes(settings.masterVolume, settings.ambienceVolume, settings.sfxVolume);
  audio.playPhoneBuzz(false);
  audio.playTapeStartClick();
});

function requestPointerLock(): void {
  if (document.pointerLockElement !== canvas) {
    try {
      const res = canvas.requestPointerLock() as unknown as Promise<void> | undefined;
      if (res && typeof res.catch === 'function') {
        res.catch(() => undefined);
      }
    } catch {
      // Ignore outside user gesture
    }
  }
}

function exitPointerLock(): void {
  if (document.pointerLockElement) {
    document.exitPointerLock();
  }
}

function startNewRun(): void {
  if (!world || !stalker || !strikeRig) return;

  audio.unlock();
  audio.setVolumes(settings.masterVolume, settings.ambienceVolume, settings.sfxVolume);
  audio.reset();
  audio.playTapeStartClick();

  const urlParams = new URLSearchParams(window.location.search);
  const zParam = Number(urlParams.get('z'));
  const startZ = Number.isFinite(zParam) && urlParams.has('z') ? THREE.MathUtils.clamp(zParam, -680, 18) : 3.0;
  playerPos.set(0, EYE_HEIGHT, startZ);
  velX = 0;
  velZ = 0;
  activeShake = 0;
  yaw = 0;
  pitch = -0.02;
  camera.position.copy(playerPos);
  camera.rotation.set(pitch, yaw, 0);
  fog.density = 0.056;
  _flashAim.set(0, 1.5, startZ - 12);
  stepSoundCooldown = 0;

  const batParam = Number(urlParams.get('bat'));
  batteryPct = Number.isFinite(batParam) && urlParams.has('bat') ? THREE.MathUtils.clamp(batParam, 0, 100) : 25.0;
  flashlightOn = batteryPct > 0;
  batteryDeadNotified = batteryPct <= 0;
  const stamParam = Number(urlParams.get('stamina'));
  const initStamina =
    Number.isFinite(stamParam) && urlParams.has('stamina') ? THREE.MathUtils.clamp(stamParam, 0, 100) : 100;
  stamina.reset(initStamina);
  const gasParam = Number(urlParams.get('gas'));
  const initGas = Number.isFinite(gasParam) && urlParams.has('gas') ? THREE.MathUtils.clamp(gasParam, 0, 100) : 66.0;
  const flamesParam = Number(urlParams.get('flames'));
  const initFlames =
    Number.isFinite(flamesParam) && urlParams.has('flames') ? THREE.MathUtils.clamp(flamesParam, 1, 3) : 3;
  currentFov = BASE_FOV;
  camera.fov = BASE_FOV;
  camera.updateProjectionMatrix();
  lastSignalBars = 3;
  lastLockMovement = false;
  lastSpeedMult = 1.0;
  lastEyeOffset = 0.0;
  headBobPhase = 0;
  currentPromptAction = null;
  keys.clear();

  phoneSpillLight.position.set(0.18, -0.1, -0.35);
  phoneSpillLight.color.setHex(0xaec4db);
  phoneSpillLight.distance = 12.0;
  phoneSpillLight.decay = 1.35;

  hud.reset();
  trickster.reset(world, hud, initFlames);
  stalker.reset();
  jumpscareDirector.reset(world, strikeRig);
  lighterRig?.reset(initGas);
  phoneRig.reset(batteryPct);

  if (urlParams.get('lighter') === '1' && lighterRig) {
    flashlightOn = false;
    lighterRig.strikeIgnite(initFlames);
  }

  phase = 'playing';
  isPaused = false;
  menuOverlay.classList.remove('visible');
  pauseOverlay.classList.remove('visible');
  settingsOverlay.classList.remove('visible');
  hud.setHudVisible(true);
  phoneRig.setIncomingCall(false);
  phoneRig.setVisible(true);
  requestPointerLock();
}

function triggerDoom(reason: DoomReason, contextSide: -1 | 1 = -1): void {
  if (phase !== 'playing') return;
  phase = 'doom_sequence';
  hud.togglePhone(false);
  currentPromptAction = null;
  jumpscareDirector.start(reason, camera, audio, hud, contextSide);
}

function finishEnding(endingType: EndingType): void {
  phase = 'ending';
  exitPointerLock();
  phoneRig.setVisible(false);
  lighterRig?.setVisible(false);
  phoneSpillLight.intensity = 0;
  audio.clearScheduledTimers();
  audio.setLighterBurnLoop(false);
  audio.silenceAllHorror();
  audio.setSubBassPressure(0);
  audio.setNatureSilence(endingType !== 'true_home');
  hud.showEnding(ENDINGS[endingType], {
    yangFlames: trickster.yangFlames,
    elapsedSec: trickster.elapsedSec,
  });
}

btnStart.addEventListener('click', () => {
  // Automatically enter full-screen mode on Start button click for maximum POV horror immersion!
  if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
    void document.documentElement.requestFullscreen().catch(() => undefined);
  }
  startNewRun();
});
btnReplay.addEventListener('click', () => startNewRun());
btnRestartPause.addEventListener('click', () => startNewRun());

btnResume.addEventListener('click', () => {
  if (phase === 'playing' || phase === 'doom_sequence') {
    isPaused = false;
    pauseOverlay.classList.remove('visible');
    settingsOverlay.classList.remove('visible');
    requestPointerLock();
  }
});

canvas.addEventListener('click', () => {
  if (
    (phase === 'playing' || phase === 'doom_sequence') &&
    !isPaused &&
    !hud.phoneOpen &&
    !settingsOverlay.classList.contains('visible')
  ) {
    audio.unlock();
    requestPointerLock();
  }
});

document.addEventListener('pointerlockchange', () => {
  const locked = document.pointerLockElement === canvas;
  if (!locked && phase === 'playing' && !hud.phoneOpen) {
    isPaused = true;
    keys.clear();
    audio.setLighterBurnLoop(false);
    pauseOverlay.classList.add('visible');
  } else if (locked) {
    isPaused = false;
    pauseOverlay.classList.remove('visible');
    settingsOverlay.classList.remove('visible');
  }
});

document.addEventListener('mousemove', (e) => {
  if (document.pointerLockElement !== canvas) return;
  if (phase !== 'playing' && phase !== 'doom_sequence') return;
  if (isPaused || hud.phoneOpen) return;

  const sens = 0.0022 * settings.mouseSensitivity;
  const ySign = settings.invertY ? 1 : -1;
  yaw -= e.movementX * sens;
  pitch = THREE.MathUtils.clamp(pitch + ySign * e.movementY * sens, -1.25, 1.15);
});

window.addEventListener('blur', () => {
  keys.clear();
});

function toggleFlashlight(): void {
  if (batteryPct <= 0) {
    flashlightOn = false;
    audio.playFlashlightClick();
    phoneRig.flashDeadBattery();
    const msg = lighterRig?.isOutOfGas
      ? 'Điện thoại hết pin, hột quẹt cũng cạn sạch gas rồi...'
      : trickster.yangFlames <= 1
        ? 'Điện thoại hết pin rồi... dương khí yếu quá, hột quẹt quẹt không lên.'
        : 'Điện thoại hết pin rồi... bấm [G] bật hột quẹt.';
    hud.showSubtitle(msg, 2.8, Boolean(lighterRig?.isOutOfGas || trickster.yangFlames <= 1));
  } else {
    flashlightOn = !flashlightOn;
    audio.playFlashlightClick();
    if (flashlightOn && lighterRig && lighterRig.isRaised) {
      lighterRig.stow();
      audio.playLighterClose();
      audio.setLighterBurnLoop(false);
    }
  }
}

function toggleLighter(): void {
  if (!lighterRig) return;
  if (lighterRig.isLit) {
    lighterRig.stow();
    audio.playLighterClose();
    audio.setLighterBurnLoop(false);
  } else {
    if (flashlightOn && !lighterRig.isOutOfGas && trickster.yangFlames > 1) {
      flashlightOn = false;
      audio.playFlashlightClick();
    }
    const res = lighterRig.strikeIgnite(trickster.yangFlames);
    audio.playLighterFlick(res.ignited);
    if (res.outOfGas) {
      hud.showSubtitle(
        batteryPct > 0
          ? 'Hột quẹt hết gas rồi... phải xài đèn điện thoại [F].'
          : 'Hết sạch gas, điện thoại cũng sập nguồn rồi...',
        2.8,
        batteryPct <= 0
      );
    } else if (res.blockedByYangOne) {
      hud.showSubtitle('Dương khí yếu quá... hột quẹt quẹt không lên lửa nữa, chỉ còn đèn điện thoại [F].', 3.0, true);
    } else if (res.misfired) {
      hud.showSubtitle('Đá lửa xẹt... âm khí nặng quá, quẹt chưa lên.', 1.7, false);
    }
  }
}

window.addEventListener('keydown', (e) => {
  if (e.code === 'Escape' && settingsOverlay.classList.contains('visible')) {
    settingsOverlay.classList.remove('visible');
    return;
  }
  if (phase !== 'playing' && phase !== 'doom_sequence') return;

  if (e.code === 'Tab') {
    e.preventDefault();
    if (phase === 'playing' && !isPaused) {
      if (batteryPct <= 0 && !hud.phoneOpen) {
        audio.playFlashlightClick();
        phoneRig.flashDeadBattery();
        hud.showSubtitle('Điện thoại sập nguồn (0%)...', 2.4, false);
        return;
      }
      const opened = hud.togglePhone();
      audio.playFlashlightClick();
      if (opened) {
        keys.clear();
        exitPointerLock();
      } else {
        requestPointerLock();
      }
    }
    return;
  }

  if (e.code === 'Escape' && hud.phoneOpen) {
    hud.togglePhone(false);
    requestPointerLock();
    return;
  }

  if (isPaused || hud.phoneOpen) return;
  keys.add(e.code);

  if (e.code === 'KeyF' && phase === 'playing') {
    toggleFlashlight();
  }

  if (e.code === 'KeyG' && phase === 'playing') {
    toggleLighter();
  }

  if (e.code === 'KeyE' && phase === 'playing' && currentPromptAction) {
    currentPromptAction();
  }
});

window.addEventListener('keyup', (e) => {
  keys.delete(e.code);
});

const handleResize = (): void => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  vhsPipeline.resize(window.innerWidth, window.innerHeight, settings.renderScale);
};
window.addEventListener('resize', handleResize);
document.addEventListener('fullscreenchange', handleResize);

function canStandAt(nx: number, nz: number): boolean {
  if (!world) return false;
  const cols = world.colliders;
  for (let i = 0; i < cols.length; i++) {
    const c = cols[i];
    if (!c.solid) continue;
    if (
      nx + PLAYER_RADIUS > c.minX &&
      nx - PLAYER_RADIUS < c.maxX &&
      nz + PLAYER_RADIUS > c.minZ &&
      nz - PLAYER_RADIUS < c.maxZ
    ) {
      return false;
    }
  }
  return true;
}

function moveWithCollision(dx: number, dz: number): void {
  if (!world) return;
  if (canStandAt(playerPos.x + dx, playerPos.z)) playerPos.x += dx;
  if (canStandAt(playerPos.x, playerPos.z + dz)) playerPos.z += dz;
}

// === ASYNC BOOTSTRAP (LIGHTWEIGHT <3MB ASSETS -> LOADS IN ~1 SECOND!) ===
async function bootstrap(): Promise<void> {
  await assetManager.init();
  const textures = createRuralTextures(assetManager);
  phoneRig.attachModel(assetManager);
  world = buildSouthernWorld(scene, assetManager, textures);
  stalker = new PaddyStalkerSystem(scene, assetManager, textures);
  strikeRig = createStrikeFaceRig(assetManager, textures);
  scene.add(strikeRig.group);
  lighterRig = new InHandLighterRig(camera, assetManager);

  audio.initFromAssets(assetManager);
  jumpscareDirector.initFromAssets(assetManager);

  phase = 'menu';
  btnStart.disabled = false;
  btnStart.textContent = 'BẮT ĐẦU ĐI VỀ NHÀ';
}

void bootstrap();

// === MAIN ZERO-GC 60 FPS GAME LOOP ===
const clock = new THREE.Clock();
const _lookDir = new THREE.Vector3();
const _flashOff = new THREE.Vector3();
const _desiredTarget = new THREE.Vector3();
const _flashAim = new THREE.Vector3(0, 1.5, -8);
const _audioCtxState = {
  isSprinting: false,
  fatigue01: 0,
  exhausted: false,
  onBridge: false,
  polePositionsZ: [] as number[],
  shrinePositions: [] as THREE.Vector3[],
};
const _stalkerCbs = {
  onPeekerDuck: (pos: THREE.Vector3) => {
    audio.playRiceSplash(pos);
    audio.triggerPlayerStartle(0.72);
  },
  onRustleStep: (pos: THREE.Vector3) => audio.playParallelRiceStep(pos),
  onLightningFlash: () => {
    audio.playDistantRumble();
    audio.triggerPlayerStartle(0.82);
  },
};

const _lighterParams = {
  walkBob: 0,
  isMoving: false,
  moveSpeed: 0,
  yaw: 0,
  dread: 0.12,
  yangFlames: 3,
  phoneOpen: false,
  spiritHint: null as import('./render/lighterRig').LighterSpiritHint | null,
};
const _phoneParams = {
  walkBob: 0,
  isMoving: false,
  dread: 0.12,
  yangFlames: 3,
  phoneOpen: false,
  flashlightOn: true,
  clock: '21:07',
  signalBars: 3,
  batteryPct: 25,
};
const _vhsParams = {
  dread: 0.16,
  chill: 0,
  fatigue: 0,
  trackingTear: 0.02,
  flash: 0,
  negativeFlash: 0,
  submergeTint: 0,
  eyelidBlackout: 0,
  brightness: settings.brightness,
  vhsIntensity: settings.vhsIntensity,
};

function animate(): void {
  requestAnimationFrame(animate);
  const frameStart = performance.now();
  const rawDt = clock.getDelta();
  const dt = Math.min(rawDt, 0.05);
  const elapsed = clock.getElapsedTime();
  renderer.info.reset();

  let dread = 0.16;
  let chill = 0.0;
  let fatigue = 0.0;
  let trackingTear = 0.02;
  let flashEffect = 0.0;
  let negativeFlash = 0.0;
  let submergeTint = 0.0;
  let eyelidBlackout = 0.0;
  let processionProgress = -1;

  if (world && (phase === 'menu' || phase === 'loading')) {
    phoneSpillLight.position.set(0.18, -0.1, -0.35);
    phoneSpillLight.color.setHex(0xaec4db);
    phoneSpillLight.distance = 12.0;
    phoneSpillLight.decay = 1.35;
    phoneSpillLight.intensity = 3.5;
    phoneRig.setVisible(false);
    lighterRig?.setVisible(false);
    // Warm Opening Café vantage panning softly toward the dark rural lane ahead!
    camera.position.set(1.2 + Math.sin(elapsed * 0.25) * 0.3, 1.65, 6.2);
    camera.rotation.set(-0.02, 0.22 + Math.sin(elapsed * 0.18) * 0.18, 0);
    flashlight.intensity = 52.0;
    flashlight.position.copy(camera.position);
    _lookDir.set(0, 0, -1).applyQuaternion(camera.quaternion);
    flashlightTarget.position.copy(camera.position).addScaledVector(_lookDir, 12);
    world.update(dt, elapsed, 0.12, -1, camera.position, flashlight.position, _lookDir, true, fog.density);
  } else if (world && stalker && phase === 'playing' && !isPaused) {
    const inMud = world.isInMudMargin(playerPos.x, playerPos.z);
    const onBridge = world.isOnWoodenBridge(playerPos.x, playerPos.z);
    const onTile = world.isOnTiledFloor(playerPos.x, playerPos.z);

    let targetVx = 0;
    let targetVz = 0;
    let forwardInput = 0;
    let strafeInput = 0;

    if (!hud.phoneOpen && !lastLockMovement) {
      if (keys.has('KeyW') || keys.has('ArrowUp')) forwardInput += 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) forwardInput -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) strafeInput += 1;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) strafeInput -= 1;
    }

    const hasMoveInput = !lastLockMovement && (forwardInput !== 0 || strafeInput !== 0);
    const wantsSprint =
      hasMoveInput && !hud.phoneOpen && (keys.has('ShiftLeft') || keys.has('ShiftRight')) && !inMud;
    const stam = stamina.update(dt, wantsSprint, hasMoveInput, inMud);
    const isSprinting = stam.canSprint;
    fatigue = stam.fatigue01;
    if (stam.justExhausted) {
      audio.playExhaustionGasp();
    }

    if (hasMoveInput) {
      const len = Math.hypot(forwardInput, strafeInput);
      forwardInput /= len;
      strafeInput /= len;

      const speed = (isSprinting ? 2.85 : 1.92) * stam.speedMultiplier * lastSpeedMult * (inMud ? 0.58 : 1.0);

      const fwdX = -Math.sin(yaw);
      const fwdZ = -Math.cos(yaw);
      const rightX = Math.cos(yaw);
      const rightZ = -Math.sin(yaw);

      targetVx = (fwdX * forwardInput + rightX * strafeInput) * speed;
      targetVz = (fwdZ * forwardInput + rightZ * strafeInput) * speed;
    }

    const targetFov = isSprinting ? 75.5 : BASE_FOV;
    if (Math.abs(currentFov - targetFov) > 0.02) {
      currentFov = THREE.MathUtils.lerp(currentFov, targetFov, Math.min(1, dt * 7.5));
      camera.fov = currentFov;
      camera.updateProjectionMatrix();
    }

    // Smooth inertia damping removes jitter when starting/stopping or crossing mud shoulder
    const accel = 1 - Math.exp(-13 * dt);
    velX += (targetVx - velX) * accel;
    velZ += (targetVz - velZ) * accel;
    const moveSpeed = Math.hypot(velX, velZ);

    if (moveSpeed > 0.04) {
      moveWithCollision(velX * dt, velZ * dt);
      headBobPhase += dt * (isSprinting ? 10.0 : 7.0);
      stepSoundCooldown -= dt;
      if (stepSoundCooldown <= 0) {
        audio.playFootstep(onBridge ? 'wood' : onTile ? 'tile' : inMud ? 'mud' : 'dirt', isSprinting);
        stepSoundCooldown = isSprinting ? 0.36 : 0.52;
      }
    }

    const chestHeave = fatigue > 0.22 ? Math.sin(elapsed * 4.4) * 0.011 * fatigue : 0;
    const bobY =
      (moveSpeed > 0.15 ? Math.sin(headBobPhase) * 0.036 : Math.sin(elapsed * 1.4) * 0.007) + chestHeave;
    const bobX = moveSpeed > 0.15 ? Math.cos(headBobPhase * 0.5) * 0.018 : 0;
    // Gently raise eye height by +0.24m when stepping onto Grandma's raised porch & living room!
    const porchLift =
      playerPos.x > 6.8 && playerPos.z < TRUE_HOUSE_Z + 6 && playerPos.z > TRUE_HOUSE_Z - 6 ? 0.24 : 0;

    activeShake = Math.max(0, activeShake - dt * 2.4);
    const shakeX = activeShake > 0.01 ? (Math.random() - 0.5) * 0.09 * activeShake : 0;
    const shakeY = activeShake > 0.01 ? (Math.random() - 0.5) * 0.09 * activeShake : 0;
    const shakeRoll = activeShake > 0.01 ? (Math.random() - 0.5) * 0.08 * activeShake : 0;

    camera.position.set(
      playerPos.x + bobX + shakeX,
      EYE_HEIGHT + porchLift + lastEyeOffset + bobY + shakeY,
      playerPos.z
    );
    camera.rotation.set(pitch, yaw, shakeRoll);

    // Real battery drain: 25% -> 0% (~4m23s torch ON at 0.095%/s -> pairs with 66% lighter gas & 12 streetlamps!)
    if (batteryPct > 0) {
      const drainRate = flashlightOn ? 0.095 : 0.008;
      batteryPct = Math.max(0, batteryPct - dt * drainRate);
    }
    if (batteryPct <= 0) {
      if (flashlightOn || !batteryDeadNotified) {
        flashlightOn = false;
        batteryDeadNotified = true;
        audio.playFlashlightClick();
        phoneRig.flashDeadBattery();
        if (hud.phoneOpen) {
          hud.togglePhone(false);
          requestPointerLock();
        }
        const gasLeft = lighterRig ? !lighterRig.isOutOfGas && trickster.yangFlames > 1 : false;
        hud.showSubtitle(
          gasLeft
            ? 'Điện thoại hết pin rồi... bấm [G] bật hột quẹt dự phòng.'
            : 'Điện thoại sập nguồn rồi... không còn ánh sáng nào nữa.',
          3.6,
          true
        );
      }
    }

    const lowBatFlicker =
      batteryPct > 0 && batteryPct <= 5 && Math.sin(elapsed * 23) * Math.sin(elapsed * 7.3) > 0.68 ? 0.45 : 1.0;
    const lowFlameFlicker = trickster.yangFlames <= 1 && Math.sin(elapsed * 29) > 0.72 ? 0.22 : 1.0;
    const lightMult = lowBatFlicker * lowFlameFlicker;
    flashlight.intensity = flashlightOn && batteryPct > 0 ? 78.0 * lightMult : 0.0;

    _flashOff.set(0.24, -0.2, -0.32).applyQuaternion(camera.quaternion);
    flashlight.position.copy(camera.position).add(_flashOff);
    _lookDir.set(0, 0, -1).applyQuaternion(camera.quaternion);
    _desiredTarget.copy(camera.position).addScaledVector(_lookDir, 12);
    _flashAim.lerp(_desiredTarget, Math.min(1, dt * 12));
    flashlightTarget.position.copy(_flashAim);

    const hasAnyPersonalLight = (flashlightOn && batteryPct > 0) || Boolean(lighterRig?.isLit);
    const dirResult = trickster.update(
      dt,
      playerPos,
      yaw,
      pitch,
      moveSpeed,
      flashlightOn,
      hasAnyPersonalLight,
      hud.phoneOpen,
      world,
      stalker,
      audio,
      hud
    );

    const stalkerOut = stalker.update(
      dt,
      playerPos,
      camera,
      flashlightOn,
      world.riceWindUniforms.uRustlePos.value,
      _stalkerCbs
    );

    dread = dirResult.dread;
    lastSignalBars = dirResult.signalBars;
    lastLockMovement = dirResult.lockMovement;
    lastSpeedMult = dirResult.speedMultiplier;
    lastEyeOffset = THREE.MathUtils.lerp(lastEyeOffset, dirResult.eyeHeightOffset, Math.min(1, dt * 10));
    if (dirResult.lockMovement) {
      velX = 0;
      velZ = 0;
    }
    if (dirResult.forcedLookTarget) {
      const tdx = dirResult.forcedLookTarget.x - camera.position.x;
      const tdy = dirResult.forcedLookTarget.y - camera.position.y;
      const tdz = dirResult.forcedLookTarget.z - camera.position.z;
      const targetYaw = Math.atan2(-tdx, -tdz);
      const targetPitch = Math.atan2(tdy, Math.max(0.05, Math.hypot(tdx, tdz)));
      const yawDelta = Math.atan2(Math.sin(targetYaw - yaw), Math.cos(targetYaw - yaw));
      yaw += yawDelta * Math.min(1, dt * 8.5);
      pitch = THREE.MathUtils.lerp(pitch, THREE.MathUtils.clamp(targetPitch, -1.2, 1.1), Math.min(1, dt * 8.5));
      camera.rotation.set(pitch, yaw, shakeRoll);
    }
    chill = dirResult.chill;
    if (dirResult.spiritHint.gustBlowOut && lighterRig && lighterRig.blowOut()) {
      audio.playLighterBlowOut();
      audio.setLighterBurnLoop(false);
      hud.showSubtitle('Gió lạnh thổi tắt ngọn lửa...', 2.5, true);
    }

    _lighterParams.walkBob = headBobPhase;
    _lighterParams.isMoving = moveSpeed > 0.15;
    _lighterParams.moveSpeed = moveSpeed;
    _lighterParams.yaw = yaw;
    _lighterParams.dread = dread;
    _lighterParams.yangFlames = trickster.yangFlames;
    _lighterParams.phoneOpen = hud.phoneOpen;
    _lighterParams.spiritHint = dirResult.spiritHint;
    const lighterOut = lighterRig ? lighterRig.update(dt, elapsed, camera, _lighterParams) : null;

    if (lighterOut?.justLowGasWarning) {
      hud.showSubtitle('Ngọn lửa yếu hẳn, chập chờn... hột quẹt sắp cạn gas.', 2.8, false);
    } else if (lighterOut?.justRanOutOfGas) {
      audio.playLighterBlowOut();
      audio.setLighterBurnLoop(false);
      hud.showSubtitle(
        batteryPct > 0
          ? 'Hột quẹt cạn sạch gas rồi... chuyển sang đèn điện thoại [F].'
          : 'Hột quẹt cạn sạch gas rồi... tối thui rồi.',
        3.2,
        true
      );
    } else if (lighterOut?.justSnuffedByYangOne) {
      audio.playLighterBlowOut();
      audio.setLighterBurnLoop(false);
      hud.showSubtitle('Dương khí yếu quá... ngọn lửa tắt ngúm hẳn.', 3.0, true);
    } else if (lighterOut?.justSnuffedByYin) {
      audio.playLighterBlowOut();
      audio.setLighterBurnLoop(false);
      hud.showSubtitle('Âm khí nặng làm ngọn lửa phụt tắt...', 2.2, true);
    }

    audio.setLighterBurnLoop(
      Boolean(lighterRig?.isLit),
      Math.min(1, moveSpeed / 2.85 + (dirResult.spiritHint.active ? dirResult.spiritHint.intensity * 0.5 : 0))
    );

    if (lighterOut && lighterOut.active) {
      phoneSpillLight.position.set(-0.16, -0.04, -0.78);
      phoneSpillLight.color.setHex(lighterOut.colorHex);
      phoneSpillLight.intensity = lighterOut.intensity;
      phoneSpillLight.distance = lighterOut.distance;
      phoneSpillLight.decay = lighterOut.decay;
    } else {
      phoneSpillLight.position.set(0.18, -0.1, -0.35);
      phoneSpillLight.color.setHex(0xaec4db);
      phoneSpillLight.intensity = batteryPct <= 0 ? 0.0 : flashlightOn ? 5.4 * lightMult : 0.45;
      phoneSpillLight.distance = 12.0;
      phoneSpillLight.decay = 1.35;
    }
    if (dirResult.cameraPitchKick !== 0) {
      pitch = THREE.MathUtils.clamp(pitch + dirResult.cameraPitchKick, -1.25, 1.15);
    }
    if (dirResult.cameraShake > activeShake) {
      activeShake = dirResult.cameraShake;
    }
    trackingTear = Math.max(dirResult.trackingTear, stalkerOut.lightningFlashIntensity * 0.42);
    flashEffect = stalkerOut.lightningFlashIntensity * 0.16;
    processionProgress = dirResult.processionProgress;
    fog.density = THREE.MathUtils.lerp(fog.density, dirResult.fogDensity, dt * 1.8);

    hud.setClock(dirResult.clockText, dirResult.phoneClockText, dirResult.clockGlitched);
    hud.setSignalAndBattery(dirResult.signalBars, batteryPct);
    hud.setPrompt(dirResult.activePromptLabel, dirResult.activePromptBait);
    currentPromptAction = dirResult.activePromptAction;

    phoneRig.setIncomingCall(dirResult.incomingFakeCall && batteryPct > 0);
    _phoneParams.walkBob = headBobPhase;
    _phoneParams.isMoving = moveSpeed > 0.15;
    _phoneParams.dread = dread;
    _phoneParams.yangFlames = trickster.yangFlames;
    _phoneParams.phoneOpen = hud.phoneOpen;
    _phoneParams.flashlightOn = flashlightOn;
    _phoneParams.clock = dirResult.phoneClockText;
    _phoneParams.signalBars = dirResult.signalBars;
    _phoneParams.batteryPct = batteryPct;
    phoneRig.update(dt, elapsed, _phoneParams);

    world.update(
      dt,
      elapsed,
      dread,
      processionProgress,
      camera.position,
      flashlight.position,
      _lookDir,
      flashlightOn,
      fog.density,
      stalkerOut.lightningFlashIntensity
    );
    _audioCtxState.isSprinting = isSprinting;
    _audioCtxState.fatigue01 = fatigue;
    _audioCtxState.exhausted = stam.exhausted;
    _audioCtxState.onBridge = onBridge;
    _audioCtxState.polePositionsZ = world.polePositionsZ;
    _audioCtxState.shrinePositions = world.shrinePositions;
    audio.update(dt, camera, dread, trickster.yangFlames, _audioCtxState);
    hud.update(dt);

    if (dirResult.trueEndingTriggered) {
      finishEnding('true_home');
    } else if (dirResult.doomTriggered) {
      triggerDoom(dirResult.doomTriggered, dirResult.doomContextSide);
    }
  } else if (world && strikeRig && phase === 'doom_sequence') {
    const seq = jumpscareDirector.update(
      dt,
      elapsed,
      camera,
      flashlight,
      strikeRig,
      world,
      audio,
      hud,
      finishEnding
    );

    if (Math.abs(currentFov - BASE_FOV) > 0.02) {
      currentFov = THREE.MathUtils.lerp(currentFov, BASE_FOV, Math.min(1, dt * 7.5));
      camera.fov = currentFov;
      camera.updateProjectionMatrix();
    }

    let doomMoving = false;
    if (!seq.lockMovement && !isPaused) {
      let forwardInput = 0;
      let strafeInput = 0;
      if (keys.has('KeyW') || keys.has('ArrowUp')) forwardInput += 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) forwardInput -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) strafeInput += 1;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) strafeInput -= 1;
      if (forwardInput !== 0 || strafeInput !== 0) {
        doomMoving = true;
        const len = Math.hypot(forwardInput, strafeInput);
        forwardInput /= len;
        strafeInput /= len;
        const speed = 1.9;
        const fwdX = -Math.sin(yaw);
        const fwdZ = -Math.cos(yaw);
        const rightX = Math.cos(yaw);
        const rightZ = -Math.sin(yaw);
        moveWithCollision(
          (fwdX * forwardInput + rightX * strafeInput) * speed * dt,
          (fwdZ * forwardInput + rightZ * strafeInput) * speed * dt
        );
        headBobPhase += dt * 6.5;
        stepSoundCooldown -= dt;
        if (stepSoundCooldown <= 0) {
          const onBridgeNow = world.isOnWoodenBridge(playerPos.x, playerPos.z);
          audio.playFootstep(onBridgeNow ? 'wood' : 'dirt', false);
          stepSoundCooldown = 0.52;
        }
      }
      camera.position.set(playerPos.x, EYE_HEIGHT + Math.sin(headBobPhase) * 0.025, playerPos.z);
    }

    phoneRig.setVisible(!seq.lockLook);
    lighterRig?.setVisible(!seq.lockLook);
    if (seq.lockLook) {
      audio.setLighterBurnLoop(false);
      phoneSpillLight.intensity = 0.0;
    } else {
      _lighterParams.walkBob = headBobPhase;
      _lighterParams.isMoving = doomMoving;
      _lighterParams.moveSpeed = doomMoving ? 1.9 : 0;
      _lighterParams.yaw = yaw;
      _lighterParams.dread = seq.dreadOverride ?? 0.25;
      _lighterParams.yangFlames = trickster.yangFlames;
      _lighterParams.phoneOpen = false;
      _lighterParams.spiritHint = null;
      const lighterOut = lighterRig ? lighterRig.update(dt, elapsed, camera, _lighterParams) : null;
      audio.setLighterBurnLoop(Boolean(lighterRig?.isLit), doomMoving ? 0.25 : 0.1);
      if (lighterOut && lighterOut.active) {
        phoneSpillLight.position.set(-0.16, -0.04, -0.78);
        phoneSpillLight.color.setHex(lighterOut.colorHex);
        phoneSpillLight.intensity = lighterOut.intensity;
        phoneSpillLight.distance = lighterOut.distance;
        phoneSpillLight.decay = lighterOut.decay;
      } else {
        phoneSpillLight.position.set(0.18, -0.1, -0.35);
        phoneSpillLight.color.setHex(0xaec4db);
        phoneSpillLight.intensity = flashlightOn && batteryPct > 0 ? 4.5 : 0.0;
        phoneSpillLight.distance = 12.0;
        phoneSpillLight.decay = 1.35;
      }
    }

    if (!seq.lockLook) {
      camera.rotation.set(pitch, yaw, 0);
      flashlight.position.copy(camera.position);
      _lookDir.set(0, 0, -1).applyQuaternion(camera.quaternion);
      flashlightTarget.position.copy(camera.position).addScaledVector(_lookDir, 10);
      flashlight.intensity = flashlightOn && batteryPct > 0 ? 72.0 : 0.0;

      // Keep fast-ticking 5x clock & authentic signal/yang state during short 3.5s exception walk
      trickster.elapsedSec += dt;
      const normalClock = formatHorrorClock(trickster.elapsedSec);
      hud.setClock(normalClock.full, normalClock.short, false);
      _phoneParams.walkBob = headBobPhase;
      _phoneParams.isMoving = doomMoving;
      _phoneParams.dread = seq.dreadOverride ?? 0.25;
      _phoneParams.yangFlames = trickster.yangFlames;
      _phoneParams.phoneOpen = false;
      _phoneParams.flashlightOn = flashlightOn;
      _phoneParams.clock = normalClock.short;
      _phoneParams.signalBars = lastSignalBars;
      _phoneParams.batteryPct = batteryPct;
      phoneRig.update(dt, elapsed, _phoneParams);
    }

    dread = seq.dreadOverride ?? 0.25;
    trackingTear = seq.trackingTear;
    flashEffect = seq.flash;
    negativeFlash = seq.negativeFlash;
    submergeTint = seq.submergeTint;
    eyelidBlackout = seq.eyelidBlackout;

    world.update(
      dt,
      elapsed,
      dread,
      -1,
      camera.position,
      flashlight.position,
      _lookDir,
      flashlightOn,
      fog.density,
      0
    );
    audio.update(dt, camera, dread, trickster.yangFlames);
    hud.update(dt);
  }

  setPS1DreadWobble(dread);
  _vhsParams.dread = dread;
  _vhsParams.chill = chill;
  _vhsParams.fatigue = fatigue;
  _vhsParams.trackingTear = trackingTear;
  _vhsParams.flash = flashEffect;
  _vhsParams.negativeFlash = negativeFlash;
  _vhsParams.submergeTint = submergeTint;
  _vhsParams.eyelidBlackout = eyelidBlackout;
  _vhsParams.brightness = settings.brightness;
  _vhsParams.vhsIntensity = settings.vhsIntensity;
  vhsPipeline.update(elapsed, _vhsParams);
  vhsPipeline.render();
  const workMs = performance.now() - frameStart;
  fpsMonitor.tick(rawDt, workMs, renderer);
}

animate();
