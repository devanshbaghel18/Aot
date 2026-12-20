import * as THREE from 'three';
import type { CityMaterialSet } from './CityMaterials';

interface PbrTriple {
  diff: THREE.Texture;
  nor: THREE.Texture;
  rough: THREE.Texture;
}

const pbrCache = new Map<string, Promise<PbrTriple>>();

function loadPbrTriple(prefix: string, repeatX: number, repeatY: number): Promise<PbrTriple> {
  const key = `${prefix}_${repeatX}x${repeatY}`;
  const cached = pbrCache.get(key);
  if (cached) return cached;

  const loader = new THREE.TextureLoader();
  const loadOne = (url: string, isColor: boolean) =>
    new Promise<THREE.Texture>((resolve, reject) => {
      loader.load(
        url,
        (tex) => {
          tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
          tex.repeat.set(repeatX, repeatY);
          tex.anisotropy = 8;
          if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
          resolve(tex);
        },
        undefined,
        reject,
      );
    });

  const promise = Promise.all([
    loadOne(`/textures/${prefix}_diff.jpg`, true),
    loadOne(`/textures/${prefix}_nor.jpg`, false),
    loadOne(`/textures/${prefix}_rough.jpg`, false),
  ]).then(([diff, nor, rough]) => ({ diff, nor, rough }));

  pbrCache.set(key, promise);
  return promise;
}

const appliedWeakSet = new WeakSet<CityMaterialSet>();

/**
 * Dynamically upgrades WalledCity materials to real CC0 Poly Haven 1K PBR sets
 * ONLY when GPU Realistic Mode is active (CPU Safe Mode downloads ZERO external textures!).
 */
export async function loadRealPbrSet(materials: CityMaterialSet): Promise<void> {
  if (appliedWeakSet.has(materials)) return;
  appliedWeakSet.add(materials);

  try {
    const [stoneWall, stoneTower, cobble, roof, grass] = await Promise.all([
      loadPbrTriple('stone_wall', 5, 2.5),
      loadPbrTriple('stone_wall', 2.2, 4.5),
      loadPbrTriple('cobble', 44, 44),
      loadPbrTriple('roof_clay', 3, 2.5),
      loadPbrTriple('grass', 56, 56),
    ]);

    const apply = (
      mat: THREE.MeshStandardMaterial,
      triple: PbrTriple,
      normalScale = 1.0,
      tint = '#FFFFFF',
    ) => {
      mat.color.set(tint);
      mat.map = triple.diff;
      mat.bumpMap = null;
      mat.normalMap = triple.nor;
      mat.normalScale.set(normalScale, normalScale);
      mat.roughnessMap = triple.rough;
      mat.roughness = 1.0;
      mat.needsUpdate = true;
    };

    apply(materials.stoneWall, stoneWall, 1.15, '#D6D0C6');
    apply(materials.stoneTower, stoneTower, 1.05, '#D4CEC4');
    apply(materials.cobble, cobble, 1.25, '#CFC9C0');
    apply(materials.roofTerracotta, roof, 1.2, '#D8BFB4');
    apply(materials.grass, grass, 0.9, '#C2CCA8');
  } catch {
    appliedWeakSet.delete(materials);
  }
}
