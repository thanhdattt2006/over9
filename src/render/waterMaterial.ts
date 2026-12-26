import * as THREE from 'three';
import { ps1Globals } from './ps1Material';

export interface CanalWaterUniforms {
  uTime: { value: number };
  uFlashPos: { value: THREE.Vector3 };
  uFlashDir: { value: THREE.Vector3 };
  uFlashOn: { value: number };
  uMoonVisibility: { value: number };
  uFogColor: { value: THREE.Color };
  uFogDensity: { value: number };
  uSnapRes: { value: THREE.Vector2 };
}

/**
 * Dark Murky Southern Mekong Canal Water Shader (v5 Horror Regrade — < 0.25ms GPU):
 * - Deep near-black murky silt/moss palette calibrated for vhsPass sRGB gamma (NEVER bright cyan!)
 * - Subtle rippling surface visible mostly inside the phone flashlight beam or faint delayed moonlight
 * - Seamless exponential FogExp2 merge into the pitch-black wetland night
 */
export function createCanalWaterMaterial(
  fogColor: THREE.Color,
  fogDensity: number
): { material: THREE.ShaderMaterial; uniforms: CanalWaterUniforms } {
  const uniforms: CanalWaterUniforms = {
    uTime: { value: 0 },
    uFlashPos: { value: new THREE.Vector3() },
    uFlashDir: { value: new THREE.Vector3(0, -0.5, -1) },
    uFlashOn: { value: 1.0 },
    uMoonVisibility: { value: 0.0 },
    uFogColor: { value: fogColor.clone() },
    uFogDensity: { value: fogDensity },
    uSnapRes: ps1Globals.uSnapRes,
  };

  const material = new THREE.ShaderMaterial({
    uniforms: uniforms as unknown as Record<string, THREE.IUniform>,
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform vec2 uSnapRes;
      varying vec3 vWorldPos;
      varying float vFogDepth;

      void main() {
        vec3 pos = position;
        vec4 worldPos = modelMatrix * vec4(pos, 1.0);
        // Slow murky canal swell
        float wave = sin(worldPos.x * 1.1 + uTime * 1.45) * 0.022 + cos(worldPos.z * 1.35 - uTime * 1.1) * 0.018;
        worldPos.y += wave;
        vWorldPos = worldPos.xyz;

        vec4 mvPosition = viewMatrix * worldPos;
        vFogDepth = -mvPosition.z;
        vec4 clipPos = projectionMatrix * mvPosition;
        if (clipPos.w > 0.05) {
          vec2 ndc = clipPos.xy / clipPos.w;
          vec2 snapped = floor(ndc * uSnapRes + 0.5) / uSnapRes;
          clipPos.xy = snapped * clipPos.w;
        }
        gl_Position = clipPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uFlashPos;
      uniform vec3 uFlashDir;
      uniform float uFlashOn;
      uniform float uMoonVisibility;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      varying vec3 vWorldPos;
      varying float vFogDepth;

      void main() {
        vec2 p = vWorldPos.xz;

        // Dual flowing murky canal ripples
        float w1 = sin(p.x * 2.3 + uTime * 1.45 + sin(p.y * 1.15)) * 0.5;
        float w2 = cos(p.y * 3.0 - uTime * 1.08 + p.x * 0.85) * 0.5;
        float w3 = sin((p.x - p.y) * 5.0 + uTime * 2.15) * 0.25;

        vec3 N = normalize(vec3((w1 + w3) * 0.24, 1.0, (w2 - w3) * 0.24));
        vec3 V = normalize(cameraPosition - vWorldPos);

        // Controlled low-energy grazing Fresnel so water stays ominous dark even at shallow angles
        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.6);

        // Murky near-black Mekong silt base + very faint night sky sheen (calibrated for linear->sRGB!)
        vec3 deepWater = vec3(0.0008, 0.0014, 0.0012);
        vec3 skyRefl = vec3(0.0030, 0.0044, 0.0050);
        vec3 col = mix(deepWater, skyRefl, fresnel * 0.36);

        // Faint delayed moonlight shimmer ONLY after the moon actually rises later in the journey
        if (uMoonVisibility > 0.01) {
          vec3 moonDir = normalize(vec3(-0.18, 0.36, -0.91));
          vec3 Hmoon = normalize(moonDir + V);
          float moonSpec = pow(max(dot(N, Hmoon), 0.0), 54.0);
          col += vec3(0.14, 0.18, 0.22) * moonSpec * 0.22 * uMoonVisibility;
        }

        // Warm murky silt reflection ONLY inside the player's phone flashlight beam
        if (uFlashOn > 0.05) {
          vec3 toFrag = vWorldPos - uFlashPos;
          float dist = length(toFrag);
          vec3 dirToFrag = toFrag / max(dist, 0.001);
          float spotCos = dot(dirToFrag, normalize(uFlashDir));
          float spotMask = smoothstep(0.80, 0.96, spotCos);
          float atten = 1.0 / (1.0 + dist * dist * 0.042);

          vec3 L = -dirToFrag;
          vec3 Hflash = normalize(L + V);
          float flashSpec = pow(max(dot(N, Hflash), 0.0), 28.0);
          float flashDiffuse = max(dot(N, L), 0.0) * 0.045;
          col += vec3(0.55, 0.48, 0.34) * (flashSpec * 0.42 + flashDiffuse) * spotMask * atten * uFlashOn;
        }

        // Barely perceptible dark oil-like ripple edges so flow reads subtly at PS1 resolution
        float crest = smoothstep(0.68, 0.96, (w1 + w2) * 0.5 + 0.5);
        col += vec3(0.0020, 0.0028, 0.0024) * crest;

        // Exponential FogExp2 matching scene.fog seamlessly
        float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * vFogDepth * vFogDepth);
        col = mix(col, uFogColor, clamp(fogFactor, 0.0, 1.0));

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  return { material, uniforms };
}
