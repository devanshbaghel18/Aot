import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { playerRuntime, useGameStore } from '../../state/gameStore';

interface ScorchEntry {
  active: boolean;
  x: number;
  z: number;
  radius: number;
  smoking: boolean;
  age: number;
}

const SMOKE_PARTICLES = 40;

function buildScorchTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(64, 64, 8, 64, 64, 60);
  g.addColorStop(0, 'rgba(18, 15, 13, 0.86)');
  g.addColorStop(0.55, 'rgba(32, 26, 22, 0.52)');
  g.addColorStop(1, 'rgba(20, 16, 14, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildSmokeTex(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
  g.addColorStop(0, 'rgba(42, 38, 36, 0.55)');
  g.addColorStop(0.6, 'rgba(56, 52, 48, 0.25)');
  g.addColorStop(1, 'rgba(40, 38, 36, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Persistent City Battle Damage (2 draw calls total, zero Rapier rebuilds!):
 * - Ring buffer of charred crater scorch decals left by cannons, Thunder Spears & Attack Titan slams.
 * - Soft dark billowing smoke wisps rising from the freshest battle craters.
 */
export function BattleDamage() {
  const quality = useGameStore((s) => s.quality);
  const resetCounter = useGameStore((s) => s.resetCounter);
  const maxMarks = quality === 'low' ? 6 : quality === 'balanced' ? 12 : 16;

  const scorchTex = useMemo(() => buildScorchTexture(), []);
  const smokeTex = useMemo(() => buildSmokeTex(), []);
  const decalRefs = useRef<Array<THREE.Mesh | null>>([]);
  const marksRef = useRef<ScorchEntry[]>([]);
  const cursorRef = useRef(0);

  const smokePosArr = useMemo(() => new Float32Array(SMOKE_PARTICLES * 3), []);
  const smokeAgeArr = useMemo(() => new Float32Array(SMOKE_PARTICLES), []);
  const smokeGeoRef = useRef<THREE.BufferGeometry | null>(null);

  useEffect(() => {
    marksRef.current = Array.from({ length: maxMarks }, () => ({
      active: false,
      x: 0,
      z: 0,
      radius: 4,
      smoking: false,
      age: 0,
    }));
    cursorRef.current = 0;
    for (let i = 0; i < SMOKE_PARTICLES; i++) {
      smokePosArr[i * 3 + 1] = -999;
      smokeAgeArr[i] = Math.random() * 4.5;
    }
  }, [maxMarks, resetCounter, smokePosArr, smokeAgeArr]);

  useEffect(() => {
    return () => {
      scorchTex.dispose();
      smokeTex.dispose();
    };
  }, [scorchTex, smokeTex]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const store = useGameStore.getState();
    if (store.paused || store.photoMode) return;

    while (playerRuntime.scorchQueue.length > 0) {
      const ev = playerRuntime.scorchQueue.shift()!;
      const idx = cursorRef.current;
      cursorRef.current = (cursorRef.current + 1) % maxMarks;
      const entry = marksRef.current[idx];
      if (!entry) continue;
      entry.active = true;
      entry.x = ev.position.x;
      entry.z = ev.position.z;
      entry.radius = ev.radius;
      entry.smoking = ev.smoking !== false;
      entry.age = 0;
    }

    const smokingMarks: ScorchEntry[] = [];
    for (let i = 0; i < maxMarks; i++) {
      const m = marksRef.current[i];
      const mesh = decalRefs.current[i];
      if (!mesh) continue;
      if (!m || !m.active) {
        mesh.visible = false;
        continue;
      }
      m.age += dt;
      mesh.visible = true;
      mesh.position.set(m.x, 0.09, m.z);
      mesh.scale.setScalar(m.radius);
      if (m.smoking && m.age < 28) smokingMarks.push(m);
    }

    if (smokeGeoRef.current) {
      const attr = smokeGeoRef.current.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < SMOKE_PARTICLES; i++) {
        if (smokingMarks.length === 0) {
          smokePosArr[i * 3 + 1] = -999;
          continue;
        }
        smokeAgeArr[i] += dt;
        const life = 4.2;
        const host = smokingMarks[i % smokingMarks.length];
        if (smokeAgeArr[i] >= life || smokePosArr[i * 3 + 1] < -100) {
          smokeAgeArr[i] = 0;
          smokePosArr[i * 3] = host.x + (Math.random() - 0.5) * host.radius * 0.7;
          smokePosArr[i * 3 + 1] = 0.5;
          smokePosArr[i * 3 + 2] = host.z + (Math.random() - 0.5) * host.radius * 0.7;
        } else {
          smokePosArr[i * 3] += 0.9 * dt;
          smokePosArr[i * 3 + 1] += 3.8 * dt;
          smokePosArr[i * 3 + 2] += 0.4 * dt;
        }
      }
      attr.needsUpdate = true;
    }
  });

  return (
    <group name="battle-damage">
      {Array.from({ length: maxMarks }).map((_, i) => (
        <mesh
          key={`scorch-${i}`}
          ref={(el) => { decalRefs.current[i] = el; }}
          rotation={[-Math.PI / 2, 0, 0]}
          visible={false}
        >
          <planeGeometry args={[2.2, 2.2]} />
          <meshBasicMaterial
            map={scorchTex}
            transparent
            opacity={0.78}
            depthWrite={false}
            polygonOffset
            polygonOffsetFactor={-2}
          />
        </mesh>
      ))}
      <points frustumCulled={false}>
        <bufferGeometry ref={smokeGeoRef}>
          <bufferAttribute attach="attributes-position" args={[smokePosArr, 3]} />
        </bufferGeometry>
        <pointsMaterial
          map={smokeTex}
          color="#3A3531"
          size={9.5}
          sizeAttenuation
          transparent
          opacity={0.48}
          depthWrite={false}
        />
      </points>
    </group>
  );
}
