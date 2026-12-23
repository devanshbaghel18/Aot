import { CITY_LAYOUT } from '../../data/cityLayout';
import { WORLD_CONFIG } from '../../config/gameConfig';
import { soundEngine } from '../audio/soundEngine';
import { liveHorses } from '../horses/horseTypes';
import { TITAN_SPECS, type LiveTitan } from './titanTypes';

function normalizeAngle(a: number): number {
  let d = a;
  while (d < -Math.PI) d += Math.PI * 2;
  while (d > Math.PI) d -= Math.PI * 2;
  return d;
}

function lerpYaw(current: number, target: number, maxStep: number): number {
  const diff = normalizeAngle(target - current);
  if (Math.abs(diff) <= maxStep) return target;
  return current + Math.sign(diff) * maxStep;
}

/**
 * Computes exact live world-space weak points (nape, torso, eyes, ankles)
 * so ODM hooks, dismemberment slashes, and Thunder Spears match the visual rig.
 */
export function updateTitanHitboxes(t: LiveTitan): void {
  const sinY = Math.sin(t.yaw);
  const cosY = Math.cos(t.yaw);

  if (t.kind === 'crawler' || t.kind === 'jaw' || t.kind === 'cart') {
    // Low quadruped silhouette (Jaw & Cart Titans)
    t.torsoWorld.set(t.position.x, t.position.y + t.height * 0.34, t.position.z);
    t.napeWorld.set(
      t.position.x + sinY * t.height * 0.16,
      t.position.y + t.height * 0.46,
      t.position.z + cosY * t.height * 0.16,
    );
    t.eyesWorld.set(
      t.position.x + sinY * t.height * 0.42,
      t.position.y + t.height * 0.38,
      t.position.z + cosY * t.height * 0.42,
    );
    t.anklesWorld.set(t.position.x, t.position.y + 0.9, t.position.z);
    t.napeRadius = Math.max(1.5, t.height * 0.18);
    return;
  }

  const crouchFactor = t.state === 'crippled' || t.state === 'exposed' ? 0.62 : 1.0;
  const chaseLean =
    t.state === 'chase'
      ? t.kind === 'abnormal'
        ? 0.14
        : 0.06
      : t.state === 'exposed'
        ? 0.24
        : 0;

  t.torsoWorld.set(
    t.position.x + sinY * t.height * chaseLean * 0.6,
    t.position.y + t.height * 0.62 * crouchFactor,
    t.position.z + cosY * t.height * chaseLean * 0.6,
  );

  const napeBackDist = t.height * 0.095;
  t.napeWorld.set(
    t.position.x - sinY * napeBackDist + sinY * t.height * chaseLean,
    t.position.y + t.height * 0.85 * crouchFactor,
    t.position.z - cosY * napeBackDist + cosY * t.height * chaseLean,
  );

  const eyeFront = t.height * 0.09;
  t.eyesWorld.set(
    t.position.x + sinY * eyeFront + sinY * t.height * chaseLean,
    t.position.y + t.height * 0.9 * crouchFactor,
    t.position.z + cosY * eyeFront + cosY * t.height * chaseLean,
  );

  t.anklesWorld.set(t.position.x, t.position.y + Math.max(1.2, t.height * 0.13), t.position.z);
  t.napeRadius = t.kind === 'colossal' ? 5.4 : Math.max(1.25, t.height * 0.125);
}

