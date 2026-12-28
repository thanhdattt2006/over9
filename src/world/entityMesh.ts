import * as THREE from 'three';
import { createPS1Material } from '../render/ps1Material';
import type { AssetManager } from '../assets/assetManager';
import type { RuralTextureSet } from '../assets/textures';
import type { JumpscareArchetype } from '../game/types';

export interface EntityRig {
  group: THREE.Group;
  is3DModel: boolean;
  setSway: (time: number, active: boolean) => void;
  faceCameraY: (cameraPos: THREE.Vector3) => void;
  updateAnimation: (dt: number) => void;
  playClip: (name: string, options?: { loopOnce?: boolean; forceRestart?: boolean }) => void;
  setHorrorForm: (active: boolean) => void;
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
  options: { height?: number; hoverHeight?: number; defaultClip?: string } = {}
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
    variant === 'baba'
      ? 'custom_ghost_grandma'
      : variant === 'nonla'
        ? 'custom_ghost_nonla'
        : variant === 'banana'
          ? 'custom_ghost_banana'
          : '';
  const customModel = customSlot ? assets.cloneNormalized(customSlot, height) : null;

  let is3DModel = false;
  let mixer: THREE.AnimationMixer | null = null;
  const actions = new Map<string, THREE.AnimationAction>();
  let activeAction: THREE.AnimationAction | null = null;
  const disguiseNodes: THREE.Object3D[] = [];
  const horrorNodes: THREE.Object3D[] = [];

  if (customModel) {
    is3DModel = true;
    customModel.position.y = hoverY;
    customModel.traverse((o) => {
      const low = o.name.toLowerCase();
      if (low.startsWith('disguise_')) disguiseNodes.push(o);
      else if (low.startsWith('horror_')) horrorNodes.push(o);
    });
    group.add(customModel);

    const clips = assets.getAnimations(customSlot);
    if (clips.length > 0) {
      mixer = new THREE.AnimationMixer(customModel);
      for (const clip of clips) {
        actions.set(clip.name.toLowerCase(), mixer.clipAction(clip));
      }
      const preferred = (options.defaultClip ?? 'idle').toLowerCase();
      const firstAction =
        actions.get(preferred) ?? actions.get('idle') ?? actions.values().next().value ?? null;
      if (firstAction) {
        firstAction.play();
        activeAction = firstAction;
      }
    }
  } else {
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
    group.rotation.z = Math.sin(time * 1.65) * (is3DModel ? 0.014 : 0.025);
  };

  const faceCameraY = (cameraPos: THREE.Vector3): void => {
    const dx = cameraPos.x - group.position.x;
    const dz = cameraPos.z - group.position.z;
    group.rotation.y = Math.atan2(dx, dz);
  };

  const updateAnimation = (dt: number): void => {
    if (mixer && group.visible) {
      mixer.update(dt);
    }
  };

  const playClip = (name: string, options?: { loopOnce?: boolean; forceRestart?: boolean }): void => {
    const next = actions.get(name.toLowerCase());
    if (!next) return;
    if (next === activeAction && !options?.forceRestart) return;
    if (options?.loopOnce) {
      next.setLoop(THREE.LoopOnce, 1);
      next.clampWhenFinished = true;
    } else {
      next.setLoop(THREE.LoopRepeat, Infinity);
      next.clampWhenFinished = false;
    }
    if (activeAction && activeAction !== next) activeAction.fadeOut(0.16);
    next.reset().fadeIn(0.14).play();
    activeAction = next;
  };

  const setHorrorForm = (active: boolean): void => {
    for (let i = 0; i < disguiseNodes.length; i++) {
      disguiseNodes[i].visible = !active;
    }
    for (let i = 0; i < horrorNodes.length; i++) {
      horrorNodes[i].visible = active;
    }
  };
  setHorrorForm(false);

  return { group, is3DModel, setSway, faceCameraY, updateAnimation, playClip, setHorrorForm };
}

/**
 * Multi-Archetype Close-Up Jumpscare Strike Rig (7 distinct horror portraits & 3D attachments):
 * - 'ma_da'          : Bloated drowned river corpse (`jumpscare_mada.jpg`) + Blender 3D grabbing hands
 * - 'fake_grandma'   : Hollow-eyed smiling impostor (`jumpscare_fake_grandma.jpg`) with head-tilt snap
 * - 'banana_ghost'   : Weeping woman parting torn banana leaves (`jumpscare_banana_ghost.jpg`)
 * - 'nonla'          : Gaunt hand lifting tattered conical hat (`jumpscare_nonla.jpg`)
 * - 'nonla_faceless' : Eyeless/noseless toothed grin (`jumpscare_nonla_faceless.jpg`)
 * - 'darkness_lure'  : Lantern-lit shadowy silhouette (`jumpscare_darkness_lure.jpg`)
 * - 'ma_giau'        : Surrounding 3-face double-exposure ambush (`jumpscare_face_vhs.jpg` + flanking faces)
 */
