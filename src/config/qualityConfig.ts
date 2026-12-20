export type QualityPreset = 'low' | 'balanced' | 'high';

export interface QualitySettings {
  preset: QualityPreset;
  label: string;
  shortDesc: string;
  dpr: [number, number];
  shadows: boolean;
  shadowMapSize: number;
  particleMultiplier: number;
  showDustMotes: boolean;
  showDistantDetails: boolean;
  /** Real CC0 Poly Haven 1K PBR albedo/normal/roughness maps (lazy-loaded only on GPU tier!) */
  useRealPbr: boolean;
  /** Real CC0 .hdr environment map IBL lighting */
  useHdri: boolean;
  /** Lazy-loaded @react-three/postprocessing (Bloom + Vignette + ToneMapping) */
  postProcessing: boolean;
}

const STORAGE_KEY = 'aot_wall_city_quality_v2';

export const QUALITY_PRESETS: Record<QualityPreset, QualitySettings> = {
  low: {
    preset: 'low',
    label: 'CPU Safe',
    shortDesc: 'No dedicated GPU · max FPS',
    dpr: [0.65, 1.0],
    shadows: false,
    shadowMapSize: 512,
    particleMultiplier: 0.45,
    showDustMotes: false,
    showDistantDetails: false,
    useRealPbr: false,
    useHdri: false,
    postProcessing: false,
  },
  balanced: {
    preset: 'balanced',
    label: 'Balanced',
    shortDesc: 'Modern iGPU / laptop',
    dpr: [0.9, 1.35],
    shadows: true,
    shadowMapSize: 1024,
    particleMultiplier: 0.8,
    showDustMotes: true,
    showDistantDetails: true,
    useRealPbr: false,
    useHdri: false,
    postProcessing: false,
  },
  high: {
    preset: 'high',
    label: 'GPU Realistic',
    shortDesc: 'Dedicated GPU · PBR + HDRI + FX',
    dpr: [1.0, 1.5],
    shadows: true,
    shadowMapSize: 2048,
    particleMultiplier: 1.0,
    showDustMotes: true,
    showDistantDetails: true,
    useRealPbr: true,
    useHdri: true,
    postProcessing: true,
  },
};

export interface DetectedGpuInfo {
  renderer: string;
  tier: QualityPreset;
  isDedicatedGpu: boolean;
  isSoftwareRenderer: boolean;
}

let cachedGpu: DetectedGpuInfo | null = null;

/**
 * Inspects WebGL renderer string once (zero ongoing cost) to distinguish
 * CPU software rasterizers / weak integrated GPUs from dedicated GPUs.
 */
export function detectGpuInfo(): DetectedGpuInfo {
  if (cachedGpu) return cachedGpu;
  let renderer = 'Unknown';
  try {
    const canvas = document.createElement('canvas');
    const gl =
      (canvas.getContext('webgl2') as WebGL2RenderingContext | null) ||
      (canvas.getContext('webgl') as WebGLRenderingContext | null);
    if (gl) {
      const dbg = gl.getExtension('WEBGL_debug_renderer_info');
      renderer = dbg
        ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '')
        : String(gl.getParameter(gl.RENDERER) || '');
      const lose = gl.getExtension('WEBGL_lose_context');
      lose?.loseContext();
    }
  } catch {
    renderer = 'CPU Fallback';
  }

  const lower = renderer.toLowerCase();
  const isSoftwareRenderer = /swiftshader|llvmpipe|software|microsoft basic|subzero/.test(lower);
  const isDedicatedGpu =
    !isSoftwareRenderer &&
    /nvidia|geforce|\brtx\b|\bgtx\b|quadro|radeon rx|radeon pro|arc a\d|apple m[1-9]/.test(lower);

  const tier: QualityPreset = isSoftwareRenderer
    ? 'low'
    : isDedicatedGpu
      ? 'high'
      : 'balanced';

  cachedGpu = { renderer: renderer || 'WebGL', tier, isDedicatedGpu, isSoftwareRenderer };
  return cachedGpu;
}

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
    return detectGpuInfo().tier;
  }
  return 'low';
}

export function saveQualityPreset(preset: QualityPreset): void {
  try {
    localStorage.setItem(STORAGE_KEY, preset);
  } catch {
    // ignore
  }
}
