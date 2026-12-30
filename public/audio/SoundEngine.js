// Multi-Choice Soothing Acoustic RPG Audio Engine (6 Selectable Calm Presets!)
// Zero sawtooth BGM, zero pitch-wobble vibrato LFO, zero dizzying high loops.

const NOTE = {
  _: 0,
  D2: 73.42, E2: 82.41, Fs2: 92.5, G2: 98.0, A2: 110.0, B2: 123.47,
  C3: 130.81, D3: 146.83, E3: 164.81, F3: 174.61, Fs3: 185.0, G3: 196.0, A3: 220.0, Bb3: 233.08, B3: 246.94,
  C4: 261.63, Cs4: 277.18, D4: 293.66, E4: 329.63, F4: 349.23, Fs4: 369.99, G4: 392.0, A4: 440.0, B4: 493.88,
  C5: 523.25, D5: 587.33,
};

export const MUSIC_PRESETS = [
  { id: "mati", name: "🔇 Matikan Musik (Default)", desc: "Hanya efek suara (SFX) bersih — tanpa pusing" },
  { id: "ambient_alam", name: "🍃 Angin Kastil Tenang", desc: "Suara angin alam lembut tanpa melodi berulang" },
  { id: "senja", name: "🌿 Senja Kastil", desc: "Piano lembut & harpa hangat" },
  { id: "sakura", name: "🌸 Taman Sakura", desc: "Petikan koto tenang & lonceng" },
  { id: "hutan", name: "🌊 Hutan Embun", desc: "Alunan alam & pad hangat" },
  { id: "lentera", name: "🌙 Lentera Malam", desc: "Kotak musik santai fokus teka-teki" },
];

