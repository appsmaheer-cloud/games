// Pure WebAudio API Multi-Track JRPG Fantasy Online Soundtrack & SFX Engine
// Inspired by classic Japanese online RPGs (Ragnarok / Zelda / Ghibli vibe)
// 100% original synthesized WebAudio — zero external MP3 files required!

const NOTE = {
  _: 0,
  D2: 73.42, E2: 82.41, Fs2: 92.5, G2: 98.0, A2: 110.0, B2: 123.47, Cs3: 138.59,
  D3: 146.83, E3: 164.81, F3: 174.61, Fs3: 185.0, G3: 196.0, A3: 220.0, Bb3: 233.08, B3: 246.94,
  C4: 261.63, Cs4: 277.18, D4: 293.66, E4: 329.63, F4: 349.23, Fs4: 369.99, G4: 392.0, A4: 440.0, Bb4: 466.16, B4: 493.88,
  C5: 523.25, Cs5: 554.37, D5: 587.33, E5: 659.25, F5: 698.46, Fs5: 739.99, G5: 783.99, A5: 880.0, B5: 987.77,
};

// 32-step (4-bar, 8th notes @ ~134 BPM) JRPG Adventure Theme in D Major (Prontera / Ghibli energy!)
const LIGHT_TRACK = {
  stepMs: 224,
  // Heroic flute/ocarina lead melody
  lead: [
    NOTE.Fs5, NOTE._, NOTE.A5, NOTE.G5, NOTE.Fs5, NOTE.E5, NOTE.D5, NOTE._,
    NOTE.E5, NOTE._, NOTE.Fs5, NOTE.E5, NOTE.D5, NOTE._, NOTE.B4, NOTE._,
    NOTE.G5, NOTE._, NOTE.A5, NOTE.B5, NOTE.A5, NOTE.Fs5, NOTE.D5, NOTE._,
    NOTE.E5, NOTE.Fs5, NOTE.G5, NOTE.Fs5, NOTE.E5, NOTE._, NOTE.A4, NOTE._,
  ],
  // Sparkling koto / harp arpeggio (Dmaj -> A -> Bm -> F#m -> G -> D -> Em -> A7)
  arp: [
    NOTE.D4, NOTE.Fs4, NOTE.A4, NOTE.D5, NOTE.Cs4, NOTE.E4, NOTE.A4, NOTE.Cs5,
    NOTE.B3, NOTE.D4, NOTE.Fs4, NOTE.B4, NOTE.Fs3, NOTE.A3, NOTE.Cs4, NOTE.Fs4,
    NOTE.G3, NOTE.B3, NOTE.D4, NOTE.G4, NOTE.D4, NOTE.Fs4, NOTE.A4, NOTE.D5,
    NOTE.E3, NOTE.G3, NOTE.B3, NOTE.E4, NOTE.A3, NOTE.Cs4, NOTE.E4, NOTE.A4,
  ],
  // Warm bassline (every 2 steps)
  bass: [
    NOTE.D2, NOTE._, NOTE.A2, NOTE._, NOTE.Cs3, NOTE._, NOTE.A2, NOTE._,
    NOTE.B2, NOTE._, NOTE.Fs2, NOTE._, NOTE.Fs2, NOTE._, NOTE.Cs3, NOTE._,
    NOTE.G2, NOTE._, NOTE.D3, NOTE._, NOTE.Fs2, NOTE._, NOTE.D3, NOTE._,
    NOTE.E2, NOTE._, NOTE.B2, NOTE._, NOTE.A2, NOTE._, NOTE.E2, NOTE._,
  ],
  // Warm strings pad chord root every 4 steps
  pad: [
    NOTE.D3, NOTE.Cs3, NOTE.B2, NOTE.Fs3, NOTE.G3, NOTE.D3, NOTE.E3, NOTE.A2,
  ],
};

