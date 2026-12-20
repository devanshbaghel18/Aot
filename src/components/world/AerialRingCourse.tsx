import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { saveRingBestTime } from '../../config/settings';
import { playerRuntime, spawnDamagePopup, triggerSparkBurst, useGameStore } from '../../state/gameStore';
import { soundEngine } from '../../systems/audio/soundEngine';

const RING_POINTS: Array<[number, number, number]> = [
  [0, 12, -45],
  [0, 20, 12],
  [-18, 28, 70],
  [18, 32, 130],
  [0, 22, 195],
  [0, 16, 265], // Straight through the breached South Gate!
  [-22, 26, 330],
  [16, 34, 395],
  [-28, 42, 465], // Entering the Forest of Giant Trees!
  [26, 48, 520],
  [-30, 52, 575],
  [24, 44, 630],
  [0, 38, 690],
  [0, 30, 755],
];

/**
 * Optional 14-ring high-speed Aerial ODM Time-Trial Course weaving through
 * the canal bridges, district rooftops, breached South Gate & Forest of Giant Trees!
 */
export function AerialRingCourse() {
  const mode = useGameStore((s) => s.mode);
  const ringRefs = useRef<Array<THREE.Mesh | null>>([]);
  const nextIdxRef = useRef(0);
  const timerRef = useRef(0);
  const runningRef = useRef(false);

  useFrame(({ clock }, delta) => {
    if (mode !== 'freeroam' || useGameStore.getState().photoMode) return;
    const dt = Math.min(delta, 0.05);
    const t = clock.getElapsedTime();

    if (runningRef.current) {
      timerRef.current += dt;
      useGameStore.getState().setRingTrialState(nextIdxRef.current, RING_POINTS.length, timerRef.current);
    }

    const activeIdx = nextIdxRef.current;
    for (let i = 0; i < RING_POINTS.length; i++) {
      const m = ringRefs.current[i];
      if (!m) continue;
      m.rotation.z = t * (i === activeIdx ? 1.8 : 0.45);
      const s = i === activeIdx ? 1.15 + Math.sin(t * 5) * 0.08 : 0.85;
      m.scale.setScalar(s);
      const mat = m.material as THREE.MeshBasicMaterial;
      mat.color.set(i === activeIdx ? '#FFE08A' : i < activeIdx ? '#4AD67D' : '#6CC9D8');
      mat.opacity = i === activeIdx ? 0.92 : i < activeIdx ? 0.25 : 0.48;
    }

    const [rx, ry, rz] = RING_POINTS[activeIdx];
    const dist = Math.hypot(
      playerRuntime.position.x - rx,
      playerRuntime.position.y - ry,
      playerRuntime.position.z - rz,
    );

    if (dist < 8.5) {
      if (activeIdx === 0) {
        runningRef.current = true;
        timerRef.current = 0;
      }
      soundEngine.playRefillChime();
      playerRuntime.gas = Math.min(playerRuntime.maxGas, playerRuntime.gas + 22);
      playerRuntime.pendingKnockback.set(
        playerRuntime.velocity.x * 1.25,
        Math.max(4, playerRuntime.velocity.y * 1.1),
        playerRuntime.velocity.z * 1.25,
      );
      triggerSparkBurst(new THREE.Vector3(rx, ry, rz), new THREE.Vector3(0, 1, 0), '#FFE08A');

      if (activeIdx === RING_POINTS.length - 1) {
        const finalTime = timerRef.current;
        const best = saveRingBestTime(finalTime);
        runningRef.current = false;
        nextIdxRef.current = 0;
        spawnDamagePopup(
          new THREE.Vector3(rx, ry + 3, rz),
          `${finalTime.toFixed(1)}s`,
          '#4AD67D',
          `BEST ${best.toFixed(1)}s`,
        );
        useGameStore.getState().setRingTrialState(0, RING_POINTS.length, finalTime, best);
      } else {
        nextIdxRef.current = activeIdx + 1;
        useGameStore.getState().setRingTrialState(nextIdxRef.current, RING_POINTS.length, timerRef.current);
      }
    }
  });

  if (mode !== 'freeroam') return null;

  return (
    <group name="aerial-ring-course">
      {RING_POINTS.map(([x, y, z], i) => (
        <mesh key={i} ref={(el) => { ringRefs.current[i] = el; }} position={[x, y, z]}>
          <torusGeometry args={[6.2, 0.36, 8, 28]} />
          <meshBasicMaterial color="#FFE08A" transparent opacity={0.85} />
        </mesh>
      ))}
    </group>
  );
}
