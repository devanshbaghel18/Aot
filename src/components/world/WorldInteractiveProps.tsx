import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { playerRuntime, triggerSparkBurst, triggerSteamBurst, useGameStore } from '../../state/gameStore';
import { liveTitans } from '../../systems/titans/titanTypes';
import { soundEngine } from '../../systems/audio/soundEngine';

const CRANE_POSITIONS: Array<[number, number]> = [
  [-26, 250],
  [26, 250],
];

const STALL_POSITIONS: Array<[number, number]> = [
  [-22, 195],
  [22, 195],
  [-30, 120],
  [30, 120],
  [-26, 40],
  [26, 40],
];

/**
 * - 2 functioning 50m Wall Lift Cranes carrying players smoothly up to the wall-top cannons (zero gas!).
 * - 6 destructible wooden market stalls/barricades that shatter into debris when Titans stomp/charge through them!
 */
export function WorldInteractiveProps() {
  const craneRefs = useRef<Array<THREE.Group | null>>([]);
  const stallRefs = useRef<Array<THREE.Group | null>>([]);
  const craneHeights = useRef<number[]>([2, 2]);
  const stallBroken = useRef<boolean[]>(STALL_POSITIONS.map(() => false));

  useFrame((_, delta) => {
    const store = useGameStore.getState();
    if (store.phase !== 'playing' || store.photoMode || store.paused) return;
    const dt = Math.min(delta, 0.05);

    // 1. Update Wall Lift Cranes — auto-ascend smoothly when Scout stands on the platform!
    CRANE_POSITIONS.forEach(([cx, cz], i) => {
      const grp = craneRefs.current[i];
      if (!grp) return;
      const onPad =
        Math.hypot(playerRuntime.position.x - cx, playerRuntime.position.z - cz) < 4.5 &&
        Math.abs(playerRuntime.position.y - craneHeights.current[i]) < 4.5;

      if (onPad && craneHeights.current[i] < 50.5) {
        craneHeights.current[i] = Math.min(50.5, craneHeights.current[i] + 18 * dt);
        playerRuntime.pendingKnockback.set(0, 18.2, 0);
      } else if (!onPad && craneHeights.current[i] > 1.5) {
        craneHeights.current[i] = Math.max(1.5, craneHeights.current[i] - 9 * dt);
      }
      grp.position.set(cx, craneHeights.current[i], cz);
    });

    // 2. Check destructible stalls against rushing Titans / explosions
    STALL_POSITIONS.forEach(([sx, sz], i) => {
      if (stallBroken.current[i]) return;
      const grp = stallRefs.current[i];
      if (!grp) return;
      for (const t of liveTitans) {
        if (t.state === 'dead' || t.state === 'dying') continue;
        if (Math.hypot(t.position.x - sx, t.position.z - sz) < t.radius + 3.8) {
          stallBroken.current[i] = true;
          grp.visible = false;
          triggerSparkBurst(new THREE.Vector3(sx, 1.8, sz), new THREE.Vector3(0, 1, 0), '#B88B5A');
          triggerSteamBurst(new THREE.Vector3(sx, 1.6, sz), 2.0, 6);
          soundEngine.playCrateImpact(0.95);
          break;
        }
      }
    });
  });

  return (
    <group name="world-interactive-props">
      {/* 2 Vertical 50m Wall Lift Cranes */}
      {CRANE_POSITIONS.map(([cx, cz], i) => (
        <group key={`crane-${i}`}>
          {/* Static steel guide rails up the 50m wall */}
          <mesh position={[cx - 2.6, 26, cz - 1.8]}>
            <cylinderGeometry args={[0.18, 0.22, 52, 6]} />
            <meshStandardMaterial color="#2A2F34" metalness={0.8} roughness={0.4} />
          </mesh>
          <mesh position={[cx + 2.6, 26, cz - 1.8]}>
            <cylinderGeometry args={[0.18, 0.22, 52, 6]} />
            <meshStandardMaterial color="#2A2F34" metalness={0.8} roughness={0.4} />
          </mesh>
          {/* Moving wooden lift deck */}
          <group ref={(el) => { craneRefs.current[i] = el; }} position={[cx, 2, cz]}>
            <mesh castShadow receiveShadow>
              <boxGeometry args={[6.2, 0.45, 5.2]} />
              <meshStandardMaterial color="#5C4430" roughness={0.86} />
            </mesh>
            <mesh position={[0, 0.08, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[2.1, 2.55, 24]} />
              <meshBasicMaterial color="#DFB86B" transparent opacity={0.75} />
            </mesh>
          </group>
        </group>
      ))}

      {/* 6 Destructible Wooden Market Stalls / Barricades */}
      {STALL_POSITIONS.map(([sx, sz], i) => (
        <group key={`stall-${i}`} ref={(el) => { stallRefs.current[i] = el; }} position={[sx, 0, sz]}>
          <mesh position={[0, 1.0, 0]} castShadow receiveShadow>
            <boxGeometry args={[4.4, 2.0, 2.2]} />
            <meshStandardMaterial color="#6A4D33" roughness={0.88} />
          </mesh>
          <mesh position={[0, 2.8, 0]} rotation={[0.15, 0, 0]} castShadow>
            <boxGeometry args={[4.9, 0.22, 3.0]} />
            <meshStandardMaterial color={i % 2 === 0 ? '#7A3E36' : '#3C5442'} roughness={0.9} />
          </mesh>
        </group>
      ))}
    </group>
  );
}
