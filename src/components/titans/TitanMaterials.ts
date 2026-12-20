import * as THREE from 'three';

function createRng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Generates an authentic écorché striated muscle CanvasTexture pair (color + bump + roughness)
 * for the skinless Colossal Titan: deep crimson/maroon fiber bundles separated by pale ivory fascia.
 */
function buildColossalMuscleMaps() {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  const bumpCanvas = document.createElement('canvas');
  colorCanvas.width = bumpCanvas.width = size;
  colorCanvas.height = bumpCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d')!;
  const bCtx = bumpCanvas.getContext('2d')!;
  const rand = createRng(9901);

  // Base raw crimson muscle tissue
  cCtx.fillStyle = '#74221C';
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  // Dense parallel vertical/slightly wavy striated muscle fiber bundles
  for (let i = 0; i < 240; i++) {
    const x = rand() * size;
    const w = 1.6 + rand() * 5.2;
    const shade = rand();
    const r = Math.round(92 + shade * 68);
    const g = Math.round(24 + shade * 24);
    const b = Math.round(20 + shade * 18);
    cCtx.strokeStyle = `rgba(${r},${g},${b},0.65)`;
    cCtx.lineWidth = w;
    cCtx.beginPath();
    cCtx.moveTo(x, 0);
    for (let y = 0; y <= size; y += 32) {
      cCtx.lineTo(x + Math.sin(y * 0.025 + i) * 4.5, y);
    }
    cCtx.stroke();

    const bv = Math.round(70 + shade * 145);
    bCtx.strokeStyle = `rgba(${bv},${bv},${bv},0.72)`;
    bCtx.lineWidth = w * 0.85;
    bCtx.beginPath();
    bCtx.moveTo(x, 0);
    for (let y = 0; y <= size; y += 32) {
      bCtx.lineTo(x + Math.sin(y * 0.025 + i) * 4.5, y);
    }
    bCtx.stroke();
  }

  // Pale ivory tendon / fascia striations crisscrossing the bundles
  for (let i = 0; i < 26; i++) {
    const x = rand() * size;
    const w = 1.2 + rand() * 3.0;
    cCtx.strokeStyle = `rgba(218, 198, 178, ${0.24 + rand() * 0.36})`;
    cCtx.lineWidth = w;
    cCtx.beginPath();
    cCtx.moveTo(x, 0);
    cCtx.bezierCurveTo(
      x + (rand() - 0.5) * 48,
      size * 0.33,
      x + (rand() - 0.5) * 48,
      size * 0.66,
      x + (rand() - 0.5) * 20,
      size,
    );
    cCtx.stroke();

    bCtx.strokeStyle = 'rgba(235,235,235,0.65)';
    bCtx.lineWidth = w;
    bCtx.beginPath();
    bCtx.moveTo(x, 0);
    bCtx.bezierCurveTo(
      x + (rand() - 0.5) * 48,
      size * 0.33,
      x + (rand() - 0.5) * 48,
      size * 0.66,
      x + (rand() - 0.5) * 20,
      size,
    );
    bCtx.stroke();
  }

  // Dark recessed inter-bundle grooves for dramatic sunlight sculpting
  for (let i = 0; i < 42; i++) {
    const x = rand() * size;
    cCtx.strokeStyle = 'rgba(42, 10, 9, 0.55)';
    cCtx.lineWidth = 1.2 + rand() * 2.4;
    cCtx.beginPath();
    cCtx.moveTo(x, 0);
    cCtx.lineTo(x + (rand() - 0.5) * 14, size);
    cCtx.stroke();
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2, 2);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(2, 2);

  return { map, bumpMap };
}

/**
 * Generates weathered fleshy skin PBR maps with pores, veins, and stretch marks for Pure/Abnormal Titans.
 */
