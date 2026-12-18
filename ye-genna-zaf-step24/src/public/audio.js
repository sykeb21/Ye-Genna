class SoundEngine {
  constructor() {
    this.muted = localStorage.getItem('genna_muted') !== 'false';
    this.ctx = null;
  }

  ensureContext() {
    if (this.muted) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  isMuted() {
    return this.muted;
  }

  toggleMute() {
    this.muted = !this.muted;
    localStorage.setItem('genna_muted', String(this.muted));
    if (!this.muted) {
      this.playTap();
    }
    return this.muted;
  }

  playTone(freq, duration = 0.12, type = 'sine', gainPeak = 0.06, delay = 0) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playTap() {
    this.playTone(680, 0.08, 'triangle', 0.045, 0);
  }

  playDrop() {
    this.playTone(523.25, 0.14, 'sine', 0.055, 0);
    this.playTone(659.25, 0.16, 'sine', 0.055, 0.08);
    this.playTone(783.99, 0.24, 'triangle', 0.06, 0.16);
  }

  playOpen() {
    this.playTone(587.33, 0.15, 'triangle', 0.055, 0);
    this.playTone(880, 0.26, 'sine', 0.06, 0.09);
  }
}

export const sound = new SoundEngine();
