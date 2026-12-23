import * as THREE from 'three';

export type TitanClass =
  | 'small'
  | 'standard'
  | 'abnormal'
  | 'crawler'
  | 'armored'
  | 'beast'
  | 'female'
  | 'jaw'
  | 'cart'
  | 'warhammer'
  | 'colossal';

export type TitanAIState =
  | 'wander'
  | 'alert'
  | 'chase'
  | 'windup'
  | 'attack'
  | 'bull_rush'
  | 'boulder_throw'
  | 'crystal_guard'
  | 'crystal_spikes'
  | 'blinded'
  | 'crippled'
  | 'staggered'
  | 'steam_charge'
  | 'steam_blast'
  | 'exposed'
  | 'dying'
  | 'dead';

export interface TitanClassSpec {
  heightMin: number;
  heightMax: number;
  walkSpeed: number;
  chaseSpeed: number;
  sprintSpeed: number;
  turnSpeed: number;
  detectRange: number;
  attackReachFactor: number;
  damage: number;
  scoreValue: number;
  maxHp: number;
  skinPalette: string[];
  musclePalette: string[];
}

export const TITAN_SPECS: Record<TitanClass, TitanClassSpec> = {
  small: {
    heightMin: 6.2,
    heightMax: 8.6,
    walkSpeed: 5.2,
    chaseSpeed: 11.4,
    sprintSpeed: 14.0,
    turnSpeed: 4.3,
    detectRange: 105,
    attackReachFactor: 0.66,
    damage: 22,
    scoreValue: 220,
    maxHp: 520,
    skinPalette: ['#D4AC92', '#C79B80', '#D9B69E'],
    musclePalette: ['#9D7059', '#8E624D', '#A67A62'],
  },
  standard: {
    heightMin: 11.5,
    heightMax: 15.2,
    walkSpeed: 6.0,
    chaseSpeed: 13.4,
    sprintSpeed: 16.5,
    turnSpeed: 3.1,
    detectRange: 128,
    attackReachFactor: 0.62,
    damage: 30,
    scoreValue: 380,
    maxHp: 880,
    skinPalette: ['#C99E85', '#BF957C', '#C49980', '#CCA28B'],
    musclePalette: ['#9B6E58', '#8F6550', '#966A55', '#A1745D'],
  },
  abnormal: {
    heightMin: 12.5,
    heightMax: 16.5,
    walkSpeed: 7.8,
    chaseSpeed: 17.8,
    sprintSpeed: 26.0,
    turnSpeed: 4.8,
    detectRange: 165,
    attackReachFactor: 0.66,
    damage: 36,
    scoreValue: 650,
    maxHp: 1180,
    skinPalette: ['#B88672', '#C29078', '#B37F6C'],
    musclePalette: ['#7D4D40', '#875444', '#74463A'],
  },
  crawler: {
    heightMin: 7.5,
    heightMax: 10.5,
    walkSpeed: 10.6,
    chaseSpeed: 22.0,
    sprintSpeed: 30.0,
    turnSpeed: 5.5,
    detectRange: 175,
    attackReachFactor: 0.74,
    damage: 32,
    scoreValue: 750,
    maxHp: 920,
    skinPalette: ['#C09A84', '#B58B76'],
    musclePalette: ['#80584A', '#734B3F'],
  },
  armored: {
    heightMin: 16.0,
    heightMax: 16.0,
    walkSpeed: 6.5,
    chaseSpeed: 14.5,
    sprintSpeed: 31.0,
    turnSpeed: 2.2,
    detectRange: 210,
    attackReachFactor: 0.62,
    damage: 36,
    scoreValue: 1800,
    maxHp: 2200,
    skinPalette: ['#D4C3A3'],
    musclePalette: ['#7A3A2E'],
  },
  beast: {
    heightMin: 18.0,
    heightMax: 18.0,
    walkSpeed: 4.8,
    chaseSpeed: 9.0,
    sprintSpeed: 12.0,
    turnSpeed: 2.8,
    detectRange: 290,
    attackReachFactor: 0.58,
    damage: 30,
    scoreValue: 2200,
    maxHp: 2400,
    skinPalette: ['#4E3929'],
    musclePalette: ['#3A281D'],
  },
  female: {
    heightMin: 14.2,
    heightMax: 14.2,
    walkSpeed: 7.4,
    chaseSpeed: 19.5,
    sprintSpeed: 28.0,
    turnSpeed: 5.0,
    detectRange: 215,
    attackReachFactor: 0.68,
    damage: 34,
    scoreValue: 2000,
    maxHp: 2050,
    skinPalette: ['#DFBFA8'],
    musclePalette: ['#963830'],
  },
  jaw: {
    heightMin: 5.6,
    heightMax: 5.6,
    walkSpeed: 11.2,
    chaseSpeed: 24.5,
    sprintSpeed: 33.5,
    turnSpeed: 6.4,
    detectRange: 205,
    attackReachFactor: 0.85,
    damage: 28,
    scoreValue: 1650,
    maxHp: 1150,
    skinPalette: ['#C9B096'],
    musclePalette: ['#875C4A'],
  },
  cart: {
    heightMin: 4.6,
    heightMax: 4.6,
    walkSpeed: 10.4,
    chaseSpeed: 21.5,
    sprintSpeed: 26.5,
    turnSpeed: 5.8,
    detectRange: 220,
    attackReachFactor: 0.82,
    damage: 22,
    scoreValue: 1500,
    maxHp: 1380,
    skinPalette: ['#C8A890'],
    musclePalette: ['#846453'],
  },
  warhammer: {
    heightMin: 15.2,
    heightMax: 15.2,
    walkSpeed: 5.8,
    chaseSpeed: 12.6,
    sprintSpeed: 17.5,
    turnSpeed: 3.1,
    detectRange: 255,
    attackReachFactor: 0.78,
    damage: 38,
    scoreValue: 2500,
    maxHp: 2350,
    skinPalette: ['#ECEAE6'],
    musclePalette: ['#8FA3B0'],
  },
  colossal: {
    heightMin: 68,
    heightMax: 68,
    walkSpeed: 3.4,
    chaseSpeed: 4.8,
    sprintSpeed: 4.8,
    turnSpeed: 0.45,
    detectRange: 420,
    attackReachFactor: 0.58,
    damage: 42,
    scoreValue: 4000,
    maxHp: 5000,
    skinPalette: ['#9A4A3D'],
    musclePalette: ['#6B2C24'],
  },
};

