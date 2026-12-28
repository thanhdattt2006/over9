import * as THREE from 'three';
import type { AssetManager } from '../assets/assetManager';
import type { RuralTextureSet } from '../assets/textures';
import { createApparitionRig, type EntityRig } from './entityMesh';

/**
 * Environmental Horror Engine across the 720m Multi-Biome Southern Route (Zero-GC v5):
 * - Peek-and-Duck Stalker (ducks down into rice paddies OR steps sideways behind coconut palm trunks!)
 * - Parallel Invisible Rice Rustler (synced wading steps)
 * - Heat Lightning exposing 6 frozen figures stepping closer on pulse 2!
 */
const LIGHTNING_ZONES = [-66, -286, -496, -612] as const;

export class PaddyStalkerSystem {
  private readonly peeker: EntityRig;
  private peekerState: 'hidden' | 'peeking' | 'spotted_freeze' | 'ducking' = 'hidden';
  private peekerTimer = 0;
  private peekerSpotIndex = 0;
  private peekerBaseX = 0;
  private peekerBaseY = -0.32;
  private readonly _out = { lightningFlashIntensity: 0 };
  // Spots across Open Paddy, Coconut Grove (Ma Vườn Dừa behind trunks!), Cemetery, and Hamlet edge
  private readonly peekerSpots: Array<{ pos: THREE.Vector3; style: 'duck' | 'sidestep' }> = [
    { pos: new THREE.Vector3(-7.6, -0.32, -40), style: 'duck' },
    { pos: new THREE.Vector3(-3.3, -0.15, -138), style: 'sidestep' }, // Ma Vườn Dừa peeking beside palm trunk!
    { pos: new THREE.Vector3(3.4, -0.15, -178), style: 'sidestep' }, // Ma Vườn Dừa on right trunk!
    { pos: new THREE.Vector3(-7.8, -0.2, -316), style: 'duck' }, // Behind cemetery tomb!
    { pos: new THREE.Vector3(7.6, -0.32, -492), style: 'duck' },
    { pos: new THREE.Vector3(-7.5, -0.32, -560), style: 'duck' },
  ];

  private readonly lightningLight: THREE.DirectionalLight;
  private readonly lightningGhosts: EntityRig[] = [];
  private lightningTimer = 0;
  private lightningActive = false;
  private lightningPulse2Done = false;
  private triggeredLightningZones = new Set<number>();

  private rustleSide: -1 | 1 = -1;
  private rustleOffsetZ = 0;
  private rustleActiveTimer = 0;
  private rustleStepTimer = 0;

  // Scratch vectors (zero GC allocations per frame)
  private readonly _camFwd = new THREE.Vector3();
  private readonly _toPeeker = new THREE.Vector3();

  constructor(scene: THREE.Scene, assets: AssetManager, textures: RuralTextureSet) {
    // Dedicated tall gaunt shadow entity for Coconut Grove & Paddy stalker (Ma Vườn Dừa!)
    this.peeker = createApparitionRig(assets, textures, 'tall_shadow', { height: 2.02 });
    this.peeker.group.visible = false;
    scene.add(this.peeker.group);

    this.lightningLight = new THREE.DirectionalLight(0x9ec6ff, 0);
    this.lightningLight.position.set(-12, 22, -30);
    scene.add(this.lightningLight);

    const lightningVariants: Array<'nonla' | 'tall_shadow' | 'banana' | 'baba'> = [
      'tall_shadow',
      'banana',
      'nonla',
      'tall_shadow',
      'baba',
      'nonla',
    ];
    for (let i = 0; i < 6; i++) {
      const g = createApparitionRig(assets, textures, lightningVariants[i], {
        height: lightningVariants[i] === 'tall_shadow' ? 2.0 : 1.76,
      });
      g.group.visible = false;
      scene.add(g.group);
      this.lightningGhosts.push(g);
    }
  }

  public reset(): void {
    this.peekerState = 'hidden';
    this.peekerTimer = 0;
    this.peekerSpotIndex = 0;
    this.peeker.group.visible = false;
    this.lightningActive = false;
    this.lightningTimer = 0;
    this.lightningPulse2Done = false;
    this.lightningLight.intensity = 0;
    for (let i = 0; i < this.lightningGhosts.length; i++) {
      this.lightningGhosts[i].group.visible = false;
    }
    this.triggeredLightningZones.clear();
    this.rustleActiveTimer = 0;
    this.rustleStepTimer = 0;
  }

  public triggerParallelRustle(side: -1 | 1, duration = 6.5): void {
    this.rustleSide = side;
    this.rustleOffsetZ = 2.5;
    this.rustleActiveTimer = duration;
    this.rustleStepTimer = 0.2;
  }

