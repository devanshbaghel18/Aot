import { useMemo } from 'react';
import { getTitanMaterials } from './TitanMaterials';

/**
 * 16m Armored Titan rig: bronze-ivory hardened plates over raw crimson muscle seams,
 * bull-rush pauldrons, armored helm jawline, glowing amber eyes.
 */
export function ArmoredModel({ armorBroken = false }: { armorBroken?: boolean }) {
  const mats = useMemo(() => getTitanMaterials(), []);
  const plateMat = armorBroken ? mats.armoredPlateCracked : mats.armoredPlate;

  return (
    <group>
      {/* Heavy armored pillar legs */}
      {[-1, 1].map((side) => (
        <group key={side} position={[side * 0.1, 0.46, 0]}>
          <mesh position={[0, -0.11, 0]} material={mats.colossalMuscleDark} castShadow>
            <cylinderGeometry args={[0.062, 0.056, 0.24, 10]} />
          </mesh>
          {/* Hardened thigh plate */}
          <mesh position={[0, -0.1, 0.04]} material={plateMat}>
            <boxGeometry args={[0.092, 0.2, 0.048]} />
          </mesh>
          {/* Shin greave plate */}
          <mesh position={[0, -0.34, 0]} material={mats.colossalMuscleDark} castShadow>
            <cylinderGeometry args={[0.056, 0.048, 0.24, 10]} />
          </mesh>
          <mesh position={[0, -0.33, 0.042]} material={plateMat}>
            <boxGeometry args={[0.082, 0.22, 0.04]} />
          </mesh>
        </group>
      ))}

      {/* Armored torso */}
      <group position={[0, 0.48, 0]}>
        <mesh scale={[1.26, 0.78, 0.76]} material={mats.colossalMuscleDark}>
          <cylinderGeometry args={[0.135, 0.12, 0.14, 10]} />
        </mesh>
        <mesh position={[0, 0.17, 0]} scale={[1.38, 1.0, 0.74]} material={mats.colossalMuscle} castShadow>
          <cylinderGeometry args={[0.155, 0.115, 0.32, 12]} />
        </mesh>
        {/* Layered chest armor plates */}
        {[-1, 1].map((side) => (
          <mesh key={side} position={[side * 0.088, 0.25, 0.085]} material={plateMat} castShadow>
            <boxGeometry args={[0.13, 0.135, 0.055]} />
          </mesh>
        ))}
        {/* Segmented abdominal armor bands */}
        {[0.14, 0.08].map((ay, idx) => (
          <mesh key={idx} position={[0, ay, 0.072]} material={plateMat}>
            <boxGeometry args={[0.18 - idx * 0.02, 0.048, 0.05]} />
          </mesh>
        ))}

        {/* Huge armored shoulder pauldrons & forearm gauntlets */}
        {[-1, 1].map((side) => (
          <group key={`aarm-${side}`} position={[side * 0.225, 0.29, 0]}>
            <mesh scale={[1.15, 0.92, 0.95]} material={plateMat} castShadow>
              <sphereGeometry args={[0.072, 10, 8]} />
            </mesh>
            <mesh position={[side * 0.015, -0.15, 0.01]} material={mats.colossalMuscle} castShadow>
              <cylinderGeometry args={[0.044, 0.036, 0.24, 9]} />
            </mesh>
            <mesh position={[side * 0.02, -0.34, 0.02]} material={plateMat} castShadow>
              <boxGeometry args={[0.078, 0.22, 0.082]} />
            </mesh>
          </group>
        ))}

        {/* Vulnerable nape (exposed glowing amber-red when armorBroken!) */}
        <mesh position={[0, 0.355, -0.075]}>
          <boxGeometry args={[0.085, 0.095, 0.028]} />
          <meshStandardMaterial
            color={armorBroken ? '#B82C22' : '#7A6852'}
            emissive={armorBroken ? '#FF5A3D' : '#22140E'}
            emissiveIntensity={armorBroken ? 0.95 : 0.08}
            roughness={0.5}
          />
        </mesh>

        {/* Armored helmet head + glowing amber eyes */}
        <group position={[0, 0.425, 0.015]}>
          <mesh scale={[0.98, 1.12, 1.04]} material={plateMat} castShadow>
            <sphereGeometry args={[0.074, 12, 10]} />
          </mesh>
          {/* Jaw shield */}
          <mesh position={[0, -0.038, 0.056]} material={plateMat}>
            <boxGeometry args={[0.095, 0.045, 0.048]} />
          </mesh>
          {[-1, 1].map((side) => (
            <mesh key={side} position={[side * 0.027, 0.008, 0.068]}>
              <boxGeometry args={[0.022, 0.012, 0.012]} />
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
      {/* Sturdy ape-like lower legs */}
      {[-1, 1].map((side) => (
        <group key={side} position={[side * 0.115, 0.42, 0]}>
          <mesh position={[0, -0.1, 0]} material={mats.beastFur} castShadow>
            <cylinderGeometry args={[0.065, 0.052, 0.22, 10]} />
          </mesh>
          <mesh position={[0, -0.3, 0.01]} material={mats.beastFur} castShadow>
            <cylinderGeometry args={[0.052, 0.046, 0.22, 10]} />
          </mesh>
        </group>
      ))}

      {/* Broad hunched furred body */}
      <group position={[0, 0.44, 0]}>
        {/* Signature rounded pot-belly */}
        <mesh position={[0, 0.13, 0.03]} scale={[1.22, 1.05, 1.05]} material={mats.beastFur} castShadow>
          <sphereGeometry args={[0.165, 12, 10]} />
        </mesh>
        {/* Broad hunched shoulders */}
        <mesh position={[0, 0.29, -0.02]} scale={[1.55, 0.85, 0.92]} material={mats.beastFur} castShadow>
          <sphereGeometry args={[0.145, 12, 10]} />
        </mesh>

        {/* Extremely long throwing arms reaching down toward ankles! */}
        {[-1, 1].map((side) => (
          <group key={`barm-${side}`} position={[side * 0.26, 0.3, 0]}>
            <mesh scale={[1.1, 1.0, 1.0]} material={mats.beastFur}>
              <sphereGeometry args={[0.072, 9, 8]} />
            </mesh>
            <mesh position={[side * 0.02, -0.19, 0.015]} material={mats.beastFur} castShadow>
              <cylinderGeometry args={[0.048, 0.038, 0.36, 9]} />
            </mesh>
            <mesh position={[side * 0.032, -0.46, 0.03]} material={mats.beastFur} castShadow>
              <cylinderGeometry args={[0.042, 0.03, 0.34, 9]} />
            </mesh>
            {/* Huge throwing fist */}
            <mesh position={[side * 0.038, -0.65, 0.04]} scale={[1.1, 1.0, 1.1]} material={mats.colossalMuscleDark}>
              <sphereGeometry args={[0.05, 8, 8]} />
            </mesh>
          </group>
        ))}

        {/* Nape weak point nestled in fur */}
        <mesh position={[0, 0.38, -0.095]}>
          <boxGeometry args={[0.078, 0.095, 0.028]} />
          <meshStandardMaterial color="#8F2822" emissive="#E85A4A" emissiveIntensity={0.35} />
        </mesh>

        {/* Ape-like head with pointed ears, beard & glowing eerie eyes */}
        <group position={[0, 0.44, 0.045]}>
          <mesh scale={[1.05, 1.0, 1.08]} material={mats.beastFur} castShadow>
            <sphereGeometry args={[0.078, 12, 10]} />
          </mesh>
          {/* Face mask skin */}
          <mesh position={[0, 0.0, 0.052]} scale={[0.88, 0.88, 0.55]}>
            <sphereGeometry args={[0.068, 10, 8]} />
            <meshStandardMaterial color="#8E6C5A" roughness={0.78} />
          </mesh>
          {/* Pointed ears */}
          {[-1, 1].map((side) => (
            <mesh key={side} position={[side * 0.082, 0.02, -0.01]} rotation={[0, 0, side * -0.55]} material={mats.beastFur}>
              <coneGeometry args={[0.022, 0.065, 5]} />
            </mesh>
          ))}
          {/* Eerie red-amber eyes */}
          {[-1, 1].map((side) => (
            <mesh key={`be-${side}`} position={[side * 0.024, 0.015, 0.082]}>
              <sphereGeometry args={[0.008, 6, 6]} />
              <meshBasicMaterial color="#FF9642" />
            </mesh>
          ))}
          {/* Grinning jaw teeth */}
          <mesh position={[0, -0.032, 0.082]} material={mats.bone}>
            <boxGeometry args={[0.056, 0.012, 0.01]} />
          </mesh>
        </group>
      </group>
    </group>
  );
}