export function createStrikeFaceRig(assets: AssetManager, textures: RuralTextureSet): StrikeFaceRig {
  const group = new THREE.Group();
  group.visible = false;

  const faceMat = new THREE.MeshBasicMaterial({
    map: textures.jumpscareFace,
    color: 0xf4f6f2,
    fog: false,
    depthTest: false,
    depthWrite: false,
  });

  // Fullscreen pitch-black backing quad ensures ZERO 3D geometry, sky gaps, or tilted square edges ever leak around jumpscares!
  const backdropMat = new THREE.MeshBasicMaterial({
    color: 0x020305,
    fog: false,
    depthTest: false,
    depthWrite: false,
  });
  const backdrop = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.8), backdropMat);
  backdrop.position.set(0, 0, -0.04);
  backdrop.renderOrder = 997;
  backdrop.frustumCulled = false;
  group.add(backdrop);

  // Slightly curved plane feels unsettlingly volumetric inches from the camera lens (no PS1 vertex wobble tearing card edges!)
  const buildCurvedCard = (size: number): THREE.PlaneGeometry => {
    const geo = new THREE.PlaneGeometry(size, size, 4, 4);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      pos.setZ(i, -0.042 * (x * x + y * y) * 5.0);
    }
    geo.computeVertexNormals();
    return geo;
  };

  const mainFace = new THREE.Mesh(buildCurvedCard(0.64), faceMat);
  mainFace.renderOrder = 998;
  mainFace.frustumCulled = false;
  group.add(mainFace);

  // Ma Da wet reaching drowned hands gripping screen edges from below (real Blender 3D mada_hands_pov.glb!)
  const maDaHands = new THREE.Group();
  const realHands = assets.cloneNormalized('custom_mada_hands_pov', 0.44);
  if (realHands) {
    realHands.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        const mesh = o as THREE.Mesh;
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        const cloned = mats.map((m) => {
          const src = m as THREE.MeshLambertMaterial;
          return new THREE.MeshBasicMaterial({
            color: src.color ? src.color.clone().multiplyScalar(1.35) : 0x2a3b34,
            fog: false,
            depthTest: false,
            depthWrite: false,
          });
        });
        mesh.material = Array.isArray(mesh.material) ? cloned : cloned[0];
        mesh.renderOrder = 1000;
        mesh.frustumCulled = false;
      }
    });
    realHands.position.set(0, -0.34, 0.08);
    maDaHands.add(realHands);
  } else {
    const handMat = new THREE.MeshBasicMaterial({
      color: 0x1d2925,
      fog: false,
      depthTest: false,
      depthWrite: false,
    });
    for (const side of [-1, 1]) {
      const forearm = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.34, 0.06), handMat);
      forearm.position.set(side * 0.24, -0.18, 0.06);
      forearm.rotation.set(0.35, 0, -side * 0.32);
      forearm.renderOrder = 1000;
      forearm.frustumCulled = false;
      maDaHands.add(forearm);
    }
  }
  maDaHands.visible = false;
  group.add(maDaHands);

  // Flanking double-exposure shadow faces for Ma Giấu 3-direction surround ambush!
  const flankFaces = new THREE.Group();
  const flankMat = new THREE.MeshBasicMaterial({
    map: textures.jumpscareFace,
    color: 0x89d6c6,
    transparent: true,
    opacity: 0.72,
    fog: false,
    depthTest: false,
    depthWrite: false,
  });
  const flankGeo = buildCurvedCard(0.5);
  const leftFlank = new THREE.Mesh(flankGeo, flankMat);
  leftFlank.position.set(-0.36, 0.03, 0.07);
  leftFlank.rotation.y = 0.48;
  leftFlank.renderOrder = 999;
  leftFlank.frustumCulled = false;
  const rightFlank = new THREE.Mesh(flankGeo, flankMat);
  rightFlank.position.set(0.36, -0.02, 0.07);
  rightFlank.rotation.y = -0.48;
  rightFlank.renderOrder = 999;
  rightFlank.frustumCulled = false;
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
      case 'nonla_faceless':
        faceMat.map = textures.jumpscareNonLaFaceless;
        faceMat.color.setHex(0xf6f8f4);
        break;
      case 'darkness_lure':
        faceMat.map = textures.jumpscareDarknessLure;
        faceMat.color.setHex(0xffe4bc);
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
