import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { playerRuntime } from '../../state/gameStore';
import { getTitanMaterials } from '../titans/TitanMaterials';
import { ContactShadow } from '../character/ContactShadow';

/**
 * Playable 15m Attack Titan rig [T] — sculpted muscular Eren Shifter anatomy:
 * - Articulated thighs, knee caps, calves, splayed feet & grounded contact shadow.
 * - V-taper muscular torso (pelvis, ab bands, broad ribcage, pectorals, spine ridge & trapezius).
 * - Articulated upper arms, elbows, forearms & heavy clenched fists with distinct brawler poses
 *   for Combo Jab [F], Charged Hook [B], Ground Slam AoE [V], and War Roar [G].
 * - Iconic jagged dark hair, pointed elven ears, glowing emerald eyes & hinged roaring jaw!
 * - Dramatic golden multi-bolt sky lightning + expanding ground shockwave ring on shift/slam/roar.
 */
export function AttackTitanRig() {
  const rootRef = useRef<THREE.Group>(null);
  const bodyRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Group>(null);
  const jawRef = useRef<THREE.Group>(null);
  const boltGroupRef = useRef<THREE.Group>(null);
  const shockRingRef = useRef<THREE.Mesh>(null);
  const leftArmRef = useRef<THREE.Group>(null);
  const rightArmRef = useRef<THREE.Group>(null);
  const leftElbowRef = useRef<THREE.Group>(null);
  const rightElbowRef = useRef<THREE.Group>(null);
  const leftLegRef = useRef<THREE.Group>(null);
  const rightLegRef = useRef<THREE.Group>(null);

  const mats = useMemo(() => getTitanMaterials(), []);
  const strideRef = useRef(0);
  const shockAgeRef = useRef(99);
  const prevActionRef = useRef<string>('idle');
  const prevBoltActiveRef = useRef(false);

  const skinMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#C99B80',
        map: mats.pureSkinBaseMap,
        bumpMap: mats.pureSkinBumpMap,
        bumpScale: 0.026,
        roughnessMap: mats.pureSkinRoughMap,
        roughness: 0.68,
        metalness: 0.04,
      }),
    [mats.pureSkinBaseMap, mats.pureSkinBumpMap, mats.pureSkinRoughMap],
  );

  const muscleMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#A1463A',
        map: mats.pureSkinBaseMap,
        bumpMap: mats.pureSkinBumpMap,
        bumpScale: 0.022,
        roughness: 0.56,
      }),
    [mats.pureSkinBaseMap, mats.pureSkinBumpMap],
  );

  const hairMat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: '#171412', roughness: 0.94 }),
    [],
  );

  useEffect(() => {
    return () => {
      skinMat.dispose();
      muscleMat.dispose();
      hairMat.dispose();
    };
  }, [skinMat, muscleMat, hairMat]);

  useFrame((_, delta) => {
    const root = rootRef.current;
    if (!root) return;
    const dt = Math.min(delta, 0.05);
    const active = playerRuntime.shifterActive;
    root.visible = active;

    // Sky-to-ground multi-bolt golden Shifter transformation lightning!
    const boltActive = playerRuntime.shifterBoltTimer > 0;
    if (boltGroupRef.current) {
      boltGroupRef.current.visible = boltActive;
      if (boltActive) {
        boltGroupRef.current.position.set(playerRuntime.position.x, 0, playerRuntime.position.z);
        boltGroupRef.current.rotation.y += dt * 16;
        const pulse = 0.75 + Math.random() * 0.95;
        boltGroupRef.current.scale.set(pulse, 1, pulse);
      }
    }
    if (boltActive && !prevBoltActiveRef.current) {
      shockAgeRef.current = 0;
    }
    prevBoltActiveRef.current = boltActive;

    // Trigger expanding shockwave ring on transformation, slam impact, or roar
    const act = playerRuntime.titanAction;
    if (act !== prevActionRef.current && (act === 'slam' || act === 'roar')) {
      shockAgeRef.current = 0;
    }
    prevActionRef.current = act;

    if (shockRingRef.current) {
      if (shockAgeRef.current < 0.72) {
        shockAgeRef.current += dt;
        const p = Math.min(1, shockAgeRef.current / 0.72);
        shockRingRef.current.visible = true;
        shockRingRef.current.position.set(playerRuntime.position.x, 0.55, playerRuntime.position.z);
        const r = 3 + p * (act === 'roar' ? 38 : 28);
        shockRingRef.current.scale.set(r, r, 1);
        const m = shockRingRef.current.material as THREE.MeshBasicMaterial;
        m.opacity = (1 - p) * 0.72;
        m.color.set(act === 'roar' ? '#4DFF9B' : '#FFE08A');
      } else {
        shockRingRef.current.visible = false;
      }
    }

    if (!active) return;

    root.position.set(playerRuntime.position.x, Math.max(0, playerRuntime.position.y - 0.9), playerRuntime.position.z);
    root.rotation.y = playerRuntime.characterYaw + Math.PI;
    root.scale.setScalar(15.0);

    const speed = playerRuntime.horizontalSpeed;
    const moving = speed > 1.2;
    strideRef.current += dt * (3.8 + speed * 0.34);
    const swing = moving ? Math.sin(strideRef.current) * 0.56 : 0;

    // Base gait legs
    if (leftLegRef.current && rightLegRef.current) {
      if (act === 'slam') {
        leftLegRef.current.rotation.x = -0.35;
        rightLegRef.current.rotation.x = 0.25;
      } else {
        leftLegRef.current.rotation.x = THREE.MathUtils.lerp(leftLegRef.current.rotation.x, swing, 0.25);
        rightLegRef.current.rotation.x = THREE.MathUtils.lerp(rightLegRef.current.rotation.x, -swing, 0.25);
      }
    }

    const dur = Math.max(0.01, playerRuntime.titanActionDuration);
    const prog = Math.min(1, 1 - playerRuntime.titanActionTimer / dur);

    // Distinct brawler animations for each Attack Titan move
    let bodyPitch = moving ? 0.14 : 0.04;
    let bodyYaw = 0;
    let bodyRoll = moving ? Math.sin(strideRef.current) * 0.045 : 0;
    let headPitch = 0.04;
    let jawOpen = 0.14;

    let lArmX = -swing * 0.65;
    let lArmZ = 0.12;
    let lElbX = -0.55;
    let rArmX = swing * 0.65;
    let rArmZ = -0.12;
    let rElbX = -0.55;

    if (act === 'jab') {
      const punch = Math.sin(prog * Math.PI);
      const isRight = playerRuntime.titanPunchSide >= 0;
      bodyYaw = (isRight ? -0.42 : 0.42) * punch;
      bodyPitch = 0.24 * punch;
      jawOpen = 0.36;
      if (isRight) {
        rArmX = THREE.MathUtils.lerp(-0.5, -1.65, punch);
        rArmZ = -0.15;
        rElbX = THREE.MathUtils.lerp(-1.2, -0.12, punch);
        lArmX = -0.85;
        lElbX = -1.25;
      } else {
        lArmX = THREE.MathUtils.lerp(-0.5, -1.65, punch);
        lArmZ = 0.15;
        lElbX = THREE.MathUtils.lerp(-1.2, -0.12, punch);
        rArmX = -0.85;
        rElbX = -1.25;
      }
    } else if (act === 'charged_punch') {
      // Iconic heavy windup -> explosive right straight punch!
      if (prog < 0.48) {
        const w = prog / 0.48;
        bodyYaw = -0.78 * w;
        bodyPitch = -0.12 * w;
        rArmX = -0.25 + 0.55 * w;
        rArmZ = -0.68 * w;
        rElbX = -1.35;
        lArmX = -1.05;
        lElbX = -1.05;
        jawOpen = 0.28 + 0.2 * w;
      } else {
        const s = Math.sin(((prog - 0.48) / 0.52) * Math.PI);
        bodyYaw = 0.62 * s;
        bodyPitch = 0.38 * s;
        rArmX = -1.78;
        rArmZ = 0.08;
        rElbX = -0.05;
        lArmX = 0.45;
        lElbX = -0.9;
        jawOpen = 0.72;
      }
    } else if (act === 'slam') {
      // Double overhead fists smashing down into the cobblestones!
      if (prog < 0.36) {
        const w = prog / 0.36;
        bodyPitch = -0.28 * w;
        lArmX = -2.65 * w;
        rArmX = -2.65 * w;
        lArmZ = 0.38 * w;
        rArmZ = -0.38 * w;
        lElbX = -0.55;
        rElbX = -0.55;
        jawOpen = 0.45;
      } else {
        const s = Math.min(1, (prog - 0.36) / 0.32);
        bodyPitch = THREE.MathUtils.lerp(-0.28, 0.58, s);
        lArmX = THREE.MathUtils.lerp(-2.65, -0.82, s);
        rArmX = THREE.MathUtils.lerp(-2.65, -0.82, s);
        lArmZ = 0.2;
        rArmZ = -0.2;
        lElbX = -0.25;
        rElbX = -0.25;
        jawOpen = 0.68;
      }
    } else if (act === 'roar') {
      // Iconic Eren Attack Titan skyward War Roar!
      const p = Math.sin(prog * Math.PI);
      bodyPitch = -0.34 * p;
      headPitch = -0.58 * p;
      jawOpen = 0.88 * p;
      lArmX = -0.4;
      rArmX = -0.4;
      lArmZ = 0.82 * p;
      rArmZ = -0.82 * p;
      lElbX = -0.95;
      rElbX = -0.95;
    }

    if (bodyRef.current) {
      bodyRef.current.rotation.x = THREE.MathUtils.lerp(bodyRef.current.rotation.x, bodyPitch, 0.32);
      bodyRef.current.rotation.y = THREE.MathUtils.lerp(bodyRef.current.rotation.y, bodyYaw, 0.35);
      bodyRef.current.rotation.z = THREE.MathUtils.lerp(bodyRef.current.rotation.z, bodyRoll, 0.25);
    }
    if (headRef.current) {
      headRef.current.rotation.x = THREE.MathUtils.lerp(headRef.current.rotation.x, headPitch, 0.32);
    }
    if (jawRef.current) {
      jawRef.current.rotation.x = THREE.MathUtils.lerp(jawRef.current.rotation.x, jawOpen, 0.38);
    }
    if (leftArmRef.current) {
      leftArmRef.current.rotation.x = THREE.MathUtils.lerp(leftArmRef.current.rotation.x, lArmX, 0.36);
      leftArmRef.current.rotation.z = THREE.MathUtils.lerp(leftArmRef.current.rotation.z, lArmZ, 0.36);
    }
    if (rightArmRef.current) {
      rightArmRef.current.rotation.x = THREE.MathUtils.lerp(rightArmRef.current.rotation.x, rArmX, 0.36);
      rightArmRef.current.rotation.z = THREE.MathUtils.lerp(rightArmRef.current.rotation.z, rArmZ, 0.36);
    }
    if (leftElbowRef.current) {
      leftElbowRef.current.rotation.x = THREE.MathUtils.lerp(leftElbowRef.current.rotation.x, lElbX, 0.36);
    }
    if (rightElbowRef.current) {
      rightElbowRef.current.rotation.x = THREE.MathUtils.lerp(rightElbowRef.current.rotation.x, rElbX, 0.36);
    }
  });

  return (
    <>
      {/* Sky-to-ground Golden Shifter Multi-Bolt Lightning Column */}
      <group ref={boltGroupRef} visible={false}>
        <mesh position={[0, 88, 0]}>
          <cylinderGeometry args={[2.0, 5.4, 180, 8]} />
          <meshBasicMaterial color="#FFF3B0" transparent opacity={0.9} depthWrite={false} />
        </mesh>
        <mesh position={[0, 88, 0]}>
          <cylinderGeometry args={[5.0, 11.5, 180, 8]} />
          <meshBasicMaterial color="#FFCC48" transparent opacity={0.34} depthWrite={false} />
        </mesh>
        {[-1, 1].map((s) => (
          <mesh key={s} position={[s * 3.8, 72, s * 2.2]} rotation={[0.08 * s, 0, -0.14 * s]}>
            <cylinderGeometry args={[0.4, 1.4, 150, 5]} />
            <meshBasicMaterial color="#FFF6CC" transparent opacity={0.78} depthWrite={false} />
          </mesh>
        ))}
      </group>

      {/* Expanding Ground Shockwave Ring (Transformation / Slam / War Roar) */}
      <mesh ref={shockRingRef} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
        <ringGeometry args={[0.72, 1.0, 32]} />
        <meshBasicMaterial color="#FFE08A" transparent opacity={0.7} side={THREE.DoubleSide} depthWrite={false} />
      </mesh>

      <group ref={rootRef} visible={false} name="playable-attack-titan">
        <ContactShadow radius={0.35} y={0.01} opacity={0.62} />

        {/* Muscular Capsule Legs + Knee Caps + Calves + Feet */}
        {([-1, 1] as const).map((side) => (
          <group
            key={`leg-${side}`}
            ref={side === -1 ? leftLegRef : rightLegRef}
            position={[side * 0.098, 0.46, 0]}
          >
            <mesh position={[0, -0.11, 0]} scale={[1.1, 1.0, 1.05]} material={skinMat} castShadow>
              <capsuleGeometry args={[0.056, 0.14, 6, 10]} />
            </mesh>
            <mesh position={[0, -0.23, 0.032]} scale={[0.92, 0.85, 0.72]} material={skinMat}>
              <sphereGeometry args={[0.044, 8, 7]} />
            </mesh>
            <mesh position={[0, -0.34, -0.008]} material={skinMat} castShadow>
              <capsuleGeometry args={[0.044, 0.16, 6, 10]} />
            </mesh>
            <mesh position={[0, -0.455, 0.038]} scale={[0.92, 0.42, 1.52]} material={skinMat} castShadow>
              <sphereGeometry args={[0.048, 8, 6]} />
            </mesh>
          </group>
        ))}

        {/* V-Taper Muscular Torso Pivot */}
        <group ref={bodyRef} position={[0, 0.48, 0]}>
          {/* Pelvis & sculpted obliques */}
          <mesh scale={[1.18, 0.78, 0.78]} material={skinMat}>
            <sphereGeometry args={[0.12, 10, 8]} />
          </mesh>
          {/* Tapered abdominal waist */}
          <mesh position={[0, 0.11, 0.01]} scale={[1.05, 1.0, 0.78]} material={skinMat} castShadow>
            <cylinderGeometry args={[0.118, 0.094, 0.18, 12]} />
          </mesh>
          {/* Sculpted flat abdominal muscle relief */}
          {[0.065, 0.115, 0.165].map((ay, ai) => (
            <mesh key={`ab-${ai}`} position={[0, ay, 0.056]} scale={[1.0, 0.36, 0.24]} material={skinMat}>
              <sphereGeometry args={[0.058 - ai * 0.002, 8, 6]} />
            </mesh>
          ))}
          {/* Broad sculpted ribcage & lats */}
          <mesh position={[0, 0.235, 0.004]} scale={[1.36, 1.04, 0.72]} material={skinMat} castShadow>
            <sphereGeometry args={[0.128, 12, 10]} />
          </mesh>
          {/* Sleek flat pectoral planes hugging the ribcage */}
          {[-1, 1].map((side) => (
            <mesh key={`pec-${side}`} position={[side * 0.058, 0.258, 0.052]} scale={[1.02, 0.52, 0.34]} material={skinMat}>
              <sphereGeometry args={[0.066, 9, 7]} />
            </mesh>
          ))}
          {/* Dorsal spine ridge bumps */}
          {[0.08, 0.145, 0.21, 0.275, 0.335].map((sy, si) => (
            <mesh key={`sp-${si}`} position={[0, sy, -0.082]} scale={[0.48, 0.48, 0.36]} material={muscleMat}>
              <sphereGeometry args={[0.024, 6, 5]} />
            </mesh>
          ))}
          {/* Trapezius collar blending shoulders smoothly into neck */}
          <mesh position={[0, 0.335, -0.006]} scale={[1.48, 0.68, 0.72]} material={skinMat}>
            <sphereGeometry args={[0.098, 10, 8]} />
          </mesh>

          {/* Articulated Arms tucked naturally into trapezius/lats with Elbows & Heavy Clenched Fists */}
          {([-1, 1] as const).map((side) => (
            <group
              key={`arm-${side}`}
              ref={side === -1 ? leftArmRef : rightArmRef}
              position={[side * 0.168, 0.292, 0]}
            >
              {/* Sleek tucked deltoid cap */}
              <mesh scale={[1.02, 0.92, 0.86]} material={skinMat} castShadow>
                <sphereGeometry args={[0.05, 9, 8]} />
              </mesh>
              {/* Upper arm biceps/triceps */}
              <mesh position={[side * 0.012, -0.11, 0.004]} material={skinMat} castShadow>
                <capsuleGeometry args={[0.039, 0.145, 6, 9]} />
              </mesh>
              {/* Articulated Elbow -> Forearm -> Heavy Fist */}
              <group ref={side === -1 ? leftElbowRef : rightElbowRef} position={[side * 0.016, -0.215, 0.008]}>
                <mesh position={[side * 0.006, -0.11, 0.008]} material={skinMat} castShadow>
                  <capsuleGeometry args={[0.032, 0.155, 6, 9]} />
                </mesh>
                {/* Clenched Attack Titan Fist */}
                <mesh position={[side * 0.01, -0.225, 0.016]} scale={[1.08, 1.02, 1.1]} material={skinMat} castShadow>
                  <sphereGeometry args={[0.038, 8, 7]} />
                </mesh>
              </group>
            </group>
          ))}

          {/* Neck */}
          <mesh position={[0, 0.38, 0.004]} material={skinMat} castShadow>
            <capsuleGeometry args={[0.052, 0.075, 6, 10]} />
          </mesh>

          {/* Iconic Fierce Attack Titan Head: glowing emerald eyes, pointed ears, layered swept hair & hinged roaring jaw! */}
          <group ref={headRef} position={[0, 0.46, 0.02]}>
            <mesh scale={[0.92, 1.1, 0.98]} material={skinMat} castShadow>
              <sphereGeometry args={[0.074, 12, 10]} />
            </mesh>
            {/* Sharp fierce brow ridge */}
            <mesh position={[0, 0.022, 0.058]} scale={[1.18, 0.32, 0.45]} material={skinMat}>
              <sphereGeometry args={[0.05, 8, 6]} />
            </mesh>
            {/* Exposed red sinew cheek accents (classic Eren Attack Titan look!) */}
            {[-1, 1].map((side) => (
              <mesh key={`chk-${side}`} position={[side * 0.045, -0.022, 0.042]} rotation={[0, side * 0.45, side * -0.18]} material={muscleMat}>
                <boxGeometry args={[0.014, 0.026, 0.011]} />
              </mesh>
            ))}
            {/* Pointed elven ears */}
            {[-1, 1].map((side) => (
              <mesh
                key={`ear-${side}`}
                position={[side * 0.078, 0.005, -0.01]}
                rotation={[0.15, side * 0.25, side * -1.05]}
                material={skinMat}
              >
                <coneGeometry args={[0.014, 0.052, 5]} />
              </mesh>
            ))}
            {/* Glowing emerald Shifter eyes */}
            {[-1, 1].map((side) => (
              <group key={`eye-${side}`} position={[side * 0.026, 0.008, 0.062]}>
                <mesh>
                  <sphereGeometry args={[0.012, 6, 6]} />
                  <meshBasicMaterial color="#101814" />
                </mesh>
                <mesh position={[0, 0, 0.008]}>
                  <sphereGeometry args={[0.008, 6, 6]} />
                  <meshBasicMaterial color="#4DFF9B" />
                </mesh>
              </group>
            ))}
            {/* Dark mouth cavity + upper clenched teeth */}
            <mesh position={[0, -0.028, 0.048]} scale={[0.92, 0.56, 0.58]} material={mats.mouthDark}>
              <sphereGeometry args={[0.036, 7, 6]} />
            </mesh>
            <mesh position={[0, -0.02, 0.066]} scale={[1.0, 0.34, 0.28]} material={mats.bone}>
              <capsuleGeometry args={[0.011, 0.04, 4, 6]} />
            </mesh>
            {/* Animated Hinged Roaring Jaw + lower teeth */}
            <group ref={jawRef} position={[0, -0.022, 0.02]}>
              <mesh position={[0, -0.026, 0.035]} scale={[0.84, 0.52, 0.92]} material={skinMat} castShadow>
                <sphereGeometry args={[0.042, 8, 7]} />
              </mesh>
              <mesh position={[0, -0.014, 0.055]} scale={[0.94, 0.32, 0.28]} material={mats.bone}>
                <capsuleGeometry args={[0.009, 0.036, 4, 6]} />
              </mesh>
            </group>
            {/* Jagged layered dark hair clumps swept back */}
            <mesh position={[0, 0.032, -0.01]} scale={[1.05, 0.92, 1.08]} material={hairMat}>
              <sphereGeometry args={[0.075, 11, 8, 0, Math.PI * 2, 0, Math.PI * 0.62]} />
            </mesh>
            {[-0.052, -0.026, 0, 0.026, 0.052].map((hx, hi) => (
              <mesh
                key={`h-${hi}`}
                position={[hx, -0.024 - (hi % 2) * 0.016, -0.056]}
                rotation={[0.32, 0, hx * 3.8]}
                material={hairMat}
              >
                <coneGeometry args={[0.024, 0.1 + (hi % 2) * 0.03, 6]} />
              </mesh>
            ))}
          </group>
        </group>
      </group>
    </>
  );
}
