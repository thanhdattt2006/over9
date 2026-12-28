import * as THREE from 'three';
import { applyPS1VertexSnap, createPS1Material } from '../render/ps1Material';
import { createCanalWaterMaterial, type CanalWaterUniforms } from '../render/waterMaterial';
import { createNightSkyDome } from '../render/skyDome';
import { createSignTexture, type RuralTextureSet } from '../assets/textures';
import type { AssetManager } from '../assets/assetManager';
import { createApparitionRig, type EntityRig } from './entityMesh';

export interface BoxCollider {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  solid: boolean;
}

export type LampState = 'steady' | 'haunted_flicker' | 'blackout';

export interface StreetlampActor {
  index: number;
  z: number;
  pos: THREE.Vector3;
  state: LampState;
  vLight: VirtualLight;
  bulb: THREE.Mesh;
  halo: THREE.Mesh;
  moths: THREE.Group;
  ghostUnderPole: EntityRig | null;
  ghostBaseX: number;
  ghostFlashEnabled: boolean;
  hauntTimer: number;
}

export interface VirtualLight {
  id: string;
  pos: THREE.Vector3;
  color: number;
  baseIntensity: number;
  distance: number;
  decay: number;
  flickerPhase: number;
  flickerMode: 'steady' | 'soft_flame' | 'haunted_strobe';
  strobeMult?: number;
  active: boolean;
}

export interface InteractablePoint {
  id: string;
  position: THREE.Vector3;
  radius: number;
  label: string;
  isBait?: boolean;
  consumed?: boolean;
  mesh?: THREE.Object3D;
}

export interface BridgeHazardZone {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  side: -1 | 1;
}

export interface FallingCoconutActor {
  mesh: THREE.Mesh;
  triggerZ: number;
  state: 'ready' | 'falling' | 'landed';
  velY: number;
  rollTimer: number;
  landX: number;
  landZ: number;
}

export interface SouthernWorld {
  root: THREE.Group;
  colliders: BoxCollider[];
  interactables: InteractablePoint[];
  streetlamps: StreetlampActor[];
  waterUniforms: CanalWaterUniforms;
  mamCungPos: THREE.Vector3;
  baitItemMesh: THREE.Group;
  bridgeZone: { minX: number; maxX: number; minZ: number; maxZ: number };
  bridgeCrackZones: BridgeHazardZone[];
  brokenRailZones: BridgeHazardZone[];
  canalFaceMesh: THREE.Mesh;
  maDaGroup: THREE.Group;
  mieuCenter: THREE.Vector3;
  forbiddenPathZone: { minX: number; maxX: number; minZ: number; maxZ: number };
  roadGhostRig: EntityRig;
  bananaGhosts: EntityRig[];
  processionRigs: EntityRig[];
  fakeHouse1Grandma: EntityRig;
  fakeHouse1Zone: { minX: number; maxX: number; minZ: number; maxZ: number };
  fakeHouse2Ghost: EntityRig;
  fakeHouse2Zone: { minX: number; maxX: number; minZ: number; maxZ: number };
  trueHouseYardZone: { minX: number; maxX: number; minZ: number; maxZ: number };
  trueHouseInteriorZone: { minX: number; maxX: number; minZ: number; maxZ: number };
  trueHouseZ: number;
  milestoneSignMesh: THREE.Mesh;
  epilogueSilhouette: EntityRig;
  riceWindUniforms: { uTime: { value: number }; uRustlePos: { value: THREE.Vector3 } };
  bananaRustlePos: THREE.Vector3;
  polePositionsZ: number[];
  shrinePositions: THREE.Vector3[];
  cafeCenter: THREE.Vector3;
  isInMudMargin: (x: number, z: number) => boolean;
  isOnTiledFloor: (x: number, z: number) => boolean;
  isOnWoodenBridge: (x: number, z: number) => boolean;
  isInLitEnvironment: (x: number, z: number) => boolean;
  getLampIndexByZ: (z: number) => number;
  setDarknessLure: (active: boolean, x?: number, z?: number) => void;
  setLampState: (index: number, state: LampState, withGhostFlash?: boolean) => void;
  triggerLampGhostBurst: (index: number) => void;
  resetAllLamps: () => void;
  setMoonVisibility: (v: number) => void;
  setMaDaSurge: (side: -1 | 1, z: number, riseProgress: number, visible: boolean) => void;
  triggerBridgeRailSnap: (side: -1 | 1, z: number, progress: number, visible: boolean) => void;
  triggerCoconutDrop: (index: number, landX: number, landZ: number) => void;
  resetDynamicProps: () => void;
  resetRoadGhost: () => void;
  corruptMilestoneSign: (corrupted: boolean) => void;
  slamFakeHouseGate: (houseIndex: 1 | 2) => void;
  resetFakeHouseGates: () => void;
  moveFakeGrandmaBehind: (houseIndex: 1 | 2, worldX: number, worldZ: number, cameraPos: THREE.Vector3) => void;
  openTrueGate: () => void;
  closeTrueGate: () => void;
  openTrueFrontDoor: () => void;
  closeTrueFrontDoor: () => void;
  setFakeHouseBlackout: (blackout: boolean) => void;
  update: (
    dt: number,
    time: number,
    dread: number,
    processionProgress: number,
    cameraPos: THREE.Vector3,
    flashPos: THREE.Vector3,
    flashDir: THREE.Vector3,
    flashOn: boolean,
    fogDensity: number,
    lightningFlash?: number
  ) => void;
}

export const WORLD_LENGTH = 720;
export const TRUE_HOUSE_Z = -674;

/**
 * Seamless profiled Southern delta embankment terrain (ZERO gaps, ZERO blue flat sheets!):
 *   |x| <= 1.65 : packed rural lane crown (y = 0)
 *   1.65..3.3   : smooth cosine mud shoulder (y = 0 -> -0.34)
 *   |x| > 3.3   : dark textured wet wetland/soil bed (y = -0.34)
 */
function createUnifiedEmbankmentTerrain(
  zStart: number,
  zEnd: number,
  mudTex: THREE.Texture
): THREE.Mesh {
  const len = Math.abs(zEnd - zStart);
  const zMid = (zStart + zEnd) / 2;
  const segX = 34;
  const segZ = Math.max(8, Math.round(len / 5.0));

  const geo = new THREE.PlaneGeometry(76, len, segX, segZ);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const ax = Math.abs(x);
    let y = -0.34;
    let r = 0.19;
    let g = 0.22;
    let b = 0.16;

    if (ax <= 1.65) {
      y = 0.0;
      r = 0.72;
      g = 0.68;
      b = 0.6;
    } else if (ax < 3.3) {
      const t = (ax - 1.65) / (3.3 - 1.65);
      const smooth = t * t * (3 - 2 * t);
      y = -0.34 * smooth;
      r = THREE.MathUtils.lerp(0.68, 0.21, smooth);
      g = THREE.MathUtils.lerp(0.62, 0.23, smooth);
      b = THREE.MathUtils.lerp(0.52, 0.17, smooth);
    }

    pos.setY(i, y);
    colors[i * 3] = r;
    colors[i * 3 + 1] = g;
    colors[i * 3 + 2] = b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const mat = new THREE.MeshLambertMaterial({
    map: mudTex,
    vertexColors: true,
    flatShading: true,
  });
  applyPS1VertexSnap(mat);

  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(0, 0, zMid);
  return mesh;
}

/**
 * High-Craft Sculpted 3D Southern Coconut Palm Geometries (InstancedMesh-ready — ONLY 3 draw calls for 42+ palms!):
 * 1. Trunk: 9-sided S-curved tapered trunk with flared root collar & subtle palm growth-ring ridges (~216 tris)
 * 2. Coconuts & Crownshaft: fibrous crown base + 7 ovoid hanging green-brown coconuts (~112 tris)
 * 3. Crown: 12 individually arched, V-folded 3D pinnate palm fronds arranged in 2 natural whorls (~240 tris)
 */
function buildSculptedCoconutPalmGeometries(): {
  trunkGeo: THREE.BufferGeometry;
  nutsGeo: THREE.BufferGeometry;
  crownGeo: THREE.BufferGeometry;
  tipX: number;
  tipY: number;
} {
  const H = 9.4;
  // 1. S-Curved Trunk with flared root base & ring ridges
  const trunkGeo = new THREE.CylinderGeometry(0.115, 0.25, H, 9, 14, false);
  trunkGeo.translate(0, H * 0.5, 0);
  const tPos = trunkGeo.attributes.position;
  for (let i = 0; i < tPos.count; i++) {
    const x = tPos.getX(i);
    const y = tPos.getY(i);
    const z = tPos.getZ(i);
    const t = THREE.MathUtils.clamp(y / H, 0, 1);

    // Flared root collar at base + gentle palm ring ridges
    const rootFlare = t < 0.14 ? 1.0 + Math.pow(1.0 - t / 0.14, 2.0) * 0.52 : 1.0;
    const ringBump = 1.0 + Math.sin(t * Math.PI * 24.0) * 0.045;
    const scaleR = rootFlare * ringBump;

    // Graceful Mekong coconut palm lean (S-curve arching gently over the lane)
    const curveX = Math.sin(t * Math.PI * 0.85) * 0.55 + t * t * 1.15;
    tPos.setXYZ(i, x * scaleR + curveX, y, z * scaleR);
  }
  trunkGeo.computeVertexNormals();
  const tipX = Math.sin(Math.PI * 0.85) * 0.55 + 1.15;
  const tipY = H;

  // 2. Merged Hanging Coconut Cluster (7 ovoid coconuts + fibrous crown base right under tip!)
  const nutPositions: number[] = [];
  const nutNormals: number[] = [];
  const nutIndices: number[] = [];
  let nutOff = 0;

  const appendSubGeo = (g: THREE.BufferGeometry, ox: number, oy: number, oz: number, sx = 1, sy = 1, sz = 1) => {
    const p = g.attributes.position;
    const n = g.attributes.normal;
    for (let i = 0; i < p.count; i++) {
      nutPositions.push(p.getX(i) * sx + ox, p.getY(i) * sy + oy, p.getZ(i) * sz + oz);
      nutNormals.push(n.getX(i), n.getY(i), n.getZ(i));
    }
    if (g.index) {
      for (let i = 0; i < g.index.count; i++) nutIndices.push(g.index.getX(i) + nutOff);
    } else {
      for (let i = 0; i < p.count; i++) nutIndices.push(i + nutOff);
    }
    nutOff += p.count;
  };

  const collar = new THREE.CylinderGeometry(0.24, 0.14, 0.55, 7);
  appendSubGeo(collar, tipX, tipY - 0.12, 0);
  collar.dispose();

  const baseNut = new THREE.IcosahedronGeometry(0.16, 0);
  for (let c = 0; c < 7; c++) {
    const ang = (c / 7) * Math.PI * 2 + 0.3;
    const rad = c % 2 === 0 ? 0.25 : 0.34;
    const ny = tipY - 0.32 - (c % 3) * 0.11;
    appendSubGeo(baseNut, tipX + Math.cos(ang) * rad, ny, Math.sin(ang) * rad, 0.9, 1.25, 0.9);
  }
  baseNut.dispose();

  const nutsGeo = new THREE.BufferGeometry();
  nutsGeo.setAttribute('position', new THREE.Float32BufferAttribute(nutPositions, 3));
  nutsGeo.setAttribute('normal', new THREE.Float32BufferAttribute(nutNormals, 3));
  nutsGeo.setIndex(nutIndices);

  // 3. 12 Individually Arched, V-Folded 3D Radiating Coconut Palm Fronds (2 natural whorls!)
  const fPositions: number[] = [];
  const fNormals: number[] = [];
  const fUvs: number[] = [];
  const fIndices: number[] = [];
  let fVertOffset = 0;

  const addArchedFrond = (
    yaw: number,
    length: number,
    width: number,
    risePeak: number,
    tipDrop: number,
    twistRoll: number
  ) => {
    const segs = 5;
    const cosY = Math.cos(yaw);
    const sinY = Math.sin(yaw);

    // 3 columns across width (left edge, central spine, right edge) x (segs + 1) lengthwise rings!
    for (let s = 0; s <= segs; s++) {
      const t = s / segs;
      const radial = 0.08 + t * length;
      const archY = Math.sin(t * Math.PI * 0.72) * risePeak - t * t * tipDrop;
      // Width tapers gently at stem & tip, fullest in middle of frond
      const halfW = width * 0.5 * (0.28 + 0.72 * Math.sin(Math.pow(t, 0.75) * Math.PI * 0.92));
      const vFoldDrop = 0.16 * Math.sin(t * Math.PI);

      const cols: Array<[number, number, number]> = [
        [-halfW, -vFoldDrop + twistRoll * halfW, 0.0],
        [0, 0.03, 0.5],
        [halfW, -vFoldDrop - twistRoll * halfW, 1.0],
      ];

      for (const [lx, lyOff, u] of cols) {
        const ly = archY + lyOff;
        const lz = radial;
        // Rotate (lx, lz) around Y by frond azimuth yaw, anchored at trunk tip (tipX, tipY, 0)
        const wx = tipX + lx * cosY + lz * sinY;
        const wy = tipY + 0.08 + ly;
        const wz = -lx * sinY + lz * cosY;

        fPositions.push(wx, wy, wz);
        // Upward-and-outward natural foliage normal for lush flashlight bounce
        fNormals.push(sinY * 0.25, 0.92, cosY * 0.25);
        fUvs.push(u, t);
      }
    }

    for (let s = 0; s < segs; s++) {
      const row0 = fVertOffset + s * 3;
      const row1 = fVertOffset + (s + 1) * 3;
      // Left half quad
      fIndices.push(row0, row1, row0 + 1, row0 + 1, row1, row1 + 1);
      // Right half quad
      fIndices.push(row0 + 1, row1 + 1, row0 + 2, row0 + 2, row1 + 1, row1 + 2);
    }
    fVertOffset += (segs + 1) * 3;
  };

  // Lower whorl: 7 lush drooping outer fronds arching gracefully downward
  for (let i = 0; i < 7; i++) {
    const yaw = (i / 7) * Math.PI * 2 + (i % 2) * 0.12;
    addArchedFrond(yaw, 3.6 + (i % 3) * 0.24, 1.55, 0.78, 1.48, (i % 2 === 0 ? 1 : -1) * 0.14);
  }
  // Upper whorl: 5 younger rising inner fronds reaching toward night sky
  for (let i = 0; i < 5; i++) {
    const yaw = ((i + 0.5) / 5) * Math.PI * 2;
    addArchedFrond(yaw, 2.85 + (i % 2) * 0.22, 1.32, 1.75, 0.52, (i % 2 === 0 ? -1 : 1) * 0.1);
  }

  const crownGeo = new THREE.BufferGeometry();
  crownGeo.setAttribute('position', new THREE.Float32BufferAttribute(fPositions, 3));
  crownGeo.setAttribute('normal', new THREE.Float32BufferAttribute(fNormals, 3));
  crownGeo.setAttribute('uv', new THREE.Float32BufferAttribute(fUvs, 2));
  crownGeo.setIndex(fIndices);
  crownGeo.computeVertexNormals();

  return { trunkGeo, nutsGeo, crownGeo, tipX, tipY };
}

