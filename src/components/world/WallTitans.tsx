import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useGameStore } from '../../state/gameStore';
import { ColossalModel, type ColossalPoseRefs } from '../titans/ColossalModel';

const BRAZIER_ANGLES = [-0.08, 0.08, Math.PI - 0.08, Math.PI + 0.08, -0.42, 0.42];

/**
 * Iconic outer-horizon 76m écorché Colossal Titan sentinel (hidden in `colossal` raid mode
 * where the live interactive Colossal Boss steps onto the field!).
 */
function HorizonColossal() {
  const grpRef = useRef<THREE.Group>(null);
  const poseRef = useRef<ColossalPoseRefs>({});

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (grpRef.current) {
      grpRef.current.position.set(58, Math.sin(t * 0.35) * 0.55, 390);
      grpRef.current.rotation.y = Math.atan2(-58, -390);
    }
    if (poseRef.current.head) {
      poseRef.current.head.rotation.y = Math.sin(t * 0.22) * 0.18;
      poseRef.current.head.rotation.x = 0.08 + Math.cos(t * 0.3) * 0.04;
    }
    if (poseRef.current.leftArm && poseRef.current.rightArm) {
      poseRef.current.leftArm.rotation.x = 0.14 + Math.sin(t * 0.35) * 0.04;
      poseRef.current.rightArm.rotation.x = 0.14 - Math.sin(t * 0.35) * 0.04;
    }
  });

  return (
    <group ref={grpRef} scale={78} name="horizon-colossal-sentinel">
      <ColossalModel steamIntensity={0.28} chargeGlow={0.22} poseRef={poseRef} />
    </group>
  );
}

function WallSignalBrazier({ angle }: { angle: number }) {
  const flameRef = useRef<THREE.Mesh>(null);
  const r = 264;
  const x = Math.sin(angle) * r;
  const z = Math.cos(angle) * r;

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (flameRef.current) {
      const s = 0.88 + Math.sin(t * 7.5 + angle * 10) * 0.16;
      flameRef.current.scale.set(s, 0.9 + Math.cos(t * 6.2 + angle * 7) * 0.22, s);
    }
  });

  return (
    <group position={[x, 51.0, z]} rotation={[0, angle, 0]}>
      <mesh position={[0, 1.0, 0]} castShadow>
        <cylinderGeometry args={[0.16, 0.34, 2.0, 8]} />
        <meshStandardMaterial color="#25282B" metalness={0.82} roughness={0.42} />
      </mesh>
      <mesh position={[0, 2.15, 0]}>
        <cylinderGeometry args={[0.95, 0.42, 0.65, 10]} />
        <meshStandardMaterial color="#2E3135" metalness={0.82} roughness={0.38} />
      </mesh>
      <mesh ref={flameRef} position={[0, 2.75, 0]}>
        <coneGeometry args={[0.55, 1.35, 7]} />
        <meshBasicMaterial color="#E6AE5E" transparent opacity={0.78} />
      </mesh>
      <mesh position={[1.8, 4.2, 0]}>
        <cylinderGeometry args={[0.08, 0.12, 8.4, 6]} />
        <meshStandardMaterial color="#2A2D30" metalness={0.8} roughness={0.46} />
      </mesh>
      <mesh position={[1.8, 7.6, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.05, 0.05, 2.2, 6]} />
        <meshStandardMaterial color="#9E8248" metalness={0.78} roughness={0.38} />
      </mesh>
    </group>
  );
}

export function WallTitans() {
  const mode = useGameStore((s) => s.mode);
  const wave = useGameStore((s) => s.wave);
  const showSentinel = mode !== 'colossal' && wave < 3;

  return (
    <group name="outer-wall-atmosphere">
      {showSentinel && <HorizonColossal />}
      {BRAZIER_ANGLES.map((angle, i) => (
        <WallSignalBrazier key={i} angle={angle} />
      ))}
    </group>
  );
}
