import type { LoadoutId } from '../../config/loadouts';
import type { FlareColor, GameMode } from '../../state/gameStore';
import type { TitanAIState, TitanClass } from '../titans/titanTypes';

export const MAX_ROOM_PLAYERS = 5;

export interface RoomMember {
  id: string;
  name: string;
  loadout: LoadoutId;
  slot: number;
  ready: boolean;
  hp: number;
  maxHp: number;
  kills: number;
  downed: boolean;
  muted: boolean;
}

/**
 * Compact wire representation of a player's Scout state (~15 Hz).
 */
export interface NetPlayerState {
  x: number;
  y: number;
  z: number;
  yaw: number;
  vx: number;
  vy: number;
  vz: number;
  st: string; // traversalState
  hp: number;
  mhp: number;
  ld: LoadoutId;
  oh?: boolean; // onHorse
  sh?: boolean; // shifterActive
  sl?: boolean; // slashing
  dn?: boolean; // downed
  gr?: number | null; // grabbedByTitanId
  lh?: [number, number, number] | null; // left hook anchor
  rh?: [number, number, number] | null; // right hook anchor
}

export interface RemotePlayerRecord {
  id: string;
  state: NetPlayerState;
  prevPos: [number, number, number];
  targetPos: [number, number, number];
  targetYaw: number;
  lastUpdateAt: number;
}

/**
 * Compact wire snapshot of a single authoritative Titan (~12 Hz from Host).
 */
export interface TitanSnapshotItem {
  id: number;
  k: TitanClass;
  h: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  st: TitanAIState;
  hp: number;
  mhp: number;
  ab?: boolean; // armorBroken
  bl?: number; // blindTimer > 0
  cr?: number; // crippleTimer > 0
  cg?: number; // chargeGlow
  si?: number; // steamIntensity
}

export interface HorseSnapshotItem {
  id: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  hp: number;
  al: boolean;
  mt: boolean;
}

export type CombatEvent =
  | { kind: 'slash_hit'; titanId: number; zone: 'nape' | 'eyes' | 'ankles' | 'torso'; dmg: number; crit?: boolean; scoreValue?: number }
  | { kind: 'spear_fire'; origin: [number, number, number]; dir: [number, number, number] }
  | { kind: 'cannon_fire'; origin: [number, number, number]; dir: [number, number, number] }
  | { kind: 'flare_fire'; origin: [number, number, number]; dir: [number, number, number]; color: FlareColor }
  | { kind: 'rescue'; targetId: string; titanId: number }
  | { kind: 'revive'; targetId: string }
  | { kind: 'player_kill'; scoreValue: number; isCrit?: boolean }
  | { kind: 'crystal_spikes'; origin: [number, number, number]; target: [number, number, number] }
  | { kind: 'armor_break'; titanId: number }
  | { kind: 'chapter_next'; chapter: number };

export type ServerMessage =
  | { type: 'welcome'; id: string; maxPlayers: number }
  | { type: 'roster'; code: string; hostId: string; mode: GameMode; inMatch: boolean; wave: number; members: RoomMember[] }
  | { type: 'left' }
  | { type: 'peer_left'; id: string }
  | { type: 'error'; message: string }
  | { type: 'pong'; ts: number }
  | { type: 'match_start'; mode: GameMode; wave: number }
  | { type: 'state'; id: string; s: NetPlayerState }
  | { type: 'titans'; wave: number; list: TitanSnapshotItem[] }
  | { type: 'horses'; id: string; list: HorseSnapshotItem[] }
  | { type: 'combat'; from: string; ev: CombatEvent }
  | { type: 'voice_offer'; from: string; sdp: RTCSessionDescriptionInit }
  | { type: 'voice_answer'; from: string; sdp: RTCSessionDescriptionInit }
  | { type: 'voice_ice'; from: string; candidate: RTCIceCandidateInit };