export function buildSouthernWorld(
  scene: THREE.Scene,
  assets: AssetManager,
  textures: RuralTextureSet
): SouthernWorld {
  const root = new THREE.Group();
  scene.add(root);

  const colliders: BoxCollider[] = [];
  const virtualLights: VirtualLight[] = [];
  const streetlamps: StreetlampActor[] = [];
  const interactables: InteractablePoint[] = [];

  // === DYNAMIC 4-LIGHT POOL (Keeps WebGL locked at 120 FPS across ~720m!) ===
  const lightPool: THREE.PointLight[] = [];
  for (let i = 0; i < 4; i++) {
    const pl = new THREE.PointLight(0xffa43c, 0, 22, 1.3);
    pl.position.set(0, -100, 0);
    scene.add(pl);
    lightPool.push(pl);
  }

  const addVirtualLight = (vl: VirtualLight): VirtualLight => {
    virtualLights.push(vl);
    return vl;
  };

  // Shared PS1 materials
  const roadMat = createPS1Material({ map: textures.concreteRoad, color: 0x8e8a7e });
  const mudFlatMat = createPS1Material({ map: textures.mudGround, color: 0x4b453a });
  const palmBarkMat = createPS1Material({ map: textures.palmTrunkBark, color: 0x9b9080 });
  const coconutMat = createPS1Material({ color: 0x2c421d });
  const frondMat = createPS1Material({
    map: textures.coconutFrond,
    alphaTest: 0.24,
    side: THREE.DoubleSide,
    color: 0x8da676,
    emissive: 0x060b05,
  });
  const plasterMat = createPS1Material({ map: textures.plasterWall, color: 0xc2b597 });
  const plasterWarmMat = createPS1Material({ map: textures.plasterWall, color: 0xd1b98e });
  const plasterFakeMat = createPS1Material({ map: textures.plasterWall, color: 0x9faab4 });
  const plasterDarkMat = createPS1Material({ map: textures.plasterWall, color: 0x6f6c64 });
  const graveWhiteMat = createPS1Material({ map: textures.plasterWall, color: 0x9aa4a8 });
  const graveSteleMat = createPS1Material({ map: textures.tombStele, color: 0xb5bdbb });
  const tinMat = createPS1Material({ map: textures.corrugatedTin, color: 0x868a86 });
  const roofTileMat = createPS1Material({ map: textures.clayRoof, color: 0x8f563e });
  const woodMat = createPS1Material({ map: textures.woodPlanks, color: 0x846a54 });
  const doorWoodMat = createPS1Material({ map: textures.woodPlanks, color: 0x6d472d });
  const tileMat = createPS1Material({ map: textures.courtyardTile, color: 0xa48878 });
  const b40Mat = createPS1Material({
    map: textures.b40Fence,
    alphaTest: 0.3,
    side: THREE.DoubleSide,
    color: 0x8e9692,
  });
  const ironGateMat = createPS1Material({
    map: textures.ironGate,
    alphaTest: 0.35,
    side: THREE.DoubleSide,
    color: 0x889490,
  });
  const shadowMat = createPS1Material({
    map: textures.blobShadow,
    transparent: true,
    opacity: 0.84,
    depthWrite: false,
    unlit: true,
  });
  const haloMat = createPS1Material({
    map: textures.lampHalo,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    unlit: true,
    side: THREE.DoubleSide,
  });
  const mothMat = createPS1Material({ color: 0xffe4aa, unlit: true });

  const addBlobShadow = (x: number, z: number, rx: number, rz = rx, y = 0.025): void => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(rx * 2, rz * 2), shadowMat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, y, z);
    root.add(m);
  };

  /**
   * Builds a B40 fence panel WITH pillars AND registers its solid BoxCollider!
   */
  const addSolidFencePanel = (
    id: string,
    x: number,
    zCenter: number,
    length: number,
    pillarMat: THREE.Material
  ): void => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(length, 1.75), b40Mat);
    mesh.rotation.y = Math.PI / 2;
    mesh.position.set(x, 0.9, zCenter);
    const p1 = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.92, 0.24), pillarMat);
    p1.position.set(x, 0.96, zCenter - length * 0.5);
    const p2 = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.92, 0.24), pillarMat);
    p2.position.set(x, 0.96, zCenter + length * 0.5);
    root.add(mesh, p1, p2);

    colliders.push({
      id,
      minX: x - 0.22,
      maxX: x + 0.22,
      minZ: zCenter - length * 0.5 - 0.15,
      maxZ: zCenter + length * 0.5 + 0.15,
      solid: true,
    });
  };

  // === 1. UNIFIED ~720m SEAMLESS TERRAIN (OPENING CAFÉ +26 TO GRANDMA HOUSE -696!) ===
  // Segment A: Behind Opening Café through Rice Paddies & Coconut Grove to North Canal Bank (+26 .. -212)
  root.add(createUnifiedEmbankmentTerrain(26, -212, textures.mudGround));
  // Segment B: South Canal Bank through Cemetery, Banana Groves, Grocery & 6-House Hamlet (-252 .. -696)
  root.add(createUnifiedEmbankmentTerrain(-252, -696, textures.mudGround));

  const addLaneStrip = (zStart: number, zEnd: number): void => {
    const len = Math.abs(zEnd - zStart);
    const zMid = (zStart + zEnd) / 2;
    const strip = new THREE.Mesh(
      new THREE.PlaneGeometry(2.85, len, 2, Math.max(4, Math.round(len / 6))),
      roadMat
    );
    strip.rotation.x = -Math.PI / 2;
    strip.position.set(0, 0.015, zMid);
    root.add(strip);
  };
  addLaneStrip(26, -212);
  addLaneStrip(-252, -696);

  // Seamless shoulder boundary colliders
  // Back stop behind spawn at z = +8.2 (soft reminder triggers at z > +6.2; full Café scenery extends to z = +26!)
  colliders.push({ id: 'spawn_cafe_back', minX: -6, maxX: 6, minZ: 7.4, maxZ: 9.2, solid: true });
  // Left boundary (opens ONLY at forbidden cemetery shortcut fork z = -290..-300)
  colliders.push({ id: 'left_limit_1', minX: -5, maxX: -2.65, minZ: -290, maxZ: 10, solid: true });
  colliders.push({ id: 'left_limit_2', minX: -5, maxX: -2.65, minZ: -696, maxZ: -300, solid: true });
  // Right boundary (opens ONLY at Fake House #1 -593..-607, Fake House #2 -631..-645, True House -667..-681)
  const f1Z = -600;
  const f2Z = -638;
  const tZ = TRUE_HOUSE_Z;
  colliders.push({ id: 'right_limit_1', minX: 2.65, maxX: 5, minZ: f1Z + 7, maxZ: 10, solid: true });
  colliders.push({ id: 'right_limit_2', minX: 2.65, maxX: 5, minZ: f2Z + 7, maxZ: f1Z - 7, solid: true });
  colliders.push({ id: 'right_limit_3', minX: 2.65, maxX: 5, minZ: tZ + 7, maxZ: f2Z - 7, solid: true });
  colliders.push({ id: 'right_limit_4', minX: 2.65, maxX: 5, minZ: -696, maxZ: tZ - 7, solid: true });
  colliders.push({ id: 'road_end', minX: -6, maxX: 6, minZ: -696, maxZ: -693.5, solid: true });

  // Deterministic RNG
  let seed = 2026;
  const nextRand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // === 2. CHẶNG 0: QUÁN CÀ PHÊ VÕNG / CÓC MỞ ĐẦU ("CÀ PHÊ ÚT TƯ", z = +7 .. +22) ===
  const cafeCenter = new THREE.Vector3(5.8, 0, 14.0);
  const cafeGroup = new THREE.Group();
  cafeGroup.position.copy(cafeCenter);

  // Warm courtyard concrete slab
  const cafePad = new THREE.Mesh(new THREE.BoxGeometry(8.8, 0.36, 13.5), tileMat);
  cafePad.position.set(0.2, -0.16, 0);
  cafeGroup.add(cafePad);

  // Back rustic stall wall with properly tiled plaster UVs (no horizontal stretch!) + framed rear window
  const cafeBackTex = textures.plasterWall.clone();
  cafeBackTex.wrapS = THREE.RepeatWrapping;
  cafeBackTex.wrapT = THREE.RepeatWrapping;
  cafeBackTex.repeat.set(4.5, 1.5);
  cafeBackTex.needsUpdate = true;
  const cafeBackMat = createPS1Material({ map: cafeBackTex, color: 0xcab289 });

  const cafeBack = new THREE.Mesh(new THREE.BoxGeometry(2.6, 3.55, 10.6), cafeBackMat);
  cafeBack.position.set(3.2, 1.78, 0);

  const cafeWindowFrame = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.15, 1.7), doorWoodMat);
  cafeWindowFrame.position.set(1.88, 1.85, -2.5);
  const cafeWindowGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.48, 0.94),
    createPS1Material({ color: 0x6b4f2d, emissive: 0x452d14, emissiveIntensity: 0.7 })
  );
  cafeWindowGlow.rotation.y = -Math.PI / 2;
  cafeWindowGlow.position.set(1.82, 1.85, -2.5);

  // Raised lean-to corrugated tin roof (gentle 0.08 rad slope so front eave clears posts & sign cleanly!)
  const cafeRoof = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.14, 12.2), tinMat);
  cafeRoof.rotation.z = 0.08;
  cafeRoof.position.set(0.8, 3.6, 0);
  cafeGroup.add(cafeBack, cafeWindowFrame, cafeWindowGlow, cafeRoof);

  // 4 front wooden posts meeting the underside of the roof + continuous front wooden fascia beam
  for (const [px, pz] of [
    [-2.4, -5.2],
    [-2.4, -1.6],
    [-2.4, 2.2],
    [-2.4, 5.2],
  ] as Array<[number, number]>) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.08, 3.26, 6), woodMat);
    post.position.set(px, 1.63, pz);
    cafeGroup.add(post);
  }
  const cafeFrontBeam = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 11.4), doorWoodMat);
  cafeFrontBeam.position.set(-2.4, 3.2, 0);
  cafeGroup.add(cafeFrontBeam);

  // Hand-painted rural Café Sign mounted CLEANLY OUTSIDE the front eave (x = -3.14) — ZERO post or roof overlap!
  const cafeSignTex = createSignTexture(['CÀ PHÊ VÕNG ÚT TƯ', 'NƯỚC MÍA · TRÀ ĐÁ · VÕNG'], {
    bg: '#1c3e2a',
    fg: '#ffe27a',
    border: '#e0b84c',
    width: 640,
    height: 160,
  });
  const cafeSign = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.78, 4.4), createPS1Material({ map: cafeSignTex }));
  cafeSign.position.set(-3.14, 3.34, 0.0);
  const bracketMat = createPS1Material({ color: 0x26292c });
  for (const bz of [-1.55, 1.55]) {
    const br = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.05, 0.05), bracketMat);
    br.position.set(-2.98, 3.3, bz);
    cafeGroup.add(br);
  }
  cafeGroup.add(cafeSign);

  // Wooden drink counter + retro CC0 CRT Television glowing softly inside the Café!
  const counter = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.05, 3.6), woodMat);
  counter.position.set(1.2, 0.54, 1.2);
  const counterTop = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.06, 3.72), doorWoodMat);
  counterTop.position.set(1.2, 1.07, 1.2);
  cafeGroup.add(counter, counterTop);

  const cafeTv = assets.cloneNormalized('Television_01', 0.52);
  if (cafeTv) {
    cafeTv.position.set(1.18, 1.1, 2.35);
    cafeTv.rotation.y = -Math.PI * 0.65;
    cafeGroup.add(cafeTv);
  }

  // Warm string light bulbs suspended by actual horizontal wire + drop cords + sockets below the eave!
  const cordMat = createPS1Material({ color: 0x1a1c1e });
  const stringWire = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 9.6, 4), cordMat);
  stringWire.rotation.x = Math.PI / 2;
  stringWire.position.set(-2.4, 3.1, 0);
  cafeGroup.add(stringWire);

  const warmBulbMat = createPS1Material({ color: 0xffd27a, unlit: true });
  const bulbHaloMat = createPS1Material({
    map: textures.lampHalo,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
    unlit: true,
    side: THREE.DoubleSide,
  });
  const cafeBulbHalos: THREE.Mesh[] = [];
  for (let bz = -4.6; bz <= 4.6; bz += 2.3) {
    const dropCord = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.34, 4), cordMat);
    dropCord.position.set(-2.4, 2.93, bz);
    const socket = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.048, 0.06, 5), cordMat);
    socket.position.set(-2.4, 2.75, bz);
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.068, 5, 4), warmBulbMat);
    b.position.set(-2.4, 2.68, bz);
    const bh = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.72), bulbHaloMat);
    bh.position.set(-2.4, 2.68, bz);
    cafeBulbHalos.push(bh);
    cafeGroup.add(dropCord, socket, b, bh);
  }

  // Two real CC0 Poly Haven wooden café tables (`WoodenTable_01`, 952 tris) + iced coffee cups + 4 CC0 chairs!
  const cupMat = createPS1Material({ color: 0xdad5c5 });
  for (const tz of [-2.4, 1.4]) {
    const realTable = assets.cloneNormalized('WoodenTable_01', 0.62);
    if (realTable) {
      realTable.position.set(-0.75, 0.02, tz);
      cafeGroup.add(realTable);
    } else {
      const fb = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.52, 0.85), woodMat);
      fb.position.set(-0.75, 0.28, tz);
      cafeGroup.add(fb);
    }
    for (let c = 0; c < 3; c++) {
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.035, 0.13, 5), cupMat);
      cup.position.set(-0.75 + (c - 1) * 0.18, 0.68, tz + (c % 2 === 0 ? -0.14 : 0.15));
      cafeGroup.add(cup);
    }
  }
  const cafeChairCoords: Array<[number, number, number]> = [
    [-1.42, -2.5, 1.2],
    [0.05, -3.1, -0.4],
    [-1.65, 1.3, 1.7],
    [0.05, 2.1, -2.5],
  ];
  for (const [cx, cz, ry] of cafeChairCoords) {
    const chair = assets.cloneNormalized('plastic_monobloc_chair_01', 0.82);
    if (chair) {
      chair.position.set(cx, 0.02, cz);
      chair.rotation.y = ry;
      cafeGroup.add(chair);
    }
  }

  // Sculpted Blender 3D Southern Mekong Hammocks ("Cà Phê Võng") strung between the front wooden posts!
  const cafeHammockPivots: THREE.Group[] = [];
  const hammockSpecs: Array<{ x: number; y: number; z: number; h: number }> = [
    { x: -2.36, y: 0.56, z: -3.4, h: 1.38 },
    { x: -2.36, y: 0.62, z: 3.7, h: 1.24 },
  ];
  for (const hs of hammockSpecs) {
    const hammock = assets.cloneNormalized('custom_hammock_cafe', hs.h);
    if (hammock) {
      // Pivot from top rope anchors (y = hs.y + hs.h) so tied rope tips stay locked to wooden posts while sling swings!
      const pivot = new THREE.Group();
      pivot.rotation.order = 'YXZ';
      pivot.position.set(hs.x, hs.y + hs.h, hs.z);
      pivot.rotation.y = Math.PI / 2;
      hammock.position.set(0, -hs.h, 0);
      pivot.add(hammock);
      cafeGroup.add(pivot);
      cafeHammockPivots.push(pivot);
    }
  }

  root.add(cafeGroup);

  // Warm cozy café lights illuminating the tables, counter, TV & opening road cleanly!
  addVirtualLight({
    id: 'cafe_main_warm',
    pos: new THREE.Vector3(4.5, 2.9, 13.6),
    color: 0xffb34e,
    baseIntensity: 60,
    distance: 26,
    decay: 1.25,
    flickerPhase: 0,
    flickerMode: 'steady',
    active: true,
  });
  addVirtualLight({
    id: 'cafe_road_spill',
    pos: new THREE.Vector3(0.8, 3.3, 9.2),
    color: 0xffa842,
    baseIntensity: 28,
    distance: 19,
    decay: 1.32,
    flickerPhase: 0,
    flickerMode: 'steady',
    active: true,
  });

  // Distant lit house silhouette across the lane behind spawn (`x = -7.5, z = +18`) so left-behind view also has depth!
  const backHouseBody = new THREE.Mesh(new THREE.BoxGeometry(4.6, 3.2, 7.4), plasterDarkMat);
  backHouseBody.position.set(-7.6, 1.6, 18.0);
  const backHouseRoof = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.2, 8.2), tinMat);
  backHouseRoof.rotation.z = -0.14;
  backHouseRoof.position.set(-7.4, 3.4, 18.0);
  root.add(backHouseBody, backHouseRoof);

  // === 3. DENSE WIND-SWAYING RICE PADDIES (Biomes 0, 1, 6, 7 — NOT in Coconut Grove, Cemetery, or Banana Grove!) ===
  const riceWindUniforms = {
    uTime: { value: 0 },
    uRustlePos: { value: new THREE.Vector3(999, 0, 999) },
  };

  const riceMat = new THREE.MeshLambertMaterial({
    map: textures.riceStalks,
    color: 0x9aa985,
    emissive: 0x060c08,
    alphaTest: 0.24,
    side: THREE.DoubleSide,
    flatShading: true,
  });
  applyPS1VertexSnap(riceMat);
  const prevRiceCompile = riceMat.onBeforeCompile;
  riceMat.onBeforeCompile = (shader, renderer) => {
    if (prevRiceCompile) prevRiceCompile(shader, renderer);
    shader.uniforms.uWindTime = riceWindUniforms.uTime;
    shader.uniforms.uRustlePos = riceWindUniforms.uRustlePos;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <common>',
      `#include <common>
uniform float uWindTime;
uniform vec3 uRustlePos;`
    );
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
vec4 instWorld = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
float swayMask = clamp((transformed.y + 0.62) / 1.32, 0.0, 1.0);
float breeze = sin(uWindTime * 1.85 + instWorld.x * 0.42 + instWorld.z * 0.34) * 0.13;
float stalkerDist = distance(instWorld.xz, uRustlePos.xz);
float stalkerPush = smoothstep(3.2, 0.4, stalkerDist) * 0.44 * sin(uWindTime * 11.0 + instWorld.z);
transformed.x += (breeze + stalkerPush) * swayMask;
transformed.z += breeze * 0.45 * swayMask;`
    );
  };
  riceMat.customProgramCacheKey = () => 'ps1-rice-wind-v5';

  const riceCount = 2400;
  const ricePlaneA = new THREE.PlaneGeometry(1.55, 1.4);
  const ricePlaneB = new THREE.PlaneGeometry(1.55, 1.4);
  ricePlaneB.rotateY(Math.PI / 2);

  const riceInstA = new THREE.InstancedMesh(ricePlaneA, riceMat, riceCount);
  const riceInstB = new THREE.InstancedMesh(ricePlaneB, riceMat, riceCount);
  const dummy = new THREE.Object3D();

  let rIdx = 0;
  for (let z = 24; z > -690 && rIdx < riceCount; z -= 1.75) {
    // Only grow open rice paddies in: Behind Café (+24..0), Open Paddy (0..-116), Grocery/Hamlet (-474..-690)!
    // Skip Coconut Grove (-116..-212), Canal (-212..-252), Cemetery (-252..-360), and Banana Grove (-360..-474)!
    if (z < -116 && z > -474) continue;

    for (let layer = 0; layer < 4 && rIdx < riceCount; layer++) {
      const skipLeft =
        (z > 12 && z < 23 && layer >= 1) || // Behind-spawn house
        (z < -502 && z > -518) || // Tạp Hóa Cô Ba
        (z < -563 && z > -582) || // Neighbor #1
        (z < -609 && z > -628); // Neighbor #3
      if (!skipLeft && rIdx < riceCount) {
        const lx = -3.05 - layer * 1.9 - nextRand() * 1.1;
        const lz = z + (nextRand() - 0.5) * 1.0;
        const s = 0.85 + nextRand() * 0.44;
        dummy.position.set(lx, -0.34 + 0.62 * s, lz);
        dummy.rotation.set(0, nextRand() * Math.PI, 0);
        dummy.scale.set(s, s, s);
        dummy.updateMatrix();
        riceInstA.setMatrixAt(rIdx, dummy.matrix);
        riceInstB.setMatrixAt(rIdx, dummy.matrix);
        rIdx++;
      }

      const skipRight =
        (z > 5 && z < 23) || // Opening Café yard
        (z < -559 && z > -578) || // Neighbor #2
        (z < f1Z + 10 && z > f1Z - 10) ||
        (z < f2Z + 10 && z > f2Z - 10) ||
        (z < tZ + 10 && z > tZ - 12);
      if (!skipRight && rIdx < riceCount) {
        const rx = 3.05 + layer * 1.9 + nextRand() * 1.1;
        const rz = z + (nextRand() - 0.5) * 1.0;
        const s = 0.85 + nextRand() * 0.44;
        dummy.position.set(rx, -0.34 + 0.62 * s, rz);
        dummy.rotation.set(0, nextRand() * Math.PI, 0);
        dummy.scale.set(s, s, s);
        dummy.updateMatrix();
        riceInstA.setMatrixAt(rIdx, dummy.matrix);
        riceInstB.setMatrixAt(rIdx, dummy.matrix);
        rIdx++;
      }
    }
  }
  riceInstA.count = rIdx;
  riceInstB.count = rIdx;
  root.add(riceInstA, riceInstB);

  // === 4. CHẶNG 2: SCULPTED 12-FROND 3D COCONUT PALMS (ONLY 3 INSTANCED DRAW CALLS FOR ALL 46 PALMS!) ===
  const palmGeos = buildSculptedCoconutPalmGeometries();
  const palmPlacements: Array<{ x: number; z: number; scaleY: number; scaleXZ: number; yaw: number }> = [];

  const queuePalm = (cx: number, cz: number, height: number, leanDir: -1 | 1): void => {
    // leanDir = +1 leans toward +X (right); leanDir = -1 flips yaw by PI to lean toward -X (left)!
    const baseYaw = leanDir > 0 ? 0 : Math.PI;
    palmPlacements.push({
      x: cx,
      z: cz,
      scaleY: height / 9.4,
      scaleXZ: 0.92 + nextRand() * 0.22,
      yaw: baseYaw + (nextRand() - 0.5) * 0.55,
    });
  };

  // Scattered palms outside the grove (Café backdrop, paddies, hamlet — all clear of roofs!)
  const scatteredPalms: Array<[number, number, number, -1 | 1]> = [
    [-6.0, 9.5, 9.6, 1],
    [11.0, 21, 10.2, -1],
    [-5.2, -22, 9.4, 1],
    [5.8, -44, 10.4, -1],
    [-6.4, -84, 9.6, 1],
    [6.2, -258, 9.8, -1],
    [-6.5, -356, 10.2, 1],
    [6.4, -482, 9.8, -1],
    [-6.0, -536, 10.2, 1],
    [-6.2, -598, 9.6, 1],
    [11.6, -658, 10.4, -1],
    [-5.8, -682, 9.8, 1],
  ];
  for (const [cx, cz, h, lean] of scatteredPalms) {
    queuePalm(cx, cz, h, lean);
  }

  // DENSE COCONUT GROVE BIOME (z = -118 .. -208, mixing tall palms 8.2-9.6m & shorter dừa xiêm lùn 5.4-6.6m so lush 12-frond crowns & coconut clusters frame the flashlight!)
  let groveIdx = 0;
  for (let gz = -118; gz >= -208; gz -= 6.6) {
    const lx = -3.4 - nextRand() * 1.3;
    const rx = 3.4 + nextRand() * 1.3;
    const hLeft = groveIdx % 2 === 0 ? 5.6 + nextRand() * 1.1 : 8.2 + nextRand() * 1.4;
    const hRight = groveIdx % 2 === 1 ? 5.5 + nextRand() * 1.1 : 8.4 + nextRand() * 1.4;
    queuePalm(lx, gz + (nextRand() - 0.5) * 2.2, hLeft, 1);
    queuePalm(rx, gz - 2.6 + (nextRand() - 0.5) * 2.2, hRight, -1);
    if (Math.abs(gz) % 13 < 7) {
      queuePalm(-8.0 - nextRand() * 2.4, gz - 1.5, 8.8 + nextRand() * 1.2, 1);
      queuePalm(8.0 + nextRand() * 2.4, gz - 4.0, 8.6 + nextRand() * 1.2, -1);
    }
    groveIdx++;
  }

  const palmTrunkInst = new THREE.InstancedMesh(palmGeos.trunkGeo, palmBarkMat, palmPlacements.length);
  const palmNutsInst = new THREE.InstancedMesh(palmGeos.nutsGeo, coconutMat, palmPlacements.length);
  const palmCrownInst = new THREE.InstancedMesh(palmGeos.crownGeo, frondMat, palmPlacements.length);

  palmPlacements.forEach((p, idx) => {
    dummy.position.set(p.x, -0.32, p.z);
    dummy.rotation.set(0, p.yaw, 0);
    dummy.scale.set(p.scaleXZ, p.scaleY, p.scaleXZ);
    dummy.updateMatrix();
    palmTrunkInst.setMatrixAt(idx, dummy.matrix);
    palmNutsInst.setMatrixAt(idx, dummy.matrix);
    palmCrownInst.setMatrixAt(idx, dummy.matrix);
  });
  root.add(palmTrunkInst, palmNutsInst, palmCrownInst);

  // Sparse undergrowth ferns inside the coconut grove (keeps Coconut Grove < 45k tris!)
  const groveFernSpots: Array<[number, number]> = [
    [-3.4, -128],
    [3.5, -148],
    [-3.6, -168],
    [3.4, -188],
    [-3.5, -204],
  ];
  for (const [fx, fz] of groveFernSpots) {
    const fern = assets.cloneNormalized('fern_02', 0.95);
    if (fern) {
      fern.position.set(fx, -0.28, fz);
      fern.rotation.y = nextRand() * Math.PI * 2;
      root.add(fern);
    }
  }

  // 2 Physical Falling Coconut Reflex Traps in the Coconut Grove!
  const coconutGeo = new THREE.DodecahedronGeometry(0.18, 0);
  const fallingCoconuts: FallingCoconutActor[] = [
    { mesh: new THREE.Mesh(coconutGeo, coconutMat), triggerZ: -148, state: 'ready', velY: 0, rollTimer: 0, landX: 0.7, landZ: -146 },
    { mesh: new THREE.Mesh(coconutGeo, coconutMat), triggerZ: -186, state: 'ready', velY: 0, rollTimer: 0, landX: -0.7, landZ: -184 },
  ];
  for (const fc of fallingCoconuts) {
    fc.mesh.visible = false;
    root.add(fc.mesh);
  }

  // === 5. PROCEDURAL CLOUDY NIGHT SKY DOME (DRIFTING CLOUDS + MOON PARTING THROUGH CLOUDS!) ===
  const skyDome = createNightSkyDome();
  root.add(skyDome.mesh);

  // === 6. RURAL STREETLAMPS (STEADY WARM OASIS vs HAUNTED FLICKER/BLACKOUT!) ===
  const poleMat = createPS1Material({ color: 0x5c605c });
  const crossMat = createPS1Material({ color: 0x3b3834 });
  const insulMat = createPS1Material({ color: 0x868c8e });
  // 12 lamps spaced cleanly across the ~700m dark route (+3 safe oasis lamps at -62, -206, -536 to reward light conservation!)
  const polePositionsZ = [-18, -62, -102, -168, -206, -268, -334, -398, -486, -536, -586, -654];
  const hauntedPoleZs = new Set([-102, -168, -398, -586]);
  const poleIndexByZ = new Map<number, number>();

  polePositionsZ.forEach((pz, idx) => {
    poleIndexByZ.set(pz, idx);
    const px = -2.35;
    const poleGroup = new THREE.Group();
    poleGroup.position.set(px, 0, pz);

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.155, 6.2, 6), poleMat);
    pole.position.y = 3.0;
    const crossbar = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.08, 0.08), crossMat);
    crossbar.position.set(0, 5.7, 0);
    for (const ix of [-0.55, 0.55]) {
      const ins = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.16, 5), insulMat);
      ins.position.set(ix, 5.82, 0);
      poleGroup.add(ins);
    }
    const arm = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.06, 0.06), crossMat);
    arm.position.set(0.62, 5.12, 0);
    const shade = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.14, 7), crossMat);
    shade.position.set(1.2, 5.05, 0);
    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 6, 5),
      createPS1Material({ color: 0xffc159, unlit: true })
    );
    bulb.position.set(1.2, 4.94, 0);

    const halo = new THREE.Mesh(new THREE.PlaneGeometry(1.55, 1.55), haloMat.clone());
    halo.position.set(1.2, 4.94, 0);

    const moths = new THREE.Group();
    moths.position.set(1.2, 4.85, 0);
    const mothGeo = new THREE.PlaneGeometry(0.045, 0.045);
    for (let m = 0; m < 5; m++) {
      const moth = new THREE.Mesh(mothGeo, mothMat);
      moth.position.set(Math.cos(m * 1.3) * 0.35, (m - 2) * 0.06, Math.sin(m * 1.3) * 0.35);
      moths.add(moth);
    }

    poleGroup.add(pole, crossbar, arm, shade, bulb, halo, moths);
    root.add(poleGroup);

    const lightPos = new THREE.Vector3(px + 1.2, 4.78, pz);
    const vLight = addVirtualLight({
      id: `pole_${pz}`,
      pos: lightPos,
      color: 0xffa63e,
      baseIntensity: 50,
      distance: 22,
      decay: 1.44,
      flickerPhase: idx * 1.9,
      flickerMode: 'steady',
      active: true,
    });
    addBlobShadow(px, pz, 0.45, 0.45, -0.05);

    // Pre-build dedicated ghost under the 4 haunted poles (-102, -168, -398, -586) by exact Z coordinate!
    let ghostUnderPole: EntityRig | null = null;
    const ghostBaseX = -1.25;
    if (hauntedPoleZs.has(pz)) {
      const isBananaPole = pz === -398;
      ghostUnderPole = createApparitionRig(assets, textures, isBananaPole ? 'banana' : 'tall_shadow', {
        height: isBananaPole ? 1.72 : 2.02,
      });
      ghostUnderPole.group.position.set(ghostBaseX, 0, pz - 0.55);
      ghostUnderPole.group.visible = false;
      root.add(ghostUnderPole.group);
    }

    streetlamps.push({
      index: idx,
      z: pz,
      pos: lightPos,
      state: 'steady',
      vLight,
      bulb,
      halo,
      moths,
      ghostUnderPole,
      ghostBaseX,
      ghostFlashEnabled: false,
      hauntTimer: 0,
    });
  });

  // Dual straight sagging power lines along left side
  const wireMat = new THREE.LineBasicMaterial({ color: 0x1a1e24 });
  for (const offsetX of [-0.55, 0.55]) {
    const pts: THREE.Vector3[] = [];
    const wireZ = [24, ...polePositionsZ, -692];
    for (let i = 0; i < wireZ.length - 1; i++) {
      const z0 = wireZ[i];
      const z1 = wireZ[i + 1];
      for (let s = 0; s <= 4; s++) {
        const t = s / 4;
        const sag = Math.sin(t * Math.PI) * 0.6;
        pts.push(new THREE.Vector3(-2.35 + offsetX, 5.82 - sag, THREE.MathUtils.lerp(z0, z1, t)));
      }
    }
    root.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), wireMat));
  }

  // Entry sign (`z = -12`) marking departure from Café into the dark road!
  const entrySignTex = createSignTexture(['ẤP 3 — XÃ TÂN PHÚ', 'XÓM TRONG 650M →'], {
    bg: '#c7c1aa',
    fg: '#17294a',
    border: '#17294a',
  });
  const sPost = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 2.0, 6), poleMat);
  sPost.position.set(-2.05, 0.95, -12);
  const sBoard = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.65, 0.06), createPS1Material({ map: entrySignTex }));
  sBoard.position.set(-1.68, 1.78, -12);
  sBoard.rotation.y = 0.25;
  root.add(sPost, sBoard);

  // === 7. CHẶNG 1: MÂM CÚNG, CHÒI CANH LÚA & CHÌA KHÓA BẪY ===
  const mamCungPos = new THREE.Vector3(0.65, 0, -54);
  const mamGroup = new THREE.Group();
  mamGroup.position.copy(mamCungPos);

  const tray = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.58, 0.04, 10), woodMat);
  tray.position.y = 0.03;
  mamGroup.add(tray);

  const realBowl = assets.cloneNormalized('wooden_bowl_01', 0.16);
  if (realBowl) {
    realBowl.position.set(-0.2, 0.05, 0.06);
    mamGroup.add(realBowl);
  }
  const realPot = assets.cloneNormalized('pot_enamel_01', 0.22);
  if (realPot) {
    realPot.position.set(0.22, 0.05, -0.06);
    mamGroup.add(realPot);
  }

  const stickMat = createPS1Material({ color: 0x5c2418 });
  const emberMat = createPS1Material({ color: 0xff3b18, unlit: true });
  for (let i = -1; i <= 1; i++) {
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.36, 4), stickMat);
    stick.position.set(i * 0.05, 0.22, -0.2);
    stick.rotation.z = i * 0.14;
    const ember = new THREE.Mesh(new THREE.SphereGeometry(0.022, 4, 4), emberMat);
    ember.position.set(i * 0.075, 0.4, -0.2);
    mamGroup.add(stick, ember);
  }
  const moneyMat = createPS1Material({ map: textures.spiritMoney, side: THREE.DoubleSide });
  for (let i = 0; i < 7; i++) {
    const bill = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.12), moneyMat);
    const a = (i / 7) * Math.PI * 2;
    bill.rotation.set(-Math.PI / 2, 0, i * 0.8);
    bill.position.set(Math.cos(a) * 0.72, 0.022, Math.sin(a) * 0.72);
    mamGroup.add(bill);
  }
  root.add(mamGroup);
  addBlobShadow(mamCungPos.x, mamCungPos.z, 0.68);
  addVirtualLight({
    id: 'mam_cung_incense',
    pos: new THREE.Vector3(mamCungPos.x, 0.48, mamCungPos.z - 0.2),
    color: 0xff4218,
    baseIntensity: 5.5,
    distance: 7.5,
    decay: 1.35,
    flickerPhase: 1.3,
    flickerMode: 'soft_flame',
    active: true,
  });

  // Dropped glowing bait keys at z = -84 (Blender 3D fanned keychain ONLY — no spirit money underneath!)
  const baitItemMesh = new THREE.Group();
  baitItemMesh.position.set(-0.9, 0.02, -84);
  const realKeys = assets.cloneNormalized('custom_bait_keys', 0.025);
  if (realKeys) {
    realKeys.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        const mesh = o as THREE.Mesh;
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        const boosted = mats.map((m) => {
          const c = m.clone() as THREE.MeshLambertMaterial;
          c.emissive = new THREE.Color(0x463612);
          return c;
        });
        mesh.material = Array.isArray(mesh.material) ? boosted : boosted[0];
      }
    });
    realKeys.position.set(0, 0.004, 0);
    realKeys.rotation.y = 0.65;
    baitItemMesh.add(realKeys);
  } else {
    const keyRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.068, 0.017, 5, 8),
      createPS1Material({ color: 0xe6c858, emissive: 0x6b5314 })
    );
    keyRing.rotation.x = Math.PI / 2;
    baitItemMesh.add(keyRing);
  }
  root.add(baitItemMesh);

  interactables.push({
    id: 'bait_key',
    position: new THREE.Vector3(-0.9, 0.2, -84),
    radius: 2.2,
    label: '[E] Lượm chùm chìa khóa',
    isBait: true,
    mesh: baitItemMesh,
  });

  // Grounded Rice-Field Watch Hut (`x = 8.4, z = -72`)
  const hutGroup = new THREE.Group();
  hutGroup.position.set(8.4, 0, -72);
  const hutPostGeo = new THREE.CylinderGeometry(0.075, 0.09, 3.1, 5);
  [[-1.15, -1.15], [1.15, -1.15], [-1.15, 1.15], [1.15, 1.15]].forEach(([px, pz]) => {
    const p = new THREE.Mesh(hutPostGeo, woodMat);
    p.position.set(px, 1.1, pz);
    hutGroup.add(p);
  });
  const hutDeck = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.12, 2.5), woodMat);
  hutDeck.position.y = 0.85;
  const hutBackWall = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.4, 2.4), woodMat);
  hutBackWall.position.set(1.18, 1.6, 0);
  const hutRail = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.55, 0.08), woodMat);
  hutRail.position.set(0, 1.2, 1.18);
  const hutRoof = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.12, 3.1), tinMat);
  hutRoof.rotation.z = 0.16;
  hutRoof.position.set(0, 2.72, 0);
  const ladder = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.45, 0.08), woodMat);
  ladder.position.set(-1.35, 0.2, 0);
  ladder.rotation.z = -0.3;
  hutGroup.add(hutDeck, hutBackWall, hutRail, hutRoof, ladder);
  root.add(hutGroup);

  // === 8. CHẶNG 3: MURKY DARK HORROR CANAL (z = -212..-252) + 36m MA DA BRIDGE ===
  const canalFogColor = (scene.fog as THREE.FogExp2)?.color ?? new THREE.Color(0x050911);
  const { material: canalWaterMat, uniforms: waterUniforms } = createCanalWaterMaterial(canalFogColor, 0.056);

  const canalWater = new THREE.Mesh(new THREE.PlaneGeometry(80, 42, 34, 18), canalWaterMat);
  canalWater.rotation.x = -Math.PI / 2;
  canalWater.position.set(0, -0.56, -232);
  root.add(canalWater);

  // Dark murky drifting 3D water hyacinth rosettes (Blender water_hyacinth.glb in 1 InstancedMesh = 1 draw call!)
  const hyacinthCount = 20;
  const hyCustom = assets.extractFirstMeshData('custom_water_hyacinth');
  let hyacinthMat: THREE.Material;
  if (hyCustom) {
    const c = hyCustom.material.clone() as THREE.MeshLambertMaterial;
    if (c.color) c.color.multiplyScalar(0.52);
    hyacinthMat = c;
  } else {
    hyacinthMat = createPS1Material({ color: 0x111c10 });
  }
  const hyacinthGeo = hyCustom ? hyCustom.geometry : new THREE.CylinderGeometry(0.45, 0.52, 0.09, 6);
  const hyacinthY = hyCustom ? -0.57 : -0.52;
  const hyacinthInst = new THREE.InstancedMesh(hyacinthGeo, hyacinthMat, hyacinthCount);
  const hyacinthData: Array<{ x: number; z: number; scale: number; speed: number }> = [];
  for (let i = 0; i < hyacinthCount; i++) {
    const hx = (nextRand() - 0.5) * 34;
    const hz = -214 - nextRand() * 36;
    const sc = hyCustom ? 0.85 + nextRand() * 0.65 : 0.75 + nextRand() * 0.9;
    hyacinthData.push({ x: hx, z: hz, scale: sc, speed: 0.18 + nextRand() * 0.15 });
    dummy.position.set(hx, hyacinthY, hz);
    dummy.rotation.set(0, nextRand() * Math.PI, 0);
    dummy.scale.set(sc, hyCustom ? sc * 0.9 : 1, sc);
    dummy.updateMatrix();
    hyacinthInst.setMatrixAt(i, dummy.matrix);
  }
  root.add(hyacinthInst);

  // Individual slightly uneven rustic wooden bridge planks (InstancedMesh = 1 draw call!) leaving 2 clean separated cracked holes!
  // Separated Z layout (ZERO overlap with broken railings!):
  //   - Crack #1 (right hole) : -219.5 .. -221.7
  //   - Broken Rail #1 (left) : -226.5 .. -231.5
  //   - Crack #2 (left hole)  : -235.0 .. -237.2
  //   - Broken Rail #2 (right): -242.0 .. -247.0
  const bridgeGroup = new THREE.Group();
  const plankGeo = new THREE.BoxGeometry(2.38, 0.11, 0.56);
  const plankList: Array<{ x: number; y: number; z: number; sx: number; rotX: number; rotZ: number }> = [];
  for (let pz = -212.3; pz >= -251.7; pz -= 0.62) {
    const inCrack1 = pz <= -219.5 && pz >= -221.7;
    const inCrack2 = pz <= -235.0 && pz >= -237.2;
    if (inCrack1) {
      // Only LEFT half intact; right half snapped open into black canal!
      plankList.push({ x: -0.62, y: -0.02, z: pz, sx: 0.48, rotX: (nextRand() - 0.5) * 0.03, rotZ: -0.02 });
    } else if (inCrack2) {
      // Only RIGHT half intact; left half snapped open into black canal!
      plankList.push({ x: 0.62, y: -0.02, z: pz, sx: 0.48, rotX: (nextRand() - 0.5) * 0.03, rotZ: 0.02 });
    } else {
      plankList.push({
        x: (nextRand() - 0.5) * 0.04,
        y: -0.03 + (nextRand() - 0.5) * 0.022,
        z: pz,
        sx: 1.0,
        rotX: (nextRand() - 0.5) * 0.025,
        rotZ: (nextRand() - 0.5) * 0.022,
      });
    }
  }
  const plankInst = new THREE.InstancedMesh(plankGeo, woodMat, plankList.length);
  plankList.forEach((pl, i) => {
    dummy.position.set(pl.x, pl.y, pl.z);
    dummy.rotation.set(pl.rotX, 0, pl.rotZ);
    dummy.scale.set(pl.sx, 1, 1);
    dummy.updateMatrix();
    plankInst.setMatrixAt(i, dummy.matrix);
  });
  bridgeGroup.add(plankInst);

  // Two longitudinal wooden stringer beams running beneath the planks
  for (const sx of [-0.72, 0.72]) {
    const stringer = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 40.0), doorWoodMat);
    stringer.position.set(sx, -0.14, -232);
    bridgeGroup.add(stringer);
  }

  // Jagged snapped boards hanging down into the black canal at Crack #1 (-219.5..-221.7) and Crack #2 (-235.0..-237.2)!
  const snappedPlank1 = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.09, 0.56), woodMat);
  snappedPlank1.position.set(0.58, -0.26, -220.1);
  snappedPlank1.rotation.set(0.52, 0.14, -0.34);
  const snappedPlank1b = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.09, 0.52), woodMat);
  snappedPlank1b.position.set(0.66, -0.32, -221.2);
  snappedPlank1b.rotation.set(-0.46, -0.1, -0.4);
  const snappedPlank2 = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.09, 0.56), woodMat);
  snappedPlank2.position.set(-0.58, -0.26, -235.6);
  snappedPlank2.rotation.set(-0.5, -0.16, 0.34);
  const snappedPlank2b = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.09, 0.52), woodMat);
  snappedPlank2b.position.set(-0.66, -0.32, -236.7);
  snappedPlank2b.rotation.set(0.42, 0.12, 0.38);
  bridgeGroup.add(snappedPlank1, snappedPlank1b, snappedPlank2, snappedPlank2b);

  // Pilings & crossbeams along the 40m span
  for (let bz = -212; bz >= -252; bz -= 4.0) {
    for (const side of [-1.08, 1.08]) {
      // Shorten pilings to broken jagged stumps inside the 2 missing railing gaps!
      const isLeftGap = side < 0 && bz <= -226.5 && bz >= -231.5;
      const isRightGap = side > 0 && bz <= -242.0 && bz >= -247.0;
      const pHeight = isLeftGap || isRightGap ? 1.15 : 2.15;
      const piling = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.095, pHeight, 6), woodMat);
      piling.position.set(side, isLeftGap || isRightGap ? -0.52 : -0.18, bz);
      if (isLeftGap || isRightGap) piling.rotation.z = side * 0.22;
      bridgeGroup.add(piling);
    }
    const crossBeam = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.14, 0.16), woodMat);
    crossBeam.position.set(0, -0.18, bz);
    bridgeGroup.add(crossBeam);
  }

  // Segmented wooden railings WITH 2 VISIBLE BROKEN GAPS (Left: -226.5..-231.5, Right: -242.0..-247.0)!
  const addRailSegment = (side: -1 | 1, zStart: number, zEnd: number): void => {
    const len = Math.abs(zEnd - zStart);
    const zMid = (zStart + zEnd) / 2;
    const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, len), woodMat);
    topRail.position.set(side * 1.08, 0.85, zMid);
    const midRail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, len), woodMat);
    midRail.position.set(side * 1.08, 0.45, zMid);
    bridgeGroup.add(topRail, midRail);
  };
  // Left side railings: -212..-226.5 [BROKEN GAP -226.5..-231.5] -231.5..-252
  addRailSegment(-1, -212, -226.5);
  addRailSegment(-1, -231.5, -252);
  const brokenRailL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 1.4), woodMat);
  brokenRailL.position.set(-1.12, 0.56, -226.8);
  brokenRailL.rotation.set(0.42, 0, 0.18);
  bridgeGroup.add(brokenRailL);

  // Right side railings: -212..-242.0 [BROKEN GAP -242.0..-247.0] -247.0..-252
  addRailSegment(1, -212, -242.0);
  addRailSegment(1, -247.0, -252);
  const brokenRailR = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 1.4), woodMat);
  brokenRailR.position.set(1.12, 0.54, -242.4);
  brokenRailR.rotation.set(0.38, 0, -0.2);
  bridgeGroup.add(brokenRailR);

  // Dynamic snapping railing assembly for Ma Da intact-rail collapse POV (Yang Flame = 1!)
  const breakingRailGroup = new THREE.Group();
  const snapBarTop = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.1, 2.2), woodMat);
  snapBarTop.position.set(0, 0.85, 0);
  const snapBarMid = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.08, 2.1), woodMat);
  snapBarMid.position.set(0, 0.45, 0);
  const snapPost = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.095, 1.1, 6), woodMat);
  snapPost.position.set(0, 0.42, 0.55);
  breakingRailGroup.add(snapBarTop, snapBarMid, snapPost);
  breakingRailGroup.visible = false;
  bridgeGroup.add(breakingRailGroup);

  root.add(bridgeGroup);

  // Bridge side safety colliders (player can walk right up to |x| = 0.76 beside broken railings to peer down!)
  colliders.push({ id: 'bridge_rail_l', minX: -3.5, maxX: -1.12, minZ: -252.4, maxZ: -211.6, solid: true });
  colliders.push({ id: 'bridge_rail_r', minX: 1.12, maxX: 3.5, minZ: -252.4, maxZ: -211.6, solid: true });

  const bridgeZone = { minX: -1.4, maxX: 1.4, minZ: -251.5, maxZ: -212.5 };
  const bridgeCrackZones: BridgeHazardZone[] = [
    { id: 'crack_1_right', minX: 0.08, maxX: 1.15, minZ: -221.7, maxZ: -219.5, side: 1 },
    { id: 'crack_2_left', minX: -1.15, maxX: -0.08, minZ: -237.2, maxZ: -235.0, side: -1 },
  ];
  const brokenRailZones: BridgeHazardZone[] = [
    { id: 'broken_rail_left', minX: -1.15, maxX: -0.35, minZ: -231.5, maxZ: -226.5, side: -1 },
    { id: 'broken_rail_right', minX: 0.35, maxX: 1.15, minZ: -247.0, maxZ: -242.0, side: 1 },
  ];

  // Submerged drowned face (Stage 1 eerie reflection before Ma Da surges up!)
  const canalFaceMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1.45, 1.45),
    createPS1Material({
      map: textures.canalDrownedFace,
      transparent: true,
      opacity: 0.0,
      unlit: true,
      depthWrite: false,
    })
  );
  canalFaceMesh.rotation.x = -Math.PI / 2;
  canalFaceMesh.position.set(-1.9, -0.5, -228.5);
  root.add(canalFaceMesh);

  // MA DA SURGING RIG: Dedicated photorealistic waist-up mud-slick Ma Da rising with BOTH clawed arms raised!
  const maDaGroup = new THREE.Group();
  const maDaSpriteMat = createPS1Material({
    map: textures.apparitionMaDaWater,
    transparent: true,
    alphaTest: 0.28,
    side: THREE.DoubleSide,
    color: 0xc2d4cc,
    emissive: 0x091311,
  });
  const maDaBody = new THREE.Mesh(new THREE.PlaneGeometry(1.58, 1.58), maDaSpriteMat);
  maDaBody.position.set(0, 0.72, 0);
  maDaGroup.add(maDaBody);
  maDaGroup.visible = false;
  root.add(maDaGroup);

  // Nipa palms + ferns lining both canal banks (-211.5 and -252.5)
  const nipaMat = createPS1Material({
    map: textures.nipaPalm,
    alphaTest: 0.28,
    side: THREE.DoubleSide,
    color: 0x627452,
  });
  for (const bankZ of [-211.2, -252.8]) {
    for (let nx = -14; nx <= 14; nx += 2.8) {
      if (Math.abs(nx) < 2.2) continue;
      const frondA = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.4), nipaMat);
      frondA.position.set(nx, 0.62, bankZ + (nextRand() - 0.5) * 1.2);
      frondA.rotation.y = nextRand() * Math.PI;
      const frondB = frondA.clone();
      frondB.rotation.y += Math.PI / 2;
      root.add(frondA, frondB);
    }
  }

  const roadGhostRig = createApparitionRig(assets, textures, 'nonla', {
    height: 1.84,
    hoverHeight: 0.04,
    defaultClip: 'BowIdle',
  });
  roadGhostRig.group.position.set(1.55, 0, -257);
  root.add(roadGhostRig.group);

  // === 9. CHẶNG 4: BÃI MỘ MIỀN TÂY (16 WHITEWASHED MỘ VÔI + MA TRƠI + LỐI TẮT GIẢ + MIỄU ÔNG TÀ) ===
  const normalMilestoneTex = createSignTexture(['CẦU KÊNH 4 — ẤP 3', 'XÓM TRONG 420M'], {
    bg: '#c7c1aa',
    fg: '#17294a',
    border: '#17294a',
  });
  const cursedMilestoneTex = createSignTexture(['CẦU KÊNH 4 — ẤP 3', 'ĐỪNG ĐI NỮA'], {
    bg: '#b5aa98',
    fg: '#540c0c',
    border: '#540c0c',
    smeared: true,
  });
  const mPost = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 2.0, 6), poleMat);
  mPost.position.set(-2.05, 0.95, -262);
  const milestoneSignMesh = new THREE.Mesh(
    new THREE.BoxGeometry(1.3, 0.65, 0.06),
    createPS1Material({ map: normalMilestoneTex })
  );
  milestoneSignMesh.position.set(-1.68, 1.78, -262);
  milestoneSignMesh.rotation.y = 0.25;
  root.add(mPost, milestoneSignMesh);

  // 16 Authentic Vaulted Southern Mekong Tombs (Mộ Vôi Mái Vòm + Bia Khắc Chữ + Bát Nhang — 4 InstancedMeshes!)
  const tombPositions: Array<[number, number, number]> = [
    [-6.2, -269, 0.1],
    [6.6, -273, -0.15],
    [-10.8, -278, 0.2],
    [11.2, -281, -0.1],
    [-6.8, -284, 0.05],
    [6.0, -291, -0.2],
    [10.5, -298, 0.12],
    [-7.4, -305, -0.12],
    [-12.0, -310, 0.08],
    [6.4, -313, 0.15],
    [-6.0, -319, -0.08],
    [11.0, -324, -0.18],
    [-10.2, -328, 0.22],
    [6.8, -332, 0.05],
    [-6.5, -342, -0.1],
    [-11.4, -350, 0.14],
  ];
  const tombPlinthGeo = new THREE.BoxGeometry(1.55, 0.24, 2.45);
  const tombVaultGeo = new THREE.CylinderGeometry(0.56, 0.64, 2.02, 6, 1, false, 0, Math.PI);
  tombVaultGeo.rotateZ(Math.PI / 2);
  tombVaultGeo.rotateY(Math.PI / 2);
  const tombSteleGeo = new THREE.BoxGeometry(0.76, 1.02, 0.16);
  const tombUrnGeo = new THREE.CylinderGeometry(0.14, 0.11, 0.18, 7);

  const tombPlinthInst = new THREE.InstancedMesh(tombPlinthGeo, mudFlatMat, tombPositions.length);
  const tombVaultInst = new THREE.InstancedMesh(tombVaultGeo, graveWhiteMat, tombPositions.length);
  const tombSteleInst = new THREE.InstancedMesh(tombSteleGeo, graveSteleMat, tombPositions.length);
  const tombUrnInst = new THREE.InstancedMesh(tombUrnGeo, plasterDarkMat, tombPositions.length);

  tombPositions.forEach(([gx, gz, ry], i) => {
    const sinR = Math.sin(ry);
    const cosR = Math.cos(ry);
    dummy.position.set(gx, -0.18, gz);
    dummy.rotation.set(0, ry, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    tombPlinthInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(gx, -0.06, gz);
    dummy.updateMatrix();
    tombVaultInst.setMatrixAt(i, dummy.matrix);

    // Traditional gravestone stele standing at head of vaulted tomb
    dummy.position.set(gx - sinR * 0.96, 0.44, gz - cosR * 0.96);
    dummy.updateMatrix();
    tombSteleInst.setMatrixAt(i, dummy.matrix);

    // Small weathered stone incense bowl (bát nhang) in front of the stele
    dummy.position.set(gx + sinR * 0.92, 0.04, gz + cosR * 0.92);
    dummy.updateMatrix();
    tombUrnInst.setMatrixAt(i, dummy.matrix);
  });
  root.add(tombPlinthInst, tombVaultInst, tombSteleInst, tombUrnInst);

  // Drifting Ma Trơi cyan phosphor wisps across the cemetery!
  const maTroiWisps: Array<{ mesh: THREE.Mesh; vLight: VirtualLight; base: THREE.Vector3; phase: number }> = [];
  const wispGeo = new THREE.SphereGeometry(0.085, 6, 5);
  const wispMat = createPS1Material({ color: 0x5ae8c0, transparent: true, opacity: 0.76, unlit: true });
  const wispSpots: Array<[number, number, number]> = [
    [-6.4, -271, 0.0],
    [6.6, -291, 1.4],
    [-8.2, -310, 2.8],
    [7.0, -330, 4.1],
  ];
  for (const [wx, wz, phase] of wispSpots) {
    const orb = new THREE.Mesh(wispGeo, wispMat);
    const base = new THREE.Vector3(wx, 1.12, wz);
    orb.position.copy(base);
    root.add(orb);
    const vLight = addVirtualLight({
      id: `matroi_${wz}`,
      pos: base.clone(),
      color: 0x42e0b4,
      baseIntensity: 5.2,
      distance: 10,
      decay: 1.4,
      flickerPhase: phase,
      flickerMode: 'soft_flame',
      active: true,
    });
    maTroiWisps.push({ mesh: orb, vLight, base, phase });
  }

  // DECEPTIVE CEMETERY SHORTCUT TRAP (Left fork z = -290..-300 with glowing warm bait lantern + sign!)
  const branchMud = new THREE.Mesh(new THREE.PlaneGeometry(12, 2.6), mudFlatMat);
  branchMud.rotation.x = -Math.PI / 2;
  branchMud.position.set(-7.6, -0.06, -295);
  root.add(branchMud);

  const shortcutSignTex = createSignTexture(['← LỐI TẮT', 'XÓM TRONG 150M'], {
    bg: '#b9b09a',
    fg: '#1a2d4a',
    border: '#1a2d4a',
  });
  const scPost = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.9, 5), woodMat);
  scPost.position.set(-3.1, 0.9, -292.2);
  const scBoard = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.56, 0.06), createPS1Material({ map: shortcutSignTex }));
  scBoard.position.set(-3.1, 1.68, -292.2);
  scBoard.rotation.y = 0.55;
  // Tempting warm lantern hanging down the forbidden fork to lure tired players into Ma Giấu!
  const trapLantern = new THREE.Mesh(
    new THREE.SphereGeometry(0.11, 6, 5),
    createPS1Material({ color: 0xffb347, unlit: true })
  );
  trapLantern.position.set(-6.5, 1.45, -295);
  const trapPole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 1.8, 5), woodMat);
  trapPole.position.set(-6.5, 0.72, -295);
  root.add(scPost, scBoard, trapLantern, trapPole);
  addVirtualLight({
    id: 'cemetery_trap_lantern',
    pos: new THREE.Vector3(-6.5, 1.48, -295),
    color: 0xff9f38,
    baseIntensity: 18,
    distance: 13,
    decay: 1.4,
    flickerPhase: 2.2,
    flickerMode: 'soft_flame',
    active: true,
  });
  const forbiddenPathZone = { minX: -14, maxX: -3.2, minZ: -300, maxZ: -290 };

  // Miễu Ông Tà (`z = -342`)
  const mieuCenter = new THREE.Vector3(3.1, 0, -342);
  const mieuGroup = new THREE.Group();
  mieuGroup.position.copy(mieuCenter);

  const mieuPlinth = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.65, 1.6), plasterMat);
  mieuPlinth.position.set(-0.2, -0.08, 0);
  const mieuBase = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.15, 1.0), plasterMat);
  mieuBase.position.set(-0.2, 0.72, 0);
  const mieuRoof = new THREE.Mesh(new THREE.ConeGeometry(0.95, 0.48, 4), roofTileMat);
  mieuRoof.rotation.y = Math.PI / 4;
  mieuRoof.position.set(-0.2, 1.54, 0);
  mieuGroup.add(mieuPlinth, mieuBase, mieuRoof);

  const mieuLampModel = assets.cloneNormalized('vintage_oil_lamp', 0.34);
  if (mieuLampModel) {
    mieuLampModel.position.set(-0.55, 0.85, 0);
    mieuGroup.add(mieuLampModel);
  }
  root.add(mieuGroup);

  addVirtualLight({
    id: 'mieu_oil_lamp',
    pos: new THREE.Vector3(mieuCenter.x - 0.65, 1.08, mieuCenter.z),
    color: 0xff3d14,
    baseIntensity: 13.0,
    distance: 12,
    decay: 1.35,
    flickerPhase: 4.1,
    flickerMode: 'soft_flame',
    active: true,
  });

  // === 10. CHẶNG 5: ĐOẠN BỤI CHUỐI HỘT ÂM U (z = -360..-474) + MA BỤI CHUỐI + CHÓ TRU ===
  const bananaRustlePos = new THREE.Vector3(999, 0, 999);
  const bananaMat = new THREE.MeshLambertMaterial({
    map: textures.bananaLeaf,
    color: 0x7b9464,
    emissive: 0x050b06,
    alphaTest: 0.25,
    side: THREE.DoubleSide,
    flatShading: true,
  });
  applyPS1VertexSnap(bananaMat);
  const prevBanCompile = bananaMat.onBeforeCompile;
  bananaMat.onBeforeCompile = (shader, renderer) => {
    if (prevBanCompile) prevBanCompile(shader, renderer);
    shader.uniforms.uWindTime = riceWindUniforms.uTime;
    shader.uniforms.uBanRustle = { value: bananaRustlePos };
    shader.vertexShader = shader.vertexShader.replace(
      '#include <common>',
      `#include <common>
