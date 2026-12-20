import { create } from 'zustand';
import type { LoadoutId } from '../../config/loadouts';
import type { GameMode } from '../../state/gameStore';
import type {
  CombatEvent,
  HorseSnapshotItem,
  NetPlayerState,
  RemotePlayerRecord,
  RoomMember,
  ServerMessage,
  TitanSnapshotItem,
} from './netTypes';

const CALLSIGN_KEY = 'aot_wall_city_callsign_v1';

function loadCallsign(): string {
  try {
    const saved = localStorage.getItem(CALLSIGN_KEY);
    if (saved) return saved.slice(0, 14);
  } catch {
    // ignore
  }
  return `Scout-${Math.floor(10 + Math.random() * 89)}`;
}

export interface NetStoreState {
  connected: boolean;
  connecting: boolean;
  selfId: string | null;
  roomCode: string | null;
  hostId: string | null;
  isHost: boolean;
  mode: GameMode;
  inMatch: boolean;
  wave: number;
  callsign: string;
  members: RoomMember[];
  error: string | null;
  notice: string | null;
  pingMs: number;
  lobbyOpen: boolean;

  setCallsign: (name: string) => void;
  setLobbyOpen: (open: boolean) => void;
  setError: (msg: string | null) => void;
  setNotice: (msg: string | null) => void;
  syncFromServer: (patch: Partial<NetStoreState>) => void;
  resetRoom: () => void;
}

export const useNetStore = create<NetStoreState>((set) => ({
  connected: false,
  connecting: false,
  selfId: null,
  roomCode: null,
  hostId: null,
  isHost: false,
  mode: 'hunt',
  inMatch: false,
  wave: 1,
  callsign: loadCallsign(),
  members: [],
  error: null,
  notice: null,
  pingMs: 0,
  lobbyOpen: false,

  setCallsign: (callsign) => {
    const clean = callsign.slice(0, 14);
    try {
      localStorage.setItem(CALLSIGN_KEY, clean);
    } catch {
      // ignore
    }
    set({ callsign: clean });
  },
  setLobbyOpen: (lobbyOpen) => set({ lobbyOpen, error: null }),
  setError: (error) => set({ error }),
  setNotice: (notice) => set({ notice }),
  syncFromServer: (patch) => set((s) => ({ ...s, ...patch })),
  resetRoom: () =>
    set({
      roomCode: null,
      hostId: null,
      isHost: false,
      inMatch: false,
      wave: 1,
      members: [],
      error: null,
      notice: null,
    }),
}));

/**
 * High-frequency mutable multiplayer buffers read directly inside R3F `useFrame`
 * (zero React re-renders at 60 FPS!).
 */
export const netRuntime = {
  remotePlayers: new Map<string, RemotePlayerRecord>(),
  latestTitans: null as { wave: number; list: TitanSnapshotItem[] } | null,
  horseQueue: [] as HorseSnapshotItem[],
  combatQueue: [] as Array<{ from: string; ev: CombatEvent }>,
  speakingPeers: new Set<string>(),
};

type VoiceSignalHandler = (msg: {
  type: 'voice_offer' | 'voice_answer' | 'voice_ice';
  from: string;
  sdp?: RTCSessionDescriptionInit;
  candidate?: RTCIceCandidateInit;
}) => void;

type MatchStartHandler = (mode: GameMode, wave: number) => void;
type PeerChangeHandler = (members: RoomMember[], leftId?: string) => void;

class NetClient {
  private ws: WebSocket | null = null;
  private pingTimer: number | null = null;
  private reconnectTimer: number | null = null;
  private manualLeave = false;
  private noticeTimer: number | null = null;
  private connectPromise: Promise<boolean> | null = null;
  private voiceHandler: VoiceSignalHandler | null = null;
  private matchStartHandler: MatchStartHandler | null = null;
  private peerChangeHandler: PeerChangeHandler | null = null;

  public onVoiceSignal(cb: VoiceSignalHandler | null) {
    this.voiceHandler = cb;
  }

  public onMatchStart(cb: MatchStartHandler | null) {
    this.matchStartHandler = cb;
  }

  public onPeerChange(cb: PeerChangeHandler | null) {
    this.peerChangeHandler = cb;
  }

