import { QueryFilterFlags } from '@dimforge/rapier3d-compat';
import type { World, Ray, Collider } from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import { ODM_CONFIG } from '../../config/gameConfig';
import { liveTitans } from '../titans/titanTypes';

export interface WorldRayHit {
  hit: boolean;
  point: THREE.Vector3;
  normal: THREE.Vector3;
  distance: number;
  label: string;
  titanId: number | null;
  onNape: boolean;
}

const _origin = { x: 0, y: 0, z: 0 };
const _dir = { x: 0, y: 0, z: 0 };
const _toSphere = new THREE.Vector3();

function intersectRaySphere(
  origin: THREE.Vector3,
  direction: THREE.Vector3,
  center: THREE.Vector3,
  radius: number,
  maxDist: number,
): number | null {
  _toSphere.subVectors(origin, center);
  const b = _toSphere.dot(direction);
  const c = _toSphere.dot(_toSphere) - radius * radius;
  const disc = b * b - c;
  if (disc < 0) return null;
  const t = -b - Math.sqrt(disc);
  if (t > 0.5 && t <= maxDist) return t;
  return null;
}

function checkTitanRay(
  origin: THREE.Vector3,
  direction: THREE.Vector3,
  maxDist: number,
): WorldRayHit | null {
  let best: WorldRayHit | null = null;
  let bestDist = maxDist;

  for (const t of liveTitans) {
    if (t.state === 'dead' || t.state === 'dying') continue;

    // 1. Check nape weak point sphere first
    const napeRadius = t.kind === 'colossal' ? t.napeRadius * 1.45 : t.napeRadius * 1.15;
    const napeT = intersectRaySphere(origin, direction, t.napeWorld, napeRadius, bestDist);
    if (napeT !== null && napeT < bestDist) {
      bestDist = napeT;
      const point = origin.clone().addScaledVector(direction, napeT);
      const normal = point.clone().sub(t.napeWorld).normalize();
      best = { hit: true, point, normal, distance: napeT, label: 'NAPE', titanId: t.id, onNape: true };
      continue;
    }

    // 2. Check Titan upper torso/shoulders grapple sphere
    const bodyRadius = t.kind === 'colossal' ? t.height * 0.28 : t.height * 0.24;
    const bodyT = intersectRaySphere(origin, direction, t.torsoWorld, bodyRadius, bestDist);
    if (bodyT !== null && bodyT < bestDist) {
      bestDist = bodyT;
      const point = origin.clone().addScaledVector(direction, bodyT);
      const normal = point.clone().sub(t.torsoWorld).normalize();
      best = { hit: true, point, normal, distance: bodyT, label: t.kind === 'colossal' ? 'COLOSSAL' : 'TITAN', titanId: t.id, onNape: false };
    }
  }

  return best;
}

/**
 * Performs a Rapier raycast against solid world geometry AND live Titans.
 */
export function castGrappleRay(
  world: World,
  RayCtor: typeof Ray,
  origin: THREE.Vector3,
  direction: THREE.Vector3,
  maxDist: number,
  excludeCollider?: Collider | null,
): WorldRayHit {
  _origin.x = origin.x;
  _origin.y = origin.y;
  _origin.z = origin.z;
  _dir.x = direction.x;
  _dir.y = direction.y;
  _dir.z = direction.z;

  const ray = new RayCtor(_origin, _dir);
  const hit = world.castRayAndGetNormal(
    ray,
    maxDist,
    true,
    QueryFilterFlags.EXCLUDE_DYNAMIC,
    undefined,
    excludeCollider ?? undefined,
  );

  const worldLimit = hit ? hit.timeOfImpact : maxDist;
  const titanHit = checkTitanRay(origin, direction, worldLimit);
  if (titanHit) return titanHit;

  if (!hit) {
    return {
      hit: false,
      point: new THREE.Vector3(),
      normal: new THREE.Vector3(0, 1, 0),
      distance: 0,
      label: '',
      titanId: null,
      onNape: false,
    };
  }

  const toi = hit.timeOfImpact;
  const point = new THREE.Vector3(
    origin.x + direction.x * toi,
    origin.y + direction.y * toi,
    origin.z + direction.z * toi,
  );

  const normal = new THREE.Vector3(hit.normal.x, hit.normal.y, hit.normal.z).normalize();

  const isFlatGround = point.y < ODM_CONFIG.minAttachHeight && normal.y > 0.72;
  if (isFlatGround) {
    return {
      hit: false,
      point,
      normal,
      distance: toi,
      label: '',
      titanId: null,
      onNape: false,
    };
  }

  let label = 'STRUCTURE';
  if (Math.hypot(point.x, point.z) > 250) {
    label = 'WALL';
  } else if (point.z > 420) {
    label = 'GIANT TREE';
  } else if (point.y > 32) {
    label = 'TOWER';
  } else if (normal.y > 0.65) {
    label = 'ROOFTOP';
  } else {
    label = 'FACADE';
  }

  return {
    hit: true,
    point,
    normal,
    distance: toi,
    label,
    titanId: null,
    onNape: false,
  };
}

/**
 * Aim-assisted raycast: checks the exact camera center ray first,
 * then samples a tight circular cone so fast mid-air hook catches & Titan hooks feel effortless.
 */
export function castAimAssistedGrappleRay(
  world: World,
  RayCtor: typeof Ray,
  origin: THREE.Vector3,
  direction: THREE.Vector3,
  rightAxis: THREE.Vector3,
  upAxis: THREE.Vector3,
  maxDist: number,
  excludeCollider?: Collider | null,
): WorldRayHit {
  const direct = castGrappleRay(world, RayCtor, origin, direction, maxDist, excludeCollider);
  if (direct.hit) {
    return direct;
  }

  const candidateDir = new THREE.Vector3();
  const sampleCount = 6;

  for (let r = 1; r < ODM_CONFIG.hookAimAssistAngles.length; r++) {
    const angle = ODM_CONFIG.hookAimAssistAngles[r];
    for (let i = 0; i < sampleCount; i++) {
      const theta = (i / sampleCount) * Math.PI * 2;
      candidateDir
        .copy(direction)
        .addScaledVector(rightAxis, Math.cos(theta) * Math.sin(angle))
        .addScaledVector(upAxis, Math.sin(theta) * Math.sin(angle))
        .normalize();

      const res = castGrappleRay(world, RayCtor, origin, candidateDir, maxDist, excludeCollider);
      if (res.hit) {
        return res;
      }
    }
  }

  return direct;
}

export function castCameraRay(
  world: World,
  RayCtor: typeof Ray,
  origin: THREE.Vector3,
  direction: THREE.Vector3,
  maxDist: number,
  excludeCollider?: Collider | null,
): number {
  _origin.x = origin.x;
  _origin.y = origin.y;
  _origin.z = origin.z;
  _dir.x = direction.x;
  _dir.y = direction.y;
  _dir.z = direction.z;

  const ray = new RayCtor(_origin, _dir);
  const hit = world.castRay(
    ray,
    maxDist,
    true,
    QueryFilterFlags.EXCLUDE_DYNAMIC,
    undefined,
    excludeCollider ?? undefined,
  );

  return hit ? hit.timeOfImpact : maxDist;
}