  public update(
    dt: number,
    playerPos: THREE.Vector3,
    camera: THREE.Camera,
    flashlightOn: boolean,
    rustleUniformOut: THREE.Vector3,
    callbacks: {
      onPeekerDuck: (pos: THREE.Vector3) => void;
      onRustleStep: (pos: THREE.Vector3) => void;
      onLightningFlash: () => void;
    }
  ): { lightningFlashIntensity: number } {
    this._camFwd.set(0, 0, -1).applyQuaternion(camera.quaternion).normalize();

    // === 1. PEEK-AND-DUCK / COCONUT-TRUNK SIDESTEP STALKER ===
    if (this.peekerState === 'hidden' && this.peekerSpotIndex < this.peekerSpots.length) {
      const spot = this.peekerSpots[this.peekerSpotIndex];
      const dz = playerPos.z - spot.pos.z;
      if (dz > 6 && dz < 23) {
        this.peekerState = 'peeking';
        this.peekerTimer = 0;
        this.peekerBaseX = spot.pos.x;
        this.peekerBaseY = spot.pos.y;
        this.peeker.group.position.copy(spot.pos);
        this.peeker.group.visible = true;
      }
    } else if (this.peekerState === 'peeking') {
      this.peekerTimer += dt;
      this.peeker.faceCameraY(camera.position);

      this._toPeeker.subVectors(this.peeker.group.position, camera.position);
      const dist = this._toPeeker.length();
      if (dist > 0.001) this._toPeeker.divideScalar(dist);
      const dot = this._camFwd.dot(this._toPeeker);

      if ((flashlightOn && dot > 0.93 && dist < 24) || playerPos.z < this.peeker.group.position.z + 2.5) {
        this.peekerState = 'spotted_freeze';
        this.peekerTimer = 0;
      }
    } else if (this.peekerState === 'spotted_freeze') {
      this.peekerTimer += dt;
      this.peeker.faceCameraY(camera.position);
      if (this.peekerTimer >= 0.22) {
        this.peekerState = 'ducking';
        this.peekerTimer = 0;
        callbacks.onPeekerDuck(this.peeker.group.position);
      }
    } else if (this.peekerState === 'ducking') {
      const spot = this.peekerSpots[this.peekerSpotIndex];
      this.peekerTimer += dt;
      const t = Math.min(1, this.peekerTimer / 0.3);
      if (spot && spot.style === 'sidestep') {
        const pushDir = this.peekerBaseX < 0 ? -1 : 1;
        this.peeker.group.position.x = THREE.MathUtils.lerp(this.peekerBaseX, this.peekerBaseX + pushDir * 2.4, t);
      } else {
        this.peeker.group.position.y = THREE.MathUtils.lerp(this.peekerBaseY, -2.2, t);
      }
      if (this.peekerTimer >= 0.34) {
        this.peeker.group.visible = false;
        this.peekerState = 'hidden';
        this.peekerSpotIndex++;
      }
    }

    // === 2. PARALLEL INVISIBLE RICE RUSTLER ===
    if (this.rustleActiveTimer > 0) {
      this.rustleActiveTimer -= dt;
      this.rustleOffsetZ = THREE.MathUtils.lerp(this.rustleOffsetZ, -1.5, dt * 0.65);
      rustleUniformOut.set(this.rustleSide * 4.4, 0.2, playerPos.z + this.rustleOffsetZ);
      this.rustleStepTimer -= dt;
      if (this.rustleStepTimer <= 0) {
        this.rustleStepTimer = 0.68;
        callbacks.onRustleStep(rustleUniformOut);
      }
    } else {
      rustleUniformOut.set(999, 0, 999);
    }

    // === 3. HEAT LIGHTNING ACROSS OPEN STRETCHES (Paddy, Cemetery, Hamlet!) ===
    for (let idx = 0; idx < LIGHTNING_ZONES.length; idx++) {
      const lz = LIGHTNING_ZONES[idx];
      if (!this.triggeredLightningZones.has(idx) && playerPos.z < lz && playerPos.z > lz - 6) {
        this.triggeredLightningZones.add(idx);
        this.lightningActive = true;
        this.lightningTimer = 0;
        this.lightningPulse2Done = false;
        callbacks.onLightningFlash();

        for (let gi = 0; gi < this.lightningGhosts.length; gi++) {
          const g = this.lightningGhosts[gi];
          const side = gi % 2 === 0 ? -1 : 1;
          const x = side * (5.2 + (gi % 3) * 3.1);
          const z = playerPos.z - 6 - gi * 2.8;
          g.group.position.set(x, -0.32, z);
          g.faceCameraY(camera.position);
          g.group.visible = true;
        }
      }
    }

    let lightningFlashIntensity = 0;
    if (this.lightningActive) {
      this.lightningTimer += dt;
      if (this.lightningTimer < 0.15) {
        lightningFlashIntensity = 1.0;
        this.lightningLight.intensity = 7.5;
      } else if (this.lightningTimer < 0.24) {
        lightningFlashIntensity = 0.0;
        this.lightningLight.intensity = 0;
        for (let i = 0; i < this.lightningGhosts.length; i++) this.lightningGhosts[i].group.visible = false;
      } else if (this.lightningTimer < 0.35) {
        lightningFlashIntensity = 0.55;
        this.lightningLight.intensity = 4.2;
        if (!this.lightningPulse2Done) {
          this.lightningPulse2Done = true;
          for (let i = 0; i < this.lightningGhosts.length; i++) {
            const g = this.lightningGhosts[i];
            g.group.position.x *= 0.78;
            g.group.visible = true;
            g.faceCameraY(camera.position);
          }
        }
      } else {
        this.lightningActive = false;
        this.lightningLight.intensity = 0;
        for (let i = 0; i < this.lightningGhosts.length; i++) this.lightningGhosts[i].group.visible = false;
      }
    }

    this._out.lightningFlashIntensity = lightningFlashIntensity;
    return this._out;
  }
}
