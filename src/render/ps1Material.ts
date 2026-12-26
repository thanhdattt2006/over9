import * as THREE from 'three';

/**
 * Shared PS1 vertex-snapping uniforms updated globally by the horror director.
 * Lower resolution = heavier PS1 geometry wobble during high dread/hallucinations.
 */
export const ps1Globals = {
  uSnapRes: { value: new THREE.Vector2(260, 195) },
  uWobbleIntensity: { value: 1.0 },
};

export function setPS1DreadWobble(dread: number): void {
  const clamped = Math.max(0, Math.min(1, dread));
  const x = Math.round(280 - clamped * 115);
  const y = Math.round(210 - clamped * 85);
  ps1Globals.uSnapRes.value.set(x, y);
  ps1Globals.uWobbleIntensity.value = 1.0 + clamped * 0.6;
}

export interface PS1MaterialOptions {
  color?: THREE.ColorRepresentation;
  map?: THREE.Texture | null;
  emissive?: THREE.ColorRepresentation;
  emissiveIntensity?: number;
  transparent?: boolean;
  opacity?: number;
  alphaTest?: number;
  side?: THREE.Side;
  flatShading?: boolean;
  fog?: boolean;
  unlit?: boolean;
  depthWrite?: boolean;
}

/**
 * Injects PlayStation 1 screen-space vertex quantization into a Three.js material.
 */
export function applyPS1VertexSnap<T extends THREE.Material>(material: T): T {
  const prevCompile = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    if (prevCompile) {
      prevCompile(shader, renderer);
    }
    shader.uniforms.uSnapRes = ps1Globals.uSnapRes;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <common>',
      `#include <common>
uniform vec2 uSnapRes;`
    );
    shader.vertexShader = shader.vertexShader.replace(
      '#include <project_vertex>',
      `vec4 mvPosition = vec4( transformed, 1.0 );
#ifdef USE_BATCHING
  mvPosition = batchingMatrix * mvPosition;
#endif
#ifdef USE_INSTANCING
  mvPosition = instanceMatrix * mvPosition;
#endif
mvPosition = modelViewMatrix * mvPosition;
vec4 clipPos = projectionMatrix * mvPosition;
if (clipPos.w > 0.05) {
  vec2 ndc = clipPos.xy / clipPos.w;
  vec2 snapped = floor(ndc * uSnapRes + 0.5) / uSnapRes;
  clipPos.xy = snapped * clipPos.w;
}
gl_Position = clipPos;`
    );
  };
  material.customProgramCacheKey = () => 'ps1-vertex-snap-v1';
  return material;
}

export function createPS1Material(opts: PS1MaterialOptions = {}): THREE.Material {
  if (opts.unlit) {
    const mat = new THREE.MeshBasicMaterial({
      color: opts.color ?? 0xffffff,
      map: opts.map ?? null,
      transparent: opts.transparent ?? false,
      opacity: opts.opacity ?? 1,
      alphaTest: opts.alphaTest ?? 0,
      side: opts.side ?? THREE.FrontSide,
      fog: opts.fog ?? true,
      depthWrite: opts.depthWrite ?? true,
    });
    return applyPS1VertexSnap(mat);
  }

  const mat = new THREE.MeshLambertMaterial({
    color: opts.color ?? 0xffffff,
    map: opts.map ?? null,
    emissive: opts.emissive ?? 0x000000,
    emissiveIntensity: opts.emissiveIntensity ?? 1.0,
    transparent: opts.transparent ?? false,
    opacity: opts.opacity ?? 1,
    alphaTest: opts.alphaTest ?? 0,
    side: opts.side ?? THREE.FrontSide,
    flatShading: opts.flatShading ?? true,
    fog: opts.fog ?? true,
    depthWrite: opts.depthWrite ?? true,
  });
  return applyPS1VertexSnap(mat);
}
