import * as THREE from 'three';
import type { AssetManager } from '../assets/assetManager';

export interface LighterSpiritHint {
  active: boolean;
  worldPos: THREE.Vector3;
  intensity: number;
  coldBlue: number;
  gustBlowOut: boolean;
}

export interface LighterLightOutput {
  active: boolean;
  colorHex: number;
  intensity: number;
  distance: number;
  decay: number;
  justLowGasWarning: boolean;
  justRanOutOfGas: boolean;
  justSnuffedByYin: boolean;
  justSnuffedByYangOne: boolean;
}

export interface LighterStrikeResult {
  ignited: boolean;
  misfired: boolean;
  outOfGas: boolean;
  blockedByYangOne: boolean;
}

const DEFAULT_START_GAS = 66.0; // Used old lighter (~2 minutes total burn time at 0.55%/s)
const GAS_DRAIN_PER_SEC = 0.55;
const GAS_STRIKE_COST = 0.4;
const LOW_GAS_THRESHOLD = 18.0;
const CRIT_GAS_THRESHOLD = 7.0;

/**
 * First-Person 3D Backup Brass Lighter Rig (P0.1 — 100% Real CC0 Assets):
 * - Uses Poly Haven CC0 `vintage_lighter` (3,366 tris) with its 4 articulated mechanical nodes
 *   (`vintage_lighter_body`, `vintage_lighter_hinge`, `vintage_lighter_flintstone`, `vintage_lighter_hammer`)
 *   OR automatically prefers a user-dropped `public/assets/custom/models/gas_lighter.glb`.
 * - Uses real Poly Haven CC0 flame photograph (`vintage_oil_lamp_flame_diff_1k.jpg`) on crossed GLSL quads:
 *     1. Physically bends toward the nearest unclean presence in 3D space (Folklore Ghost Compass!)
 *     2. Smoothly shifts from warm amber to spectral cold cyan-blue near Fake Houses / Ma Da / Ma Bụi Chuối!
 * - Zero primitive box hands, zero extra PointLights (shares camera spill light), zero per-frame allocations.
 */
export class InHandLighterRig {
  public readonly group = new THREE.Group();

  private readonly restPos = new THREE.Vector3(-0.225, -0.225, -0.37);
  private readonly stowedPos = new THREE.Vector3(-0.29, -0.52, -0.32);
  private readonly phoneLoweredPos = new THREE.Vector3(-0.27, -0.38, -0.37);

  private hingeNode: THREE.Object3D | null = null;
  private flintNode: THREE.Object3D | null = null;
  private hammerNode: THREE.Object3D | null = null;
  private readonly bodyMaterials: THREE.MeshLambertMaterial[] = [];

  private readonly flameGroup = new THREE.Group();
  private readonly flameUniforms: {
    uTime: { value: number };
    uStrength: { value: number };
    uColdBlue: { value: number };
    uBend: { value: THREE.Vector2 };
    uFlameMap: { value: THREE.Texture };
  };

  // 12-particle flint spark burst (1 draw call)
  private readonly sparkPoints: THREE.Points;
  private readonly sparkMat: THREE.PointsMaterial;
  private readonly sparkPosAttr: THREE.BufferAttribute;
  private readonly sparkVel = new Float32Array(12 * 3);
  private sparkTimer = 0;

  // Mechanical, fuel & Yang Flame states
  private raised = false;
  private lit = false;
  private gasPct = DEFAULT_START_GAS;
  private lowGasWarned = false;
  private yinBurnTimer = 0;
  private raiseLerp = 0;
  private lidLerp = 0;
  private flameStrength = 0;
  private flintSpinVel = 0;
  private strikeRecoil = 0;
  private coldBlueLerp = 0;
  private consecutiveMisfires = 0;
  private lastYaw = 0;
  private yawVelSmooth = 0;

  // Reusable zero-GC scratch math objects
  private readonly _toGhostWorld = new THREE.Vector3();
  private readonly _toGhostCam = new THREE.Vector3();
  private readonly _invCamQuat = new THREE.Quaternion();
  private readonly _bendSmooth = new THREE.Vector2();
  private readonly _warmColor = new THREE.Color(0xff9234);
  private readonly _coldColor = new THREE.Color(0x52c4ff);
  private readonly _tmpColor = new THREE.Color();
  private readonly _warmEmissive = new THREE.Color(0x4a2408);
  private readonly _coldEmissive = new THREE.Color(0x0c2f44);
  private readonly _outLight: LighterLightOutput = {
    active: false,
    colorHex: 0xff9234,
    intensity: 0,
    distance: 9.4,
    decay: 1.36,
    justLowGasWarning: false,
    justRanOutOfGas: false,
    justSnuffedByYin: false,
    justSnuffedByYangOne: false,
  };

