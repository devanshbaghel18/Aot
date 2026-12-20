import { QueryFilterFlags } from '@dimforge/rapier3d-compat';
import type { Collider, Ray, World } from '@dimforge/rapier3d-compat';
import * as THREE from 'three';

export type TraversalState =
  | 'idle'
  | 'walking'
  | 'running'
  | 'jumping'
  | 'falling'
  | 'grappling'
  | 'swinging'
  | 'gas_boosting'
  | 'wall_running'
  | 'vaulting'
  | 'landing';

export interface WallRunHit {
  side: -1 | 1; // -1 = wall on player's left, +1 = wall on player's right
  normal: THREE.Vector3;
  point: THREE.Vector3;
  tangent: THREE.Vector3;
}

export interface VaultTarget {
  startPos: THREE.Vector3;
  endPos: THREE.Vector3;
  apexY: number;
  elapsed: number;
  duration: number;
}

export const TRAVERSAL_CONFIG = {
  wallCheckDist: 1.25,
  wallMinHorizontalSpeed: 4.2,
  wallMaxDuration: 2.6,
  wallCooldown: 0.35,
  wallGravity: -3.8,
  wallSpeed: 14.5,
  wallJumpUp: 12.2,
  wallJumpAway: 11.2,
  vaultForwardDist: 1.25,
  vaultMinHeight: 0.45,
  vaultMaxHeight: 2.35,
  vaultDuration: 0.28,
} as const;

const _up = new THREE.Vector3(0, 1, 0);
const _wrFwd = new THREE.Vector3();
const _wrRight = new THREE.Vector3();
const _wrDir = new THREE.Vector3();
const _wrNormal = new THREE.Vector3();
const _wrTangent = new THREE.Vector3();
const _wrPoint = new THREE.Vector3();
const _vtFwd = new THREE.Vector3();
const _wrOrigin = { x: 0, y: 0, z: 0 };
const _wrRayDir = { x: 0, y: 0, z: 0 };

/**
 * Checks left and right lateral rays for a valid vertical wall-run surface.
 * Strictly rejects floors, ceilings, and tiny obstacles.
 */
export function detectWallRun(
  world: World,
  RayCtor: typeof Ray,
  pos: THREE.Vector3,
  wishDir: THREE.Vector3,
  velocity: THREE.Vector3,
  yaw: number,
  excludeCollider?: Collider | null,
): WallRunHit | null {
  _wrFwd.set(-Math.sin(yaw), 0, -Math.cos(yaw));
  _wrRight.crossVectors(_wrFwd, _up).normalize();

  _wrOrigin.x = pos.x;
  _wrOrigin.y = pos.y + 0.15;
  _wrOrigin.z = pos.z;

  for (const side of [-1, 1] as const) {
    _wrDir.copy(_wrRight).multiplyScalar(side);
    _wrRayDir.x = _wrDir.x;
    _wrRayDir.y = 0;
    _wrRayDir.z = _wrDir.z;
    const ray = new RayCtor(_wrOrigin, _wrRayDir);
    const hit = world.castRayAndGetNormal(
      ray,
      TRAVERSAL_CONFIG.wallCheckDist,
      true,
      QueryFilterFlags.EXCLUDE_DYNAMIC,
      undefined,
      excludeCollider ?? undefined,
    );
    if (!hit) continue;

    _wrNormal.set(hit.normal.x, hit.normal.y, hit.normal.z).normalize();
    // Reject non-vertical surfaces (slopes, floors, ceilings)
    if (Math.abs(_wrNormal.y) > 0.28) continue;

    // Compute horizontal tangent along wall facing the player's current motion/forward
    _wrTangent.crossVectors(_up, _wrNormal).normalize();
    const refDir = wishDir.lengthSq() > 0.05 ? wishDir : velocity.lengthSq() > 1 ? velocity : _wrFwd;
    if (_wrTangent.dot(refDir) < 0) {
      _wrTangent.negate();
    }

    _wrPoint.set(
      _wrOrigin.x + _wrDir.x * hit.timeOfImpact,
      _wrOrigin.y,
      _wrOrigin.z + _wrDir.z * hit.timeOfImpact,
    );

    return { side, normal: _wrNormal, point: _wrPoint, tangent: _wrTangent };
  }

  return null;
}

/**
 * Detects a safe low obstacle or rooftop ledge directly ahead for smooth collision-aware vaulting.
 * Validates:
 * 1. Solid front face hit at waist/chest height.
 * 2. Clear open headroom above obstacle.
 * 3. Solid flat walkable landing deck on top.
 */
