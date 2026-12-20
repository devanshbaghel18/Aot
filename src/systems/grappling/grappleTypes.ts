import * as THREE from 'three';

export type HookSide = 'left' | 'right';

export interface HookState {
  side: HookSide;
  attached: boolean;
  anchor: THREE.Vector3;
  normal: THREE.Vector3;
  ropeLength: number;
  currentDistance: number;
  shootTime: number;
  tension: number;
  /** Optional dynamic anchor tracking a live Titan's body while swinging/slashing. */
  attachedTitanId: number | null;
  titanLocalOffset: THREE.Vector3;
}

export interface AimTargetInfo {
  hit: boolean;
  point: THREE.Vector3;
  normal: THREE.Vector3;
  distance: number;
  label: string;
}

export interface GrapplePairState {
  left: HookState;
  right: HookState;
}

export function createInitialHookState(side: HookSide): HookState {
  return {
    side,
    attached: false,
    anchor: new THREE.Vector3(),
    normal: new THREE.Vector3(0, 1, 0),
    ropeLength: 0,
    currentDistance: 0,
    shootTime: 0,
    tension: 0,
    attachedTitanId: null,
    titanLocalOffset: new THREE.Vector3(),
  };
}
