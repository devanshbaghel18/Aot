import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { WORLD_CONFIG } from '../../config/gameConfig';
import { useGameStore } from '../../state/gameStore';

const WATER_VERTEX = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldPos;
  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const WATER_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform vec3 uDeepColor;
  uniform vec3 uShallowColor;
  uniform vec3 uSkyColor;
  uniform vec3 uFoamColor;
  varying vec2 vUv;
  varying vec3 vWorldPos;

  void main() {
    // Dual scrolling ripple waves flowing gently South (+Z) along the canal
    float flow1 = sin(vWorldPos.z * 0.28 - uTime * 1.65 + sin(vWorldPos.x * 0.65 + uTime * 0.7) * 1.1);
    float flow2 = sin(vWorldPos.z * 0.52 - uTime * 2.15 - vWorldPos.x * 0.48);
    float ripple = (flow1 * 0.55 + flow2 * 0.45) * 0.5 + 0.5;

    // Edge distance for crisp subtle stone-bank shoreline foam
    float edgeDist = min(vUv.x, 1.0 - vUv.x);
    float bankFoam = smoothstep(0.095, 0.0, edgeDist + (ripple - 0.5) * 0.03);

    vec3 col = mix(uDeepColor, uShallowColor, ripple * 0.55 + (1.0 - smoothstep(0.0, 0.25, edgeDist)) * 0.22);
    // Subtle sun/sky specular glint across wave crests
    float glint = pow(ripple, 7.0) * 0.28;
    col += uSkyColor * glint;
    col = mix(col, uFoamColor, bankFoam * 0.42);

    gl_FragColor = vec4(col, 0.94);
  }
`;

/**
 * Animated GLSL canal water flowing North -> South through the Shiganshina district.
 * Automatically adapts tint to Daylight / Breach Sunset / Night Watch lighting moods!
 */
export function CanalWater() {
  const mood = useGameStore((s) => s.mood);
  const matRef = useRef<THREE.ShaderMaterial | null>(null);

  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: WATER_VERTEX,
        fragmentShader: WATER_FRAGMENT,
        transparent: true,
        uniforms: {
          uTime: { value: 0 },
          uDeepColor: { value: new THREE.Color('#27444F') },
          uShallowColor: { value: new THREE.Color('#456E7A') },
          uSkyColor: { value: new THREE.Color('#DFE6E4') },
          uFoamColor: { value: new THREE.Color('#E8ECE8') },
        },
      }),
    [],
  );

  useEffect(() => {
    matRef.current = material;
    return () => material.dispose();
  }, [material]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    if (!matRef.current) return;
    if (!useGameStore.getState().photoMode) {
      matRef.current.uniforms.uTime.value += dt;
    }
    if (mood === 'sunset') {
      matRef.current.uniforms.uDeepColor.value.set('#3E5663');
      matRef.current.uniforms.uShallowColor.value.set('#7D8B8E');
      matRef.current.uniforms.uSkyColor.value.set('#FFD09E');
    } else if (mood === 'night') {
      matRef.current.uniforms.uDeepColor.value.set('#1E3245');
      matRef.current.uniforms.uShallowColor.value.set('#3A5A75');
      matRef.current.uniforms.uSkyColor.value.set('#B4D4F2');
    } else {
      matRef.current.uniforms.uDeepColor.value.set('#3A6475');
      matRef.current.uniforms.uShallowColor.value.set('#6496A4');
      matRef.current.uniforms.uSkyColor.value.set('#EBF2F4');
    }
  });

  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.06, 45]} material={material} receiveShadow>
      <planeGeometry args={[WORLD_CONFIG.canalWidth, 690, 1, 1]} />
    </mesh>
  );
}
