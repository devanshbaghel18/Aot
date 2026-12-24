import { create } from 'zustand';
import * as THREE from 'three';
import { COMBAT_CONFIG, WORLD_CONFIG } from '../config/gameConfig';
import {
  computeRankGrade,
  LOADOUTS,
  loadBestRecord,
  saveBestRecord,
  type BestRecord,
  type LoadoutId,
  type RankGrade,
} from '../config/loadouts';
import { resetAllHorses } from '../systems/horses/horseTypes';
import { createInitialHookState, GrapplePairState } from '../systems/grappling/grappleTypes';
import type { TraversalState } from '../systems/movement/traversalStateMachine';
import {
  loadRingBestTime,
  loadSettings,
  saveSettings,
  type ChallengeModifiers,
  type GameSettings,
} from '../config/settings';
import {
  CAMPAIGN_CHAPTERS,
  loadUnlockedChapter,
  saveUnlockedChapter,
} from '../config/campaign';
import {
  detectDefaultQuality,
  saveQualityPreset,
  type QualityPreset,
} from '../config/qualityConfig';

export type GamePhase = 'title' | 'playing';
export type GameMode = 'hunt' | 'colossal' | 'freeroam' | 'campaign';
export type LightingMood = 'day' | 'sunset' | 'night';
export type FlareColor = 'red' | 'green' | 'black';
export type TitanAction = 'idle' | 'jab' | 'charged_punch' | 'slam' | 'roar';

export interface TeleportRequest {
  position: [number, number, number];
  yaw: number;
  id: number;
}

export interface DamagePopup {
  id: number;
  text: string;
  subtext?: string;
  color: string;
  worldPos: THREE.Vector3;
  age: number;
  maxAge: number;
}

export interface TacticalProjectileEvent {
  kind: 'flare' | 'spear' | 'cannon' | 'boulder';
  origin: THREE.Vector3;
  direction: THREE.Vector3;
  flareColor?: FlareColor;
  speed?: number;
}

interface GameStoreState {
  phase: GamePhase;
  mode: GameMode;
  mood: LightingMood;
  loadout: LoadoutId;
  paused: boolean;
  photoMode: boolean;
  pointerLocked: boolean;
  teleportRequest: TeleportRequest | null;
  resetCounter: number;
  quality: QualityPreset;
  showDebugOverlay: boolean;

  health: number;
  maxHealth: number;
  isDead: boolean;
  spareBlades: number;
  thunderSpears: number;
  flareColor: FlareColor;
  kills: number;
  score: number;
  combo: number;
  maxCombo: number;
  critCount: number;
  damageTaken: number;
  rankGrade: RankGrade;
  bestRecord: BestRecord;
  wave: number;
  titansAlive: number;
  nearDepotName: string | null;
  nearCannonIdx: number;

  // Grab + Escape QTE
  grabbedActive: boolean;
  grabProgress: number; // 0..100 escape meter

  // Buddy Action cooldown
  buddyCooldown: number;

  // Settings & Challenge Modifiers
  settings: GameSettings;
  modifiers: ChallengeModifiers;

  // Aerial Ring Time-Trial HUD
  ringIdx: number;
  ringTotal: number;
  ringTimer: number;
  ringBestTime: number | null;

  // Horse & Attack Titan Shifter HUD
  onHorse: boolean;
  horseHp: number;
  horseMaxHp: number;
  nearHorseName: string | null;
  shifterRage: number;
  shifterActive: boolean;
  titanStamina: number;

  // Live Boss HUD state (Colossal / Armored / Beast)
  bossActive: boolean;
  bossHp: number;
  bossMaxHp: number;
  bossStateLabel: string;

  // 4-Chapter Story Campaign state
  campaignChapter: number;
  campaignUnlocked: number;
  campaignBriefingOpen: boolean;
  campaignStageCleared: boolean;
  campaignVictory: boolean;