function resolveTitanObstacles(t: LiveTitan): void {
  if (t.kind === 'colossal') return; // Colossal steps menacingly outside the wall/courtyard
  const r = t.radius;

  for (const ob of CITY_LAYOUT.titanObstacles) {
    const dx = t.position.x - ob.x;
    const dz = t.position.z - ob.z;
    const padX = ob.halfW + r;
    const padZ = ob.halfD + r;

    if (Math.abs(dx) < padX && Math.abs(dz) < padZ) {
      const penX = padX - Math.abs(dx);
      const penZ = padZ - Math.abs(dz);
      if (penX < penZ) {
        t.position.x += dx >= 0 ? penX : -penX;
      } else {
        t.position.z += dz >= 0 ? penZ : -penZ;
      }
    }
  }

  const distFromCenter = Math.hypot(t.position.x, t.position.z);
  const inGateCorridor = Math.abs(t.position.x) < 12.5;
  const wallInner = WORLD_CONFIG.wallRadius - WORLD_CONFIG.wallThickness * 0.5 - r;
  const wallOuter = WORLD_CONFIG.wallRadius + WORLD_CONFIG.wallThickness * 0.5 + r;

  if (!inGateCorridor && distFromCenter > wallInner && distFromCenter < wallOuter) {
    const pushR = distFromCenter < WORLD_CONFIG.wallRadius ? wallInner : wallOuter;
    const s = pushR / Math.max(distFromCenter, 0.001);
    t.position.x *= s;
    t.position.z *= s;
  }

  const maxR = 860;
  if (distFromCenter > maxR) {
    const s = maxR / distFromCenter;
    t.position.x *= s;
    t.position.z *= s;
  }
}

export interface TitanAIStepContext {
  playerPos: { x: number; y: number; z: number };
  playerAlive: boolean;
  passiveMode: boolean;
  dt: number;
  allTitans: LiveTitan[];
  onPlayerHit: (damage: number, knockDirX: number, knockDirZ: number, knockUp: number, titan?: LiveTitan) => void;
  onSteamBlast?: (origin: { x: number; y: number; z: number }, radius: number, damage: number) => void;
  onBoulderThrow?: (origin: { x: number; y: number; z: number }, target: { x: number; y: number; z: number }) => void;
  onCrystalSpikes?: (origin: { x: number; y: number; z: number }, target: { x: number; y: number; z: number }) => void;
}