// 32-step Mystical JRPG Shrine / Shadow World Theme (Dorian / Japanese Yo-scale music box + koto)
const SHADOW_TRACK = {
  stepMs: 260,
  lead: [
    NOTE.A4, NOTE._, NOTE.C5, NOTE._, NOTE.D5, NOTE.E5, NOTE.C5, NOTE._,
    NOTE.G4, NOTE._, NOTE.A4, NOTE._, NOTE.E4, NOTE._, NOTE._, NOTE._,
    NOTE.E5, NOTE._, NOTE.G5, NOTE._, NOTE.A5, NOTE.G5, NOTE.E5, NOTE.D5,
    NOTE.C5, NOTE._, NOTE.B4, NOTE.A4, NOTE.A4, NOTE._, NOTE._, NOTE._,
  ],
  arp: [
    NOTE.A3, NOTE.E4, NOTE.A4, NOTE.C5, NOTE.G3, NOTE.D4, NOTE.G4, NOTE.B4,
    NOTE.F3, NOTE.C4, NOTE.F4, NOTE.A4, NOTE.E3, NOTE.B3, NOTE.E4, NOTE.G4,
    NOTE.A3, NOTE.E4, NOTE.A4, NOTE.C5, NOTE.G3, NOTE.D4, NOTE.G4, NOTE.B4,
    NOTE.D3, NOTE.A3, NOTE.D4, NOTE.F4, NOTE.E3, NOTE.B3, NOTE.E4, NOTE.A4,
  ],
  bass: [
    NOTE.A2, NOTE._, NOTE._, NOTE._, NOTE.G2, NOTE._, NOTE._, NOTE._,
    NOTE.G2, NOTE._, NOTE._, NOTE._, NOTE.E2, NOTE._, NOTE._, NOTE._,
    NOTE.A2, NOTE._, NOTE._, NOTE._, NOTE.G2, NOTE._, NOTE._, NOTE._,
    NOTE.D2, NOTE._, NOTE._, NOTE._, NOTE.E2, NOTE._, NOTE._, NOTE._,
  ],
  pad: [NOTE.A3, NOTE.G3, NOTE.F3, NOTE.E3, NOTE.A3, NOTE.G3, NOTE.D3, NOTE.E3],
};

