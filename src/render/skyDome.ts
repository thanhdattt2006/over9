import * as THREE from 'three';

export interface NightSkyUniforms {
  uTime: { value: number };
  uCloudCover: { value: number };
  uMoonReveal: { value: number };
  uLightning: { value: number };
}

/**
 * Procedural Southern Vietnamese Night Sky Dome (1 Draw Call, ~672 tris, < 0.15ms GPU!):
 * - Replaces flat dead black void with a deep humid rural indigo-to-midnight night sky gradient
 * - 2-layer drifting FBM night storm clouds rolling organically overhead from frame 1
 * - Hazy cold moon sitting behind the cloud deck (muffled behind heavy storm clouds early on,
 *   then organically emerging through drifting cloud rifts after crossing Cầu Kênh 4!)
 * - Faint pinpoint starlight peeking through clear rifts
 * - Dramatic cloud-bank illumination whenever Heat Lightning flashes!
 */
export function createNightSkyDome(): { mesh: THREE.Mesh; uniforms: NightSkyUniforms } {
  const uniforms: NightSkyUniforms = {
    uTime: { value: 0 },
    uCloudCover: { value: 0.84 },
    uMoonReveal: { value: 0.14 },
    uLightning: { value: 0.0 },
  };

  const geo = new THREE.SphereGeometry(56, 24, 14);
  const mat = new THREE.ShaderMaterial({
    uniforms: uniforms as unknown as Record<string, THREE.IUniform>,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uCloudCover;
      uniform float uMoonReveal;
      uniform float uLightning;
      varying vec3 vDir;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.52;
        for (int i = 0; i < 4; i++) {
          v += a * noise(p);
          p = p * 2.04 + vec2(13.7, 9.2);
          a *= 0.48;
        }
        return v;
      }

      void main() {
        vec3 d = normalize(vDir);
        float h = clamp(d.y, 0.0, 1.0);

        // Humid Mekong night sky gradient (deep moody indigo horizon -> near-black midnight zenith)
        vec3 horizonCol = vec3(0.011, 0.020, 0.036);
        vec3 zenithCol  = vec3(0.002, 0.004, 0.009);
        vec3 col = mix(horizonCol, zenithCol, pow(h, 0.58));

        // Subtle warm village horizon haze behind spawn (+Z) near the Café side
        float southGlow = pow(max(d.z, 0.0), 4.0) * smoothstep(0.28, 0.0, h);
        col += vec3(0.014, 0.008, 0.003) * southGlow;

        // Moon direction fixed in the upper-left ahead sky (-Z, slightly -X)
        vec3 moonDir = normalize(vec3(-0.22, 0.30, -0.93));
        float moonCos = max(dot(d, moonDir), 0.0);

        // Project sky dome onto curved cloud plane for natural perspective depth
        vec2 skyUv = d.xz / (h + 0.24);
        float c1 = fbm(skyUv * 1.15 + vec2(uTime * 0.014, uTime * 0.007));
        float c2 = fbm(skyUv * 2.35 - vec2(uTime * 0.009, -uTime * 0.012));
        float cloudRaw = c1 * 0.65 + c2 * 0.35;

        // Smooth cloud mask shaped by uCloudCover (0.84 heavy overcast early -> 0.44 parting over cemetery!)
        float threshold = mix(0.62, 0.26, clamp(uCloudCover, 0.0, 1.0));
        float cloudMask = smoothstep(threshold - 0.14, threshold + 0.24, cloudRaw);
        cloudMask *= smoothstep(0.02, 0.18, h); // blend smoothly into dark ground fog at horizon

        // Subtle stars peeking through clear rifts high in the sky
        if (h > 0.12) {
          vec2 starCell = floor(skyUv * 42.0);
          float starSeed = hash(starCell);
          if (starSeed > 0.992) {
            float twinkle = 0.65 + 0.35 * sin(uTime * 2.4 + starSeed * 120.0);
            float starFade = (1.0 - cloudMask * 0.92) * smoothstep(0.12, 0.38, h);
            col += vec3(0.08, 0.10, 0.14) * twinkle * starFade;
          }
        }

        // Hazy moon disc + wide soft nocturnal moon halo (drifting clouds literally veil & pass across it!)
        float moonDisc = smoothstep(0.9968, 0.9986, moonCos);
        float moonHalo = pow(moonCos, 22.0) * 0.11 + pow(moonCos, 6.0) * 0.022;
        // Clouds dim the crisp disc while catching a haunting silver rim glow around the moon!
        float discThroughClouds = moonDisc * (1.0 - cloudMask * mix(0.92, 0.55, uMoonReveal));
        float haloThroughClouds = moonHalo * mix(0.28, 1.0, uMoonReveal);
        col += vec3(0.38, 0.46, 0.58) * discThroughClouds * mix(0.22, 1.0, uMoonReveal);
        col += vec3(0.16, 0.22, 0.32) * haloThroughClouds;

        // Dark brooding cloud bodies + subtle silver moonlit cloud edges
        float moonRim = pow(moonCos, 5.0) * smoothstep(0.2, 0.78, cloudRaw) * (1.0 - cloudMask * 0.45);
        vec3 cloudBase = vec3(0.005, 0.008, 0.014);
        vec3 cloudEdge = vec3(0.032, 0.044, 0.064) * mix(0.45, 1.15, uMoonReveal);
        vec3 cloudCol = mix(cloudBase, cloudEdge, smoothstep(0.32, 0.85, c2) * 0.55 + moonRim * 1.4);

        // Heat Lightning dramatically illuminates the entire drifting cloud bank!
        cloudCol += vec3(0.22, 0.30, 0.45) * uLightning * (0.45 + c2 * 0.9);
        col += vec3(0.06, 0.09, 0.14) * uLightning * smoothstep(0.0, 0.5, h);

        col = mix(col, cloudCol, cloudMask * 0.86);

        // Fade below horizon seamlessly to ground fog color (0x050911 linear ~ 0.002, 0.004, 0.008)
        float belowHorizon = smoothstep(0.06, -0.04, d.y);
        col = mix(col, vec3(0.002, 0.004, 0.008), belowHorizon);

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  return { mesh, uniforms };
}
