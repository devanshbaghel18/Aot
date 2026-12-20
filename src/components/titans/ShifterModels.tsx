import { useMemo } from 'react';
import { getTitanMaterials } from './TitanMaterials';

/**
 * 16m Armored Titan rig: smooth organic CapsuleGeometry anatomy with zero shoulder gaps,
 * sculpted beveled bronze-ivory plates hugging the torso, and menacing recessed amber eyes.
 */
export function ArmoredModel({ armorBroken = false }: { armorBroken?: boolean }) {
  const mats = useMemo(() => getTitanMaterials(), []);
  const plateMat = armorBroken ? mats.armoredPlateCracked : mats.armoredPlate;

  return (
    <group>
      {/* Heavy organic armored legs */}
      {[-1, 1].map((side) => (
        <group key={side} position={[side * 0.1, 0.46, 0]}>
          <mesh position={[0, -0.11, 0]} material={mats.colossalMuscleDark} castShadow>
            <capsuleGeometry args={[0.062, 0.14, 6, 10]} />
          </mesh>
          <mesh position={[0, -0.1, 0.036]} scale={[1.0, 1.0, 0.45]} material={plateMat}>
            <capsuleGeometry args={[0.056, 0.14, 5, 8]} />
          </mesh>
          <mesh position={[0, -0.34, 0]} material={mats.colossalMuscleDark} castShadow>
            <capsuleGeometry args={[0.054, 0.14, 6, 10]} />
          </mesh>
          <mesh position={[0, -0.33, 0.035]} scale={[1.0, 1.0, 0.42]} material={plateMat}>
            <capsuleGeometry args={[0.048, 0.15, 5, 8]} />
          </mesh>
        </group>
      ))}

      {/* Sculpted muscular armored torso */}
      <group position={[0, 0.48, 0]}>
        <mesh scale={[1.26, 0.78, 0.76]} material={mats.colossalMuscleDark}>
          <cylinderGeometry args={[0.135, 0.12, 0.14, 10]} />
        </mesh>
        <mesh position={[0, 0.17, 0]} scale={[1.36, 1.0, 0.74]} material={mats.colossalMuscle} castShadow>
          <cylinderGeometry args={[0.152, 0.112, 0.32, 12]} />
        </mesh>
        {/* Sculpted rounded chest armor plates hugging the pectorals */}
        {[-1, 1].map((side) => (
          <mesh
            key={side}
            position={[side * 0.082, 0.255, 0.068]}
            scale={[1.18, 0.72, 0.56]}
            material={plateMat}
            castShadow
          >
            <sphereGeometry args={[0.082, 10, 8]} />
          </mesh>
        ))}
        {/* Curved abdominal armor bands */}
        {[0.145, 0.085].map((ay, idx) => (
          <mesh
            key={idx}
            position={[0, ay, 0.058]}
            scale={[1.15 - idx * 0.08, 0.38, 0.58]}
            material={plateMat}
          >
            <sphereGeometry args={[0.095, 10, 7]} />
          </mesh>
        ))}

        {/* Seamless armored shoulder pauldrons & capsule arms */}
        {[-1, 1].map((side) => (
          <group key={`aarm-${side}`} position={[side * 0.195, 0.29, 0]}>
            <mesh scale={[1.18, 0.94, 0.98]} material={plateMat} castShadow>
              <sphereGeometry args={[0.078, 10, 8]} />
            </mesh>
            <mesh position={[side * 0.015, -0.14, 0.01]} material={mats.colossalMuscle} castShadow>
              <capsuleGeometry args={[0.044, 0.18, 5, 8]} />
            </mesh>
            <mesh position={[side * 0.022, -0.34, 0.02]} material={plateMat} castShadow>
              <capsuleGeometry args={[0.042, 0.18, 5, 8]} />
            </mesh>
          </group>
        ))}

        {/* Trapezius collar connecting smoothly to helmet head */}
        <mesh position={[0, 0.355, -0.01]} scale={[1.3, 0.7, 0.8]} material={mats.colossalMuscleDark}>
          <cylinderGeometry args={[0.068, 0.125, 0.1, 10]} />
        </mesh>

        {/* Vulnerable nape (glows brightly once armorBroken!) */}
        <mesh position={[0, 0.365, -0.075]}>
          <boxGeometry args={[0.082, 0.092, 0.026]} />
          <meshStandardMaterial
            color={armorBroken ? '#B82C22' : '#7A6852'}
            emissive={armorBroken ? '#FF5A3D' : '#22140E'}
            emissiveIntensity={armorBroken ? 0.95 : 0.08}
            roughness={0.5}
          />
        </mesh>

        {/* Armored helmet head + dark recessed brow + restrained menacing amber eyes */}
        <group position={[0, 0.43, 0.012]}>
          <mesh scale={[0.98, 1.12, 1.04]} material={plateMat} castShadow>
            <sphereGeometry args={[0.074, 12, 10]} />
          </mesh>
          <mesh position={[0, -0.036, 0.052]} scale={[1.05, 0.55, 0.6]} material={plateMat}>
            <sphereGeometry args={[0.058, 10, 8]} />
          </mesh>
          <mesh position={[0, 0.014, 0.058]} scale={[1.2, 0.28, 0.38]} material={mats.mouthDark}>
            <boxGeometry args={[0.08, 0.045, 0.04]} />
          </mesh>
          {[-1, 1].map((side) => (
            <mesh key={side} position={[side * 0.024, 0.012, 0.074]}>
              <sphereGeometry args={[0.0065, 6, 6]} />
              <meshBasicMaterial color="#FFB940" />
            </mesh>
          ))}
        </group>
      </group>
    </group>
  );
}

