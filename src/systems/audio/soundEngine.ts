/**
 * Procedural Web Audio API sound engine for AOT: WALL CITY.
 * Zero external audio assets required; respects browser autoplay restrictions.
 * Provides:
 * - Speed-reactive wind rush
 * - Tension-reactive cable hum while swinging
 * - Boost-reactive pressurized gas hiss
 * - One-shot SFX: hook launch, anchor clink, release, jump, landing thud, footsteps, discovery bell
 */

const STORAGE_KEY = 'aot_wall_city_audio_v1';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private windGain: GainNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private gasGain: GainNode | null = null;
  private gasFilter: BiquadFilterNode | null = null;
  private cableGain: GainNode | null = null;
  private cableOsc: OscillatorNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;
  private volume = 0.45;
  private unlocked = false;
  private footstepTimer = 0;
  private bellTimer = 18;
  private lastCrateSoundAt = 0;
  private lastSputterAt = 0;
  private listenerX = 0;
  private listenerY = 0;
  private listenerZ = 0;
  private listenerYaw = Math.PI;

  public setListener(x: number, y: number, z: number, yaw: number) {
    this.listenerX = x;
    this.listenerY = y;
    this.listenerZ = z;
    this.listenerYaw = yaw;
  }

  /**
   * Creates a lightweight StereoPannerNode + distance GainNode route to masterGain
   * so distant Titans, explosions, and collapses localize naturally left/right.
   */
  private createSpatialOutput(
    worldPos?: { x: number; y: number; z: number },
    maxDist = 180,
  ): AudioNode | null {
    if (!this.ctx || !this.masterGain) return null;
    if (!worldPos) return this.masterGain;

    const dx = worldPos.x - this.listenerX;
    const dy = worldPos.y - this.listenerY;
    const dz = worldPos.z - this.listenerZ;
    const dist = Math.hypot(dx, dy, dz);
    if (dist > maxDist) return null;

    const atten = Math.max(0.08, Math.pow(1 - dist / maxDist, 1.35));
    // Project relative vector onto listener right axis: right = (cos(yaw), 0, -sin(yaw))
    const rightDot = dx * Math.cos(this.listenerYaw) - dz * Math.sin(this.listenerYaw);
    const panVal = Math.max(-0.92, Math.min(0.92, rightDot / Math.max(dist, 8)));

    const gain = this.ctx.createGain();
    gain.gain.value = atten;
    if (typeof this.ctx.createStereoPanner === 'function') {
      const panner = this.ctx.createStereoPanner();
      panner.pan.value = panVal;
      gain.connect(panner).connect(this.masterGain);
    } else {
      gain.connect(this.masterGain);
    }
    return gain;
  }

  constructor() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (typeof parsed.muted === 'boolean') this.muted = parsed.muted;
        if (typeof parsed.volume === 'number') this.volume = Math.max(0, Math.min(1, parsed.volume));
      }
    } catch {
      // ignore storage errors
    }
  }

  public isMuted() {
    return this.muted;
  }

  public getVolume() {
    return this.volume;
  }

  private persist() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ muted: this.muted, volume: this.volume }));
    } catch {
      // ignore
    }
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
    this.persist();
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : this.volume, this.ctx.currentTime, 0.05);
    }
  }

  public setVolume(vol: number) {
    this.volume = Math.max(0, Math.min(1, vol));
    this.persist();
    if (this.masterGain && this.ctx && !this.muted) {
      this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.05);
    }
  }

  public unlock() {
    if (this.unlocked) {
      if (this.ctx?.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }

    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    try {
      const ctx = new AudioCtx();
      this.ctx = ctx;

      const master = ctx.createGain();
      master.gain.value = this.muted ? 0 : this.volume;
      master.connect(ctx.destination);
      this.masterGain = master;

      // Reusable 2-second filtered noise buffer
      const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buf;

      // Continuous speed-reactive wind bed
      const windSrc = ctx.createBufferSource();
      windSrc.buffer = buf;
      windSrc.loop = true;
      const windFilter = ctx.createBiquadFilter();
      windFilter.type = 'bandpass';
      windFilter.frequency.value = 320;
      windFilter.Q.value = 0.85;
      const windGain = ctx.createGain();
      windGain.gain.value = 0.0;
      windSrc.connect(windFilter).connect(windGain).connect(master);
      windSrc.start();
      this.windFilter = windFilter;
      this.windGain = windGain;

      // Continuous gas jet thruster hiss
      const gasSrc = ctx.createBufferSource();
      gasSrc.buffer = buf;
      gasSrc.loop = true;
      const gasFilter = ctx.createBiquadFilter();
      gasFilter.type = 'bandpass';
      gasFilter.frequency.value = 1800;
      gasFilter.Q.value = 0.6;
      const gasGain = ctx.createGain();
      gasGain.gain.value = 0.0;
      gasSrc.connect(gasFilter).connect(gasGain).connect(master);
      gasSrc.start();
      this.gasFilter = gasFilter;
      this.gasGain = gasGain;

      // Tension-reactive steel cable hum
      const cableOsc = ctx.createOscillator();
      cableOsc.type = 'triangle';
      cableOsc.frequency.value = 140;
      const cableGain = ctx.createGain();
      cableGain.gain.value = 0.0;
      cableOsc.connect(cableGain).connect(master);
      cableOsc.start();
      this.cableOsc = cableOsc;
      this.cableGain = cableGain;

      this.unlocked = true;
    } catch {
      // gracefully ignore audio initialization failure
    }
  }

  public updateLoop(params: {
    speed: number;
    altitude?: number;
    grounded: boolean;
    wallRunning?: boolean;
    horizontalSpeed: number;
    boosting: boolean;
    tension: number;
    active: boolean;
    dt: number;
    distToSpire?: number;
    surface?: 'stone' | 'wood' | 'grass';
  }) {
    if (!this.ctx || !this.unlocked || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime;

    if (!params.active) {
      this.windGain?.gain.setTargetAtTime(0, t, 0.15);
      this.gasGain?.gain.setTargetAtTime(0, t, 0.08);
      this.cableGain?.gain.setTargetAtTime(0, t, 0.1);
      return;
    }

    // Wind rush scales smoothly with velocity + elevation ambience
    const speedNorm = Math.min(params.speed / 42, 1);
    const elevNorm = Math.min((params.altitude || 0) / 55, 1);
    this.windFilter?.frequency.setTargetAtTime(220 + speedNorm * 1450 + elevNorm * 280, t, 0.08);
    this.windGain?.gain.setTargetAtTime(0.02 + elevNorm * 0.06 + speedNorm * 0.22, t, 0.1);

    // Brief steam-vent hiss only during short burst puff (never continuous jet engine!)
    this.gasFilter?.frequency.setTargetAtTime(params.boosting ? 2400 : 1400, t, 0.03);
    this.gasGain?.gain.setTargetAtTime(params.boosting ? 0.14 : 0, t, 0.03);

    // Steel cable tension whine
    const cableAmt = Math.min(1, params.tension);
    this.cableOsc?.frequency.setTargetAtTime(120 + cableAmt * 260, t, 0.05);
    this.cableGain?.gain.setTargetAtTime(cableAmt > 0.08 ? cableAmt * 0.065 : 0, t, 0.06);

    // Distant ambient Archive Spire bell chime
    if ((params.distToSpire ?? 999) < 62) {
      this.bellTimer -= params.dt;
      if (this.bellTimer <= 0) {
        this.bellTimer = 26 + Math.random() * 14;
        this.playDistantBell();
      }
    }

    // Grounded or wall-run footsteps
    if ((params.grounded && params.horizontalSpeed > 2.2) || params.wallRunning) {
      const interval = params.wallRunning
        ? 0.2
        : Math.max(0.22, 0.56 - params.horizontalSpeed * 0.02);
      this.footstepTimer += params.dt;
      if (this.footstepTimer >= interval) {
        this.footstepTimer = 0;
        if (params.wallRunning) {
          this.playWallStep();
        } else {
          this.playFootstep(params.surface);
        }
      }
    } else {
      this.footstepTimer = 0.2;
    }
  }

  public playHookLaunch() {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;
    // Crisp pneumatic zip + short mechanical snap
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(1200, t);
    filter.frequency.exponentialRampToValueAtTime(4200, t + 0.09);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.22, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    src.connect(filter).connect(gain).connect(this.masterGain);
    src.start(t);
    src.stop(t + 0.13);
  }

  public playAnchorImpact() {
    if (!this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(980, t);
    osc.frequency.exponentialRampToValueAtTime(260, t + 0.08);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.14, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    osc.connect(gain).connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.1);
  }

  public playHookRelease() {
    if (!this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(420, t);
    osc.frequency.exponentialRampToValueAtTime(180, t + 0.06);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.08, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
    osc.connect(gain).connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.07);
  }

  public playJump() {
    if (!this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(130, t);
    osc.frequency.exponentialRampToValueAtTime(320, t + 0.12);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.12, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    osc.connect(gain).connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.15);
  }

  public playLanding(impactSpeed: number) {
    if (!this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    const intensity = Math.min(1, Math.max(0.18, impactSpeed / 22));
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(110, t);
    osc.frequency.exponentialRampToValueAtTime(38, t + 0.14);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.28 * intensity, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    osc.connect(gain).connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.17);
  }

  public playFootstep(surface: 'stone' | 'wood' | 'grass' = 'stone') {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    const baseFreq = surface === 'wood' ? 290 : surface === 'grass' ? 520 : 410;
    filter.frequency.value = baseFreq + Math.random() * 140;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(surface === 'grass' ? 0.05 : 0.085, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.055);
    src.connect(filter).connect(gain).connect(this.masterGain);
    src.start(t);
    src.stop(t + 0.06);
  }

  public playWallStep() {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 680 + Math.random() * 160;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.11, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
    src.connect(filter).connect(gain).connect(this.masterGain);
    src.start(t);
    src.stop(t + 0.08);
  }

  public playVault() {
    if (!this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(160, t);
    osc.frequency.exponentialRampToValueAtTime(410, t + 0.14);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.11, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    osc.connect(gain).connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.17);
  }

  public playDistantBell() {
    if (!this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    [261.6, 523.25].forEach((freq, i) => {
      const osc = this.ctx!.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const gain = this.ctx!.createGain();
      gain.gain.setValueAtTime(0.025 / (i + 1), t);
      gain.gain.exponentialRampToValueAtTime(0.0005, t + 2.8);
      osc.connect(gain).connect(this.masterGain!);
      osc.start(t);
      osc.stop(t + 2.9);
    });
  }

  public playGasBurst() {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(2200, t);
    filter.frequency.exponentialRampToValueAtTime(750, t + 0.22);
    filter.Q.value = 0.7;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.32, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
    src.connect(filter).connect(gain).connect(this.masterGain);
    src.start(t);
    src.stop(t + 0.25);
  }

  public playBellDiscovery() {
    if (!this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    [523.25, 659.25, 1046.5].forEach((freq, i) => {
      const osc = this.ctx!.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const gain = this.ctx!.createGain();
      gain.gain.setValueAtTime(0.08 / (i + 1), t);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + 1.4 - i * 0.2);
      osc.connect(gain).connect(this.masterGain!);
      osc.start(t);
      osc.stop(t + 1.45);
    });
  }

  public playCrateImpact(intensity = 0.5, worldPos?: { x: number; y: number; z: number }) {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = performance.now();
    if (now - this.lastCrateSoundAt < 90) return;
    this.lastCrateSoundAt = now;

    const out = this.createSpatialOutput(worldPos, 150);
    if (!out) return;

    const t = this.ctx.currentTime;
    const vol = Math.min(1, Math.max(0.12, intensity));
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    const base = 155 + Math.random() * 65;
    osc.frequency.setValueAtTime(base, t);
    osc.frequency.exponentialRampToValueAtTime(base * 0.42, t + 0.085);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.15 * vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.095);
    osc.connect(gain).connect(out);
    osc.start(t);
    osc.stop(t + 0.1);
  }

  public playTitanStep(
    intensity = 0.5,
    scale = 1.0,
    worldPos?: { x: number; y: number; z: number },
  ) {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const out = this.createSpatialOutput(worldPos, scale > 1.8 ? 280 : 170);
    if (!out) return;
    const t = this.ctx.currentTime;
    const vol = Math.min(1, Math.max(0.05, intensity));
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    const base = Math.max(42, 74 - scale * 16);
    osc.frequency.setValueAtTime(base, t);
    osc.frequency.exponentialRampToValueAtTime(22, t + 0.24);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.32 * vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
    osc.connect(gain).connect(out);
    osc.start(t);
    osc.stop(t + 0.3);
  }

  public playTitanRoar(
    intensity = 0.7,
    worldPos?: { x: number; y: number; z: number },
  ) {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const out = this.createSpatialOutput(worldPos, 320);
    if (!out) return;
    const t = this.ctx.currentTime;
    const vol = Math.min(1, Math.max(0.15, intensity));
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(145, t);
    osc.frequency.exponentialRampToValueAtTime(72, t + 0.65);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(520, t);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.24 * vol, t + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.72);
    osc.connect(filter).connect(gain).connect(out);
    osc.start(t);
    osc.stop(t + 0.75);
  }

  public playBladeSnap() {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const t = this.ctx.currentTime;
    // Sharp metallic box-cutter fracture + ringing steel shard eject
    const ping = this.ctx.createOscillator();
    ping.type = 'square';
    ping.frequency.setValueAtTime(2150, t);
    ping.frequency.exponentialRampToValueAtTime(640, t + 0.14);
    const pGain = this.ctx.createGain();
    pGain.gain.setValueAtTime(0.18, t);
    pGain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    ping.connect(pGain).connect(this.masterGain);
    ping.start(t);
    ping.stop(t + 0.17);

    const clang = this.ctx.createOscillator();
    clang.type = 'triangle';
    clang.frequency.setValueAtTime(1320, t + 0.05);
    clang.frequency.exponentialRampToValueAtTime(420, t + 0.22);
    const cGain = this.ctx.createGain();
    cGain.gain.setValueAtTime(0.11, t + 0.05);
    cGain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
    clang.connect(cGain).connect(this.masterGain);
    clang.start(t + 0.05);
    clang.stop(t + 0.25);

    const snap = this.ctx.createBufferSource();
    snap.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 2600;
    const sGain = this.ctx.createGain();
    sGain.gain.setValueAtTime(0.24, t);
    sGain.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
    snap.connect(filter).connect(sGain).connect(this.masterGain);
    snap.start(t);
    snap.stop(t + 0.08);
  }

  public playLowGasSputter() {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const now = performance.now();
    if (now - this.lastSputterAt < 260) return;
    this.lastSputterAt = now;

    const t = this.ctx.currentTime;
    // Two weak choked valve coughs
    [0, 0.09].forEach((offset, idx) => {
      const src = this.ctx!.createBufferSource();
      src.buffer = this.noiseBuffer!;
      const filter = this.ctx!.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(920 - idx * 240, t + offset);
      filter.Q.value = 2.2;
      const gain = this.ctx!.createGain();
      gain.gain.setValueAtTime(0.14 - idx * 0.04, t + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, t + offset + 0.065);
      src.connect(filter).connect(gain).connect(this.masterGain!);
      src.start(t + offset);
      src.stop(t + offset + 0.07);
    });
  }

  public playTimberCollapse(worldPos?: { x: number; y: number; z: number }) {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const out = this.createSpatialOutput(worldPos, 210);
    if (!out) return;
    const t = this.ctx.currentTime;

    // Cracking wood splinter burst
    const crack = this.ctx.createBufferSource();
    crack.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(760, t);
    filter.frequency.exponentialRampToValueAtTime(210, t + 0.36);
    filter.Q.value = 0.9;
    const cGain = this.ctx.createGain();
    cGain.gain.setValueAtTime(0.32, t);
    cGain.gain.exponentialRampToValueAtTime(0.001, t + 0.38);
    crack.connect(filter).connect(cGain).connect(out);
    crack.start(t);
    crack.stop(t + 0.4);

    // Secondary rumble impact
    const thud = this.ctx.createOscillator();
    thud.type = 'triangle';
    thud.frequency.setValueAtTime(105, t + 0.03);
    thud.frequency.exponentialRampToValueAtTime(32, t + 0.34);
    const tGain = this.ctx.createGain();
    tGain.gain.setValueAtTime(0.28, t + 0.03);
    tGain.gain.exponentialRampToValueAtTime(0.001, t + 0.36);
    thud.connect(tGain).connect(out);
    thud.start(t + 0.03);
    thud.stop(t + 0.38);
  }

  public playBladeSlash() {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(3400, t);
    filter.frequency.exponentialRampToValueAtTime(900, t + 0.14);
    filter.Q.value = 1.6;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.28, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
    src.connect(filter).connect(gain).connect(this.masterGain);
    src.start(t);
    src.stop(t + 0.16);
  }

  public playNapeKill() {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const t = this.ctx.currentTime;
    // Crisp metallic cleave ring + low meaty impact + steam hiss
    const ring = this.ctx.createOscillator();
    ring.type = 'triangle';
    ring.frequency.setValueAtTime(1480, t);
    ring.frequency.exponentialRampToValueAtTime(620, t + 0.22);
    const rGain = this.ctx.createGain();
    rGain.gain.setValueAtTime(0.24, t);
    rGain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
    ring.connect(rGain).connect(this.masterGain);
    ring.start(t);
    ring.stop(t + 0.26);

    const thud = this.ctx.createOscillator();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(140, t);
    thud.frequency.exponentialRampToValueAtTime(38, t + 0.18);
    const tGain = this.ctx.createGain();
    tGain.gain.setValueAtTime(0.36, t);
    tGain.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
    thud.connect(tGain).connect(this.masterGain);
    thud.start(t);
    thud.stop(t + 0.22);

    const steam = this.ctx.createBufferSource();
    steam.buffer = this.noiseBuffer;
    const sFilter = this.ctx.createBiquadFilter();
    sFilter.type = 'highpass';
    sFilter.frequency.setValueAtTime(1100, t);
    const sGain = this.ctx.createGain();
    sGain.gain.setValueAtTime(0.22, t);
    sGain.gain.exponentialRampToValueAtTime(0.001, t + 0.75);
    steam.connect(sFilter).connect(sGain).connect(this.masterGain);
    steam.start(t);
    steam.stop(t + 0.78);
  }

  public playBladeReload() {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    [520, 880].forEach((f, idx) => {
      const osc = this.ctx!.createOscillator();
      osc.type = 'square';
      osc.frequency.setValueAtTime(f, t + idx * 0.08);
      const gain = this.ctx!.createGain();
      gain.gain.setValueAtTime(0.09, t + idx * 0.08);
      gain.gain.exponentialRampToValueAtTime(0.001, t + idx * 0.08 + 0.07);
      osc.connect(gain).connect(this.masterGain!);
      osc.start(t + idx * 0.08);
      osc.stop(t + idx * 0.08 + 0.08);
    });
  }

  public playPlayerDamage() {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(150, t);
    osc.frequency.exponentialRampToValueAtTime(42, t + 0.28);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 380;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.32, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
    osc.connect(filter).connect(gain).connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.32);
  }

  public playRefillChime() {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    [440, 587.3, 880].forEach((freq, i) => {
      const osc = this.ctx!.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const gain = this.ctx!.createGain();
      gain.gain.setValueAtTime(0.09, t + i * 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, t + i * 0.05 + 0.25);
      osc.connect(gain).connect(this.masterGain!);
      osc.start(t + i * 0.05);
      osc.stop(t + i * 0.05 + 0.28);
    });
  }
}

export const soundEngine = new SoundEngine();