uniform float uWindTime;
uniform vec3 uBanRustle;`
    );
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
vec4 bWorld = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
float topMask = clamp((transformed.y + 1.4) / 2.8, 0.0, 1.0);
float slowSway = sin(uWindTime * 1.2 + bWorld.z * 0.45) * 0.08;
float ghostDist = distance(bWorld.xz, uBanRustle.xz);
float ghostShake = smoothstep(3.8, 0.5, ghostDist) * 0.36 * sin(uWindTime * 19.0 + bWorld.x * 3.0);
transformed.x += (slowSway + ghostShake) * topMask;`
    );
  };
  bananaMat.customProgramCacheKey = () => 'ps1-banana-grove-v5';

  const bananaCount = 260;
  const banPlaneA = new THREE.PlaneGeometry(2.9, 3.3);
  const banPlaneB = new THREE.PlaneGeometry(2.9, 3.3);
  banPlaneB.rotateY(Math.PI / 2);
  const banInstA = new THREE.InstancedMesh(banPlaneA, bananaMat, bananaCount);
  const banInstB = new THREE.InstancedMesh(banPlaneB, bananaMat, bananaCount);

  let bIdx = 0;
  for (let bz = -362; bz >= -472 && bIdx < bananaCount; bz -= 2.4) {
    for (let layer = 0; layer < 3 && bIdx < bananaCount; layer++) {
      for (const side of [-1, 1]) {
        if (bIdx >= bananaCount) break;
        const bx = side * (2.85 + layer * 2.1 + nextRand() * 0.9);
        const s = 0.85 + nextRand() * 0.45;
        dummy.position.set(bx, -0.34 + 1.42 * s, bz + (nextRand() - 0.5) * 1.4);
        dummy.rotation.set(0, nextRand() * Math.PI, (nextRand() - 0.5) * 0.14);
        dummy.scale.set(s, s, s);
        dummy.updateMatrix();
        banInstA.setMatrixAt(bIdx, dummy.matrix);
        banInstB.setMatrixAt(bIdx, dummy.matrix);
        bIdx++;
      }
    }
  }
  banInstA.count = bIdx;
  banInstB.count = bIdx;
  root.add(banInstA, banInstB);

  // Dedicated Ma Bụi Chuối figures (mud-stained pale white áo bà ba + wet hair) lurking in banana leaves!
  const bananaGhosts: EntityRig[] = [];
  for (const [gx, gz] of [
    [-3.15, -386],
    [3.15, -414],
  ] as Array<[number, number]>) {
    const bg = createApparitionRig(assets, textures, 'banana', { height: 1.72, hoverHeight: 0.02 });
    bg.group.position.set(gx, -0.1, gz);
    bg.group.visible = false;
    root.add(bg.group);
    bananaGhosts.push(bg);
  }

  // Ghost Procession actors for Chó Tru crossing at z = -442 (3 distinct silhouettes!)
  const processionRigs: EntityRig[] = [];
  const procTypes: Array<'nonla' | 'banana' | 'tall_shadow'> = ['nonla', 'banana', 'tall_shadow'];
  for (let i = 0; i < 3; i++) {
    const rig = createApparitionRig(assets, textures, procTypes[i], {
      height: procTypes[i] === 'tall_shadow' ? 1.98 : 1.78,
      hoverHeight: procTypes[i] === 'nonla' ? 0.04 : 0.1,
      defaultClip: procTypes[i] === 'nonla' ? 'Walk' : 'Idle',
    });
    rig.group.position.set(8 + i * 2.0, 0, -442 - (i % 2) * 0.7);
    rig.group.visible = false;
    root.add(rig.group);
    processionRigs.push(rig);
  }

  // Rigged 3D Village Dogs (`stray_dog.glb` with Idle tail-wag & breathing animation!)
  const dogMixers: THREE.AnimationMixer[] = [];
  const spawnVillageDog = (x: number, y: number, z: number, rotY: number, darkCoat: boolean): void => {
    const dog = assets.cloneNormalized('custom_stray_dog', 0.72);
    if (!dog) return;
    if (darkCoat) {
      dog.traverse((o) => {
        const low = o.name.toLowerCase();
        if (low.includes('collar')) {
          o.visible = false;
          return;
        }
        if ((o as THREE.Mesh).isMesh) {
          const mesh = o as THREE.Mesh;
          if (low.includes('eye')) {
            // Eerie faint pale tapetum-lucidum eye glint in the dark banana grove!
            mesh.material = createPS1Material({ color: 0xcbe8dc, unlit: true });
            return;
          }
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          const tinted = mats.map((m) => {
            const c = m.clone() as THREE.MeshLambertMaterial;
            if (c.color) c.color.multiplyScalar(0.56);
            return c;
          });
          mesh.material = Array.isArray(mesh.material) ? tinted : tinted[0];
        }
      });
    }
    dog.position.set(x, y, z);
    dog.rotation.y = rotY;
    root.add(dog);
    addBlobShadow(x, z, 0.36, 0.42, y + 0.015);
    const clips = assets.getAnimations('custom_stray_dog');
    if (clips.length > 0) {
      const mixer = new THREE.AnimationMixer(dog);
      const idleClip = clips.find((c) => c.name.toLowerCase() === 'idle') ?? clips[0];
      mixer.clipAction(idleClip).play();
      dogMixers.push(mixer);
    }
  };
  // Eerie lone rural dog sitting beside the banana grove ahead of the Chó Tru procession (z = -434)
  spawnVillageDog(-2.35, -0.04, -434, Math.PI * 0.42, true);

  // === 11. CHẶNG 6: TIỆM TẠP HÓA CŨ CÔ BA (Left side, z = -510) ===
  const shopGroup = new THREE.Group();
  shopGroup.position.set(-6.4, 0, -510);
  const shopPad = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.4, 9.2), tileMat);
  shopPad.position.y = -0.18;
  const shopBody = new THREE.Mesh(new THREE.BoxGeometry(4.8, 3.55, 7.6), plasterDarkMat);
  shopBody.position.set(-0.8, 1.78, 0);
  const shopRoof = new THREE.Mesh(new THREE.BoxGeometry(7.0, 0.18, 8.6), tinMat);
  shopRoof.rotation.z = -0.08;
  shopRoof.position.set(-0.1, 3.74, 0);
  const shopShutter = new THREE.Mesh(
    new THREE.PlaneGeometry(4.4, 2.5),
    createPS1Material({ map: textures.shutterDoor })
  );
  shopShutter.rotation.y = Math.PI / 2;
  shopShutter.position.set(1.63, 1.28, 0);
  // Front awning support columns + fascia beam so roof doesn't float or intersect sign!
  for (const sz of [-3.5, 3.5]) {
    const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.08, 3.42, 6), woodMat);
    sp.position.set(2.85, 1.71, sz);
    shopGroup.add(sp);
  }
  const shopBeam = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 7.4), doorWoodMat);
  shopBeam.position.set(2.85, 3.38, 0);
  const shopSignTex = createSignTexture(['TẠP HÓA CÔ BA', 'NƯỚC ĐÁ · BÁNH KẸO'], {
    bg: '#1c3e5a',
    fg: '#efe19c',
    border: '#d6c474',
    width: 640,
    height: 160,
  });
  const shopSign = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.82, 4.2), createPS1Material({ map: shopSignTex }));
  shopSign.position.set(3.52, 3.44, 0);
  shopGroup.add(shopPad, shopBody, shopRoof, shopShutter, shopBeam, shopSign);
  root.add(shopGroup);

  // === 12. CHẶNG 7: CON XÓM 6 CĂN NHÀ MIỀN NAM (-565 .. -685) ===
  const addNeighborHouse = (
    side: -1 | 1,
    zCenter: number,
    options: { hasTvGlow?: boolean; dark?: boolean } = {}
  ): void => {
    const houseX = side * 9.8;
    const yardX = side * 6.8;
    const fenceX = side * 2.9;
    const bodyMat = options.dark ? plasterDarkMat : plasterMat;

    const yard = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.44, 13.0), tileMat);
    yard.position.set(yardX, -0.2, zCenter);
    const body = new THREE.Mesh(new THREE.BoxGeometry(5.2, 3.4, 9.2), bodyMat);
    body.position.set(houseX, 1.72, zCenter);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.22, 10.2), options.dark ? tinMat : roofTileMat);
    roof.rotation.z = side * 0.14;
    roof.position.set(houseX - side * 0.3, 3.68, zCenter);
    const closedDoor = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.1, 1.4), doorWoodMat);
    closedDoor.position.set(houseX - side * 2.6, 1.08, zCenter);
    root.add(yard, body, roof, closedDoor);

    if (options.hasTvGlow) {
      const tvWin = new THREE.Mesh(
        new THREE.PlaneGeometry(1.3, 1.15),
        createPS1Material({ map: textures.tvWindow, emissive: 0x26486e, emissiveIntensity: 0.95 })
      );
      tvWin.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
      tvWin.position.set(houseX - side * 2.63, 1.85, zCenter + 2.2);
      root.add(tvWin);
      addVirtualLight({
        id: `neighbor_tv_${zCenter}`,
        pos: new THREE.Vector3(houseX - side * 3.4, 1.9, zCenter + 2.2),
        color: 0x5c94d4,
        baseIntensity: 10.5,
        distance: 12,
        decay: 1.4,
        flickerPhase: 0.7,
        flickerMode: 'soft_flame',
        active: true,
      });
    }

    addSolidFencePanel(`nb_f1_${zCenter}`, fenceX, zCenter - 4.2, 4.2, bodyMat);
    addSolidFencePanel(`nb_f2_${zCenter}`, fenceX, zCenter + 4.2, 4.2, bodyMat);
    const lockedGate = new THREE.Mesh(new THREE.PlaneGeometry(4.0, 1.9), ironGateMat);
    lockedGate.rotation.y = Math.PI / 2;
    lockedGate.position.set(fenceX, 0.96, zCenter);
    root.add(lockedGate);
    colliders.push({
      id: `nb_gate_${zCenter}`,
      minX: fenceX - 0.25,
      maxX: fenceX + 0.25,
      minZ: zCenter - 2.2,
      maxZ: zCenter + 2.2,
      solid: true,
    });
  };

  addNeighborHouse(-1, -572, { dark: true });
  addNeighborHouse(1, -568, { hasTvGlow: true });
  addNeighborHouse(-1, -618, { dark: true });

  // --- HOUSE #4: FAKE HOUSE #1 (Right, z = -600) ---
  const fakeYard1 = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.44, 14.2), tileMat);
  fakeYard1.position.set(8.0, -0.2, f1Z);
  const fakeBody1 = new THREE.Mesh(new THREE.BoxGeometry(5.6, 3.6, 10.4), plasterFakeMat);
  fakeBody1.position.set(11.6, 1.82, f1Z);
  const fakeTinRoof1 = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.2, 11.4), tinMat);
  fakeTinRoof1.rotation.z = 0.14;
  fakeTinRoof1.position.set(11.2, 3.9, f1Z);
  const fakeDoor1 = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.25, 1.55), doorWoodMat);
  fakeDoor1.position.set(8.8, 1.15, f1Z);
  root.add(fakeYard1, fakeBody1, fakeTinRoof1, fakeDoor1);

  addSolidFencePanel('f1_fence_n', 2.9, f1Z - 4.7, 4.8, plasterFakeMat);
  addSolidFencePanel('f1_fence_s', 2.9, f1Z + 4.7, 4.8, plasterFakeMat);
  // Hinge Fake House #1 open gate leaf squarely onto the south fence pillar (2.9, f1Z + 2.25) swinging inward (+X)
  const fakeGate1Pivot = new THREE.Group();
  fakeGate1Pivot.position.set(2.9, 0.02, f1Z + 2.25);
  const fakeOpenLeaf1 = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 1.98), ironGateMat);
  fakeOpenLeaf1.rotation.y = Math.PI / 2;
  fakeOpenLeaf1.position.set(0, 1.0, -2.2);
  fakeGate1Pivot.add(fakeOpenLeaf1);
  fakeGate1Pivot.rotation.y = -Math.PI * 0.44;
  root.add(fakeGate1Pivot);

  const fakeHouse1Light = addVirtualLight({
    id: 'fake_house_1_porch',
    pos: new THREE.Vector3(7.5, 3.2, f1Z),
    color: 0xd2ecff,
    baseIntensity: 40,
    distance: 22,
    decay: 1.35,
    flickerPhase: 2.1,
    flickerMode: 'steady',
    active: true,
  });

  const fakeHouse1Grandma = createApparitionRig(assets, textures, 'baba', {
    height: 1.66,
    hoverHeight: 0.02,
    defaultClip: 'Wave',
  });
  fakeHouse1Grandma.group.position.set(6.2, 0.02, f1Z - 0.2);
  root.add(fakeHouse1Grandma.group);

  const fakeGate1Collider: BoxCollider = {
    id: 'fake_gate_1_barrier',
    minX: 2.6,
    maxX: 3.3,
    minZ: f1Z - 2.35,
    maxZ: f1Z + 2.35,
    solid: false,
  };
  colliders.push(fakeGate1Collider);
  colliders.push({ id: 'f1_back', minX: 8.6, maxX: 14, minZ: f1Z - 7.1, maxZ: f1Z + 7.1, solid: true });
  colliders.push({ id: 'f1_n', minX: 2.9, maxX: 12, minZ: f1Z - 7.4, maxZ: f1Z - 6.8, solid: true });
  colliders.push({ id: 'f1_s', minX: 2.9, maxX: 12, minZ: f1Z + 6.8, maxZ: f1Z + 7.4, solid: true });
  const fakeHouse1Zone = { minX: 3.95, maxX: 9.0, minZ: f1Z - 6.6, maxZ: f1Z + 6.6 };

  interactables.push({
    id: 'fake_house_1_enter',
    position: new THREE.Vector3(4.0, 1.2, f1Z),
    radius: 2.7,
    label: '[E] "Ngoại ơi, con về rồi"',
    isBait: true,
  });

  // --- HOUSE #5: FAKE HOUSE #2 (Right, z = -638) ---
  const fakeYard2 = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.44, 14.2), tileMat);
  fakeYard2.position.set(8.0, -0.2, f2Z);
  const fakeBody2 = new THREE.Mesh(new THREE.BoxGeometry(5.6, 3.6, 10.4), plasterMat);
  fakeBody2.position.set(11.6, 1.82, f2Z);
  const fakeRoof2 = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.24, 11.4), roofTileMat);
  fakeRoof2.rotation.z = 0.15;
  fakeRoof2.position.set(11.2, 3.9, f2Z);
  const fakeDoor2 = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.25, 1.55), doorWoodMat);
  fakeDoor2.position.set(8.8, 1.15, f2Z);
  root.add(fakeYard2, fakeBody2, fakeRoof2, fakeDoor2);

  addSolidFencePanel('f2_fence_n', 2.9, f2Z - 4.7, 4.8, plasterMat);
  addSolidFencePanel('f2_fence_s', 2.9, f2Z + 4.7, 4.8, plasterMat);
  // Hinge Fake House #2 cracked-ajar gate leaf firmly onto the south fence pillar (ZERO floating gap!)
  const fakeGate2Pivot = new THREE.Group();
  fakeGate2Pivot.position.set(2.9, 0.02, f2Z + 2.25);
  const fakeCrackedGate2 = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 1.98), ironGateMat);
  fakeCrackedGate2.rotation.y = Math.PI / 2;
  fakeCrackedGate2.position.set(0, 1.0, -2.2);
  fakeGate2Pivot.add(fakeCrackedGate2);
  fakeGate2Pivot.rotation.y = -0.4;
  root.add(fakeGate2Pivot);

  const fakeHouse2Light = addVirtualLight({
    id: 'fake_house_2_porch',
    pos: new THREE.Vector3(7.5, 3.2, f2Z),
    color: 0xffaa42,
    baseIntensity: 36,
    distance: 21,
    decay: 1.35,
    flickerPhase: 3.2,
    flickerMode: 'steady',
    active: true,
  });

  // Both Fake House #1 & #2 feature the impostor Grandma matching "Đi vào nhà thôi con..."
  const fakeHouse2Ghost = createApparitionRig(assets, textures, 'baba', {
    height: 1.66,
    hoverHeight: 0.02,
    defaultClip: 'Wave',
  });
  fakeHouse2Ghost.group.position.set(7.7, 0.02, f2Z + 0.9);
  root.add(fakeHouse2Ghost.group);

  const fakeGate2Collider: BoxCollider = {
    id: 'fake_gate_2_barrier',
    minX: 2.6,
    maxX: 3.3,
    minZ: f2Z - 2.35,
    maxZ: f2Z + 2.35,
    solid: false,
  };
  colliders.push(fakeGate2Collider);
  colliders.push({ id: 'f2_back', minX: 8.6, maxX: 14, minZ: f2Z - 7.1, maxZ: f2Z + 7.1, solid: true });
  colliders.push({ id: 'f2_n', minX: 2.9, maxX: 12, minZ: f2Z - 7.4, maxZ: f2Z - 6.8, solid: true });
  colliders.push({ id: 'f2_s', minX: 2.9, maxX: 12, minZ: f2Z + 6.8, maxZ: f2Z + 7.4, solid: true });
  const fakeHouse2Zone = { minX: 3.95, maxX: 9.0, minZ: f2Z - 6.6, maxZ: f2Z + 6.6 };

  // --- HOUSE #6: TRUE GRANDMA HOUSE (Right, z = -674): WALKABLE PORCH & WARM LIVING ROOM! ---
  const trueYard = new THREE.Mesh(new THREE.BoxGeometry(10.8, 0.44, 14.6), tileMat);
  trueYard.position.set(8.1, -0.2, tZ);
  root.add(trueYard);

  const step1 = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.14, 3.4), plasterWarmMat);
  step1.position.set(6.95, 0.07, tZ);
  const porchFloor = new THREE.Mesh(new THREE.BoxGeometry(6.0, 0.24, 10.6), tileMat);
  porchFloor.position.set(10.1, 0.12, tZ);
  root.add(step1, porchFloor);

  const trueRoof = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.24, 11.8), roofTileMat);
  trueRoof.rotation.z = 0.15;
  trueRoof.position.set(10.4, 4.05, tZ);
  for (const pz of [tZ - 4.4, tZ - 1.9, tZ + 1.9, tZ + 4.4]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.22, 3.4, 0.22), plasterWarmMat);
    pillar.position.set(7.35, 1.9, pz);
    root.add(pillar);
  }
  root.add(trueRoof);

  const frontWallN = new THREE.Mesh(new THREE.BoxGeometry(0.28, 3.5, 4.3), plasterWarmMat);
  frontWallN.position.set(8.8, 1.95, tZ - 3.1);
  const frontWallS = new THREE.Mesh(new THREE.BoxGeometry(0.28, 3.5, 4.3), plasterWarmMat);
  frontWallS.position.set(8.8, 1.95, tZ + 3.1);
  const frontHeader = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.15, 2.0), plasterWarmMat);
  frontHeader.position.set(8.8, 3.12, tZ);
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(0.28, 3.6, 10.6), plasterWarmMat);
  backWall.position.set(12.9, 2.0, tZ);
  const sideWallN = new THREE.Mesh(new THREE.BoxGeometry(4.3, 3.6, 0.28), plasterWarmMat);
  sideWallN.position.set(10.85, 2.0, tZ - 5.2);
  const sideWallS = new THREE.Mesh(new THREE.BoxGeometry(4.3, 3.6, 0.28), plasterWarmMat);
  sideWallS.position.set(10.85, 2.0, tZ + 5.2);
  const ceiling = new THREE.Mesh(new THREE.BoxGeometry(4.3, 0.16, 10.6), plasterWarmMat);
  ceiling.position.set(10.85, 3.7, tZ);
  root.add(frontWallN, frontWallS, frontHeader, backWall, sideWallN, sideWallS, ceiling);

  const altarWindowMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1.3, 1.2),
    createPS1Material({ map: textures.altarWindow, emissive: 0x6a1808, emissiveIntensity: 1.0 })
  );
  altarWindowMesh.rotation.y = -Math.PI / 2;
  altarWindowMesh.position.set(8.64, 2.05, tZ + 2.6);
  root.add(altarWindowMesh);

  // Real carved CC0 Poly Haven Ancestral Altar (`chinese_console_table`) + Brass Vase + Tea Table!
  // Grouped into `trueInteriorGroup` so 18.7k interior tris stay culled behind closed walls until approaching True House!
  const trueInteriorGroup = new THREE.Group();
  const realAltar = assets.cloneNormalized('chinese_console_table', 1.15);
  if (realAltar) {
    realAltar.position.set(12.25, 0.24, tZ);
    realAltar.rotation.y = -Math.PI / 2;
    trueInteriorGroup.add(realAltar);
  } else {
    const interiorAltarTable = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.35, 2.3), doorWoodMat);
    interiorAltarTable.position.set(12.3, 0.9, tZ);
    trueInteriorGroup.add(interiorAltarTable);
  }
  const altarBowl = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.11, 0.16, 8),
    createPS1Material({ color: 0x9b864a })
  );
  altarBowl.position.set(12.15, 1.48, tZ);
  const altarEmber = new THREE.Mesh(
    new THREE.SphereGeometry(0.055, 6, 5),
    createPS1Material({ color: 0xff451a, unlit: true })
  );
  altarEmber.position.set(12.15, 1.72, tZ);
  trueInteriorGroup.add(altarBowl, altarEmber);

  const altarVase = assets.cloneNormalized('brass_vase_03', 0.36);
  if (altarVase) {
    altarVase.position.set(12.15, 1.4, tZ - 0.52);
    trueInteriorGroup.add(altarVase);
  }

  const realTeaTable = assets.cloneNormalized('chinese_tea_table', 0.68);
  if (realTeaTable) {
    realTeaTable.position.set(10.8, 0.24, tZ - 2.2);
    trueInteriorGroup.add(realTeaTable);
  } else {
    const teaTable = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.72, 1.4), woodMat);
    teaTable.position.set(10.8, 0.6, tZ - 2.2);
    trueInteriorGroup.add(teaTable);
  }
  trueInteriorGroup.visible = false;
  root.add(trueInteriorGroup);

  addVirtualLight({
    id: 'true_house_interior_warm',
    pos: new THREE.Vector3(10.6, 2.75, tZ),
    color: 0xff9338,
    baseIntensity: 38,
    distance: 18,
    decay: 1.3,
    flickerPhase: 0,
    flickerMode: 'steady',
    active: true,
  });

  const trueDoorPivotN = new THREE.Group();
  trueDoorPivotN.position.set(8.75, 0.24, tZ - 0.95);
  const doorLeafN = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.3, 0.94), doorWoodMat);
  doorLeafN.position.set(0, 1.15, 0.47);
  trueDoorPivotN.add(doorLeafN);

  const trueDoorPivotS = new THREE.Group();
  trueDoorPivotS.position.set(8.75, 0.24, tZ + 0.95);
  const doorLeafS = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.3, 0.94), doorWoodMat);
  doorLeafS.position.set(0, 1.15, -0.47);
  trueDoorPivotS.add(doorLeafS);
  root.add(trueDoorPivotN, trueDoorPivotS);

  const banThienGroup = new THREE.Group();
  banThienGroup.position.set(5.2, 0.02, tZ + 2.7);
  const realBanThien = assets.cloneNormalized('custom_ban_thien_shrine', 2.38);
  if (realBanThien) {
    realBanThien.traverse((o) => {
      if ((o as THREE.Mesh).isMesh && o.name.startsWith('ember_')) {
        (o as THREE.Mesh).material = emberMat;
      }
    });
    banThienGroup.add(realBanThien);
  } else {
    const btBase = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.14, 0.65), plasterWarmMat);
    btBase.position.y = 0.07;
    const btPost = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.32, 0.24), plasterWarmMat);
    btPost.position.y = 0.72;
    const btTable = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.1, 0.75), plasterWarmMat);
    btTable.position.y = 1.4;
    const btRoof = new THREE.Mesh(new THREE.ConeGeometry(0.58, 0.36, 4), roofTileMat);
    btRoof.rotation.y = Math.PI / 4;
    btRoof.position.y = 1.98;
    banThienGroup.add(btBase, btPost, btTable, btRoof);
  }
  const btLamp = assets.cloneNormalized('vintage_oil_lamp', 0.26);
  if (btLamp) {
    btLamp.position.set(-0.18, 1.46, 0.16);
    banThienGroup.add(btLamp);
  }
  root.add(banThienGroup);
  addBlobShadow(5.2, tZ + 2.7, 0.58, 0.58, 0.03);

  // Faithful yellow-brown village dog sitting in Grandma's warm front yard watching the gate!
  spawnVillageDog(5.4, 0.02, tZ - 2.6, -Math.PI * 0.58, false);

  addVirtualLight({
    id: 'ban_thien_glow',
    pos: new THREE.Vector3(5.2, 1.74, tZ + 2.7),
    color: 0xff4a18,
    baseIntensity: 10.0,
    distance: 10,
    decay: 1.35,
    flickerPhase: 0.8,
    flickerMode: 'soft_flame',
    active: true,
  });

  for (const [cx, cz, ry] of [
    [7.7, tZ - 2.4, -0.8],
    [7.7, tZ - 3.6, -1.6],
  ] as Array<[number, number, number]>) {
    const chair = assets.cloneNormalized('plastic_monobloc_chair_01', 0.85);
    if (chair) {
      chair.position.set(cx, 0.24, cz);
      chair.rotation.y = ry;
      root.add(chair);
      addBlobShadow(cx, cz, 0.46, 0.46, 0.25);
    }
  }

  addSolidFencePanel('true_fence_n', 2.9, tZ - 4.7, 4.8, plasterWarmMat);
  addSolidFencePanel('true_fence_s', 2.9, tZ + 4.7, 4.8, plasterWarmMat);

  const trueHouseGatePivot = new THREE.Group();
  trueHouseGatePivot.position.set(2.9, 0.02, tZ + 2.25);
  const trueGateLeaf = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 1.98), ironGateMat);
  trueGateLeaf.rotation.y = Math.PI / 2;
  trueGateLeaf.position.set(0, 1.0, -2.2);
  trueHouseGatePivot.add(trueGateLeaf);
  root.add(trueHouseGatePivot);

  addVirtualLight({
    id: 'true_house_porch',
    pos: new THREE.Vector3(6.8, 3.25, tZ),
    color: 0xffaa38,
    baseIntensity: 46,
    distance: 23,
    decay: 1.3,
    flickerPhase: 0,
    flickerMode: 'steady',
    active: true,
  });

  const trueGateCollider: BoxCollider = {
    id: 'true_gate_barrier',
    minX: 2.6,
    maxX: 3.3,
    minZ: tZ - 2.35,
    maxZ: tZ + 2.35,
    solid: true,
  };
  const trueFrontDoorCollider: BoxCollider = {
    id: 'true_front_door_barrier',
    minX: 8.5,
    maxX: 9.05,
    minZ: tZ - 1.05,
    maxZ: tZ + 1.05,
    solid: true,
  };
  colliders.push(trueGateCollider, trueFrontDoorCollider);
  colliders.push({ id: 'true_wall_front_n', minX: 8.55, maxX: 9.05, minZ: tZ - 5.3, maxZ: tZ - 0.98, solid: true });
  colliders.push({ id: 'true_wall_front_s', minX: 8.55, maxX: 9.05, minZ: tZ + 0.98, maxZ: tZ + 5.3, solid: true });
  colliders.push({ id: 'true_wall_back', minX: 12.6, maxX: 13.4, minZ: tZ - 5.4, maxZ: tZ + 5.4, solid: true });
  colliders.push({ id: 'true_wall_n', minX: 8.5, maxX: 13.2, minZ: tZ - 5.5, maxZ: tZ - 5.0, solid: true });
  colliders.push({ id: 'true_wall_s', minX: 8.5, maxX: 13.2, minZ: tZ + 5.0, maxZ: tZ + 5.5, solid: true });
  colliders.push({ id: 'true_yard_n', minX: 2.9, maxX: 13.0, minZ: tZ - 7.5, maxZ: tZ - 6.9, solid: true });
  colliders.push({ id: 'true_yard_s', minX: 2.9, maxX: 13.0, minZ: tZ + 6.9, maxZ: tZ + 7.5, solid: true });

  // Start True Yard well past true_gate_barrier.maxX (3.3) + PLAYER_RADIUS (0.34) so closing gate NEVER traps player!
  const trueHouseYardZone = { minX: 4.2, maxX: 8.7, minZ: tZ - 6.8, maxZ: tZ + 6.8 };
  const trueHouseInteriorZone = { minX: 9.0, maxX: 12.6, minZ: tZ - 5.0, maxZ: tZ + 5.0 };

  interactables.push({
    id: 'true_gate_open',
    position: new THREE.Vector3(2.8, 1.1, tZ),
    radius: 2.2,
    label: '[E] Mở khóa cổng sắt',
  });
  interactables.push({
    id: 'true_front_door_open',
    position: new THREE.Vector3(8.2, 1.3, tZ),
    radius: 2.4,
    label: '[E] Mở cửa gỗ bước vô nhà',
  });
  interactables.push({
    id: 'true_front_door_latch',
    position: new THREE.Vector3(9.8, 1.3, tZ),
    radius: 2.8,
    label: '[E] Đóng & gài then cửa',
  });

  const epilogueSilhouette = createApparitionRig(assets, textures, 'nonla', {
    height: 1.84,
    defaultClip: 'Idle',
  });
  epilogueSilhouette.group.visible = false;
  root.add(epilogueSilhouette.group);

  // Eerie beckoning lantern / will-o'-the-wisp lure for Total Darkness ("Ma Dắt Đường", Ending 7/7!)
  const darknessLureGroup = new THREE.Group();
  const lureCore = new THREE.Mesh(
    new THREE.SphereGeometry(0.11, 6, 5),
    createPS1Material({ color: 0xffb84d, unlit: true })
  );
  const lureHalo = new THREE.Mesh(new THREE.PlaneGeometry(1.35, 1.35), haloMat.clone());
  darknessLureGroup.add(lureCore, lureHalo);
  darknessLureGroup.visible = false;
  root.add(darknessLureGroup);
  const darknessLureLight = addVirtualLight({
    id: 'darkness_lure',
    pos: new THREE.Vector3(0, 1.25, -40),
    color: 0xff9f38,
    baseIntensity: 18,
    distance: 14,
    decay: 1.4,
    flickerPhase: 1.7,
    flickerMode: 'soft_flame',
    active: false,
  });

  const shrinePositions = [
    new THREE.Vector3(mamCungPos.x, 0.5, mamCungPos.z),
    new THREE.Vector3(mieuCenter.x, 1.0, mieuCenter.z),
    new THREE.Vector3(5.2, 1.5, tZ + 2.7),
  ];

  const rankedLights: Array<{ vl: VirtualLight; distSq: number }> = virtualLights.map((vl) => ({ vl, distSq: 0 }));

  const setLampState = (index: number, state: LampState, withGhostFlash = false): void => {
    const lamp = streetlamps[index];
    if (!lamp) return;
    lamp.state = state;
    lamp.ghostFlashEnabled = withGhostFlash;
    if (state === 'steady') {
      lamp.hauntTimer = 0;
      lamp.vLight.active = true;
      lamp.vLight.flickerMode = 'steady';
      lamp.vLight.strobeMult = 1.0;
      lamp.halo.visible = true;
      lamp.moths.visible = true;
      (lamp.bulb.material as THREE.MeshBasicMaterial).color.setHex(0xffc159);
      if (lamp.ghostUnderPole) {
        lamp.ghostUnderPole.group.visible = false;
        lamp.ghostUnderPole.group.position.x = lamp.ghostBaseX;
      }
    } else if (state === 'haunted_flicker') {
      lamp.vLight.active = true;
      lamp.vLight.flickerMode = 'haunted_strobe';
      lamp.moths.visible = false;
    } else {
      lamp.hauntTimer = 0;
      lamp.vLight.active = false;
      lamp.vLight.strobeMult = 0.0;
      lamp.halo.visible = false;
      lamp.moths.visible = false;
      (lamp.bulb.material as THREE.MeshBasicMaterial).color.setHex(0x282622);
      if (lamp.ghostUnderPole) {
        lamp.ghostUnderPole.group.visible = false;
        lamp.ghostUnderPole.group.position.x = lamp.ghostBaseX;
      }
    }
  };

  /**
   * Close-range Streetlamp Ghost Scare Burst (2.65s):
   * Lamp starts completely normal -> flashes 4 stark times revealing the ghost stepping closer ->
   * ghost vanishes completely and lamp pops back to steady warm amber normal!
   */
  const triggerLampGhostBurst = (index: number): void => {
    const lamp = streetlamps[index];
    if (!lamp) return;
    lamp.hauntTimer = 0.001;
    if (lamp.ghostUnderPole) {
      lamp.ghostUnderPole.group.position.x = lamp.ghostBaseX;
    }
    setLampState(index, 'haunted_flicker', true);
  };

  const resetAllLamps = (): void => {
    for (let i = 0; i < streetlamps.length; i++) {
      setLampState(i, 'steady', false);
    }
  };

  const setMoonVisibility = (v: number): void => {
    const clamped = THREE.MathUtils.clamp(v, 0, 1);
    // Heavy overcast storm clouds early (0.84) gradually part (0.44) as moon emerges after Cầu Kênh 4!
    skyDome.uniforms.uMoonReveal.value = THREE.MathUtils.lerp(0.14, 1.0, clamped);
    skyDome.uniforms.uCloudCover.value = THREE.MathUtils.lerp(0.84, 0.44, clamped);
    waterUniforms.uMoonVisibility.value = clamped;
  };

  const setMaDaSurge = (side: -1 | 1, z: number, riseProgress: number, visible: boolean): void => {
    maDaGroup.visible = visible;
    if (!visible) return;
    const xPos = side * 1.48;
    const yPos = THREE.MathUtils.lerp(-1.45, 0.22, THREE.MathUtils.clamp(riseProgress, 0, 1));
    maDaGroup.position.set(xPos, yPos, z);
    maDaGroup.rotation.y = side < 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
  };

  const triggerBridgeRailSnap = (side: -1 | 1, z: number, progress: number, visible: boolean): void => {
    breakingRailGroup.visible = visible;
    if (!visible) return;
    const p = THREE.MathUtils.clamp(progress, 0, 1);
    const ease = p * p;
    breakingRailGroup.position.set(side * (1.08 + ease * 1.45), -ease * 1.65, z);
    breakingRailGroup.rotation.set(ease * 0.42, side * ease * 0.35, -side * ease * 1.48);
  };

  const resetRoadGhost = (): void => {
    roadGhostRig.group.visible = true;
    roadGhostRig.group.position.set(1.55, 0, -257);
    roadGhostRig.group.scale.set(1, 1, 1);
    roadGhostRig.setHorrorForm(false);
    roadGhostRig.playClip('BowIdle', { forceRestart: true });
  };

  const slamFakeHouseGate = (houseIndex: 1 | 2): void => {
    if (houseIndex === 1) {
      fakeGate1Pivot.rotation.y = 0;
      fakeGate1Collider.solid = true;
    } else {
      fakeGate2Pivot.rotation.y = 0;
      fakeGate2Collider.solid = true;
    }
  };

  const resetFakeHouseGates = (): void => {
    fakeGate1Pivot.rotation.y = -Math.PI * 0.44;
    fakeGate1Collider.solid = false;
    fakeGate2Pivot.rotation.y = -0.4;
    fakeGate2Collider.solid = false;
    fakeHouse1Grandma.group.visible = true;
    fakeHouse1Grandma.group.position.set(6.2, 0.02, f1Z - 0.2);
    fakeHouse1Grandma.setHorrorForm(false);
    fakeHouse1Grandma.playClip('Wave', { forceRestart: true });
    fakeHouse2Ghost.group.visible = true;
    fakeHouse2Ghost.group.position.set(7.7, 0.02, f2Z + 0.9);
    fakeHouse2Ghost.setHorrorForm(false);
    fakeHouse2Ghost.playClip('Wave', { forceRestart: true });
  };

  const moveFakeGrandmaBehind = (
    houseIndex: 1 | 2,
    worldX: number,
    worldZ: number,
    cameraPos: THREE.Vector3
  ): void => {
    const rig = houseIndex === 1 ? fakeHouse1Grandma : fakeHouse2Ghost;
    rig.group.visible = true;
    rig.group.position.set(worldX, 0.02, worldZ);
    rig.setHorrorForm(true);
    rig.playClip('HorrorLunge', { loopOnce: true, forceRestart: true });
    rig.faceCameraY(cameraPos);
  };

  const triggerCoconutDrop = (index: number, landX: number, landZ: number): void => {
    const fc = fallingCoconuts[index];
    if (!fc || fc.state !== 'ready') return;
    fc.state = 'falling';
    fc.velY = -1.5;
    fc.rollTimer = 0;
    fc.landX = landX;
    fc.landZ = landZ;
    fc.mesh.position.set(landX, 7.6, landZ);
    fc.mesh.visible = true;
  };

  const resetDynamicProps = (): void => {
    setMoonVisibility(0);
    setMaDaSurge(-1, -228, 0, false);
    triggerBridgeRailSnap(-1, -220, 0, false);
    resetRoadGhost();
    resetFakeHouseGates();
    setDarknessLure(false);
    bananaRustlePos.set(999, 0, 999);
    for (const bg of bananaGhosts) bg.group.visible = false;
    for (const fc of fallingCoconuts) {
      fc.state = 'ready';
      fc.velY = 0;
      fc.rollTimer = 0;
      fc.mesh.visible = false;
    }
  };

  const isInMudMargin = (x: number, z: number): boolean => {
    if (z <= -211.5 && z >= -252.5) return false;
    if (z > 4.0) return false; // Café approach
    if (
      x > 2.9 &&
      ((z <= f1Z + 7 && z >= f1Z - 7) || (z <= f2Z + 7 && z >= f2Z - 7) || (z <= tZ + 7 && z >= tZ - 7))
    ) {
      return false;
    }
    return Math.abs(x) > 1.65;
  };

  const isOnTiledFloor = (x: number, z: number): boolean => {
    if (z > 5.0) return true; // Opening Café tiled yard approach
    return (
      x > 3.0 &&
      ((z <= f1Z + 7 && z >= f1Z - 7) || (z <= f2Z + 7 && z >= f2Z - 7) || (z <= tZ + 7 && z >= tZ - 7))
    );
  };

  const isOnWoodenBridge = (x: number, z: number): boolean =>
    x >= bridgeZone.minX && x <= bridgeZone.maxX && z >= bridgeZone.minZ && z <= bridgeZone.maxZ;

  /**
   * Returns true whenever the player stands inside a genuinely lit rural oasis
   * (Café, lit streetlamp pool < 14.5m, or warm house porch < 11m), allowing safe battery/gas saving!
   */
  const isInLitEnvironment = (x: number, z: number): boolean => {
    if (z > -12 || z < -662) return true;
    for (let i = 0; i < streetlamps.length; i++) {
      const sl = streetlamps[i];
      if (sl.state === 'steady' && Math.abs(z - sl.z) < 14.5) return true;
    }
    if (fakeHouse1Light.active && Math.hypot(x - 7.5, z - f1Z) < 11.5) return true;
    if (fakeHouse2Light.active && Math.hypot(x - 7.5, z - f2Z) < 11.5) return true;
    return false;
  };

  const getLampIndexByZ = (z: number): number => poleIndexByZ.get(z) ?? -1;

  const setDarknessLure = (active: boolean, lx = 0, lz = 0): void => {
    darknessLureGroup.visible = active;
    darknessLureLight.active = active;
    if (active) {
      darknessLureGroup.position.set(lx, 1.25, lz);
      darknessLureLight.pos.set(lx, 1.25, lz);
    }
  };

  const corruptMilestoneSign = (corrupted: boolean): void => {
    const mat = milestoneSignMesh.material as THREE.MeshLambertMaterial;
    mat.map = corrupted ? cursedMilestoneTex : normalMilestoneTex;
    mat.needsUpdate = true;
  };

  const openTrueGate = (): void => {
    trueHouseGatePivot.rotation.y = -Math.PI * 0.46;
    trueGateCollider.solid = false;
  };

  const closeTrueGate = (): void => {
    trueHouseGatePivot.rotation.y = 0;
    trueGateCollider.solid = true;
  };

  const openTrueFrontDoor = (): void => {
    trueDoorPivotN.rotation.y = -Math.PI * 0.48;
    trueDoorPivotS.rotation.y = Math.PI * 0.48;
    trueFrontDoorCollider.solid = false;
  };

  const closeTrueFrontDoor = (): void => {
    trueDoorPivotN.rotation.y = 0;
    trueDoorPivotS.rotation.y = 0;
    trueFrontDoorCollider.solid = true;
  };

  const setFakeHouseBlackout = (blackout: boolean): void => {
    fakeHouse1Light.active = !blackout;
    fakeHouse2Light.active = !blackout;
    fakeHouse1Grandma.group.visible = !blackout;
    fakeHouse2Ghost.group.visible = !blackout;
  };

  const update: SouthernWorld['update'] = (
    dt,
    time,
    _dread,
    processionProgress,
    cameraPos,
    flashPos,
    flashDir,
    flashOn,
    fogDensity,
    lightningFlash = 0
  ) => {
    riceWindUniforms.uTime.value = time;

    // Cull closed True House interior props until approaching Grandma's gate (saves ~18.7k tris along hamlet!)
    trueInteriorGroup.visible = cameraPos.z < tZ + 16;

    // Keep cloudy night sky dome centered around camera & animate drifting clouds + heat lightning!
    skyDome.mesh.position.copy(cameraPos);
    skyDome.uniforms.uTime.value = time;
    skyDome.uniforms.uLightning.value = lightningFlash;

    // Update dark murky canal water shader!
    waterUniforms.uTime.value = time;
    waterUniforms.uFlashPos.value.copy(flashPos);
    waterUniforms.uFlashDir.value.copy(flashDir);
    waterUniforms.uFlashOn.value = flashOn ? 1.0 : 0.0;
    waterUniforms.uFogDensity.value = fogDensity;

    // Drift instanced dark water hyacinths across canal
    for (let i = 0; i < hyacinthCount; i++) {
      const h = hyacinthData[i];
      h.x += h.speed * dt;
      if (h.x > 19) h.x = -19;
      dummy.position.set(h.x, hyacinthY, h.z);
      dummy.rotation.set(0, i * 0.7 + time * 0.04, 0);
      dummy.scale.set(h.scale, hyCustom ? h.scale * 0.9 : 1, h.scale);
      dummy.updateMatrix();
      hyacinthInst.setMatrixAt(i, dummy.matrix);
    }
    hyacinthInst.instanceMatrix.needsUpdate = true;

    // Gentle Mekong night breeze swaying the opening café hammocks from their top rope anchors
    for (let i = 0; i < cafeHammockPivots.length; i++) {
      cafeHammockPivots[i].rotation.x = Math.sin(time * 0.85 + i * 1.9) * 0.055;
    }

    // Update rigged 3D village dog skeletal animations
    for (let i = 0; i < dogMixers.length; i++) {
      dogMixers[i].update(dt);
    }

    // Animate physical falling coconuts
    for (let i = 0; i < fallingCoconuts.length; i++) {
      const fc = fallingCoconuts[i];
      if (fc.state === 'falling') {
        fc.velY -= 24.0 * dt;
        fc.mesh.position.y += fc.velY * dt;
        fc.mesh.rotation.x += dt * 7;
        if (fc.mesh.position.y <= 0.16) {
          fc.mesh.position.y = 0.16;
          fc.state = 'landed';
          fc.rollTimer = 1.1;
        }
      } else if (fc.state === 'landed' && fc.rollTimer > 0) {
        fc.rollTimer -= dt;
        fc.mesh.position.x += (fc.landX > 0 ? -0.45 : 0.45) * dt;
        fc.mesh.rotation.z += dt * 5.0;
      }
    }

    // Drift Ma Trơi cyan wisps over cemetery tombs
    for (let i = 0; i < maTroiWisps.length; i++) {
      const w = maTroiWisps[i];
      const px = w.base.x + Math.sin(time * 0.65 + w.phase) * 1.4;
      const py = w.base.y + Math.sin(time * 1.25 + w.phase) * 0.25;
      const pz = w.base.z + Math.cos(time * 0.5 + w.phase) * 1.1;
      w.mesh.position.set(px, py, pz);
      w.vLight.pos.set(px, py, pz);
      w.vLight.baseIntensity = 4.4 + Math.sin(time * 3.1 + w.phase) * 1.3;
    }

    // Billboard café string bulb halos & darkness lure smoothly toward camera
    for (let i = 0; i < cafeBulbHalos.length; i++) {
      cafeBulbHalos[i].lookAt(cameraPos);
    }
    if (darknessLureGroup.visible) {
      lureHalo.lookAt(cameraPos);
      darknessLureGroup.position.y = 1.2 + Math.sin(time * 2.4) * 0.14;
      darknessLureLight.pos.copy(darknessLureGroup.position);
    }

    // Animate streetlamp moths, halos, and timed close-range haunted apparition bursts -> auto-restore steady!
    for (let i = 0; i < streetlamps.length; i++) {
      const sl = streetlamps[i];
      if (sl.halo.visible) sl.halo.lookAt(cameraPos);
      if (sl.state === 'steady') {
        sl.moths.rotation.y = time * 1.9 + i;
      } else if (sl.state === 'haunted_flicker') {
        if (sl.hauntTimer > 0) {
          sl.hauntTimer += dt;
          const t = sl.hauntTimer;
          if (t >= 2.65) {
            // Burst complete: ghost vanishes & lamp restores to steady warm amber normal!
            setLampState(sl.index, 'steady', false);
            continue;
          }
          // 4 stark scripted flashes so player reliably sees the ghost stepping closer before vanishing!
          const flash1 = t >= 0.12 && t < 0.44;
          const flash2 = t >= 0.62 && t < 1.02;
          const flash3 = t >= 1.18 && t < 1.46;
          const flash4 = t >= 1.6 && t < 1.9;
          const recoverPulse = (t >= 2.18 && t < 2.3) || (t >= 2.42 && t < 2.55);
          const lampLit = flash1 || flash2 || flash3 || flash4 || recoverPulse;
          const showGhost = sl.ghostFlashEnabled && (flash1 || flash2 || flash3 || flash4);

          sl.halo.visible = lampLit;
          sl.vLight.strobeMult = lampLit ? (recoverPulse ? 0.72 : 1.2) : 0.04;
          (sl.bulb.material as THREE.MeshBasicMaterial).color.setHex(lampLit ? 0xffe29e : 0x241e16);

          if (sl.ghostUnderPole) {
            sl.ghostUnderPole.group.visible = showGhost;
            if (showGhost) {
              // Step slightly closer toward the road across flashes 2-4!
              const stepOffset = flash1 ? 0 : flash2 ? 0.38 : 0.54;
              sl.ghostUnderPole.group.position.x = sl.ghostBaseX + stepOffset;
              sl.ghostUnderPole.faceCameraY(cameraPos);
            }
          }
        } else {
          const strobe = Math.sin(time * 38 + i * 3) * Math.sin(time * 11 + i) > 0.15;
          sl.halo.visible = strobe;
          sl.vLight.strobeMult = strobe ? 1.15 : 0.06;
          (sl.bulb.material as THREE.MeshBasicMaterial).color.setHex(strobe ? 0xffe29e : 0x2d2418);
          if (sl.ghostUnderPole) {
            const showGhost = sl.ghostFlashEnabled && strobe && Math.sin(time * 6.5) > 0.35;
            sl.ghostUnderPole.group.visible = showGhost;
            if (showGhost) sl.ghostUnderPole.faceCameraY(cameraPos);
          }
        }
      }
    }

    // Assign 4 nearest active virtual lights to the 4 physical pooled PointLights
    for (let i = 0; i < rankedLights.length; i++) {
      const item = rankedLights[i];
      const vl = item.vl;
      if (!vl.active) {
        item.distSq = 1e9;
      } else {
        const dx = vl.pos.x - cameraPos.x;
        const dz = vl.pos.z - cameraPos.z;
        item.distSq = dx * dx + dz * dz;
      }
    }
    rankedLights.sort((a, b) => a.distSq - b.distSq);

    for (let i = 0; i < lightPool.length; i++) {
      const pl = lightPool[i];
      const entry = rankedLights[i];
      if (!entry || !entry.vl.active || entry.distSq > 2200) {
        pl.intensity = 0;
        continue;
      }
      const vl = entry.vl;
      let mult = 1.0;
      if (vl.flickerMode === 'soft_flame') {
        mult = 0.9 + Math.sin(time * 9 + vl.flickerPhase) * 0.1;
      } else if (vl.flickerMode === 'haunted_strobe') {
        mult =
          vl.strobeMult !== undefined
            ? vl.strobeMult
            : Math.sin(time * 38 + vl.flickerPhase) * Math.sin(time * 11 + vl.flickerPhase) > 0.15
              ? 1.15
              : 0.06;
      }
      pl.position.copy(vl.pos);
      pl.color.setHex(vl.color);
      pl.distance = vl.distance;
      pl.decay = vl.decay;
      pl.intensity = vl.baseIntensity * mult;
    }

    roadGhostRig.faceCameraY(cameraPos);
    roadGhostRig.setSway(time, true);
    roadGhostRig.updateAnimation(dt);
    for (let i = 0; i < bananaGhosts.length; i++) {
      const bg = bananaGhosts[i];
      if (bg.group.visible) {
        bg.faceCameraY(cameraPos);
        bg.setSway(time + i, true);
      }
    }
    fakeHouse1Grandma.faceCameraY(cameraPos);
    fakeHouse1Grandma.setSway(time, fakeHouse1Grandma.group.visible);
    fakeHouse1Grandma.updateAnimation(dt);
    fakeHouse2Ghost.faceCameraY(cameraPos);
    fakeHouse2Ghost.setSway(time, fakeHouse2Ghost.group.visible);
    fakeHouse2Ghost.updateAnimation(dt);
    if (epilogueSilhouette.group.visible) {
      epilogueSilhouette.faceCameraY(cameraPos);
      epilogueSilhouette.updateAnimation(dt);
    }

    if (processionProgress >= 0 && processionProgress <= 1) {
      for (let idx = 0; idx < processionRigs.length; idx++) {
        const rig = processionRigs[idx];
        rig.group.visible = true;
        const startX = 6.5 + idx * 1.9;
        const endX = -6.5 - idx * 1.9;
        rig.group.position.x = THREE.MathUtils.lerp(startX, endX, processionProgress);
        rig.group.position.y = Math.sin(time * 2.5 + idx * 1.4) * 0.05;
        if (rig.is3DModel) {
          // 3D walking ghost faces direction of travel (-X) while stepping across the road
          rig.group.rotation.y = -Math.PI * 0.5;
          rig.updateAnimation(dt);
        } else {
          rig.faceCameraY(cameraPos);
        }
      }
    } else {
      for (let idx = 0; idx < processionRigs.length; idx++) {
        processionRigs[idx].group.visible = false;
      }
    }
  };

  return {
    root,
    colliders,
    interactables,
    streetlamps,
    waterUniforms,
    mamCungPos,
    baitItemMesh,
    bridgeZone,
    bridgeCrackZones,
    brokenRailZones,
    canalFaceMesh,
    maDaGroup,
    mieuCenter,
    forbiddenPathZone,
    roadGhostRig,
    bananaGhosts,
    processionRigs,
    fakeHouse1Grandma,
    fakeHouse1Zone,
    fakeHouse2Ghost,
    fakeHouse2Zone,
    trueHouseYardZone,
    trueHouseInteriorZone,
    trueHouseZ: tZ,
    milestoneSignMesh,
    epilogueSilhouette,
    riceWindUniforms,
    bananaRustlePos,
    polePositionsZ,
    shrinePositions,
    cafeCenter,
    isInMudMargin,
    isOnTiledFloor,
    isOnWoodenBridge,
    isInLitEnvironment,
    getLampIndexByZ,
    setDarknessLure,
    setLampState,
    triggerLampGhostBurst,
    resetAllLamps,
    setMoonVisibility,
    setMaDaSurge,
    triggerBridgeRailSnap,
    triggerCoconutDrop,
    resetDynamicProps,
    resetRoadGhost,
    corruptMilestoneSign,
    slamFakeHouseGate,
    resetFakeHouseGates,
    moveFakeGrandmaBehind,
    openTrueGate,
    closeTrueGate,
    openTrueFrontDoor,
    closeTrueFrontDoor,
    setFakeHouseBlackout,
    update,
  };
}
