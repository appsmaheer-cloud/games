// Pure WebAudio API Procedural Temple Soundtrack & SFX Engine
// Zero external MP3 dependencies — 100% original synthesized warm audio!

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.master = null;
    this.bgmTimer = null;
    this.stepIdx = 0;
    this.mode = "light"; // "light" | "shadow" | "boss"
  }

  unlock() {
    if (!this.enabled) return;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.28;
      this.master.connect(this.ctx.destination);
      this.startAmbientLoop();
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
  }

  toggleMute() {
    this.enabled = !this.enabled;
    if (!this.ctx && this.enabled) this.unlock();
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.enabled ? 0.28 : 0.0001, this.ctx.currentTime, 0.08);
    }
    return this.enabled;
  }

  setAtmosphere(mode) {
    this.mode = mode;
  }

  tone(freq, dur = 0.18, type = "sine", vol = 0.25, slideTo = null) {
    if (!this.enabled || !this.ctx || !this.master) return;
    const t0 = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
    }
    g.gain.setValueAtTime(0.001, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  noise(dur = 0.2, vol = 0.18, lpFreq = 900) {
    if (!this.enabled || !this.ctx || !this.master) return;
    const t0 = this.ctx.currentTime;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filt = this.ctx.createBiquadFilter();
    filt.type = "lowpass";
    filt.frequency.value = lpFreq;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);

    src.connect(filt);
    filt.connect(g);
    g.connect(this.master);
    src.start(t0);
  }

  startAmbientLoop() {
    if (this.bgmTimer) return;
    const scales = {
      // Warm Pentatonic Lydian temple harp
      light: [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 392.0],
      // Mystical Shadow World minor bell
      shadow: [220.0, 261.63, 293.66, 329.63, 392.0, 440.0, 329.63, 261.63],
      // Heroic Boss Battle ostinato
      boss: [146.83, 146.83, 174.61, 196.0, 220.0, 196.0, 174.61, 164.81],
    };

    this.bgmTimer = setInterval(() => {
      if (!this.enabled || !this.ctx || this.ctx.state !== "running") return;
      const notes = scales[this.mode] || scales.light;
      const f = notes[this.stepIdx % notes.length];
      this.stepIdx++;

      if (this.mode === "boss") {
        this.tone(f, 0.32, "triangle", 0.14);
        if (this.stepIdx % 2 === 1) this.noise(0.09, 0.08, 240);
      } else {
        this.tone(f, 0.65, this.mode === "shadow" ? "sine" : "triangle", 0.08);
      }
    }, 520);
  }

  playAttack(role = "ayah", step = 1) {
    if (role === "anak") {
      this.tone(520 + step * 90, 0.14, "sine", 0.2, 880);
    } else if (role === "pemanah") {
      this.tone(680, 0.1, "triangle", 0.18, 320);
    } else {
      this.noise(0.11, 0.18, 1400 + step * 300);
      this.tone(240 + step * 40, 0.1, "sawtooth", 0.12, 110);
    }
  }

  playHit(heavy = false) {
    this.tone(heavy ? 140 : 190, 0.12, "triangle", 0.28, 65);
    this.noise(0.08, 0.16, 700);
  }

  playJump() {
    this.tone(220, 0.14, "sine", 0.15, 420);
  }

  playSmoke() {
    this.noise(0.35, 0.18, 480);
  }

  playCoopBlast() {
    [261.6, 329.6, 392.0, 523.3].forEach((f, i) => {
      setTimeout(() => this.tone(f, 0.45, "triangle", 0.22), i * 45);
    });
  }

  playPuzzleSolved() {
    [392.0, 493.88, 587.33, 783.99].forEach((f, i) => {
      setTimeout(() => this.tone(f, 0.32, "triangle", 0.2), i * 95);
    });
  }

  playBossTelegraph() {
    this.tone(180, 0.45, "sawtooth", 0.2, 95);
  }

  playVictory() {
    [261.63, 329.63, 392.0, 523.25, 659.25, 783.99].forEach((f, i) => {
      setTimeout(() => this.tone(f, 0.55, "triangle", 0.24), i * 120);
    });
  }
}
