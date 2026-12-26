import * as THREE from 'three';
import { createPS1Material } from '../render/ps1Material';
import type { AssetManager } from '../assets/assetManager';
import type { RuralTextureSet } from '../assets/textures';
import type { JumpscareArchetype } from '../game/types';

export interface EntityRig {
  group: THREE.Group;
  setSway: (time: number, active: boolean) => void;
  faceCameraY: (cameraPos: THREE.Vector3) => void;
}

export interface StrikeFaceRig {
  group: THREE.Group;
  mainFace: THREE.Mesh;
  maDaHands: THREE.Group;
  flankFaces: THREE.Group;
  setArchetype: (arch: JumpscareArchetype) => void;
}

/**
 * Builds a realistic PS1/VHS Southern Vietnamese apparition:
 * - Uses custom 3D .glb from `public/assets/custom/models/` if dropped by the user,
 *   otherwise renders our high-detail photorealistic Nano Banana cutout (`apparition_baba` / `apparition_nonla`).
 * - Intentionally casts NO ground shadow (Folklore Rule!).
 */
export type ApparitionVariant = 'baba' | 'nonla' | 'banana' | 'tall_shadow' | 'mada_water';

export function createApparitionRig(
  assets: AssetManager,
  textures: RuralTextureSet,
  variant: ApparitionVariant,
  options: { height?: number; hoverHeight?: number } = {}
): EntityRig {
  const defaultH =
    variant === 'baba'
      ? 1.66
      : variant === 'tall_shadow'
      ? 2.02
      : variant === 'banana'
      ? 1.72
      : variant === 'mada_water'
      ? 1.5
      : 1.82;
  const height = options.height ?? defaultH;
  const hoverY = options.hoverHeight ?? 0.0;
  const group = new THREE.Group();

  const customSlot =
    variant === 'baba' ? 'custom_ghost_grandma' : variant === 'nonla' ? 'custom_ghost_nonla' : '';
  const customModel = customSlot ? assets.cloneNormalized(customSlot, height) : null;

  let isBillboard = false;
  if (customModel) {
    customModel.position.y = hoverY;
    group.add(customModel);
  } else {
    isBillboard = true;
    const map =
      variant === 'baba'
        ? textures.apparitionBaBa
        : variant === 'banana'
        ? textures.apparitionBanana
        : variant === 'tall_shadow'
        ? textures.apparitionTallShadow
        : variant === 'mada_water'
        ? textures.apparitionMaDaWater
        : textures.apparitionNonLa;
    const mat = createPS1Material({
      map,
      color: 0xd8d6cc,
      transparent: true,
      alphaTest: 0.3,
      side: THREE.DoubleSide,
    });
    const aspectW = variant === 'mada_water' ? 1.0 : 0.92;
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(height * aspectW, height), mat);
    plane.position.y = height * 0.5 + hoverY;
    group.add(plane);
  }

  const setSway = (time: number, active: boolean): void => {
    if (!active) {
      group.rotation.z = 0;
      return;
    }
    group.rotation.z = Math.sin(time * 1.65) * 0.025;
  };

  const faceCameraY = (cameraPos: THREE.Vector3): void => {
    if (!isBillboard) return;
    const dx = cameraPos.x - group.position.x;
    const dz = cameraPos.z - group.position.z;
    group.rotation.y = Math.atan2(dx, dz);
  };

  return { group, setSway, faceCameraY };
}

/**
 * Multi-Archetype Beat 4 Close-Up Strike Rig (v6):
 * Dynamically switches between 5 completely distinct ghost horror portraits & 3D strike attachments:
 * - 'ma_da'        : Bloated drowned river corpse (`jumpscare_mada.jpg`) + 2 grabbing wet hands!
 * - 'fake_grandma' : Hollow-eyed smiling impostor (`jumpscare_fake_grandma.jpg`) with head-tilt snap!
 * - 'banana_ghost' : Weeping woman parting torn banana leaves (`jumpscare_banana_ghost.jpg`)!
 * - 'nonla'        : Gaunt hand lifting tattered conical hat (`jumpscare_nonla.jpg`)!
 * - 'ma_giau'      : Surrounding 3-face double-exposure ambush (`jumpscare_face_vhs.jpg` + flanking faces)!
 */
