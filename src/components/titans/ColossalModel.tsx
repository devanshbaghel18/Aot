import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { getTitanMaterials } from './TitanMaterials';

export interface ColossalPoseRefs {
  body?: THREE.Group | null;
  head?: THREE.Group | null;
  jaw?: THREE.Group | null;
  leftArm?: THREE.Group | null;
  rightArm?: THREE.Group | null;
  leftLeg?: THREE.Group | null;
  rightLeg?: THREE.Group | null;
  napeMesh?: THREE.Mesh | null;
  coreMesh?: THREE.Mesh | null;
  steamShell?: THREE.Mesh | null;
}

/**
 * Canon écorché skinless Colossal Titan mesh rig (68-78m):
 * - No ugly outer translucent sphere — crisp exposed muscle/bone silhouette framed against the sky!
 * - Massive pillar lower legs & splayed feet, tapered waist -> broad lats -> curved ribcage & sternum.
 * - Tiny skeletal skull head with sunken sockets, cheek tendons, clenched teeth & trachea cords.
 */
export function ColossalModel({
  chargeGlow = 0,
  napeExposed = false,
  poseRef,
}: {
  steamIntensity?: number;
  chargeGlow?: number;
  napeExposed?: boolean;
  poseRef?: React.MutableRefObject<ColossalPoseRefs>;
}) {
  const mats = useMemo(() => getTitanMaterials(), []);
  const internalRefs = useRef<ColossalPoseRefs>({});
  const refs = poseRef ?? internalRefs;
  const coreRef = useRef<THREE.Mesh | null>(null);
  const napeRef = useRef<THREE.Mesh | null>(null);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (coreRef.current) {
      const m = coreRef.current.material as THREE.MeshStandardMaterial;
      m.emissiveIntensity = 0.16 + chargeGlow * 1.9 + Math.sin(t * 10) * (chargeGlow * 0.3);
    }
    if (napeRef.current) {
      const m = napeRef.current.material as THREE.MeshStandardMaterial;
      m.emissiveIntensity = napeExposed ? 0.95 + Math.sin(t * 9) * 0.3 : 0.18;
    }
  });

  const ribHeights = [0.6, 0.642, 0.684, 0.724];

  return (
    <group>
      {/* Monumental Pillar Legs & Splayed Feet */}
      {([-1, 1] as const).map((side) => (
        <group
          key={side}
          ref={(el) => {
            if (side === -1) refs.current.leftLeg = el;
            else refs.current.rightLeg = el;
          }}
          position={[side * 0.11, 0.48, 0]}
        >
          <mesh position={[0, -0.11, 0.008]} material={mats.colossalMuscle} castShadow>
            <capsuleGeometry args={[0.068, 0.14, 6, 10]} />
          </mesh>
          <mesh position={[0, -0.23, 0.065]} scale={[1.0, 0.78, 0.55]} material={mats.colossalBone}>
            <sphereGeometry args={[0.044, 8, 8]} />
          </mesh>
          <mesh position={[0, -0.35, -0.005]} material={mats.colossalMuscle} castShadow>
            <cylinderGeometry args={[0.074, 0.098, 0.24, 10]} />
          </mesh>
          <mesh position={[0, -0.36, -0.076]} material={mats.colossalBone}>
            <boxGeometry args={[0.028, 0.2, 0.022]} />
          </mesh>
          <mesh position={[0, -0.465, 0.045]} scale={[1.05, 0.45, 1.65]} material={mats.colossalMuscleDark}>
            <sphereGeometry args={[0.088, 9, 7]} />
          </mesh>
        </group>
      ))}

      {/* Upper Body Pivot */}
      <group
        ref={(el) => {
          refs.current.body = el;
        }}
        position={[0, 0.48, 0]}
      >
        <mesh position={[0, 0.015, 0]} scale={[1.22, 0.72, 0.78]} material={mats.colossalMuscleDark}>
          <cylinderGeometry args={[0.14, 0.13, 0.14, 10]} />
        </mesh>
        <mesh position={[0, 0.11, 0]} scale={[1.18, 1.0, 0.68]} material={mats.colossalMuscle} castShadow>
          <cylinderGeometry args={[0.125, 0.105, 0.16, 10]} />
        </mesh>
        <mesh position={[0, 0.24, 0.005]} scale={[1.42, 1.0, 0.72]} material={mats.colossalMuscle} castShadow>
          <cylinderGeometry args={[0.158, 0.112, 0.21, 12]} />
        </mesh>

        {/* Glowing thermal core beneath sternum */}
        <mesh
          ref={(el) => {
            coreRef.current = el;
            refs.current.coreMesh = el;
          }}
          position={[0, 0.21, 0.06]}
          scale={[0.95, 1.1, 0.55]}
          material={mats.colossalCoreGlow}
        >
          <sphereGeometry args={[0.095, 10, 8]} />
        </mesh>

        {/* Expanding Thermal Steam Blast Dome (hidden until steam_blast!) */}
        <mesh
          ref={(el) => {
            refs.current.steamShell = el;
          }}
          position={[0, 0.22, 0]}
          visible={false}
        >
          <sphereGeometry args={[0.42, 14, 10]} />
          <meshBasicMaterial color="#F4EEE8" transparent opacity={0.22} side={THREE.DoubleSide} depthWrite={false} />
        </mesh>

        {/* Exposed clavicle tendon ridges framing the monumental shoulders */}
        {([-1, 1] as const).map((side) => (
          <mesh
            key={`clav-${side}`}
            position={[side * 0.115, 0.34, 0.068]}
            rotation={[0, 0, side * -0.18]}
            material={mats.colossalBone}
          >
            <boxGeometry args={[0.145, 0.016, 0.022]} />
          </mesh>
        ))}

        {/* Pale sternum & curved ribcage arcs */}
        <mesh position={[0, 0.205, 0.102]} material={mats.colossalBone}>
          <boxGeometry args={[0.032, 0.175, 0.022]} />
        </mesh>
        {ribHeights.map((ry, ri) => (
          <mesh
            key={ri}
            position={[0, ry - 0.48, 0.03]}
            rotation={[Math.PI / 2 - 0.12, 0, 0]}
            scale={[1.0, 0.68, 0.35]}
            material={mats.colossalBone}
          >
            <torusGeometry args={[0.095 + ri * 0.012, 0.013, 5, 14, Math.PI]} />
          </mesh>
        ))}

        {/* Striated pectorals */}
        {([-1, 1] as const).map((side) => (
          <mesh
            key={`pec-${side}`}
            position={[side * 0.088, 0.29, 0.072]}
            scale={[1.25, 0.62, 0.52]}
            material={mats.colossalMuscle}
          >
            <sphereGeometry args={[0.078, 9, 7]} />
          </mesh>
        ))}

        {/* Flared trapezius ridge */}
        <mesh position={[0, 0.365, -0.018]} scale={[1.4, 0.65, 0.72]} material={mats.colossalMuscleDark}>
          <cylinderGeometry args={[0.068, 0.145, 0.14, 10]} />
        </mesh>

        {/* Exposed trachea windpipe cords */}
        {[-0.022, 0, 0.022].map((tx, ti) => (
          <mesh key={ti} position={[tx, 0.365, 0.056]} material={mats.colossalBone}>
            <cylinderGeometry args={[0.008, 0.01, 0.12, 5]} />
          </mesh>
        ))}

        {/* Nape Weak Point */}
        <mesh
          ref={(el) => {
            napeRef.current = el;
            refs.current.napeMesh = el;
          }}
          position={[0, 0.385, -0.082]}
        >
          <boxGeometry args={[0.072, 0.095, 0.026]} />
          <meshStandardMaterial
            color="#9C261F"
            emissive="#FF5A3D"
            emissiveIntensity={0.22}
            roughness={0.45}
          />
        </mesh>

        {/* Long drooping sinew arms (CapsuleGeometry for seamless organic anatomy!) */}
        {([-1, 1] as const).map((side) => (
          <group
            key={`arm-${side}`}
            ref={(el) => {
              if (side === -1) refs.current.leftArm = el;
              else refs.current.rightArm = el;
            }}
            position={[side * 0.215, 0.315, 0]}
          >
            <mesh scale={[1.05, 0.92, 0.88]} material={mats.colossalMuscle}>
              <sphereGeometry args={[0.066, 9, 7]} />
            </mesh>
            <mesh position={[side * 0.018, -0.14, 0.01]} material={mats.colossalMuscle} castShadow>
              <capsuleGeometry args={[0.04, 0.2, 5, 8]} />
            </mesh>
            <mesh position={[side * 0.028, -0.42, 0.02]} material={mats.colossalMuscleDark} castShadow>
              <capsuleGeometry args={[0.032, 0.26, 5, 8]} />
            </mesh>
            <mesh position={[side * 0.032, -0.61, 0.025]} scale={[0.92, 1.35, 0.65]} material={mats.colossalBone}>
              <sphereGeometry args={[0.042, 7, 6]} />
            </mesh>
          </group>
        ))}

        {/* Small Haunting Skeletal Skull Head */}
        <group
          ref={(el) => {
            refs.current.head = el;
          }}
          position={[0, 0.445, 0.018]}
          scale={0.86}
        >
          <mesh scale={[0.88, 1.12, 0.98]} material={mats.colossalMuscle} castShadow>
            <sphereGeometry args={[0.068, 12, 10]} />
          </mesh>
          <mesh position={[0, -0.008, 0.052]} scale={[1.15, 0.28, 0.45]} material={mats.colossalBone}>
            <boxGeometry args={[0.095, 0.04, 0.04]} />
          </mesh>
          <mesh position={[0, 0.024, 0.056]} scale={[1.15, 0.36, 0.48]} material={mats.colossalMuscleDark}>
            <boxGeometry args={[0.088, 0.032, 0.038]} />
          </mesh>
          {[-1, 1].map((side) => (
            <group key={`ceye-${side}`} position={[side * 0.024, 0.006, 0.058]}>
              <mesh>
                <sphereGeometry args={[0.015, 7, 7]} />
                <meshStandardMaterial color="#160D0C" roughness={0.96} />
              </mesh>
              <mesh position={[0, 0, 0.01]}>
                <sphereGeometry args={[0.006, 6, 6]} />
                <meshBasicMaterial color="#EFE8DA" />
              </mesh>
            </group>
          ))}
          <mesh position={[0, -0.014, 0.067]} rotation={[0.25, 0, 0]} material={mats.mouthDark}>
            <boxGeometry args={[0.015, 0.026, 0.018]} />
          </mesh>
          {[-0.038, -0.028, 0.028, 0.038].map((cx, ci) => (
            <mesh key={ci} position={[cx, -0.038, 0.052]} rotation={[0, 0, cx * -4]} material={mats.colossalMuscle}>
              <cylinderGeometry args={[0.005, 0.004, 0.048, 5]} />
            </mesh>
          ))}
          <mesh position={[0, -0.042, 0.049]} scale={[0.98, 0.55, 0.65]} material={mats.mouthDark}>
            <boxGeometry args={[0.068, 0.032, 0.036]} />
          </mesh>
          <mesh position={[0, -0.034, 0.065]} material={mats.colossalBone}>
            <boxGeometry args={[0.054, 0.009, 0.008]} />
          </mesh>
          {/* Hinged Skeletal Lower Jaw for ominous steam-blast roars */}
          <group
            ref={(el) => {
              refs.current.jaw = el;
            }}
            position={[0, -0.036, 0.025]}
          >
            <mesh position={[0, -0.018, 0.03]} scale={[0.88, 0.45, 0.85]} material={mats.colossalMuscleDark}>
              <boxGeometry args={[0.058, 0.024, 0.038]} />
            </mesh>
            <mesh position={[0, -0.008, 0.04]} material={mats.colossalBone}>
              <boxGeometry args={[0.048, 0.008, 0.008]} />
            </mesh>
          </group>
        </group>
      </group>
    </group>
  );
}
