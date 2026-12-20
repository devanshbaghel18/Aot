import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { playerRuntime } from '../../state/gameStore';
import { PALETTE } from '../../config/gameConfig';

/**
 * Grounded mechanical ODM rig:
 * - Gunmetal steel turbine housing, braided spool drums, pressurized brushed canisters & brass valves.
 * - NO giant futuristic glowing jet flames — short, realistic pressurized white-grey steam burst vents only.
 */
export function ODMRig() {
  const leftNozzleRef = useRef<THREE.Object3D>(null);
  const rightNozzleRef = useRef<THREE.Object3D>(null);
  const leftSteamRef = useRef<THREE.Mesh>(null);
  const rightSteamRef = useRef<THREE.Mesh>(null);
  const rearSteamRef = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();

    if (leftNozzleRef.current) {
      leftNozzleRef.current.getWorldPosition(playerRuntime.leftNozzleWorld);
    }
    if (rightNozzleRef.current) {
      rightNozzleRef.current.getWorldPosition(playerRuntime.rightNozzleWorld);
    }

    const puff = playerRuntime.boosting;
    const jitter = 0.85 + Math.sin(t * 54) * 0.15;

    if (leftSteamRef.current) {
      leftSteamRef.current.visible = puff;
      if (puff) leftSteamRef.current.scale.set(0.7 * jitter, 0.9 * jitter, 0.7 * jitter);
    }
    if (rightSteamRef.current) {
      rightSteamRef.current.visible = puff;
      if (puff) rightSteamRef.current.scale.set(0.7 * jitter, 0.9 * jitter, 0.7 * jitter);
    }
    if (rearSteamRef.current) {
      rearSteamRef.current.visible = puff;
      if (puff) rearSteamRef.current.scale.set(0.95 * jitter, 1.15 * jitter, 0.95 * jitter);
    }
  });

  return (
    <group name="odm-rig" position={[0, 0.96, 0]}>
      {/* Central rear mechanical valve & fan housing */}
      <mesh position={[0, 0.08, 0.22]} castShadow>
        <boxGeometry args={[0.38, 0.21, 0.22]} />
        <meshStandardMaterial color={PALETTE.odmDark} metalness={0.82} roughness={0.36} />
      </mesh>
      <mesh position={[0, 0.12, 0.34]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.08, 0.1, 0.11, 10]} />
        <meshStandardMaterial color="#1C2024" metalness={0.88} roughness={0.3} />
      </mesh>

      {/* Brief pressurized steam vent cloud (rear) */}
      <mesh ref={rearSteamRef} position={[0, 0.12, 0.68]} rotation={[Math.PI / 2, 0, 0]} visible={false}>
        <coneGeometry args={[0.2, 0.65, 7]} />
        <meshBasicMaterial color={PALETTE.steamColor} transparent opacity={0.45} depthWrite={false} />
      </mesh>

      {/* Left & Right Hip-Mounted Mechanical Assemblies */}
      {(['left', 'right'] as const).map((side) => {
        const s = side === 'left' ? -1 : 1;
        return (
          <group key={side} position={[s * 0.33, 0, 0.02]}>
            {/* Reinforced leather hip mounting plate */}
            <mesh position={[0, 0.02, 0]} castShadow>
              <boxGeometry args={[0.14, 0.22, 0.35]} />
              <meshStandardMaterial color={PALETTE.harnessLeather} roughness={0.86} />
            </mesh>

            {/* Twin pressurized brushed steel gas canisters */}
            <mesh position={[s * 0.08, -0.02, 0.04]} rotation={[Math.PI / 2 + 0.12, 0, 0]} castShadow>
              <cylinderGeometry args={[0.072, 0.072, 0.72, 12]} />
              <meshStandardMaterial color={PALETTE.odmSteel} metalness={0.84} roughness={0.32} />
            </mesh>
            {/* Brass pressure cap & valve collar */}
            <mesh position={[s * 0.08, -0.06, 0.4]} rotation={[Math.PI / 2 + 0.12, 0, 0]}>
              <cylinderGeometry args={[0.078, 0.056, 0.08, 10]} />
              <meshStandardMaterial color={PALETTE.accentBrass} metalness={0.78} roughness={0.38} />
            </mesh>

            {/* Forward mechanical grapple launcher barrel & housing */}
            <mesh position={[s * 0.06, -0.14, -0.06]} rotation={[0.22, 0, s * -0.06]} castShadow>
              <boxGeometry args={[0.095, 0.14, 0.84]} />
              <meshStandardMaterial color="#3F454C" metalness={0.78} roughness={0.4} />
            </mesh>

            {/* Cable spool reel drum */}
            <mesh position={[s * 0.13, 0.12, 0.08]} rotation={[0, 0, Math.PI / 2]} castShadow>
              <cylinderGeometry args={[0.105, 0.105, 0.055, 14]} />
              <meshStandardMaterial color="#25292E" metalness={0.86} roughness={0.34} />
            </mesh>
            <mesh position={[s * 0.158, 0.12, 0.08]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.04, 0.04, 0.02, 10]} />
              <meshStandardMaterial color={PALETTE.accentBrass} metalness={0.82} roughness={0.34} />
            </mesh>

            {/* Exact world-space launcher muzzle */}
            <object3D
              ref={side === 'left' ? leftNozzleRef : rightNozzleRef}
              position={[s * 0.08, -0.12, -0.46]}
            />

            {/* Brief side steam vent puff */}
            <mesh
              ref={side === 'left' ? leftSteamRef : rightSteamRef}
              position={[s * 0.08, -0.05, 0.62]}
              rotation={[Math.PI / 2, 0, 0]}
              visible={false}
            >
              <coneGeometry args={[0.14, 0.55, 7]} />
              <meshBasicMaterial color={PALETTE.steamColor} transparent opacity={0.38} depthWrite={false} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}