  enterWorld: (mode?: GameMode, chapterIdx?: number) => void;
  startNextChapter: () => void;
  dismissBriefing: () => void;
  completeCampaignChapter: () => void;
  returnToTitle: () => void;
  setMood: (mood: LightingMood) => void;
  setLoadout: (loadout: LoadoutId) => void;
  setPaused: (paused: boolean) => void;
  togglePause: () => void;
  togglePhotoMode: () => void;
  setPointerLocked: (locked: boolean) => void;
  clearTeleport: () => void;
  setQuality: (preset: QualityPreset) => void;
  toggleDebugOverlay: () => void;
  requestReset: () => void;
  setHealth: (hp: number) => void;
  setDead: (dead: boolean) => void;
  setSpareBlades: (count: number) => void;
  setThunderSpears: (count: number) => void;
  cycleFlareColor: () => FlareColor;
  addKill: (scoreValue: number, isCrit?: boolean) => void;
  setWaveStats: (wave: number, titansAlive: number) => void;
  setNearDepotName: (name: string | null) => void;
  setNearCannonIdx: (idx: number) => void;
  setGrabState: (active: boolean, progress?: number) => void;
  setBuddyCooldown: (cd: number) => void;
  setSettings: (patch: Partial<GameSettings>) => void;
  toggleModifier: (key: keyof ChallengeModifiers) => void;
  setRingTrialState: (idx: number, total: number, timer: number, best?: number | null) => void;
  setHorseHud: (mounted: boolean, hp?: number, maxHp?: number, nearName?: string | null) => void;
  setShifterHud: (rage: number, active: boolean, stamina?: number) => void;
  setBossHud: (active: boolean, hp?: number, maxHp?: number, label?: string) => void;
}

const FLARE_ORDER: FlareColor[] = ['red', 'green', 'black'];

