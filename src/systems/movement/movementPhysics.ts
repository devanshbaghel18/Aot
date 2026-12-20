import * as THREE from 'three';
import { ODM_CONFIG, PHYSICS_CONFIG } from '../../config/gameConfig';

const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _burstDir = new THREE.Vector3();

/**
 * Computes normalized camera-relative horizontal movement direction from WASD / joystick inputs.
 */
export function computeWishDirection(
  forwardInput: number,
  rightInput: number,
  yaw: number,
  out: THREE.Vector3,
): THREE.Vector3 {
  _forward.set(-Math.sin(yaw), 0, -Math.cos(yaw)).normalize();
  _right.crossVectors(_forward, _up).normalize();

  out.set(0, 0, 0);
  out.addScaledVector(_forward, forwardInput);
  out.addScaledVector(_right, rightInput);
  if (out.lengthSq() > 1e-6) {
    out.normalize();
  }
  return out;
}

/**
 * Computes exact 3D camera aim direction from yaw & pitch.
 */
export function computeAimDirection(yaw: number, pitch: number, out: THREE.Vector3): THREE.Vector3 {
  const cosPitch = Math.cos(pitch);
  out.set(
    -Math.sin(yaw) * cosPitch,
    -Math.sin(pitch),
    -Math.cos(yaw) * cosPitch,
  ).normalize();
  return out;
}

/**
 * Applies grounded locomotion acceleration/deceleration while preserving vertical velocity.
 */
export function applyGroundMovement(
  velocity: THREE.Vector3,
  wishDir: THREE.Vector3,
  sprinting: boolean,
  dt: number,
): void {
  const targetSpeed = sprinting ? PHYSICS_CONFIG.groundSprintSpeed : PHYSICS_CONFIG.groundSpeed;
  const targetVx = wishDir.x * targetSpeed;
  const targetVz = wishDir.z * targetSpeed;

  const hasInput = wishDir.lengthSq() > 0.001;
  const rate = hasInput ? PHYSICS_CONFIG.groundAccel : PHYSICS_CONFIG.groundDecel;
  const t = THREE.MathUtils.clamp(rate * dt, 0, 1);

  velocity.x = THREE.MathUtils.lerp(velocity.x, targetVx, t);
  velocity.z = THREE.MathUtils.lerp(velocity.z, targetVz, t);
}

/**
 * Subtle free-air steering preserving momentum when released from cables.
 * Cannot replace grappling hooks for traveling across the city!
 */
export function applyAirMovement(
  velocity: THREE.Vector3,
  wishDir: THREE.Vector3,
  dt: number,
): void {
  if (wishDir.lengthSq() > 0.001) {
    const accel = PHYSICS_CONFIG.airAccel * dt;
    velocity.x += wishDir.x * accel;
    velocity.z += wishDir.z * accel;
  }

  // Light aerodynamic drag preserves swinging carry distance across wide avenues
  const drag = Math.exp(-PHYSICS_CONFIG.airDrag * dt);
  velocity.x *= drag;
  velocity.z *= drag;
}

export interface GasBurstState {
  gas: number;
  burstTimer: number; // active steam-puff visual duration
  cooldownTimer: number; // prevents continuous jetpack hovering
}

/**
 * Authentic ODM short directional gas burst solver.
 * Replaces jetpack continuous thrust:
 * - Only fires on explicit Space press (NOT sustained hovering while held!).
 * - Delivers a crisp, bounded impulse to boost swings, redirect momentum, or reach an anchor.
 * - Gravity remains fully in effect — players CANNOT fly across the city without hooks.
 */
export function solveGasBurst(
  state: GasBurstState,
  burstRequested: boolean,
  grounded: boolean,
  swinging: boolean,
  aimDir: THREE.Vector3,
  wishDir: THREE.Vector3,
  velocity: THREE.Vector3,
  dt: number,
  infiniteGas = false,
): { state: GasBurstState; fired: boolean; puffActive: boolean } {
  let { gas, burstTimer, cooldownTimer } = state;
  let fired = false;

  burstTimer = Math.max(0, burstTimer - dt);
  cooldownTimer = Math.max(0, cooldownTimer - dt);

  if (
    burstRequested &&
    !grounded &&
    cooldownTimer <= 0 &&
    gas >= ODM_CONFIG.burstGasCost
  ) {
    fired = true;
    gas = Math.max(0, gas - ODM_CONFIG.burstGasCost);
    burstTimer = ODM_CONFIG.burstDuration;
    cooldownTimer = ODM_CONFIG.burstCooldown;

    // Direction blends camera aim with WASD input for responsive course correction (zero GC!)
    _burstDir.copy(aimDir);
    if (wishDir.lengthSq() > 0.1) {
      _burstDir.x = THREE.MathUtils.lerp(_burstDir.x, wishDir.x, 0.45);
      _burstDir.z = THREE.MathUtils.lerp(_burstDir.z, wishDir.z, 0.45);
    }
    _burstDir.y = THREE.MathUtils.clamp(_burstDir.y, -0.35, 0.45); // No infinite vertical rocket climbs!
    _burstDir.normalize();

    const mult = swinging ? ODM_CONFIG.burstSwingBonus : 1.0;
    velocity.x += _burstDir.x * ODM_CONFIG.burstImpulseForward * mult;
    velocity.z += _burstDir.z * ODM_CONFIG.burstImpulseForward * mult;

    // Modest upward impulse helps arrest a steep fall or clear a cornice — never sustains flight
    const lift = Math.max(0, ODM_CONFIG.burstImpulseUp * mult);
    if (velocity.y < 8.5) {
      velocity.y = Math.min(velocity.y + lift, 11.5);
    }
  } else if (infiniteGas) {
    // Optional Arcade Gas Regen modifier (canon Iceburst gas NEVER self-regenerates!)
    const regen = grounded
      ? ODM_CONFIG.gasRegenGround
      : swinging
        ? ODM_CONFIG.gasRegenSwing
        : ODM_CONFIG.gasRegenAir;
    gas = Math.min(ODM_CONFIG.maxGas, gas + regen * dt);
  }

  return {
    state: { gas, burstTimer, cooldownTimer },
    fired,
    puffActive: burstTimer > 0,
  };
}

/**
 * Hard velocity clamp for physics stability against tunneling at extreme swing combos.
 */
export function clampVelocity(velocity: THREE.Vector3): void {
  const speedSq = velocity.lengthSq();
  const max = PHYSICS_CONFIG.maxSpeed;
  if (speedSq > max * max) {
    velocity.setLength(max);
  }
}