export function stepTitanAI(t: LiveTitan, ctx: TitanAIStepContext): void {
  const { dt, playerPos, playerAlive, passiveMode } = ctx;
  const spec = TITAN_SPECS[t.kind];

  if (t.state === 'dead') return;

  if (t.state === 'dying') {
    t.stateTimer += dt;
    t.deathProgress = Math.min(1, t.stateTimer / (t.kind === 'colossal' ? 3.8 : 2.2));
    t.velocity.set(0, 0, 0);
    t.steamIntensity = Math.min(0.65, 0.25 + t.deathProgress * 0.4);
    if (t.stateTimer >= (t.kind === 'colossal' ? 3.8 : 2.2)) {
      t.state = 'dead';
    }
    return;
  }

  t.attackCooldown = Math.max(0, t.attackCooldown - dt);
  t.steamCooldown = Math.max(0, t.steamCooldown - dt);
  t.specialCooldown = Math.max(0, t.specialCooldown - dt);
  t.leapCooldown = Math.max(0, t.leapCooldown - dt);
  t.blindTimer = Math.max(0, t.blindTimer - dt);
  t.crippleTimer = Math.max(0, t.crippleTimer - dt);
  t.regenCooldown = Math.max(0, (t.regenCooldown ?? 0) - dt);
  t.stateTimer += dt;

  // Canon nape regeneration: wounded Pure/Abnormal/Crawler Titans steam & recover if not finished quickly!
  if (t.kind !== 'colossal' && t.hp > 0 && t.hp < t.maxHp && (t.regenCooldown ?? 0) <= 0) {
    const regenRate = t.kind === 'armored' || t.kind === 'beast' ? 0.04 : 0.09;
    t.hp = Math.min(t.maxHp, t.hp + t.maxHp * regenRate * dt);
    t.steamIntensity = Math.max(t.steamIntensity, 0.28);
  }

  const dx = playerPos.x - t.position.x;
  const dz = playerPos.z - t.position.z;
  const horizDist = Math.hypot(dx, dz);

  // ── SPECIAL BOSS AI: 68m Colossal Titan! ──
  if (t.kind === 'colossal') {
    const dist3D = Math.hypot(dx, playerPos.y - t.torsoWorld.y, dz);
    const desiredYaw = Math.atan2(dx, dz);
    t.yaw = lerpYaw(t.yaw, desiredYaw, spec.turnSpeed * dt);

    switch (t.state) {
      case 'steam_charge': {
        t.chargeGlow = Math.min(1, t.stateTimer / 2.6);
        t.steamIntensity = 0.22 + t.chargeGlow * 0.35;
        if (!t.roarPlayed) {
          t.roarPlayed = true;
          soundEngine.playTitanRoar(1.0, t.torsoWorld);
        }
        if (t.stateTimer >= 2.6) {
          t.state = 'steam_blast';
          t.stateTimer = 0;
          soundEngine.playGasBurst();
        }
        break;
      }
      case 'steam_blast': {
        t.chargeGlow = 1.0;
        t.steamIntensity = 0.62;
        if (ctx.onSteamBlast) {
          ctx.onSteamBlast(t.torsoWorld, 48, 20 * dt);
        }
        if (t.stateTimer >= 3.6) {
          t.state = 'exposed';
          t.stateTimer = 0;
          t.roarPlayed = false;
        }
        break;
      }
      case 'exposed': {
        // Cooling/overheated vulnerability window — bowed head & huge nape access!
        t.chargeGlow = Math.max(0, 1 - t.stateTimer * 0.5);
        t.steamIntensity = 0.14;
        if (t.stateTimer >= 6.5) {
          t.state = 'chase';
          t.stateTimer = 0;
          t.steamCooldown = 7.5;
        }
        break;
      }
      case 'windup': {
        t.chargeGlow = 0.25;
        t.steamIntensity = 0.25;
        if (t.stateTimer >= 1.2) {
          t.state = 'attack';
          t.stateTimer = 0;
          t.hitAppliedThisSwing = false;
          soundEngine.playTitanRoar(0.85, t.torsoWorld);
        }
        break;
      }
      case 'attack': {
        if (!t.hitAppliedThisSwing && t.stateTimer >= 0.2 && t.stateTimer <= 0.65) {
          if (horizDist <= 56 && playerPos.y <= 78) {
            t.hitAppliedThisSwing = true;
            const inv = 1 / Math.max(horizDist, 0.001);
            ctx.onPlayerHit(spec.damage, dx * inv, dz * inv, 16);
          }
        }
        if (t.stateTimer >= 1.1) {
          t.attackCooldown = 4.5;
          t.state = 'chase';
          t.stateTimer = 0;
        }
        break;
      }
      default: {
        t.chargeGlow = Math.max(0, t.chargeGlow - dt);
        t.steamIntensity = 0.24;
        if (playerAlive && !passiveMode) {
          // Trigger Steam Defense whenever player swarms close to its upper chest/nape!
          if (t.steamCooldown <= 0 && dist3D < 52) {
            t.state = 'steam_charge';
            t.stateTimer = 0;
            t.roarPlayed = false;
          } else if (t.attackCooldown <= 0 && horizDist < 54 && playerPos.y < 68) {
            t.state = 'windup';
            t.stateTimer = 0;
          } else if (horizDist > 42) {
            // Very slow ominous stomp advance toward the player
            t.velocity.x = Math.sin(t.yaw) * spec.walkSpeed;
            t.velocity.z = Math.cos(t.yaw) * spec.walkSpeed;
            t.stridePhase += dt * 1.15;
            t.stepTimer -= dt;
            if (t.stepTimer <= 0 && horizDist < 190) {
              t.stepTimer = 1.8;
              soundEngine.playTitanStep(Math.max(0.25, 1 - horizDist / 220), 2.2, t.position);
            }
          } else {
            t.velocity.x *= 0.85;
            t.velocity.z *= 0.85;
          }
        }
        break;
      }
    }

    t.position.x += t.velocity.x * dt;
    t.position.z += t.velocity.z * dt;
    updateTitanHitboxes(t);
    return;
  }

  // ── Pure, Abnormal & Crawler Titan AI ──
  const attackReach = t.height * spec.attackReachFactor + 2.8;
  const verticalReach = t.height * 1.18 + 3.0;
  const canSeePlayer =
    playerAlive && !passiveMode && horizDist <= spec.detectRange && playerPos.y <= t.height + 36;

  // Vertical gravity for Abnormal / Crawler leaps
  if (t.position.y > 0 || t.velocity.y > 0) {
    t.velocity.y -= 28 * dt;
    t.position.y += t.velocity.y * dt;
    if (t.position.y <= 0) {
      t.position.y = 0;
      t.velocity.y = 0;
    }
  }

  // Handle Blinded (eyes slashed!) & Crippled (ankles slashed!) priority states
  if (t.blindTimer > 0 && t.state !== 'blinded') {
    t.state = 'blinded';
    t.stateTimer = 0;
  } else if (t.crippleTimer > 0 && t.state !== 'crippled' && t.state !== 'blinded') {
    t.state = 'crippled';
    t.stateTimer = 0;
  }

  switch (t.state) {
    case 'blinded': {
      t.velocity.x *= Math.max(0, 1 - dt * 6);
      t.velocity.z *= Math.max(0, 1 - dt * 6);
      if (t.blindTimer <= 0) {
        t.state = canSeePlayer ? 'chase' : 'wander';
        t.stateTimer = 0;
      }
      break;
    }
    case 'crippled': {
      t.velocity.x *= Math.max(0, 1 - dt * 8);
      t.velocity.z *= Math.max(0, 1 - dt * 8);
      if (t.crippleTimer <= 0) {
        t.state = canSeePlayer ? 'chase' : 'wander';
        t.stateTimer = 0;
      }
      break;
    }
    case 'staggered': {
      t.velocity.x *= Math.max(0, 1 - dt * 5);
      t.velocity.z *= Math.max(0, 1 - dt * 5);
      if (t.stateTimer >= 0.85) {
        t.state = canSeePlayer ? 'chase' : 'wander';
        t.stateTimer = 0;
      }
      break;
    }
    case 'alert': {
      const targetAngle = Math.atan2(dx, dz);
      t.yaw = lerpYaw(t.yaw, targetAngle, spec.turnSpeed * 1.35 * dt);
      if (!t.roarPlayed) {
        t.roarPlayed = true;
        if (horizDist < 180) soundEngine.playTitanRoar(0.95, t.torsoWorld);
      }
      if (t.stateTimer >= (t.kind === 'abnormal' || t.kind === 'crawler' ? 0.2 : 0.42)) {
        t.state = 'chase';
        t.stateTimer = 0;
      }
      break;
    }
    case 'wander': {
      if (canSeePlayer) {
        t.state = 'alert';
        t.stateTimer = 0;
        t.roarPlayed = false;
        break;
      }
      const wx = t.waypoint.x - t.position.x;
      const wz = t.waypoint.z - t.position.z;
      const wDist = Math.hypot(wx, wz);
      if (wDist < 8 || t.stateTimer > 14) {
        t.stateTimer = 0;
        if (t.position.z > WORLD_CONFIG.wallRadius + 15) {
          t.waypoint.set((Math.random() - 0.5) * 44, 0, Math.random() > 0.45 ? 160 : 320);
        } else {
          t.waypoint.set((Math.random() - 0.5) * 260, 0, -160 + Math.random() * 340);
        }
      } else {
        const wYaw = Math.atan2(wx, wz);
        t.yaw = lerpYaw(t.yaw, wYaw, spec.turnSpeed * 0.65 * dt);
        t.velocity.x = Math.sin(t.yaw) * spec.walkSpeed;
        t.velocity.z = Math.cos(t.yaw) * spec.walkSpeed;
        t.stridePhase += dt * (2.6 + spec.walkSpeed * 0.14);
      }
      break;
    }
    case 'bull_rush': {
      // Armored Titan freight-train charge!
      t.velocity.x = Math.sin(t.yaw) * spec.sprintSpeed;
      t.velocity.z = Math.cos(t.yaw) * spec.sprintSpeed;
      t.stridePhase += dt * 7.8;
      if (horizDist <= attackReach + 2.8 && playerPos.y <= verticalReach + 2.0 && !t.hitAppliedThisSwing) {
        t.hitAppliedThisSwing = true;
        const inv = 1 / Math.max(horizDist, 0.001);
        ctx.onPlayerHit(spec.damage, dx * inv, dz * inv, 16, t);
      }
      if (t.stateTimer >= 2.2) {
        t.state = 'staggered';
        t.stateTimer = 0;
        t.specialCooldown = 7.0;
      }
      break;
    }
    case 'boulder_throw': {
      // Beast Titan winds up & hurls boulder shotgun volley!
      const targetAngle = Math.atan2(dx, dz);
      t.yaw = lerpYaw(t.yaw, targetAngle, spec.turnSpeed * 1.4 * dt);
      t.velocity.x *= 0.85;
      t.velocity.z *= 0.85;
      if (!t.hitAppliedThisSwing && t.stateTimer >= 0.72) {
        t.hitAppliedThisSwing = true;
        soundEngine.playTitanRoar(0.85, t.torsoWorld);
        if (ctx.onBoulderThrow) {
          ctx.onBoulderThrow(
            { x: t.position.x, y: t.position.y + t.height * 0.78, z: t.position.z },
            playerPos,
          );
        }
      }
      if (t.stateTimer >= 1.35) {
        t.state = 'chase';
        t.stateTimer = 0;
        t.specialCooldown = 5.4;
      }
      break;
    }
    case 'crystal_guard': {
      // Female Titan shields her nape with gleaming crystal hardening!
      const targetAngle = Math.atan2(dx, dz);
      t.yaw = lerpYaw(t.yaw, targetAngle, spec.turnSpeed * 0.9 * dt);
      t.velocity.x *= Math.max(0, 1 - dt * 8);
      t.velocity.z *= Math.max(0, 1 - dt * 8);
      if (t.stateTimer >= 2.6) {
        t.state = canSeePlayer ? 'chase' : 'wander';
        t.stateTimer = 0;
        t.specialCooldown = 6.5;
      }
      break;
    }
    case 'crystal_spikes': {
      // War Hammer Titan drives her hammer down & erupts pale-cyan crystal spires!
      const targetAngle = Math.atan2(dx, dz);
      t.yaw = lerpYaw(t.yaw, targetAngle, spec.turnSpeed * 1.1 * dt);
      t.velocity.x *= Math.max(0, 1 - dt * 7);
      t.velocity.z *= Math.max(0, 1 - dt * 7);
      if (!t.hitAppliedThisSwing && t.stateTimer >= 0.58) {
        t.hitAppliedThisSwing = true;
        soundEngine.playTitanStep(1.0, 2.0, t.position);
        soundEngine.playTitanRoar(0.7, t.torsoWorld);
        if (ctx.onCrystalSpikes) {
          ctx.onCrystalSpikes({ x: t.position.x, y: 0, z: t.position.z }, playerPos);
        }
      }
      if (t.stateTimer >= 1.25) {
        t.state = 'chase';
        t.stateTimer = 0;
        t.specialCooldown = 5.6;
      }
      break;
    }
    case 'chase': {
      if (!playerAlive || passiveMode || horizDist > spec.detectRange * 1.45) {
        t.state = 'wander';
        t.stateTimer = 0;
        break;
      }

      // Armored Titan bull-rush trigger!
      if (t.kind === 'armored' && t.specialCooldown <= 0 && horizDist > 24 && horizDist < 95) {
        const targetAngle = Math.atan2(dx, dz);
        t.yaw = targetAngle;
        t.state = 'bull_rush';
        t.stateTimer = 0;
        t.hitAppliedThisSwing = false;
        soundEngine.playTitanRoar(0.95, t.torsoWorld);
        break;
      }

      // Female Titan crystal nape hardening guard when crowded!
      if (t.kind === 'female' && !t.armorBroken && t.specialCooldown <= 0 && horizDist < 22 && t.hp < t.maxHp * 0.92) {
        t.state = 'crystal_guard';
        t.stateTimer = 0;
        soundEngine.playAnchorImpact();
        break;
      }

      // War Hammer Titan crystal spire eruption!
      if (t.kind === 'warhammer' && t.specialCooldown <= 0 && horizDist > 16 && horizDist < 130) {
        t.state = 'crystal_spikes';
        t.stateTimer = 0;
        t.hitAppliedThisSwing = false;
        break;
      }

      // Beast Titan ranged boulder barrage trigger!
      if (t.kind === 'beast' && t.specialCooldown <= 0 && horizDist > 28 && horizDist < 240) {
        t.state = 'boulder_throw';
        t.stateTimer = 0;
        t.hitAppliedThisSwing = false;
        break;
      }

      let steerX = dx;
      let steerZ = dz;
      // Cart Titan agile flanking weave!
      if (t.kind === 'cart' && horizDist > 14 && horizDist < 85) {
        const weave = Math.sin(t.stridePhase * 0.35 + t.id) * 0.85;
        steerX += (-dz / Math.max(horizDist, 1)) * horizDist * weave * 0.5;
        steerZ += (dx / Math.max(horizDist, 1)) * horizDist * weave * 0.5;
      }
      const titanOutside = t.position.z > WORLD_CONFIG.wallRadius + 8;
      const playerInside = Math.hypot(playerPos.x, playerPos.z) < WORLD_CONFIG.wallRadius - 8;
      if (titanOutside && playerInside && Math.abs(t.position.x) > 14) {
        steerX = 0 - t.position.x;
        steerZ = WORLD_CONFIG.wallRadius - t.position.z;
      }

      const desiredYaw = Math.atan2(steerX, steerZ);
      t.yaw = lerpYaw(t.yaw, desiredYaw, spec.turnSpeed * dt);

      let speed = spec.chaseSpeed;
      if (t.kind === 'abnormal' || t.kind === 'crawler' || t.kind === 'jaw' || t.kind === 'female') {
        t.sprintBurstTimer = Math.max(0, t.sprintBurstTimer - dt);
        if (t.sprintBurstTimer <= 0 && horizDist > 16 && horizDist < 90 && Math.random() < dt * 0.7) {
          t.sprintBurstTimer = 2.0;
        }
        if (t.sprintBurstTimer > 0) speed = spec.sprintSpeed;

        if (
          t.leapCooldown <= 0 &&
          t.position.y === 0 &&
          horizDist > 12 &&
          horizDist < 48 &&
          playerPos.y > (t.kind === 'jaw' ? 2.5 : 4) &&
          Math.random() < dt * (t.kind === 'jaw' ? 1.8 : 0.8)
        ) {
          t.velocity.y = t.kind === 'jaw' ? 19.5 : t.kind === 'crawler' ? 16.5 : 14.5;
          t.leapCooldown = t.kind === 'jaw' ? 2.8 : 5.5;
        }
      }

      t.velocity.x = Math.sin(t.yaw) * speed;
      t.velocity.z = Math.cos(t.yaw) * speed;
      t.stridePhase += dt * (t.kind === 'crawler' ? 7.5 : 3.2 + speed * 0.2);

      t.stepTimer -= dt;
      if (t.stepTimer <= 0 && t.position.y === 0 && horizDist < 140) {
        t.stepTimer = Math.max(0.3, 0.88 - speed * 0.025);
        soundEngine.playTitanStep(Math.max(0.12, 1 - horizDist / 140), t.height / 15, t.position);
      }

      if (t.attackCooldown <= 0 && horizDist <= attackReach && playerPos.y <= verticalReach) {
        t.state = 'windup';
        t.stateTimer = 0;
        t.hitAppliedThisSwing = false;
        t.velocity.x *= 0.22;
        t.velocity.z *= 0.22;
      }
      break;
    }
    case 'windup': {
      const targetAngle = Math.atan2(dx, dz);
      t.yaw = lerpYaw(t.yaw, targetAngle, spec.turnSpeed * 1.15 * dt);
      t.velocity.x *= Math.max(0, 1 - dt * 8);
      t.velocity.z *= Math.max(0, 1 - dt * 8);
      const windupDur = t.kind === 'abnormal' || t.kind === 'crawler' ? 0.28 : 0.44;
      if (t.stateTimer >= windupDur) {
        t.state = 'attack';
        t.stateTimer = 0;
        t.velocity.x = Math.sin(t.yaw) * (spec.chaseSpeed * 0.9);
        t.velocity.z = Math.cos(t.yaw) * (spec.chaseSpeed * 0.9);
      }
      break;
    }
    case 'attack': {
      t.velocity.x *= Math.max(0, 1 - dt * 6);
      t.velocity.z *= Math.max(0, 1 - dt * 6);

      if (!t.hitAppliedThisSwing && t.stateTimer >= 0.08 && t.stateTimer <= 0.3) {
        if (horizDist <= attackReach + 2.2 && playerPos.y <= verticalReach + 2.2) {
          t.hitAppliedThisSwing = true;
          const invLen = 1 / Math.max(horizDist, 0.001);
          ctx.onPlayerHit(
            spec.damage,
            dx * invLen,
            dz * invLen,
            t.kind === 'small' ? 8 : 13,
            t,
          );
        }
      }

      if (t.stateTimer >= 0.46) {
        t.attackCooldown = t.kind === 'abnormal' || t.kind === 'crawler' ? 0.9 : 1.35;
        t.state = canSeePlayer ? 'chase' : 'wander';
        t.stateTimer = 0;
      }
      break;
    }
  }

  for (const other of ctx.allTitans) {
    if (other.id === t.id || other.state === 'dead' || other.state === 'dying' || other.kind === 'colossal') continue;
    const sx = t.position.x - other.position.x;
    const sz = t.position.z - other.position.z;
    const minSep = t.radius + other.radius + 1.8;
    const dSq = sx * sx + sz * sz;
    if (dSq > 0.0001 && dSq < minSep * minSep) {
      const d = Math.sqrt(dSq);
      const push = (minSep - d) * 3.5 * dt;
      t.position.x += (sx / d) * push;
      t.position.z += (sz / d) * push;
    }
  }

  t.position.x += t.velocity.x * dt;
  t.position.z += t.velocity.z * dt;

  // Titans hurt & can kill BOTH ridden and parked horses!
  if (!passiveMode && t.state !== 'blinded' && t.state !== 'crippled' && t.state !== 'staggered') {
    for (const h of liveHorses) {
      if (!h.alive || h.damageCooldown > 0) continue;
      // Don't maul horses safely inside the Barn while idle at full spawn distance unless Titan marches close!
      const hd = Math.hypot(t.position.x - h.position.x, t.position.z - h.position.z);
      if (hd <= t.radius + (h.mounted ? 4.4 : 3.8)) {
        h.hp = Math.max(0, h.hp - spec.damage * (h.mounted ? 0.85 : 1.0));
        h.damageCooldown = 1.45;
        h.hitFlash = 1.0;
        soundEngine.playPlayerDamage();
        if (h.hp <= 0) {
          h.alive = false;
          h.respawnTimer = 18.0;
          if (h.mounted) {
            h.mounted = false;
            const inv = 1 / Math.max(hd, 0.001);
            ctx.onPlayerHit(14, (h.position.x - t.position.x) * inv, (h.position.z - t.position.z) * inv, 16, t);
          }
        }
      }
    }
  }

  resolveTitanObstacles(t);
  updateTitanHitboxes(t);
}