function buildTitanSkinMaps() {
  const size = 256;
  const colorCanvas = document.createElement('canvas');
  const bumpCanvas = document.createElement('canvas');
  colorCanvas.width = bumpCanvas.width = size;
  colorCanvas.height = bumpCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d')!;
  const bCtx = bumpCanvas.getContext('2d')!;
  const rand = createRng(4407);

  cCtx.fillStyle = '#D8C7B8';
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  // Subtle organic mottling / bruised flesh tones
  for (let i = 0; i < 90; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 10 + rand() * 26;
    const g = cCtx.createRadialGradient(x, y, 2, x, y, r);
    const warm = rand() > 0.45;
    g.addColorStop(0, warm ? 'rgba(175,112,92,0.18)' : 'rgba(120,88,78,0.14)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    cCtx.fillStyle = g;
    cCtx.beginPath();
    cCtx.arc(x, y, r, 0, Math.PI * 2);
    cCtx.fill();
  }

  // Faint subcutaneous muscle lines & pores
  for (let i = 0; i < 55; i++) {
    const x = rand() * size;
    cCtx.strokeStyle = `rgba(110,68,58,${0.08 + rand() * 0.14})`;
    cCtx.lineWidth = 1 + rand() * 2;
    cCtx.beginPath();
    cCtx.moveTo(x, 0);
    cCtx.lineTo(x + (rand() - 0.5) * 18, size);
    cCtx.stroke();

    const bv = Math.round(90 + rand() * 90);
    bCtx.strokeStyle = `rgba(${bv},${bv},${bv},0.35)`;
    bCtx.lineWidth = 1.5;
    bCtx.beginPath();
    bCtx.moveTo(x, 0);
    bCtx.lineTo(x + (rand() - 0.5) * 18, size);
    bCtx.stroke();
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(1.5, 1.5);
  map.colorSpace = THREE.SRGBColorSpace;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(1.5, 1.5);

  return { map, bumpMap };
}

export interface TitanMaterialCache {
  colossalMuscle: THREE.MeshStandardMaterial;
  colossalMuscleDark: THREE.MeshStandardMaterial;
  colossalBone: THREE.MeshStandardMaterial;
  colossalCoreGlow: THREE.MeshStandardMaterial;
  armoredPlate: THREE.MeshStandardMaterial;
  armoredPlateCracked: THREE.MeshStandardMaterial;
  beastFur: THREE.MeshStandardMaterial;
  pureSkinBaseMap: THREE.CanvasTexture;
  pureSkinBumpMap: THREE.CanvasTexture;
  bone: THREE.MeshStandardMaterial;
  mouthDark: THREE.MeshStandardMaterial;
}

let cached: TitanMaterialCache | null = null;

export function getTitanMaterials(): TitanMaterialCache {
  if (cached) return cached;

  const cMaps = buildColossalMuscleMaps();
  const sMaps = buildTitanSkinMaps();

  cached = {
    colossalMuscle: new THREE.MeshStandardMaterial({
      map: cMaps.map,
      bumpMap: cMaps.bumpMap,
      bumpScale: 0.032,
      roughness: 0.48,
      metalness: 0.06,
      color: '#D8968B',
    }),
    colossalMuscleDark: new THREE.MeshStandardMaterial({
      map: cMaps.map,
      bumpMap: cMaps.bumpMap,
      bumpScale: 0.038,
      roughness: 0.56,
      metalness: 0.04,
      color: '#8E4940',
    }),
    colossalBone: new THREE.MeshStandardMaterial({
      color: '#DFD2C0',
      roughness: 0.62,
      metalness: 0.05,
    }),
    colossalCoreGlow: new THREE.MeshStandardMaterial({
      color: '#7A251B',
      emissive: '#FF5A2E',
      emissiveIntensity: 0.15,
      roughness: 0.42,
    }),
    armoredPlate: new THREE.MeshStandardMaterial({
      color: '#D4C3A3',
      bumpMap: sMaps.bumpMap,
      bumpScale: 0.025,
      roughness: 0.36,
      metalness: 0.28,
    }),
    armoredPlateCracked: new THREE.MeshStandardMaterial({
      color: '#7A4236',
      map: cMaps.map,
      bumpMap: cMaps.bumpMap,
      bumpScale: 0.035,
      roughness: 0.55,
      metalness: 0.1,
    }),
    beastFur: new THREE.MeshStandardMaterial({
      color: '#4E3929',
      bumpMap: cMaps.bumpMap,
      bumpScale: 0.045,
      roughness: 0.94,
      metalness: 0.02,
    }),
    pureSkinBaseMap: sMaps.map,
    pureSkinBumpMap: sMaps.bumpMap,
    bone: new THREE.MeshStandardMaterial({
      color: '#E5DAC8',
      roughness: 0.52,
    }),
    mouthDark: new THREE.MeshStandardMaterial({
      color: '#2B1412',
      roughness: 0.94,
    }),
  };

  return cached;
}

const pooledPureMaterials = new Map<string, THREE.MeshStandardMaterial>();

/**
 * Pooled Pure/Abnormal Titan skin & muscle materials keyed by hex + roughness.
 * Eliminates per-wave GPU material leaks and redundant shader recompiles!
 */
export function getPooledPureMaterial(color: string, roughness = 0.72): THREE.MeshStandardMaterial {
  const key = `${color}_${roughness.toFixed(2)}`;
  const existing = pooledPureMaterials.get(key);
  if (existing) return existing;
  const base = getTitanMaterials();
  const mat = new THREE.MeshStandardMaterial({
    color,
    map: base.pureSkinBaseMap,
    bumpMap: base.pureSkinBumpMap,
    bumpScale: 0.016,
    roughness,
    metalness: 0.03,
  });
  pooledPureMaterials.set(key, mat);
  return mat;
}