export function createStrikeFaceRig(textures: RuralTextureSet): StrikeFaceRig {
  const group = new THREE.Group();
  group.visible = false;

  const faceMat = createPS1Material({
    map: textures.jumpscareFace,
    color: 0xf4f6f2,
    unlit: true,
    fog: false,
  }) as THREE.MeshBasicMaterial;

  // Slightly curved plane feels unsettlingly volumetric inches from the camera lens
  const buildCurvedCard = (size: number): THREE.PlaneGeometry => {
    const geo = new THREE.PlaneGeometry(size, size, 4, 4);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      pos.setZ(i, -0.055 * (x * x + y * y) * 6.0);
    }
    geo.computeVertexNormals();
    return geo;
  };

  const mainFace = new THREE.Mesh(buildCurvedCard(0.56), faceMat);
  group.add(mainFace);

  // Ma Da wet reaching drowned hands gripping screen edges from below
  const maDaHands = new THREE.Group();
  const handMat = createPS1Material({ color: 0x1d2925, unlit: true, fog: false });
  for (const side of [-1, 1]) {
    const forearm = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.34, 0.06), handMat);
    forearm.position.set(side * 0.24, -0.18, 0.06);
    forearm.rotation.set(0.35, 0, -side * 0.32);
    for (let f = -1; f <= 1; f++) {
      const finger = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.11, 0.018), handMat);
      finger.position.set(side * 0.22 + f * 0.024, 0.02, 0.08);
      finger.rotation.set(-0.45, 0, -side * 0.18);
      maDaHands.add(finger);
    }
    maDaHands.add(forearm);
  }
  maDaHands.visible = false;
  group.add(maDaHands);

  // Flanking double-exposure shadow faces for Ma Giấu 3-direction surround ambush!
  const flankFaces = new THREE.Group();
  const flankMat = createPS1Material({
    map: textures.jumpscareFace,
    color: 0x89d6c6,
    transparent: true,
    opacity: 0.72,
    unlit: true,
    fog: false,
  });
  const flankGeo = buildCurvedCard(0.46);
  const leftFlank = new THREE.Mesh(flankGeo, flankMat);
  leftFlank.position.set(-0.34, 0.03, 0.07);
  leftFlank.rotation.y = 0.48;
  const rightFlank = new THREE.Mesh(flankGeo, flankMat);
  rightFlank.position.set(0.34, -0.02, 0.07);
  rightFlank.rotation.y = -0.48;
  flankFaces.add(leftFlank, rightFlank);
  flankFaces.visible = false;
  group.add(flankFaces);

  const setArchetype = (arch: JumpscareArchetype): void => {
    maDaHands.visible = arch === 'ma_da';
    flankFaces.visible = arch === 'ma_giau';
    mainFace.rotation.set(0, 0, 0);
    mainFace.position.set(0, 0, 0);

    switch (arch) {
      case 'ma_da':
        faceMat.map = textures.jumpscareMaDa;
        faceMat.color.setHex(0xb8dad2);
        break;
      case 'fake_grandma':
        faceMat.map = textures.jumpscareFakeGrandma;
        faceMat.color.setHex(0xd8ecff);
        break;
      case 'banana_ghost':
        faceMat.map = textures.jumpscareBananaGhost;
        faceMat.color.setHex(0xdce6d4);
        break;
      case 'nonla':
        faceMat.map = textures.jumpscareNonLa;
        faceMat.color.setHex(0xf2f0e6);
        break;
      case 'ma_giau':
        faceMat.map = textures.jumpscareFace;
        faceMat.color.setHex(0x9ee0d0);
        break;
    }
    faceMat.needsUpdate = true;
  };

  return { group, mainFace, maDaHands, flankFaces, setArchetype };
}