/**
 * 18m Beast Titan rig: towering hunched ape silhouette, coarse brown fur PBR material,
 * rounded pot-belly, elongated knuckle-dragging throwing arms, bearded jaw & sharp ears.
 */
export function BeastModel() {
  const mats = useMemo(() => getTitanMaterials(), []);

  return (
    <group>
      {[-1, 1].map((side) => (
        <group key={side} position={[side * 0.115, 0.42, 0]}>
          <mesh position={[0, -0.1, 0]} material={mats.beastFur} castShadow>
            <capsuleGeometry args={[0.058, 0.14, 6, 10]} />
          </mesh>
          <mesh position={[0, -0.3, 0.01]} material={mats.beastFur} castShadow>
            <capsuleGeometry args={[0.048, 0.15, 6, 10]} />
          </mesh>
        </group>
      ))}

      <group position={[0, 0.44, 0]}>
        <mesh position={[0, 0.13, 0.03]} scale={[1.22, 1.05, 1.05]} material={mats.beastFur} castShadow>
          <sphereGeometry args={[0.165, 12, 10]} />
        </mesh>
        <mesh position={[0, 0.29, -0.02]} scale={[1.55, 0.85, 0.92]} material={mats.beastFur} castShadow>
          <sphereGeometry args={[0.145, 12, 10]} />
        </mesh>

        {[-1, 1].map((side) => (
          <group key={`barm-${side}`} position={[side * 0.23, 0.3, 0]}>
            <mesh scale={[1.1, 1.0, 1.0]} material={mats.beastFur}>
              <sphereGeometry args={[0.072, 9, 8]} />
            </mesh>
            <mesh position={[side * 0.02, -0.19, 0.015]} material={mats.beastFur} castShadow>
              <capsuleGeometry args={[0.042, 0.28, 5, 8]} />
            </mesh>
            <mesh position={[side * 0.032, -0.46, 0.03]} material={mats.beastFur} castShadow>
              <capsuleGeometry args={[0.035, 0.28, 5, 8]} />
            </mesh>
            <mesh position={[side * 0.038, -0.64, 0.04]} scale={[1.1, 1.0, 1.1]} material={mats.colossalMuscleDark}>
              <sphereGeometry args={[0.048, 8, 8]} />
            </mesh>
          </group>
        ))}

        <mesh position={[0, 0.38, -0.095]}>
          <boxGeometry args={[0.078, 0.095, 0.028]} />
          <meshStandardMaterial color="#8F2822" emissive="#E85A4A" emissiveIntensity={0.35} />
        </mesh>

        <group position={[0, 0.44, 0.045]}>
          <mesh scale={[1.05, 1.0, 1.08]} material={mats.beastFur} castShadow>
            <sphereGeometry args={[0.078, 12, 10]} />
          </mesh>
          <mesh position={[0, 0.0, 0.052]} scale={[0.88, 0.88, 0.55]}>
            <sphereGeometry args={[0.068, 10, 8]} />
            <meshStandardMaterial color="#8E6C5A" roughness={0.78} />
          </mesh>
          {[-1, 1].map((side) => (
            <mesh key={side} position={[side * 0.082, 0.02, -0.01]} rotation={[0, 0, side * -0.55]} material={mats.beastFur}>
              <coneGeometry args={[0.022, 0.065, 5]} />
            </mesh>
          ))}
          {[-1, 1].map((side) => (
            <mesh key={`be-${side}`} position={[side * 0.024, 0.015, 0.082]}>
              <sphereGeometry args={[0.007, 6, 6]} />
              <meshBasicMaterial color="#FF9642" />
            </mesh>
          ))}
          <mesh position={[0, -0.032, 0.082]} material={mats.bone}>
            <boxGeometry args={[0.056, 0.012, 0.01]} />
          </mesh>
        </group>
      </group>
    </group>
  );
}
