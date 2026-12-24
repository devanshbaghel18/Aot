import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { LiveTitan } from '../../systems/titans/titanTypes';
import { ColossalModel, type ColossalPoseRefs } from './ColossalModel';
import {
  ArmoredModel,
  BeastModel,
  CartModel,
  FemaleModel,
  JawModel,
  WarhammerModel,
  type ShifterPoseRefs,
} from './ShifterModels';
import { getPooledPureMaterial, getTitanMaterials } from './TitanMaterials';
import { ContactShadow } from '../character/ContactShadow';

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
  const jawRef = useRef<THREE.Group>(null);
  const colossalPoseRef = useRef<ColossalPoseRefs>({});
  const shifterPoseRef = useRef<ShifterPoseRefs>({});

  const mats = useMemo(() => getTitanMaterials(), []);
  const skinMat = useMemo(() => getPooledPureMaterial(titan.skin, 0.68), [titan.skin]);
  const muscleMat = useMemo(() => getPooledPureMaterial(titan.muscle, 0.78), [titan.muscle]);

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
      if (pr.jaw) {
        const jOpen =
          titan.state === 'steam_charge' || titan.state === 'steam_blast' || titan.state === 'windup'
            ? 0.52
            : 0.08;
        pr.jaw.rotation.x = THREE.MathUtils.lerp(pr.jaw.rotation.x, jOpen, 0.14);
      }
      if (pr.steamShell) {
        const blasting = titan.state === 'steam_blast';
        pr.steamShell.visible = blasting;
        if (blasting) {
          const pulse = 1.0 + Math.sin(titan.stateTimer * 9) * 0.12 + Math.min(0.6, titan.stateTimer * 0.25);
          pr.steamShell.scale.setScalar(pulse);
        }
      }
      return;
    }

    // ── Live Armored, Beast, Female, Jaw, Cart & War Hammer Shifter Animation ──
    if (
      titan.kind === 'armored' ||
      titan.kind === 'beast' ||
      titan.kind === 'female' ||
      titan.kind === 'jaw' ||
      titan.kind === 'cart' ||
      titan.kind === 'warhammer'
    ) {
      const p = titan.deathProgress;
      const s = titan.state === 'dying' ? titan.height * Math.max(0.18, 1 - p * 0.6) : titan.height;
      root.scale.setScalar(s);
      const pr = shifterPoseRef.current;
      const isQuad = titan.kind === 'jaw' || titan.kind === 'cart';
      const isRushing = titan.state === 'bull_rush';
      const isMoving = titan.state === 'wander' || titan.state === 'chase' || isRushing;
      const swingAmt = isMoving
        ? Math.sin(titan.stridePhase) * (isRushing ? 0.85 : isQuad ? 0.78 : 0.56)
        : 0;

      if (pr.crystalShell) {
        if (titan.kind === 'female') {
          pr.crystalShell.visible = titan.state === 'crystal_guard' && !titan.armorBroken;
        } else if (titan.kind === 'warhammer') {
          pr.crystalShell.visible = !titan.armorBroken;
        }
      }

      if (pr.leftLeg && pr.rightLeg) {
        if (titan.state === 'crippled') {
          pr.leftLeg.rotation.x = -0.95;
          pr.rightLeg.rotation.x = -0.65;
        } else {
          pr.leftLeg.rotation.x = swingAmt;
          pr.rightLeg.rotation.x = -swingAmt;
        }
      }
      if (pr.body) {
        let lean = titan.kind === 'beast' ? 0.16 : isQuad ? 0.12 : 0.05;
        if (isRushing) lean = 0.52;
        else if (titan.state === 'crystal_guard') lean = 0.22;
        else if (titan.state === 'crystal_spikes') lean = titan.stateTimer < 0.55 ? -0.28 : 0.45;
        else if (titan.state === 'chase') lean = isQuad ? 0.26 : titan.kind === 'female' ? 0.28 : titan.kind === 'armored' ? 0.22 : 0.24;
        else if (titan.state === 'windup') lean = -0.18;
        else if (titan.state === 'attack') lean = 0.28;
        else if (titan.state === 'boulder_throw') lean = titan.stateTimer < 0.7 ? -0.3 : 0.34;
        else if (titan.state === 'staggered' || titan.state === 'blinded') lean = -0.22;
        else if (titan.state === 'dying') lean = p * 1.15;
        pr.body.rotation.x = THREE.MathUtils.lerp(pr.body.rotation.x, lean, 0.2);
        pr.body.rotation.z = isMoving ? Math.sin(titan.stridePhase) * (isRushing ? 0.09 : 0.045) : 0;
      }
      if (pr.leftArm && pr.rightArm) {
        if (titan.state === 'blinded') {
          pr.leftArm.rotation.x = -2.35;
          pr.rightArm.rotation.x = -2.35;
          pr.leftArm.rotation.z = -0.35;
          pr.rightArm.rotation.z = 0.35;
        } else if (titan.state === 'crystal_guard') {
          // Crossed protective guard shielding the hardened crystal nape!
          pr.leftArm.rotation.x = -2.0;
          pr.rightArm.rotation.x = -2.0;
          pr.leftArm.rotation.z = -0.55;
          pr.rightArm.rotation.z = 0.55;
        } else if (titan.state === 'crystal_spikes') {
          // Overhead War Hammer slam driving crystal spires out of the ground!
          if (titan.stateTimer < 0.55) {
            pr.rightArm.rotation.x = -2.65;
            pr.rightArm.rotation.z = -0.2;
            pr.leftArm.rotation.x = -1.6;
          } else {
            pr.rightArm.rotation.x = -0.35;
            pr.rightArm.rotation.z = 0.12;
            pr.leftArm.rotation.x = -0.2;
          }
        } else if (isRushing) {
          pr.leftArm.rotation.x = -0.65;
          pr.rightArm.rotation.x = -0.65;
          pr.leftArm.rotation.z = 0.45;
          pr.rightArm.rotation.z = -0.45;
        } else if (titan.state === 'boulder_throw') {
          if (titan.stateTimer < 0.7) {
            pr.rightArm.rotation.x = -2.3;
            pr.rightArm.rotation.z = -0.4;
            pr.leftArm.rotation.x = -0.65;
          } else {
            pr.rightArm.rotation.x = -0.15;
            pr.rightArm.rotation.z = 0.2;
            pr.leftArm.rotation.x = 0.25;
          }
        } else if (titan.state === 'windup') {
          pr.rightArm.rotation.x = -2.0;
          pr.rightArm.rotation.z = -0.4;
          pr.leftArm.rotation.x = -0.8;
        } else if (titan.state === 'attack') {
          pr.rightArm.rotation.x = -0.35 + titan.stateTimer * 2.5;
          pr.leftArm.rotation.x = -0.4 + titan.stateTimer * 1.4;
        } else {
          pr.leftArm.rotation.x = -swingAmt * (isQuad ? 0.95 : 0.68);
          pr.rightArm.rotation.x = swingAmt * (isQuad ? 0.95 : 0.68);
          pr.leftArm.rotation.z = isQuad ? 0.04 : 0.1;
          pr.rightArm.rotation.z = isQuad ? -0.04 : -0.1;
        }
      }
      if (pr.head) {
        pr.head.rotation.x = isRushing ? -0.36 : titan.state === 'blinded' ? -0.15 : 0.06;
      }
      if (pr.jaw) {
        const open =
          titan.state === 'boulder_throw' ||
          titan.state === 'crystal_spikes' ||
          titan.state === 'windup' ||
          titan.state === 'attack' ||
          titan.state === 'alert'
            ? 0.56
            : 0.08;
        pr.jaw.rotation.x = THREE.MathUtils.lerp(pr.jaw.rotation.x, open, 0.22);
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
      // Smooth grounded quadruped crouch — legs tucked neatly under pelvis instead of kicking skyward!
      if (bodyRef.current) {
        bodyRef.current.position.y = 0.26 + Math.abs(Math.sin(stride)) * 0.03;
        bodyRef.current.rotation.x = 1.18;
        bodyRef.current.rotation.z = Math.sin(stride) * 0.06;
      }
      if (headRef.current) headRef.current.rotation.x = -0.82;
      if (leftLegRef.current) {
        leftLegRef.current.position.y = 0.28;
        leftLegRef.current.rotation.x = 0.34 + swing * 0.42;
      }
      if (rightLegRef.current) {
        rightLegRef.current.position.y = 0.28;
        rightLegRef.current.rotation.x = 0.34 - swing * 0.42;
      }
      if (leftArmRef.current) leftArmRef.current.rotation.x = -0.78 - swing * 0.65;
      if (rightArmRef.current) rightArmRef.current.rotation.x = -0.78 + swing * 0.65;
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

    if (jawRef.current) {
      const openAmt =
        titan.state === 'attack' || titan.state === 'windup'
          ? 0.62
          : titan.state === 'alert' || titan.state === 'blinded'
            ? 0.54
            : titan.state === 'chase'
              ? 0.24 + Math.abs(Math.sin(stride * 1.4)) * 0.22
              : 0.08;
      jawRef.current.rotation.x = THREE.MathUtils.lerp(jawRef.current.rotation.x, openAmt, 0.22);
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
        <ContactShadow radius={0.34} y={0.008} opacity={0.6} />
        <ArmoredModel armorBroken={Boolean(titan.armorBroken)} poseRef={shifterPoseRef} />
      </group>
    );
  }

  if (titan.kind === 'beast') {
    return (
      <group ref={rootRef} scale={titan.height} name={`titan-beast-${titan.id}`}>
        <ContactShadow radius={0.36} y={0.008} opacity={0.6} />
        <BeastModel poseRef={shifterPoseRef} />
      </group>
    );
  }

  if (titan.kind === 'female') {
    return (
      <group ref={rootRef} scale={titan.height} name={`titan-female-${titan.id}`}>
        <ContactShadow radius={0.32} y={0.008} opacity={0.58} />
        <FemaleModel armorBroken={Boolean(titan.armorBroken)} poseRef={shifterPoseRef} />
      </group>
    );
  }

  if (titan.kind === 'jaw') {
    return (
      <group ref={rootRef} scale={titan.height} name={`titan-jaw-${titan.id}`}>
        <ContactShadow radius={0.42} y={0.008} opacity={0.56} />
        <JawModel poseRef={shifterPoseRef} />
      </group>
    );
  }

  if (titan.kind === 'cart') {
    return (
      <group ref={rootRef} scale={titan.height} name={`titan-cart-${titan.id}`}>
        <ContactShadow radius={0.44} y={0.008} opacity={0.54} />
        <CartModel poseRef={shifterPoseRef} />
      </group>
    );
  }

  if (titan.kind === 'warhammer') {
    return (
      <group ref={rootRef} scale={titan.height} name={`titan-warhammer-${titan.id}`}>
        <ContactShadow radius={0.34} y={0.008} opacity={0.6} />
        <WarhammerModel armorBroken={Boolean(titan.armorBroken)} poseRef={shifterPoseRef} />
      </group>
    );
  }

  const isAbnormal = titan.kind === 'abnormal' || titan.kind === 'crawler';

  return (
    <group ref={rootRef} scale={titan.height} name={`titan-${titan.id}`}>
      {/* Grounded contact shadow disc (cheap grounding even when real shadows are off) */}
      <ContactShadow radius={0.32} y={0.008} opacity={0.55} />
      {/* Articulated Organic Capsule Legs with knee joints, calves & arched feet */}
      <group ref={leftLegRef} position={[-0.09, 0.46, 0]}>
        <mesh position={[0, -0.11, 0]} scale={[1.08, 1.0, 1.05]} material={skinMat} castShadow>
          <capsuleGeometry args={[0.052, 0.14, 6, 10]} />
        </mesh>
        <mesh position={[0, -0.23, 0.025]} scale={[0.92, 0.85, 0.72]} material={skinMat}>
          <sphereGeometry args={[0.044, 8, 7]} />
        </mesh>
        <mesh position={[0, -0.34, -0.008]} material={skinMat} castShadow>
          <capsuleGeometry args={[0.039, 0.16, 6, 10]} />
        </mesh>
        <mesh position={[0, -0.455, 0.036]} scale={[0.88, 0.42, 1.48]} material={skinMat}>
          <sphereGeometry args={[0.046, 8, 6]} />
        </mesh>
      </group>
      <group ref={rightLegRef} position={[0.09, 0.46, 0]}>
        <mesh position={[0, -0.11, 0]} scale={[1.08, 1.0, 1.05]} material={skinMat} castShadow>
          <capsuleGeometry args={[0.052, 0.14, 6, 10]} />
        </mesh>
        <mesh position={[0, -0.23, 0.025]} scale={[0.92, 0.85, 0.72]} material={skinMat}>
          <sphereGeometry args={[0.044, 8, 7]} />
        </mesh>
        <mesh position={[0, -0.34, -0.008]} material={skinMat} castShadow>
          <capsuleGeometry args={[0.039, 0.16, 6, 10]} />
        </mesh>
        <mesh position={[0, -0.455, 0.036]} scale={[0.88, 0.42, 1.48]} material={skinMat}>
          <sphereGeometry args={[0.046, 8, 6]} />
        </mesh>
      </group>

      {/* Upper Body Pivot — sculpted ribcage, gaunt/pot belly, trapezius & dorsal spine ridge */}
      <group ref={bodyRef} position={[0, 0.48, 0]}>
        <mesh scale={[1.18 * titan.bellyScale, 0.82, 0.84 * titan.bellyScale]} material={skinMat}>
          <sphereGeometry args={[0.125, 11, 9]} />
        </mesh>
        {/* Distended belly or lean gaunt waist */}
        <mesh position={[0, 0.08, 0.025]} scale={[1.08 * titan.bellyScale, 0.92, 0.9 * titan.bellyScale]} material={skinMat} castShadow>
          <sphereGeometry args={[0.118, 11, 9]} />
        </mesh>
        {/* Broad tapered ribcage chest */}
        <mesh position={[0, 0.21, 0.01]} scale={[1.38, 1.0, 0.78]} material={skinMat} castShadow>
          <sphereGeometry args={[0.125, 12, 10]} />
        </mesh>
        {/* Sculpted trapezius sloping smoothly into neck (no block shoulders!) */}
        <mesh position={[0, 0.3, -0.012]} scale={[1.42, 0.65, 0.78]} material={skinMat}>
          <sphereGeometry args={[0.1, 10, 8]} />
        </mesh>
        {/* Subtle pectoral muscles */}
        {[-1, 1].map((side) => (
          <mesh key={`pec-${side}`} position={[side * 0.068, 0.23, 0.068]} scale={[1.05, 0.68, 0.56]} material={skinMat}>
            <sphereGeometry args={[0.065, 8, 7]} />
          </mesh>
        ))}
        {/* Subtle spine vertebrae bumps running up the back */}
        {[0.08, 0.14, 0.2, 0.26, 0.32].map((sy, si) => (
          <mesh key={`sp-${si}`} position={[0, sy, -0.082]} scale={[0.55, 0.55, 0.45]} material={muscleMat}>
            <sphereGeometry args={[0.028, 6, 5]} />
          </mesh>
        ))}

        {/* Arms: rounded deltoid, biceps, tapered forearm & clawed hand with splayed fingers! */}
        {([-1, 1] as const).map((side) => (
          <group
            key={`arm-${side}`}
            ref={side === -1 ? leftArmRef : rightArmRef}
            position={[side * 0.185, 0.275, 0]}
            scale={[1, titan.armScale, 1]}
          >
            <mesh scale={[1.05, 0.92, 0.92]} material={skinMat} castShadow>
              <sphereGeometry args={[0.056, 9, 8]} />
            </mesh>
            <mesh position={[side * 0.014, -0.11, 0.008]} material={skinMat} castShadow>
              <capsuleGeometry args={[0.036, 0.14, 6, 9]} />
            </mesh>
            <mesh position={[side * 0.018, -0.28, 0.02]} material={skinMat} castShadow>
              <capsuleGeometry args={[0.028, 0.16, 6, 9]} />
            </mesh>
            {/* Palm & 4 creepy splayed grab fingers */}
            <group position={[side * 0.022, -0.4, 0.025]}>
              <mesh scale={[0.92, 1.15, 0.62]} material={skinMat}>
                <sphereGeometry args={[0.03, 7, 6]} />
              </mesh>
              {[-0.018, -0.006, 0.006, 0.018].map((fx, fi) => (
                <mesh key={fi} position={[fx, -0.038, 0.01]} rotation={[0.25, 0, fx * -4]} material={skinMat}>
                  <capsuleGeometry args={[0.0055, 0.03, 4, 5]} />
                </mesh>
              ))}
            </group>
          </group>
        ))}

        {/* Neck & Natural Flesh Nape Hollow (NO glowing red Lego box sticker!) */}
        <mesh position={[0, 0.345, 0.005]} material={skinMat} castShadow>
          <capsuleGeometry args={[0.05, 0.075, 6, 10]} />
        </mesh>
        <mesh position={[0, 0.352, -0.046]} scale={[0.95, 1.1, 0.42]} material={muscleMat}>
          <sphereGeometry args={[0.036, 8, 7]} />
        </mesh>

        {/* Uncanny Isayama Head: sculpted cheekbones, deep orbits, staring asymmetric eyes, hinged snarling jaw & layered unruly hair */}
        <group ref={headRef} position={[0, 0.428, 0.018]} scale={titan.headScale}>
          {/* Upper cranium */}
          <mesh scale={[0.94, 1.08, 0.98]} material={skinMat} castShadow>
            <sphereGeometry args={[0.072, 12, 10]} />
          </mesh>
          {/* Prominent brow & nose ridge */}
          <mesh position={[0, 0.026, 0.056]} scale={[1.18, 0.36, 0.44]} material={skinMat}>
            <sphereGeometry args={[0.048, 8, 6]} />
          </mesh>
          <mesh position={[0, -0.002, 0.07]} scale={[0.42, 0.72, 0.56]} material={skinMat}>
            <sphereGeometry args={[0.022, 6, 6]} />
          </mesh>
          {/* Sunken dark eye sockets + asymmetric staring eyes */}
          {([-1, 1] as const).map((side) => {
            const asym = side === -1 && isAbnormal ? 1.18 : 1.0;
            return (
              <group key={side} position={[side * 0.026, 0.008, 0.058]} scale={asym}>
                <mesh>
                  <sphereGeometry args={[0.0145, 8, 7]} />
                  <meshStandardMaterial color="#231514" roughness={0.95} />
                </mesh>
                <mesh position={[0, 0, 0.0085]}>
                  <sphereGeometry args={[0.008, 7, 7]} />
                  <meshStandardMaterial color={isAbnormal ? '#FFE0B8' : '#ECE3D6'} roughness={0.28} />
                </mesh>
                <mesh position={[0, 0, 0.015]}>
                  <sphereGeometry args={[0.003, 6, 6]} />
                  <meshBasicMaterial color={isAbnormal ? '#7A1A18' : '#181312'} />
                </mesh>
              </group>
            );
          })}
          {/* Dark throat cavity + upper teeth */}
          <mesh position={[0, -0.032, 0.044]} scale={[0.92, 0.62, 0.62]} material={mats.mouthDark}>
            <sphereGeometry args={[0.04, 8, 7]} />
          </mesh>
          <mesh position={[0, -0.025, 0.064]} scale={[1.0, 0.35, 0.32]} material={mats.bone}>
            <capsuleGeometry args={[0.012, 0.042, 4, 6]} />
          </mesh>
          {/* Animated Hinged Lower Jaw + lower teeth! */}
          <group ref={jawRef} position={[0, -0.024, 0.02]}>
            <mesh position={[0, -0.026, 0.032]} scale={[0.88, 0.56, 0.92]} material={skinMat} castShadow>
              <sphereGeometry args={[0.044, 9, 7]} />
            </mesh>
            <mesh position={[0, -0.014, 0.052]} scale={[0.96, 0.34, 0.3]} material={mats.bone}>
              <capsuleGeometry args={[0.01, 0.038, 4, 6]} />
            </mesh>
          </group>
          {/* Multi-clump layered unruly hair (NO rigid box back!) */}
          {titan.hasHair && (
            <group position={[0, 0.026, -0.008]}>
              <mesh scale={[1.0, 0.88, 1.04]}>
                <sphereGeometry args={[0.073, 11, 8, 0, Math.PI * 2, 0, Math.PI * 0.62]} />
                <meshStandardMaterial color={titan.hair} roughness={0.96} />
              </mesh>
              {[-0.048, -0.024, 0, 0.024, 0.048].map((hx, hi) => (
                <mesh
                  key={`hair-${hi}`}
                  position={[hx, -0.026 - (hi % 2) * 0.018, -0.052]}
                  rotation={[0.22, 0, hx * 3.5]}
                >
                  <coneGeometry args={[0.022, 0.095 + (hi % 2) * 0.028, 6]} />
                  <meshStandardMaterial color={titan.hair} roughness={0.96} />
                </mesh>
              ))}
            </group>
          )}
        </group>
      </group>
    </group>
  );
}
