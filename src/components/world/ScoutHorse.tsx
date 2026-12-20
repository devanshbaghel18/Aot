import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { playerRuntime, triggerSteamBurst, useGameStore } from '../../state/gameStore';

/**
 * Survey Corps Horse rig attached visually beneath the Scout when mounted [H].
 * Gallops fast across the open Titan Plain at zero ODM gas cost and launches cleanly into ODM flight!
 */
export function ScoutHorse() {
  const rootRef = useRef<THREE.Group>(null);
  const legRefs = useRef<Array<THREE.Mesh | null>>([]);
  const tailRef = useRef<THREE.Mesh>(null);
  const phaseRef = useRef(0);
  const dustAccum = useRef(0);

  useFrame((_, delta) => {
    const root = rootRef.current;
    if (!root) return;
    const mounted = playerRuntime.onHorse && !playerRuntime.shifterActive;
    root.visible = mounted;
    if (!mounted || useGameStore.getState().photoMode) return;

    const dt = Math.min(delta, 0.05);
    root.position.set(playerRuntime.position.x, playerRuntime.position.y - 0.9, playerRuntime.position.z);
    root.rotation.y = playerRuntime.characterYaw;

    const speed = playerRuntime.horizontalSpeed;
    phaseRef.current += dt * (4 + speed * 0.65);
    const amp = Math.min(0.85, speed * 0.045);

    const offsets = [0, Math.PI, Math.PI * 0.85, Math.PI * 1.85];
    legRefs.current.forEach((leg, i) => {
      if (leg) leg.rotation.x = Math.sin(phaseRef.current + offsets[i]) * amp;
    });
    if (tailRef.current) {
      tailRef.current.rotation.x = 0.35 + Math.sin(phaseRef.current * 0.8) * 0.16;
    }

    // Subtle hoof dust puffs when galloping fast
    if (speed > 10) {
      dustAccum.current += dt;
      if (dustAccum.current >= 0.09) {
        dustAccum.current = 0;
        triggerSteamBurst(
          new THREE.Vector3(playerRuntime.position.x, 0.35, playerRuntime.position.z),
          0.55,
          1,
        );
      }
    }
  });

  return (
    <group ref={rootRef} visible={false} name="scout-horse">
      {/* Barrel torso */}
      <mesh position={[0, 1.12, 0]} castShadow>
        <boxGeometry args={[0.72, 0.68, 1.92]} />
        <meshStandardMaterial color="#6D4B34" roughness={0.85} />
      </mesh>
      {/* Green Survey Corps saddle blanket */}
      <mesh position={[0, 1.24, -0.05]}>
        <boxGeometry args={[0.78, 0.5, 0.92]} />
        <meshStandardMaterial color="#2D3E30" roughness={0.9} />
      </mesh>
      {/* Neck & head facing -Z (matches ScoutCharacter forward!) */}
      <mesh position={[0, 1.56, -0.82]} rotation={[0.55, 0, 0]} castShadow>
        <boxGeometry args={[0.42, 0.95, 0.45]} />
        <meshStandardMaterial color="#5E3F2B" roughness={0.85} />
      </mesh>
      <mesh position={[0, 1.95, -1.2]} rotation={[0.35, 0, 0]} castShadow>
        <boxGeometry args={[0.34, 0.34, 0.68]} />
        <meshStandardMaterial color="#6D4B34" roughness={0.85} />
      </mesh>
      {/* Flowing tail */}
      <mesh ref={tailRef} position={[0, 1.05, 1.08]} rotation={[0.35, 0, 0]}>
        <cylinderGeometry args={[0.06, 0.14, 0.85, 6]} />
        <meshStandardMaterial color="#2E2017" roughness={0.92} />
      </mesh>
      {/* 4 Animated Galloping Legs */}
      {[
        [-0.24, 0.52, -0.68],
        [0.24, 0.52, -0.68],
        [-0.24, 0.52, 0.68],
        [0.24, 0.52, 0.68],
      ].map(([lx, ly, lz], i) => (
        <mesh
          key={i}
          ref={(el) => { legRefs.current[i] = el; }}
          position={[lx, ly, lz]}
          castShadow
        >
          <cylinderGeometry args={[0.1, 0.075, 1.04, 7]} />
          <meshStandardMaterial color="#4D3424" roughness={0.86} />
        </mesh>
      ))}
    </group>
  );
}
