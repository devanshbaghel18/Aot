import * as THREE from 'three';
import { ODM_CONFIG, PHYSICS_CONFIG } from '../../config/gameConfig';
import { findTitanById } from '../titans/titanTypes';
import type { HookState, GrapplePairState } from './grappleTypes';

const _toAnchor = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _blendDir = new THREE.Vector3();
const _tangent = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _velocityDelta = new THREE.Vector3();

export interface GrappleStepResult {
  activeCount: number;
  velocityDelta: THREE.Vector3;
}

/**
 * Attaches a grappling hook to a verified world hit point.
 */
export function attachHook(
  hook: HookState,
  anchorPoint: THREE.Vector3,
  surfaceNormal: THREE.Vector3,
  chestPosition: THREE.Vector3,
  titanId: number | null = null,
): void {
  hook.attached = true;
  hook.anchor.copy(anchorPoint);
  hook.normal.copy(surfaceNormal);
  hook.attachedTitanId = titanId;
  if (titanId !== null) {
    const titan = findTitanById(titanId);
    if (titan) {
      hook.titanLocalOffset.subVectors(anchorPoint, titan.position);
    }
  }
  const dist = chestPosition.distanceTo(anchorPoint);
  hook.currentDistance = dist;
  hook.ropeLength = THREE.MathUtils.clamp(
    dist,
    ODM_CONFIG.minRopeLength,
    ODM_CONFIG.maxGrappleDistance,
  );
  hook.shootTime = 0;
  hook.tension = 0.25;
}

/**
 * Releases a hook while leaving player velocity completely untouched
 * so true tangential swing momentum carries straight into flight.
 */
export function releaseHook(hook: HookState): void {
  hook.attached = false;
  hook.attachedTitanId = null;
  hook.tension = 0;
  hook.shootTime = 0;
}

/**
 * Authentic pendulum-based ODM grappling solver:
 * - True rope length constraint (cancels outward radial speed -> circular arc acceleration under gravity!).
 * - Minimal automatic winch pull so cables swing naturally instead of behaving like magnetic teleports.
 * - Strong controllable Shift reel-in winch for aggressive vertical climbs & slingshots.
 * - Independent left/right constraints allowing sharp dual-hook canyon vectoring.
 */
