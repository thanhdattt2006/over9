import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import type { RenderScalePreset, VHSIntensityPreset } from '../game/settings';

export const RetroVHSShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uTime: { value: 0.0 },
    uPixelRes: { value: new THREE.Vector2(512, 288) },
    uChroma: { value: 0.0007 },
    uTrackingTear: { value: 0.0 },
    uScanlineAmt: { value: 0.016 },
    uGrain: { value: 0.028 },
    uVignette: { value: 0.44 },
    uChill: { value: 0.0 },
    uFlash: { value: 0.0 },
    uNegativeFlash: { value: 0.0 },
    uStaticSnow: { value: 0.0 },
    uSubmergeTint: { value: 0.0 },
    uEyelidBlackout: { value: 0.0 },
    uBrightness: { value: 1.08 },
    uCrtCurve: { value: 0.014 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform vec2 uPixelRes;
    uniform float uChroma;
    uniform float uTrackingTear;
    uniform float uScanlineAmt;
    uniform float uGrain;
    uniform float uVignette;
    uniform float uChill;
    uniform float uFlash;
    uniform float uNegativeFlash;
    uniform float uStaticSnow;
    uniform float uSubmergeTint;
    uniform float uEyelidBlackout;
    uniform float uBrightness;
    uniform float uCrtCurve;
    varying vec2 vUv;

    float rand(vec2 co) {
      return fract(sin(dot(co.xy, vec2(12.9898, 78.233))) * 43758.5453);
    }

    float bayer4x4(vec2 pos) {
      int x = int(mod(pos.x, 4.0));
      int y = int(mod(pos.y, 4.0));
      int idx = x + y * 4;
      if (idx == 0) return -0.5;
      if (idx == 1) return 0.0;
      if (idx == 2) return -0.375;
      if (idx == 3) return 0.125;
      if (idx == 4) return 0.5;
      if (idx == 5) return -0.25;
      if (idx == 6) return 0.375;
      if (idx == 7) return -0.125;
      if (idx == 8) return -0.3125;
      if (idx == 9) return 0.1875;
      if (idx == 10) return -0.4375;
      if (idx == 11) return 0.0625;
      if (idx == 12) return 0.3125;
      if (idx == 13) return -0.0625;
      if (idx == 14) return 0.4375;
      return -0.1875;
    }

    void main() {
      vec2 uv = vUv;

      // Subtle CRT curvature (0 when VHS off)
      vec2 centered = uv * 2.0 - 1.0;
      float r2 = dot(centered, centered);
      uv = uv + centered * (r2 * uCrtCurve);

      if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) {
        gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0);
        return;
      }

      // Underwater submersion wave ripple & murky dark green-black canal tint (Ma Da POV drag!)
      if (uSubmergeTint > 0.01) {
        uv.x += sin(uv.y * 22.0 + uTime * 7.5) * 0.012 * uSubmergeTint;
        uv.y += cos(uv.x * 16.0 - uTime * 5.2) * 0.009 * uSubmergeTint;
      }

      // Subtle VHS horizontal tracking band + glitch tear
      float bandPos = fract(uTime * 0.16);
      float inBand = smoothstep(0.05, 0.0, abs(uv.y - bandPos));
      float tearJitter = (rand(vec2(floor(uv.y * 84.0), floor(uTime * 24.0))) - 0.5);
      uv.x += inBand * tearJitter * (0.0018 + uTrackingTear * 0.032);
      uv.x += sin(uv.y * 28.0 + uTime * 11.0) * (uTrackingTear * 0.008);

      vec2 pixelPos = floor(uv * uPixelRes);
      vec2 pUv = (pixelPos + 0.5) / uPixelRes;

      // Controlled analog chromatic bleed (capped tight to prevent 7-color rainbow poles!)
      float edgeDist = length(pUv - 0.5);
      float ca = uChroma * (0.55 + edgeDist * 0.85);
      float r = texture2D(tDiffuse, pUv + vec2(ca, 0.0)).r;
      float g = texture2D(tDiffuse, pUv).g;
      float b = texture2D(tDiffuse, pUv - vec2(ca, 0.0)).b;
      vec3 linearCol = max(vec3(r, g, b), vec3(0.0)) * uBrightness;

      // Filmic soft shoulder + sRGB gamma encode
      linearCol = linearCol / (linearCol + vec3(0.65));
      vec3 col = pow(linearCol, vec3(1.0 / 2.15));
      col = smoothstep(vec3(0.015), vec3(0.99), col);

      // Subtle humid night grade (slightly desaturated to keep dark rural tone coherent)
      float luma = dot(col, vec3(0.299, 0.587, 0.114));
      col = mix(vec3(luma), col, 0.86);
      col = mix(col, vec3(col.r * 0.95, col.g * 1.0, col.b * 1.05), 0.18);

      // PS1 15-bit ordered Bayer dithering
      float levels = 32.0;
      float dither = bayer4x4(pixelPos) / levels;
      col = floor(clamp(col + dither, 0.0, 1.0) * levels + 0.5) / levels;

      // Scanlines & tape grain
      float scan = sin(vUv.y * uPixelRes.y * 3.14159265) * uScanlineAmt;
      col -= scan;
      float n = rand(pixelPos + fract(uTime * 60.0)) - 0.5;
      col += n * uGrain;
      col += vec3(inBand * (0.015 + uTrackingTear * 0.22) * rand(vec2(pUv.x * 160.0, uTime)));

      // Diegetic Yang-Flame icy edge chill
      float chillMask = smoothstep(0.32, 0.8, edgeDist) * uChill;
      col = mix(col, vec3(0.04, 0.1, 0.15), chillMask * 0.55);

      // Outer horror vignette
      float vig = smoothstep(0.92, 0.3, edgeDist * (1.02 + uVignette * 0.48));
      col *= mix(1.0 - uVignette * 0.78, 1.0, vig);

      // 2-Frame subliminal B&W negative flash (Beat 4 shock)
      if (uNegativeFlash > 0.01) {
        float lum = dot(col, vec3(0.299, 0.587, 0.114));
        vec3 neg = vec3(1.0 - smoothstep(0.15, 0.72, lum));
        col = mix(col, neg, clamp(uNegativeFlash, 0.0, 1.0));
      }

      col = mix(col, vec3(0.92, 0.96, 1.0), clamp(uFlash, 0.0, 1.0));

      // Murky dark underwater tint & murky depth absorption when dragged beneath Canal 4
      if (uSubmergeTint > 0.01) {
        vec3 canalMurk = vec3(0.02, 0.075, 0.068);
        col = mix(col * vec3(0.45, 0.85, 0.78), canalMurk, clamp(uSubmergeTint * 0.72, 0.0, 0.9));
      }

      if (uStaticSnow > 0.001) {
        float snow = rand(vec2(floor(vUv.x * 320.0), floor(vUv.y * 180.0)) + floor(uTime * 48.0));
        float bar = smoothstep(0.08, 0.0, abs(fract(vUv.y + uTime * 1.4) - 0.5));
        vec3 staticCol = vec3(snow * 0.42 + bar * 0.25);
        col = mix(col, staticCol, clamp(uStaticSnow, 0.0, 1.0));
      }

      // Human POV consciousness blackout / eyelids closing smoothly from top & bottom + edges!
      if (uEyelidBlackout > 0.005) {
        float lid = abs(vUv.y - 0.5) * 2.0;
        float closeEdge = 1.0 - smoothstep(1.05 - uEyelidBlackout * 1.18, 1.25 - uEyelidBlackout * 1.18, lid);
        col *= closeEdge * (1.0 - smoothstep(0.65, 1.0, uEyelidBlackout));
      }

      gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
    }
  `,
};

export interface VHSPipeline {
  composer: EffectComposer;
  vhsPass: ShaderPass;
  resize: (width: number, height: number, scalePreset?: RenderScalePreset) => void;
  update: (
    time: number,
    params: {
      dread: number;
      chill: number;
      trackingTear: number;
      flash: number;
      negativeFlash: number;
      staticSnow: number;
      submergeTint?: number;
      eyelidBlackout?: number;
      fatigue?: number;
      brightness: number;
      vhsIntensity: VHSIntensityPreset;
    }
  ) => void;
  render: () => void;
}

const SCALE_HEIGHTS: Record<RenderScalePreset, number> = {
  low: 216,
  med: 288,
  high: 360,
};

/**
 * True Low-Resolution PS1 Render Pipeline:
 * Renders the 3D scene directly at 216p/288p/360p into a NearestFilter WebGLRenderTarget
 * (10x-16x fewer fragment shading pixels than 1080p!) and upscales crisp via VHS ShaderPass.
 */
export function createVHSPipeline(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.Camera,
  initialScale: RenderScalePreset = 'med'
): VHSPipeline {
  let currentScale = initialScale;
  const rt = new THREE.WebGLRenderTarget(512, 288, {
    minFilter: THREE.NearestFilter,
    magFilter: THREE.NearestFilter,
    type: THREE.HalfFloatType,
  });

  const composer = new EffectComposer(renderer, rt);
  composer.setPixelRatio(1);
  composer.addPass(new RenderPass(scene, camera));

  const vhsPass = new ShaderPass(RetroVHSShader);
  composer.addPass(vhsPass);

  const resize = (width: number, height: number, scalePreset?: RenderScalePreset): void => {
    if (scalePreset) currentScale = scalePreset;
    const aspect = width / Math.max(1, height);
    const internalH = SCALE_HEIGHTS[currentScale];
    const internalW = Math.max(320, Math.round(internalH * aspect));
    composer.setSize(internalW, internalH);
    vhsPass.uniforms.uPixelRes.value.set(internalW, internalH);
  };

  resize(window.innerWidth, window.innerHeight, initialScale);

  const update: VHSPipeline['update'] = (time, params) => {
    vhsPass.uniforms.uTime.value = time;

    // Tight chroma caps eliminate rainbow poles while letting player choose Off / Subtle / Heavy
    let chroma = 0;
    let grain = 0.012;
    let scan = 0.0;
    let curve = 0.0;

    if (params.vhsIntensity === 'subtle') {
      chroma = 0.00055 + params.dread * 0.00075 + params.trackingTear * 0.0016;
      grain = 0.024 + params.dread * 0.032;
      scan = 0.015;
      curve = 0.014;
    } else if (params.vhsIntensity === 'heavy') {
      chroma = 0.0012 + params.dread * 0.0014 + params.trackingTear * 0.0022;
      grain = 0.038 + params.dread * 0.048;
      scan = 0.024;
      curve = 0.02;
    } else {
      chroma = params.trackingTear * 0.0012;
      grain = 0.01;
      scan = 0.0;
      curve = 0.0;
    }

    vhsPass.uniforms.uChroma.value = chroma;
    vhsPass.uniforms.uTrackingTear.value = params.vhsIntensity === 'off' ? params.trackingTear * 0.45 : params.trackingTear;
    vhsPass.uniforms.uGrain.value = grain;
    vhsPass.uniforms.uScanlineAmt.value = scan;
    vhsPass.uniforms.uCrtCurve.value = curve;
    const fatigue = params.fatigue ?? 0;
    const fatiguePulse = fatigue > 0.2 ? fatigue * (0.07 + 0.045 * Math.sin(time * 4.4)) : 0;
    vhsPass.uniforms.uVignette.value = 0.42 + params.dread * 0.3 + fatiguePulse;
    vhsPass.uniforms.uChill.value = params.chill;
    vhsPass.uniforms.uFlash.value = params.flash;
    vhsPass.uniforms.uNegativeFlash.value = params.negativeFlash;
    vhsPass.uniforms.uStaticSnow.value = params.staticSnow;
    vhsPass.uniforms.uSubmergeTint.value = params.submergeTint ?? 0.0;
    vhsPass.uniforms.uEyelidBlackout.value = params.eyelidBlackout ?? 0.0;
    vhsPass.uniforms.uBrightness.value = params.brightness;
  };

  return {
    composer,
    vhsPass,
    resize,
    update,
    render: () => composer.render(),
  };
}