  private getWsUrl(): string {
    const custom = (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_MP_WS_URL;
    if (custom) return custom;
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${proto}//${window.location.host}/ws`;
  }

  public async connect(): Promise<boolean> {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) return true;
    if (this.connectPromise) return this.connectPromise;

    useNetStore.getState().syncFromServer({ connecting: true, error: null });

    this.connectPromise = new Promise<boolean>((resolve) => {
      try {
        const ws = new WebSocket(this.getWsUrl());
        this.ws = ws;

        const timeout = window.setTimeout(() => {
          if (ws.readyState !== WebSocket.OPEN) {
            ws.close();
            useNetStore.getState().syncFromServer({
              connecting: false,
              connected: false,
              error: 'Relay server offline. Run "npm run dev:mp" for Co-Op.',
            });
            this.connectPromise = null;
            resolve(false);
          }
        }, 4500);

        ws.onopen = () => {
          window.clearTimeout(timeout);
          useNetStore.getState().syncFromServer({ connected: true, connecting: false, error: null });
          if (this.pingTimer) window.clearInterval(this.pingTimer);
          this.pingTimer = window.setInterval(() => {
            this.send({ type: 'ping', ts: performance.now() });
          }, 4000);
          this.connectPromise = null;
          resolve(true);
        };

        ws.onmessage = (e) => {
          let msg: ServerMessage;
          try {
            msg = JSON.parse(String(e.data));
          } catch {
            return;
          }
          this.handleMessage(msg);
        };

        ws.onerror = () => {
          window.clearTimeout(timeout);
          useNetStore.getState().syncFromServer({
            connecting: false,
            connected: false,
            error: 'Cannot connect to Co-Op relay (/ws). Run "npm run dev:mp".',
          });
          this.connectPromise = null;
          resolve(false);
        };

        ws.onclose = () => {
          if (this.pingTimer) {
            window.clearInterval(this.pingTimer);
            this.pingTimer = null;
          }
          this.ws = null;
          this.connectPromise = null;
          netRuntime.remotePlayers.clear();
          netRuntime.latestTitans = null;
          const prevRoom = useNetStore.getState().roomCode;
          useNetStore.getState().syncFromServer({ connected: false, connecting: false });

          // Auto-reconnect gracefully if disconnected mid-session
          if (prevRoom && !this.manualLeave && !this.reconnectTimer) {
            this.flashNotice('Connection lost — reconnecting...');
            this.reconnectTimer = window.setTimeout(async () => {
              this.reconnectTimer = null;
              const ok = await this.connect();
              if (ok) {
                const st = useNetStore.getState();
                this.send({ type: 'join_room', code: prevRoom, name: st.callsign, loadout: 'scout' });
                this.flashNotice(`Rejoined room ${prevRoom}`);
              }
            }, 2500);
          }
          this.manualLeave = false;
        };
      } catch {
        useNetStore.getState().syncFromServer({
          connecting: false,
          connected: false,
          error: 'WebSocket unavailable in this browser.',
        });
        this.connectPromise = null;
        resolve(false);
      }
    });

    return this.connectPromise;
  }