  constructor(camera: THREE.Camera, assets: AssetManager) {
    // Prefer user custom gas_lighter.glb if dropped, otherwise use Poly Haven CC0 vintage_lighter!
    const modelWrap =
      assets.cloneNormalized('custom_gas_lighter', 0.105) ??
      assets.cloneNormalized('vintage_lighter', 0.105);

    let flameParent: THREE.Object3D = this.group;
    const wickLocalPos = new THREE.Vector3(0, 0.106, 0);
    const flintLocalPos = new THREE.Vector3(0.014, 0.095, 0);
    let flameScale = 1.0;

    if (modelWrap) {
      modelWrap.traverse((obj) => {
        if (obj.name === 'vintage_lighter_hinge') this.hingeNode = obj;
        if (obj.name === 'vintage_lighter_flintstone') this.flintNode = obj;
        if (obj.name === 'vintage_lighter_hammer') this.hammerNode = obj;
        if (obj.name === 'vintage_lighter_body') {
          // Anchor flame & sparks right onto the exact CC0 body wick/flint coordinates!
          flameParent = obj;
          wickLocalPos.set(-0.0012, 0.0238, 0.0002);
          flintLocalPos.set(0.0112, 0.0185, 0.0005);
          flameScale = 0.88;
        }
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          const cloned = mats.map((m) => {
            const c = m.clone() as THREE.MeshLambertMaterial;
            c.fog = false;
            if (c.color) c.color.multiplyScalar(0.68);
            this.bodyMaterials.push(c);
            return c;
          });
          mesh.material = Array.isArray(mesh.material) ? cloned : cloned[0];
          mesh.frustumCulled = false;
        }
      });

      if (this.hingeNode) {
        this.hingeNode.rotation.set(0, 0, 0);
      }
      this.group.add(modelWrap);
    }

    // Real Poly Haven CC0 Flame Photo Texture (`vintage_oil_lamp_flame_diff_1k.jpg`)
    const texLoader = new THREE.TextureLoader();
    const flameTex = texLoader.load('./assets/models/vintage_oil_lamp/textures/vintage_oil_lamp_flame_diff_1k.jpg');
    flameTex.colorSpace = THREE.SRGBColorSpace;
    flameTex.minFilter = THREE.NearestFilter;
    flameTex.magFilter = THREE.NearestFilter;
    flameTex.generateMipmaps = false;

    this.flameUniforms = {
      uTime: { value: 0 },
      uStrength: { value: 0 },
      uColdBlue: { value: 0 },
      uBend: { value: new THREE.Vector2(0, 0) },
      uFlameMap: { value: flameTex },
    };

