import * as THREE from 'three';

export type TitanClass = 'small' | 'standard' | 'abnormal' | 'crawler' | 'armored' | 'beast' | 'colossal';

export type TitanAIState =
  | 'wander'
  | 'alert'
  | 'chase'
  | 'windup'
  | 'attack'
  | 'bull_rush'
  | 'boulder_throw'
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
    walkSpeed: 4.8,
    chaseSpeed: 10.2,
    sprintSpeed: 12.6,
    turnSpeed: 3.8,
    detectRange: 92,
    attackReachFactor: 0.62,
    damage: 18,
    scoreValue: 180,
    maxHp: 350,
    skinPalette: ['#D4AC92', '#C79B80', '#D9B69E'],
    musclePalette: ['#9D7059', '#8E624D', '#A67A62'],
  },
  standard: {
    heightMin: 11.5,
    heightMax: 15.2,
    walkSpeed: 5.5,
    chaseSpeed: 11.8,
    sprintSpeed: 14.5,
    turnSpeed: 2.5,
    detectRange: 112,
    attackReachFactor: 0.56,
    damage: 26,
    scoreValue: 300,
    maxHp: 550,
    skinPalette: ['#C99E85', '#BF957C', '#C49980', '#CCA28B'],
    musclePalette: ['#9B6E58', '#8F6550', '#966A55', '#A1745D'],
  },
  abnormal: {
    heightMin: 12.5,
    heightMax: 16.5,
    walkSpeed: 7.4,
    chaseSpeed: 16.4,
    sprintSpeed: 24.0,
    turnSpeed: 4.5,
    detectRange: 155,
    attackReachFactor: 0.62,
    damage: 34,
    scoreValue: 550,
    maxHp: 750,
    skinPalette: ['#B88672', '#C29078', '#B37F6C'],
    musclePalette: ['#7D4D40', '#875444', '#74463A'],
  },
  crawler: {
    heightMin: 7.5,
    heightMax: 10.5,
    walkSpeed: 10.0,
    chaseSpeed: 20.5,
    sprintSpeed: 28.5,
    turnSpeed: 5.2,
    detectRange: 165,
    attackReachFactor: 0.72,
    damage: 28,
    scoreValue: 650,
    maxHp: 600,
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
