import { useEffect } from 'react';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';
import { useGameStore } from '../../state/gameStore';

/**
 * Lazy-loaded real CC0 Poly Haven .hdr environment map (kloppenheim_06_puresky_1k.hdr).
 * Only mounted when QualityPreset === 'high' (GPU Realistic Mode).
 */
export default function GpuHdriEnvironment() {
  const { gl, scene } = useThree();
  const mood = useGameStore((s) => s.mood);

  useEffect(() => {
    let cancelled = false;
    let envRT: THREE.WebGLRenderTarget | null = null;
    const prevEnv = scene.environment;

    const pmrem = new THREE.PMREMGenerator(gl);
    pmrem.compileEquirectangularShader();

    const loader = new RGBELoader();
    loader.load(
      '/hdri/sky_morning.hdr',
      (hdr) => {
        if (cancelled) {
          hdr.dispose();
          pmrem.dispose();
          return;
        }
        hdr.mapping = THREE.EquirectangularReflectionMapping;
        envRT = pmrem.fromEquirectangular(hdr);
        scene.environment = envRT.texture;
        // Tune IBL intensity by mood so night stays moody & sunset stays warm
        const s = scene as THREE.Scene & { environmentIntensity?: number };
        if ('environmentIntensity' in s) {
          s.environmentIntensity = mood === 'night' ? 0.35 : mood === 'sunset' ? 0.72 : 1.05;
        }
        hdr.dispose();
        pmrem.dispose();
      },
      undefined,
      () => {
        // Fallback gracefully to Atmosphere's baked procedural sky IBL
        pmrem.dispose();
      },
    );

    return () => {
      cancelled = true;
      if (envRT) envRT.dispose();
      scene.environment = prevEnv;
    };
  }, [gl, scene, mood]);

  return null;
}
