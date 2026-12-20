export const WORLD_CONFIG = {
  // Expanded Shiganshina-inspired AoT district (540m diameter inside 50m walls) + exterior Titan plain & Giant Forest
  cityRadius: 256,
  wallRadius: 270,
  wallHeight: 50, // Canon Attack on Titan wall height (50m)
  wallThickness: 14,
  wallSegments: 36,
  canalWidth: 18,
  plazaRadius: 38,
  spawnPosition: [-20, 2.4, -76] as [number, number, number],
  spawnYaw: Math.PI, // Face South (+Z) down the canal avenue toward the breached Outer Gate & Giant Tree Forest
  fallResetY: -18,
  terrainRadius: 1120,
} as const;

export const PHYSICS_CONFIG = {
  gravity: -24, // Grounded weighty gravity for satisfying pendulum arcs
  playerCapsuleHalfHeight: 0.56,
  playerCapsuleRadius: 0.34,
  playerChestOffsetY: 0.38,
  playerMass: 1.0,
  maxSpeed: 64,
  groundSpeed: 10.8,
  groundSprintSpeed: 16.5,
  groundAccel: 56,
  groundDecel: 15,
  airAccel: 7.2,
  swingSteerAccel: 24,
  jumpVelocity: 11.8,
  coyoteTime: 0.16,
  groundCheckDist: 0.98,
  airDrag: 0.042,
} as const;

export const ODM_CONFIG = {
  maxGrappleDistance: 145, // Generous reach matched to the expanded 540m city & 80m Giant Forest
  minRopeLength: 2.6,
  autoReelSpeed: 0.9,
  reelInSpeed: 36,
  basePullAccel: 4.8,
  reelPullAccel: 48,
  dualHookPullBonus: 1.38,
  tensionStiffness: 44,
  tensionDamping: 0.88,

  // Directional GAS BURSTS (canon finite Iceburst gas — refills strictly at Supply Depots!)
  maxGas: 100,
  burstGasCost: 11,
  burstDuration: 0.22,
  burstCooldown: 0.35,
  burstImpulseForward: 14.5,
  burstImpulseUp: 6.8,
  burstSwingBonus: 1.3,
  gasRegenGround: 28,
  gasRegenSwing: 4.2,
  gasRegenAir: 0.9,

  hookSpreadOffset: 0.42,
  hookAimAssistAngles: [0, 0.028, 0.056],
  interactionDistance: 9.0,
  minAttachHeight: 1.2,
  hookProjectileSpeed: 350,
} as const;

export const COMBAT_CONFIG = {
  maxHealth: 100,
  invulnDuration: 1.15, // Brief post-hit i-frames so players aren't chain-killed
  fallDamageThresholdSpeed: 28, // Only heavy unmitigated drops deal damage
  maxBladeDurability: 100,
  spareBladePairs: 4,
  bladeCostPerSlash: 12,
  bladeCostPerHit: 24,
  slashDuration: 0.28,
  slashCooldown: 0.52,
  slashRange: 4.4,
  reloadDuration: 0.65,
  refillRadius: 9.5,
  refillHealPerSec: 35,
  hitstopDuration: 0.05,
} as const;

export const CAMERA_CONFIG = {
  defaultDistance: 7.8,
  minDistance: 4.4,
  maxDistance: 16.5,
  heightOffset: 2.25,
  shoulderOffset: 0.55,
  mouseSensitivity: 0.0022,
  minPitch: -1.0,
  maxPitch: 1.18,
  followLerp: 14,
  collisionPadding: 0.6,
  baseFov: 60,
  maxBoostFov: 76,
} as const;

export const PALETTE = {
  skyZenith: '#22313F',
  skyMid: '#5E6E7B',
  skyHorizon: '#CFD2CE',
  sunColor: '#F3E7D3',
  sunGlow: '#E6DAC6',
  fogColor: '#C1C6C4',
  stoneLight: '#C5C0B6',
  stoneMid: '#969188',
  stoneDark: '#4D4A45',
  plasterCream: '#D8D1C4',
  plasterWarm: '#C4BBA9',
  plasterSage: '#8F9689',
  timber: '#3A2E25',
  roofTerracotta: '#6D4B41',
  roofTerracottaDark: '#4E352E',
  roofSlate: '#353F48',
  roofSlateDark: '#232A31',
  cobble: '#6B6964',
  grass: '#4A5641',
  grassDark: '#353F2E',
  canalWater: '#3C5E68',
  cloakGreen: '#2F3D31',
  cloakAccent: '#B59454',
  harnessLeather: '#382A20',
  odmSteel: '#8A9096',
  odmDark: '#25292E',
  steamColor: '#DCE0DE',
  accentBrass: '#C29F5B',
  accentCyan: '#5B9EA8',
  accentCrimson: '#7A3E36',
} as const;