    const flameMat = new THREE.ShaderMaterial({
      uniforms: this.flameUniforms as unknown as Record<string, THREE.IUniform>,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      fog: false,
      vertexShader: /* glsl */ `
        uniform float uTime;
        uniform float uStrength;
        uniform vec2 uBend;
        varying vec2 vUv;

        void main() {
          vUv = uv;
          vec3 p = position;
          float h = clamp(uv.y, 0.0, 1.0);
          float bendW = h * h;

          // Organic flickering taper & wind/ghost directional lean
          float flutterX = sin(uTime * 19.0 + h * 6.5) * 0.0022 * h;
          float flutterZ = cos(uTime * 15.3 + h * 5.2) * 0.0018 * h;
          float breathe = 0.88 + 0.14 * sin(uTime * 23.0);

          p.y *= max(0.01, uStrength * breathe);
          p.x *= mix(0.65, 1.0, uStrength);
          p.z *= mix(0.65, 1.0, uStrength);

          p.x += (uBend.x * 0.028 + flutterX) * bendW;
          p.z += (uBend.y * 0.028 + flutterZ) * bendW;

          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D uFlameMap;
        uniform float uTime;
        uniform float uStrength;
        uniform float uColdBlue;
        varying vec2 vUv;

        void main() {
          if (uStrength < 0.02) discard;

          // Teardrop silhouette coordinates (wide rounded belly near bottom, sharp dancing tip at top)
          float h = clamp(vUv.y, 0.0, 1.0);
          float sway = sin(uTime * 17.5 + h * 7.0) * 0.09 * h + cos(uTime * 11.3 - h * 5.0) * 0.04 * h;
          float cx = abs((vUv.x - 0.5) * 2.0 + sway);

          // Organic flickering teardrop radius envelope
          float belly = pow(sin(clamp(h, 0.0, 1.0) * 3.14159265), 0.55) * mix(1.05, 0.34, h);
          float edgeMask = 1.0 - smoothstep(belly * 0.35, max(0.05, belly * 1.05), cx);
          float vertMask = smoothstep(0.0, 0.12, h) * smoothstep(1.0, 0.62, h);

          // Sample solid turbulent fire band from real CC0 Poly Haven flame texture for organic detail
          vec2 texUv = vec2(
            clamp(mix(0.94, 0.62, fract(h * 0.85 - uTime * 1.45 * 0.35)), 0.56, 0.96),
            clamp(mix(0.28, 0.72, vUv.x + sway * 0.25), 0.18, 0.82)
          );
          vec3 photoFire = texture2D(uFlameMap, texUv).rgb;
          float grain = clamp(0.68 + dot(photoFire, vec3(0.35, 0.45, 0.2)) * 0.65, 0.55, 1.35);

          float coreIntensity = (1.0 - smoothstep(0.0, max(0.06, belly * 0.62), cx)) * smoothstep(0.85, 0.15, h);
          float alpha = clamp(edgeMask * vertMask * uStrength * 1.15, 0.0, 1.0);
          if (alpha < 0.04) discard;

          // Rich calibrated warm lighter flame (gas-blue base -> golden-yellow heart -> fiery orange-red tip)
          // Calibrated for vhsPass filmic curve so it stays RICH GOLDEN AMBER, never flat chalky white!
          vec3 outerOrange = vec3(1.15, 0.24, 0.02);
          vec3 midGold = vec3(1.55, 0.78, 0.10);
          vec3 innerHot = vec3(1.85, 1.38, 0.48);
          vec3 wickBlue = vec3(0.10, 0.38, 1.15);

          vec3 warmCol = mix(outerOrange, midGold, smoothstep(0.08, 0.68, edgeMask) * (1.0 - h * 0.45));
          warmCol = mix(warmCol, innerHot, coreIntensity * 0.72);
          float baseBlueMask = smoothstep(0.28, 0.03, h) * smoothstep(0.85, 0.1, cx);
          warmCol = mix(warmCol, wickBlue, baseBlueMask * 0.78);
          warmCol *= grain;

          // Spectral folklore shift: near Fake Houses / Ma Da / Ma Bụi Chuối -> unmistakable eerie corpse-blue!
          // Keep red channel low so 2x AdditiveBlending crossed quads stay deep ghostly cyan-blue, never washed white!
          vec3 coldOuter = vec3(0.01, 0.24, 0.95);
          vec3 coldMid = vec3(0.03, 0.56, 1.15);
          vec3 coldCore = vec3(0.16, 0.82, 1.25);
          vec3 coldCol = mix(coldOuter, coldMid, smoothstep(0.08, 0.68, edgeMask));
          coldCol = mix(coldCol, coldCore, coreIntensity * 0.72);
          coldCol *= grain;

          vec3 col = mix(warmCol, coldCol, clamp(uColdBlue, 0.0, 1.0));
          gl_FragColor = vec4(col * alpha, alpha);
        }
      `,
    });

    const fW = 0.027 * flameScale;
    const fH = 0.056 * flameScale;
    const quadGeoA = new THREE.PlaneGeometry(fW, fH, 2, 5);
    quadGeoA.translate(0, fH * 0.5, 0);
    const quadGeoB = new THREE.PlaneGeometry(fW, fH, 2, 5);
    quadGeoB.translate(0, fH * 0.5, 0);
    quadGeoB.rotateY(Math.PI * 0.5);

    const flameMeshA = new THREE.Mesh(quadGeoA, flameMat);
    const flameMeshB = new THREE.Mesh(quadGeoB, flameMat);
    flameMeshA.frustumCulled = false;
    flameMeshB.frustumCulled = false;

