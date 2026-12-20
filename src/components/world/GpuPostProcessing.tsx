import { EffectComposer, Bloom, Vignette, BrightnessContrast, ToneMapping } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import * as THREE from 'three';

/**
 * Lazy-loaded GPU Realistic Mode post-processing pipeline.
 * NEVER imported or bundled into the CPU Safe / Balanced render path!
 */
export default function GpuPostProcessing() {
  return (
    <EffectComposer multisampling={0} frameBufferType={THREE.HalfFloatType}>
      <Bloom
        mipmapBlur
        luminanceThreshold={1.06}
        intensity={0.28}
        radius={0.62}
      />
      <BrightnessContrast brightness={-0.015} contrast={0.08} />
      <Vignette offset={0.3} darkness={0.32} />
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
    </EffectComposer>
  );
}
