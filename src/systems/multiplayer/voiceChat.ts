import { create } from 'zustand';
import { netClient, netRuntime, useNetStore } from './netClient';
import type { RoomMember } from './netTypes';

interface VoiceStoreState {
  micEnabled: boolean;
  speaking: boolean;
  pttActive: boolean;
  proximityMode: boolean;
  error: string | null;
  mutedPeers: Record<string, boolean>;
  toggleMic: () => Promise<void>;
  setPtt: (active: boolean) => Promise<void>;
  toggleProximity: () => void;
  togglePeerMute: (id: string) => void;
}

export const useVoiceStore = create<VoiceStoreState>((set, get) => ({
  micEnabled: false,
  speaking: false,
  pttActive: false,
  proximityMode: false,
  error: null,
  mutedPeers: {},

  toggleMic: async () => {
    const next = !get().micEnabled;
    await voiceChat.setMicEnabled(next);
  },

  setPtt: async (active) => {
    if (get().pttActive === active) return;
    set({ pttActive: active });
    if (active) {
      await voiceChat.ensureStream();
      voiceChat.setTrackEnabled(true);
    } else if (!get().micEnabled) {
      voiceChat.setTrackEnabled(false);
    }
  },

  toggleProximity: () => {
    const next = !get().proximityMode;
    set({ proximityMode: next });
    if (!next) voiceChat.resetSpatialGains();
  },

  togglePeerMute: (id) => {
    const cur = get().mutedPeers;
    const nextVal = !cur[id];
    set({ mutedPeers: { ...cur, [id]: nextVal } });
    voiceChat.applyPeerMute(id, nextVal);
  },
}));

function getIceServers(): RTCIceServer[] {
  const servers: RTCIceServer[] = [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ];
  const env = (import.meta as unknown as { env?: Record<string, string> }).env;
  if (env?.VITE_TURN_URL) {
    servers.push({
      urls: env.VITE_TURN_URL,
      username: env.VITE_TURN_USER || undefined,
      credential: env.VITE_TURN_PASS || undefined,
    });
  }
  return servers;
}

interface PeerAudio {
  pc: RTCPeerConnection;
  audioEl: HTMLAudioElement;
  gainNode: GainNode | null;
  panner: StereoPannerNode | null;
  analyser: AnalyserNode | null;
  data: Uint8Array | null;
}

/**
 * Opt-in WebRTC Opus mono audio mesh signaled over netClient's existing WebSocket relay.
 * Zero extra backend needed; mic permission is requested ONLY when the user toggles MIC or holds PTT [Z]!
 */
class VoiceChatManager {
  private localStream: MediaStream | null = null;
  private audioCtx: AudioContext | null = null;
  private localAnalyser: AnalyserNode | null = null;
  private localData: Uint8Array | null = null;
  private peers = new Map<string, PeerAudio>();
  private levelTimer: number | null = null;
  private hooked = false;

  public init() {
    if (this.hooked) return;
    this.hooked = true;

    netClient.onVoiceSignal(async (msg) => {
      try {
        if (msg.type === 'voice_offer' && msg.sdp) {
          const peer = await this.getOrCreatePeer(msg.from);
          await peer.pc.setRemoteDescription(new RTCSessionDescription(msg.sdp));
          const answer = await peer.pc.createAnswer();
          await peer.pc.setLocalDescription(answer);
          netClient.send({ type: 'voice_answer', to: msg.from, sdp: answer });
        } else if (msg.type === 'voice_answer' && msg.sdp) {
          const peer = this.peers.get(msg.from);
          if (peer) await peer.pc.setRemoteDescription(new RTCSessionDescription(msg.sdp));
        } else if (msg.type === 'voice_ice' && msg.candidate) {
          const peer = this.peers.get(msg.from);
          if (peer) await peer.pc.addIceCandidate(new RTCIceCandidate(msg.candidate));
        }
      } catch {
        // Voice errors never break gameplay WS sync!
      }
    });

    netClient.onPeerChange((members: RoomMember[], leftId?: string) => {
      if (leftId) {
        this.closePeer(leftId);
        return;
      }
      const selfId = useNetStore.getState().selfId;
      if (!selfId) return;
      const alive = new Set(members.map((m) => m.id));
      for (const id of Array.from(this.peers.keys())) {
        if (!alive.has(id)) this.closePeer(id);
      }
      // Deterministic offerer rule: lower ID initiates WebRTC audio link when mic stream exists
      if (this.localStream) {
        for (const m of members) {
          if (m.id === selfId || this.peers.has(m.id)) continue;
          if (selfId < m.id) void this.callPeer(m.id);
        }
      }
    });

    if (!this.levelTimer) {
      this.levelTimer = window.setInterval(() => this.sampleSpeaking(), 110);
    }
  }

