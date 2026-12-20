import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { playerRuntime } from '../../state/gameStore';
import { getTitanMaterials } from '../titans/TitanMaterials';

/**
 * Playable 15m Attack Titan transformation rig [T] when Shifter Rage hits 100%!
 * Includes dramatic golden lightning bolt column dropping from the sky upon transformation!
 */
export function AttackTitanRig() {
  const rootRef = useRef<THREE.Group>(null);
  const boltRef = useRef<THREE.Mesh>(null);
  const leftArmRef = useRef<THREE.Group>(null);
  const rightArmRef = useRef<THREE.Group>(null);
  const leftLegRef = useRef<THREE.Group>(null);
  const rightLegRef = useRef<THREE.Group>(null);
  const mats = useMemo(() => getTitanMaterials(), []);
  const strideRef = useRef(0);

  const skinMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#C79B82',
        map: mats.pureSkinBaseMap,
        bumpMap: mats.pureSkinBumpMap,
        bumpScale: 0.02,
        roughness: 0.62,
      }),
    [mats.pureSkinBaseMap, mats.pureSkinBumpMap],
  );

  useFrame((_, delta) => {
    const root = rootRef.current;
    if (!root) return;
    const active = playerRuntime.shifterActive;
    root.visible = active;

    // Sky-to-ground golden lightning bolt flash
    if (boltRef.current) {
      boltRef.current.visible = playerRuntime.shifterBoltTimer > 0;
      if (playerRuntime.shifterBoltTimer > 0) {
        boltRef.current.position.set(playerRuntime.position.x, 85, playerRuntime.position.z);
        const s = 0.8 + Math.random() * 1.1;
        boltRef.current.scale.set(s, 1, s);
      }
    }

    if (!active) return;
    const dt = Math.min(delta, 0.05);
    root.position.set(playerRuntime.position.x, Math.max(0, playerRuntime.position.y - 0.9), playerRuntime.position.z);
    root.rotation.y = playerRuntime.characterYaw + Math.PI;
    root.scale.setScalar(14.5);

    const speed = playerRuntime.horizontalSpeed;
    strideRef.current += dt * (4 + speed * 0.3);
    const swing = speed > 1 ? Math.sin(strideRef.current) * 0.55 : 0;
    if (leftLegRef.current) leftLegRef.current.rotation.x = swing;
    if (rightLegRef.current) rightLegRef.current.rotation.x = -swing;

    if (playerRuntime.slashTimer > 0) {
      if (rightArmRef.current) rightArmRef.current.rotation.x = -1.65;
      if (leftArmRef.current) leftArmRef.current.rotation.x = -0.9;
    } else {
      if (leftArmRef.current) leftArmRef.current.rotation.x = -swing * 0.7;
      if (rightArmRef.current) rightArmRef.current.rotation.x = swing * 0.7;
    }
  });

  return (
    <>
      {/* Sky-to-ground Shifter transformation lightning bolt */}
      <mesh ref={boltRef} visible={false}>
        <cylinderGeometry args={[2.2, 5.2, 175, 8]} />
        <meshBasicMaterial color="#FFE58A" transparent opacity={0.85} />
      </mesh>

      <group ref={rootRef} visible={false} name="playable-attack-titan">
        <group ref={leftLegRef} position={[-0.09, 0.46, 0]}>
          <mesh position={[0, -0.22, 0]} material={skinMat} castShadow>
            <cylinderGeometry args={[0.058, 0.04, 0.48, 9]} />
          </mesh>
        </group>
        <group ref={rightLegRef} position={[0.09, 0.46, 0]}>
          <mesh position={[0, -0.22, 0]} material={skinMat} castShadow>
            <cylinderGeometry args={[0.058, 0.04, 0.48, 9]} />
          </mesh>
        </group>

        <mesh position={[0, 0.65, 0]} scale={[1.38, 1.0, 0.72]} material={skinMat} castShadow>
          <cylinderGeometry args={[0.15, 0.11, 0.36, 12]} />
        </mesh>

        <group ref={leftArmRef} position={[-0.22, 0.77, 0]}>
          <mesh position={[-0.015, -0.21, 0]} material={skinMat} castShadow>
            <cylinderGeometry args={[0.042, 0.032, 0.42, 9]} />
          </mesh>
        </group>
        <group ref={rightArmRef} position={[0.22, 0.77, 0]}>
          <mesh position={[0.015, -0.21, 0]} material={skinMat} castShadow>
            <cylinderGeometry args={[0.042, 0.032, 0.42, 9]} />
          </mesh>
        </group>

        {/* Fierce Attack Titan Head: glowing emerald eyes, jagged dark hair & pointed ears */}
        <group position={[0, 0.91, 0.02]}>
          <mesh scale={[0.92, 1.12, 0.98]} material={skinMat} castShadow>
            <sphereGeometry args={[0.072, 12, 10]} />
          </mesh>
          <mesh position={[0, 0.035, -0.02]} scale={[1.1, 0.95, 1.1]}>
            <sphereGeometry args={[0.076, 10, 8]} />
            <meshStandardMaterial color="#181614" roughness={0.92} />
          </mesh>
          {[-1, 1].map((side) => (
            <mesh key={side} position={[side * 0.026, 0.008, 0.068]}>
              <sphereGeometry args={[0.009, 6, 6]} />
              <meshBasicMaterial color="#4DFF9B" />
            </mesh>
          ))}
        </group>
      </group>
    </>
  );
}