export interface LiveTitan {
  id: number;
  kind: TitanClass;
  height: number;
  radius: number;
  hp: number;
  maxHp: number;
  skin: string;
  muscle: string;
  hair: string;
  hasHair: boolean;
  /** Randomized unsettling Isayama-style anatomy ratios */
  bellyScale: number;
  headScale: number;
  armScale: number;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  yaw: number;
  targetYaw: number;
  state: TitanAIState;
  stateTimer: number;
  attackCooldown: number;
  steamCooldown: number;
  hitAppliedThisSwing: boolean;
  roarPlayed: boolean;
  stridePhase: number;
  stepTimer: number;
  sprintBurstTimer: number;
  leapCooldown: number;
  blindTimer: number;
  crippleTimer: number;
  steamIntensity: number;
  chargeGlow: number;
  armorBroken?: boolean;
  specialCooldown: number;
  waypoint: THREE.Vector3;
  /** Targetable world-space weak point positions */
  napeWorld: THREE.Vector3;
  torsoWorld: THREE.Vector3;
  eyesWorld: THREE.Vector3;
  anklesWorld: THREE.Vector3;
  napeRadius: number;
  regenCooldown?: number;
  deathProgress: number;
}

/**
 * Shared live Titan array read/written directly inside `useFrame`
 * (zero React re-renders at 60fps; read by AI, hook raycaster, blade combat, Thunder Spears & radar).
 */
export const liveTitans: LiveTitan[] = [];

export function findTitanById(id: number): LiveTitan | undefined {
  return liveTitans.find((t) => t.id === id);
}