  private handleMessage(msg: ServerMessage) {
    const store = useNetStore.getState();
    switch (msg.type) {
      case 'welcome':
        store.syncFromServer({ selfId: msg.id });
        break;
      case 'pong':
        store.syncFromServer({ pingMs: Math.round(performance.now() - msg.ts) });
        break;
      case 'error':
        store.setError(msg.message);
        break;
      case 'left':
        netRuntime.remotePlayers.clear();
        netRuntime.latestTitans = null;
        netRuntime.horseQueue.length = 0;
        netRuntime.combatQueue.length = 0;
        store.resetRoom();
        break;
      case 'peer_left':
        netRuntime.remotePlayers.delete(msg.id);
        netRuntime.speakingPeers.delete(msg.id);
        this.peerChangeHandler?.(store.members, msg.id);
        break;
      case 'roster': {
        const wasHost = store.isHost;
        const hadHost = Boolean(store.hostId);
        const isHost = msg.hostId === store.selfId;
        if (hadHost && !wasHost && isHost && msg.inMatch) {
          this.flashNotice('Previous host left — you are now Host!');
        }
        store.syncFromServer({
          roomCode: msg.code,
          hostId: msg.hostId,
          isHost,
          mode: msg.mode,
          inMatch: msg.inMatch,
          wave: msg.wave,
          members: msg.members,
          error: null,
        });
        this.peerChangeHandler?.(msg.members);
        break;
      }
      case 'match_start':
        store.syncFromServer({ inMatch: true, mode: msg.mode, wave: msg.wave, lobbyOpen: false });
        this.matchStartHandler?.(msg.mode, msg.wave);
        break;
      case 'state': {
        const existing = netRuntime.remotePlayers.get(msg.id);
        if (existing) {
          existing.prevPos[0] = existing.targetPos[0];
          existing.prevPos[1] = existing.targetPos[1];
          existing.prevPos[2] = existing.targetPos[2];
          existing.targetPos[0] = msg.s.x;
          existing.targetPos[1] = msg.s.y;
          existing.targetPos[2] = msg.s.z;
          existing.targetYaw = msg.s.yaw;
          existing.state = msg.s;
          existing.lastUpdateAt = performance.now();
        } else {
          netRuntime.remotePlayers.set(msg.id, {
            id: msg.id,
            state: msg.s,
            prevPos: [msg.s.x, msg.s.y, msg.s.z],
            targetPos: [msg.s.x, msg.s.y, msg.s.z],
            targetYaw: msg.s.yaw,
            lastUpdateAt: performance.now(),
          });
        }
        break;
      }
      case 'titans':
        netRuntime.latestTitans = { wave: msg.wave, list: msg.list };
        break;
      case 'horses':
        netRuntime.horseQueue.push(...msg.list);
        if (netRuntime.horseQueue.length > 18) {
          netRuntime.horseQueue.splice(0, netRuntime.horseQueue.length - 18);
        }
        break;
      case 'combat':
        netRuntime.combatQueue.push({ from: msg.from, ev: msg.ev });
        if (netRuntime.combatQueue.length > 48) netRuntime.combatQueue.shift();
        break;
      case 'voice_offer':
      case 'voice_answer':
      case 'voice_ice':
        this.voiceHandler?.(msg);
        break;
    }
  }

  public send(obj: Record<string, unknown>) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(obj));
    }
  }

  public async createRoom(name: string, loadout: LoadoutId, mode: GameMode) {
    const ok = await this.connect();
    if (!ok) return;
    this.send({ type: 'create_room', name, loadout, mode });
  }

  public async joinRoom(code: string, name: string, loadout: LoadoutId) {
    const ok = await this.connect();
    if (!ok) return;
    this.send({ type: 'join_room', code: code.toUpperCase().trim(), name, loadout });
  }

  public flashNotice(msg: string, ms = 3200) {
    useNetStore.getState().setNotice(msg);
    if (this.noticeTimer) window.clearTimeout(this.noticeTimer);
    this.noticeTimer = window.setTimeout(() => {
      useNetStore.getState().setNotice(null);
    }, ms);
  }

  public leaveRoom() {
    this.manualLeave = true;
    if (this.reconnectTimer) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.send({ type: 'leave_room' });
    netRuntime.remotePlayers.clear();
    netRuntime.latestTitans = null;
    useNetStore.getState().resetRoom();
  }

  public setMode(mode: GameMode) {
    this.send({ type: 'set_mode', mode });
  }

  public startMatch() {
    this.send({ type: 'start_match' });
  }

  public updateMeta(patch: Partial<{ name: string; loadout: LoadoutId; muted: boolean; downed: boolean; hp: number; maxHp: number; kills: number }>) {
    this.send({ type: 'update_meta', ...patch });
  }

  public sendState(s: NetPlayerState) {
    this.send({ type: 'state', s });
  }

  public sendTitans(wave: number, list: TitanSnapshotItem[]) {
    this.send({ type: 'titans', wave, list });
  }

  public sendHorses(list: HorseSnapshotItem[]) {
    this.send({ type: 'horses', list });
  }

  public sendCombat(ev: CombatEvent) {
    this.send({ type: 'combat', ev });
  }

  public isCoopActive(): boolean {
    const st = useNetStore.getState();
    return Boolean(st.connected && st.roomCode && st.inMatch);
  }
}

export const netClient = new NetClient();
