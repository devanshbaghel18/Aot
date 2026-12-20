import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { getTitanMaterials } from './TitanMaterials';

export interface ColossalPoseRefs {
  body?: THREE.Group | null;
  head?: THREE.Group | null;
  leftArm?: THREE.Group | null;
  rightArm?: THREE.Group | null;
  leftLeg?: THREE.Group | null;
  rightLeg?: THREE.Group | null;
  steamSphere?: THREE.Mesh | null;
  napeMesh?: THREE.Mesh | null;
  coreMesh?: THREE.Mesh | null;
}

/**
 * Canon écorché skinless Colossal Titan mesh rig (60-76m):
 * - Disproportionately huge pillar lower legs & splayed feet for monumental triangular mass.
 * - Tapered waist -> flaring lats/traps -> curved exposed ribcage & pale sternum.
 * - Tiny skeletal skull head with sunken sockets, cheek sinew cords, clenched teeth & trachea neck.
 * - Long hanging sinew arms with oversized claw-like skeletal hands.
 */
export function ColossalModel({
  steamIntensity = 0.25,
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
  const steamShellRef = useRef<THREE.Mesh | null>(null);
  const coreRef = useRef<THREE.Mesh | null>(null);
  const napeRef = useRef<THREE.Mesh | null>(null);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (steamShellRef.current) {
      const mat = steamShellRef.current.material as THREE.MeshBasicMaterial;
      mat.opacity = Math.min(0.68, steamIntensity * (0.85 + Math.sin(t * 9) * 0.15));
      steamShellRef.current.rotation.y = t * 0.55;
      const pulse = 1 + chargeGlow * 0.22 + Math.sin(t * 6) * 0.04;
      steamShellRef.current.scale.setScalar(pulse);
    }
    if (coreRef.current) {
      const m = coreRef.current.material as THREE.MeshStandardMaterial;
      m.emissiveIntensity = 0.18 + chargeGlow * 2.1 + Math.sin(t * 10) * (chargeGlow * 0.35);
    }
    if (napeRef.current) {
      const m = napeRef.current.material as THREE.MeshStandardMaterial;
      m.emissiveIntensity = napeExposed ? 0.95 + Math.sin(t * 9) * 0.3 : 0.18;
    }
  });

  // Curved ribcage arc segments
  const ribHeights = [0.60, 0.642, 0.684, 0.724];

  return (
    <group>
      {/* Monumental Pillar Legs & Splayed Feet (massive triangular lower silhouette!) */}
      {([-1, 1] as const).map((side) => (
        <group
          key={side}
          ref={(el) => {
            if (side === -1) refs.current.leftLeg = el;
            else refs.current.rightLeg = el;
          }}
          position={[side * 0.11, 0.48, 0]}
        >
          {/* Heavy quadriceps thigh */}
          <mesh position={[0, -0.11, 0.008]} material={mats.colossalMuscle} castShadow>
            <cylinderGeometry args={[0.068, 0.072, 0.24, 12]} />
          </mesh>
          {/* Exposed patella kneecap bone */}
          <mesh position={[0, -0.23, 0.065]} scale={[1.0, 0.78, 0.55]} material={mats.colossalBone}>
            <sphereGeometry args={[0.046, 8, 8]} />
          </mesh>
          {/* Enormous tree-trunk calf & ankle */}
          <mesh position={[0, -0.35, -0.005]} material={mats.colossalMuscle} castShadow>
            <cylinderGeometry args={[0.076, 0.095, 0.24, 12]} />
          </mesh>
          {/* Achilles tendon rear strip */}
          <mesh position={[0, -0.36, -0.076]} material={mats.colossalBone}>
            <boxGeometry args={[0.028, 0.2, 0.022]} />
          </mesh>
          {/* Massive splayed foot */}
          <mesh position={[0, -0.465, 0.045]} scale={[1.05, 0.45, 1.65]} material={mats.colossalMuscleDark}>
            <sphereGeometry args={[0.088, 10, 8]} />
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
        {/* Sculpted pelvis / hip sinew */}
        <mesh position={[0, 0.015, 0]} scale={[1.22, 0.72, 0.78]} material={mats.colossalMuscleDark}>
          <cylinderGeometry args={[0.14, 0.13, 0.14, 12]} />
        </mesh>

        {/* Tapered abdominal column */}
        <mesh position={[0, 0.11, 0]} scale={[1.18, 1.0, 0.68]} material={mats.colossalMuscle} castShadow>
          <cylinderGeometry args={[0.125, 0.105, 0.16, 12]} />
        </mesh>

        {/* Broad flaring upper thoracic torso */}
        <mesh position={[0, 0.24, 0.005]} scale={[1.42, 1.0, 0.72]} material={mats.colossalMuscle} castShadow>
          <cylinderGeometry args={[0.158, 0.112, 0.21, 14]} />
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
          <sphereGeometry args={[0.095, 12, 10]} />
        </mesh>

        {/* Pale exposed sternum vertical plate */}
        <mesh position={[0, 0.205, 0.102]} material={mats.colossalBone}>
          <boxGeometry args={[0.032, 0.175, 0.022]} />
        </mesh>

        {/* Curved écorché exposed ribcage arcs */}
        {ribHeights.map((ry, ri) => {
          const width = 0.095 + ri * 0.012;
          return (
            <mesh
              key={ri}
              position={[0, ry - 0.48, 0.03]}
              rotation={[Math.PI / 2 - 0.12, 0, 0]}
              scale={[1.0, 0.68, 0.35]}
              material={mats.colossalBone}
            >
              <torusGeometry args={[width, 0.013, 6, 16, Math.PI]} />
            </mesh>
          );
        })}

        {/* Heavy striated pectoral plates */}
        {([-1, 1] as const).map((side) => (
          <mesh
            key={`pec-${side}`}
            position={[side * 0.088, 0.29, 0.072]}
            scale={[1.25, 0.62, 0.52]}
            material={mats.colossalMuscle}
          >
            <sphereGeometry args={[0.078, 10, 8]} />
          </mesh>
        ))}

        {/* Huge flaring trapezius muscle ridge climbing directly into the tiny skull! */}
        <mesh position={[0, 0.365, -0.018]} scale={[1.4, 0.65, 0.72]} material={mats.colossalMuscleDark}>
          <cylinderGeometry args={[0.068, 0.145, 0.14, 12]} />
        </mesh>

        {/* Exposed pale trachea windpipe cords down the front of the neck */}
        {[-0.022, 0, 0.022].map((tx, ti) => (
          <mesh key={ti} position={[tx, 0.365, 0.056]} material={mats.colossalBone}>
            <cylinderGeometry args={[0.008, 0.01, 0.12, 6]} />
          </mesh>
        ))}

        {/* Exposed Colossal Nape Weak Point */}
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

        {/* Long drooping sinew arms with oversized skeletal hands */}
        {([-1, 1] as const).map((side) => (
          <group
            key={`arm-${side}`}
            ref={(el) => {
              if (side === -1) refs.current.leftArm = el;
              else refs.current.rightArm = el;
            }}
            position={[side * 0.235, 0.315, 0]}
          >
            {/* Striated deltoid cap */}
            <mesh scale={[1.05, 0.92, 0.88]} material={mats.colossalMuscle}>
              <sphereGeometry args={[0.064, 10, 8]} />
            </mesh>
            {/* Upper arm */}
            <mesh position={[side * 0.018, -0.14, 0.01]} material={mats.colossalMuscle} castShadow>
              <cylinderGeometry args={[0.044, 0.036, 0.26, 9]} />
            </mesh>
            {/* Exposed elbow tendon ring */}
            <mesh position={[side * 0.022, -0.27, 0.015]} material={mats.colossalBone}>
              <sphereGeometry args={[0.034, 8, 8]} />
            </mesh>
            {/* Elongated forearm reaching past knees */}
            <mesh position={[side * 0.028, -0.43, 0.02]} material={mats.colossalMuscleDark} castShadow>
              <cylinderGeometry args={[0.038, 0.026, 0.32, 9]} />
            </mesh>
            {/* Oversized skeletal grabbing hand */}
            <mesh position={[side * 0.032, -0.61, 0.025]} scale={[0.92, 1.35, 0.65]} material={mats.colossalBone}>
              <boxGeometry args={[0.055, 0.065, 0.04]} />
            </mesh>
          </group>
        ))}

        {/* Disproportionately Small Haunting Skeletal Skull Head */}
        <group
          ref={(el) => {
            refs.current.head = el;
          }}
          position={[0, 0.445, 0.018]}
          scale={0.84}
        >
          {/* Cranium */}
          <mesh scale={[0.88, 1.12, 0.98]} material={mats.colossalMuscle} castShadow>
            <sphereGeometry args={[0.068, 14, 12]} />
          </mesh>
          {/* Exposed pale zygomatic cheekbone arches */}
          <mesh position={[0, -0.008, 0.052]} scale={[1.15, 0.28, 0.45]} material={mats.colossalBone}>
            <boxGeometry args={[0.095, 0.04, 0.04]} />
          </mesh>
          {/* Heavy furrowed brow */}
          <mesh position={[0, 0.024, 0.056]} scale={[1.15, 0.36, 0.48]} material={mats.colossalMuscleDark}>
            <boxGeometry args={[0.088, 0.032, 0.038]} />
          </mesh>
          {/* Deep sunken black sockets + tiny piercing pale irises */}
          {[-1, 1].map((side) => (
            <group key={`ceye-${side}`} position={[side * 0.024, 0.006, 0.058]}>
              <mesh>
                <sphereGeometry args={[0.015, 8, 8]} />
                <meshStandardMaterial color="#160D0C" roughness={0.96} />
              </mesh>
              <mesh position={[0, 0, 0.01]}>
                <sphereGeometry args={[0.0062, 8, 8]} />
                <meshBasicMaterial color="#EFE8DA" />
              </mesh>
              <mesh position={[0, 0, 0.0145]}>
                <sphereGeometry args={[0.0028, 6, 6]} />
                <meshBasicMaterial color="#140C0B" />
              </mesh>
            </group>
          ))}
          {/* Nasal cavity slit */}
          <mesh position={[0, -0.014, 0.067]} rotation={[0.25, 0, 0]} material={mats.mouthDark}>
            <boxGeometry args={[0.015, 0.026, 0.018]} />
          </mesh>
          {/* Stretched raw cheek tendon cords across exposed lipless teeth */}
          {[-0.038, -0.028, 0.028, 0.038].map((cx, ci) => (
            <mesh key={ci} position={[cx, -0.038, 0.052]} rotation={[0, 0, cx * -4]} material={mats.colossalMuscle}>
              <cylinderGeometry args={[0.005, 0.004, 0.048, 5]} />
            </mesh>
          ))}
          {/* Dark jaw recess + clenched ivory upper & lower teeth */}
          <mesh position={[0, -0.042, 0.049]} scale={[0.98, 0.55, 0.65]} material={mats.mouthDark}>
            <boxGeometry args={[0.068, 0.032, 0.036]} />
          </mesh>
          <mesh position={[0, -0.034, 0.065]} material={mats.colossalBone}>
            <boxGeometry args={[0.054, 0.009, 0.008]} />
          </mesh>
          <mesh position={[0, -0.048, 0.063]} material={mats.colossalBone}>
            <boxGeometry args={[0.048, 0.008, 0.008]} />
          </mesh>
        </group>

        {/* Translucent billowing thermal steam envelope (pulses huge during Steam Defense!) */}
        <mesh
          ref={(el) => {
            steamShellRef.current = el;
            refs.current.steamSphere = el;
          }}
          position={[0, 0.25, 0]}
        >
          <icosahedronGeometry args={[0.46, 2]} />
          <meshBasicMaterial
            color="#F0ECE6"
            transparent
            opacity={steamIntensity}
            depthWrite={false}
          />
        </mesh>
      </group>
    </group>
  );
}
