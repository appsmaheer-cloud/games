// Soothing Acoustic Felt-Piano, Warm Harp & Gentle Chime Audio Engine
// Redesigned for zero ear-fatigue / zero dizziness during long family sessions:
// - Zero harsh sawtooth BGM oscillators, zero pitch-wobble vibrato LFO, zero shrill high octave-5 loops!
// - Sparse pentatonic phrases every 1.6s–2.2s with generous peaceful silence (like Breath of the Wild / File City Twilight).

const NOTE = {
  _: 0,
  D2: 73.42, E2: 82.41, Fs2: 92.5, G2: 98.0, A2: 110.0, B2: 123.47,
  D3: 146.83, E3: 164.81, F3: 174.61, Fs3: 185.0, G3: 196.0, A3: 220.0, Bb3: 233.08, B3: 246.94,
  C4: 261.63, Cs4: 277.18, D4: 293.66, E4: 329.63, F4: 349.23, Fs4: 369.99, G4: 392.0, A4: 440.0, B4: 493.88,
  C5: 523.25, D5: 587.33,
};

// Calm Exploration Theme (1.65s per step = 26.4s peaceful cycle with ~45% rests!)
const CALM_LIGHT_PHRASES = {
  stepMs: 1650,
  piano: [
    NOTE.A4, NOTE._, NOTE.Fs4, NOTE.D4,
    NOTE._, NOTE.E4, NOTE.Fs4, NOTE._,
    NOTE.B4, NOTE._, NOTE.A4, NOTE.Fs4,
    NOTE.E4, NOTE._, NOTE.D4, NOTE._,
  ],
  harp: [
    NOTE.D3, NOTE.A3, NOTE._, NOTE.Fs3,
    NOTE.G3, NOTE._, NOTE.D3, NOTE.A3,
    NOTE.B3, NOTE.Fs3, NOTE._, NOTE.D4,
    NOTE.A3, NOTE.E3, NOTE._, NOTE._,
  ],
  pad: [NOTE.D3, NOTE.G3, NOTE.B2, NOTE.A2],
};

// Calm Mystical Shadow Realm Theme (1.85s per step, warm A-minor pentatonic)
const CALM_SHADOW_PHRASES = {
  stepMs: 1850,
  piano: [
    NOTE.E4, NOTE._, NOTE.G4, NOTE.A4,
    NOTE._, NOTE.D4, NOTE.E4, NOTE._,
    NOTE.C5, NOTE._, NOTE.A4, NOTE.G4,
    NOTE._, NOTE.E4, NOTE._, NOTE._,
  ],
  harp: [
    NOTE.A3, NOTE._, NOTE.E3, NOTE.C4,
    NOTE.G3, NOTE._, NOTE.D3, NOTE._,
    NOTE.F3, NOTE.C4, NOTE._, NOTE.E3,
    NOTE.A3, NOTE._, NOTE._, NOTE._,
  ],
  pad: [NOTE.A2, NOTE.G2, NOTE.F3 / 2, NOTE.E2],
};

