// Procedural WebAudio: engine drone tied to throttle, wind, rain patter, radio blips,
// touchdown thump, warning horn. No audio files, no network. Starts on first user gesture.
export class SoundDeck {
  constructor() { this.ctx = null; this.muted = false; }
  ensure() {
    if (this.ctx) { if (this.ctx.state === "suspended") this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = this.ctx = new AC();
    this.master = ctx.createGain(); this.master.gain.value = 0.5; this.master.connect(ctx.destination);
    // Engine: two detuned saws through a lowpass, pitch follows throttle.
    this.engGain = ctx.createGain(); this.engGain.gain.value = 0;
    this.engFilter = ctx.createBiquadFilter(); this.engFilter.type = "lowpass"; this.engFilter.frequency.value = 420;
    this.oscA = ctx.createOscillator(); this.oscA.type = "sawtooth"; this.oscA.frequency.value = 55;
    this.oscB = ctx.createOscillator(); this.oscB.type = "square"; this.oscB.frequency.value = 110.5;
    const gB = ctx.createGain(); gB.gain.value = 0.35;
    this.oscA.connect(this.engFilter); this.oscB.connect(gB); gB.connect(this.engFilter);
    this.engFilter.connect(this.engGain); this.engGain.connect(this.master);
    this.oscA.start(); this.oscB.start();
    // Wind/rain: filtered noise buffer.
    const len = ctx.sampleRate * 2, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; d[i] = last * 3.2; }
    this.noise = ctx.createBufferSource(); this.noise.buffer = buf; this.noise.loop = true;
    this.windFilter = ctx.createBiquadFilter(); this.windFilter.type = "bandpass"; this.windFilter.frequency.value = 600; this.windFilter.Q.value = 0.6;
    this.windGain = ctx.createGain(); this.windGain.gain.value = 0;
    this.noise.connect(this.windFilter); this.windFilter.connect(this.windGain); this.windGain.connect(this.master);
    this.noise.start();
  }
  update(throttle, speedKt, rain, flying) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, m = this.muted ? 0 : 1;
    this.engGain.gain.setTargetAtTime(flying ? (0.05 + throttle * 0.16) * m : 0.012 * m, t, 0.1);
    const f = 48 + throttle * 95;
    this.oscA.frequency.setTargetAtTime(f, t, 0.08);
    this.oscB.frequency.setTargetAtTime(f * 2.01, t, 0.08);
    this.engFilter.frequency.setTargetAtTime(300 + throttle * 900, t, 0.1);
    this.windGain.gain.setTargetAtTime(Math.min(0.22, speedKt / 900 + rain * 0.12) * m, t, 0.15);
    this.windFilter.frequency.setTargetAtTime(420 + speedKt * 4 + rain * 500, t, 0.15);
  }
  blip(freq = 880, dur = 0.09, type = "sine", vol = 0.12) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(vol, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    o.connect(g); g.connect(this.master); o.start(); o.stop(ctx.currentTime + dur);
  }
  radio() { this.blip(1240, 0.07, "square", 0.05); setTimeout(() => this.blip(1560, 0.07, "square", 0.05), 90); }
  horn() { this.blip(392, 0.35, "sawtooth", 0.14); setTimeout(() => this.blip(392, 0.35, "sawtooth", 0.14), 420); }
  thump(hard) { this.blip(hard ? 70 : 95, 0.22, "sine", hard ? 0.4 : 0.22); }
  chime() { [660, 880, 1320].forEach((f, i) => setTimeout(() => this.blip(f, 0.22, "sine", 0.1), i * 110)); }
  splash() { this.blip(240, 0.3, "triangle", 0.16); }
  toggleMute() { this.muted = !this.muted; return this.muted; }
}
