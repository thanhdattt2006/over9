export type RenderScalePreset = 'low' | 'med' | 'high';
export type VHSIntensityPreset = 'off' | 'subtle' | 'heavy';

export interface GameSettings {
  masterVolume: number;
  ambienceVolume: number;
  sfxVolume: number;
  brightness: number;
  renderScale: RenderScalePreset;
  vhsIntensity: VHSIntensityPreset;
  mouseSensitivity: number;
  invertY: boolean;
  showFps: boolean;
}

const STORAGE_KEY = 'qua_chin_gio_settings_v3';

export const DEFAULT_SETTINGS: GameSettings = {
  masterVolume: 0.85,
  ambienceVolume: 0.85,
  sfxVolume: 0.9,
  brightness: 1.08,
  renderScale: 'med',
  vhsIntensity: 'subtle',
  mouseSensitivity: 1.0,
  invertY: false,
  showFps: true,
};

export function loadSettings(): GameSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    return {
      masterVolume: clampNum(parsed.masterVolume, 0, 1, DEFAULT_SETTINGS.masterVolume),
      ambienceVolume: clampNum(parsed.ambienceVolume, 0, 1, DEFAULT_SETTINGS.ambienceVolume),
      sfxVolume: clampNum(parsed.sfxVolume, 0, 1, DEFAULT_SETTINGS.sfxVolume),
      brightness: clampNum(parsed.brightness, 0.75, 1.55, DEFAULT_SETTINGS.brightness),
      renderScale:
        parsed.renderScale === 'low' || parsed.renderScale === 'med' || parsed.renderScale === 'high'
          ? parsed.renderScale
          : DEFAULT_SETTINGS.renderScale,
      vhsIntensity:
        parsed.vhsIntensity === 'off' || parsed.vhsIntensity === 'subtle' || parsed.vhsIntensity === 'heavy'
          ? parsed.vhsIntensity
          : DEFAULT_SETTINGS.vhsIntensity,
      mouseSensitivity: clampNum(parsed.mouseSensitivity, 0.4, 2.0, DEFAULT_SETTINGS.mouseSensitivity),
      invertY: Boolean(parsed.invertY ?? DEFAULT_SETTINGS.invertY),
      showFps: parsed.showFps !== undefined ? Boolean(parsed.showFps) : DEFAULT_SETTINGS.showFps,
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(s: GameSettings): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
  } catch {
    // Ignore storage errors in private mode
  }
}

function clampNum(v: unknown, min: number, max: number, fallback: number): number {
  if (typeof v !== 'number' || Number.isNaN(v)) return fallback;
  return Math.max(min, Math.min(max, v));
}
