import * as THREE from 'three';
import { createPS1Material } from './ps1Material';
import type { AssetManager } from '../assets/assetManager';

/**
 * First-person 3D Smartphone Rig held in the player's right hand (v7 — Stealth Normal Display):
 * - NEVER turns glaringly red when signal drops or before a delayed jumpscare (zero telegraphing!)
 * - Looks like a natural real smartphone held in the dark so false-relief jumpscares truly blindside the player
 */
export class InHandPhoneRig {
  public readonly group = new THREE.Group();
  private readonly screenCanvas: HTMLCanvasElement;
  private readonly screenCtx: CanvasRenderingContext2D;
  private readonly screenTex: THREE.CanvasTexture;
  private readonly screenMat: THREE.MeshBasicMaterial;
  private readonly fallbackGroup = new THREE.Group();
  private readonly screenMesh: THREE.Mesh;
  private readonly restPos = new THREE.Vector3(0.29, -0.24, -0.44);
  private readonly raisedPos = new THREE.Vector3(0.11, -0.14, -0.34);
  private liftLerp = 0;
  private smsGlowTimer = 0;
  private deadFlashTimer = 0;
  private lastClock = '';
  private lastSignal = -1;
  private lastBattery = -1;
  private lastPreview = '';
  private incomingCall = false;

  constructor(camera: THREE.Camera) {
    this.screenCanvas = document.createElement('canvas');
    this.screenCanvas.width = 128;
    this.screenCanvas.height = 224;
    this.screenCtx = this.screenCanvas.getContext('2d')!;

    this.screenTex = new THREE.CanvasTexture(this.screenCanvas);
    this.screenTex.colorSpace = THREE.SRGBColorSpace;
    this.screenTex.minFilter = THREE.NearestFilter;
    this.screenTex.magFilter = THREE.NearestFilter;

    // Fallback body used ONLY if custom Blender smartphone_pov.glb is absent
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(0.088, 0.165, 0.012),
      createPS1Material({ color: 0x16191f, fog: false })
    );
    this.fallbackGroup.add(body);

