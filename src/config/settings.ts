export type TouchControlsMode = 'auto' | 'on' | 'off';
export type WeatherMode = 'auto' | 'clear' | 'rain' | 'embers';

export interface GameSettings {
  mouseSensitivity: number; // multiplier 0.4 .. 2.0
  fovOffset: number; // -8 .. +16 degrees
  invertY: boolean;
  masterVolume: number; // 0 .. 1
  touchControls: TouchControlsMode;
  weather: WeatherMode;
  musicEnabled: boolean;
}

export interface ChallengeModifiers {
  hardcore: boolean;
  realismGas: boolean;
  infiniteGas?: boolean;
  allAbnormals: boolean;
  nightFog: boolean;
}

const SETTINGS_KEY = 'aot_wall_city_settings_v1';
const RING_BEST_KEY = 'aot_wall_city_ring_best_v1';

export const DEFAULT_SETTINGS: GameSettings = {
  mouseSensitivity: 1.0,
  fovOffset: 0,
  invertY: false,
  masterVolume: 0.5,
  touchControls: 'auto',
  weather: 'auto',
  musicEnabled: true,
};

export function loadSettings(): GameSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    return { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Partial<GameSettings>) };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(s: GameSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
  } catch {
    // ignore
  }
}

export function loadRingBestTime(): number | null {
  try {
    const raw = localStorage.getItem(RING_BEST_KEY);
    if (!raw) return null;
    const n = Number(raw);
    return Number.isFinite(n) && n > 0 ? n : null;
  } catch {
    return null;
  }
}

export function saveRingBestTime(seconds: number): number {
  const prev = loadRingBestTime();
  const best = prev === null ? seconds : Math.min(prev, seconds);
  try {
    localStorage.setItem(RING_BEST_KEY, JSON.stringify(best));
  } catch {
    // ignore
  }
  return best;
}
