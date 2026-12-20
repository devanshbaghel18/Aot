import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { LiveTitan } from '../../systems/titans/titanTypes';
import { ColossalModel, type ColossalPoseRefs } from './ColossalModel';
import { ArmoredModel, BeastModel } from './ShifterModels';
import { getTitanMaterials } from './TitanMaterials';

/**
 * Renders an articulated Pure, Abnormal, Crawler, or live Colossal Boss Titan
 * using shared cached procedural PBR skin/muscle textures and randomized body proportions.
 */
export function TitanEntity({ titan }: { titan: LiveTitan }) {
  const rootRef = useRef<THREE.Group>(null);
  const bodyRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Group>(null);
  const leftLegRef = useRef<THREE.Group>(null);
  const rightLegRef = useRef<THREE.Group>(null);
  const leftArmRef = useRef<THREE.Group>(null);
  const rightArmRef = useRef<THREE.Group>(null);
  const napeRef = useRef<THREE.Mesh>(null);
  const colossalPoseRef = useRef<ColossalPoseRefs>({});

  const mats = useMemo(() => getTitanMaterials(), []);
  const skinMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: titan.skin,
        map: mats.pureSkinBaseMap,
        bumpMap: mats.pureSkinBumpMap,
        bumpScale: 0.015,
        roughness: 0.68,
        metalness: 0.03,
      }),
    [titan.skin, mats.pureSkinBaseMap, mats.pureSkinBumpMap],
  );
  const muscleMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: titan.muscle,
        map: mats.pureSkinBaseMap,
        bumpMap: mats.pureSkinBumpMap,
        bumpScale: 0.02,
        roughness: 0.78,
      }),
    [titan.muscle, mats.pureSkinBaseMap, mats.pureSkinBumpMap],
  );

  useFrame(() => {
    const root = rootRef.current;
    if (!root) return;

    if (titan.state === 'dead') {
      root.visible = false;
      return;
    }
    root.visible = true;
    root.position.copy(titan.position);
    root.rotation.y = titan.yaw;

    // ── Live 68m Colossal Boss Animation ──
    if (titan.kind === 'colossal') {
      const p = titan.deathProgress;
      const s = titan.state === 'dying' ? titan.height * Math.max(0.2, 1 - p * 0.55) : titan.height;
      root.scale.set(s, s, s);
      const pr = colossalPoseRef.current;
      if (pr.body) {
        let lean = 0;
        if (titan.state === 'exposed') lean = 0.36;
        else if (titan.state === 'steam_charge') lean = -0.14;
        else if (titan.state === 'steam_blast') lean = 0.08;
        else if (titan.state === 'windup') lean = -0.12;
        else if (titan.state === 'attack') lean = 0.24;
        else if (titan.state === 'dying') lean = p * 0.95;
        pr.body.rotation.x = THREE.MathUtils.lerp(pr.body.rotation.x, lean, 0.08);
      }
      if (pr.leftArm && pr.rightArm) {
        if (titan.state === 'steam_blast') {
          pr.leftArm.rotation.z = 0.55;
          pr.rightArm.rotation.z = -0.55;
          pr.leftArm.rotation.x = -0.4;
          pr.rightArm.rotation.x = -0.4;
        } else if (titan.state === 'windup') {
          pr.rightArm.rotation.x = -1.65;
          pr.rightArm.rotation.z = -0.45;
          pr.leftArm.rotation.x = -0.3;
        } else if (titan.state === 'attack') {
          pr.rightArm.rotation.x = -0.4 + titan.stateTimer * 1.4;
          pr.rightArm.rotation.z = 0.3;
        } else if (titan.state === 'exposed') {
          pr.leftArm.rotation.x = 0.45;
          pr.rightArm.rotation.x = 0.45;
          pr.leftArm.rotation.z = 0.08;
          pr.rightArm.rotation.z = -0.08;
        } else {
          const sway = Math.sin(titan.stridePhase) * 0.22;
          pr.leftArm.rotation.x = 0.1 + sway;
          pr.rightArm.rotation.x = 0.1 - sway;
          pr.leftArm.rotation.z = 0;
          pr.rightArm.rotation.z = 0;
        }
      }
      if (pr.leftLeg && pr.rightLeg) {
        const lSwing = titan.velocity.lengthSq() > 0.2 ? Math.sin(titan.stridePhase) * 0.24 : 0;
        pr.leftLeg.rotation.x = lSwing;
        pr.rightLeg.rotation.x = -lSwing;
      }
      return;
    }

    // Death collapse & vaporization fade
    if (titan.state === 'dying') {
      const p = titan.deathProgress;
      const scaleFade = titan.height * Math.max(0.05, 1 - p * 0.72);
      root.scale.set(scaleFade, scaleFade * (1 - p * 0.55), scaleFade);
      if (bodyRef.current) {
        bodyRef.current.rotation.x = (titan.kind === 'crawler' ? 1.15 : 0) + p * 1.1;
      }
      return;
    }

    const crouchY = titan.state === 'crippled' ? -0.18 : 0;
    root.position.y = titan.position.y + crouchY * titan.height;
    root.scale.setScalar(titan.height);

    const moving = titan.state === 'wander' || titan.state === 'chase';
    const isAbnormalSprint =
      (titan.kind === 'abnormal' || titan.kind === 'crawler') && titan.sprintBurstTimer > 0;
    const stride = titan.stridePhase;
    const swing = moving ? Math.sin(stride) * (isAbnormalSprint ? 0.78 : 0.48) : 0;

    if (titan.kind === 'crawler') {
      // Quadruped nightmare loping posture
      if (bodyRef.current) {
        bodyRef.current.position.y = 0.28 + Math.abs(Math.sin(stride)) * 0.04;
        bodyRef.current.rotation.x = 1.24;
        bodyRef.current.rotation.z = Math.sin(stride) * 0.08;
      }
      if (headRef.current) headRef.current.rotation.x = -0.95;
      if (leftLegRef.current) leftLegRef.current.rotation.x = -0.6 + swing * 0.9;
      if (rightLegRef.current) rightLegRef.current.rotation.x = -0.6 - swing * 0.9;
      if (leftArmRef.current) leftArmRef.current.rotation.x = -1.1 - swing * 1.0;
      if (rightArmRef.current) rightArmRef.current.rotation.x = -1.1 + swing * 1.0;
      return;
    }

    if (leftLegRef.current) leftLegRef.current.rotation.x = titan.state === 'crippled' ? -0.95 : swing;
    if (rightLegRef.current) rightLegRef.current.rotation.x = titan.state === 'crippled' ? -0.75 : -swing;

    if (bodyRef.current) {
      let lean = 0;
      if (titan.state === 'chase') lean = isAbnormalSprint ? 0.34 : titan.kind === 'abnormal' ? 0.24 : 0.14;
      else if (titan.state === 'windup') lean = -0.15;
      else if (titan.state === 'attack') lean = 0.28;
      else if (titan.state === 'blinded') lean = -0.18;
      else if (titan.state === 'crippled') lean = 0.34;
      else if (titan.state === 'staggered') lean = -0.24;

      bodyRef.current.rotation.x = THREE.MathUtils.lerp(bodyRef.current.rotation.x, lean, 0.18);
      bodyRef.current.rotation.z = moving
        ? Math.sin(stride) * (isAbnormalSprint ? 0.11 : 0.045)
        : titan.state === 'blinded'
          ? Math.sin(titan.stateTimer * 9) * 0.14
          : 0;
    }

    if (headRef.current) {
      if (titan.state === 'alert' || titan.state === 'blinded') {
        headRef.current.rotation.x = -0.14;
        headRef.current.rotation.z = Math.sin(titan.stateTimer * 10) * 0.16;
      } else if (titan.state === 'staggered') {
        headRef.current.rotation.x = -0.28;
      } else {
        headRef.current.rotation.x = titan.state === 'chase' ? 0.1 : 0.04;
        headRef.current.rotation.z = 0;
      }
    }

    if (leftArmRef.current && rightArmRef.current) {
      if (titan.state === 'blinded') {
        // Covers eyes desperately with both hands!
        rightArmRef.current.rotation.x = -2.45;
        rightArmRef.current.rotation.z = 0.42;
        leftArmRef.current.rotation.x = -2.45;
        leftArmRef.current.rotation.z = -0.42;
      } else if (titan.state === 'windup') {
        rightArmRef.current.rotation.x = -2.1;
        rightArmRef.current.rotation.z = -0.45;
        leftArmRef.current.rotation.x = -0.9;
        leftArmRef.current.rotation.z = 0.25;
      } else if (titan.state === 'attack') {
        rightArmRef.current.rotation.x = -0.35 + titan.stateTimer * 2.8;
        rightArmRef.current.rotation.z = 0.35;
        leftArmRef.current.rotation.x = -0.5 + titan.stateTimer * 1.4;
      } else if (titan.state === 'crippled' || titan.state === 'staggered') {
        rightArmRef.current.rotation.x = -0.4;
        leftArmRef.current.rotation.x = -0.4;
      } else if (isAbnormalSprint) {
        rightArmRef.current.rotation.x = -0.85 + Math.sin(stride * 1.8) * 0.85;
        rightArmRef.current.rotation.z = -0.42;
        leftArmRef.current.rotation.x = -0.85 - Math.sin(stride * 1.8) * 0.85;
        leftArmRef.current.rotation.z = 0.42;
      } else {
        rightArmRef.current.rotation.x = -swing * 0.68;
        rightArmRef.current.rotation.z = -0.1;
        leftArmRef.current.rotation.x = swing * 0.68;
        leftArmRef.current.rotation.z = 0.1;
      }
    }

    if (napeRef.current) {
      const m = napeRef.current.material as THREE.MeshStandardMaterial;
      m.emissiveIntensity =
        titan.state === 'crippled' || titan.state === 'blinded'
          ? 0.92
          : titan.state === 'windup'
            ? 0.55
            : 0.22;
    }
  });

  if (titan.kind === 'colossal') {
    return (
      <group ref={rootRef} scale={titan.height} name={`titan-colossal-boss-${titan.id}`}>
        <ColossalModel
          steamIntensity={titan.steamIntensity}
          chargeGlow={titan.chargeGlow}
          napeExposed={titan.state === 'exposed'}
          poseRef={colossalPoseRef}
        />
      </group>
    );
  }

  if (titan.kind === 'armored') {
    return (
      <group ref={rootRef} scale={titan.height} name={`titan-armored-${titan.id}`}>
        <ArmoredModel armorBroken={Boolean(titan.armorBroken)} />
      </group>
    );
  }

  if (titan.kind === 'beast') {
    return (
      <group ref={rootRef} scale={titan.height} name={`titan-beast-${titan.id}`}>
        <BeastModel />
      </group>
    );
  }

  const isAbnormal = titan.kind === 'abnormal' || titan.kind === 'crawler';

  return (
    <group ref={rootRef} scale={titan.height} name={`titan-${titan.id}`}>
      {/* Articulated Legs */}
      <group ref={leftLegRef} position={[-0.09, 0.46, 0]}>
        <mesh position={[0, -0.12, 0]} material={skinMat} castShadow>
          <cylinderGeometry args={[0.056, 0.044, 0.24, 9]} />
        </mesh>
        <mesh position={[0, -0.34, 0]} material={skinMat} castShadow>
          <cylinderGeometry args={[0.044, 0.036, 0.24, 9]} />
        </mesh>
      </group>
      <group ref={rightLegRef} position={[0.09, 0.46, 0]}>
        <mesh position={[0, -0.12, 0]} material={skinMat} castShadow>
          <cylinderGeometry args={[0.056, 0.044, 0.24, 9]} />
        </mesh>
        <mesh position={[0, -0.34, 0]} material={skinMat} castShadow>
          <cylinderGeometry args={[0.044, 0.036, 0.24, 9]} />
        </mesh>
      </group>

      {/* Upper Body Pivot */}
      <group ref={bodyRef} position={[0, 0.48, 0]}>
        <mesh scale={[1.15 * titan.bellyScale, 0.78, 0.78 * titan.bellyScale]} material={muscleMat}>
          <cylinderGeometry args={[0.125, 0.115, 0.14, 10]} />
        </mesh>

        <mesh position={[0, 0.17, 0.005]} scale={[1.32, 1.0, 0.68 * titan.bellyScale]} material={skinMat} castShadow>
          <cylinderGeometry args={[0.142, 0.104, 0.32, 11]} />
        </mesh>

        {isAbnormal && (
          <mesh position={[0, 0.23, 0.072]} scale={[1.1, 0.55, 0.42]} material={muscleMat}>
            <sphereGeometry args={[0.09, 9, 8]} />
          </mesh>
        )}

        {/* Arms (randomized length for unsettling AoT proportions!) */}
        <group ref={leftArmRef} position={[-0.205, 0.28, 0]} scale={[1, titan.armScale, 1]}>
          <mesh scale={[1.0, 0.92, 0.88]} material={skinMat}>
            <sphereGeometry args={[0.056, 8, 8]} />
          </mesh>
          <mesh position={[-0.015, -0.2, 0.01]} material={skinMat} castShadow>
            <cylinderGeometry args={[0.038, 0.028, 0.4, 8]} />
          </mesh>
          <mesh position={[-0.018, -0.41, 0.015]} scale={[0.9, 1.15, 0.7]} material={muscleMat}>
            <sphereGeometry args={[0.034, 7, 7]} />
          </mesh>
        </group>

        <group ref={rightArmRef} position={[0.205, 0.28, 0]} scale={[1, titan.armScale, 1]}>
          <mesh scale={[1.0, 0.92, 0.88]} material={skinMat}>
            <sphereGeometry args={[0.056, 8, 8]} />
          </mesh>
          <mesh position={[0.015, -0.2, 0.01]} material={skinMat} castShadow>
            <cylinderGeometry args={[0.038, 0.028, 0.4, 8]} />
          </mesh>
          <mesh position={[0.018, -0.41, 0.015]} scale={[0.9, 1.15, 0.7]} material={muscleMat}>
            <sphereGeometry args={[0.034, 7, 7]} />
          </mesh>
        </group>

        {/* Neck & Nape Weak Point Target */}
        <mesh position={[0, 0.345, 0.008]} material={muscleMat}>
          <cylinderGeometry args={[0.052, 0.062, 0.085, 9]} />
        </mesh>
        <mesh ref={napeRef} position={[0, 0.355, -0.056]}>
          <boxGeometry args={[0.072, 0.09, 0.026]} />
          <meshStandardMaterial
            color="#9C2E2A"
            emissive="#E85A4A"
            emissiveIntensity={0.22}
            roughness={0.5}
          />
        </mesh>

        {/* Head (varied scale + unsettling staring eyes & wide clenched grin!) */}
        <group ref={headRef} position={[0, 0.42, 0.015]} scale={titan.headScale}>
          <mesh scale={[0.92, 1.14, 0.96]} material={skinMat} castShadow>
            <sphereGeometry args={[0.072, 11, 10]} />
          </mesh>
          <mesh position={[0, 0.024, 0.058]} scale={[1.15, 0.42, 0.5]} material={muscleMat}>
            <boxGeometry args={[0.088, 0.036, 0.038]} />
          </mesh>
          {[-1, 1].map((side) => (
            <group key={side} position={[side * 0.026, 0.006, 0.06]}>
              <mesh>
                <sphereGeometry args={[0.014, 7, 7]} />
                <meshStandardMaterial color="#1F1715" roughness={0.95} />
              </mesh>
              <mesh position={[0, 0, 0.009]}>
                <sphereGeometry args={[0.0072, 7, 7]} />
                <meshStandardMaterial color={isAbnormal ? '#FFD6A5' : '#E6DDD0'} roughness={0.4} />
              </mesh>
              <mesh position={[0, 0, 0.0145]}>
                <sphereGeometry args={[0.0032, 6, 6]} />
                <meshBasicMaterial color={isAbnormal ? '#7A1C1A' : '#181312'} />
              </mesh>
            </group>
          ))}
          <mesh position={[0, -0.044, 0.052]} scale={[0.98, 0.55, 0.65]} material={mats.mouthDark}>
            <boxGeometry args={[0.072, 0.032, 0.038]} />
          </mesh>
          <mesh position={[0, -0.041, 0.066]} material={mats.bone}>
            <boxGeometry args={[0.058, 0.014, 0.009]} />
          </mesh>
          {titan.hasHair && (
            <group position={[0, 0.028, -0.008]}>
              <mesh scale={[0.98, 0.85, 1.02]}>
                <sphereGeometry args={[0.071, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.58]} />
                <meshStandardMaterial color={titan.hair} roughness={0.96} />
              </mesh>
              <mesh position={[0, -0.032, -0.056]} scale={[1.05, 1.15, 0.4]}>
                <boxGeometry args={[0.105, 0.08, 0.045]} />
                <meshStandardMaterial color={titan.hair} roughness={0.96} />
              </mesh>
            </group>
          )}
        </group>
      </group>
    </group>
  );
}