  private ensureAudioContext(): AudioContext | null {
    if (this.audioCtx) {
      if (this.audioCtx.state === 'suspended') this.audioCtx.resume().catch(() => {});
      return this.audioCtx;
    }
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return null;
    this.audioCtx = new Ctx();
    return this.audioCtx;
  }

  public async ensureStream(): Promise<MediaStream | null> {
    this.init();
    if (this.localStream) return this.localStream;
    if (!navigator.mediaDevices?.getUserMedia) {
      useVoiceStore.setState({ error: 'Mic requires HTTPS or localhost' });
      return null;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          channelCount: 1,
        },
        video: false,
      });
      this.localStream = stream;
      useVoiceStore.setState({ error: null });

      const ctx = this.ensureAudioContext();
      if (ctx) {
        const src = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        src.connect(analyser);
        this.localAnalyser = analyser;
        this.localData = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
      }

      // Add mic track & connect to all peers currently in the room
      const { members, selfId } = useNetStore.getState();
      for (const m of members) {
        if (m.id === selfId) continue;
        const peer = this.peers.get(m.id);
        if (peer) {
          stream.getAudioTracks().forEach((tr) => peer.pc.addTrack(tr, stream));
          const offer = await peer.pc.createOffer();
          await peer.pc.setLocalDescription(offer);
          netClient.send({ type: 'voice_offer', to: m.id, sdp: offer });
        } else {
          await this.callPeer(m.id);
        }
      }
      return stream;
    } catch {
      useVoiceStore.setState({ micEnabled: false, error: 'Mic permission denied' });
      return null;
    }
  }

  public setTrackEnabled(on: boolean) {
    if (!this.localStream) return;
    for (const tr of this.localStream.getAudioTracks()) {
      tr.enabled = on;
    }
    netClient.updateMeta({ muted: !on });
  }

  public async setMicEnabled(enabled: boolean) {
    if (enabled) {
      const stream = await this.ensureStream();
      if (!stream) return;
      this.setTrackEnabled(true);
      useVoiceStore.setState({ micEnabled: true, error: null });
    } else {
      this.setTrackEnabled(false);
      useVoiceStore.setState({ micEnabled: false, speaking: false });
      const selfId = useNetStore.getState().selfId;
      if (selfId) netRuntime.speakingPeers.delete(selfId);
    }
  }

  private async getOrCreatePeer(peerId: string): Promise<PeerAudio> {
    const existing = this.peers.get(peerId);
    if (existing) return existing;

    const pc = new RTCPeerConnection({ iceServers: getIceServers() });
    const audioEl = document.createElement('audio');
    audioEl.autoplay = true;
    audioEl.setAttribute('playsinline', 'true');

    const entry: PeerAudio = { pc, audioEl, gainNode: null, panner: null, analyser: null, data: null };
    this.peers.set(peerId, entry);

    if (this.localStream) {
      this.localStream.getAudioTracks().forEach((tr) => pc.addTrack(tr, this.localStream!));
    }

    pc.onicecandidate = (e) => {
      if (e.candidate) {
        netClient.send({ type: 'voice_ice', to: peerId, candidate: e.candidate.toJSON() });
      }
    };

    pc.ontrack = (e) => {
      const stream = e.streams[0];
      if (!stream) return;
      audioEl.srcObject = stream;
      audioEl.play().catch(() => {});

      const ctx = this.ensureAudioContext();
      if (ctx) {
        const src = ctx.createMediaStreamSource(stream);
        const gain = ctx.createGain();
        gain.gain.value = useVoiceStore.getState().mutedPeers[peerId] ? 0 : 1;
        const panner = ctx.createStereoPanner();
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        src.connect(analyser);
        src.connect(panner).connect(gain).connect(ctx.destination);
        audioEl.muted = true; // Route through Web Audio graph for stereo panning + analyser
        entry.gainNode = gain;
        entry.panner = panner;
        entry.analyser = analyser;
        entry.data = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
      }
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
        this.closePeer(peerId);
      }
    };

    return entry;
  }

  private async callPeer(peerId: string) {
    try {
      const peer = await this.getOrCreatePeer(peerId);
      const offer = await peer.pc.createOffer();
      await peer.pc.setLocalDescription(offer);
      netClient.send({ type: 'voice_offer', to: peerId, sdp: offer });
    } catch {
      // ignore failed voice offer gracefully
    }
  }

  public applyPeerMute(peerId: string, muted: boolean) {
    const peer = this.peers.get(peerId);
    if (!peer) return;
    if (peer.gainNode) peer.gainNode.gain.value = muted ? 0 : 1;
    else peer.audioEl.muted = muted;
  }

  public resetSpatialGains() {
    const muted = useVoiceStore.getState().mutedPeers;
    for (const [id, peer] of this.peers) {
      if (peer.panner) peer.panner.pan.value = 0;
      if (peer.gainNode) peer.gainNode.gain.value = muted[id] ? 0 : 1;
    }
  }

  public updateSpatialAudio(playerPos: { x: number; y: number; z: number }, playerYaw: number) {
    if (!useVoiceStore.getState().proximityMode) return;
    const muted = useVoiceStore.getState().mutedPeers;
    const rightX = Math.cos(playerYaw);
    const rightZ = -Math.sin(playerYaw);

    for (const [id, peer] of this.peers) {
      if (!peer.gainNode || !peer.panner) continue;
      if (muted[id]) {
        peer.gainNode.gain.value = 0;
        continue;
      }
      const remote = netRuntime.remotePlayers.get(id);
      if (!remote) continue;
      const dx = remote.targetPos[0] - playerPos.x;
      const dy = remote.targetPos[1] - playerPos.y;
      const dz = remote.targetPos[2] - playerPos.z;
      const dist = Math.hypot(dx, dy, dz);
      const vol = Math.max(0, Math.min(1, 1 - (dist - 15) / 170));
      const pan = Math.max(-1, Math.min(1, (dx * rightX + dz * rightZ) / Math.max(dist, 1)));
      peer.gainNode.gain.value = vol;
      peer.panner.pan.value = pan;
    }
  }

  private sampleSpeaking() {
    const computeRms = (an: AnalyserNode | null, buf: Uint8Array | null) => {
      if (!an || !buf) return 0;
      an.getByteTimeDomainData(buf as Uint8Array);
      let sum = 0;
      for (let i = 0; i < buf.length; i++) {
        const v = (buf[i] - 128) / 128;
        sum += v * v;
      }
      return Math.sqrt(sum / buf.length);
    };

    const { micEnabled, pttActive } = useVoiceStore.getState();
    const selfId = useNetStore.getState().selfId;
    if ((micEnabled || pttActive) && this.localAnalyser && this.localData) {
      const loud = computeRms(this.localAnalyser, this.localData) > 0.045;
      if (useVoiceStore.getState().speaking !== loud) useVoiceStore.setState({ speaking: loud });
      if (selfId) {
        if (loud) netRuntime.speakingPeers.add(selfId);
        else netRuntime.speakingPeers.delete(selfId);
      }
    }

    for (const [id, peer] of this.peers) {
      const loud = computeRms(peer.analyser, peer.data) > 0.04;
      if (loud) netRuntime.speakingPeers.add(id);
      else netRuntime.speakingPeers.delete(id);
    }
  }

  private closePeer(id: string) {
    const p = this.peers.get(id);
    if (!p) return;
    p.pc.close();
    p.audioEl.srcObject = null;
    this.peers.delete(id);
    netRuntime.speakingPeers.delete(id);
  }

  public teardown() {
    for (const id of Array.from(this.peers.keys())) this.closePeer(id);
    if (this.localStream) {
      this.localStream.getTracks().forEach((tr) => tr.stop());
      this.localStream = null;
    }
    useVoiceStore.setState({ micEnabled: false, speaking: false, pttActive: false });
  }
}

export const voiceChat = new VoiceChatManager();
