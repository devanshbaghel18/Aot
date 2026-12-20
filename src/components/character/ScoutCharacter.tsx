import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { playerRuntime } from '../../state/gameStore';
import { PALETTE } from '../../config/gameConfig';
import { ODMRig } from './ODMRig';
import { ContactShadow } from './ContactShadow';

/**
 * Generates an original high-contrast procedural "Wings of Freedom" winged-shield emblem
 * CanvasTexture rendered cleanly on the back of the Scout reconnaissance cloak.
 */
function createWingsEmblemTexture(): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  const cx = size / 2;

  // Outer heraldic shield silhouette
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(cx, 24);
  ctx.lineTo(cx + 68, 44);
  ctx.quadraticCurveTo(cx + 66, 152, cx, 232);
  ctx.quadraticCurveTo(cx - 66, 152, cx - 68, 44);
  ctx.closePath();
  ctx.fillStyle = '#1E2A21';
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#C9B37C';
  ctx.stroke();

  // Clip & split shield diagonally
  ctx.clip();
  ctx.fillStyle = '#2B3E31';
  ctx.fillRect(0, 0, size, size);
  ctx.restore();

  // Draw overlapping crisp white (left/front) & steel-blue (right/rear) stylized feathered wings
  const drawWing = (side: -1 | 1, color: string, outline: string, xShift: number, yShift: number) => {
    ctx.save();
    ctx.translate(cx + xShift, 118 + yShift);
    ctx.scale(side, 1);

    const feathers = [
      { ox: -4, oy: -48, len: 86, w: 16, rot: -0.68 },
      { ox: -2, oy: -28, len: 78, w: 15, rot: -0.44 },
      { ox: 0, oy: -10, len: 68, w: 14, rot: -0.2 },
      { ox: 2, oy: 8, len: 56, w: 13, rot: 0.04 },
      { ox: 4, oy: 24, len: 44, w: 12, rot: 0.28 },
    ];

    for (const f of feathers) {
      ctx.save();
      ctx.translate(f.ox, f.oy);
      ctx.rotate(f.rot);
      ctx.beginPath();
      ctx.moveTo(0, -f.w * 0.45);
      ctx.quadraticCurveTo(f.len * 0.58, -f.w * 0.72, f.len, 0);
      ctx.quadraticCurveTo(f.len * 0.56, f.w * 0.58, 0, f.w * 0.45);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
      ctx.lineWidth = 2.6;
      ctx.strokeStyle = outline;
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  };

  // Rear steel-blue right wing & front pure-white left wing crossing cleanly across the shield
  drawWing(1, '#3B6E9C', '#142536', 4, -2);
  drawWing(-1, '#F5F7FA', '#26333F', -4, 4);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function lerpAngle(current: number, target: number, t: number): number {
  let diff = target - current;
  while (diff < -Math.PI) diff += Math.PI * 2;
  while (diff > Math.PI) diff -= Math.PI * 2;
  return current + diff * t;
}

/**
 * Milestone 07 sculpted humanoid Scout character:
 * - Tapered organic anatomy (rounded shoulders, sculpted waist, articulated upper/lower arms & legs, fitted cuffed riding boots).
 * - Draped 3-panel flared olive reconnaissance cloak & layered wool scarf with damped spring secondary motion.
 * - Fully decoupled from Rapier PlayerController so a rigged GLTF model can drop in seamlessly anytime.
 */
export function ScoutCharacter() {
  const rootRef = useRef<THREE.Group>(null);
  const bodyTiltRef = useRef<THREE.Group>(null);
  const leftLegRef = useRef<THREE.Group>(null);
  const rightLegRef = useRef<THREE.Group>(null);
  const leftKneeRef = useRef<THREE.Group>(null);
  const rightKneeRef = useRef<THREE.Group>(null);
  const leftArmRef = useRef<THREE.Group>(null);
  const rightArmRef = useRef<THREE.Group>(null);
  const leftElbowRef = useRef<THREE.Group>(null);
  const rightElbowRef = useRef<THREE.Group>(null);
  const slashArcRef = useRef<THREE.Mesh>(null);
  const capeUpperRef = useRef<THREE.Group>(null);
  const capeLowerRef = useRef<THREE.Group>(null);
  const scarfRef = useRef<THREE.Group>(null);
  const stridePhase = useRef(0);
  const prevVel = useRef(new THREE.Vector3());
  const capeVel = useRef(0);
  const capeAngle = useRef(0.16);
  const emblemTex = useMemo(() => createWingsEmblemTexture(), []);

  useEffect(() => () => emblemTex.dispose(), [emblemTex]);

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = clock.getElapsedTime();
    if (!rootRef.current || !bodyTiltRef.current) return;

    rootRef.current.visible = !playerRuntime.shifterActive;
    if (playerRuntime.shifterActive) return;

    const horseLift = playerRuntime.onHorse ? 1.25 : 0;
    rootRef.current.position.set(
      playerRuntime.position.x,
      playerRuntime.position.y - 0.9 + horseLift,
      playerRuntime.position.z,
    );

    if (playerRuntime.landingDip > 0.005) {
      playerRuntime.landingDip = Math.max(0, playerRuntime.landingDip - dt * 4.2);
    }
    const dip = playerRuntime.landingDip;
    rootRef.current.scale.set(1 + dip * 0.06, 1 - dip * 0.12, 1 + dip * 0.06);

    const hSpeed = playerRuntime.horizontalSpeed;
    const totalSpeed = playerRuntime.speed;
    const state = playerRuntime.traversalState;
    const swinging = playerRuntime.hooks.left.attached || playerRuntime.hooks.right.attached;
    const dualHook = playerRuntime.hooks.left.attached && playerRuntime.hooks.right.attached;
    const boosting = playerRuntime.boosting;
    const wallSide = playerRuntime.wallRunSide;

    let targetYaw = playerRuntime.yaw;
    if (hSpeed > 1.0) {
      targetYaw = Math.atan2(-playerRuntime.velocity.x, -playerRuntime.velocity.z);
    }
    playerRuntime.characterYaw = lerpAngle(
      playerRuntime.characterYaw,
      targetYaw,
      Math.min(1, dt * (swinging ? 11 : 13)),
    );
    // Levi-style 360° horizontal whirlwind spin during Titan-Orbit Spin Slash!
    let spinOffset = 0;
    if (playerRuntime.spinSlashTimer > 0) {
      playerRuntime.spinSlashTimer = Math.max(0, playerRuntime.spinSlashTimer - dt);
      spinOffset = (1 - playerRuntime.spinSlashTimer / 0.36) * Math.PI * 2;
    }
    rootRef.current.rotation.y = playerRuntime.characterYaw + spinOffset;

    let targetPitch = 0;
    let targetRoll = 0;
    if (state === 'vaulting') {
      targetPitch = -0.78;
    } else if (state === 'wall_running') {
      targetPitch = -0.26;
      targetRoll = wallSide * 0.32;
    } else if (playerRuntime.spinSlashTimer > 0) {
      targetPitch = -0.92;
      targetRoll = 0.65;
    } else if (boosting) {
      targetPitch = -0.58;
    } else if (dualHook) {
      targetPitch = -0.5;
    } else if (swinging) {
      targetPitch = -THREE.MathUtils.clamp(hSpeed / 34, 0.2, 0.6);
    } else if (!playerRuntime.grounded) {
      targetPitch = THREE.MathUtils.clamp(-playerRuntime.velocity.y * 0.02, -0.32, 0.24);
    } else if (hSpeed > 1.0) {
      targetPitch = -Math.min(hSpeed / 52, 0.22);
    }

    bodyTiltRef.current.rotation.x = THREE.MathUtils.lerp(bodyTiltRef.current.rotation.x, targetPitch, Math.min(1, dt * 11));
    bodyTiltRef.current.rotation.z = THREE.MathUtils.lerp(bodyTiltRef.current.rotation.z, targetRoll, Math.min(1, dt * 10));

    // Smooth articulated limb & knee/elbow bending across movement states
    if ((state === 'walking' || state === 'running' || state === 'wall_running') && hSpeed > 0.6) {
      const rate = state === 'wall_running' ? 13 : 4.5 + hSpeed * 0.7;
      stridePhase.current += dt * rate;
      const amp = state === 'wall_running' ? 0.68 : Math.min(0.64, hSpeed * 0.06);
      const swing = Math.sin(stridePhase.current) * amp;
      if (leftLegRef.current) leftLegRef.current.rotation.x = swing;
      if (rightLegRef.current) rightLegRef.current.rotation.x = -swing;
      if (leftKneeRef.current) leftKneeRef.current.rotation.x = Math.max(0, -swing * 0.72) + 0.08;
      if (rightKneeRef.current) rightKneeRef.current.rotation.x = Math.max(0, swing * 0.72) + 0.08;
      if (leftArmRef.current) leftArmRef.current.rotation.x = -swing * 0.7;
      if (rightArmRef.current) rightArmRef.current.rotation.x = swing * 0.7;
      if (leftElbowRef.current) leftElbowRef.current.rotation.x = -0.25 - Math.max(0, swing * 0.35);
      if (rightElbowRef.current) rightElbowRef.current.rotation.x = -0.25 - Math.max(0, -swing * 0.35);
    } else if (state === 'vaulting') {
      if (leftLegRef.current) leftLegRef.current.rotation.x = THREE.MathUtils.lerp(leftLegRef.current.rotation.x, -0.82, dt * 14);
      if (rightLegRef.current) rightLegRef.current.rotation.x = THREE.MathUtils.lerp(rightLegRef.current.rotation.x, -0.58, dt * 14);
      if (leftKneeRef.current) leftKneeRef.current.rotation.x = THREE.MathUtils.lerp(leftKneeRef.current.rotation.x, 1.05, dt * 14);
      if (rightKneeRef.current) rightKneeRef.current.rotation.x = THREE.MathUtils.lerp(rightKneeRef.current.rotation.x, 0.85, dt * 14);
      if (leftArmRef.current) leftArmRef.current.rotation.x = THREE.MathUtils.lerp(leftArmRef.current.rotation.x, -0.85, dt * 14);
      if (rightArmRef.current) rightArmRef.current.rotation.x = THREE.MathUtils.lerp(rightArmRef.current.rotation.x, -0.85, dt * 14);
    } else if (!playerRuntime.grounded) {
      const airTuck = swinging || boosting ? 0.32 : 0.14;
      if (leftLegRef.current) leftLegRef.current.rotation.x = THREE.MathUtils.lerp(leftLegRef.current.rotation.x, airTuck + 0.12, dt * 8);
      if (rightLegRef.current) rightLegRef.current.rotation.x = THREE.MathUtils.lerp(rightLegRef.current.rotation.x, airTuck - 0.1, dt * 8);
      if (leftKneeRef.current) leftKneeRef.current.rotation.x = THREE.MathUtils.lerp(leftKneeRef.current.rotation.x, swinging ? 0.55 : 0.3, dt * 8);
      if (rightKneeRef.current) rightKneeRef.current.rotation.x = THREE.MathUtils.lerp(rightKneeRef.current.rotation.x, swinging ? 0.42 : 0.25, dt * 8);
      if (leftArmRef.current) leftArmRef.current.rotation.x = THREE.MathUtils.lerp(leftArmRef.current.rotation.x, playerRuntime.hooks.left.attached ? -0.45 : 0.25, dt * 9);
      if (rightArmRef.current) rightArmRef.current.rotation.x = THREE.MathUtils.lerp(rightArmRef.current.rotation.x, playerRuntime.hooks.right.attached ? -0.45 : 0.25, dt * 9);
    } else {
      const breathe = Math.sin(t * 2.1) * 0.02;
      if (leftLegRef.current) leftLegRef.current.rotation.x = THREE.MathUtils.lerp(leftLegRef.current.rotation.x, 0, dt * 10);
      if (rightLegRef.current) rightLegRef.current.rotation.x = THREE.MathUtils.lerp(rightLegRef.current.rotation.x, 0, dt * 10);
      if (leftKneeRef.current) leftKneeRef.current.rotation.x = THREE.MathUtils.lerp(leftKneeRef.current.rotation.x, 0.04, dt * 10);
      if (rightKneeRef.current) rightKneeRef.current.rotation.x = THREE.MathUtils.lerp(rightKneeRef.current.rotation.x, 0.04, dt * 10);
      if (leftArmRef.current) leftArmRef.current.rotation.x = THREE.MathUtils.lerp(leftArmRef.current.rotation.x, breathe, dt * 10);
      if (rightArmRef.current) rightArmRef.current.rotation.x = THREE.MathUtils.lerp(rightArmRef.current.rotation.x, -breathe, dt * 10);
      if (leftElbowRef.current) leftElbowRef.current.rotation.x = THREE.MathUtils.lerp(leftElbowRef.current.rotation.x, -0.14, dt * 10);
      if (rightElbowRef.current) rightElbowRef.current.rotation.x = THREE.MathUtils.lerp(rightElbowRef.current.rotation.x, -0.14, dt * 10);
    }

    // Damped spring secondary motion for draped cloak & scarf
    const accelMag = playerRuntime.velocity.distanceTo(prevVel.current) / Math.max(dt, 0.008);
    prevVel.current.copy(playerRuntime.velocity);
    const fallLift = playerRuntime.velocity.y < -3 ? Math.min(0.42, Math.abs(playerRuntime.velocity.y) * 0.018) : 0;
    const boostFlare = boosting ? 0.36 : 0;
    const targetCape = THREE.MathUtils.clamp(
      0.12 + Math.min(totalSpeed * 0.032, 0.85) + fallLift + boostFlare + Math.min(accelMag * 0.003, 0.14),
      0.12,
      1.28,
    );

    capeVel.current += ((targetCape - capeAngle.current) * 40 - capeVel.current * 8.4) * dt;
    capeAngle.current = THREE.MathUtils.clamp(capeAngle.current + capeVel.current * dt, 0.06, 1.38);
    const flutter = Math.sin(t * (6.5 + Math.min(totalSpeed * 0.5, 16))) * (0.025 + Math.min(totalSpeed * 0.004, 0.12));

    if (capeUpperRef.current) {
      capeUpperRef.current.rotation.x = capeAngle.current + flutter * 0.4;
      capeUpperRef.current.rotation.z = -targetRoll * 0.6;
    }
    if (capeLowerRef.current) {
      capeLowerRef.current.rotation.x = 0.08 + capeAngle.current * 0.24 + flutter;
    }
    if (scarfRef.current) {
      scarfRef.current.rotation.x = Math.min(1.4, capeAngle.current * 1.12 + Math.sin(t * 12) * 0.07);
      scarfRef.current.rotation.z = -targetRoll * 0.72;
    }

    // Dynamic dual-blade spin slash animation & glowing steel arc
    const slashing = playerRuntime.slashTimer > 0;
    if (slashing) {
      const spin = (1 - playerRuntime.slashTimer / 0.28) * Math.PI * 2;
      if (leftArmRef.current) {
        leftArmRef.current.rotation.x = -1.25;
        leftArmRef.current.rotation.z = -0.85 + Math.sin(spin) * 0.6;
      }
      if (rightArmRef.current) {
        rightArmRef.current.rotation.x = -1.25;
        rightArmRef.current.rotation.z = 0.85 - Math.sin(spin) * 0.6;
      }
      if (slashArcRef.current) {
        slashArcRef.current.visible = true;
        slashArcRef.current.rotation.z = spin * 1.4;
        const s = 1.0 + Math.sin(spin * 0.5) * 0.35;
        slashArcRef.current.scale.set(s, s, 1);
      }
    } else if (slashArcRef.current) {
      slashArcRef.current.visible = false;
    }
  });

  return (
    <group ref={rootRef} name="scout-character">
      <ContactShadow radius={0.9} y={0.08} opacity={0.48} />
      <group ref={bodyTiltRef}>
        <ODMRig />

        {/* Tapered sculpted pelvis / waist */}
        <mesh position={[0, 0.96, 0]} castShadow scale={[1.18, 0.85, 0.82]}>
          <cylinderGeometry args={[0.14, 0.16, 0.18, 12]} />
          <meshStandardMaterial color="#D6CFC0" roughness={0.86} />
        </mesh>

        {/* Sculpted tapered chest & cropped military jacket */}
        <mesh position={[0, 1.24, 0]} castShadow scale={[1.22, 1.0, 0.76]}>
          <cylinderGeometry args={[0.185, 0.14, 0.48, 14]} />
          <meshStandardMaterial color="#755D43" roughness={0.82} />
        </mesh>
        {/* Collar & cream shirt lapel */}
        <mesh position={[0, 1.48, 0]} castShadow>
          <cylinderGeometry args={[0.072, 0.09, 0.1, 10]} />
          <meshStandardMaterial color="#E5D5BA" roughness={0.72} />
        </mesh>
        {/* Waist leather harness belt & antique-brass buckle */}
        <mesh position={[0, 0.99, 0]} castShadow scale={[1.24, 1, 0.84]}>
          <cylinderGeometry args={[0.155, 0.16, 0.08, 14]} />
          <meshStandardMaterial color={PALETTE.harnessLeather} roughness={0.7} />
        </mesh>
        <mesh position={[0, 0.99, -0.14]}>
          <boxGeometry args={[0.08, 0.065, 0.025]} />
          <meshStandardMaterial color={PALETTE.accentBrass} metalness={0.84} roughness={0.3} />
        </mesh>

        {/* Rounded olive cloak shoulder mantle draping smoothly */}
        <mesh position={[0, 1.44, 0.01]} castShadow scale={[1.45, 0.44, 0.95]}>
          <sphereGeometry args={[0.21, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.65]} />
          <meshStandardMaterial color={PALETTE.cloakGreen} roughness={0.9} side={THREE.DoubleSide} />
        </mesh>
        {/* Brass cloak clasp */}
        <mesh position={[0, 1.41, -0.175]}>
          <sphereGeometry args={[0.032, 8, 8]} />
          <meshStandardMaterial color={PALETTE.accentBrass} metalness={0.86} roughness={0.28} />
        </mesh>

        {/* Flared 2-segment draped reconnaissance cloak */}
        <group ref={capeUpperRef} position={[0, 1.42, 0.15]}>
          <mesh position={[0, -0.24, 0.03]} castShadow scale={[1.15, 1, 0.14]}>
            <cylinderGeometry args={[0.22, 0.28, 0.5, 12, 1, false, Math.PI * 0.6, Math.PI * 0.8]} />
            <meshStandardMaterial color={PALETTE.cloakGreen} roughness={0.92} side={THREE.DoubleSide} />
          </mesh>
          <mesh position={[0, -0.24, 0.025]} castShadow scale={[1, 1, 0.1]}>
            <boxGeometry args={[0.48, 0.48, 0.24]} />
            <meshStandardMaterial color={PALETTE.cloakGreen} roughness={0.92} />
          </mesh>
          {/* Procedural Wings of Freedom emblem on back of cloak (faces +Z toward 3rd-person camera) */}
          <mesh position={[0, -0.24, 0.068]}>
            <planeGeometry args={[0.31, 0.31]} />
            <meshStandardMaterial
              map={emblemTex}
              transparent
              alphaTest={0.08}
              roughness={0.78}
              polygonOffset
              polygonOffsetFactor={-1}
            />
          </mesh>
          <group ref={capeLowerRef} position={[0, -0.47, 0.035]}>
            <mesh position={[0, -0.22, 0.01]} castShadow>
              <boxGeometry args={[0.56, 0.44, 0.028]} />
              <meshStandardMaterial color="#253327" roughness={0.92} side={THREE.DoubleSide} />
            </mesh>
            {/* Subtle restrained antique-gold hem stripe */}
            <mesh position={[0, -0.41, 0.02]}>
              <boxGeometry args={[0.54, 0.04, 0.024]} />
              <meshStandardMaterial color={PALETTE.cloakAccent} metalness={0.55} roughness={0.52} />
            </mesh>
          </group>
        </group>

        {/* Draped muted-crimson wool scarf */}
        <group ref={scarfRef} position={[0.04, 1.47, 0.15]}>
          <mesh position={[-0.035, -0.24, 0.02]}>
            <cylinderGeometry args={[0.024, 0.038, 0.5, 7]} />
            <meshStandardMaterial color={PALETTE.accentCrimson} roughness={0.92} />
          </mesh>
          <mesh position={[0.055, -0.28, 0.03]} rotation={[0, 0, 0.08]}>
            <cylinderGeometry args={[0.022, 0.036, 0.58, 7]} />
            <meshStandardMaterial color="#66322B" roughness={0.92} />
          </mesh>
        </group>

        {/* Sculpted head & layered dark swept hair */}
        <group position={[0, 1.66, 0]}>
          <mesh castShadow scale={[0.92, 1.06, 0.96]}>
            <sphereGeometry args={[0.145, 18, 16]} />
            <meshStandardMaterial color="#E5C8A8" roughness={0.68} />
          </mesh>
          <mesh position={[0, 0.055, 0.018]} scale={[1.02, 0.94, 1.04]} castShadow>
            <sphereGeometry args={[0.148, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62]} />
            <meshStandardMaterial color="#1D2226" roughness={0.82} />
          </mesh>
          {/* Side swept bangs & nape hair volume */}
          <mesh position={[0, 0.04, 0.1]} rotation={[0.35, 0, 0]} scale={[1.0, 0.9, 0.55]}>
            <sphereGeometry args={[0.135, 12, 10]} />
            <meshStandardMaterial color="#1D2226" roughness={0.84} />
          </mesh>
        </group>

        {/* Articulated Left Arm + Forearm + Leather Gauntlet */}
        <group ref={leftArmRef} position={[-0.25, 1.42, 0]}>
          <mesh castShadow>
            <sphereGeometry args={[0.068, 10, 8]} />
            <meshStandardMaterial color="#755D43" roughness={0.82} />
          </mesh>
          <mesh position={[0, -0.14, 0]} castShadow>
            <cylinderGeometry args={[0.058, 0.048, 0.28, 10]} />
            <meshStandardMaterial color="#755D43" roughness={0.82} />
          </mesh>
          <group ref={leftElbowRef} position={[0, -0.28, 0]}>
            <mesh position={[0, -0.11, 0]} castShadow>
              <cylinderGeometry args={[0.046, 0.04, 0.22, 10]} />
              <meshStandardMaterial color={PALETTE.harnessLeather} roughness={0.74} />
            </mesh>
            <mesh position={[0, -0.24, -0.01]}>
              <sphereGeometry args={[0.04, 8, 8]} />
              <meshStandardMaterial color="#E2C3A3" roughness={0.72} />
            </mesh>
            {/* Ultrahard steel ODM blade (left hand) */}
            <mesh position={[0, -0.26, -0.44]} rotation={[Math.PI / 2 - 0.12, 0, 0]} castShadow>
              <boxGeometry args={[0.018, 0.88, 0.068]} />
              <meshStandardMaterial color="#D6DFE4" metalness={0.92} roughness={0.18} />
            </mesh>
          </group>
        </group>

        {/* Articulated Right Arm + Forearm + Leather Gauntlet */}
        <group ref={rightArmRef} position={[0.25, 1.42, 0]}>
          <mesh castShadow>
            <sphereGeometry args={[0.068, 10, 8]} />
            <meshStandardMaterial color="#755D43" roughness={0.82} />
          </mesh>
          <mesh position={[0, -0.14, 0]} castShadow>
            <cylinderGeometry args={[0.058, 0.048, 0.28, 10]} />
            <meshStandardMaterial color="#755D43" roughness={0.82} />
          </mesh>
          <group ref={rightElbowRef} position={[0, -0.28, 0]}>
            <mesh position={[0, -0.11, 0]} castShadow>
              <cylinderGeometry args={[0.046, 0.04, 0.22, 10]} />
              <meshStandardMaterial color={PALETTE.harnessLeather} roughness={0.74} />
            </mesh>
            <mesh position={[0, -0.24, -0.01]}>
              <sphereGeometry args={[0.04, 8, 8]} />
              <meshStandardMaterial color="#E2C3A3" roughness={0.72} />
            </mesh>
            {/* Ultrahard steel ODM blade (right hand) */}
            <mesh position={[0, -0.26, -0.44]} rotation={[Math.PI / 2 - 0.12, 0, 0]} castShadow>
              <boxGeometry args={[0.018, 0.88, 0.068]} />
              <meshStandardMaterial color="#D6DFE4" metalness={0.92} roughness={0.18} />
            </mesh>
          </group>
        </group>

        {/* Glowing dual-blade slash arc ring (visible briefly on attack) */}
        <mesh ref={slashArcRef} position={[0, 1.25, -0.35]} rotation={[Math.PI / 2.2, 0, 0]} visible={false}>
          <torusGeometry args={[1.35, 0.055, 6, 24, Math.PI * 1.45]} />
          <meshBasicMaterial color="#EEF8FF" transparent opacity={0.85} />
        </mesh>

        {/* Articulated Left Leg + Thigh Strap + Fitted Riding Boot */}
        <group ref={leftLegRef} position={[-0.105, 0.9, 0]}>
          <mesh position={[0, -0.22, 0]} castShadow>
            <cylinderGeometry args={[0.078, 0.062, 0.44, 12]} />
            <meshStandardMaterial color="#D6CFC0" roughness={0.86} />
          </mesh>
          <mesh position={[0, -0.2, 0]}>
            <cylinderGeometry args={[0.075, 0.073, 0.042, 12]} />
            <meshStandardMaterial color={PALETTE.harnessLeather} roughness={0.72} />
          </mesh>
          <group ref={leftKneeRef} position={[0, -0.44, 0]}>
            <mesh position={[0, -0.19, 0.005]} castShadow>
              <cylinderGeometry args={[0.068, 0.052, 0.42, 12]} />
              <meshStandardMaterial color="#2A201A" roughness={0.68} />
            </mesh>
            {/* Boot foot */}
            <mesh position={[0, -0.41, -0.04]} castShadow scale={[0.92, 0.55, 1.35]}>
              <sphereGeometry args={[0.072, 10, 8]} />
              <meshStandardMaterial color="#221914" roughness={0.7} />
            </mesh>
          </group>
        </group>

        {/* Articulated Right Leg + Thigh Strap + Fitted Riding Boot */}
        <group ref={rightLegRef} position={[0.105, 0.9, 0]}>
          <mesh position={[0, -0.22, 0]} castShadow>
            <cylinderGeometry args={[0.078, 0.062, 0.44, 12]} />
            <meshStandardMaterial color="#D6CFC0" roughness={0.86} />
          </mesh>
          <mesh position={[0, -0.2, 0]}>
            <cylinderGeometry args={[0.075, 0.073, 0.042, 12]} />
            <meshStandardMaterial color={PALETTE.harnessLeather} roughness={0.72} />
          </mesh>
          <group ref={rightKneeRef} position={[0, -0.44, 0]}>
            <mesh position={[0, -0.19, 0.005]} castShadow>
              <cylinderGeometry args={[0.068, 0.052, 0.42, 12]} />
              <meshStandardMaterial color="#2A201A" roughness={0.68} />
            </mesh>
            <mesh position={[0, -0.41, -0.04]} castShadow scale={[0.92, 0.55, 1.35]}>
              <sphereGeometry args={[0.072, 10, 8]} />
              <meshStandardMaterial color="#221914" roughness={0.7} />
            </mesh>
          </group>
        </group>
      </group>
    </group>
  );
}
