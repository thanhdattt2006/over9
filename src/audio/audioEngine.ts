import * as THREE from 'three';
import type { AssetManager } from '../assets/assetManager';
import type { JumpscareArchetype } from '../game/types';

type CC0AudioManifest = Record<string, string[]>;

/**
 * Sample-Backed 3D Spatial Horror Audio Engine (Real CC0 Recordings + Night Reverb):
 * - Loads 40 active CC0 real recorded clips (`public/assets/audio/cc0/manifest.json`) with seamless fallback
 * - Outdoor wet-night ConvolverNode reverb gives ghostly crying, moans, howls & thunder true distance & soul
 * - Multi-variation real recorded footsteps across 4 surfaces (`dirt`, `mud`, `wood` + creak, `tile`)
 * - Reactive Player Fear Breathing System (`triggerPlayerStartle`): sharp startled intake gasp + shaky panting
 * - 7 bespoke real-recorded horror strike signatures matching all 7 ghost jumpscare archetypes!
 */
export class VHSSpatialAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private natureGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private horrorGain: GainNode | null = null;
  private reverbSend: GainNode | null = null;
  private droneGain: GainNode | null = null;
  private subBassGain: GainNode | null = null;
  private cafeAmbienceGain: GainNode | null = null;
  private lighterBurnSource: AudioBufferSourceNode | null = null;
  private lighterBurnGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private customBuffers = new Map<string, AudioBuffer>();
  private cc0Banks = new Map<string, AudioBuffer[]>();
  private customAmbienceStarted = false;
  private cc0CricketsStarted = false;

  // Scratch vectors (zero GC per frame)
  private readonly _camPos = new THREE.Vector3();
  private readonly _camFwd = new THREE.Vector3();
  private readonly _camUp = new THREE.Vector3();
  private readonly _tmpPos = new THREE.Vector3();
  private readonly _tmpBack = new THREE.Vector3();
  private readonly _tmpRight = new THREE.Vector3();
  private readonly _worldUp = new THREE.Vector3(0, 1, 0);

  private cricketTimer = 0.6;
  private bullfrogTimer = 1.8;
  private windTimer = 4.2;
  private waterTimer = 1.4;
  private poleBuzzTimer = 1.0;
  private crackleTimer = 0.8;
  private eerieSighTimer = 19.0;
  private cafeChatterTimer = 0.9;
  private heartbeatTimer = 0;
  private breathTimer = 1.5;
  private sprintBreathTimer = 0;

  // Reactive Player Fear / Escalating Unclean-Presence Breathing State
  private adrenalineTimer = 0;
  private adrenalineIntensity = 0;
  private uncleanExposure = 0;
  private startleCooldown = 0;
  private lastFootstepIdx = -1;
  private readonly pendingTimeouts = new Set<number>();

  private natureMuted = false;
  private initialized = false;
  private masterVol = 0.85;
  private ambienceVol = 0.85;
  private sfxVol = 0.9;
  private pendingCustomUrls: Record<string, string | null> = {};

  private scheduleTimeout(fn: () => void, ms: number): void {
    const id = window.setTimeout(() => {
      this.pendingTimeouts.delete(id);
      fn();
    }, ms);
    this.pendingTimeouts.add(id);
  }

  public clearScheduledTimers(): void {
    for (const id of this.pendingTimeouts) {
      window.clearTimeout(id);
    }
    this.pendingTimeouts.clear();
  }

  public reset(): void {
    this.clearScheduledTimers();
    this.adrenalineTimer = 0;
    this.adrenalineIntensity = 0;
    this.uncleanExposure = 0;
    this.startleCooldown = 0;
    this.heartbeatTimer = 0;
    this.breathTimer = 1.5;
    this.sprintBreathTimer = 0;
    this.eerieSighTimer = 19.0;
    this.setLighterBurnLoop(false);
    this.setSubBassPressure(0);
    this.setNatureSilence(false);
    this.restoreHorrorBus();
  }

  public initFromAssets(assets: AssetManager): void {
    this.pendingCustomUrls = { ...assets.customManifest.audio };
  }

  public unlock(): void {
    if (this.initialized && this.ctx) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }

    const AudioCtx =
      window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    this.ctx = ctx;

    const masterGain = ctx.createGain();
    masterGain.gain.value = this.masterVol;

    const tapeWarmth = ctx.createBiquadFilter();
    tapeWarmth.type = 'lowpass';
    tapeWarmth.frequency.value = 6800;

    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -5;
    compressor.knee.value = 14;
    compressor.ratio.value = 5;
    compressor.attack.value = 0.004;
    compressor.release.value = 0.22;

    masterGain.connect(tapeWarmth);
    tapeWarmth.connect(compressor);
    compressor.connect(ctx.destination);
    this.masterGain = masterGain;

    // Separate Ambience & SFX buses controlled by Settings
    const natureGain = ctx.createGain();
    natureGain.gain.value = 0.72 * this.ambienceVol;
    natureGain.connect(masterGain);
    this.natureGain = natureGain;

    const sfxGain = ctx.createGain();
    sfxGain.gain.value = this.sfxVol;
    sfxGain.connect(masterGain);
    this.sfxGain = sfxGain;

    const horrorGain = ctx.createGain();
    horrorGain.gain.value = 1.0;
    horrorGain.connect(sfxGain);
    this.horrorGain = horrorGain;

    // Synthesized Outdoor Humid Night Wetland Reverb Impulse (1.85s airy tail for haunting ghosts!)
    const revLen = Math.floor(ctx.sampleRate * 1.85);
    const revBuf = ctx.createBuffer(2, revLen, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const data = revBuf.getChannelData(c);
      for (let i = 0; i < revLen; i++) {
        const t = i / revLen;
        const decay = Math.pow(1 - t, 2.7);
        data[i] = (Math.random() * 2 - 1) * decay * 0.45;
      }
    }
    const reverbNode = ctx.createConvolver();
    reverbNode.buffer = revBuf;
    const revLp = ctx.createBiquadFilter();
    revLp.type = 'lowpass';
    revLp.frequency.value = 2600;
    const reverbSend = ctx.createGain();
    reverbSend.gain.value = 0.34;
    reverbSend.connect(reverbNode);
    reverbNode.connect(revLp);
    revLp.connect(horrorGain);
    this.reverbSend = reverbSend;

    // 2.5s white noise buffer for subtle wind/hiss/leaves
    const len = Math.floor(ctx.sampleRate * 2.5);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      ch[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buf;

    // 1. Subtle VHS tape hiss bed
    const hissSrc = ctx.createBufferSource();
    hissSrc.buffer = buf;
    hissSrc.loop = true;
    const hissFilter = ctx.createBiquadFilter();
    hissFilter.type = 'bandpass';
    hissFilter.frequency.value = 3200;
    hissFilter.Q.value = 0.9;
    const hissGain = ctx.createGain();
    hissGain.gain.value = 0.01;
    hissSrc.connect(hissFilter);
    hissFilter.connect(hissGain);
    hissGain.connect(masterGain);
    hissSrc.start();

    // 2. Continuous humid Southern night breeze bed
    const nightWindSrc = ctx.createBufferSource();
    nightWindSrc.buffer = buf;
    nightWindSrc.loop = true;
    const windLow = ctx.createBiquadFilter();
    windLow.type = 'lowpass';
    windLow.frequency.value = 270;
    const windGain = ctx.createGain();
    windGain.gain.value = 0.05;
    nightWindSrc.connect(windLow);
    windLow.connect(windGain);
    windGain.connect(natureGain);
    nightWindSrc.start();

    // 3. Eerie low dread drone
    const droneOsc = ctx.createOscillator();
    droneOsc.type = 'sawtooth';
    droneOsc.frequency.value = 43;
    const droneFilter = ctx.createBiquadFilter();
    droneFilter.type = 'lowpass';
    droneFilter.frequency.value = 105;
    const droneGain = ctx.createGain();
    droneGain.gain.value = 0.0;
    droneOsc.connect(droneFilter);
    droneFilter.connect(droneGain);
    droneGain.connect(horrorGain);
    droneOsc.start();
    this.droneGain = droneGain;

    // 4. Beat 3 dead-silence sub-bass pressure tone
    const subOsc = ctx.createOscillator();
    subOsc.type = 'sine';
    subOsc.frequency.value = 38;
    const subGain = ctx.createGain();
    subGain.gain.value = 0.0;
    subOsc.connect(subGain);
    subGain.connect(masterGain);
    subOsc.start();
    this.subBassGain = subGain;

    // 5. Warm roadside Café hum / distant fan & radio bed (fades cleanly to 0 past z = -14!)
    const cafeGain = ctx.createGain();
    cafeGain.gain.value = 0.0;
    cafeGain.connect(natureGain);
    const cafeNoise = ctx.createBufferSource();
    cafeNoise.buffer = buf;
    cafeNoise.loop = true;
    const cafeBp = ctx.createBiquadFilter();
    cafeBp.type = 'bandpass';
    cafeBp.frequency.value = 540;
    cafeBp.Q.value = 1.6;
    const cafeBedG = ctx.createGain();
    cafeBedG.gain.value = 0.05;
    cafeNoise.connect(cafeBp);
    cafeBp.connect(cafeBedG);
    cafeBedG.connect(cafeGain);
    cafeNoise.start();
    this.cafeAmbienceGain = cafeGain;

    this.initialized = true;
    void this.decodeCustomAudios();
    void this.loadCC0AudioBank();
  }

  private async decodeCustomAudios(): Promise<void> {
    if (!this.ctx) return;
    for (const [slot, url] of Object.entries(this.pendingCustomUrls)) {
      if (!url) continue;
      try {
        const res = await fetch(url);
        if (!res.ok) continue;
        const arr = await res.arrayBuffer();
        const decoded = await this.ctx.decodeAudioData(arr);
        this.customBuffers.set(slot, decoded);
        if (slot === 'southern_night_ambience' && !this.customAmbienceStarted && this.natureGain) {
          this.customAmbienceStarted = true;
          const src = this.ctx.createBufferSource();
          src.buffer = decoded;
          src.loop = true;
          const g = this.ctx.createGain();
          g.gain.value = 0.55;
          src.connect(g);
          g.connect(this.natureGain);
          src.start();
        }
      } catch {
        // Ignore missing optional custom audio
      }
    }
  }

  private async loadCC0AudioBank(): Promise<void> {
    if (!this.ctx) return;
    try {
      const res = await fetch('./assets/audio/cc0/manifest.json');
      if (!res.ok) return;
      const manifest = (await res.json()) as CC0AudioManifest;

      const tasks: Array<Promise<void>> = [];
      for (const [group, urls] of Object.entries(manifest)) {
        const list: AudioBuffer[] = [];
        this.cc0Banks.set(group, list);
        for (const url of urls) {
          tasks.push(
            (async () => {
              try {
                const r = await fetch(url);
                if (!r.ok || !this.ctx) return;
                const ab = await r.arrayBuffer();
                const decoded = await this.ctx.decodeAudioData(ab);
                list.push(decoded);
                if (
                  group === 'crickets_loop' &&
                  !this.cc0CricketsStarted &&
                  !this.customAmbienceStarted &&
                  this.natureGain
                ) {
                  this.cc0CricketsStarted = true;
                  const src = this.ctx.createBufferSource();
                  src.buffer = decoded;
                  src.loop = true;
                  const lp = this.ctx.createBiquadFilter();
                  lp.type = 'lowpass';
                  lp.frequency.value = 5400;
                  const g = this.ctx.createGain();
                  g.gain.value = 0.19;
                  src.connect(lp);
                  lp.connect(g);
                  g.connect(this.natureGain);
                  src.start();
                }
              } catch {
                // Skip individual decode error gracefully
              }
            })()
          );
        }
      }
      await Promise.all(tasks);
    } catch {
      // Fallback gracefully to Web Audio procedural synthesis
    }
  }

  private pickBankBuffer(group: string, avoidIndex = -1): { buf: AudioBuffer; index: number } | null {
    const arr = this.cc0Banks.get(group);
    if (!arr || arr.length === 0) return null;
    if (arr.length === 1) return { buf: arr[0], index: 0 };
    let idx = Math.floor(Math.random() * arr.length);
    if (idx === avoidIndex) idx = (idx + 1) % arr.length;
    return { buf: arr[idx], index: idx };
  }

  private playBufferClip(
    buf: AudioBuffer,
    options: {
      bus?: 'horror' | 'sfx' | 'nature' | 'master';
      worldPos?: THREE.Vector3;
      gain?: number;
      rate?: number;
      offset?: number;
      duration?: number;
      reverbWet?: number;
      filterType?: BiquadFilterType;
      filterFreq?: number;
      filterQ?: number;
      fadeIn?: number;
      fadeOut?: number;
      refDistance?: number;
      maxDistance?: number;
    } = {}
  ): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const target =
      options.bus === 'nature'
        ? this.natureGain
        : options.bus === 'sfx'
        ? this.sfxGain
        : options.bus === 'master'
        ? this.masterGain
        : this.horrorGain;
    if (!target) return;

    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const rate = options.rate ?? 1.0;
    src.playbackRate.value = rate;

    const offset = Math.min(options.offset ?? 0, Math.max(0, buf.duration - 0.1));
    const maxAvail = Math.max(0.08, (buf.duration - offset) / rate);
    const dur = options.duration ? Math.min(options.duration, maxAvail) : maxAvail;

    let head: AudioNode = src;
    if (options.filterType && options.filterFreq) {
      const f = this.ctx.createBiquadFilter();
      f.type = options.filterType;
      f.frequency.value = options.filterFreq;
      if (options.filterQ) f.Q.value = options.filterQ;
      head.connect(f);
      head = f;
    }

    const g = this.ctx.createGain();
    const peakGain = options.gain ?? 0.6;
    const fadeIn = options.fadeIn ?? 0.015;
    const fadeOut = Math.min(options.fadeOut ?? 0.08, dur * 0.45);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(peakGain, now + fadeIn);
    if (dur > fadeIn + fadeOut + 0.02) {
      g.gain.setValueAtTime(peakGain, now + dur - fadeOut);
    }
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);

    head.connect(g);
    let outNode: AudioNode = g;
    if (options.worldPos) {
      const panner = this.createPanner(options.worldPos, options.refDistance ?? 1.6, options.maxDistance ?? 36);
      g.connect(panner);
      outNode = panner;
    }

    outNode.connect(target);
    if (options.reverbWet && options.reverbWet > 0 && this.reverbSend) {
      const wet = this.ctx.createGain();
      wet.gain.value = options.reverbWet;
      outNode.connect(wet);
      wet.connect(this.reverbSend);
    }

    src.start(now, offset, dur * rate);
  }

  private playCustomSlot(
    slot: string,
    worldPos?: THREE.Vector3,
    gainVal = 0.85,
    bus: 'horror' | 'sfx' | 'master' = 'horror'
  ): boolean {
    const buf = this.customBuffers.get(slot);
    if (!buf) return false;
    this.playBufferClip(buf, { bus, worldPos, gain: gainVal, reverbWet: worldPos ? 0.25 : 0 });
    return true;
  }

  public setVolumes(master: number, ambience: number, sfx: number): void {
    this.masterVol = Math.max(0, Math.min(1, master));
    this.ambienceVol = Math.max(0, Math.min(1, ambience));
    this.sfxVol = Math.max(0, Math.min(1, sfx));
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (this.masterGain) this.masterGain.gain.setTargetAtTime(this.masterVol, now, 0.05);
    if (this.natureGain && !this.natureMuted) {
      this.natureGain.gain.setTargetAtTime(0.72 * this.ambienceVol, now, 0.05);
    }
    if (this.sfxGain) this.sfxGain.gain.setTargetAtTime(this.sfxVol, now, 0.05);
  }

  public setNatureSilence(muted: boolean): void {
    this.natureMuted = muted;
    if (this.natureGain && this.ctx) {
      this.natureGain.gain.setTargetAtTime(muted ? 0.0 : 0.72 * this.ambienceVol, this.ctx.currentTime, 0.12);
    }
  }

  public setSubBassPressure(level: number): void {
    if (this.subBassGain && this.ctx) {
      this.subBassGain.gain.setTargetAtTime(Math.max(0, Math.min(0.24, level)), this.ctx.currentTime, 0.25);
    }
  }

  public silenceAllHorror(): void {
    if (!this.ctx || !this.horrorGain || !this.droneGain) return;
    const now = this.ctx.currentTime;
    this.horrorGain.gain.setTargetAtTime(0.0, now, 0.14);
    this.droneGain.gain.setTargetAtTime(0.0, now, 0.14);
    this.adrenalineTimer = 0;
    this.uncleanExposure = 0;
  }

  /**
   * Escalates player heavy panting smoothly louder & faster whenever facing/passing something unclean!
   */
  public updateUncleanProximity(dt: number, proximity01: number): void {
    const p = THREE.MathUtils.clamp(proximity01, 0, 1);
    if (p > 0.12) {
      // Builds up heavier & louder the longer/closer you face an unclean presence!
      this.uncleanExposure = Math.min(1.0, this.uncleanExposure + dt * (0.28 + p * 0.42));
      this.adrenalineIntensity = Math.max(this.adrenalineIntensity, this.uncleanExposure);
      this.adrenalineTimer = Math.max(this.adrenalineTimer, 2.8);
    } else {
      this.uncleanExposure = Math.max(0, this.uncleanExposure - dt * 0.24);
    }
  }

  public restoreHorrorBus(): void {
    if (!this.ctx || !this.horrorGain) return;
    this.horrorGain.gain.setTargetAtTime(1.0, this.ctx.currentTime, 0.15);
  }

  /**
   * REACTIVE PLAYER FEAR BREATHING & GASP:
   * Triggers a sharp startled human intake gasp + heartbeat burst + 5–8s elevated shaky panting
   * whenever the player spots an entity, sees heat lightning figures, gets ambushed by a falling coconut, etc.!
   */
  public triggerPlayerStartle(intensity = 0.75): void {
    if (!this.ctx || !this.sfxGain) return;
    const clamped = THREE.MathUtils.clamp(intensity, 0.25, 1.0);

    // Refresh adrenaline panting window
    this.adrenalineTimer = Math.max(this.adrenalineTimer, 4.8 + clamped * 3.8);
    this.adrenalineIntensity = Math.max(this.adrenalineIntensity, clamped);

    if (this.startleCooldown > 0) return;
    this.startleCooldown = 2.9;

    // Immediate sharp startled gasp from real recorded CC0 horror breathing clip!
    const pick = this.pickBankBuffer('horror_breathing') ?? this.pickBankBuffer('breathing_tired');
    if (pick) {
      const startOff = Math.random() * Math.max(0, pick.buf.duration - 1.1);
      this.playBufferClip(pick.buf, {
        bus: 'sfx',
        gain: 0.34 + clamped * 0.24,
        rate: 1.12 + clamped * 0.12,
        offset: startOff,
        duration: 0.72,
        filterType: 'bandpass',
        filterFreq: 1350,
        filterQ: 0.9,
        fadeIn: 0.03,
        fadeOut: 0.22,
      });
    } else {
      this.playNervousBreath(0.14 * clamped);
    }

    // Immediate thumping fear heartbeat
    this.playHeartbeat(0.16 + clamped * 0.14);
    this.breathTimer = 1.05;
  }

  public update(
    dt: number,
    camera: THREE.Camera,
    dread: number,
    yangFlames: number,
    context?: {
      isSprinting?: boolean;
      fatigue01?: number;
      exhausted?: boolean;
      onBridge?: boolean;
      polePositionsZ?: number[];
      shrinePositions?: THREE.Vector3[];
    }
  ): void {
    if (!this.initialized || !this.ctx) return;

    this.startleCooldown = Math.max(0, this.startleCooldown - dt);

    const listener = this.ctx.listener;
    camera.getWorldPosition(this._camPos);
    this._camFwd.set(0, 0, -1).applyQuaternion(camera.quaternion).normalize();
    this._camUp.set(0, 1, 0).applyQuaternion(camera.quaternion).normalize();

    if (listener.positionX) {
      listener.positionX.value = this._camPos.x;
      listener.positionY.value = this._camPos.y;
      listener.positionZ.value = this._camPos.z;
      listener.forwardX.value = this._camFwd.x;
      listener.forwardY.value = this._camFwd.y;
      listener.forwardZ.value = this._camFwd.z;
      listener.upX.value = this._camUp.x;
      listener.upY.value = this._camUp.y;
      listener.upZ.value = this._camUp.z;
    }

    if (this.droneGain) {
      this.droneGain.gain.setTargetAtTime(Math.max(0, dread * 0.13), this.ctx.currentTime, 0.3);
    }

    // Elevated & escalating heavy panting + heartbeat whenever facing unclean presences OR after scares!
    const fearActive = this.adrenalineTimer > 0 || this.uncleanExposure > 0.12 || (yangFlames < 3 && dread > 0.22);
    if (this.adrenalineTimer > 0) {
      this.adrenalineTimer = Math.max(0, this.adrenalineTimer - dt);
      if (this.adrenalineTimer <= 0) this.adrenalineIntensity = this.uncleanExposure;
    }

    if (fearActive) {
      const fearLevel = THREE.MathUtils.clamp(
        Math.max(this.uncleanExposure, this.adrenalineIntensity, (3 - yangFlames) * 0.42 + dread * 0.35),
        0,
        1
      );
      this.heartbeatTimer -= dt;
      if (this.heartbeatTimer <= 0) {
        this.heartbeatTimer = Math.max(0.42, 0.96 - fearLevel * 0.42);
        this.playHeartbeat(0.1 + fearLevel * 0.15);
      }

      this.breathTimer -= dt;
      if (this.breathTimer <= 0) {
        // Progressively faster (2.05s -> 0.88s) & noticeably louder (0.22 -> 0.62) as unclean presence intensifies!
        this.breathTimer = Math.max(0.88, 2.05 - fearLevel * 1.12);
        this.playRealPlayerBreath(0.22 + fearLevel * 0.4, 0.95 + fearLevel * 0.2);
        this.sprintBreathTimer = Math.max(this.sprintBreathTimer, 0.58);
      }
    }

    // Realistic progressive sprint & post-sprint exhaustion breathing (real CC0 breathing_tired.wav!)
    const fatigue = THREE.MathUtils.clamp(context?.fatigue01 ?? 0, 0, 1);
    const isExhausted = Boolean(context?.exhausted);
    if (context?.isSprinting || fatigue > 0.16) {
      this.sprintBreathTimer -= dt;
      if (this.sprintBreathTimer <= 0) {
        this.sprintBreathTimer = isExhausted ? 0.64 : THREE.MathUtils.lerp(0.96, 0.68, fatigue);
        const gain = isExhausted ? 0.4 : THREE.MathUtils.lerp(0.11, 0.35, fatigue);
        const rate = isExhausted ? 1.07 : THREE.MathUtils.lerp(1.01, 1.13, fatigue);
        this.playTiredBreath(gain, rate, isExhausted ? 1.08 : 0.92);
      }
    } else {
      this.sprintBreathTimer = Math.min(this.sprintBreathTimer, 0.35);
    }

    if (this.natureMuted) return;

    // Warm roadside Café distant chatter / old rural radio chords (fades away cleanly past z = -14!)
    if (this.cafeAmbienceGain) {
      const cafeProximity = THREE.MathUtils.clamp((this._camPos.z + 15) / 20, 0, 1);
      this.cafeAmbienceGain.gain.setTargetAtTime(cafeProximity * 0.9, this.ctx.currentTime, 0.25);
      if (cafeProximity > 0.08) {
        this.cafeChatterTimer -= dt;
        if (this.cafeChatterTimer <= 0) {
          this.cafeChatterTimer = 2.4 + Math.random() * 2.2;
          this.playCafeRadioPhrase(cafeProximity);
        }
      }
    }

    // Only synthesize occasional crickets if CC0 crickets loop hasn't started yet
    if (!this.cc0CricketsStarted && !this.customAmbienceStarted) {
      this.cricketTimer -= dt;
      if (this.cricketTimer <= 0) {
        this.cricketTimer = 0.52 + Math.random() * 0.9;
        this.playCricketChirp(this._camPos);
      }
    }

    // Authentic Southern bullfrogs (ễnh ương) across flooded fields
    this.bullfrogTimer -= dt;
    if (this.bullfrogTimer <= 0) {
      this.bullfrogTimer = 2.4 + Math.random() * 3.4;
      this.playSouthernBullfrog(this._camPos);
    }

    this.windTimer -= dt;
    if (this.windTimer <= 0) {
      this.windTimer = 4.6 + Math.random() * 4.5;
      this.playRiceWindSwish(this._camPos);
    }

    // Contextual Canal Water Lap when near/on wooden bridge (z = -208..-256)
    if (context?.onBridge || (this._camPos.z < -208 && this._camPos.z > -256)) {
      this.waterTimer -= dt;
      if (this.waterTimer <= 0) {
        this.waterTimer = 1.9 + Math.random() * 1.6;
        this.playCanalWaterLap(this._camPos);
      }
    }

    // Contextual Streetlamp Electric Buzz when passing within 8m of any rural utility pole
    if (context?.polePositionsZ) {
      this.poleBuzzTimer -= dt;
      if (this.poleBuzzTimer <= 0) {
        this.poleBuzzTimer = 1.15;
        for (let i = 0; i < context.polePositionsZ.length; i++) {
          const pz = context.polePositionsZ[i];
          if (Math.abs(this._camPos.z - pz) < 8.5) {
            this._tmpPos.set(-2.35, 4.8, pz);
            this.playLampBuzz(this._tmpPos);
            break;
          }
        }
      }
    }

    // Contextual Oil Lamp / Incense Crackle near Mâm Cúng, Miễu Ông Tà & Bàn Thiên
    if (context?.shrinePositions) {
      this.crackleTimer -= dt;
      if (this.crackleTimer <= 0) {
        this.crackleTimer = 0.7 + Math.random() * 0.85;
        for (let i = 0; i < context.shrinePositions.length; i++) {
          const sp = context.shrinePositions[i];
          if (this._camPos.distanceToSquared(sp) < 42) {
            this.playOilLampCrackle(sp);
            break;
          }
        }
      }
    }

    // Rare distant ghostly moan/sigh out in the misty wetland when dread > 0.35
    if (dread > 0.35) {
      this.eerieSighTimer -= dt;
      if (this.eerieSighTimer <= 0) {
        this.eerieSighTimer = 20 + Math.random() * 14;
        this.playDistantEerieSigh(this._camPos);
      }
    }
  }

  private createPanner(worldPos: THREE.Vector3, refDistance = 1.6, maxDistance = 36): PannerNode {
    const panner = this.ctx!.createPanner();
    panner.panningModel = 'HRTF';
    panner.distanceModel = 'inverse';
    panner.refDistance = refDistance;
    panner.maxDistance = maxDistance;
    panner.rolloffFactor = 1.35;
    panner.positionX.value = worldPos.x;
    panner.positionY.value = worldPos.y;
    panner.positionZ.value = worldPos.z;
    return panner;
  }

  private playRealPlayerBreath(gain: number, rate = 1.0): void {
    const pick =
      Math.random() < 0.65
        ? this.pickBankBuffer('horror_breathing') ?? this.pickBankBuffer('breathing_tired')
        : this.pickBankBuffer('breathing_tired') ?? this.pickBankBuffer('horror_breathing');
    if (pick) {
      const off = Math.random() * Math.max(0, pick.buf.duration - 1.5);
      this.playBufferClip(pick.buf, {
        bus: 'sfx',
        gain,
        rate: rate * (0.94 + Math.random() * 0.12),
        offset: off,
        duration: 1.25,
        filterType: 'lowpass',
        filterFreq: 3200,
        fadeIn: 0.08,
        fadeOut: 0.3,
      });
    } else {
      this.playNervousBreath(gain * 0.4);
    }
  }

  /** Plays a heavy tired exertion breath prioritizing real CC0 `breathing_tired.wav`. */
  private playTiredBreath(gain: number, rate = 1.0, duration = 0.95): void {
    const pick = this.pickBankBuffer('breathing_tired') ?? this.pickBankBuffer('horror_breathing');
    if (pick) {
      const off = Math.random() * Math.max(0, pick.buf.duration - (duration + 0.3));
      this.playBufferClip(pick.buf, {
        bus: 'sfx',
        gain,
        rate: rate * (0.95 + Math.random() * 0.1),
        offset: off,
        duration,
        filterType: 'lowpass',
        filterFreq: 2950,
        fadeIn: 0.06,
        fadeOut: 0.24,
      });
    } else {
      this.playNervousBreath(gain * 0.38);
    }
  }

  /** Distinct deep winded exhale triggered the exact instant stamina hits 0%. */
  public playExhaustionGasp(): void {
    if (!this.ctx || !this.sfxGain) return;
    this.playTiredBreath(0.45, 0.96, 1.35);
    this.sprintBreathTimer = 0.82;
  }

  /** Sharp electrical filament pop & 100Hz surge buzz when a haunted streetlamp flickers or blacks out! */
  public playLampPop(pos: THREE.Vector3, isBlackout = false): void {
    if (!this.ctx || !this.horrorGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const panner = this.createPanner(pos, 2.5, 34);
    panner.connect(this.horrorGain);

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = isBlackout ? 1800 : 2600;
    f.Q.value = 2.4;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(isBlackout ? 0.42 : 0.25, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + (isBlackout ? 0.14 : 0.08));
    src.connect(f);
    f.connect(g);
    g.connect(panner);
    src.start(now, 0.1, 0.16);

    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(100, now);
    if (isBlackout) osc.frequency.exponentialRampToValueAtTime(42, now + 0.35);
    const og = this.ctx.createGain();
    og.gain.setValueAtTime(0.001, now);
    og.gain.linearRampToValueAtTime(0.14, now + 0.02);
    og.gain.exponentialRampToValueAtTime(0.001, now + (isBlackout ? 0.38 : 0.75));
    osc.connect(og);
    og.connect(panner);
    osc.start(now);
    osc.stop(now + 0.8);
  }

  /**
   * Close-range non-lethal Streetlamp Ghost Scare sound:
   * Sharp electrical arc buzz at the pole + cold eerie sting (does NOT deduct Yang Flames).
   */
  public playLampGhostScare(pos: THREE.Vector3): void {
    this.playLampPop(pos, false);
    if (!this.ctx || !this.horrorGain) return;
    const now = this.ctx.currentTime;

    // 1. Crisp overhead ballast buzz-sputter during the 2.6s flicker burst
    const panner = this.createPanner(pos, 2.0, 28);
    panner.connect(this.horrorGain);
    const buzz = this.ctx.createOscillator();
    buzz.type = 'sawtooth';
    buzz.frequency.setValueAtTime(108, now);
    const bf = this.ctx.createBiquadFilter();
    bf.type = 'bandpass';
    bf.frequency.value = 420;
    bf.Q.value = 1.6;
    const bg = this.ctx.createGain();
    bg.gain.setValueAtTime(0.001, now);
    bg.gain.linearRampToValueAtTime(0.16, now + 0.12);
    bg.gain.setValueAtTime(0.02, now + 0.45);
    bg.gain.linearRampToValueAtTime(0.2, now + 0.64);
    bg.gain.setValueAtTime(0.03, now + 1.05);
    bg.gain.linearRampToValueAtTime(0.18, now + 1.2);
    bg.gain.exponentialRampToValueAtTime(0.001, now + 2.35);
    buzz.connect(bf);
    bf.connect(bg);
    bg.connect(panner);
    buzz.start(now);
    buzz.stop(now + 2.4);

    // 2. Real CC0 eerie scare sting layered smoothly so the apparition hits hard psychologically!
    const sting =
      this.pickBankBuffer('evil_screech') ??
      this.pickBankBuffer('ghost_moan') ??
      this.pickBankBuffer('ghost_cry');
    if (sting) {
      this.playBufferClip(sting.buf, {
        bus: 'horror',
        worldPos: pos,
        gain: 0.68,
        rate: 0.96,
        duration: 1.55,
        filterType: 'bandpass',
        filterFreq: 1350,
        filterQ: 0.85,
        reverbWet: 0.35,
        fadeIn: 0.04,
        fadeOut: 0.45,
      });
    } else {
      const sub = this.ctx.createOscillator();
      sub.type = 'triangle';
      sub.frequency.setValueAtTime(145, now + 0.1);
      sub.frequency.exponentialRampToValueAtTime(52, now + 0.85);
      const sg = this.ctx.createGain();
      sg.gain.setValueAtTime(0.001, now + 0.1);
      sg.gain.linearRampToValueAtTime(0.28, now + 0.14);
      sg.gain.exponentialRampToValueAtTime(0.001, now + 0.92);
      sub.connect(sg);
      sg.connect(panner);
      sub.start(now + 0.1);
      sub.stop(now + 0.95);
    }
  }

  /** Eerie warped smartphone ringtone for the Fake Incoming Zalo Call from "Ngoại"! */
  public playFakePhoneRing(): void {
    if (!this.ctx || !this.horrorGain) return;
    const now = this.ctx.currentTime;
    [523, 659, 523, 622].forEach((freq, idx) => {
      const t = now + idx * 0.22;
      const osc = this.ctx!.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.linearRampToValueAtTime(freq * (idx === 3 ? 0.91 : 0.985), t + 0.18);
      const g = this.ctx!.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.11, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.19);
      osc.connect(g);
      g.connect(this.horrorGain!);
      osc.start(t);
      osc.stop(t + 0.2);
    });
  }

  public playTapeStartClick(): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    [0, 0.08].forEach((off, idx) => {
      const t = now + off;
      const src = this.ctx!.createBufferSource();
      src.buffer = this.noiseBuffer;
      const f = this.ctx!.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = idx === 0 ? 1500 : 880;
      f.Q.value = 3.0;
      const g = this.ctx!.createGain();
      g.gain.setValueAtTime(0.16, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.038);
      src.connect(f);
      f.connect(g);
      g.connect(this.sfxGain!);
      src.start(t, 0.1, 0.045);
    });
  }

  /** Heavy iron gate slamming shut ("ĐÙNG!") behind the player inside a Fake House yard! */
  public playIronGateSlam(pos: THREE.Vector3): void {
    if (!this.ctx || !this.horrorGain) return;
    const now = this.ctx.currentTime;
    const panner = this.createPanner(pos, 2.2, 32);
    panner.connect(this.horrorGain);
    if (this.reverbSend) {
      const wet = this.ctx.createGain();
      wet.gain.value = 0.55;
      panner.connect(wet);
      wet.connect(this.reverbSend);
    }

    // 1. Deep heavy chest-thump impact ("ĐÙNG!")
    const thump = this.ctx.createOscillator();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(118, now);
    thump.frequency.exponentialRampToValueAtTime(28, now + 0.34);
    const tg = this.ctx.createGain();
    tg.gain.setValueAtTime(0.95, now);
    tg.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
    thump.connect(tg);
    tg.connect(panner);
    thump.start(now);
    thump.stop(now + 0.45);

    // 2. Harsh metallic gate bar clang & rattle
    [290, 465, 730].forEach((freq, i) => {
      const osc = this.ctx!.createOscillator();
      osc.type = 'square';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.88, now + 0.28);
      const bp = this.ctx!.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = freq * 1.4;
      bp.Q.value = 5.0;
      const g = this.ctx!.createGain();
      g.gain.setValueAtTime(0.24 / (i + 1), now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.32 + i * 0.06);
      osc.connect(bp);
      bp.connect(g);
      g.connect(panner);
      osc.start(now);
      osc.stop(now + 0.44);
    });

    if (this.noiseBuffer) {
      const burst = this.ctx.createBufferSource();
      burst.buffer = this.noiseBuffer;
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'bandpass';
      hp.frequency.value = 1350;
      hp.Q.value = 1.2;
      const bg = this.ctx.createGain();
      bg.gain.setValueAtTime(0.52, now);
      bg.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      burst.connect(hp);
      hp.connect(bg);
      bg.connect(panner);
      burst.start(now, 0.05, 0.28);
    }

    const creak = this.pickBankBuffer('tree_creak');
    if (creak) {
      this.playBufferClip(creak.buf, {
        bus: 'horror',
        worldPos: pos,
        gain: 0.48,
        rate: 1.7,
        duration: 0.35,
        filterType: 'bandpass',
        filterFreq: 1200,
        reverbWet: 0.35,
      });
    }
  }

  /** Wooden bridge railing / rotten plank cracking violently apart as Ma Da drags you into the canal! */
  public playWoodRailBreak(pos: THREE.Vector3): void {
    const creak = this.pickBankBuffer('tree_creak');
    if (creak) {
      this.playBufferClip(creak.buf, {
        bus: 'horror',
        worldPos: pos,
        gain: 0.92,
        rate: 0.72,
        duration: 0.72,
        filterType: 'bandpass',
        filterFreq: 560,
        filterQ: 1.2,
        reverbWet: 0.4,
      });
    }
    if (this.ctx && this.horrorGain && this.noiseBuffer) {
      const now = this.ctx.currentTime;
      const panner = this.createPanner(pos, 1.8, 28);
      panner.connect(this.horrorGain);
      // Triple splintering wood snap bursts
      [0, 0.08, 0.17].forEach((off, idx) => {
        const t = now + off;
        const src = this.ctx!.createBufferSource();
        src.buffer = this.noiseBuffer;
        const bp = this.ctx!.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = 780 + idx * 320;
        bp.Q.value = 1.6;
        const g = this.ctx!.createGain();
        g.gain.setValueAtTime(0.75 / (idx * 0.35 + 1), t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
        src.connect(bp);
        bp.connect(g);
        g.connect(panner);
        src.start(t, 0.1 + idx * 0.12, 0.16);
      });
    }
    this.playMaDaSplashGrab(pos, true);
  }

  /** Low unsettling chuckle right as Ông Chú Nón Lá slowly lifts his faceless smiling head! */
  public playNonLaRevealLaugh(pos: THREE.Vector3): void {
    const cackle = this.pickBankBuffer('evil_cackle') ?? this.pickBankBuffer('ghost_moan');
    if (cackle) {
      this.playBufferClip(cackle.buf, {
        bus: 'horror',
        worldPos: pos,
        gain: 0.72,
        rate: 0.68,
        duration: 1.35,
        filterType: 'bandpass',
        filterFreq: 760,
        filterQ: 1.35,
        reverbWet: 0.6,
        fadeIn: 0.08,
        fadeOut: 0.25,
      });
    }
  }

  /** Real creaking iron gate sound (uses CC0 tree_creak pitch-lifted for rusty metal groan + latch clank!). */
  public playIronGateCreak(pos: THREE.Vector3): void {
    const creak = this.pickBankBuffer('tree_creak');
    if (creak) {
      this.playBufferClip(creak.buf, {
        bus: 'sfx',
        worldPos: pos,
        gain: 0.42,
        rate: 1.45,
        duration: 1.0,
        filterType: 'bandpass',
        filterFreq: 920,
        filterQ: 2.0,
        reverbWet: 0.2,
      });
      return;
    }
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const panner = this.createPanner(pos, 1.5, 22);
    panner.connect(this.sfxGain);
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.linearRampToValueAtTime(260, now + 0.9);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.14, now + 0.15);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.95);
    osc.connect(g);
    g.connect(panner);
    osc.start(now);
    osc.stop(now + 1.0);
  }

  public playDoorLatch(): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const thump = this.ctx.createOscillator();
    thump.type = 'triangle';
    thump.frequency.setValueAtTime(140, now);
    thump.frequency.exponentialRampToValueAtTime(48, now + 0.14);
    const tg = this.ctx.createGain();
    tg.gain.setValueAtTime(0.32, now);
    tg.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    thump.connect(tg);
    tg.connect(this.sfxGain);
    thump.start(now);
    thump.stop(now + 0.18);

    const clack = this.ctx.createBufferSource();
    clack.buffer = this.noiseBuffer;
    const cf = this.ctx.createBiquadFilter();
    cf.type = 'highpass';
    cf.frequency.value = 1600;
    const cg = this.ctx.createGain();
    cg.gain.setValueAtTime(0.22, now + 0.12);
    cg.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
    clack.connect(cf);
    cf.connect(cg);
    cg.connect(this.sfxGain);
    clack.start(now + 0.12, 0.2, 0.06);
  }

  /** Real CC0 distant rolling thunder on Heat Lightning flashes! */
  public playDistantRumble(): void {
    const thunder = this.pickBankBuffer('thunder_long');
    if (thunder) {
      this.playBufferClip(thunder.buf, {
        bus: 'horror',
        gain: 0.44,
        rate: 0.92,
        offset: 0.1,
        duration: 3.6,
        filterType: 'lowpass',
        filterFreq: 420,
        reverbWet: 0.35,
        fadeIn: 0.12,
        fadeOut: 1.0,
      });
      return;
    }
    if (!this.ctx || !this.horrorGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(160, now);
    lp.frequency.exponentialRampToValueAtTime(55, now + 2.1);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.26, now + 0.22);
    g.gain.exponentialRampToValueAtTime(0.001, now + 2.2);
    src.connect(lp);
    lp.connect(g);
    g.connect(this.horrorGain);
    src.start(now, 0, 2.3);
  }

  public playParallelRiceStep(pos: THREE.Vector3): void {
    const splash = this.pickBankBuffer('water_splash');
    if (splash) {
      this.playBufferClip(splash.buf, {
        bus: 'horror',
        worldPos: pos,
        gain: 0.22,
        rate: 1.25 + Math.random() * 0.2,
        duration: 0.35,
        filterType: 'bandpass',
        filterFreq: 950,
        filterQ: 1.4,
        reverbWet: 0.2,
      });
      return;
    }
    if (!this.ctx || !this.horrorGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const panner = this.createPanner(pos, 1.4, 24);
    panner.connect(this.horrorGain);
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 780 + Math.random() * 260;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.2, now + 0.03);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    src.connect(f);
    f.connect(g);
    g.connect(panner);
    src.start(now, Math.random(), 0.26);
  }

  private playCanalWaterLap(camPos: THREE.Vector3): void {
    this._tmpPos.set(camPos.x + (Math.random() > 0.5 ? 2.4 : -2.4), -0.5, camPos.z + (Math.random() - 0.5) * 4);
    const w = this.pickBankBuffer('water_splash');
    if (w) {
      this.playBufferClip(w.buf, {
        bus: 'nature',
        worldPos: this._tmpPos,
        gain: 0.14,
        rate: 0.72 + Math.random() * 0.18,
        duration: 0.9,
        filterType: 'lowpass',
        filterFreq: 680,
        fadeIn: 0.12,
        fadeOut: 0.32,
      });
      return;
    }
    if (!this.ctx || !this.natureGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const panner = this.createPanner(this._tmpPos, 2.0, 22);
    panner.connect(this.natureGain);
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(520, now);
    f.frequency.exponentialRampToValueAtTime(220, now + 0.7);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.09, now + 0.18);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.8);
    src.connect(f);
    f.connect(g);
    g.connect(panner);
    src.start(now, Math.random(), 0.85);
  }

  private playLampBuzz(pos: THREE.Vector3): void {
    if (!this.ctx || !this.natureGain) return;
    const now = this.ctx.currentTime;
    const panner = this.createPanner(pos, 1.8, 13);
    panner.connect(this.natureGain);
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.value = 100;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 300;
    f.Q.value = 3.0;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.036, now + 0.15);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.9);
    osc.connect(f);
    f.connect(g);
    g.connect(panner);
    osc.start(now);
    osc.stop(now + 0.95);
  }

  private playOilLampCrackle(pos: THREE.Vector3): void {
    if (!this.ctx || !this.natureGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const panner = this.createPanner(pos, 1.0, 9);
    panner.connect(this.natureGain);
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = 'highpass';
    f.frequency.value = 3400;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.06, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
    src.connect(f);
    f.connect(g);
    g.connect(panner);
    src.start(now, Math.random(), 0.05);
  }

  private playDistantEerieSigh(camPos: THREE.Vector3): void {
    this._tmpPos.set(camPos.x + (Math.random() > 0.5 ? 12 : -12), 1.4, camPos.z - 12);
    const moan = this.pickBankBuffer('ghost_moan') ?? this.pickBankBuffer('ghost_cry');
    if (moan) {
      this.playBufferClip(moan.buf, {
        bus: 'horror',
        worldPos: this._tmpPos,
        gain: 0.24,
        rate: 0.85 + Math.random() * 0.14,
        duration: 2.6,
        filterType: 'bandpass',
        filterFreq: 720,
        filterQ: 1.5,
        reverbWet: 0.65,
        fadeIn: 0.25,
        fadeOut: 0.6,
        refDistance: 3.0,
        maxDistance: 44,
      });
    }
  }

  private playHeartbeat(gainPeak: number): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    [0, 0.18].forEach((offset, idx) => {
      const t = now + offset;
      const osc = this.ctx!.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(idx === 0 ? 64 : 52, t);
      osc.frequency.exponentialRampToValueAtTime(30, t + 0.13);
      const g = this.ctx!.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(idx === 0 ? gainPeak : gainPeak * 0.72, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.17);
      osc.connect(g);
      g.connect(this.sfxGain!);
      osc.start(t);
      osc.stop(t + 0.18);
    });
  }

  private playNervousBreath(gainPeak: number): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(860, now);
    filter.frequency.linearRampToValueAtTime(520, now + 0.6);
    filter.Q.value = 3.0;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(gainPeak, now + 0.14);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.62);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.sfxGain);
    src.start(now, Math.random(), 0.65);
  }

  private playCricketChirp(camPos: THREE.Vector3): void {
    if (!this.ctx || !this.natureGain) return;
    const now = this.ctx.currentTime;
    this._tmpPos.set(camPos.x + (Math.random() > 0.5 ? 1 : -1) * (4.5 + Math.random() * 8), 0.2, camPos.z - (Math.random() * 14 - 4));
    const panner = this.createPanner(this._tmpPos, 2.2, 26);
    panner.connect(this.natureGain);

    const baseFreq = 4150 + Math.random() * 520;
    for (let i = 0; i < 3; i++) {
      const t = now + i * 0.048;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = baseFreq;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.028, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.036);
      osc.connect(g);
      g.connect(panner);
      osc.start(t);
      osc.stop(t + 0.04);
    }
  }

  private playSouthernBullfrog(camPos: THREE.Vector3): void {
    if (!this.ctx || !this.natureGain) return;
    const now = this.ctx.currentTime;
    this._tmpPos.set(camPos.x + (Math.random() > 0.5 ? 1 : -1) * (6 + Math.random() * 10), 0.1, camPos.z - (Math.random() * 16 - 4));
    const panner = this.createPanner(this._tmpPos, 2.5, 34);
    panner.connect(this.natureGain);

    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(145 + Math.random() * 25, now);
    osc.frequency.exponentialRampToValueAtTime(84, now + 0.42);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 310;
    filter.Q.value = 3.8;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.068, now + 0.08);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.46);
    osc.connect(filter);
    filter.connect(g);
    g.connect(panner);
    osc.start(now);
    osc.stop(now + 0.48);
  }

  private playRiceWindSwish(camPos: THREE.Vector3): void {
    if (!this.ctx || !this.natureGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    this._tmpPos.set(camPos.x + (Math.random() > 0.5 ? 5 : -5), 0.7, camPos.z - 4);
    const panner = this.createPanner(this._tmpPos, 2.0, 26);
    panner.connect(this.natureGain);

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(620, now);
    filter.frequency.linearRampToValueAtTime(1250, now + 1.0);
    filter.frequency.linearRampToValueAtTime(420, now + 2.2);
    filter.Q.value = 1.6;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.062, now + 0.85);
    g.gain.exponentialRampToValueAtTime(0.001, now + 2.3);
    src.connect(filter);
    filter.connect(g);
    g.connect(panner);
    src.start(now, 0, 2.4);
  }

  public playRiceSplash(pos: THREE.Vector3): void {
    const splash = this.pickBankBuffer('water_splash') ?? this.pickBankBuffer('splash_heavy_b');
    if (splash) {
      this.playBufferClip(splash.buf, {
        bus: 'horror',
        worldPos: pos,
        gain: 0.44,
        rate: 1.05 + Math.random() * 0.15,
        duration: 0.65,
        filterType: 'lowpass',
        filterFreq: 2200,
        reverbWet: 0.28,
      });
      return;
    }
    if (!this.ctx || !this.horrorGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const panner = this.createPanner(pos, 1.5, 28);
    panner.connect(this.horrorGain);
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1100, now);
    filter.frequency.exponentialRampToValueAtTime(320, now + 0.48);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.28, now + 0.04);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
    src.connect(filter);
    filter.connect(g);
    g.connect(panner);
    src.start(now, 0.2, 0.52);
  }

  /**
   * Realistic Multi-Surface Player Footsteps (8 Real CC0 Samples + Wood Creaks + Mud Squelch!):
   */
  public playFootstep(surface: 'dirt' | 'mud' | 'wood' | 'tile', isSprinting = false): void {
    if (!this.ctx || !this.sfxGain) return;
    const weight = isSprinting ? 1.32 : 1.0;

    const pick = this.pickBankBuffer('footstep_real', this.lastFootstepIdx);
    if (pick) {
      this.lastFootstepIdx = pick.index;
      if (surface === 'dirt') {
        this.playBufferClip(pick.buf, {
          bus: 'sfx',
          gain: 0.26 * weight,
          rate: 0.92 + Math.random() * 0.16,
          filterType: 'lowpass',
          filterFreq: 2400,
          fadeIn: 0.004,
          fadeOut: 0.04,
        });
      } else if (surface === 'mud') {
        this.playBufferClip(pick.buf, {
          bus: 'sfx',
          gain: 0.3 * weight,
          rate: 0.72 + Math.random() * 0.12,
          filterType: 'bandpass',
          filterFreq: 640,
          filterQ: 1.1,
          fadeIn: 0.006,
          fadeOut: 0.06,
        });
        // Subtle wet mud squelch layer
        const wet = this.pickBankBuffer('water_splash');
        if (wet) {
          this.playBufferClip(wet.buf, {
            bus: 'sfx',
            gain: 0.065 * weight,
            rate: 1.55 + Math.random() * 0.25,
            duration: 0.14,
            filterType: 'bandpass',
            filterFreq: 1100,
          });
        }
      } else if (surface === 'wood') {
        this.playBufferClip(pick.buf, {
          bus: 'sfx',
          gain: 0.32 * weight,
          rate: 0.8 + Math.random() * 0.14,
          filterType: 'bandpass',
          filterFreq: 420,
          filterQ: 1.8,
          fadeIn: 0.004,
          fadeOut: 0.05,
        });
        // Real wooden bridge board creak!
        if (Math.random() < 0.42) {
          const creak = this.pickBankBuffer('tree_creak');
          if (creak) {
            this.playBufferClip(creak.buf, {
              bus: 'sfx',
              gain: 0.14 * weight,
              rate: 1.05 + Math.random() * 0.25,
              offset: Math.random() * Math.max(0, creak.buf.duration - 0.5),
              duration: 0.36,
              filterType: 'bandpass',
              filterFreq: 680,
              fadeIn: 0.03,
              fadeOut: 0.12,
            });
          }
        }
      } else {
        // 'tile' — Café concrete/tile & Grandma's house courtyard/porch
        this.playBufferClip(pick.buf, {
          bus: 'sfx',
          gain: 0.22 * weight,
          rate: 1.15 + Math.random() * 0.15,
          filterType: 'highpass',
          filterFreq: 520,
          fadeIn: 0.003,
          fadeOut: 0.04,
        });
      }
      return;
    }

    // Fallback noise footstep before CC0 bank finishes decoding
    if (!this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = surface === 'wood' ? 340 : surface === 'mud' ? 420 : 720;
    filter.Q.value = 2.0;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.09 * weight, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.sfxGain);
    src.start(now, Math.random(), 0.14);
  }

  public playFlashlightClick(): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 2200;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.032);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.sfxGain);
    src.start(now, 0, 0.04);
  }

  /** Real CC0 Zippo flip-open + flint spark (+ optional Catching Fire whoosh on ignition). */
  public playLighterFlick(ignited: boolean): void {
    if (!this.ctx || !this.sfxGain) return;
    if (!this.playCustomSlot('lighter_flick', undefined, 0.72, 'sfx')) {
      const flick = this.pickBankBuffer('lighter_flick');
      if (flick) {
        this.playBufferClip(flick.buf, {
          bus: 'sfx',
          gain: 0.56,
          rate: 0.96 + Math.random() * 0.08,
          fadeIn: 0.005,
          fadeOut: 0.05,
        });
      } else {
        this.playFlashlightClick();
      }
    }

    if (ignited) {
      const ignite = this.pickBankBuffer('lighter_ignite');
      if (ignite) {
        this.scheduleTimeout(() => {
          this.playBufferClip(ignite.buf, {
            bus: 'sfx',
            gain: 0.32,
            rate: 1.05 + Math.random() * 0.1,
            duration: 0.52,
            filterType: 'bandpass',
            filterFreq: 1180,
            filterQ: 0.85,
            fadeIn: 0.02,
            fadeOut: 0.18,
          });
        }, 65);
      }
    }
  }

  /** Crisp brass flip-top lid snap shut using the CC0 lighter clip. */
  public playLighterClose(): void {
    if (!this.ctx || !this.sfxGain) return;
    const flick = this.pickBankBuffer('lighter_flick');
    if (flick) {
      this.playBufferClip(flick.buf, {
        bus: 'sfx',
        gain: 0.38,
        rate: 1.24,
        duration: 0.24,
        filterType: 'highpass',
        filterFreq: 850,
        fadeIn: 0.004,
        fadeOut: 0.06,
      });
    } else {
      this.playFlashlightClick();
    }
  }

  /** Sudden cold draft puff when Chó Tru / Ma Da wind blows out the lighter flame. */
  public playLighterBlowOut(): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(620, now);
    f.frequency.exponentialRampToValueAtTime(190, now + 0.36);
    f.Q.value = 1.4;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.24, now + 0.04);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    src.connect(f);
    f.connect(g);
    g.connect(this.sfxGain);
    src.start(now, 0.2, 0.4);
  }

  /** Continuous subtle CC0 real fire crackle loop while the lighter flame is burning. */
  public setLighterBurnLoop(active: boolean, windIntensity = 0): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;

    if (!active) {
      if (this.lighterBurnGain) {
        this.lighterBurnGain.gain.setTargetAtTime(0.0, now, 0.06);
      }
      return;
    }

    if (!this.lighterBurnSource) {
      const buf = this.customBuffers.get('lighter_burn') ?? this.pickBankBuffer('lighter_burn')?.buf;
      if (!buf) return;
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1680;
      bp.Q.value = 0.85;
      const g = this.ctx.createGain();
      g.gain.value = 0.0;
      src.connect(bp);
      bp.connect(g);
      g.connect(this.sfxGain);
      src.start();
      this.lighterBurnSource = src;
      this.lighterBurnGain = g;
    }

    if (this.lighterBurnGain) {
      const target = 0.042 + THREE.MathUtils.clamp(windIntensity, 0, 1) * 0.035;
      this.lighterBurnGain.gain.setTargetAtTime(target, now, 0.1);
    }
  }

  public playPhoneBuzz(isFake = false): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    if (!isFake) {
      [780, 1040].forEach((freq, idx) => {
        const t = now + idx * 0.085;
        const osc = this.ctx!.createOscillator();
        osc.type = 'sine';
        osc.frequency.value = freq;
        const g = this.ctx!.createGain();
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.075, t + 0.012);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
        osc.connect(g);
        g.connect(this.sfxGain!);
        osc.start(t);
        osc.stop(t + 0.15);
      });
    } else {
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(148, now);
      osc.frequency.linearRampToValueAtTime(98, now + 0.24);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.095, now + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.28);
    }
  }

  public playFlameExtinguish(): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1400, now);
    filter.frequency.exponentialRampToValueAtTime(180, now + 0.65);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.26, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.68);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.sfxGain);
    src.start(now, 0.1, 0.72);
  }

  public playSlipperChaseBehind(playerPos: THREE.Vector3, forward: THREE.Vector3): void {
    this._tmpPos.copy(playerPos).addScaledVector(forward, -2.0);
    if (this.playCustomSlot('slippers_mud', this._tmpPos, 0.9, 'horror')) return;
    if (!this.ctx || !this.horrorGain) return;
    this._tmpBack.copy(forward).multiplyScalar(-1);
    const steps = 7;

    for (let i = 0; i < steps; i++) {
      const delayMs = i * 210;
      const dist = THREE.MathUtils.lerp(5.8, 0.75, i / (steps - 1));
      const pos = playerPos.clone().addScaledVector(this._tmpBack, dist);
      pos.y = 0.2;
      this.scheduleTimeout(() => {
        const pick = this.pickBankBuffer('footstep_real');
        if (pick) {
          this.playBufferClip(pick.buf, {
            bus: 'horror',
            worldPos: pos,
            gain: 0.42,
            rate: 0.88 + (i % 2) * 0.18,
            filterType: 'bandpass',
            filterFreq: 980,
            reverbWet: 0.22,
          });
        }
      }, delayMs);
    }
  }

  public playPebbleBehind(playerPos: THREE.Vector3, forward: THREE.Vector3, side: -1 | 1): void {
    if (!this.ctx || !this.horrorGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    this._tmpBack.copy(forward).multiplyScalar(-1);
    this._tmpRight.crossVectors(forward, this._worldUp).normalize();
    this._tmpPos.copy(playerPos).addScaledVector(this._tmpBack, 2.2).addScaledVector(this._tmpRight, side * 0.9);
    this._tmpPos.y = 0.25;

    const panner = this.createPanner(this._tmpPos, 1.0, 16);
    panner.connect(this.horrorGain);

    [0, 0.12, 0.2].forEach((offset, idx) => {
      const t = now + offset;
      const src = this.ctx!.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx!.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.value = 1800 + idx * 450;
      const g = this.ctx!.createGain();
      g.gain.setValueAtTime(0.28 / (idx + 1), t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.055);
      src.connect(filter);
      filter.connect(g);
      g.connect(panner);
      src.start(t, 0.2, 0.06);
    });
  }

  /** Chilling spatialized ghostly whisper / moan right behind the player's ear (Real CC0 Ghost Moan + Night Reverb!). */
  public playEerieWhisper(playerPos: THREE.Vector3, forward: THREE.Vector3, side: -1 | 1, isNameCall = false): void {
    this._tmpBack.copy(forward).multiplyScalar(-1);
    this._tmpRight.crossVectors(forward, this._worldUp).normalize();
    this._tmpPos.copy(playerPos).addScaledVector(this._tmpBack, 1.05).addScaledVector(this._tmpRight, side * 0.65);
    this._tmpPos.y = 1.6;

    if (this.playCustomSlot(isNameCall ? 'voice_call_ut_oi' : 'voice_whisper_behind', this._tmpPos, 0.95, 'horror')) {
      return;
    }

    const pick = isNameCall
      ? this.pickBankBuffer('ghost_moan') ?? this.pickBankBuffer('ghost_cry')
      : this.pickBankBuffer('ghost_cry') ?? this.pickBankBuffer('ghost_moan');
    if (pick) {
      this.playBufferClip(pick.buf, {
        bus: 'horror',
        worldPos: this._tmpPos.clone(),
        gain: 0.42,
        rate: isNameCall ? 0.92 : 0.84,
        duration: 2.0,
        filterType: 'bandpass',
        filterFreq: 1050,
        filterQ: 1.4,
        reverbWet: 0.55,
        fadeIn: 0.14,
        fadeOut: 0.4,
        refDistance: 0.9,
        maxDistance: 16,
      });
      return;
    }

    if (!this.ctx || !this.horrorGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const panner = this.createPanner(this._tmpPos, 0.8, 12);
    panner.connect(this.horrorGain);
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 9.0;
    filter.frequency.setValueAtTime(700, now);
    filter.frequency.linearRampToValueAtTime(1180, now + 0.6);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.24, now + 0.2);
    g.gain.exponentialRampToValueAtTime(0.001, now + 1.3);
    src.connect(filter);
    filter.connect(g);
    g.connect(panner);
    src.start(now, 0.3, 1.4);
  }

  /** Real CC0 haunting canine howl for Chó Tru (supports distant-to-close gainScale!). */
  public playDogHowl(pos: THREE.Vector3, gainScale = 1.0): void {
    const scale = THREE.MathUtils.clamp(gainScale, 0.15, 1.35);
    if (this.playCustomSlot('dog_howl_real', pos, 0.9 * scale, 'horror')) return;
    const howl = this.pickBankBuffer('wolf_howl');
    if (howl) {
      this.playBufferClip(howl.buf, {
        bus: 'horror',
        worldPos: pos,
        gain: 0.72 * scale,
        rate: 0.86 + Math.random() * 0.1,
        filterType: 'lowpass',
        filterFreq: scale < 0.45 ? 1250 : 2400,
        reverbWet: scale < 0.45 ? 0.85 : 0.65,
        refDistance: 4.5,
        maxDistance: 72,
      });
      return;
    }
    if (!this.ctx || !this.horrorGain) return;
    const now = this.ctx.currentTime;
    const panner = this.createPanner(pos, 4.5, 68);
    panner.connect(this.horrorGain);
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(305, now);
    osc.frequency.linearRampToValueAtTime(515, now + 0.55);
    osc.frequency.exponentialRampToValueAtTime(235, now + 3.2);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.22 * scale, now + 0.45);
    g.gain.exponentialRampToValueAtTime(0.001, now + 3.3);
    osc.connect(g);
    g.connect(panner);
    osc.start(now);
    osc.stop(now + 3.4);
  }

  /** Real CC0 friendly rural yard dog bark announcing Grandma's True House! */
  public playFriendlyBark(pos: THREE.Vector3): void {
    const bark = this.pickBankBuffer('dog_bark');
    if (bark) {
      this.playBufferClip(bark.buf, {
        bus: 'sfx',
        worldPos: pos,
        gain: 0.58,
        rate: 1.0,
        duration: 1.35,
        reverbWet: 0.22,
        refDistance: 3.5,
        maxDistance: 40,
      });
      return;
    }
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const panner = this.createPanner(pos, 3.0, 34);
    panner.connect(this.sfxGain);
    [0, 0.28].forEach((off) => {
      const t = now + off;
      const osc = this.ctx!.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(340, t);
      osc.frequency.exponentialRampToValueAtTime(155, t + 0.14);
      const g = this.ctx!.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.18, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      osc.connect(g);
      g.connect(panner);
      osc.start(t);
      osc.stop(t + 0.17);
    });
  }

  public playThreeSlowKnocks(pos: THREE.Vector3): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const panner = this.createPanner(pos, 2.0, 25);
    panner.connect(this.sfxGain);

    [0, 1.18, 2.36].forEach((offset) => {
      const t = now + offset;
      const osc = this.ctx!.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(160, t);
      osc.frequency.exponentialRampToValueAtTime(55, t + 0.14);
      const g = this.ctx!.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.48, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      osc.connect(g);
      g.connect(panner);
      osc.start(t);
      osc.stop(t + 0.2);
    });
  }

  /**
   * 5 BESPOKE GHOST JUMPSCARE STRIKE SIGNATURES (+25% boosted impact gain for real visceral punch!):
   */
  public playGhostJumpscareStrike(archetype: JumpscareArchetype): void {
    if (this.playCustomSlot('jumpscare_hit', undefined, 1.2, 'master')) return;
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;

    // Universal visceral chest-thump sub-bass impact (+25% punch!)
    const thump = this.ctx.createOscillator();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(archetype === 'ma_da' ? 92 : 122, now);
    thump.frequency.exponentialRampToValueAtTime(28, now + 0.55);
    const thumpGain = this.ctx.createGain();
    thumpGain.gain.setValueAtTime(1.12, now);
    thumpGain.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
    thump.connect(thumpGain);
    thumpGain.connect(this.sfxGain);
    thump.start(now);
    thump.stop(now + 0.68);

    if (archetype === 'ma_da') {
      // MA DA: Violent splash + real drowning gurgle + wet demonic screech (+25%!)
      const sp = this.pickBankBuffer('splash_heavy_a') ?? this.pickBankBuffer('water_splash');
      if (sp) this.playBufferClip(sp.buf, { bus: 'master', gain: 1.15, rate: 0.92, duration: 1.2 });
      const dr = this.pickBankBuffer('drowning_gurgle');
      if (dr) this.playBufferClip(dr.buf, { bus: 'master', gain: 1.08, rate: 1.05, duration: 1.4 });
      const sc = this.pickBankBuffer('evil_screech');
      if (sc) this.playBufferClip(sc.buf, { bus: 'master', gain: 1.0, rate: 0.85, duration: 1.2 });
    } else if (archetype === 'fake_grandma') {
      // FAKE GRANDMA: Disturbing elderly cackle + high-pitched distorted shriek (+25%!)
      const ck = this.pickBankBuffer('evil_cackle');
      if (ck) this.playBufferClip(ck.buf, { bus: 'master', gain: 1.18, rate: 0.96, duration: 1.35 });
      const hi = this.pickBankBuffer('scream_female_high');
      if (hi) this.playBufferClip(hi.buf, { bus: 'master', gain: 0.8, rate: 0.9, duration: 1.1 });
    } else if (archetype === 'banana_ghost') {
      // BANANA GHOST: Piercing real female horror scream + distressed weeping gasp (+25%!)
      const fs = this.pickBankBuffer('scream_female') ?? this.pickBankBuffer('scream_female_high');
      if (fs) this.playBufferClip(fs.buf, { bus: 'master', gain: 1.22, rate: 1.0, duration: 1.35 });
      const cry = this.pickBankBuffer('ghost_cry');
      if (cry) this.playBufferClip(cry.buf, { bus: 'master', gain: 0.9, rate: 1.1, duration: 1.1 });
    } else if (archetype === 'nonla' || archetype === 'nonla_faceless') {
      // NON LA / FACELESS GRIN: Brutal horror shriek + unsettling distorted grin cackle (+25%!)
      const sh = this.pickBankBuffer('scream_horror') ?? this.pickBankBuffer('evil_screech');
      if (sh) this.playBufferClip(sh.buf, { bus: 'master', gain: 1.24, rate: archetype === 'nonla_faceless' ? 0.88 : 0.95, duration: 1.35 });
      const ck = archetype === 'nonla_faceless' ? this.pickBankBuffer('evil_cackle') : this.pickBankBuffer('ghost_moan');
      if (ck) this.playBufferClip(ck.buf, { bus: 'master', gain: 1.0, rate: 0.78, duration: 1.35 });
    } else if (archetype === 'darkness_lure') {
      // MA DẮT ĐƯỜNG (Ending 7/7): Piercing dark shriek + hollow echoing moan out of pitch blackness!
      const sh = this.pickBankBuffer('scream_horror') ?? this.pickBankBuffer('scream_female_high');
      const gm = this.pickBankBuffer('ghost_moan');
      const sc = this.pickBankBuffer('evil_screech');
      if (sh) this.playBufferClip(sh.buf, { bus: 'master', gain: 1.22, rate: 0.88, duration: 1.35 });
      if (gm) this.playBufferClip(gm.buf, { bus: 'master', gain: 1.05, rate: 0.76, duration: 1.45 });
      if (sc) this.playBufferClip(sc.buf, { bus: 'master', gain: 0.92, rate: 0.82, duration: 1.15 });
    } else {
      // MA GIAU: Layered surrounding ghost moans & wailing chorus (+25%!)
      const gm1 = this.pickBankBuffer('ghost_moan', 0);
      const gm2 = this.pickBankBuffer('ghost_moan', 1);
      const gc = this.pickBankBuffer('ghost_cry');
      if (gm1) this.playBufferClip(gm1.buf, { bus: 'master', gain: 1.05, rate: 0.82, duration: 1.4 });
      if (gm2) this.playBufferClip(gm2.buf, { bus: 'master', gain: 0.98, rate: 1.12, duration: 1.4 });
      if (gc) this.playBufferClip(gc.buf, { bus: 'master', gain: 1.0, rate: 0.94, duration: 1.3 });
    }

    // Brief analog impact burst on strike onset (+25%!)
    if (this.noiseBuffer) {
      const noise = this.ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(0.42, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
      noise.connect(nGain);
      nGain.connect(this.sfxGain);
      noise.start(now, 0, 0.58);
    }
  }

  private playCafeRadioPhrase(proximity: number): void {
    if (!this.ctx || !this.cafeAmbienceGain) return;
    const now = this.ctx.currentTime;
    const notes = [293.66, 329.63, 392.0, 440.0, 349.23];
    const startIdx = Math.floor(Math.random() * 2);
    for (let i = 0; i < 3; i++) {
      const t = now + i * 0.42;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = notes[(startIdx + i) % notes.length];
      const f = this.ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = 950;
      f.Q.value = 2.2;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.022 * proximity, t + 0.08);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.4);
      osc.connect(f);
      f.connect(g);
      g.connect(this.cafeAmbienceGain);
      osc.start(t);
      osc.stop(t + 0.42);
    }
  }

  public playCoconutDrop(pos: THREE.Vector3): void {
    if (!this.ctx || !this.horrorGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const panner = this.createPanner(pos, 1.5, 24);
    panner.connect(this.horrorGain);

    const thump = this.ctx.createOscillator();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(108, now);
    thump.frequency.exponentialRampToValueAtTime(34, now + 0.22);
    const tg = this.ctx.createGain();
    tg.gain.setValueAtTime(0.58, now);
    tg.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    thump.connect(tg);
    tg.connect(panner);
    thump.start(now);
    thump.stop(now + 0.27);

    [0, 0.22, 0.44].forEach((off, idx) => {
      const t = now + off;
      const src = this.ctx!.createBufferSource();
      src.buffer = this.noiseBuffer;
      const f = this.ctx!.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = 340 + idx * 140;
      f.Q.value = 1.8;
      const g = this.ctx!.createGain();
      g.gain.setValueAtTime(0.32 / (idx + 1), t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      src.connect(f);
      f.connect(g);
      g.connect(panner);
      src.start(t, 0.15, 0.16);
    });
  }

  /** REAL CC0 Ma Da heavy water surge, drowning gurgle & wet screech! */
  public playMaDaSplashGrab(pos: THREE.Vector3, isAnkleGrab = false): void {
    const sp = this.pickBankBuffer(isAnkleGrab ? 'splash_heavy_a' : 'splash_heavy_b') ?? this.pickBankBuffer('water_splash');
    if (sp) {
      this.playBufferClip(sp.buf, {
        bus: 'horror',
        worldPos: pos,
        gain: isAnkleGrab ? 0.85 : 0.72,
        rate: isAnkleGrab ? 0.92 : 1.05,
        duration: 1.15,
        reverbWet: 0.4,
      });
    }
    if (isAnkleGrab) {
      const dr = this.pickBankBuffer('drowning_gurgle');
      if (dr) {
        this.playBufferClip(dr.buf, {
          bus: 'horror',
          worldPos: pos,
          gain: 0.72,
          rate: 1.05,
          duration: 1.2,
          reverbWet: 0.35,
        });
      }
    } else {
      const sc = this.pickBankBuffer('evil_screech') ?? this.pickBankBuffer('ghost_moan');
      if (sc) {
        this.playBufferClip(sc.buf, {
          bus: 'horror',
          worldPos: pos,
          gain: 0.48,
          rate: 0.88,
          duration: 0.9,
          filterType: 'bandpass',
          filterFreq: 1100,
          reverbWet: 0.45,
        });
      }
    }

    if (this.ctx && this.sfxGain && isAnkleGrab) {
      const now = this.ctx.currentTime;
      const yank = this.ctx.createOscillator();
      yank.type = 'sine';
      yank.frequency.setValueAtTime(88, now);
      yank.frequency.exponentialRampToValueAtTime(28, now + 0.35);
      const yg = this.ctx.createGain();
      yg.gain.setValueAtTime(0.58, now);
      yg.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
      yank.connect(yg);
      yg.connect(this.sfxGain);
      yank.start(now);
      yank.stop(now + 0.4);
    }
  }

  /**
   * HAUNTING REAL CC0 MA BỤI CHUỐI WEEPING & ESCALATING EERIE LAUGH (Zero sine-wave beeps!):
   * Swells louder & shifts from choked sobbing into an unsettling eerie laugh as the player walks past!
   */
  public playBananaSobbing(pos: THREE.Vector3, volumeBoost = 1.0, withEerieLaugh = false): void {
    if (!this.ctx || !this.horrorGain) return;

    const cry = this.pickBankBuffer('ghost_cry');
    if (cry) {
      this.playBufferClip(cry.buf, {
        bus: 'horror',
        worldPos: pos,
        gain: 0.62 * volumeBoost,
        rate: 0.86 + Math.random() * 0.1,
        duration: 2.8,
        filterType: 'bandpass',
        filterFreq: 1180,
        filterQ: 1.05,
        reverbWet: 0.72,
        fadeIn: 0.16,
        fadeOut: 0.5,
        refDistance: 2.0,
        maxDistance: 28,
      });
    }
    const distress = this.pickBankBuffer('female_distressed');
    if (distress) {
      this.playBufferClip(distress.buf, {
        bus: 'horror',
        worldPos: pos,
        gain: 0.4 * volumeBoost,
        rate: 0.84,
        duration: 2.5,
        filterType: 'bandpass',
        filterFreq: 1020,
        filterQ: 1.3,
        reverbWet: 0.76,
        fadeIn: 0.22,
        fadeOut: 0.55,
        refDistance: 2.0,
        maxDistance: 26,
      });
    }

    if (withEerieLaugh) {
      const laugh = this.pickBankBuffer('evil_cackle');
      if (laugh) {
        this.playBufferClip(laugh.buf, {
          bus: 'horror',
          worldPos: pos,
          gain: 0.68 * volumeBoost,
          rate: 1.08,
          duration: 2.3,
          filterType: 'bandpass',
          filterFreq: 1280,
          filterQ: 1.1,
          reverbWet: 0.65,
          fadeIn: 0.12,
          fadeOut: 0.45,
          refDistance: 2.0,
          maxDistance: 28,
        });
      }
    }

    // Dry banana-leaf frantic rustling right at the shaking clump
    if (this.noiseBuffer) {
      const now = this.ctx.currentTime;
      const panner = this.createPanner(pos, 1.5, 22);
      panner.connect(this.horrorGain);
      const leaf = this.ctx.createBufferSource();
      leaf.buffer = this.noiseBuffer;
      const lf = this.ctx.createBiquadFilter();
      lf.type = 'highpass';
      lf.frequency.value = 1450;
      const lg = this.ctx.createGain();
      lg.gain.setValueAtTime(0.001, now);
      lg.gain.linearRampToValueAtTime(0.16 * volumeBoost, now + 0.12);
      lg.gain.exponentialRampToValueAtTime(0.001, now + 1.2);
      leaf.connect(lf);
      lf.connect(lg);
      lg.connect(panner);
      leaf.start(now, 0.2, 1.25);
    }
  }
}
