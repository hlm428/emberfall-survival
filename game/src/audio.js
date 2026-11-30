// EMBERFALL — sound: every effect is synthesized with WebAudio.
// One job: small bleeps, chops and howls with no audio files at all.

export function createAudio() {
  const audio = {
    ctx: null, muted: false, crackleT: 0,
    ensure() {
      if (!this.ctx) {
        try {
          const AC = window.AudioContext || window.webkitAudioContext;
          this.ctx = new AC();
        } catch (e) { this.ctx = null; }
      }
      if (this.ctx && this.ctx.state === "suspended") this.ctx.resume();
      return this.ctx;
    },
    tone(freq, dur, type = "sine", vol = 0.12, slideTo = null) {
      if (this.muted) return;
      const ctx = this.ensure();
      if (!ctx) return;
      const t = ctx.currentTime;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(freq, t);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(g).connect(ctx.destination);
      o.start(t);
      o.stop(t + dur + 0.02);
    },
    noise(dur, vol = 0.1, low = 400) {
      if (this.muted) return;
      const ctx = this.ensure();
      if (!ctx) return;
      const t = ctx.currentTime;
      const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const f = ctx.createBiquadFilter();
      f.type = "lowpass";
      f.frequency.value = low;
      const g = ctx.createGain();
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      src.connect(f).connect(g).connect(ctx.destination);
      src.start(t);
    },
    chop(kind) {
      if (kind === "tree") { this.noise(0.09, 0.16, 900); this.tone(140, 0.08, "triangle", 0.1, 70); }
      else if (kind === "rock") { this.tone(220, 0.06, "square", 0.07, 120); this.noise(0.05, 0.1, 2400); }
      else { this.tone(520, 0.07, "sine", 0.1, 760); }
    },
    swing() { this.noise(0.12, 0.07, 1800); },
    hit() { this.tone(190, 0.1, "square", 0.12, 90); this.noise(0.08, 0.12, 1200); },
    bite() { this.tone(110, 0.25, "sawtooth", 0.16, 55); this.noise(0.15, 0.12, 700); },
    howl() {
      this.tone(420, 0.9, "sine", 0.05, 640);
      this.tone(630, 0.9, "sine", 0.03, 840);
    },
    eat() { this.tone(340, 0.09, "sine", 0.12, 480); this.tone(480, 0.12, "sine", 0.1, 640); },
    cook() { this.noise(0.25, 0.08, 600); this.tone(300, 0.2, "triangle", 0.08, 520); },
    craft() { this.tone(440, 0.1, "triangle", 0.1); this.tone(660, 0.14, "triangle", 0.1); },
    build() {
      this.tone(180, 0.08, "square", 0.09, 120);
      this.tone(240, 0.08, "square", 0.09, 160);
      this.tone(320, 0.12, "square", 0.09, 220);
    },
    sleep() { this.tone(392, 0.4, "sine", 0.07, 330); this.tone(523, 0.6, "sine", 0.06, 440); },
    dawn() { this.tone(523, 0.25, "triangle", 0.08); this.tone(659, 0.25, "triangle", 0.08); this.tone(784, 0.4, "triangle", 0.08); },
    dusk() { this.tone(330, 0.4, "triangle", 0.07, 220); },
    death() {
      this.tone(220, 0.5, "sawtooth", 0.1, 110);
      this.tone(165, 0.8, "sawtooth", 0.1, 82);
    },
    click() { this.tone(600, 0.05, "sine", 0.07); },
    // Campfire crackle: called from the loop while a fire is on screen.
    crackle(dt) {
      this.crackleT -= dt;
      if (this.crackleT <= 0) {
        this.crackleT = 0.4 + Math.random() * 1.4;
        this.noise(0.04, 0.03, 3000);
      }
    },
    toggleMute() {
      this.muted = !this.muted;
      return this.muted;
    },
  };
  return audio;
}