export const useGameStore = create<GameStoreState>((set, get) => ({
  phase: 'title',
  mode: 'hunt',
  mood: 'day',
  loadout: 'scout',
  paused: false,
  photoMode: false,
  pointerLocked: false,
  teleportRequest: null,
  resetCounter: 0,
  quality: detectDefaultQuality(),
  showDebugOverlay: false,

  health: COMBAT_CONFIG.maxHealth,
  maxHealth: COMBAT_CONFIG.maxHealth,
  isDead: false,
  spareBlades: COMBAT_CONFIG.spareBladePairs,
  thunderSpears: 2,
  flareColor: 'red',
  kills: 0,
  score: 0,
  combo: 0,
  maxCombo: 0,
  critCount: 0,
  damageTaken: 0,
  rankGrade: 'D',
  bestRecord: loadBestRecord(),
  wave: 1,
  titansAlive: 0,
  nearDepotName: null,
  nearCannonIdx: -1,

  grabbedActive: false,
  grabProgress: 0,
  buddyCooldown: 0,

  settings: loadSettings(),
  modifiers: { hardcore: false, realismGas: false, infiniteGas: false, allAbnormals: false, nightFog: false },

  ringIdx: 0,
  ringTotal: 14,
  ringTimer: 0,
  ringBestTime: loadRingBestTime(),

  onHorse: false,
  horseHp: 100,
  horseMaxHp: 100,
  nearHorseName: null,
  shifterRage: 0,
  shifterActive: false,
  titanStamina: 100,

  bossActive: false,
  bossHp: 0,
  bossMaxHp: 5000,
  bossStateLabel: '',

  campaignChapter: 0,
  campaignUnlocked: loadUnlockedChapter(),
  campaignBriefingOpen: false,
  campaignStageCleared: false,
  campaignVictory: false,

  enterWorld: (mode = 'hunt', chapterIdx = 0) => {
    const spec = LOADOUTS[get().loadout];
    const mods = get().modifiers;
    const ch = mode === 'campaign' ? CAMPAIGN_CHAPTERS[Math.max(0, Math.min(CAMPAIGN_CHAPTERS.length - 1, chapterIdx))] : null;
    const autoMood: LightingMood = ch
      ? ch.mood
      : mods.nightFog
        ? 'night'
        : mode === 'colossal'
          ? 'sunset'
          : 'day';
    const startRage = ch ? ch.startRage : mode === 'freeroam' ? 100 : 0;
    const startSpears = spec.thunderSpears + (ch ? ch.bonusSpears : 0);
    playerRuntime.health = spec.maxHealth;
    playerRuntime.maxHealth = spec.maxHealth;
    playerRuntime.maxGas = spec.maxGas;
    playerRuntime.gas = spec.maxGas;
    playerRuntime.invulnTimer = 0;
    playerRuntime.damageFlash = 0;
    playerRuntime.bladeDurability = COMBAT_CONFIG.maxBladeDurability;
    playerRuntime.spareBlades = spec.spareBlades;
    playerRuntime.thunderSpears = startSpears;
    playerRuntime.comboTimer = 0;
    playerRuntime.slashTimer = 0;
    playerRuntime.slashCooldown = 0;
    playerRuntime.reloadTimer = 0;
    playerRuntime.hitstopTimer = 0;
    playerRuntime.grabbedByTitanId = null;
    playerRuntime.grabTimer = 0;
    playerRuntime.grabProgress = 0;
    playerRuntime.damageTaken = 0;
    playerRuntime.critCount = 0;
    playerRuntime.buddyCooldown = 0;
    playerRuntime.onHorse = false;
    resetAllHorses();
    playerRuntime.cannonCooldown = 0;
    playerRuntime.shifterRage = startRage;
    playerRuntime.shifterActive = false;
    playerRuntime.shifterTimer = 0;
    playerRuntime.shifterBoltTimer = 0;
    playerRuntime.titanStamina = 100;
    playerRuntime.titanAction = 'idle';
    playerRuntime.titanActionTimer = 0;
    playerRuntime.titanActionDuration = 0;
    playerRuntime.titanRoarCooldown = 0;
    playerRuntime.titanHitApplied = false;
    playerRuntime.damagePopups.length = 0;
    playerRuntime.projectileQueue.length = 0;
    playerRuntime.debrisQueue.length = 0;
    playerRuntime.scorchQueue.length = 0;
    playerRuntime.flareCommand = null;
    set({
      phase: 'playing',
      mode,
      mood: autoMood,
      paused: Boolean(ch),
      photoMode: false,
      isDead: false,
      health: spec.maxHealth,
      maxHealth: spec.maxHealth,
      spareBlades: spec.spareBlades,
      thunderSpears: startSpears,
      kills: 0,
      score: 0,
      combo: 0,
      maxCombo: 0,
      critCount: 0,
      damageTaken: 0,
      rankGrade: 'D',
      nearDepotName: null,
      nearCannonIdx: -1,
      grabbedActive: false,
      grabProgress: 0,
      buddyCooldown: 0,
      onHorse: false,
      horseHp: 100,
      horseMaxHp: 100,
      nearHorseName: null,
      shifterRage: startRage,
      shifterActive: false,
      titanStamina: 100,
      bossActive: false,
      campaignChapter: ch ? ch.index : 0,
      campaignBriefingOpen: Boolean(ch),
      campaignStageCleared: false,
      campaignVictory: false,
      teleportRequest: ch
        ? { position: ch.spawnPos, yaw: ch.spawnYaw, id: Date.now() }
        : null,
    });
  },

  startNextChapter: () => {
    const nextIdx = Math.min(CAMPAIGN_CHAPTERS.length - 1, get().campaignChapter + 1);
    const ch = CAMPAIGN_CHAPTERS[nextIdx];
    const spec = LOADOUTS[get().loadout];
    const startSpears = spec.thunderSpears + ch.bonusSpears;
    playerRuntime.health = spec.maxHealth;
    playerRuntime.gas = spec.maxGas;
    playerRuntime.bladeDurability = COMBAT_CONFIG.maxBladeDurability;
    playerRuntime.spareBlades = spec.spareBlades;
    playerRuntime.thunderSpears = startSpears;
    playerRuntime.shifterActive = false;
    playerRuntime.shifterTimer = 0;
    playerRuntime.shifterRage = ch.startRage;
    playerRuntime.titanAction = 'idle';
    playerRuntime.titanActionTimer = 0;
    playerRuntime.grabbedByTitanId = null;
    playerRuntime.onHorse = false;
    resetAllHorses();
    set((s) => ({
      mood: ch.mood,
      paused: true,
      isDead: false,
      health: spec.maxHealth,
      spareBlades: spec.spareBlades,
      thunderSpears: startSpears,
      shifterRage: ch.startRage,
      shifterActive: false,
      campaignChapter: nextIdx,
      campaignBriefingOpen: true,
      campaignStageCleared: false,
      campaignVictory: false,
      bossActive: false,
      resetCounter: s.resetCounter + 1,
      teleportRequest: { position: ch.spawnPos, yaw: ch.spawnYaw, id: Date.now() + nextIdx },
    }));
  },

  dismissBriefing: () =>
    set({ campaignBriefingOpen: false, paused: false }),

  completeCampaignChapter: () =>
    set((s) => {
      if (s.campaignStageCleared || s.campaignVictory) return s;
      const isFinal = s.campaignChapter >= CAMPAIGN_CHAPTERS.length - 1;
      const unlocked = saveUnlockedChapter(isFinal ? CAMPAIGN_CHAPTERS.length - 1 : s.campaignChapter + 1);
      if (document.pointerLockElement) document.exitPointerLock?.();
      return {
        paused: true,
        campaignUnlocked: unlocked,
        campaignStageCleared: !isFinal,
        campaignVictory: isFinal,
      };
    }),

  returnToTitle: () =>
    set({
      phase: 'title',
      paused: false,
      photoMode: false,
      pointerLocked: false,
      isDead: false,
      nearDepotName: null,
      nearCannonIdx: -1,
      grabbedActive: false,
      bossActive: false,
      campaignBriefingOpen: false,
      campaignStageCleared: false,
      campaignVictory: false,
    }),

  setMood: (mood) => set({ mood }),

  setLoadout: (loadout) => set({ loadout }),

  setPaused: (paused) => set({ paused }),

  togglePause: () => set((s) => ({ paused: !s.paused })),

  togglePhotoMode: () =>
    set((s) => {
      const next = !s.photoMode;
      if (next && document.pointerLockElement) document.exitPointerLock?.();
      return { photoMode: next, paused: next ? false : s.paused };
    }),

  setPointerLocked: (pointerLocked) => set({ pointerLocked }),

  clearTeleport: () => set({ teleportRequest: null }),

  setQuality: (quality) => {
    saveQualityPreset(quality);
    set({ quality });
  },

  toggleDebugOverlay: () => set((s) => ({ showDebugOverlay: !s.showDebugOverlay })),

  requestReset: () => {
    const curState = get();
    const spec = LOADOUTS[curState.loadout];
    const ch = curState.mode === 'campaign' ? CAMPAIGN_CHAPTERS[curState.campaignChapter] : null;
    const startSpears = spec.thunderSpears + (ch ? ch.bonusSpears : 0);
    const startRage = ch ? ch.startRage : curState.mode === 'freeroam' ? 100 : 0;
    playerRuntime.health = spec.maxHealth;
    playerRuntime.maxHealth = spec.maxHealth;
    playerRuntime.maxGas = spec.maxGas;
    playerRuntime.gas = spec.maxGas;
    playerRuntime.invulnTimer = 1.0;
    playerRuntime.damageFlash = 0;
    playerRuntime.bladeDurability = COMBAT_CONFIG.maxBladeDurability;
    playerRuntime.spareBlades = spec.spareBlades;
    playerRuntime.thunderSpears = startSpears;
    playerRuntime.shifterRage = startRage;
    playerRuntime.shifterActive = false;
    playerRuntime.shifterTimer = 0;
    playerRuntime.titanAction = 'idle';
    playerRuntime.titanActionTimer = 0;
    playerRuntime.comboTimer = 0;
    playerRuntime.slashTimer = 0;
    playerRuntime.slashCooldown = 0;
    playerRuntime.reloadTimer = 0;
    playerRuntime.hitstopTimer = 0;
    playerRuntime.grabbedByTitanId = null;
    playerRuntime.grabTimer = 0;
    playerRuntime.grabProgress = 0;
    playerRuntime.pendingKnockback.set(0, 0, 0);
    playerRuntime.onHorse = false;
    playerRuntime.cannonCooldown = 0;
    resetAllHorses();
    set((s) => ({
      resetCounter: s.resetCounter + 1,
      paused: false,
      photoMode: false,
      isDead: false,
      health: spec.maxHealth,
      maxHealth: spec.maxHealth,
      spareBlades: spec.spareBlades,
      thunderSpears: startSpears,
      shifterRage: startRage,
      shifterActive: false,
      campaignBriefingOpen: false,
      campaignStageCleared: false,
      campaignVictory: false,
      teleportRequest: ch ? { position: ch.spawnPos, yaw: ch.spawnYaw, id: Date.now() } : null,
      combo: 0,
      grabbedActive: false,
      grabProgress: 0,
      kills: s.isDead ? 0 : s.kills,
      score: s.isDead ? 0 : s.score,
      wave: s.isDead ? 1 : s.wave,
    }));
  },

  setHealth: (health) =>
    set((s) => {
      const clamped = Math.max(0, Math.min(s.maxHealth, Math.round(health)));
      return clamped === s.health ? s : { health: clamped };
    }),

  setDead: (isDead) =>
    set((s) => {
      if (isDead) {
        const grade = computeRankGrade({
          kills: s.kills,
          score: s.score,
          maxCombo: s.maxCombo,
          damageTaken: playerRuntime.damageTaken,
          critCount: playerRuntime.critCount,
        });
        const best = saveBestRecord(s.score, grade, s.maxCombo);
        return { isDead, rankGrade: grade, bestRecord: best, grabbedActive: false };
      }
      return { isDead };
    }),

  setSpareBlades: (spareBlades) =>
    set((s) => (s.spareBlades === spareBlades ? s : { spareBlades })),

  setThunderSpears: (thunderSpears) =>
    set((s) => (s.thunderSpears === thunderSpears ? s : { thunderSpears })),

  cycleFlareColor: () => {
    const cur = get().flareColor;
    const next = FLARE_ORDER[(FLARE_ORDER.indexOf(cur) + 1) % FLARE_ORDER.length];
    set({ flareColor: next });
    return next;
  },

  addKill: (scoreValue, isCrit = false) =>
    set((s) => {
      const nextCombo = playerRuntime.comboTimer > 0 ? s.combo + 1 : 1;
      const nextMaxCombo = Math.max(s.maxCombo, nextCombo);
      const nextKills = s.kills + 1;
      const nextScore = s.score + scoreValue * nextCombo;
      if (isCrit) playerRuntime.critCount += 1;
      playerRuntime.comboTimer = 8.5;
      const grade = computeRankGrade({
        kills: nextKills,
        score: nextScore,
        maxCombo: nextMaxCombo,
        damageTaken: playerRuntime.damageTaken,
        critCount: playerRuntime.critCount,
      });
      const best = saveBestRecord(nextScore, grade, nextMaxCombo);
      return {
        kills: nextKills,
        combo: nextCombo,
        maxCombo: nextMaxCombo,
        critCount: playerRuntime.critCount,
        score: nextScore,
        rankGrade: grade,
        bestRecord: best,
      };
    }),

  setWaveStats: (wave, titansAlive) =>
    set((s) => (s.wave === wave && s.titansAlive === titansAlive ? s : { wave, titansAlive })),

  setNearDepotName: (nearDepotName) =>
    set((s) => (s.nearDepotName === nearDepotName ? s : { nearDepotName })),

  setNearCannonIdx: (nearCannonIdx) =>
    set((s) => (s.nearCannonIdx === nearCannonIdx ? s : { nearCannonIdx })),

  setGrabState: (active, progress = 0) =>
    set((s) =>
      s.grabbedActive === active && Math.abs(s.grabProgress - progress) < 2
        ? s
        : { grabbedActive: active, grabProgress: progress },
    ),

  setBuddyCooldown: (cd) =>
    set((s) => (Math.ceil(s.buddyCooldown) === Math.ceil(cd) ? s : { buddyCooldown: cd })),

  setSettings: (patch) =>
    set((s) => {
      const next = { ...s.settings, ...patch };
      saveSettings(next);
      return { settings: next };
    }),

  toggleModifier: (key) =>
    set((s) => ({
      modifiers: { ...s.modifiers, [key]: !s.modifiers[key] },
    })),

  setRingTrialState: (ringIdx, ringTotal, ringTimer, best) =>
    set((s) => ({
      ringIdx,
      ringTotal,
      ringTimer,
      ringBestTime: best !== undefined ? best : s.ringBestTime,
    })),

  setHorseHud: (onHorse, hp, maxHp, nearHorseName) =>
    set((s) => {
      const nextHp = hp ?? s.horseHp;
      const nextMax = maxHp ?? s.horseMaxHp;
      const nextNear = nearHorseName !== undefined ? nearHorseName : s.nearHorseName;
      if (
        s.onHorse === onHorse &&
        Math.round(s.horseHp) === Math.round(nextHp) &&
        s.horseMaxHp === nextMax &&
        s.nearHorseName === nextNear
      ) {
        return s;
      }
      return { onHorse, horseHp: nextHp, horseMaxHp: nextMax, nearHorseName: nextNear };
    }),

  setShifterHud: (rage, active, stamina) =>
    set((s) => {
      const nextStam = stamina ?? s.titanStamina;
      if (
        Math.round(s.shifterRage) === Math.round(rage) &&
        s.shifterActive === active &&
        Math.round(s.titanStamina) === Math.round(nextStam)
      ) {
        return s;
      }
      return { shifterRage: rage, shifterActive: active, titanStamina: nextStam };
    }),

  setBossHud: (active, hp = 0, maxHp = 5000, label = '') =>
    set((s) =>
      s.bossActive === active &&
      Math.round(s.bossHp) === Math.round(hp) &&
      s.bossStateLabel === label
        ? s
        : { bossActive: active, bossHp: hp, bossMaxHp: maxHp, bossStateLabel: label },
    ),
}));

