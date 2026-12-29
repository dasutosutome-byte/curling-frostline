// Frostline Curling — synthesized arena audio (WebAudio, no files).
'use strict';
window.FL = window.FL || {};

FL.Audio = {
  ctx: null, master: null, rumbleGain: null, sweepGain: null, muted: false,

  init() {
    if (this.ctx) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
      this.rumbleGain = this.loopNoise(90, 0);    // granite on pebbled ice
      this.sweepGain = this.loopNoise(2600, 0);  // brush swish
    } catch (err) { this.ctx = null; }
  },

  // A looping filtered-noise bed whose gain we ride from the game state.
  loopNoise(freq, gain) {
    const ctx = this.ctx;
    const len = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buffer; src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = freq < 300 ? 'lowpass' : 'bandpass';
    filter.frequency.value = freq;
    filter.Q.value = 0.8;
    const g = ctx.createGain();
    g.gain.value = gain;
    src.connect(filter).connect(g).connect(this.master);
    src.start();
    return g;
  },

  setLevels(rumble, sweep) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    this.rumbleGain.gain.setTargetAtTime(Math.min(0.5, rumble), t, 0.08);
    this.sweepGain.gain.setTargetAtTime(Math.min(0.34, sweep), t, 0.05);
  },

  // The granite "clack" of a take-out, pitched by impact force.
  clack(force) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1150 + Math.min(900, force * 3), t);
    osc.frequency.exponentialRampToValueAtTime(420, t + 0.09);
    const g = ctx.createGain();
    g.gain.setValueAtTime(Math.min(0.6, 0.12 + force / 320), t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    osc.connect(g).connect(this.master);
    osc.start(t); osc.stop(t + 0.16);
  },

  // Short crowd swell when an end is scored.
  cheer(big) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const len = ctx.sampleRate * (big ? 1.6 : 0.9);
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const env = Math.sin(Math.PI * i / len);
      data[i] = (Math.random() * 2 - 1) * env;
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass'; filter.frequency.value = 900; filter.Q.value = 0.5;
    const g = ctx.createGain();
    g.gain.value = big ? 0.4 : 0.22;
    src.connect(filter).connect(g).connect(this.master);
    src.start(t);
  },

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  },
};