const TRACK_LIBRARY = {
  senja: {
    stepMs: 1650,
    piano: [
      NOTE.A4, NOTE._, NOTE.Fs4, NOTE.D4, NOTE._, NOTE.E4, NOTE.Fs4, NOTE._,
      NOTE.B4, NOTE._, NOTE.A4, NOTE.Fs4, NOTE.E4, NOTE._, NOTE.D4, NOTE._,
    ],
    harp: [
      NOTE.D3, NOTE.A3, NOTE._, NOTE.Fs3, NOTE.G3, NOTE._, NOTE.D3, NOTE.A3,
      NOTE.B3, NOTE.Fs3, NOTE._, NOTE.D4, NOTE.A3, NOTE.E3, NOTE._, NOTE._,
    ],
    pad: [NOTE.D3, NOTE.G3, NOTE.B2, NOTE.A2],
  },
  sakura: {
    stepMs: 1450,
    piano: [
      NOTE.E4, NOTE.G4, NOTE.A4, NOTE._, NOTE.C5, NOTE._, NOTE.A4, NOTE.G4,
      NOTE.E4, NOTE._, NOTE.D4, NOTE.E4, NOTE.G4, NOTE._, NOTE.E4, NOTE._,
    ],
    harp: [
      NOTE.A3, NOTE.E3, NOTE._, NOTE.C4, NOTE.G3, NOTE.D3, NOTE._, NOTE.B3,
      NOTE.F3, NOTE.C4, NOTE._, NOTE.A3, NOTE.E3, NOTE.B3, NOTE._, NOTE._,
    ],
    pad: [NOTE.A2, NOTE.G2, NOTE.F3 / 2, NOTE.E2],
  },
  hutan: {
    stepMs: 1950,
    piano: [
      NOTE.C4, NOTE._, NOTE.E4, NOTE._, NOTE.G4, NOTE._, NOTE.D4, NOTE._,
      NOTE.F4, NOTE._, NOTE.E4, NOTE._, NOTE.C4, NOTE._, NOTE._, NOTE._,
    ],
    harp: [
      NOTE.C3, NOTE._, NOTE.G3, NOTE._, NOTE.F3, NOTE._, NOTE.C3, NOTE._,
      NOTE.A3, NOTE._, NOTE.E3, NOTE._, NOTE.G3, NOTE._, NOTE.C3, NOTE._,
    ],
    pad: [NOTE.C3, NOTE.F3 / 2, NOTE.A2, NOTE.G2],
  },
  ps1: {
    stepMs: 920,
    piano: [
      NOTE.D4, NOTE._, NOTE.F4, NOTE.G4, NOTE.A4, NOTE._, NOTE.G4, NOTE.F4,
      NOTE.E4, NOTE._, NOTE.C4, NOTE.E4, NOTE.D4, NOTE._, NOTE.A3, NOTE._,
    ],
    harp: [
      NOTE.D3, NOTE.A3, NOTE.D3, NOTE.A3, NOTE.C3, NOTE.G3, NOTE.C3, NOTE.G3,
      NOTE.Bb3 / 2, NOTE.F3, NOTE.A2, NOTE.E3, NOTE.D3, NOTE.A3, NOTE.D3, NOTE._,
    ],
    pad: [NOTE.D3, NOTE.C3, NOTE.Bb3 / 2, NOTE.A2],
  },
  lentera: {
    stepMs: 1750,
    piano: [
      NOTE.G4, NOTE._, NOTE.B4, NOTE.D5, NOTE._, NOTE.B4, NOTE.A4, NOTE._,
      NOTE.Fs4, NOTE._, NOTE.A4, NOTE.B4, NOTE.G4, NOTE._, NOTE._, NOTE._,
    ],
    harp: [
      NOTE.G3, NOTE.D3, NOTE._, NOTE.B3, NOTE.E3, NOTE.B3, NOTE._, NOTE.G3,
      NOTE.C3, NOTE.G3, NOTE._, NOTE.D3, NOTE.G3, NOTE._, NOTE._, NOTE._,
    ],
    pad: [NOTE.G2, NOTE.E2, NOTE.C3, NOTE.D3],
  },
};

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    // Default OFF so nobody ever gets dizzy! Players can opt-in via Musik button.
    this.presetId = "mati";
    try {
      const saved = localStorage.getItem("lbw_bgm_preset_v2");
      if (saved && MUSIC_PRESETS.some((p) => p.id === saved)) {
        this.presetId = saved;
      }
    } catch {}
    this.bgmMuted = this.presetId === "mati";
    this.master = null;
    this.bgmGain = null;
    this.sfxGain = null;
    this.bgmTimer = null;
    this.stepIdx = 0;
    this.mode = "light";
  }

  getMusicPreset() {
    return this.presetId;
  }

  setMusicPreset(presetId) {
    if (!MUSIC_PRESETS.some((p) => p.id === presetId)) return this.presetId;
    this.presetId = presetId;
    this.bgmMuted = presetId === "mati";
    try {
      localStorage.setItem("lbw_bgm_preset_v2", presetId);
    } catch {}
    if (!this.ctx && !this.bgmMuted) this.unlock();
    if (this.bgmGain && this.ctx) {
      this.bgmGain.gain.setTargetAtTime(this.bgmMuted ? 0.0001 : 0.24, this.ctx.currentTime, 0.14);
    }
    this.stepIdx = 0;
    if (this.bgmTimer) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
      if (!this.bgmMuted) this.startAmbientLoop();
    } else if (!this.bgmMuted && this.ctx) {
      this.startAmbientLoop();
    }
    return this.presetId;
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

      this.bgmGain = this.ctx.createGain();
      this.bgmGain.gain.value = this.bgmMuted ? 0.0001 : 0.24;
      this.bgmGain.connect(this.master);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0.92;
      this.sfxGain.connect(this.master);

      if (!this.bgmMuted) this.startAmbientLoop();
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
    if (this.bgmMuted) {
      this.setMusicPreset(this.presetId === "mati" ? "ambient_alam" : this.presetId);
      return true;
    }
    this.setMusicPreset("mati");
    return false;
  }

  setAtmosphere(mode) {
    this.mode = mode;
  }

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
    overGain.gain.setValueAtTime(this.presetId === "lentera" ? 0.16 : 0.09, t0);
    overGain.gain.exponentialRampToValueAtTime(0.01, t0 + 0.35);

    filt.type = "lowpass";
    filt.frequency.setValueAtTime(this.presetId === "sakura" ? 1100 : 880, t0);
    filt.frequency.exponentialRampToValueAtTime(380, t0 + dur);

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

  playWarmHarp(freq, dur = 1.9, vol = 0.068) {
    if (!freq || !this.ctx || !this.bgmGain || this.bgmMuted) return;
    const t0 = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const filt = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();

    osc.type = "triangle";
    osc.frequency.setValueAtTime(freq, t0);
    filt.type = "lowpass";
    filt.frequency.setValueAtTime(760, t0);
    filt.frequency.exponentialRampToValueAtTime(300, t0 + dur);

    g.gain.setValueAtTime(0.0005, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + 0.022);
    g.gain.exponentialRampToValueAtTime(0.0006, t0 + dur);

    osc.connect(filt);
    filt.connect(g);
    g.connect(this.bgmGain);

    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  playWarmAirPad(freq, dur = 4.6, vol = 0.032) {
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
    if (this.bgmTimer || this.bgmMuted) return;
    if (this.presetId === "ambient_alam") {
      // Pure gentle breeze noise swell — zero looping melody!
      this.bgmTimer = setInterval(() => {
        if (!this.enabled || this.bgmMuted || !this.ctx || this.ctx.state !== "running") return;
        this.noise(3.4, 0.045, 340, this.bgmGain);
      }, 3600);
      this.noise(3.4, 0.045, 340, this.bgmGain);
      return;
    }
    const track = TRACK_LIBRARY[this.presetId] || TRACK_LIBRARY.senja;

    this.bgmTimer = setInterval(() => {
      if (!this.enabled || this.bgmMuted || !this.ctx || this.ctx.state !== "running") return;
      const idx = this.stepIdx % 16;
      this.stepIdx++;

      const pNote = track.piano[idx];
      const hNote = track.harp[idx];
      const durScale = track.stepMs < 1100 ? 1.25 : 2.5;

      if (pNote) this.playFeltPiano(pNote, durScale, 0.088);
      if (hNote) this.playWarmHarp(hNote, durScale * 0.85, 0.062);
      if (idx % 4 === 0) {
        const padFreq = track.pad[Math.floor(idx / 4) % track.pad.length];
        this.playWarmAirPad(padFreq, (track.stepMs * 4) / 1000, 0.032);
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
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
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
    if (role === "anak") this.tone(420 + step * 70, 0.14, "sine", 0.18, 680);
    else if (role === "kakak" || role === "pemanah") this.tone(540, 0.1, "triangle", 0.16, 290);
    else {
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
    [392.0, 523.25, 659.25].forEach((f, i) => setTimeout(() => this.tone(f, 0.24, "triangle", 0.18), i * 55));
  }

  playJump() { this.tone(220, 0.14, "sine", 0.14, 390); }
  playSmoke() { this.noise(0.32, 0.15, 460); }
  playCoopBlast() { [293.66, 369.99, 440.0, 587.33].forEach((f, i) => setTimeout(() => this.tone(f, 0.42, "triangle", 0.20), i * 45)); }
  playPuzzleSolved() { [329.63, 392.0, 493.88, 659.25].forEach((f, i) => setTimeout(() => this.tone(f, 0.34, "sine", 0.18), i * 95)); }
  playSaveChime() { [392.0, 493.88, 587.33, 783.99].forEach((f, i) => setTimeout(() => this.tone(f, 0.40, "sine", 0.17), i * 85)); }
  playBossTelegraph() { this.tone(165, 0.40, "triangle", 0.18, 95); }
  playVictory() { [293.66, 369.99, 440.0, 587.33, 659.25].forEach((f, i) => setTimeout(() => this.tone(f, 0.50, "sine", 0.20), i * 115)); }
}