export interface SparkEvent {
  position: THREE.Vector3;
  normal: THREE.Vector3;
  color: string;
}

export interface SteamEvent {
  position: THREE.Vector3;
  scale: number;
  count: number;
}

export interface DebrisEvent {
  position: THREE.Vector3;
  count: number;
  speed?: number;
  scale?: number;
  colors?: string[];
}

export interface ScorchEvent {
  position: THREE.Vector3;
  radius: number;
  smoking?: boolean;
}

export interface PlayerRuntimeState {
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  chestPosition: THREE.Vector3;
  yaw: number;
  pitch: number;
  characterYaw: number;
  speed: number;
  horizontalSpeed: number;
  grounded: boolean;
  boosting: boolean;
  reeling: boolean;
  reelingOut: boolean;
  gas: number;
  maxGas: number;
  gasExhausted: boolean;
  altitude: number;
  aimInRange: boolean;
  aimDistance: number;
  aimOnTitan: boolean;
  aimOnNape: boolean;
  aimHitPoint: THREE.Vector3;
  leftNozzleWorld: THREE.Vector3;
  rightNozzleWorld: THREE.Vector3;
  hooks: GrapplePairState;
  cameraDistance: number;
  cameraShake: number;
  cameraBank: number;
  landingDip: number;
  traversalState: TraversalState;
  wallRunSide: -1 | 0 | 1;