export function detectLedgeVault(
  world: World,
  RayCtor: typeof Ray,
  pos: THREE.Vector3,
  moveDir: THREE.Vector3,
  excludeCollider?: Collider | null,
): VaultTarget | null {
  if (moveDir.lengthSq() < 0.04) return null;
  _vtFwd.copy(moveDir).setY(0).normalize();
  const fwd = _vtFwd;
  const footY = pos.y - 0.9;

  // 1. Check solid face in front at obstacle waist height
  const lowOrigin = { x: pos.x, y: footY + 0.85, z: pos.z };
  const frontRay = new RayCtor(lowOrigin, { x: fwd.x, y: 0, z: fwd.z });
  const frontHit = world.castRayAndGetNormal(
    frontRay,
    TRAVERSAL_CONFIG.vaultForwardDist,
    true,
    QueryFilterFlags.EXCLUDE_DYNAMIC,
    undefined,
    excludeCollider ?? undefined,
  );
  if (!frontHit || Math.abs(frontHit.normal.y) > 0.35) return null;

  // 2. Verify open headroom above the obstacle
  const headOrigin = { x: pos.x, y: footY + TRAVERSAL_CONFIG.vaultMaxHeight + 0.35, z: pos.z };
  const headRay = new RayCtor(headOrigin, { x: fwd.x, y: 0, z: fwd.z });
  const headHit = world.castRay(
    headRay,
    TRAVERSAL_CONFIG.vaultForwardDist + 0.45,
    true,
    QueryFilterFlags.EXCLUDE_DYNAMIC,
    undefined,
    excludeCollider ?? undefined,
  );
  if (headHit !== null) return null;

  // 3. Probe downward past obstacle lip to verify walkable flat landing deck
  const probeDist = frontHit.timeOfImpact + 0.65;
  const probeOrigin = {
    x: pos.x + fwd.x * probeDist,
    y: footY + TRAVERSAL_CONFIG.vaultMaxHeight + 0.4,
    z: pos.z + fwd.z * probeDist,
  };
  const downRay = new RayCtor(probeOrigin, { x: 0, y: -1, z: 0 });
  const topHit = world.castRayAndGetNormal(
    downRay,
    TRAVERSAL_CONFIG.vaultMaxHeight + 0.6,
    true,
    QueryFilterFlags.EXCLUDE_DYNAMIC,
    undefined,
    excludeCollider ?? undefined,
  );
  if (!topHit || topHit.normal.y < 0.72) return null;

  const ledgeY = probeOrigin.y - topHit.timeOfImpact;
  const heightDelta = ledgeY - footY;
  if (heightDelta < TRAVERSAL_CONFIG.vaultMinHeight || heightDelta > TRAVERSAL_CONFIG.vaultMaxHeight) {
    return null;
  }

  return {
    startPos: pos.clone(),
    endPos: new THREE.Vector3(
      probeOrigin.x,
      ledgeY + 0.96, // player capsule center flush atop ledge
      probeOrigin.z,
    ),
    apexY: ledgeY + 1.55,
    elapsed: 0,
    duration: TRAVERSAL_CONFIG.vaultDuration,
  };
}

/**
 * Resolves the canonical deterministic traversal state label for animations, audio & HUD.
 */
export function resolveTraversalState(ctx: {
  vaulting: boolean;
  wallRunning: boolean;
  boosting: boolean;
  leftHooked: boolean;
  rightHooked: boolean;
  grounded: boolean;
  landingTimer: number;
  horizontalSpeed: number;
  verticalSpeed: number;
  sprinting: boolean;
}): TraversalState {
  if (ctx.vaulting) return 'vaulting';
  if (ctx.wallRunning) return 'wall_running';
  if (ctx.boosting) return 'gas_boosting';
  if (ctx.leftHooked || ctx.rightHooked) {
    return ctx.horizontalSpeed > 8 ? 'swinging' : 'grappling';
  }
  if (!ctx.grounded) {
    return ctx.verticalSpeed > 1.2 ? 'jumping' : 'falling';
  }
  if (ctx.landingTimer > 0) return 'landing';
  if (ctx.horizontalSpeed > 11.2 && ctx.sprinting) return 'running';
  if (ctx.horizontalSpeed > 0.85) return 'walking';
  return 'idle';
}
