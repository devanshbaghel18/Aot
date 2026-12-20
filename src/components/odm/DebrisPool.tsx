import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { playerRuntime, useGameStore } from '../../state/gameStore';

interface DebrisChunk {
  active: boolean;
  px: number;
  py: number;
  pz: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  wx: number;
  wy: number;
  wz: number;
  scale: number;
  age: number;
  maxAge: number;
}

const DEFAULT_COLORS = ['#6E5138', '#877B6E', '#574231', '#A39788'];

const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

/**
 * Pooled zero-GC InstancedMesh ballistic debris system (1 draw call for all shards!).
 * Capped strictly by quality preset: 60 CPU Safe / 140 Balanced / 180 GPU Realistic.
 */
export function DebrisPool() {
  const quality = useGameStore((s) => s.quality);
  const maxChunks = quality === 'low' ? 60 : quality === 'balanced' ? 140 : 180;
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const poolRef = useRef<DebrisChunk[]>([]);
  const cursorRef = useRef(0);

  const geo = useMemo(() => new THREE.BoxGeometry(1, 0.48, 0.68), []);
  const mat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#FFFFFF',
        roughness: 0.9,
        metalness: 0.05,
      }),
    [],
  );

  useEffect(() => {
    poolRef.current = Array.from({ length: maxChunks }, () => ({
      active: false,
      px: 0,
      py: -999,
      pz: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      rx: 0,
      ry: 0,
      rz: 0,
      wx: 0,
      wy: 0,
      wz: 0,
      scale: 0,
      age: 0,
      maxAge: 2.5,
    }));
    cursorRef.current = 0;

    if (meshRef.current) {
      for (let i = 0; i < maxChunks; i++) {
        _dummy.position.set(0, -999, 0);
        _dummy.scale.setScalar(0);
        _dummy.updateMatrix();
        meshRef.current.setMatrixAt(i, _dummy.matrix);
        _color.set(DEFAULT_COLORS[i % DEFAULT_COLORS.length]);
        meshRef.current.setColorAt(i, _color);
      }
      meshRef.current.instanceMatrix.needsUpdate = true;
      if (meshRef.current.instanceColor) meshRef.current.instanceColor.needsUpdate = true;
    }
  }, [maxChunks]);

  useEffect(() => {
    return () => {
      geo.dispose();
      mat.dispose();
    };
  }, [geo, mat]);

  useFrame((_, delta) => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const store = useGameStore.getState();
    if (store.paused || store.photoMode) return;
    const dt = Math.min(delta, 0.05);
    const pool = poolRef.current;

    let colorDirty = false;
    while (playerRuntime.debrisQueue.length > 0) {
      const ev = playerRuntime.debrisQueue.shift()!;
      const palette = ev.colors && ev.colors.length > 0 ? ev.colors : DEFAULT_COLORS;
      const baseSpeed = ev.speed ?? 13;
      const baseScale = ev.scale ?? 0.52;
      const spawnCount = Math.min(ev.count, maxChunks);

      for (let s = 0; s < spawnCount; s++) {
        const idx = cursorRef.current;
        cursorRef.current = (cursorRef.current + 1) % maxChunks;
        const c = pool[idx];
        const angle = Math.random() * Math.PI * 2;
        const spd = baseSpeed * (0.45 + Math.random() * 0.85);
        c.active = true;
        c.px = ev.position.x + (Math.random() - 0.5) * 1.4;
        c.py = Math.max(0.35, ev.position.y + (Math.random() - 0.5) * 0.9);
        c.pz = ev.position.z + (Math.random() - 0.5) * 1.4;
        c.vx = Math.cos(angle) * spd;
        c.vy = baseSpeed * (0.55 + Math.random() * 0.75);
        c.vz = Math.sin(angle) * spd;
        c.rx = Math.random() * Math.PI;
        c.ry = Math.random() * Math.PI;
        c.rz = Math.random() * Math.PI;
        c.wx = (Math.random() - 0.5) * 12;
        c.wy = (Math.random() - 0.5) * 12;
        c.wz = (Math.random() - 0.5) * 12;
        c.scale = baseScale * (0.55 + Math.random() * 0.95);
        c.age = 0;
        c.maxAge = 2.0 + Math.random() * 1.8;

        _color.set(palette[Math.floor(Math.random() * palette.length)]);
        mesh.setColorAt(idx, _color);
        colorDirty = true;
      }
    }

    let matrixDirty = false;
    for (let i = 0; i < pool.length; i++) {
      const c = pool[i];
      if (!c.active) continue;

      c.age += dt;
      if (c.age >= c.maxAge) {
        c.active = false;
        _dummy.position.set(0, -999, 0);
        _dummy.scale.setScalar(0);
        _dummy.updateMatrix();
        mesh.setMatrixAt(i, _dummy.matrix);
        matrixDirty = true;
        continue;
      }

      c.vy -= 24 * dt;
      c.px += c.vx * dt;
      c.py += c.vy * dt;
      c.pz += c.vz * dt;
      c.rx += c.wx * dt;
      c.ry += c.wy * dt;
      c.rz += c.wz * dt;

      const floorY = 0.24 * c.scale;
      if (c.py <= floorY) {
        c.py = floorY;
        if (Math.abs(c.vy) > 1.8) {
          c.vy = -c.vy * 0.34;
          c.vx *= 0.68;
          c.vz *= 0.68;
          c.wx *= 0.65;
          c.wy *= 0.65;
          c.wz *= 0.65;
        } else {
          c.vy = 0;
          c.vx *= Math.max(0, 1 - dt * 6);
          c.vz *= Math.max(0, 1 - dt * 6);
          c.wx *= 0.85;
          c.wy *= 0.85;
          c.wz *= 0.85;
        }
      }

      const lifeLeft = 1 - c.age / c.maxAge;
      const shrink = lifeLeft < 0.28 ? lifeLeft / 0.28 : 1;
      const sc = c.scale * shrink;

      _dummy.position.set(c.px, c.py, c.pz);
      _dummy.rotation.set(c.rx, c.ry, c.rz);
      _dummy.scale.set(sc * 1.15, sc * 0.82, sc * 0.96);
      _dummy.updateMatrix();
      mesh.setMatrixAt(i, _dummy.matrix);
      matrixDirty = true;
    }

    if (matrixDirty) mesh.instanceMatrix.needsUpdate = true;
    if (colorDirty && mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  });

  return (
    <instancedMesh
      ref={meshRef}
      args={[geo, mat, maxChunks]}
      castShadow={quality === 'high'}
      receiveShadow={quality !== 'low'}
      frustumCulled={false}
    />
  );
}