  health: number;
  maxHealth: number;
  invulnTimer: number;
  damageFlash: number;
  damageTaken: number;
  critCount: number;
  bladeDurability: number;
  spareBlades: number;
  thunderSpears: number;
  slashTimer: number;
  spinSlashTimer: number;
  slashCooldown: number;
  cannonCooldown: number;
  reloadTimer: number;
  comboTimer: number;
  hitstopTimer: number;
  pendingKnockback: THREE.Vector3;
  killFlash: number;

  // Grab + Escape QTE
  grabbedByTitanId: number | null;
  grabTimer: number;
  grabProgress: number;

  // Buddy Action
  buddyCooldown: number;
  buddyCommandQueued: boolean;
  flareCommand: { color: FlareColor; expiresAt: number } | null;

  // Horse & Playable Attack Titan Shifter runtime
  onHorse: boolean;
  shifterRage: number;
  shifterActive: boolean;
  shifterTimer: number;
  shifterBoltTimer: number;
  titanStamina: number;
  titanAction: TitanAction;
  titanActionTimer: number;
  titanActionDuration: number;
  titanPunchSide: -1 | 1;
  titanRoarCooldown: number;
  titanHitApplied: boolean;

  dangerActive: boolean;
  dangerAngle: number;

  sparkQueue: SparkEvent[];
  steamQueue: SteamEvent[];
  debrisQueue: DebrisEvent[];
  scorchQueue: ScorchEvent[];
  damagePopups: DamagePopup[];
  projectileQueue: TacticalProjectileEvent[];
}

