import { useMemo, useRef } from 'react';
import { getTitanMaterials } from './TitanMaterials';

export interface ShifterPoseRefs {
  body?: import('three').Group | null;
  head?: import('three').Group | null;
  jaw?: import('three').Group | null;
  leftArm?: import('three').Group | null;
  rightArm?: import('three').Group | null;
  leftLeg?: import('three').Group | null;
  rightLeg?: import('three').Group | null;
  crystalShell?: import('three').Mesh | null;
}

/**
 * 16m Armored Titan rig: full animated poseRef articulation (legs, arms, torso, head),
 * sculpted beveled bronze-ivory plates hugging muscles, feet, fists & menacing amber eyes.
 */
export function ArmoredModel({
  armorBroken = false,
  poseRef,
}: {
  armorBroken?: boolean;
  poseRef?: React.MutableRefObject<ShifterPoseRefs>;
}) {
  const mats = useMemo(() => getTitanMaterials(), []);
  const plateMat = armorBroken ? mats.armoredPlateCracked : mats.armoredPlate;
  const internalRefs = useRef<ShifterPoseRefs>({});
  const refs = poseRef ?? internalRefs;

  return (
    <group>
      {/* Heavy animated organic armored legs + feet */}
      {([-1, 1] as const).map((side) => (
        <group
          key={side}
          ref={(el) => {
            if (side === -1) refs.current.leftLeg = el;
            else refs.current.rightLeg = el;
          }}
          position={[side * 0.1, 0.46, 0]}
        >
          <mesh position={[0, -0.11, 0]} material={mats.colossalMuscleDark} castShadow>
            <capsuleGeometry args={[0.062, 0.14, 6, 10]} />
          </mesh>
          <mesh position={[0, -0.1, 0.036]} scale={[1.0, 1.0, 0.45]} material={plateMat}>
            <capsuleGeometry args={[0.056, 0.14, 5, 8]} />
          </mesh>
          <mesh position={[0, -0.23, 0.042]} scale={[0.9, 0.72, 0.52]} material={plateMat}>
            <sphereGeometry args={[0.044, 8, 7]} />
          </mesh>
          <mesh position={[0, -0.34, 0]} material={mats.colossalMuscleDark} castShadow>
            <capsuleGeometry args={[0.054, 0.14, 6, 10]} />
          </mesh>
          <mesh position={[0, -0.33, 0.035]} scale={[1.0, 1.0, 0.42]} material={plateMat}>
            <capsuleGeometry args={[0.048, 0.15, 5, 8]} />
          </mesh>
          <mesh position={[0, -0.455, 0.035]} scale={[0.95, 0.44, 1.55]} material={plateMat} castShadow>
            <sphereGeometry args={[0.052, 8, 6]} />
          </mesh>
        </group>
      ))}

      {/* Sculpted muscular armored torso */}
      <group
        ref={(el) => {
          refs.current.body = el;
        }}
        position={[0, 0.48, 0]}
      >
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
        {/* Curved dorsal back armor plates */}
        {[-1, 1].map((side) => (
          <mesh
            key={`bk-${side}`}
            position={[side * 0.072, 0.24, -0.064]}
            scale={[1.1, 0.85, 0.48]}
            material={plateMat}
            castShadow
          >
            <sphereGeometry args={[0.078, 10, 8]} />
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

        {/* Animated armored shoulder pauldrons, capsule arms & heavy fists */}
        {([-1, 1] as const).map((side) => (
          <group
            key={`aarm-${side}`}
            ref={(el) => {
              if (side === -1) refs.current.leftArm = el;
              else refs.current.rightArm = el;
            }}
            position={[side * 0.195, 0.29, 0]}
          >
            <mesh scale={[1.18, 0.94, 0.98]} material={plateMat} castShadow>
              <sphereGeometry args={[0.078, 10, 8]} />
            </mesh>
            <mesh position={[side * 0.015, -0.14, 0.01]} material={mats.colossalMuscle} castShadow>
              <capsuleGeometry args={[0.044, 0.18, 5, 8]} />
            </mesh>
            <mesh position={[side * 0.022, -0.34, 0.02]} material={plateMat} castShadow>
              <capsuleGeometry args={[0.042, 0.18, 5, 8]} />
            </mesh>
            <mesh position={[side * 0.024, -0.46, 0.028]} scale={[1.05, 1.0, 0.88]} material={plateMat}>
              <sphereGeometry args={[0.042, 8, 7]} />
            </mesh>
          </group>
        ))}

        {/* Trapezius collar connecting smoothly to helmet head */}
        <mesh position={[0, 0.355, -0.01]} scale={[1.3, 0.7, 0.8]} material={mats.colossalMuscleDark}>
          <cylinderGeometry args={[0.068, 0.125, 0.1, 10]} />
        </mesh>

        {/* Nape plate (natural armored plate until broken by Thunder Spears / cannons!) */}
        <mesh position={[0, 0.365, -0.075]} scale={[1.0, 1.0, 0.42]}>
          <sphereGeometry args={[0.056, 8, 7]} />
          <meshStandardMaterial
            color={armorBroken ? '#8A2820' : '#B8A88C'}
            emissive={armorBroken ? '#FF4A2E' : '#000000'}
            emissiveIntensity={armorBroken ? 0.55 : 0}
            roughness={armorBroken ? 0.5 : 0.38}
            metalness={armorBroken ? 0.08 : 0.28}
          />
        </mesh>

        {/* Armored cheek/jaw flanges + helmet head + dark recessed brow + menacing amber eyes */}
        <group
          ref={(el) => {
            refs.current.head = el;
          }}
          position={[0, 0.43, 0.012]}
        >
          <mesh scale={[0.98, 1.12, 1.04]} material={plateMat} castShadow>
            <sphereGeometry args={[0.074, 12, 10]} />
          </mesh>
          <mesh position={[0, -0.036, 0.052]} scale={[1.05, 0.55, 0.6]} material={plateMat}>
            <sphereGeometry args={[0.058, 10, 8]} />
          </mesh>
          {/* Distinct Reiner cheek armor flanges */}
          {[-1, 1].map((side) => (
            <mesh key={`cf-${side}`} position={[side * 0.058, -0.012, 0.044]} rotation={[0, side * 0.45, side * -0.18]} material={plateMat}>
              <boxGeometry args={[0.024, 0.044, 0.036]} />
            </mesh>
          ))}
          <mesh position={[0, 0.014, 0.058]} scale={[1.2, 0.28, 0.38]} material={mats.mouthDark}>
            <boxGeometry args={[0.08, 0.045, 0.04]} />
          </mesh>
          {/* Short swept-back blond-ash armor crown spikes */}
          {[-0.035, 0, 0.035].map((hx, hi) => (
            <mesh key={`ah-${hi}`} position={[hx, 0.068, -0.025]} rotation={[-0.7, 0, hx * -2.2]} material={plateMat}>
              <coneGeometry args={[0.024, 0.075, 5]} />
            </mesh>
          ))}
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
 * 18m Beast Titan rig: full animated poseRef articulation, coarse brown fur PBR material,
 * rounded pot-belly, elongated knuckle-dragging throwing arms, bearded jaw & sharp ears.
 */
export function BeastModel({ poseRef }: { poseRef?: React.MutableRefObject<ShifterPoseRefs> }) {
  const mats = useMemo(() => getTitanMaterials(), []);
  const internalRefs = useRef<ShifterPoseRefs>({});
  const refs = poseRef ?? internalRefs;

  return (
    <group>
      {([-1, 1] as const).map((side) => (
        <group
          key={side}
          ref={(el) => {
            if (side === -1) refs.current.leftLeg = el;
            else refs.current.rightLeg = el;
          }}
          position={[side * 0.115, 0.42, 0]}
        >
          <mesh position={[0, -0.1, 0]} material={mats.beastFur} castShadow>
            <capsuleGeometry args={[0.058, 0.14, 6, 10]} />
          </mesh>
          <mesh position={[0, -0.3, 0.01]} material={mats.beastFur} castShadow>
            <capsuleGeometry args={[0.048, 0.15, 6, 10]} />
          </mesh>
          <mesh position={[0, -0.41, 0.032]} scale={[1.0, 0.45, 1.48]} material={mats.beastFur}>
            <sphereGeometry args={[0.048, 8, 6]} />
          </mesh>
        </group>
      ))}

      <group
        ref={(el) => {
          refs.current.body = el;
        }}
        position={[0, 0.44, 0]}
      >
        <mesh position={[0, 0.13, 0.03]} scale={[1.22, 1.05, 1.05]} material={mats.beastFur} castShadow>
          <sphereGeometry args={[0.165, 12, 10]} />
        </mesh>
        <mesh position={[0, 0.29, -0.02]} scale={[1.55, 0.85, 0.92]} material={mats.beastFur} castShadow>
          <sphereGeometry args={[0.145, 12, 10]} />
        </mesh>

        {([-1, 1] as const).map((side) => (
          <group
            key={`barm-${side}`}
            ref={(el) => {
              if (side === -1) refs.current.leftArm = el;
              else refs.current.rightArm = el;
            }}
            position={[side * 0.23, 0.3, 0]}
          >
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

        {/* Natural furred nape ridge (no bright neon rectangle) */}
        <mesh position={[0, 0.37, -0.088]} scale={[0.95, 1.05, 0.48]} material={mats.colossalMuscleDark}>
          <sphereGeometry args={[0.045, 8, 7]} />
        </mesh>

        <group
          ref={(el) => {
            refs.current.head = el;
          }}
          position={[0, 0.44, 0.045]}
        >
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
          {/* Animated Hinged Bearded Ape Jaw for boulder-throw roars */}
          <group
            ref={(el) => {
              refs.current.jaw = el;
            }}
            position={[0, -0.028, 0.038]}
          >
            <mesh position={[0, -0.026, 0.028]} scale={[0.98, 0.65, 0.78]} material={mats.beastFur}>
              <sphereGeometry args={[0.048, 8, 7]} />
            </mesh>
            <mesh position={[0, -0.01, 0.044]} material={mats.bone}>
              <boxGeometry args={[0.048, 0.01, 0.009]} />
            </mesh>
          </group>
        </group>
      </group>
    </group>
  );
}

/**
 * 14.2m Female Titan rig: athletic crimson-striated écorché silhouette, swept blonde hair,
 * cyan eyes, and glowing translucent crystal hardening shell on fists & nape during crystal_guard!
 */
export function FemaleModel({
  armorBroken = false,
  poseRef,
}: {
  armorBroken?: boolean;
  poseRef?: React.MutableRefObject<ShifterPoseRefs>;
}) {
  const mats = useMemo(() => getTitanMaterials(), []);
  const internalRefs = useRef<ShifterPoseRefs>({});
  const refs = poseRef ?? internalRefs;

  return (
    <group>
      {([-1, 1] as const).map((side) => (
        <group
          key={side}
          ref={(el) => {
            if (side === -1) refs.current.leftLeg = el;
            else refs.current.rightLeg = el;
          }}
          position={[side * 0.088, 0.47, 0]}
        >
          <mesh position={[0, -0.11, 0]} material={mats.colossalMuscle} castShadow>
            <capsuleGeometry args={[0.049, 0.15, 6, 10]} />
          </mesh>
          <mesh position={[0, -0.34, -0.006]} material={mats.femaleSkin} castShadow>
            <capsuleGeometry args={[0.036, 0.17, 6, 10]} />
          </mesh>
          <mesh position={[0, -0.46, 0.034]} scale={[0.88, 0.4, 1.48]} material={mats.femaleSkin}>
            <sphereGeometry args={[0.044, 8, 6]} />
          </mesh>
        </group>
      ))}

      <group ref={(el) => { refs.current.body = el; }} position={[0, 0.48, 0]}>
        <mesh scale={[1.18, 0.78, 0.78]} material={mats.femaleSkin}>
          <sphereGeometry args={[0.116, 10, 8]} />
        </mesh>
        <mesh position={[0, 0.11, 0.005]} scale={[0.92, 1.0, 0.72]} material={mats.colossalMuscle} castShadow>
          <cylinderGeometry args={[0.112, 0.088, 0.18, 12]} />
        </mesh>
        <mesh position={[0, 0.24, 0.008]} scale={[1.28, 0.96, 0.74]} material={mats.colossalMuscle} castShadow>
          <sphereGeometry args={[0.118, 12, 10]} />
        </mesh>
        {[-1, 1].map((side) => (
          <mesh key={`fp-${side}`} position={[side * 0.056, 0.248, 0.064]} scale={[0.95, 0.78, 0.65]} material={mats.femaleSkin}>
            <sphereGeometry args={[0.056, 8, 7]} />
          </mesh>
        ))}

        {/* Crystalline nape guard shell (toggled visible during crystal_guard!) */}
        <mesh
          ref={(el) => { refs.current.crystalShell = el; }}
          position={[0, 0.36, -0.068]}
          scale={[1.05, 1.25, 0.55]}
          material={mats.hardenedCrystal}
          visible={false}
        >
          <octahedronGeometry args={[0.062, 1]} />
        </mesh>
        <mesh position={[0, 0.36, -0.055]} scale={[0.9, 1.0, 0.42]}>
          <sphereGeometry args={[0.04, 7, 6]} />
          <meshStandardMaterial
            color={armorBroken ? '#9E2A20' : '#A9D6E8'}
            emissive={armorBroken ? '#FF4A2E' : '#2C8EB8'}
            emissiveIntensity={armorBroken ? 0.5 : 0.18}
            roughness={0.35}
          />
        </mesh>

        {([-1, 1] as const).map((side) => (
          <group
            key={`farm-${side}`}
            ref={(el) => {
              if (side === -1) refs.current.leftArm = el;
              else refs.current.rightArm = el;
            }}
            position={[side * 0.165, 0.29, 0]}
          >
            <mesh scale={[1.0, 0.9, 0.85]} material={mats.femaleSkin}>
              <sphereGeometry args={[0.046, 8, 7]} />
            </mesh>
            <mesh position={[side * 0.012, -0.12, 0.008]} material={mats.colossalMuscle} castShadow>
              <capsuleGeometry args={[0.032, 0.15, 5, 8]} />
            </mesh>
            <mesh position={[side * 0.018, -0.32, 0.018]} material={mats.femaleSkin} castShadow>
              <capsuleGeometry args={[0.026, 0.16, 5, 8]} />
            </mesh>
            {/* Hardened blue crystal knuckles */}
            <mesh position={[side * 0.02, -0.43, 0.024]} scale={[1.0, 1.1, 1.05]} material={mats.hardenedCrystal}>
              <octahedronGeometry args={[0.032, 0]} />
            </mesh>
          </group>
        ))}

        {/* Female Titan head: swept blonde hair, crimson cheek tissue, piercing cyan eyes */}
        <group ref={(el) => { refs.current.head = el; }} position={[0, 0.44, 0.015]}>
          <mesh scale={[0.88, 1.08, 0.94]} material={mats.femaleSkin} castShadow>
            <sphereGeometry args={[0.068, 12, 10]} />
          </mesh>
          <mesh position={[0, 0.028, -0.008]} scale={[1.02, 0.92, 1.05]}>
            <sphereGeometry args={[0.072, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.62]} />
            <meshStandardMaterial color="#E6C97E" roughness={0.86} />
          </mesh>
          {[-0.045, -0.02, 0.02, 0.045].map((hx, hi) => (
            <mesh key={`bh-${hi}`} position={[hx, -0.03, -0.048]} rotation={[0.25, 0, hx * 3]}>
              <coneGeometry args={[0.02, 0.11, 5]} />
              <meshStandardMaterial color="#DEC070" roughness={0.86} />
            </mesh>
          ))}
          {[-1, 1].map((side) => (
            <mesh key={`fe-${side}`} position={[side * 0.022, 0.008, 0.058]}>
              <sphereGeometry args={[0.0068, 6, 6]} />
              <meshBasicMaterial color="#6CE4FF" />
            </mesh>
          ))}
          <group ref={(el) => { refs.current.jaw = el; }} position={[0, -0.022, 0.018]}>
            <mesh position={[0, -0.02, 0.032]} scale={[0.8, 0.46, 0.88]} material={mats.femaleSkin}>
              <sphereGeometry args={[0.038, 7, 6]} />
            </mesh>
          </group>
        </group>
      </group>
    </group>
  );
}

/**
 * 5.6m Jaw Titan rig: ferocious crouched predator with armored bone skull mask,
 * oversized jagged razor jaw, clawed forearms & wild sandy mane.
 */
export function JawModel({ poseRef }: { poseRef?: React.MutableRefObject<ShifterPoseRefs> }) {
  const mats = useMemo(() => getTitanMaterials(), []);
  const internalRefs = useRef<ShifterPoseRefs>({});
  const refs = poseRef ?? internalRefs;

  return (
    <group>
      {([-1, 1] as const).map((side) => (
        <group
          key={side}
          ref={(el) => {
            if (side === -1) refs.current.leftLeg = el;
            else refs.current.rightLeg = el;
          }}
          position={[side * 0.125, 0.36, -0.06]}
        >
          <mesh position={[0, -0.15, 0]} material={mats.colossalMuscleDark} castShadow>
            <capsuleGeometry args={[0.055, 0.22, 5, 8]} />
          </mesh>
          <mesh position={[0, -0.32, 0.04]} scale={[1.0, 0.45, 1.55]} material={mats.jawBone}>
            <sphereGeometry args={[0.052, 7, 6]} />
          </mesh>
        </group>
      ))}

      <group ref={(el) => { refs.current.body = el; }} position={[0, 0.4, 0]}>
        <mesh position={[0, 0.08, 0]} rotation={[0.55, 0, 0]} scale={[1.25, 1.15, 0.88]} material={mats.colossalMuscle} castShadow>
          <capsuleGeometry args={[0.115, 0.24, 6, 10]} />
        </mesh>
        {/* Oversized clawed forearms for aerial lunging */}
        {([-1, 1] as const).map((side) => (
          <group
            key={`jarm-${side}`}
            ref={(el) => {
              if (side === -1) refs.current.leftArm = el;
              else refs.current.rightArm = el;
            }}
            position={[side * 0.185, 0.16, 0.12]}
          >
            <mesh position={[side * 0.015, -0.18, 0.02]} material={mats.colossalMuscle} castShadow>
              <capsuleGeometry args={[0.038, 0.28, 5, 8]} />
            </mesh>
            <mesh position={[side * 0.02, -0.36, 0.06]} scale={[1.15, 0.9, 1.45]} material={mats.jawBone}>
              <coneGeometry args={[0.042, 0.14, 5]} />
            </mesh>
          </group>
        ))}

        {/* Armored white skull face-mask + ferocious hinged razor jaw */}
        <group ref={(el) => { refs.current.head = el; }} position={[0, 0.28, 0.22]}>
          <mesh scale={[1.08, 0.95, 1.15]} material={mats.jawBone} castShadow>
            <sphereGeometry args={[0.092, 10, 8]} />
          </mesh>
          <mesh position={[0, 0.035, -0.06]} scale={[1.35, 1.15, 1.25]}>
            <sphereGeometry args={[0.09, 9, 7]} />
            <meshStandardMaterial color="#C8AC78" roughness={0.94} />
          </mesh>
          {[-1, 1].map((side) => (
            <mesh key={`je-${side}`} position={[side * 0.035, 0.018, 0.088]}>
              <sphereGeometry args={[0.009, 6, 6]} />
              <meshBasicMaterial color="#FFB84A" />
            </mesh>
          ))}
          <group ref={(el) => { refs.current.jaw = el; }} position={[0, -0.035, 0.03]}>
            <mesh position={[0, -0.03, 0.055]} scale={[1.05, 0.56, 1.25]} material={mats.jawBone}>
              <boxGeometry args={[0.125, 0.065, 0.095]} />
            </mesh>
          </group>
        </group>
      </group>
    </group>
  );
}

/**
 * 4.6m Cart Titan rig: low-slung rapid quadruped runner with elongated snout,
 * stringy dark hair, wide eerie eyes & iron tactical saddle-pack rack.
 */
export function CartModel({ poseRef }: { poseRef?: React.MutableRefObject<ShifterPoseRefs> }) {
  const mats = useMemo(() => getTitanMaterials(), []);
  const internalRefs = useRef<ShifterPoseRefs>({});
  const refs = poseRef ?? internalRefs;

  return (
    <group>
      {([-1, 1] as const).map((side) => (
        <group
          key={side}
          ref={(el) => {
            if (side === -1) refs.current.leftLeg = el;
            else refs.current.rightLeg = el;
          }}
          position={[side * 0.14, 0.34, -0.22]}
        >
          <mesh position={[0, -0.17, 0]} material={mats.cartSkin} castShadow>
            <capsuleGeometry args={[0.048, 0.24, 5, 8]} />
          </mesh>
        </group>
      ))}
      <group ref={(el) => { refs.current.body = el; }} position={[0, 0.38, 0]}>
        <mesh rotation={[Math.PI / 2, 0, 0]} scale={[1.18, 1.0, 0.78]} material={mats.cartSkin} castShadow>
          <capsuleGeometry args={[0.125, 0.42, 6, 10]} />
        </mesh>
        {/* Tactical iron saddle-pack armor harness across the back */}
        <mesh position={[0, 0.14, -0.04]} material={mats.cartHarness} castShadow>
          <boxGeometry args={[0.3, 0.12, 0.36]} />
        </mesh>
        {([-1, 1] as const).map((side) => (
          <group
            key={`carm-${side}`}
            ref={(el) => {
              if (side === -1) refs.current.leftArm = el;
              else refs.current.rightArm = el;
            }}
            position={[side * 0.14, -0.04, 0.22]}
          >
            <mesh position={[0, -0.17, 0]} material={mats.cartSkin} castShadow>
              <capsuleGeometry args={[0.046, 0.24, 5, 8]} />
            </mesh>
          </group>
        ))}
        {/* Elongated Cart Titan head with wide eerie stare & dark draped hair */}
        <group ref={(el) => { refs.current.head = el; }} position={[0, 0.08, 0.36]}>
          <mesh scale={[0.92, 0.85, 1.48]} material={mats.cartSkin} castShadow>
            <sphereGeometry args={[0.092, 10, 8]} />
          </mesh>
          <mesh position={[0, 0.035, -0.04]} scale={[1.12, 0.92, 1.15]}>
            <sphereGeometry args={[0.088, 9, 7, 0, Math.PI * 2, 0, Math.PI * 0.65]} />
            <meshStandardMaterial color="#1E1A18" roughness={0.94} />
          </mesh>
          {[-1, 1].map((side) => (
            <mesh key={`ce-${side}`} position={[side * 0.038, 0.022, 0.095]}>
              <sphereGeometry args={[0.011, 6, 6]} />
              <meshBasicMaterial color="#121010" />
            </mesh>
          ))}
        </group>
      </group>
    </group>
  );
}

/**
 * 15.2m War Hammer Titan rig: sleek ivory porcelain body laced with pale slate-blue
 * muscle striations, perforated eye-visor mask & gleaming crystal war-hammer!
 */
export function WarhammerModel({
  armorBroken = false,
  poseRef,
}: {
  armorBroken?: boolean;
  poseRef?: React.MutableRefObject<ShifterPoseRefs>;
}) {
  const mats = useMemo(() => getTitanMaterials(), []);
  const internalRefs = useRef<ShifterPoseRefs>({});
  const refs = poseRef ?? internalRefs;

  return (
    <group>
      {([-1, 1] as const).map((side) => (
        <group
          key={side}
          ref={(el) => {
            if (side === -1) refs.current.leftLeg = el;
            else refs.current.rightLeg = el;
          }}
          position={[side * 0.095, 0.46, 0]}
        >
          <mesh position={[0, -0.11, 0]} material={mats.warhammerWhite} castShadow>
            <capsuleGeometry args={[0.052, 0.14, 6, 10]} />
          </mesh>
          <mesh position={[0, -0.34, 0]} material={mats.warhammerWhite} castShadow>
            <capsuleGeometry args={[0.042, 0.16, 6, 10]} />
          </mesh>
          <mesh position={[0, -0.455, 0.035]} scale={[0.92, 0.42, 1.48]} material={mats.warhammerLattice}>
            <sphereGeometry args={[0.046, 8, 6]} />
          </mesh>
        </group>
      ))}

      <group ref={(el) => { refs.current.body = el; }} position={[0, 0.48, 0]}>
        <mesh scale={[1.22, 0.78, 0.76]} material={mats.warhammerLattice}>
          <sphereGeometry args={[0.118, 10, 8]} />
        </mesh>
        <mesh position={[0, 0.18, 0]} scale={[1.34, 1.0, 0.74]} material={mats.warhammerWhite} castShadow>
          <cylinderGeometry args={[0.142, 0.102, 0.34, 12]} />
        </mesh>
        {/* Lattice chest seams */}
        <mesh position={[0, 0.22, 0.078]} material={mats.warhammerLattice}>
          <boxGeometry args={[0.025, 0.26, 0.02]} />
        </mesh>
        <mesh
          ref={(el) => { refs.current.crystalShell = el; }}
          position={[0, 0.36, -0.068]}
          scale={[1.1, 1.25, 0.55]}
          material={mats.hardenedCrystal}
          visible={!armorBroken}
        >
          <octahedronGeometry args={[0.058, 1]} />
        </mesh>

        {([-1, 1] as const).map((side) => (
          <group
            key={`warm-${side}`}
            ref={(el) => {
              if (side === -1) refs.current.leftArm = el;
              else refs.current.rightArm = el;
            }}
            position={[side * 0.185, 0.295, 0]}
          >
            <mesh scale={[1.05, 0.94, 0.92]} material={mats.warhammerWhite}>
              <sphereGeometry args={[0.055, 9, 8]} />
            </mesh>
            <mesh position={[side * 0.014, -0.14, 0.008]} material={mats.warhammerWhite} castShadow>
              <capsuleGeometry args={[0.036, 0.18, 5, 8]} />
            </mesh>
            <mesh position={[side * 0.02, -0.34, 0.018]} material={mats.warhammerLattice} castShadow>
              <capsuleGeometry args={[0.03, 0.18, 5, 8]} />
            </mesh>
            {/* Iconic Hardened Crystal War-Hammer gripped in right hand! */}
            {side === 1 && (
              <group position={[0.022, -0.44, 0.14]} rotation={[1.25, 0, 0]}>
                <mesh position={[0, 0.3, 0]} material={mats.hardenedCrystal} castShadow>
                  <cylinderGeometry args={[0.018, 0.022, 0.78, 6]} />
                </mesh>
                <mesh position={[0, 0.66, 0]} rotation={[0, 0, Math.PI / 2]} material={mats.hardenedCrystal} castShadow>
                  <boxGeometry args={[0.14, 0.34, 0.14]} />
                </mesh>
              </group>
            )}
          </group>
        ))}

        {/* Iconic Perforated Porcelain Visor Mask & Crest */}
        <group ref={(el) => { refs.current.head = el; }} position={[0, 0.44, 0.014]}>
          <mesh scale={[0.92, 1.12, 0.98]} material={mats.warhammerWhite} castShadow>
            <sphereGeometry args={[0.072, 12, 10]} />
          </mesh>
          <mesh position={[0, 0.01, 0.056]} scale={[1.1, 0.85, 0.42]} material={mats.warhammerLattice}>
            <boxGeometry args={[0.092, 0.088, 0.03]} />
          </mesh>
          <mesh position={[0, 0.08, -0.01]} rotation={[-0.35, 0, 0]} material={mats.hardenedCrystal}>
            <coneGeometry args={[0.022, 0.085, 5]} />
          </mesh>
          {[-1, 1].map((side) => (
            <mesh key={`we-${side}`} position={[side * 0.022, 0.012, 0.074]}>
              <sphereGeometry args={[0.006, 6, 6]} />
              <meshBasicMaterial color="#9CE8FF" />
            </mesh>
          ))}
        </group>
      </group>
    </group>
  );
}
