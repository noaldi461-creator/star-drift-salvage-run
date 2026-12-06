// STAR DRIFT: Salvage Run — synthesized sound effects.
// One file, one job: every sound is made with the Web Audio API, no audio
// files. The context is created on the first user gesture, so it never
// throws on load, and the mute state survives in localStorage.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    try {
      this.muted = localStorage.getItem('stardrift_muted') === '1';
    } catch {
      this.muted = false;
    }
    this.thrustOsc = null;
    this.thrustGain = null;
    this.thrustFilter = null;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.5;
      this.master.connect(this.ctx.destination);
    } catch {
      this.ctx = null;
    }
  }

  setMuted(muted) {
    this.muted = muted;
    try {
      localStorage.setItem('stardrift_muted', muted ? '1' : '0');
    } catch { /* storage unavailable: mute still applies this session */ }
    if (this.master) this.master.gain.value = muted ? 0 : 0.5;
    if (muted) this.stopThrust();
  }

  tone(freq, dur, type, vol, slideTo) {
    if (!this.ctx || !this.master) return;
    try {
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, t);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
      gain.gain.setValueAtTime(vol || 0.2, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    } catch { /* audio is decoration: never break the game */ }
  }

  noiseBurst(dur, vol, lowpass) {
    if (!this.ctx || !this.master) return;
    try {
      const t = this.ctx.currentTime;
      const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
      const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = this.ctx.createBufferSource();
      src.buffer = buffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = lowpass || 1200;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(vol || 0.3, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.master);
      src.start(t);
    } catch { /* audio is decoration: never break the game */ }
  }

  click() { this.tone(660, 0.07, 'square', 0.08); }
  pickup() {
    this.tone(740, 0.09, 'sine', 0.16);
    setTimeout(() => this.tone(1108, 0.12, 'sine', 0.14), 60);
  }
  discover() {
    this.tone(523, 0.12, 'triangle', 0.16);
    setTimeout(() => this.tone(784, 0.16, 'triangle', 0.16), 90);
    setTimeout(() => this.tone(1046, 0.2, 'triangle', 0.12), 180);
  }
  explosion() { this.noiseBurst(0.5, 0.4, 900); this.tone(90, 0.4, 'sawtooth', 0.2, 40); }
  alarm() {
    this.tone(880, 0.14, 'square', 0.1);
    setTimeout(() => this.tone(660, 0.14, 'square', 0.1), 170);
  }
  dock() { this.tone(392, 0.12, 'triangle', 0.16); setTimeout(() => this.tone(587, 0.2, 'triangle', 0.16), 110); }
  buy() { this.tone(988, 0.08, 'sine', 0.15); setTimeout(() => this.tone(1318, 0.14, 'sine', 0.13), 70); }
  denied() { this.tone(180, 0.16, 'square', 0.1, 120); }
  win() {
    [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => this.tone(f, 0.25, 'triangle', 0.16), i * 130));
  }
  lose() { this.tone(330, 0.5, 'sawtooth', 0.14, 110); this.noiseBurst(0.6, 0.2, 500); }

  startThrust() {
    if (!this.ctx || !this.master || this.thrustOsc) return;
    try {
      const t = this.ctx.currentTime;
      this.thrustOsc = this.ctx.createOscillator();
      this.thrustOsc.type = 'sawtooth';
      this.thrustOsc.frequency.value = 70;
      this.thrustFilter = this.ctx.createBiquadFilter();
      this.thrustFilter.type = 'lowpass';
      this.thrustFilter.frequency.value = 320;
      this.thrustGain = this.ctx.createGain();
      this.thrustGain.gain.setValueAtTime(0.0001, t);
      this.thrustGain.gain.exponentialRampToValueAtTime(0.06, t + 0.15);
      this.thrustOsc.connect(this.thrustFilter);
      this.thrustFilter.connect(this.thrustGain);
      this.thrustGain.connect(this.master);
      this.thrustOsc.start(t);
    } catch {
      this.thrustOsc = null;
    }
  }

  stopThrust() {
    if (!this.thrustOsc || !this.ctx) return;
    try {
      const t = this.ctx.currentTime;
      this.thrustGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
      const osc = this.thrustOsc;
      setTimeout(() => { try { osc.stop(); } catch { /* already stopped */ } }, 150);
    } catch { /* ignore */ }
    this.thrustOsc = null;
  }
}