export const playerRuntime: PlayerRuntimeState = {
  position: new THREE.Vector3(...WORLD_CONFIG.spawnPosition),
  velocity: new THREE.Vector3(),
  chestPosition: new THREE.Vector3(
    WORLD_CONFIG.spawnPosition[0],
    WORLD_CONFIG.spawnPosition[1] + 0.38,
    WORLD_CONFIG.spawnPosition[2],
  ),
  yaw: WORLD_CONFIG.spawnYaw,
  pitch: 0.08,
  characterYaw: WORLD_CONFIG.spawnYaw,
  speed: 0,
  horizontalSpeed: 0,
  grounded: false,
  boosting: false,
  reeling: false,
  reelingOut: false,
  gas: 100,
  maxGas: 100,
  gasExhausted: false,
  altitude: 0,
  aimInRange: false,
  aimDistance: 0,
  aimOnTitan: false,
  aimOnNape: false,
  aimHitPoint: new THREE.Vector3(),
  leftNozzleWorld: new THREE.Vector3(),
  rightNozzleWorld: new THREE.Vector3(),
  hooks: {
    left: createInitialHookState('left'),
    right: createInitialHookState('right'),
  },
  cameraDistance: 7.8,
  cameraShake: 0,
  cameraBank: 0,
  landingDip: 0,
  traversalState: 'idle',
  wallRunSide: 0,

  health: COMBAT_CONFIG.maxHealth,
  maxHealth: COMBAT_CONFIG.maxHealth,
  invulnTimer: 0,
  damageFlash: 0,
  damageTaken: 0,
  critCount: 0,
  bladeDurability: COMBAT_CONFIG.maxBladeDurability,
  spareBlades: COMBAT_CONFIG.spareBladePairs,
  thunderSpears: 2,
  slashTimer: 0,
  spinSlashTimer: 0,
  slashCooldown: 0,
  cannonCooldown: 0,
  reloadTimer: 0,
  comboTimer: 0,
  hitstopTimer: 0,
  pendingKnockback: new THREE.Vector3(),
  killFlash: 0,

  grabbedByTitanId: null,
  grabTimer: 0,
  grabProgress: 0,

  buddyCooldown: 0,
  buddyCommandQueued: false,
  flareCommand: null,

  onHorse: false,
  shifterRage: 0,
  shifterActive: false,
  shifterTimer: 0,
  shifterBoltTimer: 0,
  titanStamina: 100,
  titanAction: 'idle',
  titanActionTimer: 0,
  titanActionDuration: 0,
  titanPunchSide: 1,
  titanRoarCooldown: 0,
  titanHitApplied: false,

  dangerActive: false,
  dangerAngle: 0,

  sparkQueue: [],
  steamQueue: [],
  debrisQueue: [],
  scorchQueue: [],
  damagePopups: [],
  projectileQueue: [],
};

