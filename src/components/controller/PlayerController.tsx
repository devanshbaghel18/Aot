import { useEffect, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { CapsuleCollider, RigidBody, useRapier, type RapierRigidBody } from '@react-three/rapier';
import { QueryFilterFlags } from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import { COMBAT_CONFIG, ODM_CONFIG, PHYSICS_CONFIG, WORLD_CONFIG } from '../../config/gameConfig';
import { LOADOUTS } from '../../config/loadouts';
import { CITY_LAYOUT } from '../../data/cityLayout';
import {
  applyPlayerDamage,
  inputState,
  playerRuntime,
  resetInputState,
  spawnDamagePopup,
  triggerDebrisBurst,
  triggerScorchMark,
  triggerSparkBurst,
  triggerSteamBurst,
  useGameStore,
} from '../../state/gameStore';
import { soundEngine } from '../../systems/audio/soundEngine';
import { attachHook, releaseHook, solveGrapplePhysics } from '../../systems/grappling/grapplePhysics';
import { liveTitans, TITAN_SPECS } from '../../systems/titans/titanTypes';
import { getMountedHorse, liveHorses } from '../../systems/horses/horseTypes';
import { netClient, netRuntime } from '../../systems/multiplayer/netClient';
import {
  applyAirMovement,
  applyGroundMovement,
  clampVelocity,
  computeAimDirection,
  computeWishDirection,
  solveGasBurst,
  type GasBurstState,
} from '../../systems/movement/movementPhysics';
import {
  detectLedgeVault,
  detectWallRun,
  resolveTraversalState,
  TRAVERSAL_CONFIG,
  type VaultTarget,
} from '../../systems/movement/traversalStateMachine';
import { castAimAssistedGrappleRay } from '../../systems/physics/worldRaycast';
import { ScoutCharacter } from '../character/ScoutCharacter';

const _wishDir = new THREE.Vector3();
const _aimDir = new THREE.Vector3();
const _vel = new THREE.Vector3();
const _pos = new THREE.Vector3();
const _rightAxis = new THREE.Vector3();
const _upAxis = new THREE.Vector3();
const _rayOrigin = new THREE.Vector3();
const _camForward = new THREE.Vector3();
const _worldUp = new THREE.Vector3(0, 1, 0);

export function PlayerController() {
  const bodyRef = useRef<RapierRigidBody>(null);
  const coyoteTimer = useRef(0);
  const wasGrounded = useRef(true);
  const prevVy = useRef(0);
  const wallRunActive = useRef(false);
  const wallRunTimer = useRef(0);
  const wallRunCooldown = useRef(0);
  const wallNormalRef = useRef(new THREE.Vector3());
  const activeVault = useRef<VaultTarget | null>(null);
  const landingTimer = useRef(0);
  const gasBurstRef = useRef<GasBurstState>({
    gas: ODM_CONFIG.maxGas,
    burstTimer: 0,
    cooldownTimer: 0,
  });
  const { world, rapier } = useRapier();
  const { camera } = useThree();
  const [bodyState, setBodyState] = useState<{
    key: number;
    pos: [number, number, number];
  }>({ key: 0, pos: [...WORLD_CONFIG.spawnPosition] });

  const resetCounter = useGameStore((s) => s.resetCounter);

  // Teleport player cleanly back to spawn when reset requested
  useEffect(() => {
    if (resetCounter === 0) return;
    setBodyState({ key: resetCounter, pos: [...WORLD_CONFIG.spawnPosition] });
    playerRuntime.position.set(...WORLD_CONFIG.spawnPosition);
    playerRuntime.velocity.set(0, 0, 0);
    playerRuntime.yaw = WORLD_CONFIG.spawnYaw;
    playerRuntime.pitch = 0.14;
    playerRuntime.gas = ODM_CONFIG.maxGas;
    playerRuntime.gasExhausted = false;
    gasBurstRef.current = { gas: ODM_CONFIG.maxGas, burstTimer: 0, cooldownTimer: 0 };
    playerRuntime.wallRunSide = 0;
    playerRuntime.cameraBank = 0;
    playerRuntime.traversalState = 'idle';
    wallRunActive.current = false;
    wallRunTimer.current = 0;
    wallRunCooldown.current = 0;
    activeVault.current = null;
    landingTimer.current = 0;
    releaseHook(playerRuntime.hooks.left);
    releaseHook(playerRuntime.hooks.right);
    resetInputState();
  }, [resetCounter]);

  useFrame((_, delta) => {
    const rb = bodyRef.current;
    if (!rb) return;

    const dt = Math.min(delta, 0.05);
    const store = useGameStore.getState();

    // Execute pending fast-travel by cleanly remounting the RigidBody at the exact target
    // (avoids Rapier CCD / position-prop override issues completely!)
    if (store.teleportRequest) {
      const { position, yaw, id } = store.teleportRequest;
      const [tx, ty, tz] = position;
      playerRuntime.position.set(tx, ty, tz);
      playerRuntime.chestPosition.set(tx, ty + PHYSICS_CONFIG.playerChestOffsetY, tz);
      playerRuntime.velocity.set(0, 0, 0);
      playerRuntime.speed = 0;
      playerRuntime.horizontalSpeed = 0;
      playerRuntime.yaw = yaw;
      playerRuntime.pitch = 0.08;
      playerRuntime.wallRunSide = 0;
      playerRuntime.cameraBank = 0;
      playerRuntime.traversalState = 'idle';
      wallRunActive.current = false;
      activeVault.current = null;
      releaseHook(playerRuntime.hooks.left);
      releaseHook(playerRuntime.hooks.right);
      resetInputState();
      store.clearTeleport();
      setBodyState({ key: id, pos: [tx, ty, tz] });
      return;
    }

    // Freeze player motion smoothly while on title screen, paused, photoMode, or dead
    if (store.phase !== 'playing' || store.paused || store.photoMode || store.isDead) {
      if (store.phase === 'title' || store.isDead) {
        rb.setLinvel({ x: 0, y: 0, z: 0 }, true);
      }
      const p = rb.translation();
      playerRuntime.position.set(p.x, p.y, p.z);
      playerRuntime.chestPosition.set(p.x, p.y + PHYSICS_CONFIG.playerChestOffsetY, p.z);
      playerRuntime.boosting = false;
      soundEngine.updateLoop({
        speed: 0,
        grounded: true,
        horizontalSpeed: 0,
        boosting: false,
        tension: 0,
        active: false,
        dt,
      });
      return;
    }

    // Buddy Action Command [B] (Scout squad command — disabled while shifted so [B] fires Charged Hook!)
    if (!playerRuntime.shifterActive && inputState.buddyJustPressed) {
      inputState.buddyJustPressed = false;
      playerRuntime.buddyCommandQueued = true;
    }

    // Persistent Horse Mounting / Dismounting [H] — must visit the Stable Barn or a parked horse!
    const activeHorse = getMountedHorse();
    if (playerRuntime.onHorse && !activeHorse) {
      playerRuntime.onHorse = false;
      store.setHorseHud(false, 0, 100, null);
    }
    let nearestHorseIdx = -1;
    let nearestHorseDist = 5.4;
    if (!playerRuntime.shifterActive && !playerRuntime.onHorse) {
      for (let hi = 0; hi < liveHorses.length; hi++) {
        const h = liveHorses[hi];
        if (!h.alive) continue;
        const d = Math.hypot(playerRuntime.position.x - h.position.x, playerRuntime.position.z - h.position.z);
        if (d < nearestHorseDist && Math.abs(playerRuntime.position.y - (h.position.y + 0.9)) < 4.5) {
          nearestHorseDist = d;
          nearestHorseIdx = hi;
        }
      }
    }
    const nearHorse = nearestHorseIdx >= 0 ? liveHorses[nearestHorseIdx] : null;
    if (activeHorse) {
      store.setHorseHud(true, activeHorse.hp, activeHorse.maxHp, null);
    } else {
      store.setHorseHud(false, nearHorse?.hp ?? 100, nearHorse?.maxHp ?? 100, nearHorse?.name ?? null);
    }

    if (inputState.horseJustPressed) {
      inputState.horseJustPressed = false;
      if (!playerRuntime.shifterActive) {
        if (activeHorse) {
          // Dismount — horse stays parked right where you left it!
          activeHorse.mounted = false;
          activeHorse.position.set(
            playerRuntime.position.x,
            Math.max(0, playerRuntime.position.y - 0.9),
            playerRuntime.position.z,
          );
          activeHorse.yaw = playerRuntime.characterYaw;
          playerRuntime.onHorse = false;
          store.setHorseHud(false, activeHorse.hp, activeHorse.maxHp, activeHorse.name);
        } else if (nearHorse) {
          nearHorse.mounted = true;
          playerRuntime.onHorse = true;
          releaseHook(playerRuntime.hooks.left);
          releaseHook(playerRuntime.hooks.right);
          store.setHorseHud(true, nearHorse.hp, nearHorse.maxHp, null);
          soundEngine.playJump();
        } else {
          spawnDamagePopup(
            playerRuntime.chestPosition.clone().add(new THREE.Vector3(0, 1.4, 0)),
            'VISIT STABLE BARN',
            '#DFB86B',
          );
        }
      }
    }

    // Playable Attack Titan Transformation [T] (requires 100% Shifter Rage; Free Roam starts ready!)
    if (playerRuntime.shifterBoltTimer > 0) {
      playerRuntime.shifterBoltTimer = Math.max(0, playerRuntime.shifterBoltTimer - dt);
    }
    if (playerRuntime.shifterActive) {
      playerRuntime.shifterTimer = Math.max(0, playerRuntime.shifterTimer - dt);
      playerRuntime.titanRoarCooldown = Math.max(0, playerRuntime.titanRoarCooldown - dt);
      playerRuntime.titanStamina = Math.min(
        100,
        playerRuntime.titanStamina + (playerRuntime.titanAction === 'idle' ? 18 : 6) * dt,
      );
      if (playerRuntime.titanActionTimer > 0) {
        playerRuntime.titanActionTimer = Math.max(0, playerRuntime.titanActionTimer - dt);
        const dur = Math.max(0.01, playerRuntime.titanActionDuration);
        const prog = 1 - playerRuntime.titanActionTimer / dur;

        // Impact frames for each brawler move
        if (!playerRuntime.titanHitApplied) {
          const hitThreshold =
            playerRuntime.titanAction === 'roar'
              ? 0.2
              : playerRuntime.titanAction === 'jab'
                ? 0.42
                : playerRuntime.titanAction === 'slam'
                  ? 0.48
                  : 0.56;
          if (prog >= hitThreshold) {
            playerRuntime.titanHitApplied = true;
            const act = playerRuntime.titanAction;
            const fwdX = -Math.sin(playerRuntime.characterYaw);
            const fwdZ = -Math.cos(playerRuntime.characterYaw);
            const impactCenter = new THREE.Vector3(
              playerRuntime.position.x + (act === 'slam' || act === 'roar' ? 0 : fwdX * 8.5),
              playerRuntime.position.y + (act === 'roar' ? 8 : 2.5),
              playerRuntime.position.z + (act === 'slam' || act === 'roar' ? 0 : fwdZ * 8.5),
            );
            const radius = act === 'roar' ? 36 : act === 'slam' ? 26 : act === 'charged_punch' ? 18 : 14;
            const baseDmg = act === 'roar' ? 380 : act === 'slam' ? 1020 : act === 'charged_punch' ? 1480 : 640;

            if (act === 'roar') {
              soundEngine.playTitanRoar(1.0, playerRuntime.position);
              triggerSteamBurst(impactCenter, 8.5, 18);
              playerRuntime.cameraShake = Math.max(playerRuntime.cameraShake, 1.45);
            } else if (act === 'slam') {
              soundEngine.playTitanStep(1.0, 2.5, impactCenter);
              soundEngine.playTimberCollapse(impactCenter);
              triggerDebrisBurst(impactCenter, 24, 18, 0.72, ['#7C776E', '#5E5850', '#968B7F', '#B88B5A']);
              triggerScorchMark(impactCenter, 7.2, true);
              triggerSteamBurst(impactCenter, 9.0, 20);
              playerRuntime.cameraShake = Math.max(playerRuntime.cameraShake, 1.85);
            } else if (act === 'charged_punch') {
              soundEngine.playNapeKill();
              soundEngine.playTitanStep(1.0, 2.2, impactCenter);
              triggerDebrisBurst(impactCenter, 16, 20, 0.62, ['#FFE08A', '#7C776E', '#5E5850']);
              triggerSparkBurst(impactCenter, new THREE.Vector3(0, 1, 0), '#FFE08A');
              triggerSteamBurst(impactCenter, 6.2, 14);
              playerRuntime.cameraShake = Math.max(playerRuntime.cameraShake, 1.5);
              rb.setLinvel({ x: fwdX * 18, y: 2, z: fwdZ * 18 }, true);
            } else {
              soundEngine.playBladeSlash();
              soundEngine.playTitanStep(0.8, 1.5, impactCenter);
              triggerSparkBurst(impactCenter, new THREE.Vector3(0, 1, 0), '#FFF0C8');
              playerRuntime.cameraShake = Math.max(playerRuntime.cameraShake, 0.75);
            }

            let hitCount = 0;
            for (const t of liveTitans) {
              if (t.state === 'dead' || t.state === 'dying') continue;
              const dist = Math.hypot(t.position.x - impactCenter.x, t.position.z - impactCenter.z);
              if (dist > radius + t.radius) continue;
              hitCount++;
              const canBreakArmor = act === 'charged_punch' || act === 'slam';
              const isCrystalShell =
                ((t.kind === 'armored' || t.kind === 'warhammer') && !t.armorBroken) ||
                (t.kind === 'female' && t.state === 'crystal_guard' && !t.armorBroken);
              if (isCrystalShell && canBreakArmor) {
                t.armorBroken = true;
                if (netClient.isCoopActive()) {
                  netClient.sendCombat({ kind: 'armor_break', titanId: t.id });
                }
                spawnDamagePopup(
                  t.torsoWorld,
                  t.kind === 'armored' ? 'ARMOR SHATTERED!' : 'CRYSTAL SHATTERED!',
                  t.kind === 'armored' ? '#FFE08A' : '#B8ECFF',
                );
              }
              const armorMult = isCrystalShell && !t.armorBroken ? 0.35 : 1.0;
              const dmg = Math.round(baseDmg * armorMult);
              t.hp = Math.max(0, t.hp - dmg);
              t.regenCooldown = 4.4;
              if (t.kind !== 'colossal') {
                const inv = 1 / Math.max(dist, 0.001);
                const push = act === 'slam' ? 14 : act === 'charged_punch' ? 18 : act === 'roar' ? 10 : 7;
                t.position.x += (t.position.x - playerRuntime.position.x) * inv * push;
                t.position.z += (t.position.z - playerRuntime.position.z) * inv * push;
                t.state = 'staggered';
                t.stateTimer = 0;
              }
              spawnDamagePopup(
                t.torsoWorld,
                `${dmg}`,
                act === 'roar' ? '#4DFF9B' : act === 'charged_punch' ? '#FFE08A' : '#FFB266',
                act === 'roar' ? 'ROAR!' : act === 'slam' ? 'SLAM!' : act === 'charged_punch' ? 'HOOK!' : 'PUNCH!',
              );
              if (t.hp <= 0) {
                t.state = 'dying';
                t.stateTimer = 0;
                t.deathProgress = 0;
                store.addKill(TITAN_SPECS[t.kind].scoreValue, true);
                soundEngine.playNapeKill();
                triggerSteamBurst(t.torsoWorld, t.height * 0.45, 18);
                playerRuntime.shifterTimer = Math.min(28, playerRuntime.shifterTimer + 2.5);
                playerRuntime.killFlash = 0.85;
              }
            }
            if (hitCount > 0 && act !== 'roar') {
              playerRuntime.hitstopTimer = COMBAT_CONFIG.hitstopDuration;
            }
          }
        }
        if (playerRuntime.titanActionTimer === 0) {
          playerRuntime.titanAction = 'idle';
          playerRuntime.titanHitApplied = false;
        }
      }

      // Queue Attack Titan brawler inputs (overrides Scout blade/spear/ally/flare keys cleanly!)
      if (playerRuntime.titanAction === 'idle') {
        if (inputState.slashJustPressed && playerRuntime.titanStamina >= 18) {
          inputState.slashJustPressed = false;
          playerRuntime.titanStamina -= 18;
          playerRuntime.titanPunchSide = playerRuntime.titanPunchSide === 1 ? -1 : 1;
          playerRuntime.titanAction = 'jab';
          playerRuntime.titanActionDuration = 0.42;
          playerRuntime.titanActionTimer = 0.42;
          playerRuntime.titanHitApplied = false;
          playerRuntime.slashTimer = 0.25;
        } else if (inputState.buddyJustPressed && playerRuntime.titanStamina >= 38) {
          inputState.buddyJustPressed = false;
          playerRuntime.titanStamina -= 38;
          playerRuntime.titanAction = 'charged_punch';
          playerRuntime.titanActionDuration = 0.78;
          playerRuntime.titanActionTimer = 0.78;
          playerRuntime.titanHitApplied = false;
          triggerSteamBurst(playerRuntime.chestPosition, 3.2, 8);
        } else if (inputState.spearJustPressed && playerRuntime.titanStamina >= 32) {
          inputState.spearJustPressed = false;
          playerRuntime.titanStamina -= 32;
          playerRuntime.titanAction = 'slam';
          playerRuntime.titanActionDuration = 0.76;
          playerRuntime.titanActionTimer = 0.76;
          playerRuntime.titanHitApplied = false;
        } else if (inputState.flareJustPressed && playerRuntime.titanStamina >= 28 && playerRuntime.titanRoarCooldown <= 0) {
          inputState.flareJustPressed = false;
          playerRuntime.titanStamina -= 28;
          playerRuntime.titanRoarCooldown = 6.0;
          playerRuntime.titanAction = 'roar';
          playerRuntime.titanActionDuration = 0.85;
          playerRuntime.titanActionTimer = 0.85;
          playerRuntime.titanHitApplied = false;
        }
      }
      // Consume queued Scout keys so they don't fire simultaneously
      inputState.slashJustPressed = false;
      inputState.spearJustPressed = false;
      inputState.flareJustPressed = false;
      inputState.buddyJustPressed = false;

      if (playerRuntime.shifterTimer <= 0) {
        playerRuntime.shifterActive = false;
        playerRuntime.shifterRage = store.mode === 'freeroam' ? 100 : 0;
        playerRuntime.titanAction = 'idle';
        playerRuntime.titanActionTimer = 0;
        triggerSteamBurst(playerRuntime.position, 6.5, 20);
        store.setShifterHud(playerRuntime.shifterRage, false, 100);
      } else {
        store.setShifterHud((playerRuntime.shifterTimer / 28) * 100, true, playerRuntime.titanStamina);
      }
    }
    if (inputState.shifterJustPressed) {
      inputState.shifterJustPressed = false;
      if (!playerRuntime.shifterActive && playerRuntime.shifterRage >= 100) {
        const mh = getMountedHorse();
        if (mh) {
          mh.mounted = false;
          mh.position.set(playerRuntime.position.x, 0, playerRuntime.position.z);
        }
        playerRuntime.shifterActive = true;
        playerRuntime.shifterTimer = 28.0;
        playerRuntime.shifterBoltTimer = 0.55;
        playerRuntime.titanStamina = 100;
        playerRuntime.titanAction = 'roar';
        playerRuntime.titanActionDuration = 0.72;
        playerRuntime.titanActionTimer = 0.72;
        playerRuntime.titanHitApplied = true;
        playerRuntime.onHorse = false;
        store.setHorseHud(false, 100, 100, null);
        store.setShifterHud(100, true, 100);
        releaseHook(playerRuntime.hooks.left);
        releaseHook(playerRuntime.hooks.right);
        soundEngine.playTitanRoar(1.0, playerRuntime.position);
        soundEngine.playNapeKill();
        triggerSteamBurst(playerRuntime.position, 8.0, 24);
        triggerDebrisBurst(playerRuntime.position.clone().setY(1.0), 20, 16, 0.65, ['#FFE08A', '#7C776E', '#5E5850']);
        playerRuntime.cameraShake = 1.85;
      } else if (playerRuntime.shifterActive) {
        // Voluntary early de-transform [T] back into Scout!
        playerRuntime.shifterActive = false;
        playerRuntime.titanAction = 'idle';
        playerRuntime.titanActionTimer = 0;
        playerRuntime.shifterRage = store.mode === 'freeroam' ? 100 : Math.min(80, Math.round((playerRuntime.shifterTimer / 28) * 100));
        triggerSteamBurst(playerRuntime.position, 6.0, 16);
        store.setShifterHud(playerRuntime.shifterRage, false, 100);
      }
    }

    // ── Active Titan Grab + Escape QTE! ──
    if (playerRuntime.grabbedByTitanId !== null) {
      const grabber = liveTitans.find((ti) => ti.id === playerRuntime.grabbedByTitanId);
      if (!grabber || grabber.state === 'dead' || grabber.state === 'dying') {
        playerRuntime.grabbedByTitanId = null;
        store.setGrabState(false, 0);
      } else {
        // Lift player into Titan's grinning jaws
        const sinY = Math.sin(grabber.yaw);
        const cosY = Math.cos(grabber.yaw);
        const holdX = grabber.position.x + sinY * grabber.height * 0.28;
        const holdY = grabber.position.y + grabber.height * 0.78;
        const holdZ = grabber.position.z + cosY * grabber.height * 0.28;
        rb.setTranslation({ x: holdX, y: holdY, z: holdZ }, true);
        rb.setLinvel({ x: 0, y: 0, z: 0 }, true);
        playerRuntime.position.set(holdX, holdY, holdZ);
        playerRuntime.chestPosition.set(holdX, holdY + PHYSICS_CONFIG.playerChestOffsetY, holdZ);

        playerRuntime.grabTimer -= dt;
        if (inputState.jumpJustPressed || inputState.slashJustPressed) {
          inputState.jumpJustPressed = false;
          inputState.slashJustPressed = false;
          playerRuntime.grabProgress += 28;
          playerRuntime.bladeDurability = Math.max(0, playerRuntime.bladeDurability - 6);
          soundEngine.playBladeSlash();
          triggerSparkBurst(playerRuntime.chestPosition, new THREE.Vector3(0, 1, 0), '#FFE08A');
        }
        store.setGrabState(true, Math.min(100, playerRuntime.grabProgress));

        if (playerRuntime.grabProgress >= 100) {
          // Escaped! Slice fingers & launch away!
          playerRuntime.grabbedByTitanId = null;
          playerRuntime.invulnTimer = 1.4;
          grabber.state = 'staggered';
          grabber.stateTimer = 0;
          rb.setLinvel({ x: sinY * 18, y: 18, z: cosY * 18 }, true);
          spawnDamagePopup(grabber.eyesWorld, 'ESCAPED!', '#8CE2F2');
          store.setGrabState(false, 0);
        } else if (playerRuntime.grabTimer <= 0) {
          // Bite execution damage!
          playerRuntime.grabbedByTitanId = null;
          store.setGrabState(false, 0);
          applyPlayerDamage(48, sinY, cosY, 15, true);
          soundEngine.playPlayerDamage();
        }
        return;
      }
    }

    // Brief hitstop freeze-frame on high-speed nape kills for maximum slash impact!
    if (playerRuntime.hitstopTimer > 0) {
      playerRuntime.hitstopTimer = Math.max(0, playerRuntime.hitstopTimer - dt);
      rb.setLinvel({ x: 0, y: 0, z: 0 }, true);
      return;
    }

    // Decay combat & survival timers
    playerRuntime.invulnTimer = Math.max(0, playerRuntime.invulnTimer - dt);
    playerRuntime.damageFlash = Math.max(0, playerRuntime.damageFlash - dt * 2.4);
    playerRuntime.killFlash = Math.max(0, playerRuntime.killFlash - dt * 2.8);
    playerRuntime.slashTimer = Math.max(0, playerRuntime.slashTimer - dt);
    playerRuntime.slashCooldown = Math.max(0, playerRuntime.slashCooldown - dt);
    playerRuntime.cannonCooldown = Math.max(0, playerRuntime.cannonCooldown - dt);
    playerRuntime.comboTimer = Math.max(0, playerRuntime.comboTimer - dt);
    if (playerRuntime.reloadTimer > 0) {
      playerRuntime.reloadTimer = Math.max(0, playerRuntime.reloadTimer - dt);
      if (playerRuntime.reloadTimer === 0 && playerRuntime.spareBlades > 0) {
        playerRuntime.spareBlades -= 1;
        playerRuntime.bladeDurability = COMBAT_CONFIG.maxBladeDurability;
        store.setSpareBlades(playerRuntime.spareBlades);
      }
    }

    const rawPos = rb.translation();
    const rawVel = rb.linvel();
    _pos.set(rawPos.x, rawPos.y, rawPos.z);
    _vel.set(rawVel.x, rawVel.y, rawVel.z);

    // Apply Titan swipe knockback if hit since last frame
    if (playerRuntime.pendingKnockback.lengthSq() > 0.01) {
      _vel.copy(playerRuntime.pendingKnockback);
      playerRuntime.pendingKnockback.set(0, 0, 0);
      releaseHook(playerRuntime.hooks.left);
      releaseHook(playerRuntime.hooks.right);
      rb.setLinvel({ x: _vel.x, y: _vel.y, z: _vel.z }, true);
    }

    // Fall safety reset
    if (_pos.y < WORLD_CONFIG.fallResetY) {
      rb.setTranslation(
        {
          x: WORLD_CONFIG.spawnPosition[0],
          y: WORLD_CONFIG.spawnPosition[1],
          z: WORLD_CONFIG.spawnPosition[2],
        },
        true,
      );
      rb.setLinvel({ x: 0, y: 0, z: 0 }, true);
      releaseHook(playerRuntime.hooks.left);
      releaseHook(playerRuntime.hooks.right);
      playerRuntime.gas = ODM_CONFIG.maxGas;
      return;
    }

    playerRuntime.position.copy(_pos);
    playerRuntime.chestPosition.set(_pos.x, _pos.y + PHYSICS_CONFIG.playerChestOffsetY, _pos.z);
    soundEngine.setListener(_pos.x, _pos.y, _pos.z, playerRuntime.yaw);

    const playerCollider = rb.collider(0);

    // 1. Ground check via downward raycast
    const downRay = new rapier.Ray(
      { x: _pos.x, y: _pos.y - 0.1, z: _pos.z },
      { x: 0, y: -1, z: 0 },
    );
    const groundHit = world.castRay(
      downRay,
      PHYSICS_CONFIG.groundCheckDist,
      true,
      QueryFilterFlags.EXCLUDE_DYNAMIC,
      undefined,
      playerCollider ?? undefined,
    );
    const isGrounded = groundHit !== null && _vel.y < 3.5;

    // Detect landing transition for audio thud, micro-shake, dip & heavy fall damage
    if (isGrounded && !wasGrounded.current && prevVy.current < -4.5) {
      const impact = Math.abs(prevVy.current);
      soundEngine.playLanding(impact);
      playerRuntime.cameraShake = Math.max(playerRuntime.cameraShake, Math.min(0.45, impact * 0.018));
      playerRuntime.landingDip = Math.min(1, impact * 0.042);
      landingTimer.current = 0.2;
      if (impact > COMBAT_CONFIG.fallDamageThresholdSpeed) {
        const dmg = Math.round((impact - COMBAT_CONFIG.fallDamageThresholdSpeed) * 1.8);
        if (dmg > 0) {
          const hit = applyPlayerDamage(dmg);
          if (hit) soundEngine.playPlayerDamage();
        }
      }
    }
    if (landingTimer.current > 0) {
      landingTimer.current = Math.max(0, landingTimer.current - dt);
    }
    wasGrounded.current = isGrounded;
    prevVy.current = _vel.y;

    playerRuntime.grounded = isGrounded;
    playerRuntime.altitude = Math.max(0, _pos.y - 0.9);

    if (isGrounded) {
      coyoteTimer.current = PHYSICS_CONFIG.coyoteTime;
      wallRunActive.current = false;
      wallRunTimer.current = 0;
      playerRuntime.wallRunSide = 0;
    } else {
      coyoteTimer.current = Math.max(0, coyoteTimer.current - dt);
    }
    if (wallRunCooldown.current > 0) {
      wallRunCooldown.current = Math.max(0, wallRunCooldown.current - dt);
    }

    // ── Active Collision-Aware Ledge Vault / Mantle Arc ──
    if (activeVault.current) {
      const v = activeVault.current;
      v.elapsed += dt;
      const t = Math.min(1, v.elapsed / v.duration);
      const ease = 1 - (1 - t) * (1 - t);
      const nx = THREE.MathUtils.lerp(v.startPos.x, v.endPos.x, ease);
      const nz = THREE.MathUtils.lerp(v.startPos.z, v.endPos.z, ease);
      // Smooth parabolic arc peaking above the obstacle lip
      const baseY = THREE.MathUtils.lerp(v.startPos.y, v.endPos.y, ease);
      const arcBoost = Math.sin(t * Math.PI) * Math.max(0.25, v.apexY - Math.max(v.startPos.y, v.endPos.y));
      const ny = baseY + arcBoost;

      rb.setTranslation({ x: nx, y: ny, z: nz }, true);
      rb.setLinvel({ x: 0, y: 0, z: 0 }, true);
      playerRuntime.position.set(nx, ny, nz);
      playerRuntime.chestPosition.set(nx, ny + PHYSICS_CONFIG.playerChestOffsetY, nz);
      playerRuntime.traversalState = 'vaulting';
      playerRuntime.boosting = false;

      if (t >= 1) {
        activeVault.current = null;
        landingTimer.current = 0.14;
      }
      return;
    }

    // 2. Compute camera aim vectors & aim-assisted reticle target lock
    camera.getWorldDirection(_camForward);
    computeAimDirection(playerRuntime.yaw, playerRuntime.pitch, _aimDir);
    _rightAxis.crossVectors(_camForward, _worldUp).normalize();
    _upAxis.crossVectors(_rightAxis, _camForward).normalize();

    // Start raycast near the camera forward line so aiming matches center crosshair precisely
    _rayOrigin.copy(camera.position);
    const toPlayerDist = _rayOrigin.distanceTo(playerRuntime.chestPosition);
    _rayOrigin.addScaledVector(_camForward, Math.max(0, toPlayerDist * 0.35));

    const aimTarget = castAimAssistedGrappleRay(
      world,
      rapier.Ray,
      _rayOrigin,
      _camForward,
      _rightAxis,
      _upAxis,
      ODM_CONFIG.maxGrappleDistance,
      playerCollider ?? undefined,
    );

    // Also reject points strictly behind the player chest
    const targetAhead =
      aimTarget.hit && aimTarget.point.distanceTo(playerRuntime.chestPosition) >= 2.2;
    playerRuntime.aimInRange = targetAhead;
    playerRuntime.aimOnTitan = targetAhead && aimTarget.titanId !== null;
    playerRuntime.aimOnNape = targetAhead && aimTarget.onNape;
    playerRuntime.aimDistance = targetAhead
      ? playerRuntime.chestPosition.distanceTo(aimTarget.point)
      : 0;
    if (targetAhead) {
      playerRuntime.aimHitPoint.copy(aimTarget.point);
    }

    // 3. Process Left / Right grappling hook attach & release queues independently (disabled in Attack Titan form!)
    if (playerRuntime.shifterActive) {
      inputState.leftHookQueued = false;
      inputState.rightHookQueued = false;
    }
    if (inputState.leftHookQueued) {
      inputState.leftHookQueued = false;
      if (targetAhead) {
        attachHook(
          playerRuntime.hooks.left,
          aimTarget.point,
          aimTarget.normal,
          playerRuntime.chestPosition,
          aimTarget.titanId,
        );
        soundEngine.playHookLaunch();
        soundEngine.playAnchorImpact();
        triggerSparkBurst(aimTarget.point, aimTarget.normal, aimTarget.titanId ? '#FF7A52' : aimTarget.label === 'TREE' ? '#A67A4B' : '#E8DFCA');
        triggerSteamBurst(aimTarget.point, aimTarget.titanId ? 1.1 : 0.75, aimTarget.titanId ? 3 : 2);
        playerRuntime.cameraShake = Math.max(playerRuntime.cameraShake, 0.22);
      }
    }
    if (inputState.rightHookQueued) {
      inputState.rightHookQueued = false;
      if (targetAhead) {
        attachHook(
          playerRuntime.hooks.right,
          aimTarget.point,
          aimTarget.normal,
          playerRuntime.chestPosition,
          aimTarget.titanId,
        );
        soundEngine.playHookLaunch();
        soundEngine.playAnchorImpact();
        triggerSparkBurst(aimTarget.point, aimTarget.normal, aimTarget.titanId ? '#FF7A52' : aimTarget.label === 'TREE' ? '#A67A4B' : '#FFE08A');
        triggerSteamBurst(aimTarget.point, aimTarget.titanId ? 1.1 : 0.75, aimTarget.titanId ? 3 : 2);
        playerRuntime.cameraShake = Math.max(playerRuntime.cameraShake, 0.22);
      }
    }

    // 3b. Manual Blade Reload (Q)
    if (inputState.reloadJustPressed) {
      inputState.reloadJustPressed = false;
      if (
        playerRuntime.reloadTimer <= 0 &&
        playerRuntime.spareBlades > 0 &&
        playerRuntime.bladeDurability < COMBAT_CONFIG.maxBladeDurability
      ) {
        playerRuntime.reloadTimer = COMBAT_CONFIG.reloadDuration;
        soundEngine.playBladeReload();
      }
    }

    // 3c. ODM Blade Slash Combat (F) — Loadout stats, Armored plate deflection, 4-zone dismemberment & Trick Bonuses!
    const loadoutSpec = LOADOUTS[store.loadout];
    if (inputState.slashJustPressed) {
      inputState.slashJustPressed = false;
      if (playerRuntime.slashCooldown <= 0 && playerRuntime.reloadTimer <= 0) {
        if (playerRuntime.bladeDurability <= 0 && playerRuntime.spareBlades > 0) {
          playerRuntime.reloadTimer = COMBAT_CONFIG.reloadDuration;
          soundEngine.playBladeReload();
        } else {
          playerRuntime.slashTimer = COMBAT_CONFIG.slashDuration;
          playerRuntime.slashCooldown = loadoutSpec.slashCooldown;
          const prevDur = playerRuntime.bladeDurability;
          playerRuntime.bladeDurability = Math.max(
            0,
            playerRuntime.bladeDurability - COMBAT_CONFIG.bladeCostPerSlash,
          );
          soundEngine.playBladeSlash();

          // 3-Segment Box-Cutter Snap-Blade feedback when crossing 66% / 33% / 0%
          const prevSeg = Math.ceil(prevDur / 33.4);
          const nextSeg = Math.ceil(playerRuntime.bladeDurability / 33.4);
          if (nextSeg < prevSeg && !playerRuntime.shifterActive) {
            soundEngine.playBladeSnap();
            triggerSparkBurst(playerRuntime.chestPosition, new THREE.Vector3(0, 1, 0), '#FFE8A0');
            spawnDamagePopup(
              playerRuntime.chestPosition.clone().add(new THREE.Vector3(0, 1.4, 0)),
              nextSeg <= 0 ? 'BLADE BROKEN! [Q]' : `SNAP! ${nextSeg}/3`,
              nextSeg <= 0 ? '#FF5A4E' : '#FFE08A',
            );
          }

          if (!isGrounded && playerRuntime.gas >= 6) {
            _vel.addScaledVector(_camForward, 8.5);
            rb.setLinvel({ x: _vel.x, y: _vel.y, z: _vel.z }, true);
          }

          const dullFactor = playerRuntime.bladeDurability < 25 ? 0.32 : 1.0;
          const speedKmh = playerRuntime.speed * 3.6;

          // Levi-Style Titan-Orbit Spin Slash when hooked to a Titan & strafing at speed!
          const hookedToTitan =
            playerRuntime.hooks.left.attachedTitanId !== null ||
            playerRuntime.hooks.right.attachedTitanId !== null;
          const strafing = inputState.left || inputState.right || Math.abs(inputState.touchAxisX) > 0.3;
          const isSpinSlash = !playerRuntime.shifterActive && hookedToTitan && strafing && speedKmh >= 48;
          if (isSpinSlash) {
            playerRuntime.spinSlashTimer = 0.36;
            triggerSteamBurst(playerRuntime.chestPosition, 1.4, 4);
            soundEngine.playGasBurst();
          }
          const spinMult = isSpinSlash ? 1.35 : 1.0;
          const speedMult = playerRuntime.shifterActive ? 1.45 : speedKmh < 32 ? 0.62 : 1.0;
          const rawDmg = Math.round((120 + speedKmh * loadoutSpec.speedDamageScale) * dullFactor * speedMult * spinMult);
          const isCrit = (speedKmh >= 75 || isSpinSlash) && dullFactor >= 1.0;

          let hitAny = false;
          for (const t of liveTitans) {
            if (t.state === 'dead' || t.state === 'dying') continue;
            const range = t.kind === 'colossal' ? COMBAT_CONFIG.slashRange + 3.5 : COMBAT_CONFIG.slashRange;
            const dNape = playerRuntime.chestPosition.distanceTo(t.napeWorld);
            const dEyes = playerRuntime.chestPosition.distanceTo(t.eyesWorld);
            const dAnkles = playerRuntime.chestPosition.distanceTo(t.anklesWorld);
            const dTorso = playerRuntime.chestPosition.distanceTo(t.torsoWorld);

            // Check horizontal approach angle: canon nape cuts require swinging BEHIND the Titan (not straight at its face!)
            const vx = playerRuntime.chestPosition.x - t.position.x;
            const vz = playerRuntime.chestPosition.z - t.position.z;
            const vLen = Math.hypot(vx, vz) || 1;
            const frontDot = (vx * Math.sin(t.yaw) + vz * Math.cos(t.yaw)) / vLen;
            const isVulnerable =
              t.blindTimer > 0 || t.crippleTimer > 0 || t.state === 'staggered' || t.state === 'exposed';
            const canHitNape =
              playerRuntime.shifterActive ||
              t.kind === 'colossal' ||
              isVulnerable ||
              frontDot <= 0.35;

            if (dNape <= t.napeRadius + range && canHitNape) {
              hitAny = true;
              // Armored Titan, War Hammer crystal shell & Female crystal_guard deflect blades until broken by Thunder Spears!
              const crystalGuarded =
                (t.kind === 'armored' && !t.armorBroken) ||
                (t.kind === 'warhammer' && !t.armorBroken) ||
                (t.kind === 'female' && t.state === 'crystal_guard' && !t.armorBroken);
              if (crystalGuarded) {
                const chip = Math.round(rawDmg * 0.22);
                t.hp = Math.max(0, t.hp - chip);
                t.regenCooldown = 3.8;
                spawnDamagePopup(
                  t.napeWorld,
                  `${chip}`,
                  t.kind === 'armored' ? '#CFC7B8' : '#B8ECFF',
                  t.kind === 'armored' ? 'ARMOR! [USE V]' : 'CRYSTAL! [USE V]',
                );
                soundEngine.playAnchorImpact();
                triggerSparkBurst(t.napeWorld, new THREE.Vector3(0, 1, 0), t.kind === 'armored' ? '#FFE8A0' : '#B8ECFF');
                playerRuntime.bladeDurability = Math.max(0, playerRuntime.bladeDurability - 16);
                break;
              }
              const isRearClean =
                playerRuntime.shifterActive || t.kind === 'colossal' || isVulnerable || frontDot <= -0.15;
              const angleMult = isRearClean ? 1.0 : 0.55;
              const appliedCrit = isCrit && isRearClean;
              const dmg = Math.round(
                (appliedCrit ? rawDmg * loadoutSpec.critMultiplier : rawDmg) * angleMult,
              );
              t.hp = Math.max(0, t.hp - dmg);
              t.regenCooldown = 3.8;
              if (netClient.isCoopActive()) {
                netClient.sendCombat({ kind: 'slash_hit', titanId: t.id, zone: 'nape', dmg, crit: appliedCrit });
                // Co-op Rescue: slashing a Titan holding a teammate frees them!
                for (const [peerId, rec] of netRuntime.remotePlayers) {
                  if (rec.state.gr === t.id) {
                    netClient.sendCombat({ kind: 'rescue', targetId: peerId, titanId: t.id });
                  }
                }
              }
              if (!isRearClean) {
                playerRuntime.bladeDurability = Math.max(0, playerRuntime.bladeDurability - 10);
              }
              const trickTag =
                !isRearClean
                  ? 'GLANCING!'
                  : isSpinSlash
                    ? 'SPIN SLASH!'
                    : speedKmh < 32 && !playerRuntime.shifterActive
                    ? 'WEAK CUT!'
                    : wallRunActive.current
                      ? 'WALL-RUN KILL!'
                      : _pos.z > 430
                        ? 'FOREST SLING!'
                        : t.blindTimer > 0
                          ? 'BLIND EXEC!'
                          : appliedCrit
                            ? 'CRIT!'
                            : t.kind === 'colossal' && t.hp > 0
                              ? 'NAPE CUT'
                              : t.hp > 0
                                ? `${Math.round((t.hp / t.maxHp) * 100)}% HP`
                                : undefined;
              spawnDamagePopup(
                t.napeWorld,
                `${dmg}`,
                appliedCrit ? '#FFE08A' : isRearClean ? '#FFF4DC' : '#CFC7B8',
                trickTag,
              );
              triggerSparkBurst(t.napeWorld, new THREE.Vector3(0, 1, 0), appliedCrit ? '#FFE08A' : '#FFF0C8');
              triggerSteamBurst(t.napeWorld, t.height * 0.28, t.kind === 'colossal' ? 16 : 12);

              if (t.hp <= 0) {
                t.state = 'dying';
                t.stateTimer = 0;
                t.deathProgress = 0;
                store.addKill(TITAN_SPECS[t.kind].scoreValue + Math.round(speedKmh * 8), appliedCrit);
                if (netClient.isCoopActive()) {
                  netClient.updateMeta({ kills: useGameStore.getState().kills });
                }
                soundEngine.playNapeKill();
                playerRuntime.cameraShake = Math.max(playerRuntime.cameraShake, 0.9);
                playerRuntime.killFlash = 1.0;
                playerRuntime.hitstopTimer = COMBAT_CONFIG.hitstopDuration;
                playerRuntime.gas = Math.min(playerRuntime.maxGas, playerRuntime.gas + 6);
                gasBurstRef.current.gas = playerRuntime.gas;
                if (!playerRuntime.shifterActive) {
                  playerRuntime.shifterRage = Math.min(100, playerRuntime.shifterRage + (appliedCrit ? 32 : 22));
                  store.setShifterHud(playerRuntime.shifterRage, false);
                }
              } else {
                soundEngine.playAnchorImpact();
                playerRuntime.cameraShake = Math.max(playerRuntime.cameraShake, 0.45);
                if (t.kind !== 'colossal' && isRearClean && speedKmh >= 42) {
                  t.state = 'staggered';
                  t.stateTimer = 0;
                }
              }
              break;
            } else if (t.kind !== 'colossal' && dEyes <= t.height * 0.12 + range * 0.9) {
              t.blindTimer = 2.8;
              t.state = 'blinded';
              t.stateTimer = 0;
              hitAny = true;
              if (netClient.isCoopActive()) {
                netClient.sendCombat({ kind: 'slash_hit', titanId: t.id, zone: 'eyes', dmg: 0 });
              }
              spawnDamagePopup(t.eyesWorld, 'BLINDED', '#8CE2F2');
              triggerSparkBurst(t.eyesWorld, new THREE.Vector3(0, 1, 0), '#8CE2F2');
              triggerSteamBurst(t.eyesWorld, t.height * 0.22, 8);
              break;
            } else if (t.kind !== 'colossal' && dAnkles <= t.radius + range * 0.9 && _pos.y < 6.0) {
              t.crippleTimer = 3.6;
              t.state = 'crippled';
              t.stateTimer = 0;
              hitAny = true;
              if (netClient.isCoopActive()) {
                netClient.sendCombat({ kind: 'slash_hit', titanId: t.id, zone: 'ankles', dmg: 0 });
              }
              spawnDamagePopup(t.anklesWorld, 'CRIPPLED', '#FFD08A');
              triggerSparkBurst(t.anklesWorld, new THREE.Vector3(0, 1, 0), '#FFD08A');
              triggerSteamBurst(t.anklesWorld, t.height * 0.18, 7);
              break;
            } else if (dTorso <= t.height * 0.28 + range * 0.85) {
              if (t.kind === 'armored' && !t.armorBroken) {
                spawnDamagePopup(t.torsoWorld, 'CLANG!', '#CFC7B8', 'HARDENED');
                soundEngine.playAnchorImpact();
                triggerSparkBurst(t.torsoWorld, new THREE.Vector3(0, 1, 0), '#FFE8A0');
              } else {
                if (t.kind !== 'colossal') {
                  t.state = 'staggered';
                  t.stateTimer = 0;
                }
                spawnDamagePopup(t.torsoWorld, `${Math.round(rawDmg * 0.2)}`, '#D8CFC0', 'STAGGER');
                triggerSparkBurst(t.torsoWorld, new THREE.Vector3(0, 1, 0), '#E6C6A8');
                triggerSteamBurst(t.torsoWorld, t.height * 0.2, 6);
              }
              hitAny = true;
              playerRuntime.cameraShake = Math.max(playerRuntime.cameraShake, 0.35);
              break;
            }
          }

          if (hitAny) {
            playerRuntime.bladeDurability = Math.max(
              0,
              playerRuntime.bladeDurability - COMBAT_CONFIG.bladeCostPerHit,
            );
          }
        }
      }
    }

    // 3c-2. Signal Flare (G) — cycles Red / Green / Black smoke flare!
    if (inputState.flareJustPressed) {
      inputState.flareJustPressed = false;
      const color = store.cycleFlareColor();
      const fOrigin = playerRuntime.chestPosition.clone().addScaledVector(_camForward, 1.5);
      playerRuntime.projectileQueue.push({
        kind: 'flare',
        origin: fOrigin,
        direction: _camForward.clone(),
        flareColor: color,
      });
      if (netClient.isCoopActive()) {
        netClient.sendCombat({
          kind: 'flare_fire',
          origin: [fOrigin.x, fOrigin.y, fOrigin.z],
          dir: [_camForward.x, _camForward.y, _camForward.z],
          color,
        });
      }
      soundEngine.playHookLaunch();
      playerRuntime.flareCommand = { color, expiresAt: performance.now() / 1000 + 12 };
      spawnDamagePopup(
        playerRuntime.chestPosition.clone().add(new THREE.Vector3(0, 1.8, 0)),
        color === 'green' ? 'GREEN: FLANK!' : color === 'black' ? 'BLACK: BOSS!' : 'RED: RALLY!',
        color === 'green' ? '#4AD67D' : color === 'black' ? '#FFE08A' : '#E0483E',
      );
    }

    // 3c-3. Thunder Spear (V) — explosive anti-Titan rocket!
    if (inputState.spearJustPressed) {
      inputState.spearJustPressed = false;
      if (playerRuntime.thunderSpears > 0) {
        playerRuntime.thunderSpears -= 1;
        store.setThunderSpears(playerRuntime.thunderSpears);
        const sOrigin = playerRuntime.chestPosition.clone().addScaledVector(_camForward, 1.8);
        playerRuntime.projectileQueue.push({
          kind: 'spear',
          origin: sOrigin,
          direction: _camForward.clone(),
        });
        if (netClient.isCoopActive()) {
          netClient.sendCombat({
            kind: 'spear_fire',
            origin: [sOrigin.x, sOrigin.y, sOrigin.z],
            dir: [_camForward.x, _camForward.y, _camForward.z],
          });
        }
        soundEngine.playGasBurst();
        playerRuntime.cameraShake = Math.max(playerRuntime.cameraShake, 0.35);
      }
    }

    // 3d. Supply Depot Proximity Refill (HP + Gas + Blades while holding E!)
    let nearDepot: string | null = null;
    for (const st of CITY_LAYOUT.supplyStations) {
      const d = Math.hypot(_pos.x - st.x, _pos.z - st.z);
      if (d <= COMBAT_CONFIG.refillRadius && _pos.y < 10) {
        nearDepot = st.name;
        if (inputState.refillHeld) {
          const prevHp = playerRuntime.health;
          const prevGas = playerRuntime.gas;
          const prevSpare = playerRuntime.spareBlades;
          playerRuntime.health = Math.min(
            playerRuntime.maxHealth,
            playerRuntime.health + COMBAT_CONFIG.refillHealPerSec * dt,
          );
          playerRuntime.gas = Math.min(playerRuntime.maxGas, playerRuntime.gas + 75 * dt);
          gasBurstRef.current.gas = playerRuntime.gas;
          playerRuntime.gasExhausted = false;
          playerRuntime.bladeDurability = COMBAT_CONFIG.maxBladeDurability;
          playerRuntime.spareBlades = loadoutSpec.spareBlades;
          playerRuntime.thunderSpears = loadoutSpec.thunderSpears;
          store.setHealth(playerRuntime.health);
          store.setSpareBlades(loadoutSpec.spareBlades);
          store.setThunderSpears(loadoutSpec.thunderSpears);
          if (
            prevSpare < loadoutSpec.spareBlades ||
            (prevGas < playerRuntime.maxGas - 5 && playerRuntime.gas >= playerRuntime.maxGas - 1) ||
            (prevHp < playerRuntime.maxHealth - 5 && playerRuntime.health >= playerRuntime.maxHealth - 1)
          ) {
            soundEngine.playRefillChime();
          }
        }
        break;
      }
    }
    store.setNearDepotName(nearDepot);

    // 3e. Player-Fired Wall-Top Cannons on the 50m crest [E]! (Decoupled from sword cooldown!)
    let nearCannon = -1;
    if (_pos.y >= 46.5) {
      for (let ci = 0; ci < CITY_LAYOUT.cannons.length; ci++) {
        const cn = CITY_LAYOUT.cannons[ci];
        if (Math.hypot(_pos.x - cn.x, _pos.z - cn.z) < 9.5) {
          nearCannon = ci;
          if (inputState.refillHeld && playerRuntime.cannonCooldown <= 0) {
            playerRuntime.cannonCooldown = 1.15;
            const muzzle = new THREE.Vector3(cn.x, cn.y + 1.85, cn.z).addScaledVector(_camForward, 3.2);
            const cDir = _camForward.clone().normalize();
            playerRuntime.projectileQueue.push({
              kind: 'cannon',
              origin: muzzle,
              direction: cDir,
              speed: 122,
            });
            if (netClient.isCoopActive()) {
              netClient.sendCombat({
                kind: 'cannon_fire',
                origin: [muzzle.x, muzzle.y, muzzle.z],
                dir: [cDir.x, cDir.y, cDir.z],
              });
            }
            soundEngine.playGasBurst();
            soundEngine.playTitanStep(1.0, 2.2);
            triggerSteamBurst(muzzle, 3.6, 12);
            triggerSparkBurst(muzzle, _camForward.clone(), '#FFE08A');
            playerRuntime.cameraShake = Math.max(playerRuntime.cameraShake, 1.15);
          }
          break;
        }
      }
    }
    store.setNearCannonIdx(nearCannon);

    // Also allow pressing [E] right beside a downed Co-Op teammate to revive them!
    if (netClient.isCoopActive() && inputState.refillHeld && playerRuntime.slashCooldown <= 0) {
      for (const [peerId, rec] of netRuntime.remotePlayers) {
        if (!rec.state.dn) continue;
        const d = Math.hypot(_pos.x - rec.targetPos[0], _pos.z - rec.targetPos[2]);
        if (d < 7.0) {
          netClient.sendCombat({ kind: 'revive', targetId: peerId });
          playerRuntime.slashCooldown = 1.0;
          spawnDamagePopup(playerRuntime.chestPosition.clone().add(new THREE.Vector3(0, 1.5, 0)), 'REVIVED ALLY!', '#4DFF9B');
          soundEngine.playRefillChime();
          break;
        }
      }
    }

    // Also allow pressing [E] right beside a parked horse to mount it (when not at depot/cannon)
    if (nearHorse && !nearDepot && nearCannon < 0 && !playerRuntime.onHorse && inputState.refillHeld && !playerRuntime.shifterActive) {
      nearHorse.mounted = true;
      playerRuntime.onHorse = true;
      releaseHook(playerRuntime.hooks.left);
      releaseHook(playerRuntime.hooks.right);
      store.setHorseHud(true, nearHorse.hp, nearHorse.maxHp, null);
      soundEngine.playJump();
    }
    if (inputState.leftReleaseQueued) {
      inputState.leftReleaseQueued = false;
      if (playerRuntime.hooks.left.attached) soundEngine.playHookRelease();
      releaseHook(playerRuntime.hooks.left);
    }
    if (inputState.rightReleaseQueued) {
      inputState.rightReleaseQueued = false;
      if (playerRuntime.hooks.right.attached) soundEngine.playHookRelease();
      releaseHook(playerRuntime.hooks.right);
    }

    // Auto-detach if player somehow rockets beyond max cable range
    if (
      playerRuntime.hooks.left.attached &&
      playerRuntime.chestPosition.distanceTo(playerRuntime.hooks.left.anchor) >
        ODM_CONFIG.maxGrappleDistance + 12
    ) {
      releaseHook(playerRuntime.hooks.left);
    }
    if (
      playerRuntime.hooks.right.attached &&
      playerRuntime.chestPosition.distanceTo(playerRuntime.hooks.right.anchor) >
        ODM_CONFIG.maxGrappleDistance + 12
    ) {
      releaseHook(playerRuntime.hooks.right);
    }

    // 4. Camera-relative WASD + mobile virtual joystick wish direction
    const kbForward = (inputState.forward ? 1 : 0) - (inputState.backward ? 1 : 0);
    const kbRight = (inputState.right ? 1 : 0) - (inputState.left ? 1 : 0);
    const forwardIn = THREE.MathUtils.clamp(kbForward + inputState.touchAxisY, -1, 1);
    const rightIn = THREE.MathUtils.clamp(kbRight + inputState.touchAxisX, -1, 1);
    computeWishDirection(forwardIn, rightIn, playerRuntime.yaw, _wishDir);

    const anyHookAttached =
      playerRuntime.hooks.left.attached || playerRuntime.hooks.right.attached;
    playerRuntime.reeling = inputState.reel && anyHookAttached;
    playerRuntime.reelingOut = inputState.reelOut && anyHookAttached;

    // 4b. Check Ledge Vault / Mantle when pushing forward into a low obstacle or rooftop lip
    if (!anyHookAttached && _wishDir.lengthSq() > 0.2 && (inputState.jump || !isGrounded || inputState.reel)) {
      const vaultTarget = detectLedgeVault(world, rapier.Ray, _pos, _wishDir, playerCollider ?? undefined);
      if (vaultTarget) {
        activeVault.current = vaultTarget;
        wallRunActive.current = false;
        playerRuntime.wallRunSide = 0;
        inputState.jumpJustPressed = false;
        soundEngine.playVault();
        return;
      }
    }

    // 4c. Physics-driven Wall Running (left/right vertical walls, momentum preserving!)
    let currentWallHit = null;
    if (
      !isGrounded &&
      !anyHookAttached &&
      playerRuntime.altitude > 0.65 &&
      wallRunCooldown.current <= 0 &&
      Math.hypot(_vel.x, _vel.z) >= TRAVERSAL_CONFIG.wallMinHorizontalSpeed
    ) {
      currentWallHit = detectWallRun(
        world,
        rapier.Ray,
        _pos,
        _wishDir,
        _vel,
        playerRuntime.yaw,
        playerCollider ?? undefined,
      );
    }

    if (currentWallHit && wallRunTimer.current < TRAVERSAL_CONFIG.wallMaxDuration) {
      wallRunActive.current = true;
      wallRunTimer.current += dt;
      wallNormalRef.current.copy(currentWallHit.normal);
      playerRuntime.wallRunSide = currentWallHit.side;

      // Project & preserve momentum cleanly along the wall tangent
      const currentSpeed = Math.max(TRAVERSAL_CONFIG.wallSpeed, Math.hypot(_vel.x, _vel.z));
      const clampedSpeed = Math.min(currentSpeed, 24);
      _vel.x = THREE.MathUtils.lerp(_vel.x, currentWallHit.tangent.x * clampedSpeed, Math.min(1, dt * 10));
      _vel.z = THREE.MathUtils.lerp(_vel.z, currentWallHit.tangent.z * clampedSpeed, Math.min(1, dt * 10));
      // Strong gravity compensation for heroic fluid wall runs
      _vel.y = Math.max(_vel.y + (TRAVERSAL_CONFIG.wallGravity - PHYSICS_CONFIG.gravity) * dt, -1.8);
      if (_vel.y > 4.5) _vel.y = THREE.MathUtils.lerp(_vel.y, 1.5, dt * 4);
    } else if (wallRunActive.current) {
      wallRunActive.current = false;
      playerRuntime.wallRunSide = 0;
      wallRunCooldown.current = TRAVERSAL_CONFIG.wallCooldown;
    }

    // 5. Jump impulse (coyote time & wall-run kick-off) OR short directional airborne GAS BURST!
    let jumpedThisFrame = false;
    let burstRequested = false;
    if (inputState.jumpJustPressed) {
      inputState.jumpJustPressed = false;
      if (wallRunActive.current) {
        _vel.y = TRAVERSAL_CONFIG.wallJumpUp;
        _vel.addScaledVector(wallNormalRef.current, TRAVERSAL_CONFIG.wallJumpAway);
        wallRunActive.current = false;
        playerRuntime.wallRunSide = 0;
        wallRunCooldown.current = TRAVERSAL_CONFIG.wallCooldown;
        jumpedThisFrame = true;
        soundEngine.playJump();
        playerRuntime.cameraShake = Math.max(playerRuntime.cameraShake, 0.14);
      } else if (coyoteTimer.current > 0) {
        _vel.y = PHYSICS_CONFIG.jumpVelocity;
        coyoteTimer.current = 0;
        jumpedThisFrame = true;
        soundEngine.playJump();
      } else {
        // Explicit airborne Space press triggers a SHORT directional gas burst (NO sustained jetpack!)
        burstRequested = true;
      }
    }

    // 6. Apply locomotion (Horse Gallop / Attack Titan / Ground / Free Air / Wall Run / Swing)
    const mountedHorse = getMountedHorse();
    if (isGrounded && playerRuntime.onHorse && mountedHorse && !anyHookAttached && !jumpedThisFrame) {
      const horseSpeed = 28.5 * mountedHorse.speedBonus;
      _vel.x = THREE.MathUtils.lerp(_vel.x, _wishDir.x * horseSpeed, Math.min(1, dt * 6.5));
      _vel.z = THREE.MathUtils.lerp(_vel.z, _wishDir.z * horseSpeed, Math.min(1, dt * 6.5));
    } else if (isGrounded && playerRuntime.shifterActive && !jumpedThisFrame) {
      const shifterSpeed = 21.0;
      _vel.x = THREE.MathUtils.lerp(_vel.x, _wishDir.x * shifterSpeed, Math.min(1, dt * 8));
      _vel.z = THREE.MathUtils.lerp(_vel.z, _wishDir.z * shifterSpeed, Math.min(1, dt * 8));
    } else if (isGrounded && !anyHookAttached && !jumpedThisFrame) {
      applyGroundMovement(_vel, _wishDir, inputState.reel, dt);
    } else if (!anyHookAttached && !wallRunActive.current) {
      applyAirMovement(_vel, _wishDir, dt);
    }

    // Dismount horse seamlessly when firing a hook mid-gallop — horse stays parked there!
    if (playerRuntime.onHorse && anyHookAttached) {
      const mh = getMountedHorse();
      if (mh) {
        mh.mounted = false;
        mh.position.set(_pos.x, Math.max(0, _pos.y - 0.9), _pos.z);
        mh.yaw = playerRuntime.characterYaw;
      }
      playerRuntime.onHorse = false;
      store.setHorseHud(false, mh?.hp ?? 100, mh?.maxHp ?? 100, null);
    }

    // Canal water skim splash particles when flying fast (<2.5m) over the river!
    if (Math.abs(_pos.x) < WORLD_CONFIG.canalWidth * 0.5 && _pos.y < 2.8 && playerRuntime.horizontalSpeed > 9 && Math.random() < dt * 16) {
      triggerSteamBurst(new THREE.Vector3(_pos.x, 0.25, _pos.z), 0.75, 2);
    }

    // 7. Apply real physics-based ODM grappling solver (with Reel-Out slack + Hook Drive boost!)
    if (anyHookAttached) {
      const grappleRes = solveGrapplePhysics(
        playerRuntime.hooks,
        playerRuntime.chestPosition,
        _vel,
        inputState.reel,
        dt,
        _wishDir,
        inputState.reelOut,
      );
      _vel.add(grappleRes.velocityDelta);

      // Hook Drive boost (AoT 2 feel): extra snap when pressing Space while reeling onto a Titan!
      const hookedTitan =
        playerRuntime.hooks.left.attachedTitanId !== null ||
        playerRuntime.hooks.right.attachedTitanId !== null;
      if (burstRequested && hookedTitan && playerRuntime.gas >= ODM_CONFIG.burstGasCost) {
        const anchor =
          playerRuntime.hooks.left.attachedTitanId !== null
            ? playerRuntime.hooks.left.anchor
            : playerRuntime.hooks.right.anchor;
        const driveDir = anchor.clone().sub(playerRuntime.chestPosition).normalize();
        _vel.addScaledVector(driveDir, 18.0);
        _vel.y += 4.5;
      }
    }

    // 8. Short directional ODM gas burst (CANON finite Iceburst gas default; optional Arcade Gas Regen toggle!)
    const prevExhausted = playerRuntime.gasExhausted;
    const gasRes = solveGasBurst(
      gasBurstRef.current,
      burstRequested,
      isGrounded && !anyHookAttached,
      anyHookAttached,
      _camForward,
      _wishDir,
      _vel,
      dt,
      Boolean(store.modifiers.infiniteGas),
    );
    gasBurstRef.current = gasRes.state;
    playerRuntime.gas = gasRes.state.gas;
    playerRuntime.gasExhausted = gasRes.state.gas < ODM_CONFIG.burstGasCost;
    playerRuntime.boosting = gasRes.puffActive;

    if (burstRequested && !gasRes.fired && playerRuntime.gasExhausted) {
      soundEngine.playLowGasSputter();
      if (!prevExhausted) {
        spawnDamagePopup(
          playerRuntime.chestPosition.clone().add(new THREE.Vector3(0, 1.4, 0)),
          'LOW GAS! [DEPOT]',
          '#E09F3E',
        );
      }
    }

    if (gasRes.fired) {
      soundEngine.playGasBurst();
      playerRuntime.cameraShake = Math.max(playerRuntime.cameraShake, 0.12);
    }

    // 9. Enforce stability clamp & commit velocity back to Rapier
    clampVelocity(_vel);
    rb.setLinvel({ x: _vel.x, y: _vel.y, z: _vel.z }, true);

    playerRuntime.velocity.copy(_vel);
    playerRuntime.speed = _vel.length();
    playerRuntime.horizontalSpeed = Math.hypot(_vel.x, _vel.z);

    // Resolve deterministic traversal state for animations, HUD & audio
    playerRuntime.traversalState = resolveTraversalState({
      vaulting: false,
      wallRunning: wallRunActive.current,
      boosting: playerRuntime.boosting,
      leftHooked: playerRuntime.hooks.left.attached,
      rightHooked: playerRuntime.hooks.right.attached,
      grounded: isGrounded,
      landingTimer: landingTimer.current,
      horizontalSpeed: playerRuntime.horizontalSpeed,
      verticalSpeed: _vel.y,
      sprinting: inputState.reel,
    });

    // Smooth camera roll banking during wall runs & fast lateral aerial turns
    const targetBank = wallRunActive.current
      ? -playerRuntime.wallRunSide * 0.16
      : (!isGrounded && playerRuntime.horizontalSpeed > 12 ? THREE.MathUtils.clamp(rightIn * -0.065, -0.08, 0.08) : 0);
    playerRuntime.cameraBank = THREE.MathUtils.lerp(playerRuntime.cameraBank, targetBank, Math.min(1, dt * 8));

    // Surface classification for footstep variation
    const radialDist = Math.hypot(_pos.x, _pos.z);
    const surface: 'stone' | 'wood' | 'grass' =
      playerRuntime.altitude > 16 && playerRuntime.altitude < 27
        ? 'wood'
        : radialDist > WORLD_CONFIG.wallRadius + 2
          ? 'grass'
          : 'stone';

    const distToSpire = Math.hypot(_pos.x, _pos.z + 44);

    // Update continuous procedural audio loops (wind, elevation, cable tension, gas hiss, spire bell, footsteps)
    const maxTension = Math.max(
      playerRuntime.hooks.left.attached ? playerRuntime.hooks.left.tension : 0,
      playerRuntime.hooks.right.attached ? playerRuntime.hooks.right.tension : 0,
    );
    soundEngine.updateLoop({
      speed: playerRuntime.speed,
      altitude: playerRuntime.altitude,
      grounded: isGrounded,
      wallRunning: wallRunActive.current,
      horizontalSpeed: playerRuntime.horizontalSpeed,
      boosting: playerRuntime.boosting,
      tension: maxTension,
      active: true,
      dt,
      distToSpire,
      surface,
    });
  });

  return (
    <>
      <RigidBody
        key={bodyState.key}
        ref={bodyRef}
        type="dynamic"
        colliders={false}
        position={bodyState.pos}
        enabledRotations={[false, false, false]}
        linearDamping={0}
        friction={0.0}
        restitution={0.0}
        mass={PHYSICS_CONFIG.playerMass}
        ccd
        userData={{ kind: 'player' }}
      >
        <CapsuleCollider
          args={[PHYSICS_CONFIG.playerCapsuleHalfHeight, PHYSICS_CONFIG.playerCapsuleRadius]}
        />
      </RigidBody>

      {/* Visual character is fully decoupled from the physics body */}
      <ScoutCharacter />
    </>
  );
}