// 32-step Energetic JRPG Boss Battle Theme (D Minor fast heroic orchestral pulse!)
const BOSS_TRACK = {
  stepMs: 165,
  lead: [
    NOTE.D5, NOTE.D5, NOTE.F5, NOTE.G5, NOTE.A5, NOTE._, NOTE.G5, NOTE.F5,
    NOTE.E5, NOTE._, NOTE.C5, NOTE.E5, NOTE.G5, NOTE._, NOTE.F5, NOTE.E5,
    NOTE.D5, NOTE.F5, NOTE.A5, NOTE.Bb4, NOTE.A5, NOTE.G5, NOTE.F5, NOTE.E5,
    NOTE.F5, NOTE.E5, NOTE.D5, NOTE.Cs5, NOTE.D5, NOTE._, NOTE.A4, NOTE._,
  ],
  arp: [
    NOTE.D4, NOTE.A4, NOTE.F4, NOTE.A4, NOTE.D4, NOTE.A4, NOTE.F4, NOTE.A4,
    NOTE.C4, NOTE.G4, NOTE.E4, NOTE.G4, NOTE.C4, NOTE.G4, NOTE.E4, NOTE.G4,
    NOTE.Bb3, NOTE.F4, NOTE.D4, NOTE.F4, NOTE.A3, NOTE.E4, NOTE.Cs4, NOTE.E4,
    NOTE.D4, NOTE.F4, NOTE.A4, NOTE.D5, NOTE.A3, NOTE.Cs4, NOTE.E4, NOTE.A4,
  ],
  bass: [
    NOTE.D2, NOTE.D2, NOTE.D3, NOTE.D2, NOTE.D2, NOTE.D2, NOTE.F3, NOTE.E3,
    NOTE.C4 / 2, NOTE.C4 / 2, NOTE.G2, NOTE.C4 / 2, NOTE.C4 / 2, NOTE.G2, NOTE.A2, NOTE.G2,
    NOTE.Bb3 / 2, NOTE.Bb3 / 2, NOTE.F3 / 2, NOTE.Bb3 / 2, NOTE.A2, NOTE.A2, NOTE.E2, NOTE.A2,
    NOTE.D2, NOTE.D2, NOTE.A2, NOTE.A2, NOTE.D2, NOTE.D2, NOTE.A2, NOTE.D2,
  ],
  pad: [NOTE.D3, NOTE.D3, NOTE.C4 / 2, NOTE.C4 / 2, NOTE.Bb3, NOTE.A3, NOTE.D3, NOTE.A3],
};

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.master = null;
    this.bgmGain = null;
    this.sfxGain = null;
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
      this.master.gain.value = 0.34;
      this.master.connect(this.ctx.destination);

      this.bgmGain = this.ctx.createGain();
      this.bgmGain.gain.value = 0.62;
      this.bgmGain.connect(this.master);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0.95;
      this.sfxGain.connect(this.master);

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
      this.master.gain.setTargetAtTime(this.enabled ? 0.34 : 0.0001, this.ctx.currentTime, 0.08);
    }
    return this.enabled;
  }

  setAtmosphere(mode) {
    if (this.mode === mode) return;
    this.mode = mode;
    this.stepIdx = 0;
    if (this.bgmTimer) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
      this.startAmbientLoop();
    }
  }

  // Synthesized JRPG instrument voices
  playFlute(freq, dur, vol = 0.14) {
    if (!freq || !this.ctx || !this.bgmGain) return;
    const t0 = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const harm = this.ctx.createOscillator();
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    const filt = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();

    osc.type = "triangle";
    osc.frequency.setValueAtTime(freq, t0);
    harm.type = "sine";
    harm.frequency.setValueAtTime(freq * 2, t0);

    // Gentle flute vibrato
    lfo.frequency.setValueAtTime(5.4, t0);
    lfoGain.gain.setValueAtTime(freq * 0.008, t0);
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);

    filt.type = "lowpass";
    filt.frequency.setValueAtTime(2400, t0);

    const hGain = this.ctx.createGain();
    hGain.gain.value = 0.22;

    g.gain.setValueAtTime(0.0008, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + 0.035);
    g.gain.setValueAtTime(vol * 0.85, t0 + dur * 0.65);
    g.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);

    osc.connect(filt);
    harm.connect(hGain);
    hGain.connect(filt);
    filt.connect(g);
    g.connect(this.bgmGain);

    osc.start(t0);
    harm.start(t0);
    lfo.start(t0);
    osc.stop(t0 + dur + 0.04);
    harm.stop(t0 + dur + 0.04);
    lfo.stop(t0 + dur + 0.04);
  }

  playKotoPluck(freq, dur = 0.28, vol = 0.09) {
    if (!freq || !this.ctx || !this.bgmGain) return;
    const t0 = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const filt = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(freq, t0);
    filt.type = "lowpass";
    filt.frequency.setValueAtTime(2800, t0);
    filt.frequency.exponentialRampToValueAtTime(550, t0 + dur);
    g.gain.setValueAtTime(0.0008, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
    osc.connect(filt);
    filt.connect(g);
    g.connect(this.bgmGain);
    osc.start(t0);
    osc.stop(t0 + dur + 0.03);
  }

  playStringPad(freq, dur = 0.9, vol = 0.055) {
    if (!freq || !this.ctx || !this.bgmGain) return;
    const t0 = this.ctx.currentTime;
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const filt = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();

    osc1.type = "sawtooth";
    osc2.type = "triangle";
    osc1.frequency.setValueAtTime(freq, t0);
    osc2.frequency.setValueAtTime(freq * 1.5, t0); // Warm fifth interval!
    filt.type = "lowpass";
    filt.frequency.setValueAtTime(760, t0);

    g.gain.setValueAtTime(0.0008, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + 0.14);
    g.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);

    osc1.connect(filt);
    osc2.connect(filt);
    filt.connect(g);
    g.connect(this.bgmGain);

    osc1.start(t0);
    osc2.start(t0);
    osc1.stop(t0 + dur + 0.04);
    osc2.stop(t0 + dur + 0.04);
  }

  playBass(freq, dur = 0.28, vol = 0.12) {
    if (!freq || !this.ctx || !this.bgmGain) return;
    const t0 = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(freq, t0);
    g.gain.setValueAtTime(0.001, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + 0.014);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(g);
    g.connect(this.bgmGain);
    osc.start(t0);
    osc.stop(t0 + dur + 0.03);
  }

  tone(freq, dur = 0.18, type = "sine", vol = 0.25, slideTo = null) {
    if (!this.enabled || !this.ctx || !this.sfxGain) return;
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
    g.connect(this.sfxGain);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  noise(dur = 0.2, vol = 0.18, lpFreq = 900, dest = null) {
    if (!this.enabled || !this.ctx || !this.sfxGain) return;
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
    g.connect(dest || this.sfxGain);
    src.start(t0);
  }

  startAmbientLoop() {
    if (this.bgmTimer) return;
    const track =
      this.mode === "boss" ? BOSS_TRACK : this.mode === "shadow" ? SHADOW_TRACK : LIGHT_TRACK;

    this.bgmTimer = setInterval(() => {
      if (!this.enabled || !this.ctx || this.ctx.state !== "running") return;
      const idx = this.stepIdx % 32;
      this.stepIdx++;

      const leadFreq = track.lead[idx];
      const arpFreq = track.arp[idx];
      const bassFreq = track.bass[idx];

      if (leadFreq) {
        this.playFlute(
          leadFreq,
          this.mode === "boss" ? 0.24 : 0.42,
          this.mode === "boss" ? 0.14 : 0.13
        );
      }
      if (arpFreq) {
        this.playKotoPluck(arpFreq, this.mode === "shadow" ? 0.44 : 0.28, this.mode === "boss" ? 0.08 : 0.085);
      }
      if (bassFreq) {
        this.playBass(bassFreq, this.mode === "boss" ? 0.2 : 0.36, this.mode === "boss" ? 0.16 : 0.11);
      }
      if (idx % 4 === 0) {
        const padFreq = track.pad[Math.floor(idx / 4) % track.pad.length];
        this.playStringPad(padFreq, (track.stepMs * 4) / 1000, this.mode === "boss" ? 0.07 : 0.055);
      }

      // Light JRPG rhythm percussion (soft taiko + shaker)
      if (this.mode === "boss") {
        if (idx % 2 === 0) this.noise(0.07, 0.08, 220, this.bgmGain);
        if (idx % 4 === 2) this.noise(0.05, 0.05, 2200, this.bgmGain);
      } else if (this.mode === "light") {
        if (idx % 4 === 0) this.noise(0.06, 0.045, 200, this.bgmGain);
        if (idx % 4 === 2) this.noise(0.035, 0.028, 3200, this.bgmGain);
      }
    }, track.stepMs);
  }

  playAttack(role = "ayah", step = 1) {
    if (role === "anak") {
      this.tone(520 + step * 90, 0.14, "sine", 0.2, 880);
    } else if (role === "kakak" || role === "pemanah") {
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
    [293.66, 369.99, 440.0, 587.33].forEach((f, i) => {
      setTimeout(() => this.tone(f, 0.45, "triangle", 0.22), i * 45);
    });
  }

  playPuzzleSolved() {
    [392.0, 493.88, 587.33, 783.99].forEach((f, i) => {
      setTimeout(() => this.tone(f, 0.32, "triangle", 0.2), i * 95);
    });
  }

  playSaveChime() {
    [440.0, 554.37, 659.25, 880.0].forEach((f, i) => {
      setTimeout(() => this.tone(f, 0.42, "sine", 0.2), i * 85);
    });
  }

  playBossTelegraph() {
    this.tone(180, 0.45, "sawtooth", 0.2, 95);
  }

  playVictory() {
    [293.66, 369.99, 440.0, 587.33, 739.99, 880.0].forEach((f, i) => {
      setTimeout(() => this.tone(f, 0.55, "triangle", 0.24), i * 120);
    });
  }
}
