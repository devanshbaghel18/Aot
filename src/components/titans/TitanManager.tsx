import { useCallback, useEffect, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { CAMPAIGN_CHAPTERS } from '../../config/campaign';
import {
  applyPlayerDamage,
  playerRuntime,
  triggerDebrisBurst,
  triggerSteamBurst,
  useGameStore,
} from '../../state/gameStore';
import { soundEngine } from '../../systems/audio/soundEngine';
import { releaseHook } from '../../systems/grappling/grapplePhysics';
import { stepTitanAI, updateTitanHitboxes } from '../../systems/titans/titanAI';
import { liveTitans, TITAN_SPECS, type LiveTitan, type TitanClass } from '../../systems/titans/titanTypes';
import { netClient, netRuntime, useNetStore } from '../../systems/multiplayer/netClient';
import type { TitanSnapshotItem } from '../../systems/multiplayer/netTypes';
import { TitanEntity } from './TitanEntity';

const HAIR_COLORS = ['#2A211C', '#3B2C22', '#1F1B18', '#54402E', '#473628'];

let nextTitanId = 1;

function createTitan(kind: TitanClass, x: number, z: number, hpMult = 1, forcedId?: number): LiveTitan {
  const spec = TITAN_SPECS[kind];
  const fixedSize =
    kind === 'colossal' ||
    kind === 'armored' ||
    kind === 'beast' ||
    kind === 'female' ||
    kind === 'jaw' ||
    kind === 'cart' ||
    kind === 'warhammer';
  const height = fixedSize
    ? spec.heightMin
    : spec.heightMin + Math.random() * (spec.heightMax - spec.heightMin);
  const idx = Math.floor(Math.random() * spec.skinPalette.length);
  const scaledMaxHp = Math.round(spec.maxHp * hpMult);
  const titan: LiveTitan = {
    id: forcedId ?? nextTitanId++,
    kind,
    height,
    radius:
      kind === 'colossal'
        ? 14
        : kind === 'beast'
          ? 3.8
          : kind === 'armored' || kind === 'warhammer'
            ? 3.2
            : kind === 'female'
              ? 2.8
              : kind === 'jaw' || kind === 'cart'
                ? 2.2
                : Math.max(1.4, height * 0.145),
    hp: scaledMaxHp,
    maxHp: scaledMaxHp,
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

function buildWave(
  waveNum: number,
  mode: string,
  allAbnormals = false,
  maxCap = 14,
  squadSize = 1,
  campaignChapter = 0,
): LiveTitan[] {
  const list: LiveTitan[] = [];
  // Gentle co-op HP scaling so 5 Scouts still need coordination!
  const hpMult = 1 + Math.max(0, squadSize - 1) * 0.3;

  if (mode === 'campaign') {
    const ch = CAMPAIGN_CHAPTERS[Math.max(0, Math.min(CAMPAIGN_CHAPTERS.length - 1, campaignChapter))];
    for (const sp of ch.enemies) {
      list.push(createTitan(sp.kind, sp.x, sp.z, hpMult));
    }
    return list;
  }

  if (mode === 'colossal') {
    list.push(createTitan('colossal', 0, 295, hpMult));
    list.push(createTitan('armored', -52, 235, hpMult));
    list.push(createTitan('warhammer', 54, 215, hpMult));
    list.push(createTitan('jaw', -18, 150, hpMult));
    return list;
  }

  if (mode === 'freeroam') {
    // Showcase the Nine Titans around the plaza & canal so every shifter can be admired & sparred anytime!
    list.push(createTitan('female', -44, 65, hpMult));
    list.push(createTitan('warhammer', 46, 72, hpMult));
    list.push(createTitan('jaw', -18, 118, hpMult));
    list.push(createTitan('cart', 22, 128, hpMult));
    list.push(createTitan('armored', -38, 195, hpMult));
    list.push(createTitan('beast', 42, 205, hpMult));
    list.push(createTitan('standard', 0, 165, hpMult));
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
    list.push(createTitan(kind, x, z, hpMult));
  }

  if (mode === 'hunt') {
    if (waveNum === 2) {
      list.push(createTitan('armored', 0, 265, hpMult));
      list.push(createTitan('jaw', 32, 165, hpMult));
    }
    if (waveNum === 3) {
      list.push(createTitan('female', -34, 180, hpMult));
      list.push(createTitan('cart', 38, 150, hpMult));
      list.push(createTitan('beast', -24, 345, hpMult));
    }
    if (waveNum >= 4) {
      list.push(createTitan('colossal', 0, 315, hpMult));
      list.push(createTitan('warhammer', 42, 220, hpMult));
      list.push(createTitan('female', -42, 210, hpMult));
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
  const spikeRefs = useRef<Array<THREE.Mesh | null>>([]);
  const spikesStateRef = useRef<Array<{ active: boolean; x: number; z: number; age: number; hit: boolean }>>(
    Array.from({ length: 6 }, () => ({ active: false, x: 0, z: 0, age: 0, hit: false })),
  );
  const waveRef = useRef(1);
  const waveClearDelay = useRef(0);
  const lastAliveReport = useRef(-1);
  const netSendAccum = useRef(0);

  const spawnWave = useCallback(
    (waveNum: number) => {
      const st = useGameStore.getState();
      const netSt = useNetStore.getState();
      const allAbnormals = st.modifiers.allAbnormals;
      const cap = st.quality === 'low' ? 8 : 14;
      const squadSize = netClient.isCoopActive() ? Math.max(1, netSt.members.length) : 1;
      const fresh = buildWave(waveNum, mode, allAbnormals, cap, squadSize, st.campaignChapter);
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
    // Guests receive authoritative Titans directly from Host snapshots!
    const netSt = useNetStore.getState();
    if (netSt.connected && netSt.roomCode && netSt.inMatch && !netSt.isHost) {
      return;
    }
    spawnWave(1);
  }, [phase, mode, resetCounter, spawnWave, setBossHud]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    if (phase !== 'playing' || paused || photoMode || playerRuntime.hitstopTimer > 0) return;

    // ── Process incoming Co-Op Combat Events (hits, projectiles, teammate rescues & revives!) ──
    while (netRuntime.combatQueue.length > 0) {
      const { ev } = netRuntime.combatQueue.shift()!;
      if (ev.kind === 'spear_fire') {
        playerRuntime.projectileQueue.push({
          kind: 'spear',
          origin: new THREE.Vector3(...ev.origin),
          direction: new THREE.Vector3(...ev.dir),
        });
      } else if (ev.kind === 'cannon_fire') {
        playerRuntime.projectileQueue.push({
          kind: 'cannon',
          origin: new THREE.Vector3(...ev.origin),
          direction: new THREE.Vector3(...ev.dir),
          speed: 122,
        });
      } else if (ev.kind === 'flare_fire') {
        playerRuntime.projectileQueue.push({
          kind: 'flare',
          origin: new THREE.Vector3(...ev.origin),
          direction: new THREE.Vector3(...ev.dir),
          flareColor: ev.color,
        });
      } else if (ev.kind === 'slash_hit') {
        const ti = liveTitans.find((x) => x.id === ev.titanId);
        if (ti && ti.state !== 'dead' && ti.state !== 'dying') {
          if (ev.zone === 'nape') {
            ti.hp = Math.max(0, ti.hp - ev.dmg);
            ti.regenCooldown = 3.8;
            if (ti.hp <= 0) {
              ti.state = 'dying';
              ti.stateTimer = 0;
              ti.deathProgress = 0;
              triggerSteamBurst(ti.napeWorld, ti.height * 0.35, 12);
            }
          } else if (ev.zone === 'eyes') {
            ti.blindTimer = 2.8;
            ti.state = 'blinded';
            ti.stateTimer = 0;
          } else if (ev.zone === 'ankles') {
            ti.crippleTimer = 3.6;
            ti.state = 'crippled';
            ti.stateTimer = 0;
          }
        }
      } else if (ev.kind === 'rescue' && ev.targetId === useNetStore.getState().selfId) {
        playerRuntime.grabbedByTitanId = null;
        playerRuntime.invulnTimer = 1.6;
        useGameStore.getState().setGrabState(false, 0);
      } else if (ev.kind === 'revive' && ev.targetId === useNetStore.getState().selfId) {
        const gs = useGameStore.getState();
        if (gs.isDead) {
          playerRuntime.health = Math.round(playerRuntime.maxHealth * 0.65);
          gs.setHealth(playerRuntime.health);
          gs.setDead(false);
        }
      } else if (ev.kind === 'crystal_spikes') {
        const [ox, , oz] = ev.origin;
        const [tx, , tz] = ev.target;
        const dx = tx - ox;
        const dz = tz - oz;
        const len = Math.max(1, Math.hypot(dx, dz));
        const nx = dx / len;
        const nz = dz / len;
        for (let s = 0; s < 3; s++) {
          const slot = spikesStateRef.current.find((sp) => !sp.active) ?? spikesStateRef.current[s];
          const dist = Math.min(len + 6, 12 + s * 14);
          slot.active = true;
          slot.x = ox + nx * dist;
          slot.z = oz + nz * dist;
          slot.age = -s * 0.14;
          slot.hit = false;
        }
      } else if (ev.kind === 'armor_break') {
        const ti = liveTitans.find((x) => x.id === ev.titanId);
        if (ti) ti.armorBroken = true;
      } else if (ev.kind === 'chapter_next') {
        useGameStore.getState().enterWorld('campaign', ev.chapter);
      }
    }

    // ── Guest Mode: interpolate authoritative Titan snapshots from Host ──
    const netSt = useNetStore.getState();
    const isGuest = netClient.isCoopActive() && !netSt.isHost;
    if (isGuest) {
      const snap = netRuntime.latestTitans;
      if (snap) {
        const ids = new Set(snap.list.map((s) => s.id));
        let changed = false;
        for (const s of snap.list) {
          let t = liveTitans.find((x) => x.id === s.id);
          if (!t) {
            t = createTitan(s.k, s.x, s.z, 1, s.id);
            t.height = s.h;
            t.maxHp = s.mhp;
            liveTitans.push(t);
            changed = true;
          }
          const lerpT = Math.min(1, dt * 10);
          t.position.x = THREE.MathUtils.lerp(t.position.x, s.x, lerpT);
          t.position.y = THREE.MathUtils.lerp(t.position.y, s.y, lerpT);
          t.position.z = THREE.MathUtils.lerp(t.position.z, s.z, lerpT);
          let yd = s.yaw - t.yaw;
          while (yd < -Math.PI) yd += Math.PI * 2;
          while (yd > Math.PI) yd -= Math.PI * 2;
          t.yaw += yd * lerpT;
          t.state = s.st;
          t.hp = s.hp;
          t.maxHp = s.mhp;
          t.armorBroken = s.ab;
          t.blindTimer = s.bl ? 1 : 0;
          t.crippleTimer = s.cr ? 1 : 0;
          t.chargeGlow = s.cg ?? 0;
          t.steamIntensity = s.si ?? 0;
          if (t.state === 'chase' || t.state === 'wander' || t.state === 'bull_rush') {
            t.stridePhase += dt * (t.kind === 'crawler' ? 7.2 : t.state === 'bull_rush' ? 7.6 : 4.2);
          }
          updateTitanHitboxes(t);
        }
        for (let i = liveTitans.length - 1; i >= 0; i--) {
          if (!ids.has(liveTitans[i].id)) {
            liveTitans.splice(i, 1);
            changed = true;
          }
        }
        if (changed) setRenderList([...liveTitans]);
        waveRef.current = snap.wave;
        const alive = liveTitans.filter((t) => t.state !== 'dead' && t.state !== 'dying').length;
        if (alive !== lastAliveReport.current) {
          lastAliveReport.current = alive;
          setWaveStats(snap.wave, alive);
        }
      }
      return;
    }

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
            soundEngine.playTitanRoar(0.9, attacker.torsoWorld);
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
          triggerDebrisBurst(
            new THREE.Vector3(origin.x, origin.y, origin.z),
            10,
            12,
            0.48,
            ['#6D645B', '#585049', '#8A8075'],
          );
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
        onCrystalSpikes: (origin, target) => {
          const dx = target.x - origin.x;
          const dz = target.z - origin.z;
          const len = Math.max(1, Math.hypot(dx, dz));
          const nx = dx / len;
          const nz = dz / len;
          for (let s = 0; s < 3; s++) {
            const slot = spikesStateRef.current.find((sp) => !sp.active) ?? spikesStateRef.current[s];
            const dist = Math.min(len + 6, 12 + s * 14);
            slot.active = true;
            slot.x = origin.x + nx * dist;
            slot.z = origin.z + nz * dist;
            slot.age = -s * 0.14;
            slot.hit = false;
          }
          if (netClient.isCoopActive() && useNetStore.getState().isHost) {
            netClient.sendCombat({
              kind: 'crystal_spikes',
              origin: [origin.x, origin.y, origin.z],
              target: [target.x, target.y, target.z],
            });
          }
        },
      });

      if (
        (t.kind === 'colossal' ||
          t.kind === 'armored' ||
          t.kind === 'beast' ||
          t.kind === 'female' ||
          t.kind === 'warhammer') &&
        t.state !== 'dead'
      ) {
        if (!boss || t.kind === 'colossal') boss = t;
        if (t.kind === 'colossal' && Math.random() < dt * (t.state === 'steam_blast' ? 14 : 3.5)) {
          triggerSteamBurst(
            t.torsoWorld,
            t.state === 'steam_blast' ? 6.5 : 3.2,
            t.state === 'steam_blast' ? 6 : 2,
          );
          if (t.state === 'steam_blast' && Math.random() < 0.25) {
            triggerDebrisBurst(t.position.clone().setY(1.2), 4, 14, 0.55, ['#FFAE42', '#6B665F']);
          }
        }
        if (t.kind === 'armored' && t.state === 'bull_rush' && Math.random() < dt * 12) {
          triggerSteamBurst(t.torsoWorld, 2.2, 2);
          triggerDebrisBurst(t.position.clone().setY(0.8), 3, 9, 0.42, ['#7C776E', '#5E5850']);
        }
      }

      if (t.state === 'windup' || t.state === 'steam_charge' || t.state === 'bull_rush' || t.state === 'boulder_throw' || t.state === 'crystal_spikes') {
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
        triggerDebrisBurst(
          t.position.clone().setY(1.2),
          t.kind === 'colossal' ? 22 : 10,
          t.kind === 'colossal' ? 18 : 11,
          t.kind === 'colossal' ? 0.85 : 0.42,
          ['#7C776E', '#5E5850', '#968B7F'],
        );
        soundEngine.playTimberCollapse(t.position);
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
            : boss.kind === 'female'
              ? boss.state === 'crystal_guard'
                ? 'FEMALE TITAN — CRYSTAL GUARD!'
                : 'FEMALE TITAN'
              : boss.kind === 'warhammer'
                ? boss.state === 'crystal_spikes'
                  ? 'WAR HAMMER — CRYSTAL SPIRES!'
                  : boss.armorBroken
                    ? 'WAR HAMMER — NAPE EXPOSED!'
                    : 'WAR HAMMER TITAN [USE SPEAR]'
                : boss.state === 'boulder_throw'
                  ? 'BEAST TITAN — BOULDER VOLLEY!'
                  : 'BEAST TITAN';
      setBossHud(mode !== 'freeroam' || boss.hp < boss.maxHp, boss.hp, boss.maxHp, label);
    } else {
      setBossHud(false);
    }

    if (aliveCount !== lastAliveReport.current) {
      lastAliveReport.current = aliveCount;
      setWaveStats(waveRef.current, aliveCount);
    }

    // Animate pooled War Hammer Titan crystal spire hazards
    for (let i = 0; i < spikesStateRef.current.length; i++) {
      const sp = spikesStateRef.current[i];
      const mesh = spikeRefs.current[i];
      if (!mesh) continue;
      if (!sp.active) {
        mesh.visible = false;
        continue;
      }
      sp.age += dt;
      if (sp.age < 0) {
        mesh.visible = false;
        continue;
      }
      if (sp.age > 2.4) {
        sp.active = false;
        mesh.visible = false;
        triggerDebrisBurst(new THREE.Vector3(sp.x, 4.5, sp.z), 8, 12, 0.48, ['#B8ECFF', '#58B6DC', '#E8FAFF']);
        continue;
      }
      const rise = Math.min(1, sp.age / 0.22);
      const shrink = sp.age > 1.85 ? 1 - (sp.age - 1.85) / 0.55 : 1;
      const h = 16 * rise * shrink;
      mesh.visible = true;
      mesh.position.set(sp.x, h * 0.45, sp.z);
      mesh.scale.set(1, Math.max(0.05, rise * shrink), 1);
      if (!sp.hit && sp.age >= 0.1 && sp.age <= 0.5) {
        const pd = Math.hypot(playerRuntime.position.x - sp.x, playerRuntime.position.z - sp.z);
        if (pd < 5.5 && playerRuntime.position.y < 16) {
          sp.hit = true;
          const hit = applyPlayerDamage(26, 0, 0, 18);
          if (hit) soundEngine.playPlayerDamage();
          triggerDebrisBurst(new THREE.Vector3(sp.x, 3.0, sp.z), 8, 14, 0.45, ['#B8ECFF', '#FFFFFF']);
        }
      }
    }

    if (needsCleanup) {
      const remaining = liveTitans.filter((t) => t.state !== 'dead');
      liveTitans.length = 0;
      liveTitans.push(...remaining);
      setRenderList([...remaining]);
    }

    if (mode === 'campaign' && !isDead && aliveCount === 0 && liveTitans.length === 0) {
      waveClearDelay.current += dt;
      if (waveClearDelay.current >= 1.1) {
        waveClearDelay.current = 0;
        soundEngine.playBellDiscovery();
        useGameStore.getState().completeCampaignChapter();
      }
    } else if ((mode === 'hunt' || mode === 'colossal') && !isDead && aliveCount === 0 && liveTitans.length === 0) {
      waveClearDelay.current += dt;
      if (waveClearDelay.current >= 3.0) {
        waveClearDelay.current = 0;
        soundEngine.playTitanRoar(0.85);
        spawnWave(waveRef.current + 1);
      }
    } else {
      waveClearDelay.current = 0;
    }

    // Host broadcasts authoritative Titan snapshots at ~12 Hz in Co-Op!
    if (netClient.isCoopActive() && useNetStore.getState().isHost) {
      netSendAccum.current += dt;
      if (netSendAccum.current >= 0.083) {
        netSendAccum.current = 0;
        const list: TitanSnapshotItem[] = liveTitans.map((t) => ({
          id: t.id,
          k: t.kind,
          h: Number(t.height.toFixed(1)),
          x: Number(t.position.x.toFixed(1)),
          y: Number(t.position.y.toFixed(1)),
          z: Number(t.position.z.toFixed(1)),
          yaw: Number(t.yaw.toFixed(2)),
          st: t.state,
          hp: Math.round(t.hp),
          mhp: Math.round(t.maxHp),
          ab: t.armorBroken || undefined,
          bl: t.blindTimer > 0 ? 1 : undefined,
          cr: t.crippleTimer > 0 ? 1 : undefined,
          cg: t.chargeGlow > 0.02 ? Number(t.chargeGlow.toFixed(2)) : undefined,
          si: t.steamIntensity > 0.05 ? Number(t.steamIntensity.toFixed(2)) : undefined,
        }));
        netClient.sendTitans(waveRef.current, list);
      }
    }
  });

  return (
    <group name="active-titans">
      {renderList.map((titan) => (
        <TitanEntity key={titan.id} titan={titan} />
      ))}
      {/* Pooled War Hammer Titan Crystal Spire Hazards */}
      {Array.from({ length: 6 }).map((_, si) => (
        <mesh
          key={`cspike-${si}`}
          ref={(el) => { spikeRefs.current[si] = el; }}
          visible={false}
          castShadow
        >
          <coneGeometry args={[2.1, 16, 6]} />
          <meshStandardMaterial
            color="#B8ECFF"
            emissive="#3AA6D8"
            emissiveIntensity={0.42}
            roughness={0.14}
            metalness={0.32}
            transparent
            opacity={0.9}
          />
        </mesh>
      ))}
    </group>
  );
}
