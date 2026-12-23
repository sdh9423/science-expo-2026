// Web Audio API 기반 프로시저럴 사운드 합성기 (외부 파일 불필요)

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  ensureContext() {
    if (this.muted) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  playTone(freq, duration, type = 'sine', volume = 0.14, slideTo = null) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + duration);
    }
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  playNoise(duration, volume = 0.18, lowpassFreq = 1200) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const bufferSize = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(lowpassFreq, ctx.currentTime);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start();
  }

  shoot() {
    this.playTone(540, 0.09, 'triangle', 0.1, 220);
  }

  hit() {
    this.playTone(145, 0.12, 'triangle', 0.16, 48);
    this.playNoise(0.065, 0.13, 2600);
    this.playTone(760, 0.035, 'triangle', 0.055, 240);
  }

  dash() {
    this.playTone(320, 0.14, 'sine', 0.12, 780);
  }

  skill() {
    this.playTone(440, 0.18, 'square', 0.09, 880);
  }

  explosion() {
    this.playNoise(0.35, 0.25, 650);
    this.playTone(110, 0.3, 'sawtooth', 0.18, 35);
  }

  reaction() {
    this.playTone(523.25, 0.1, 'triangle', 0.13);
    setTimeout(() => this.playTone(659.25, 0.12, 'triangle', 0.13), 60);
    setTimeout(() => this.playTone(783.99, 0.2, 'sine', 0.15), 120);
  }

  pickup() {
    this.playTone(660, 0.09, 'sine', 0.12, 990);
  }

  shield() {
    this.playTone(280, 0.22, 'sine', 0.12, 420);
  }

  countdown(final = false) {
    this.playTone(final ? 880 : 440, final ? 0.25 : 0.12, 'triangle', 0.15);
  }

  victory() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      setTimeout(() => this.playTone(n, 0.22, 'triangle', 0.16), idx * 100);
    });
  }
}

export const sound = new SoundEngine();
