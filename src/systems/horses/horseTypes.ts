import * as THREE from 'three';
import { CITY_LAYOUT } from '../../data/cityLayout';

export interface PersistentHorse {
  id: number;
  name: string;
  coat: string;
  mane: string;
  legs: string;
  speedBonus: number;
  homePos: THREE.Vector3;
  homeYaw: number;
  position: THREE.Vector3;
  yaw: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  respawnTimer: number;
  damageCooldown: number;
  hitFlash: number;
  mounted: boolean;
}

const bx = CITY_LAYOUT.stableBarn.x;
const bz = CITY_LAYOUT.stableBarn.z;

/**
 * Shared live persistent horses parked at the Survey Corps Stable Barn.
 * When you dismount anywhere in the world, the horse stays right where you left it!
 * Titans can injure and kill horses (respawn back at the Barn after 18s).
 */
export const liveHorses: PersistentHorse[] = [
  {
    id: 0,
    name: 'Bay Warhorse',
    coat: '#6B4630',
    mane: '#231811',
    legs: '#3F291C',
    speedBonus: 1.0,
    homePos: new THREE.Vector3(bx - 5.2, 0, bz - 5.2),
    homeYaw: Math.PI / 2,
    position: new THREE.Vector3(bx - 5.2, 0, bz - 5.2),
    yaw: Math.PI / 2,
    hp: 100,
    maxHp: 100,
    alive: true,
    respawnTimer: 0,
    damageCooldown: 0,
    hitFlash: 0,
    mounted: false,
  },
  {
    id: 1,
    name: 'Chestnut Steed',
    coat: '#8A4E31',
    mane: '#4A2B18',
    legs: '#5E3520',
    speedBonus: 1.12,
    homePos: new THREE.Vector3(bx - 5.2, 0, bz),
    homeYaw: Math.PI / 2,
    position: new THREE.Vector3(bx - 5.2, 0, bz),
    yaw: Math.PI / 2,
    hp: 90,
    maxHp: 90,
    alive: true,
    respawnTimer: 0,
    damageCooldown: 0,
    hitFlash: 0,
    mounted: false,
  },
  {
    id: 2,
    name: 'Dapple Grey',
    coat: '#B4B0A8',
    mane: '#5A5854',
    legs: '#7A7670',
    speedBonus: 0.96,
    homePos: new THREE.Vector3(bx - 5.2, 0, bz + 5.2),
    homeYaw: Math.PI / 2,
    position: new THREE.Vector3(bx - 5.2, 0, bz + 5.2),
    yaw: Math.PI / 2,
    hp: 120,
    maxHp: 120,
    alive: true,
    respawnTimer: 0,
    damageCooldown: 0,
    hitFlash: 0,
    mounted: false,
  },
];

export function resetAllHorses(): void {
  for (const h of liveHorses) {
    h.position.copy(h.homePos);
    h.yaw = h.homeYaw;
    h.hp = h.maxHp;
    h.alive = true;
    h.respawnTimer = 0;
    h.damageCooldown = 0;
    h.hitFlash = 0;
    h.mounted = false;
  }
}

export function getMountedHorse(): PersistentHorse | null {
  return liveHorses.find((h) => h.mounted && h.alive) ?? null;
}