    // Glowing smartphone display (fits cleanly over the front screen of smartphone_pov.glb!)
    this.screenMat = new THREE.MeshBasicMaterial({
      map: this.screenTex,
      color: 0xffffff,
      fog: false,
    });
    this.screenMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.072, 0.144), this.screenMat);
    this.screenMesh.position.set(0, 0.001, 0.0068);

    this.group.add(this.fallbackGroup, this.screenMesh);
    this.group.position.copy(this.restPos);
    this.group.rotation.set(0.18, -0.26, 0.08);
    camera.add(this.group);

    this.redrawScreen('21:07', 3, 25, 'qua 9 gio roi ve lien di');
  }

  /** Replaces the placeholder box with our sculpted Blender 3D `smartphone_pov.glb` (rounded frame, buttons, camera island). */
  public attachModel(assets: AssetManager): void {
    const model = assets.cloneNormalized('custom_smartphone_pov', 0.165);
    if (!model) return;
    model.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        const mesh = o as THREE.Mesh;
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        const cloned = mats.map((m) => {
          const c = m.clone() as THREE.MeshLambertMaterial;
          c.fog = false;
          // Deepen chassis tone so close-range spill light reads as dark charcoal-titanium, not bright silver
          if (c.color) c.color.multiplyScalar(0.38);
          return c;
        });
        mesh.material = Array.isArray(mesh.material) ? cloned : cloned[0];
        mesh.frustumCulled = false;
      }
    });
    // Center vertically around local y = 0 (cloneNormalized places base at y = 0)
    model.position.set(0, -0.0825, 0);
    this.fallbackGroup.visible = false;
    this.group.add(model);
    // Front bezel sits at z ≈ +0.0078 after normalization; place live canvas cleanly in front (zero Z-fighting)
    this.screenMesh.position.set(0, -0.0015, 0.0086);
  }

  public reset(initialBattery = 25): void {
    this.liftLerp = 0;
    this.smsGlowTimer = 0;
    this.deadFlashTimer = 0;
    this.incomingCall = false;
    this.lastClock = '21:07';
    this.lastSignal = 3;
    this.lastBattery = Math.max(0, Math.round(initialBattery));
    this.lastPreview = 'qua 9 gio roi ve lien di';
    this.group.position.copy(this.restPos);
    this.group.rotation.set(0.18, -0.26, 0.08);
    this.redrawScreen(this.lastClock, this.lastSignal, this.lastBattery, this.lastPreview);
  }

  public notifySms(preview: string): void {
    this.smsGlowTimer = 4.2;
    this.lastPreview = preview;
    // Intentionally keep the phone looking 100% normal (no glowing red spoiler!)
    this.redrawScreen(
      this.lastClock || '21:07',
      this.lastSignal < 0 ? 2 : this.lastSignal,
      this.lastBattery < 0 ? 25 : this.lastBattery,
      preview
    );
  }

  public flashDeadBattery(): void {
    this.deadFlashTimer = 1.4;
    this.redrawScreen(this.lastClock || '21:09', 0, 0, '');
  }

  public setIncomingCall(active: boolean): void {
    if (this.incomingCall === active) return;
    this.incomingCall = active;
    if (active) this.smsGlowTimer = 9.0;
    this.redrawScreen(
      this.lastClock || '21:09',
      this.lastSignal,
      this.lastBattery < 0 ? 25 : this.lastBattery,
      this.lastPreview
    );
  }

  public setVisible(visible: boolean): void {
    this.group.visible = visible;
  }

  public update(
    dt: number,
    time: number,
    params: {
      walkBob: number;
      isMoving: boolean;
      dread: number;
      yangFlames: number;
      phoneOpen: boolean;
      flashlightOn: boolean;
      clock: string;
      signalBars: number;
      batteryPct: number;
    }
  ): void {
    if (!this.group.visible) return;

    this.smsGlowTimer = Math.max(0, this.smsGlowTimer - dt);
    this.deadFlashTimer = Math.max(0, this.deadFlashTimer - dt);
    const roundedBat = Math.max(0, Math.round(params.batteryPct));

    if (
      params.clock !== this.lastClock ||
      params.signalBars !== this.lastSignal ||
      roundedBat !== this.lastBattery
    ) {
      this.lastClock = params.clock;
      this.lastSignal = params.signalBars;
      this.lastBattery = roundedBat;
      this.redrawScreen(params.clock, params.signalBars, roundedBat, this.lastPreview);
    }

    const targetLift = params.phoneOpen ? 1 : 0;
    this.liftLerp = THREE.MathUtils.lerp(this.liftLerp, targetLift, Math.min(1, dt * 10));

    const ringBuzz = this.incomingCall && roundedBat > 0 ? Math.sin(time * 75) * 0.0045 : 0;
    const tremorMag = (params.dread * 0.0022 + (3 - params.yangFlames) * 0.0012) * (1 - this.liftLerp * 0.7);
    const tx = Math.sin(time * 37) * tremorMag + ringBuzz;
    const ty = Math.cos(time * 43) * tremorMag;

    const bobX = params.isMoving ? Math.cos(params.walkBob * 0.5) * 0.009 : Math.sin(time * 1.3) * 0.002;
    const bobY = params.isMoving ? Math.abs(Math.sin(params.walkBob)) * -0.011 : Math.cos(time * 1.1) * 0.0025;

    this.group.position.lerpVectors(this.restPos, this.raisedPos, this.liftLerp);
    this.group.position.x += bobX + tx;
    this.group.position.y += bobY + ty;

    this.group.rotation.set(
      THREE.MathUtils.lerp(0.18, 0.05, this.liftLerp),
      THREE.MathUtils.lerp(-0.26, -0.08, this.liftLerp),
      THREE.MathUtils.lerp(0.08, 0.01, this.liftLerp)
    );

    const screenBright =
      roundedBat <= 0
        ? this.deadFlashTimer > 0
          ? 0.48
          : 0.03
        : this.smsGlowTimer > 0
          ? 0.96
          : params.flashlightOn
            ? 0.65
            : 0.22;
    this.screenMat.color.setScalar(screenBright);
  }

  private redrawScreen(clock: string, signalBars: number, batteryPct: number, preview: string): void {
    const ctx = this.screenCtx;
    ctx.fillStyle = '#040608';
    ctx.fillRect(0, 0, 128, 224);

    // Dead battery (0%): dark screen with dim red empty battery icon!
    if (batteryPct <= 0) {
      ctx.strokeStyle = '#9c2d2d';
      ctx.lineWidth = 3;
      ctx.strokeRect(42, 88, 44, 24);
      ctx.fillStyle = '#9c2d2d';
      ctx.fillRect(86, 95, 5, 10);
      ctx.fillRect(46, 92, 6, 16);
      ctx.font = 'bold 12px monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#c84242';
      ctx.fillText('0%', 64, 134);
      ctx.textAlign = 'left';
      this.screenTex.needsUpdate = true;
      return;
    }

    // Calm natural smartphone wallpaper gradient (NEVER alarm red!)
    const g = ctx.createLinearGradient(0, 0, 0, 224);
    g.addColorStop(0, '#101a28');
    g.addColorStop(1, '#05080d');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 224);

    // Realistic Zalo incoming call screen (natural dark blue-slate, NOT crimson horror red!)
    if (this.incomingCall) {
      ctx.fillStyle = '#0d1826';
      ctx.fillRect(0, 0, 128, 224);
      ctx.fillStyle = '#8fa4b8';
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('Cuộc gọi Zalo', 64, 26);
      ctx.fillStyle = '#eef2f6';
      ctx.font = 'bold 20px sans-serif';
      ctx.fillText('Ngoại', 64, 82);
      ctx.fillStyle = '#9db4cc';
      ctx.font = '11px monospace';
      ctx.fillText('Đang gọi đến...', 64, 106);
      ctx.fillStyle = '#2d8a4e';
      ctx.beginPath();
      ctx.arc(36, 172, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#a83636';
      ctx.beginPath();
      ctx.arc(92, 172, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.textAlign = 'left';
      this.screenTex.needsUpdate = true;
      return;
    }

    // Top status bar — live battery with color thresholds: <= 5% red, <= 20% yellow, > 20% neutral!
    ctx.fillStyle = signalBars <= 0 ? '#788492' : '#89a8c4';
    ctx.font = 'bold 11px monospace';
    ctx.fillText(signalBars <= 0 ? 'NO SIM' : `${'I'.repeat(signalBars)} 4G`, 8, 18);
    ctx.fillStyle = batteryPct <= 5 ? '#e45050' : batteryPct <= 20 ? '#e8c84a' : '#a8b4be';
    ctx.textAlign = 'right';
    ctx.fillText(`${batteryPct}%`, 120, 18);
    ctx.textAlign = 'left';

    // Crisp normal white-silver lock-screen clock (zero red spoiler!)
    ctx.fillStyle = '#e4e8ee';
    ctx.font = 'bold 30px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(clock, 64, 72);

    // Natural Zalo blue notification pill
    if (preview) {
      ctx.fillStyle = 'rgba(22, 38, 56, 0.92)';
      ctx.fillRect(8, 100, 112, 64);
      ctx.strokeStyle = '#3a668c';
      ctx.lineWidth = 2;
      ctx.strokeRect(8, 100, 112, 64);

      ctx.fillStyle = '#d4e2ef';
      ctx.font = 'bold 10px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('Zalo • Ngoại', 14, 116);
      ctx.fillStyle = '#b9c6d2';
      ctx.font = '10px sans-serif';
      const clipped = preview.length > 34 ? `${preview.slice(0, 32)}...` : preview;
      ctx.fillText(clipped.slice(0, 17), 14, 134);
      ctx.fillText(clipped.slice(17), 14, 149);
    }

    ctx.textAlign = 'center';
    ctx.fillStyle = '#627080';
    ctx.font = '10px monospace';
    ctx.fillText('[TAB] ZALO', 64, 206);
    ctx.textAlign = 'left';
    this.screenTex.needsUpdate = true;
  }
}