export function solveGrapplePhysics(
  hooks: GrapplePairState,
  chestPosition: THREE.Vector3,
  velocity: THREE.Vector3,
  reeling: boolean,
  dt: number,
  wishDir: THREE.Vector3,
  reelingOut = false,
): GrappleStepResult {
  _velocityDelta.set(0, 0, 0);
  const velocityDelta = _velocityDelta;
  const activeHooks: HookState[] = [];
  if (hooks.left.attached) activeHooks.push(hooks.left);
  if (hooks.right.attached) activeHooks.push(hooks.right);

  const count = activeHooks.length;
  if (count === 0) {
    return { activeCount: 0, velocityDelta };
  }

  const dualBonus = count === 2 ? ODM_CONFIG.dualHookPullBonus : 1.0;
  _blendDir.set(0, 0, 0);

  for (const hook of activeHooks) {
    // Track live moving Titan anchor (or auto-release cleanly when that Titan dies!)
    if (hook.attachedTitanId !== null) {
      const titan = findTitanById(hook.attachedTitanId);
      if (!titan || titan.state === 'dead' || titan.state === 'dying') {
        releaseHook(hook);
        continue;
      }
      hook.anchor.copy(titan.position).add(hook.titanLocalOffset);
    }

    hook.shootTime += dt;
    _toAnchor.subVectors(hook.anchor, chestPosition);
    const dist = Math.max(_toAnchor.length(), 0.001);
    hook.currentDistance = dist;
    _dir.copy(_toAnchor).divideScalar(dist);
    _blendDir.add(_dir);

    // Wait briefly (~0.07s) for hook projectile zip before engaging full tension
    const travelTime = Math.min(0.14, dist / ODM_CONFIG.hookProjectileSpeed);
    if (hook.shootTime < travelTime * 0.55) {
      hook.tension = 0.08;
      continue;
    }

    // Shorten cable strongly when reeling (Shift), or pay out slack (C/Ctrl) to carve wide orbits!
    if (reelingOut) {
      hook.ropeLength = Math.min(ODM_CONFIG.maxGrappleDistance, hook.ropeLength + 24 * dt);
    } else {
      const reelSpeed = reeling ? ODM_CONFIG.reelInSpeed : ODM_CONFIG.autoReelSpeed;
      hook.ropeLength = Math.max(ODM_CONFIG.minRopeLength, hook.ropeLength - reelSpeed * dt);
    }

    // Slack recovery when player swings inside current radius (keeps cable taut without teleporting)
    if (dist < hook.ropeLength - 2.0) {
      hook.ropeLength = THREE.MathUtils.lerp(
        hook.ropeLength,
        Math.max(dist, ODM_CONFIG.minRopeLength),
        Math.min(1, dt * 3.5),
      );
    }

    // Radial velocity (+ toward anchor, - pulling away)
    const vRadial = velocity.dot(_dir);
    const stretch = dist - hook.ropeLength;
    let hookTension = 0.1;

    // 1. Pendulum rope constraint — converts downward gravity into sweeping tangential speed!
    if (stretch >= 0) {
      hookTension = THREE.MathUtils.clamp(stretch / 2.2 + (reeling ? 0.55 : 0.35), 0.3, 1.0);

      if (vRadial < 0) {
        // Hard radial velocity cancellation yields authentic circular swing arcs
        const cancelFactor = THREE.MathUtils.clamp(dt * 26, 0, 1);
        velocityDelta.addScaledVector(_dir, -vRadial * cancelFactor * (count === 2 ? 0.72 : 1.0));
      }

      // Elastic constraint restoring player onto the pendulum sphere
      const springAccel = Math.min(stretch * ODM_CONFIG.tensionStiffness, 58);
      velocityDelta.addScaledVector(_dir, springAccel * dt);
    } else if (reeling) {
      hookTension = 0.72;
    } else {
      hookTension = 0.16;
    }

    hook.tension = THREE.MathUtils.lerp(hook.tension, hookTension, Math.min(1, dt * 14));

    // 2. Mechanical Winch Pull (subtle baseline when coasting, powerful when holding Shift!)
    if (reeling && dist > ODM_CONFIG.minRopeLength + 0.5) {
      const pullAccel = ODM_CONFIG.reelPullAccel * dualBonus;
      const proximityScale = THREE.MathUtils.clamp((dist - 2.2) / 9.0, 0.2, 1.0);
      velocityDelta.addScaledVector(_dir, (pullAccel / count) * proximityScale * dt);
    } else if (!reeling && stretch > 0.2 && dist > ODM_CONFIG.minRopeLength + 1.5) {
      velocityDelta.addScaledVector(_dir, (ODM_CONFIG.basePullAccel / count) * dt);
    }
  }

  // 3. Tangential steering lets skilled players pump swings & carve wide turns around towers
  if (_blendDir.lengthSq() > 0.0001) {
    _blendDir.normalize();
    if (wishDir.lengthSq() > 0.001) {
      const proj = wishDir.dot(_blendDir);
      _tangent.copy(wishDir).addScaledVector(_blendDir, -proj);
      if (_tangent.lengthSq() > 0.001) {
        _tangent.normalize();
        velocityDelta.addScaledVector(_tangent, PHYSICS_CONFIG.swingSteerAccel * dt);
      }
      if (reeling && wishDir.dot(_up) > 0) {
        velocityDelta.y += 2.5 * dt;
      }
    }
  }

  // Clamp delta step for absolute simulation stability
  const maxStep = 68 * dt;
  if (velocityDelta.length() > maxStep) {
    velocityDelta.setLength(maxStep);
  }

  return { activeCount: count, velocityDelta };
}
