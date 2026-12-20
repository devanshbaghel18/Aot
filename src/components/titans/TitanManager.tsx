import { useCallback, useEffect, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import {
  applyPlayerDamage,
  playerRuntime,
  triggerSteamBurst,
  useGameStore,
} from '../../state/gameStore';
import { soundEngine } from '../../systems/audio/soundEngine';
import { releaseHook } from '../../systems/grappling/grapplePhysics';
import { stepTitanAI, updateTitanHitboxes } from '../../systems/titans/titanAI';
import { liveTitans, TITAN_SPECS, type LiveTitan, type TitanClass } from '../../systems/titans/titanTypes';
import { TitanEntity } from './TitanEntity';

const HAIR_COLORS = ['#2A211C', '#3B2C22', '#1F1B18', '#54402E', '#473628'];

let nextTitanId = 1;

function createTitan(kind: TitanClass, x: number, z: number): LiveTitan {
  const spec = TITAN_SPECS[kind];
  const fixedSize = kind === 'colossal' || kind === 'armored' || kind === 'beast';
  const height = fixedSize
    ? spec.heightMin
    : spec.heightMin + Math.random() * (spec.heightMax - spec.heightMin);
  const idx = Math.floor(Math.random() * spec.skinPalette.length);
  const titan: LiveTitan = {
    id: nextTitanId++,
    kind,
    height,
    radius: kind === 'colossal' ? 14 : kind === 'beast' ? 3.8 : kind === 'armored' ? 3.2 : Math.max(1.4, height * 0.145),
    hp: spec.maxHp,
    maxHp: spec.maxHp,
    skin: spec.skinPalette[idx],
    muscle: spec.musclePalette[idx],
    hair: HAIR_COLORS[Math.floor(Math.random() * HAIR_COLORS.length)],
    hasHair: !fixedSize && Math.random() > 0.16,
    bellyScale: fixedSize ? 1 : 0.88 + Math.random() * 0.34,
    headScale: fixedSize ? 1 : 0.92 + Math.random() * 0.24,
    armScale: fixedSize ? 1 : 0.92 + Math.random() * 0.24,
    position: new THREE.Vector3(x, 0, z),
    velocity: new THREE.Vector3(),
    yaw: Math.PI,
    targetYaw: Math.PI,
    state: 'wander',
    stateTimer: 0,
    attackCooldown: 0,
    steamCooldown: 4.5,
    specialCooldown: 3.5,
    hitAppliedThisSwing: false,
    roarPlayed: false,
    stridePhase: Math.random() * Math.PI * 2,
    stepTimer: Math.random() * 0.5,
    sprintBurstTimer: 0,
    leapCooldown: 2 + Math.random() * 3,
    blindTimer: 0,
    crippleTimer: 0,
    steamIntensity: kind === 'colossal' ? 0.26 : 0,
    chargeGlow: 0,
    armorBroken: false,
    waypoint: new THREE.Vector3((Math.random() - 0.5) * 80, 0, 80 + Math.random() * 140),
    napeWorld: new THREE.Vector3(),
    torsoWorld: new THREE.Vector3(),
    eyesWorld: new THREE.Vector3(),
    anklesWorld: new THREE.Vector3(),
    napeRadius: kind === 'colossal' ? 5.4 : fixedSize ? 2.4 : Math.max(1.25, height * 0.125),
    regenCooldown: 0,
    deathProgress: 0,
  };
  updateTitanHitboxes(titan);
  return titan;
}

function buildWave(waveNum: number, mode: string, allAbnormals = false, maxCap = 14): LiveTitan[] {
  const list: LiveTitan[] = [];

  if (mode === 'colossal') {
    list.push(createTitan('colossal', 0, 295));
    list.push(createTitan('armored', -52, 235));
    list.push(createTitan('abnormal', 48, 225));
    list.push(createTitan('crawler', -18, 160));
    return list;
  }

  const total = Math.min(maxCap, 5 + waveNum * 2);
  for (let i = 0; i < total; i++) {
    let kind: TitanClass = 'standard';
    if (allAbnormals) kind = i % 3 === 0 ? 'crawler' : 'abnormal';
    else if (waveNum >= 2 && i === 0) kind = 'crawler';
    else if (waveNum >= 2 && i % 4 === 0) kind = 'abnormal';
    else if (i % 3 === 1) kind = 'small';

    let x = 0;
    let z = 0;
    if (i < 2) {
      x = (i === 0 ? -1 : 1) * (14 + Math.random() * 16);
      z = 48 + Math.random() * 80;
    } else if (i < 4) {
      x = (Math.random() - 0.5) * 90;
      z = 165 + Math.random() * 75;
    } else if (i % 2 === 0) {
      x = (Math.random() - 0.5) * 140;
      z = 305 + Math.random() * 115;
    } else {
      x = (Math.random() - 0.5) * 200;
      z = 455 + Math.random() * 140;
    }
    list.push(createTitan(kind, x, z));
  }

  if (mode === 'hunt') {
    if (waveNum === 2) list.push(createTitan('armored', 0, 265));
    if (waveNum >= 3) {
      list.push(createTitan('colossal', 0, 315));
      list.push(createTitan('beast', -24, 415));
    }
  }

  return list;
}

export function TitanManager() {
  const phase = useGameStore((s) => s.phase);
  const mode = useGameStore((s) => s.mode);
  const paused = useGameStore((s) => s.paused);
  const photoMode = useGameStore((s) => s.photoMode);
  const isDead = useGameStore((s) => s.isDead);
  const resetCounter = useGameStore((s) => s.resetCounter);
  const setWaveStats = useGameStore((s) => s.setWaveStats);
  const setBossHud = useGameStore((s) => s.setBossHud);

  const [renderList, setRenderList] = useState<LiveTitan[]>([]);
  const waveRef = useRef(1);
  const waveClearDelay = useRef(0);
  const lastAliveReport = useRef(-1);

  const spawnWave = useCallback(
    (waveNum: number) => {
      const st = useGameStore.getState();
      const allAbnormals = st.modifiers.allAbnormals;
      const cap = st.quality === 'low' ? 8 : 14;
      const fresh = buildWave(waveNum, mode, allAbnormals, cap);
      liveTitans.length = 0;
      liveTitans.push(...fresh);
      setRenderList([...fresh]);
      waveRef.current = waveNum;
      lastAliveReport.current = fresh.length;
      setWaveStats(waveNum, fresh.length);
    },
    [mode, setWaveStats],
  );

  useEffect(() => {
    if (phase === 'title') {
      liveTitans.length = 0;
      setRenderList([]);
      setBossHud(false);
      return;
    }
    spawnWave(1);
  }, [phase, mode, resetCounter, spawnWave, setBossHud]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    if (phase !== 'playing' || paused || photoMode || playerRuntime.hitstopTimer > 0) return;

    let aliveCount = 0;
    let needsCleanup = false;
    let boss: LiveTitan | null = null;

    let dangerFound = false;
    let nearestDangerDist = 999;
    let nearestDangerAngle = 0;

    for (const t of liveTitans) {
      const prevState = t.state;
      stepTitanAI(t, {
        playerPos: playerRuntime.position,
        playerAlive: !isDead,
        passiveMode: mode === 'freeroam',
        dt,
        allTitans: liveTitans,
        onPlayerHit: (dmg, kx, kz, ku, attacker) => {
          // Close Pure/Standard/Abnormal attack has chance to trigger dramatic Grab + Escape QTE!
          const canGrab =
            attacker &&
            attacker.kind !== 'colossal' &&
            attacker.kind !== 'armored' &&
            attacker.kind !== 'beast' &&
            attacker.kind !== 'crawler' &&
            playerRuntime.grabbedByTitanId === null &&
            playerRuntime.invulnTimer <= 0 &&
            mode !== 'freeroam' &&
            Math.random() < 0.34;
          if (canGrab && attacker) {
            playerRuntime.grabbedByTitanId = attacker.id;
            playerRuntime.grabTimer = 2.8;
            playerRuntime.grabProgress = 0;
            releaseHook(playerRuntime.hooks.left);
            releaseHook(playerRuntime.hooks.right);
            soundEngine.playTitanRoar(0.9);
            useGameStore.getState().setGrabState(true, 0);
            return;
          }
          const hit = applyPlayerDamage(dmg, kx, kz, ku);
          if (hit) soundEngine.playPlayerDamage();
        },
        onSteamBlast: (origin, radius, dmgPerTick) => {
          const dx = playerRuntime.position.x - origin.x;
          const dy = playerRuntime.position.y - origin.y;
          const dz = playerRuntime.position.z - origin.z;
          const dist = Math.hypot(dx, dy, dz);
          if (dist < radius) {
            const inv = 1 / Math.max(dist, 0.001);
            releaseHook(playerRuntime.hooks.left);
            releaseHook(playerRuntime.hooks.right);
            playerRuntime.pendingKnockback.set(dx * inv * 34, 14, dz * inv * 34);
            applyPlayerDamage(dmgPerTick, 0, 0, 0, true);
            triggerSteamBurst(playerRuntime.position, 2.5, 4);
          }
        },
        onBoulderThrow: (origin, target) => {
          const baseDir = new THREE.Vector3(
            target.x - origin.x,
            target.y - origin.y + 8,
            target.z - origin.z,
          ).normalize();
          for (let b = 0; b < 3; b++) {
            const spread = baseDir.clone().add(
              new THREE.Vector3((Math.random() - 0.5) * 0.16, (Math.random() - 0.5) * 0.08, (Math.random() - 0.5) * 0.16),
            ).normalize();
            playerRuntime.projectileQueue.push({
              kind: 'boulder',
              origin: new THREE.Vector3(origin.x, origin.y, origin.z),
              direction: spread,
              speed: 62 + Math.random() * 14,
            });
          }
        },
      });

      if ((t.kind === 'colossal' || t.kind === 'armored' || t.kind === 'beast') && t.state !== 'dead') {
        if (!boss || t.kind === 'colossal') boss = t;
        if (t.kind === 'colossal' && Math.random() < dt * (t.state === 'steam_blast' ? 14 : 3.5)) {
          triggerSteamBurst(
            t.torsoWorld,
            t.state === 'steam_blast' ? 6.5 : 3.2,
            t.state === 'steam_blast' ? 6 : 2,
          );
        }
      }

      if (t.state === 'windup' || t.state === 'steam_charge' || t.state === 'bull_rush' || t.state === 'boulder_throw') {
        const dx = t.position.x - playerRuntime.position.x;
        const dz = t.position.z - playerRuntime.position.z;
        const d = Math.hypot(dx, dz);
        if (d < nearestDangerDist && d < 160) {
          nearestDangerDist = d;
          dangerFound = true;
          const cosY = Math.cos(playerRuntime.yaw);
          const sinY = Math.sin(playerRuntime.yaw);
          const rx = dx * cosY - dz * sinY;
          const ry = dx * sinY + dz * cosY;
          nearestDangerAngle = Math.atan2(rx, -ry);
        }
      }

      if (prevState === 'dying' && t.state === 'dead') {
        triggerSteamBurst(t.torsoWorld, t.height * 0.48, t.kind === 'colossal' ? 30 : 16);
        needsCleanup = true;
      }

      if (t.state !== 'dead' && t.state !== 'dying') aliveCount++;
    }

    playerRuntime.dangerActive = dangerFound;
    playerRuntime.dangerAngle = nearestDangerAngle;

    if (boss) {
      const label =
        boss.kind === 'colossal'
          ? boss.state === 'steam_charge'
            ? 'CHARGING STEAM BLAST!'
            : boss.state === 'steam_blast'
              ? 'STEAM DEFENSE — RETREAT!'
              : boss.state === 'exposed'
                ? 'EXPOSED — SLASH NAPE!'
                : 'COLOSSAL TITAN'
          : boss.kind === 'armored'
            ? boss.armorBroken
              ? 'ARMOR BROKEN — STRIKE NAPE!'
              : boss.state === 'bull_rush'
                ? 'ARMORED CHARGE!'
                : 'ARMORED TITAN [USE SPEAR]'
            : boss.state === 'boulder_throw'
              ? 'BEAST TITAN — BOULDER VOLLEY!'
              : 'BEAST TITAN';
      setBossHud(true, boss.hp, boss.maxHp, label);
    } else {
      setBossHud(false);
    }

    if (aliveCount !== lastAliveReport.current) {
      lastAliveReport.current = aliveCount;
      setWaveStats(waveRef.current, aliveCount);
    }

    if (needsCleanup) {
      const remaining = liveTitans.filter((t) => t.state !== 'dead');
      liveTitans.length = 0;
      liveTitans.push(...remaining);
      setRenderList([...remaining]);
    }

    if ((mode === 'hunt' || mode === 'colossal') && !isDead && aliveCount === 0 && liveTitans.length === 0) {
      waveClearDelay.current += dt;
      if (waveClearDelay.current >= 3.0) {
        waveClearDelay.current = 0;
        soundEngine.playTitanRoar(0.85);
        spawnWave(waveRef.current + 1);
      }
    } else {
      waveClearDelay.current = 0;
    }
  });

  return (
    <group name="active-titans">
      {renderList.map((titan) => (
        <TitanEntity key={titan.id} titan={titan} />
      ))}
    </group>
  );
}
