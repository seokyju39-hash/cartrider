class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted: boolean = false;

  private getContext(): AudioContext | null {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public setMuted(mute: boolean) {
    this.muted = mute;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  private tone(
    freq: number,
    duration: number,
    type: OscillatorType = 'square',
    volume: number = 0.07,
    delay: number = 0,
    endFreq?: number
  ) {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.01);
  }

  public playCountdownBeep(isGo: boolean) {
    if (isGo) {
      this.tone(880, 0.25, 'triangle', 0.1, 0, 1046.5);
    } else {
      this.tone(440, 0.12, 'triangle', 0.08, 0);
    }
  }

  public playBoost() {
    this.tone(240, 0.26, 'sawtooth', 0.08, 0, 780);
    this.tone(480, 0.22, 'triangle', 0.07, 0.04, 980);
  }

  public playNitroReady() {
    this.tone(659.25, 0.08, 'triangle', 0.08, 0);
    this.tone(987.77, 0.12, 'triangle', 0.08, 0.07);
  }

  public playItemPickup() {
    this.tone(587.33, 0.07, 'square', 0.06, 0);
    this.tone(880, 0.11, 'square', 0.06, 0.06);
  }

  public playItemUse() {
    this.tone(523.25, 0.12, 'triangle', 0.08, 0, 880);
  }

  public playHitTrap() {
    this.tone(260, 0.18, 'sawtooth', 0.09, 0, 95);
  }

  public playShieldBlock() {
    this.tone(740, 0.08, 'triangle', 0.08, 0, 1180);
  }

  public playTrapDrop() {
    this.tone(420, 0.1, 'triangle', 0.07, 0, 210);
  }

  public playProjectileLaunch() {
    this.tone(360, 0.14, 'sawtooth', 0.07, 0, 860);
    this.tone(620, 0.1, 'triangle', 0.06, 0.03, 980);
  }

  public playDisruptionHit() {
    this.tone(310, 0.12, 'square', 0.07, 0, 120);
    this.tone(190, 0.16, 'sawtooth', 0.07, 0.08, 85);
  }

  public playLapComplete() {
    this.tone(523.25, 0.09, 'triangle', 0.08, 0);
    this.tone(659.25, 0.09, 'triangle', 0.08, 0.09);
    this.tone(783.99, 0.16, 'triangle', 0.08, 0.18);
  }

  public playQuizOpen() {
    this.tone(587.33, 0.08, 'triangle', 0.09, 0);
    this.tone(880, 0.14, 'triangle', 0.09, 0.08);
  }

  public playQuizCorrect() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => this.tone(n, 0.11, 'triangle', 0.09, idx * 0.07));
  }

  public playQuizWrong() {
    this.tone(220, 0.15, 'sawtooth', 0.08, 0, 165);
    this.tone(165, 0.2, 'sawtooth', 0.08, 0.14, 120);
  }

  public playFinishVictory() {
    const melody = [
      { f: 523.25, d: 0.1, t: 0 },
      { f: 659.25, d: 0.1, t: 0.1 },
      { f: 783.99, d: 0.1, t: 0.2 },
      { f: 1046.5, d: 0.24, t: 0.31 },
      { f: 783.99, d: 0.11, t: 0.57 },
      { f: 1046.5, d: 0.34, t: 0.69 },
    ];
    melody.forEach((m) => this.tone(m.f, m.d, 'triangle', 0.09, m.t));
  }
}

export const soundEngine = new SoundEngine();