let nextPopupId = 1;

export function spawnDamagePopup(
  worldPos: THREE.Vector3,
  text: string,
  color = '#FFF2C2',
  subtext?: string,
) {
  if (playerRuntime.damagePopups.length > 12) playerRuntime.damagePopups.shift();
  playerRuntime.damagePopups.push({
    id: nextPopupId++,
    text,
    subtext,
    color,
    worldPos: worldPos.clone(),
    age: 0,
    maxAge: 1.15,
  });
}

export function triggerSparkBurst(position: THREE.Vector3, normal: THREE.Vector3, color = '#FFE08A') {
  if (playerRuntime.sparkQueue.length > 16) return;
  playerRuntime.sparkQueue.push({
    position: position.clone(),
    normal: normal.clone(),
    color,
  });
}

export function triggerSteamBurst(position: THREE.Vector3, scale = 1.8, count = 12) {
  if (playerRuntime.steamQueue.length > 16) return;
  playerRuntime.steamQueue.push({
    position: position.clone(),
    scale,
    count,
  });
}

export function triggerDebrisBurst(
  position: THREE.Vector3,
  count = 14,
  speed = 13,
  scale = 0.52,
  colors?: string[],
) {
  if (playerRuntime.debrisQueue.length > 14) return;
  playerRuntime.debrisQueue.push({
    position: position.clone(),
    count,
    speed,
    scale,
    colors,
  });
}