// Warm Tactical RPG Battle / Boss Pulse (0.85s per step — heroic warm marimba + cello, zero piercing highs!)
const TACTICAL_BATTLE_PHRASES = {
  stepMs: 820,
  piano: [
    NOTE.D4, NOTE._, NOTE.F4, NOTE.G4,
    NOTE.A4, NOTE._, NOTE.G4, NOTE.F4,
    NOTE.E4, NOTE._, NOTE.C4, NOTE.E4,
    NOTE.D4, NOTE._, NOTE.A3, NOTE._,
  ],
  harp: [
    NOTE.D3, NOTE.A3, NOTE.D3, NOTE.A3,
    NOTE.C4 / 2, NOTE.G3, NOTE.C4 / 2, NOTE.G3,
    NOTE.Bb3 / 2, NOTE.F3, NOTE.A2, NOTE.E3,
    NOTE.D3, NOTE.A3, NOTE.D3, NOTE._,
  ],
  pad: [NOTE.D3, NOTE.C4 / 2, NOTE.Bb3 / 2, NOTE.A2],
};

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.bgmMuted = false;
    this.master = null;
    this.bgmGain = null;
    this.sfxGain = null;
    this.bgmTimer = null;
    this.stepIdx = 0;
    this.mode = "light"; // "light" | "shadow" | "boss" | "tactical"
  }

  unlock() {
    if (!this.enabled) return;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.30;
      this.master.connect(this.ctx.destination);

      // Gentle, non-fatiguing background music bus
      this.bgmGain = this.ctx.createGain();
      this.bgmGain.gain.value = this.bgmMuted ? 0.0001 : 0.24;
      this.bgmGain.connect(this.master);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0.92;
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
      this.master.gain.setTargetAtTime(this.enabled ? 0.30 : 0.0001, this.ctx.currentTime, 0.1);
    }
    return this.enabled;
  }

  toggleBgmOnly() {
    this.bgmMuted = !this.bgmMuted;
    if (!this.ctx && !this.bgmMuted) this.unlock();
    if (this.bgmGain && this.ctx) {
      this.bgmGain.gain.setTargetAtTime(this.bgmMuted ? 0.0001 : 0.24, this.ctx.currentTime, 0.15);
    }
    return !this.bgmMuted;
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

  // Warm Felt-Piano Note (pure sine + soft octave overtone, warm 880Hz lowpass, long natural decay, zero vibrato!)
  playFeltPiano(freq, dur = 2.4, vol = 0.095) {
    if (!freq || !this.ctx || !this.bgmGain || this.bgmMuted) return;
    const t0 = this.ctx.currentTime;
    const fund = this.ctx.createOscillator();
    const overtone = this.ctx.createOscillator();
    const overGain = this.ctx.createGain();
    const filt = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();

    fund.type = "sine";
    fund.frequency.setValueAtTime(freq, t0);
    overtone.type = "triangle";
    overtone.frequency.setValueAtTime(freq * 2, t0);
    overGain.gain.setValueAtTime(0.10, t0);
    overGain.gain.exponentialRampToValueAtTime(0.01, t0 + 0.35);

    filt.type = "lowpass";
    filt.frequency.setValueAtTime(920, t0);
    filt.frequency.exponentialRampToValueAtTime(420, t0 + dur);

    g.gain.setValueAtTime(0.0005, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + 0.032);
    g.gain.exponentialRampToValueAtTime(0.0006, t0 + dur);

    fund.connect(filt);
    overtone.connect(overGain);
    overGain.connect(filt);
    filt.connect(g);
    g.connect(this.bgmGain);

    fund.start(t0);
    overtone.start(t0);
    fund.stop(t0 + dur + 0.05);
    overtone.stop(t0 + dur + 0.05);
  }

  // Soft Acoustic Harp Pluck (warm triangle wave through gentle 780Hz filter)
  playWarmHarp(freq, dur = 1.9, vol = 0.068) {
    if (!freq || !this.ctx || !this.bgmGain || this.bgmMuted) return;
    const t0 = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const filt = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();

    osc.type = "triangle";
    osc.frequency.setValueAtTime(freq, t0);
    filt.type = "lowpass";
    filt.frequency.setValueAtTime(780, t0);
    filt.frequency.exponentialRampToValueAtTime(310, t0 + dur);

    g.gain.setValueAtTime(0.0005, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + 0.022);
    g.gain.exponentialRampToValueAtTime(0.0006, t0 + dur);

    osc.connect(filt);
    filt.connect(g);
    g.connect(this.bgmGain);

    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  // Deep Soft Ambient Air Pad (pure dual-sine fifth, 460Hz lowpass, ultra-gentle swell)
  playWarmAirPad(freq, dur = 4.6, vol = 0.034) {
    if (!freq || !this.ctx || !this.bgmGain || this.bgmMuted) return;
    const t0 = this.ctx.currentTime;
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const g = this.ctx.createGain();

    osc1.type = "sine";
    osc2.type = "sine";
    osc1.frequency.setValueAtTime(freq, t0);
    osc2.frequency.setValueAtTime(freq * 1.5, t0);

    g.gain.setValueAtTime(0.0005, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + 0.85);
    g.gain.exponentialRampToValueAtTime(0.0006, t0 + dur);

    osc1.connect(g);
    osc2.connect(g);
    g.connect(this.bgmGain);

    osc1.start(t0);
    osc2.start(t0);
    osc1.stop(t0 + dur + 0.06);
    osc2.stop(t0 + dur + 0.06);
  }

  startAmbientLoop() {
    if (this.bgmTimer) return;
    const track =
      this.mode === "boss" || this.mode === "tactical"
        ? TACTICAL_BATTLE_PHRASES
        : this.mode === "shadow"
        ? CALM_SHADOW_PHRASES
        : CALM_LIGHT_PHRASES;

    this.bgmTimer = setInterval(() => {
      if (!this.enabled || this.bgmMuted || !this.ctx || this.ctx.state !== "running") return;
      const idx = this.stepIdx % 16;
      this.stepIdx++;

      const pNote = track.piano[idx];
      const hNote = track.harp[idx];
      const isBattle = this.mode === "boss" || this.mode === "tactical";

      if (pNote) {
        this.playFeltPiano(pNote, isBattle ? 1.15 : 2.6, isBattle ? 0.095 : 0.088);
      }
      if (hNote) {
        this.playWarmHarp(hNote, isBattle ? 0.95 : 2.1, isBattle ? 0.075 : 0.062);
      }
      if (idx % 4 === 0) {
        const padFreq = track.pad[Math.floor(idx / 4) % track.pad.length];
        this.playWarmAirPad(padFreq, (track.stepMs * 4) / 1000, isBattle ? 0.042 : 0.032);
      }
    }, track.stepMs);
  }

  tone(freq, dur = 0.18, type = "sine", vol = 0.22, slideTo = null) {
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

  noise(dur = 0.2, vol = 0.16, lpFreq = 850, dest = null) {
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

  playAttack(role = "ayah", step = 1) {
    if (role === "anak") {
      this.tone(420 + step * 70, 0.14, "sine", 0.18, 680);
    } else if (role === "kakak" || role === "pemanah") {
      this.tone(540, 0.1, "triangle", 0.16, 290);
    } else {
      this.noise(0.11, 0.15, 1200 + step * 240);
      this.tone(220 + step * 35, 0.1, "triangle", 0.12, 110);
    }
  }

  playHit(heavy = false) {
    this.tone(heavy ? 135 : 185, 0.12, "triangle", 0.24, 65);
    this.noise(0.08, 0.14, 680);
  }

  playTacticalCommand() {
    this.tone(440, 0.09, "sine", 0.16, 587.33);
  }

  playFinishReady() {
    [392.0, 523.25, 659.25].forEach((f, i) => {
      setTimeout(() => this.tone(f, 0.24, "triangle", 0.18), i * 55);
    });
  }

  playJump() {
    this.tone(220, 0.14, "sine", 0.14, 390);
  }

  playSmoke() {
    this.noise(0.32, 0.15, 460);
  }

  playCoopBlast() {
    [293.66, 369.99, 440.0, 587.33].forEach((f, i) => {
      setTimeout(() => this.tone(f, 0.42, "triangle", 0.20), i * 45);
    });
  }

  playPuzzleSolved() {
    [329.63, 392.0, 493.88, 659.25].forEach((f, i) => {
      setTimeout(() => this.tone(f, 0.34, "sine", 0.18), i * 95);
    });
  }

  playSaveChime() {
    [392.0, 493.88, 587.33, 783.99].forEach((f, i) => {
      setTimeout(() => this.tone(f, 0.40, "sine", 0.17), i * 85);
    });
  }

  playBossTelegraph() {
    this.tone(165, 0.40, "triangle", 0.18, 95);
  }

  playVictory() {
    [293.66, 369.99, 440.0, 587.33, 659.25].forEach((f, i) => {
      setTimeout(() => this.tone(f, 0.50, "sine", 0.20), i * 115);
    });
  }
}