    this.flameGroup.add(flameMeshA, flameMeshB);
    this.flameGroup.position.copy(wickLocalPos);
    flameParent.add(this.flameGroup);

    // 12-particle flint spark emitter anchored right on the flint wheel
    const sparkGeo = new THREE.BufferGeometry();
    const sparkPositions = new Float32Array(12 * 3);
    this.sparkPosAttr = new THREE.BufferAttribute(sparkPositions, 3);
    sparkGeo.setAttribute('position', this.sparkPosAttr);
    this.sparkMat = new THREE.PointsMaterial({
      color: 0xffe494,
      size: 0.0022,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    });
    this.sparkPoints = new THREE.Points(sparkGeo, this.sparkMat);
    this.sparkPoints.position.copy(flintLocalPos);
    this.sparkPoints.visible = false;
    this.sparkPoints.frustumCulled = false;
    flameParent.add(this.sparkPoints);

    this.group.position.copy(this.stowedPos);
    this.group.rotation.set(0.12, 0.34, -0.06);
    this.group.visible = false;
    camera.add(this.group);
  }

  public get isLit(): boolean {
    return this.lit;
  }

  public get isRaised(): boolean {
    return this.raised;
  }

  public get isOutOfGas(): boolean {
    return this.gasPct <= 0;
  }

  public reset(initialGas = DEFAULT_START_GAS): void {
    this.raised = false;
    this.lit = false;
    this.gasPct = THREE.MathUtils.clamp(initialGas, 0, 100);
    this.lowGasWarned = this.gasPct <= LOW_GAS_THRESHOLD;
    this.yinBurnTimer = 0;
    this.raiseLerp = 0;
    this.lidLerp = 0;
    this.flameStrength = 0;
    this.flintSpinVel = 0;
    this.strikeRecoil = 0;
    this.coldBlueLerp = 0;
    this.sparkTimer = 0;
    this.consecutiveMisfires = 0;
    this.lastYaw = 0;
    this.yawVelSmooth = 0;
    this._bendSmooth.set(0, 0);
    this.sparkPoints.visible = false;
    this.flameGroup.visible = false;
    this.flameUniforms.uStrength.value = 0;
    this.flameUniforms.uColdBlue.value = 0;
    this.flameUniforms.uBend.value.set(0, 0);
    this.group.position.copy(this.stowedPos);
    this.group.visible = false;
    if (this.hingeNode) this.hingeNode.rotation.z = 0;
    if (this.hammerNode) this.hammerNode.rotation.z = 0;
    if (this.flintNode) this.flintNode.rotation.z = 0;
    for (let i = 0; i < this.bodyMaterials.length; i++) {
      this.bodyMaterials[i].emissive.setHex(0x000000);
    }
  }

  public setVisible(visible: boolean): void {
    if (!visible) {
      this.group.visible = false;
    } else if (this.raised || this.raiseLerp > 0.02) {
      this.group.visible = true;
    }
  }

  /**
   * Attempts to flick open & strike the flint wheel:
   * - Gas <= 0%     : sparks dryly but NEVER ignites (`outOfGas: true`)
   * - Yang <= 1     : heavy Yin suppresses flame completely (`blockedByYangOne: true`, must rely on phone!)
   * - Yang === 2    : 50% flint misfire chance (capped at 2 in a row) + short 3.5-4.5s unstable burn window
   * - Yang === 3    : reliable ignition while gas lasts
   */
  public strikeIgnite(yangFlames: number): LighterStrikeResult {
    this.raised = true;
    this.group.visible = true;
    this.flintSpinVel = 34.0;
    this.strikeRecoil = 1.0;
    this.emitSparks();

    if (this.gasPct <= 0) {
      this.lit = false;
      return { ignited: false, misfired: false, outOfGas: true, blockedByYangOne: false };
    }

    this.gasPct = Math.max(0, this.gasPct - GAS_STRIKE_COST);
    if (this.gasPct <= 0) {
      this.lit = false;
      return { ignited: false, misfired: false, outOfGas: true, blockedByYangOne: false };
    }

    if (yangFlames <= 1) {
      this.lit = false;
      return { ignited: false, misfired: false, outOfGas: false, blockedByYangOne: true };
    }

    if (yangFlames === 2) {
      const misfireChance = this.consecutiveMisfires < 2 ? 0.5 : 0.0;
      if (Math.random() < misfireChance) {
        this.consecutiveMisfires++;
        this.lit = false;
        return { ignited: false, misfired: true, outOfGas: false, blockedByYangOne: false };
      }
      this.consecutiveMisfires = 0;
      this.lit = true;
      this.yinBurnTimer = 3.5 + Math.random() * 1.0;
      return { ignited: true, misfired: false, outOfGas: false, blockedByYangOne: false };
    }

    this.consecutiveMisfires = 0;
    this.lit = true;
    this.yinBurnTimer = 0;
    return { ignited: true, misfired: false, outOfGas: false, blockedByYangOne: false };
  }

  /** Closes the brass lid and stows the lighter cleanly. */
  public stow(): void {
    this.lit = false;
    this.raised = false;
    this.consecutiveMisfires = 0;
  }

  /** Supernatural cold draft blows out the flame while keeping the lighter open in hand! */
  public blowOut(): boolean {
    if (!this.lit) return false;
    this.lit = false;
    this.strikeRecoil = 0.45;
    return true;
  }

  private emitSparks(): void {
    this.sparkTimer = 0.16;
    this.sparkPoints.visible = true;
    const arr = this.sparkPosAttr.array as Float32Array;
    for (let i = 0; i < 12; i++) {
      const o = i * 3;
      arr[o] = (Math.random() - 0.5) * 0.002;
      arr[o + 1] = Math.random() * 0.002;
      arr[o + 2] = (Math.random() - 0.5) * 0.002;

      // Spray upward-left across the wick chimney
      this.sparkVel[o] = -0.055 - Math.random() * 0.085;
      this.sparkVel[o + 1] = 0.05 + Math.random() * 0.095;
      this.sparkVel[o + 2] = (Math.random() - 0.5) * 0.06;
    }
    this.sparkPosAttr.needsUpdate = true;
    this.sparkMat.opacity = 1.0;
  }

  public update(
    dt: number,
    time: number,
    camera: THREE.Camera,
    params: {
      walkBob: number;
      isMoving: boolean;
      moveSpeed: number;
      yaw: number;
      dread: number;
      yangFlames: number;
      phoneOpen: boolean;
      spiritHint: LighterSpiritHint | null;
    }
  ): LighterLightOutput {
    this._outLight.justLowGasWarning = false;
    this._outLight.justRanOutOfGas = false;
    this._outLight.justSnuffedByYin = false;
    this._outLight.justSnuffedByYangOne = false;

    // Track horizontal camera turn inertia so flame trails behind quick head turns
    let dYaw = params.yaw - this.lastYaw;
    if (dYaw > Math.PI) dYaw -= Math.PI * 2;
    if (dYaw < -Math.PI) dYaw += Math.PI * 2;
    this.lastYaw = params.yaw;
    const rawYawVel = dt > 0.0005 ? THREE.MathUtils.clamp(dYaw / dt, -5, 5) : 0;
    this.yawVelSmooth = THREE.MathUtils.lerp(this.yawVelSmooth, rawYawVel, Math.min(1, dt * 10));

    // Real finite gas drain + Yang Flame 2/1 supernatural flame suppression while lit!
    if (this.lit) {
      if (params.yangFlames <= 1) {
        this.lit = false;
        this.yinBurnTimer = 0;
        this.strikeRecoil = 0.5;
        this._outLight.justSnuffedByYangOne = true;
      } else {
        this.gasPct = Math.max(0, this.gasPct - GAS_DRAIN_PER_SEC * dt);
        if (!this.lowGasWarned && this.gasPct <= LOW_GAS_THRESHOLD && this.gasPct > 0) {
          this.lowGasWarned = true;
          this._outLight.justLowGasWarning = true;
        }
        if (this.gasPct <= 0) {
          this.lit = false;
          this.yinBurnTimer = 0;
          this._outLight.justRanOutOfGas = true;
        } else if (params.yangFlames === 2) {
          if (this.yinBurnTimer <= 0) {
            // If Yang Flame just dropped from 3 -> 2 while already burning, cap remaining burn time!
            this.yinBurnTimer = 3.6;
          }
          this.yinBurnTimer -= dt;
          if (this.yinBurnTimer <= 0) {
            this.lit = false;
            this.strikeRecoil = 0.4;
            this._outLight.justSnuffedByYin = true;
          }
        }
      }
    }

    // Smooth raise/stow transition
    const targetRaise = this.raised ? 1 : 0;
    this.raiseLerp = THREE.MathUtils.lerp(this.raiseLerp, targetRaise, Math.min(1, dt * 13.5));
    if (!this.raised && this.raiseLerp < 0.015) {
      this.raiseLerp = 0;
      this.group.visible = false;
      this._outLight.active = false;
      this._outLight.intensity = 0;
      return this._outLight;
    }
    this.group.visible = true;

    // Articulated Poly Haven brass hinge lid (0 rad closed -> 2.24 rad flipped open!)
    const targetLid = this.raised ? 1 : 0;
    this.lidLerp = THREE.MathUtils.lerp(this.lidLerp, targetLid, Math.min(1, dt * 16.0));
    if (this.hingeNode) {
      this.hingeNode.rotation.z = this.lidLerp * 2.24;
    }
    if (this.hammerNode) {
      this.hammerNode.rotation.z = this.lidLerp * 0.35;
    }

    // Spinning flint striker wheel & thumb strike recoil
    if (this.flintSpinVel > 0.05) {
      if (this.flintNode) this.flintNode.rotation.z -= this.flintSpinVel * dt;
      this.flintSpinVel *= Math.exp(-9.5 * dt);
    }
    this.strikeRecoil = Math.max(0, this.strikeRecoil - dt * 5.2);

    // Update flint spark particles
    if (this.sparkTimer > 0) {
      this.sparkTimer -= dt;
      const arr = this.sparkPosAttr.array as Float32Array;
      for (let i = 0; i < 12; i++) {
        const o = i * 3;
        this.sparkVel[o + 1] -= 0.42 * dt; // tiny spark gravity
        arr[o] += this.sparkVel[o] * dt;
        arr[o + 1] += this.sparkVel[o + 1] * dt;
        arr[o + 2] += this.sparkVel[o + 2] * dt;
      }
      this.sparkPosAttr.needsUpdate = true;
      this.sparkMat.opacity = Math.max(0, this.sparkTimer / 0.16);
      if (this.sparkTimer <= 0) this.sparkPoints.visible = false;
    }

    // Flame strength smoothly rises once lid opens past 55%, with diegetic low-gas sputtering!
    let lowGasScale = 1.0;
    let sputterMult = 1.0;
    if (this.lit) {
      if (this.gasPct <= CRIT_GAS_THRESHOLD) {
        // Final ~12s before empty: violent chớp-tắt gas sputter + shrinking flame
        lowGasScale = 0.42 + (this.gasPct / CRIT_GAS_THRESHOLD) * 0.22;
        const pulse = Math.sin(time * 24.0) * Math.sin(time * 9.3);
        sputterMult = pulse > -0.05 ? 0.95 : 0.08;
      } else if (this.gasPct <= LOW_GAS_THRESHOLD) {
        // 18%..7%: subtle sputtering blinks warning player gas is getting low!
        const frac = (this.gasPct - CRIT_GAS_THRESHOLD) / (LOW_GAS_THRESHOLD - CRIT_GAS_THRESHOLD);
        lowGasScale = 0.64 + frac * 0.3;
        const dip = Math.sin(time * 14.5) * Math.sin(time * 4.7);
        sputterMult = dip > 0.58 ? 0.22 : 1.0;
      }
      if (params.yangFlames === 2 && this.yinBurnTimer > 0 && this.yinBurnTimer < 1.2) {
        sputterMult *= Math.sin(time * 29.0) > 0 ? 0.85 : 0.25;
      }
    }

    const targetFlame = this.lit && this.lidLerp > 0.55 ? lowGasScale * sputterMult : 0;
    this.flameStrength = THREE.MathUtils.lerp(
      this.flameStrength,
      targetFlame,
      Math.min(1, dt * (targetFlame > 0 ? 18.0 : 20.0))
    );

    // Folklore Ghost Compass: transform nearest unclean worldPos into camera-local XZ lean vector!
    let targetBendX = THREE.MathUtils.clamp(this.yawVelSmooth * 0.24, -0.85, 0.85);
    let targetBendZ = THREE.MathUtils.clamp(params.moveSpeed * 0.28, 0, 0.85); // trails backward when walking forward
    let targetColdBlue = 0;

    if (params.spiritHint && params.spiritHint.active) {
      this._toGhostWorld.subVectors(params.spiritHint.worldPos, camera.position);
      this._toGhostWorld.y = 0;
      const lenSq = this._toGhostWorld.lengthSq();
      if (lenSq > 0.04) {
        this._toGhostWorld.divideScalar(Math.sqrt(lenSq));
        this._invCamQuat.copy(camera.quaternion).invert();
        this._toGhostCam.copy(this._toGhostWorld).applyQuaternion(this._invCamQuat);
        const pull = 1.28 * params.spiritHint.intensity;
        targetBendX += this._toGhostCam.x * pull;
        targetBendZ += this._toGhostCam.z * pull;
      }
      targetColdBlue = params.spiritHint.coldBlue;
    }

    this._bendSmooth.x = THREE.MathUtils.lerp(
      this._bendSmooth.x,
      THREE.MathUtils.clamp(targetBendX, -1.65, 1.65),
      Math.min(1, dt * 6.5)
    );
    this._bendSmooth.y = THREE.MathUtils.lerp(
      this._bendSmooth.y,
      THREE.MathUtils.clamp(targetBendZ, -1.65, 1.65),
      Math.min(1, dt * 6.5)
    );
    this.coldBlueLerp = THREE.MathUtils.lerp(this.coldBlueLerp, targetColdBlue, Math.min(1, dt * 5.2));

    this.flameUniforms.uTime.value = time;
    this.flameUniforms.uStrength.value = this.flameStrength;
    this.flameUniforms.uColdBlue.value = this.coldBlueLerp;
    this.flameUniforms.uBend.value.copy(this._bendSmooth);
    this.flameGroup.visible = this.flameStrength > 0.02;

    // Hand walk bob, dread tremor & subtle tuck when Zalo modal is open
    const targetActivePos = params.phoneOpen ? this.phoneLoweredPos : this.restPos;
    this.group.position.lerpVectors(this.stowedPos, targetActivePos, this.raiseLerp);

    const tremorMag = (params.dread * 0.002 + (3 - params.yangFlames) * 0.0012) * this.raiseLerp;
    const tx = Math.sin(time * 34 + 1.3) * tremorMag;
    const ty = Math.cos(time * 41 + 0.7) * tremorMag;
    const bobX = params.isMoving ? -Math.cos(params.walkBob * 0.5) * 0.0085 : Math.sin(time * 1.15) * 0.002;
    const bobY = params.isMoving
      ? Math.abs(Math.sin(params.walkBob + 0.6)) * -0.01
      : Math.cos(time * 1.05) * 0.0025;

    this.group.position.x += bobX + tx;
    this.group.position.y += bobY + ty - this.strikeRecoil * 0.016;
    this.group.rotation.set(
      0.12 - this.strikeRecoil * 0.16,
      0.34,
      -0.06 + this.strikeRecoil * 0.08
    );

    // Subtle firelight reflection onto the real brass body materials
    const flicker =
      0.88 +
      Math.sin(time * 18.7) * 0.07 +
      Math.sin(time * 31.3) * 0.05 +
      (this.coldBlueLerp > 0.25 ? Math.sin(time * 27.0) * 0.09 * this.coldBlueLerp : 0);
    const sparkFlash = this.sparkTimer > 0 ? (this.sparkTimer / 0.16) * 0.8 : 0;

    this._tmpColor.copy(this._warmEmissive).lerp(this._coldEmissive, this.coldBlueLerp);
    const bodyGlow = Math.max(this.flameStrength * flicker, sparkFlash * 0.75);
    for (let i = 0; i < this.bodyMaterials.length; i++) {
      this.bodyMaterials[i].emissive.copy(this._tmpColor).multiplyScalar(bodyGlow);
    }

    // Output parameters to drive shared camera PointLight (ZERO extra scene lights!)
    this._tmpColor.copy(this._warmColor).lerp(this._coldColor, this.coldBlueLerp);
    const totalGlow = Math.max(this.flameStrength * flicker, sparkFlash * 0.65);
    this._outLight.active = totalGlow > 0.02;
    this._outLight.colorHex = this._tmpColor.getHex();
    // +12% balanced rural emergency glow (9.4m reach) clearly dimmer than 43m phone torch!
    this._outLight.intensity = 16.5 * totalGlow;
    this._outLight.distance = 9.4;
    this._outLight.decay = 1.36;
    return this._outLight;
  }
}
