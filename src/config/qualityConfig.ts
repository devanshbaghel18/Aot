export type QualityPreset = 'low' | 'balanced' | 'high';

export interface QualitySettings {
  preset: QualityPreset;
  dpr: [number, number];
  shadows: boolean;
  shadowMapSize: number;
  particleMultiplier: number;
  showDustMotes: boolean;
  showDistantDetails: boolean;
}

const STORAGE_KEY = 'aot_wall_city_quality_v1';

export const QUALITY_PRESETS: Record<QualityPreset, QualitySettings> = {
  low: {
    preset: 'low',
    dpr: [0.75, 1.0],
    shadows: false,
    shadowMapSize: 512,
    particleMultiplier: 0.45,
    showDustMotes: false,
    showDistantDetails: false,
  },
  balanced: {
    preset: 'balanced',
    dpr: [1, 1.5],
    shadows: true,
    shadowMapSize: 1024,
    particleMultiplier: 0.8,
    showDustMotes: true,
    showDistantDetails: true,
  },
  high: {
    preset: 'high',
    dpr: [1, 2],
    shadows: true,
    shadowMapSize: 2048,
    particleMultiplier: 1.0,
    showDustMotes: true,
    showDistantDetails: true,
  },
};

export function detectDefaultQuality(): QualityPreset {
  try {
    const saved = localStorage.getItem(STORAGE_KEY) as QualityPreset | null;
    if (saved && saved in QUALITY_PRESETS) return saved;
  } catch {
    // ignore storage errors
  }

  if (typeof window !== 'undefined') {
    const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
    const small = window.innerWidth < 820;
    if (coarse || small) return 'low';
  }
  return 'balanced';
}

export function saveQualityPreset(preset: QualityPreset): void {
  try {
    localStorage.setItem(STORAGE_KEY, preset);
  } catch {
    // ignore
  }
}
