/**
 * Original procedural Web Audio adaptive battle score for AOT: WALL CITY.
 * Zero copyrighted audio assets. Crossfades three layers smoothly based on gameplay intensity:
 *   1. Calm Watch Drone (low D-minor fifth pad)
 *   2. Tension Percussion Pulse (taiko-style beat when Titans are close/chasing)
 *   3. Assault / Shifter Brass Ostinato (driving rhythmic swells during ODM combat & boss fights)
 */

const OSTINATO_HZ = [146.83, 174.61, 196.0, 220.0, 174.61, 164.81, 146.83, 130.81]; // D3 F3 G3 A3 F3 E3 D3 C3

class AdaptiveMusic {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private droneGain: GainNode | null = null;
  private tensionGain: GainNode | null = null;
  private assaultGain: GainNode | null = null;
  private brassOsc: OscillatorNode | null = null;
  private brassFilter: BiquadFilterNode | null = null;
  private unlocked = false;
  private beatAccum = 0;
  private stepIdx = 0;

  public unlock() {
    if (this.unlocked) {
      if (this.ctx?.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    try {
      const ctx = new AudioCtx();
      this.ctx = ctx;

      const master = ctx.createGain();
      master.gain.value = 0;
      master.connect(ctx.destination);
      this.masterGain = master;

      // Layer 1: Calm atmospheric D-minor drone (D2 + A2)
      const droneGain = ctx.createGain();
      droneGain.gain.value = 0.0;
      const droneFilter = ctx.createBiquadFilter();
      droneFilter.type = 'lowpass';
      droneFilter.frequency.value = 260;
      [73.42, 110.0].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        osc.type = i === 0 ? 'triangle' : 'sine';
        osc.frequency.value = freq;
        const g = ctx.createGain();
        g.gain.value = i === 0 ? 0.45 : 0.28;
        osc.connect(g).connect(droneFilter);
        osc.start();
      });
      droneFilter.connect(droneGain).connect(master);
      this.droneGain = droneGain;

      // Layer 2: Tension percussion sub-bus
      const tensionGain = ctx.createGain();
      tensionGain.gain.value = 0.0;
      tensionGain.connect(master);
      this.tensionGain = tensionGain;

      // Layer 3: Driving Assault / Shifter brass ostinato
      const assaultGain = ctx.createGain();
      assaultGain.gain.value = 0.0;
      const brassOsc = ctx.createOscillator();
      brassOsc.type = 'sawtooth';
      brassOsc.frequency.value = OSTINATO_HZ[0];
      const brassFilter = ctx.createBiquadFilter();
      brassFilter.type = 'lowpass';
      brassFilter.frequency.value = 520;
      brassFilter.Q.value = 1.4;
      brassOsc.connect(brassFilter).connect(assaultGain).connect(master);
      brassOsc.start();
      this.brassOsc = brassOsc;
      this.brassFilter = brassFilter;
      this.assaultGain = assaultGain;

      this.unlocked = true;
    } catch {
      // gracefully ignore audio initialization failure
    }
  }

  private playTaikoHit(accent: boolean) {
    if (!this.ctx || !this.tensionGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(accent ? 102 : 82, t);
    osc.frequency.exponentialRampToValueAtTime(34, t + 0.16);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(accent ? 0.42 : 0.22, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.19);
    osc.connect(g).connect(this.tensionGain);
    osc.start(t);
    osc.stop(t + 0.2);
  }

  public update(params: {
    active: boolean;
    enabled: boolean;
    volume: number;
    tension: number; // 0..1
    assault: number; // 0..1
    dt: number;
  }) {
    if (!this.ctx || !this.unlocked || !this.masterGain) return;
    if (this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime;

    const targetMaster = params.active && params.enabled ? params.volume * 0.24 : 0;
    this.masterGain.gain.setTargetAtTime(targetMaster, t, 0.25);

    if (targetMaster < 0.002) return;

    this.droneGain?.gain.setTargetAtTime(0.32 + params.tension * 0.2, t, 0.4);
    this.tensionGain?.gain.setTargetAtTime(params.tension * 0.75, t, 0.28);
    this.assaultGain?.gain.setTargetAtTime(params.assault * 0.16, t, 0.24);
    this.brassFilter?.frequency.setTargetAtTime(420 + params.assault * 620, t, 0.2);

    // 114 BPM 8th-note rhythmic pulse
    const beatLen = 60 / 114 / 2;
    this.beatAccum += params.dt;
    if (this.beatAccum >= beatLen) {
      this.beatAccum -= beatLen;
      const idx = this.stepIdx % 8;
      this.stepIdx++;

      if (params.tension > 0.15 && (idx === 0 || idx === 3 || idx === 6 || (params.assault > 0.35 && idx % 2 === 0))) {
        this.playTaikoHit(idx === 0 || idx === 4);
      }

      if (this.brassOsc && params.assault > 0.12) {
        this.brassOsc.frequency.setTargetAtTime(OSTINATO_HZ[idx], t, 0.025);
      }
    }
  }
}

export const adaptiveMusic = new AdaptiveMusic();