export function triggerScorchMark(position: THREE.Vector3, radius = 4.5, smoking = true) {
  if (playerRuntime.scorchQueue.length > 12) return;
  playerRuntime.scorchQueue.push({
    position: position.clone(),
    radius,
    smoking,
  });
}

export function applyPlayerDamage(amount: number, knockX = 0, knockZ = 0, knockUp = 0, bypassInvuln = false): boolean {
  const store = useGameStore.getState();
  if (store.mode === 'freeroam' || store.isDead || store.paused || store.photoMode || store.phase !== 'playing') {
    return false;
  }
  const hardcore = store.modifiers.hardcore;
  if (!hardcore && !bypassInvuln && playerRuntime.invulnTimer > 0) return false;
  const effectiveDmg = playerRuntime.shifterActive ? Math.round(amount * 0.25) : hardcore ? amount * 2 : amount;

  playerRuntime.health = Math.max(0, playerRuntime.health - effectiveDmg);
  playerRuntime.damageTaken += effectiveDmg;
  if (!bypassInvuln && !hardcore) playerRuntime.invulnTimer = COMBAT_CONFIG.invulnDuration;
  playerRuntime.damageFlash = Math.min(1, playerRuntime.damageFlash + 0.85);
  playerRuntime.cameraShake = Math.max(playerRuntime.cameraShake, 1.25);
  if (knockX !== 0 || knockZ !== 0 || knockUp !== 0) {
    playerRuntime.pendingKnockback.set(knockX * 24, knockUp, knockZ * 24);
  }
  store.setHealth(playerRuntime.health);
  if (playerRuntime.health <= 0) {
    store.setDead(true);
    if (document.pointerLockElement) document.exitPointerLock?.();
  }
  return true;
}

export const inputState = {
  forward: false,
  backward: false,
  left: false,
  right: false,
  jump: false,
  jumpJustPressed: false,
  reel: false,
  reelOut: false,
  fireLeft: false,
  fireRight: false,
  slashJustPressed: false,
  reloadJustPressed: false,
  flareJustPressed: false,
  spearJustPressed: false,
  buddyJustPressed: false,
  horseJustPressed: false,
  shifterJustPressed: false,
  refillHeld: false,
  mouseDeltaX: 0,
  mouseDeltaY: 0,
  scrollDelta: 0,
  leftHookQueued: false,
  rightHookQueued: false,
  leftReleaseQueued: false,
  rightReleaseQueued: false,
  touchAxisX: 0,
  touchAxisY: 0,
};

export function resetInputState() {
  inputState.forward = false;
  inputState.backward = false;
  inputState.left = false;
  inputState.right = false;
  inputState.jump = false;
  inputState.jumpJustPressed = false;
  inputState.reel = false;
  inputState.reelOut = false;
  inputState.fireLeft = false;
  inputState.fireRight = false;
  inputState.slashJustPressed = false;
  inputState.reloadJustPressed = false;
  inputState.flareJustPressed = false;
  inputState.spearJustPressed = false;
  inputState.buddyJustPressed = false;
  inputState.horseJustPressed = false;
  inputState.shifterJustPressed = false;
  inputState.refillHeld = false;
  inputState.mouseDeltaX = 0;
  inputState.mouseDeltaY = 0;
  inputState.scrollDelta = 0;
  inputState.leftHookQueued = false;
  inputState.rightHookQueued = false;
  inputState.leftReleaseQueued = false;
  inputState.rightReleaseQueued = false;
  inputState.touchAxisX = 0;
  inputState.touchAxisY = 0;
}
