// ============================================================
// ことり村 — ほのぼの Web Audio サウンド＆鳥のさえずり・BGM
// ============================================================

export class CozyAudio {
  constructor() {
    this.ctx = null;
    this.sfxEnabled = true;
    this.bgmEnabled = false;
    this.bgmTimer = null;
    this.bgmStep = 0;
  }

  ensureCtx() {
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

  tone(freq, { type = 'sine', duration = 0.2, gain = 0.12, delay = 0, slideTo = null } = {}) {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureCtx();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
    }

    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(gain, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playPlace() {
    // 木琴風のやわらかい「ぽん♪」
    this.tone(349.23, { type: 'triangle', duration: 0.12, gain: 0.13 });
    this.tone(523.25, { type: 'sine', duration: 0.18, gain: 0.11, delay: 0.05 });
    this.tone(698.46, { type: 'sine', duration: 0.22, gain: 0.09, delay: 0.1 });
  }

  playSynergy() {
    const notes = [587.33, 739.99, 880.0, 1174.66];
    notes.forEach((f, i) => {
      this.tone(f, { type: 'sine', duration: 0.28, gain: 0.085, delay: i * 0.065 });
    });
  }

  playRemove() {
    this.tone(360, { type: 'triangle', duration: 0.12, gain: 0.1, slideTo: 220 });
  }

  playSplash() {
    // ちゃぷん♪ とやさしい水音
    this.tone(420, { type: 'sine', duration: 0.11, gain: 0.1, slideTo: 680 });
    this.tone(620, { type: 'sine', duration: 0.14, gain: 0.08, delay: 0.055, slideTo: 920 });
  }

  playChirp(pitch = 1.0, voice = null) {
    // かわいい鳥のさえずり（ニワトリのコケッコー・フクロウのホーホー対応）
    if (voice === 'rooster') {
      const r = Math.max(0.75, Math.min(1.25, pitch / 0.78));
      this.tone(540 * r, { type: 'triangle', duration: 0.08, gain: 0.1, slideTo: 700 * r });
      this.tone(620 * r, { type: 'triangle', duration: 0.09, gain: 0.1, delay: 0.085, slideTo: 860 * r });
      this.tone(760 * r, { type: 'triangle', duration: 0.24, gain: 0.11, delay: 0.18, slideTo: 580 * r });
      return;
    }
    const p = Math.max(0.55, Math.min(1.45, pitch));
    if (p < 0.72) {
      // フクロウ風の「ホーホー」
      this.tone(420 * p, { type: 'sine', duration: 0.18, gain: 0.11, slideTo: 360 * p });
      this.tone(400 * p, { type: 'sine', duration: 0.22, gain: 0.09, delay: 0.17, slideTo: 330 * p });
    } else {
      // 小鳥の「チュンピヨ♪」
      this.tone(1180 * p, { type: 'sine', duration: 0.075, gain: 0.085, slideTo: 1620 * p });
      this.tone(1380 * p, { type: 'sine', duration: 0.095, gain: 0.08, delay: 0.085, slideTo: 1860 * p });
    }
  }

  playHeart(pitch = 1.0, voice = null) {
    this.playChirp(pitch, voice);
    this.tone(783.99, { type: 'sine', duration: 0.16, gain: 0.07, delay: 0.11 });
    this.tone(1046.5, { type: 'sine', duration: 0.22, gain: 0.065, delay: 0.17 });
  }

  playEgg() {
    // たまご獲得のやさしいポコン音
    this.tone(740, { type: 'sine', duration: 0.1, gain: 0.075, slideTo: 980 });
    this.tone(1174.66, { type: 'sine', duration: 0.16, gain: 0.06, delay: 0.055 });
  }

  playFanfare() {
    const chord = [523.25, 659.25, 783.99, 987.77, 1046.5];
    chord.forEach((f, i) => {
      this.tone(f, { type: 'triangle', duration: 0.42, gain: 0.095, delay: i * 0.08 });
    });
  }

  playLevelUp(level = 2) {
    const notes = level >= 5
      ? [523.25, 659.25, 783.99, 1046.5, 1318.5]
      : [493.88, 659.25, 783.99, 987.77];
    notes.forEach((f, i) => {
      this.tone(f, { type: 'sine', duration: 0.24, gain: 0.09, delay: i * 0.055 });
    });
  }

  playClick() {
    this.tone(560, { type: 'sine', duration: 0.055, gain: 0.055 });
  }

  playError() {
    this.tone(240, { type: 'triangle', duration: 0.14, gain: 0.09, slideTo: 190 });
  }

  // やさしいそよ風オルゴールBGM（Gメジャーペンタトニック）
  toggleBgm(forceState) {
    const next = typeof forceState === 'boolean' ? forceState : !this.bgmEnabled;
    this.bgmEnabled = next;
    if (this.bgmEnabled) {
      this.ensureCtx();
      this.startBgmLoop();
    } else {
      this.stopBgmLoop();
    }
    return this.bgmEnabled;
  }

  startBgmLoop() {
    this.stopBgmLoop();
    const melody = [
      587.33, 0, 659.25, 783.99, 880.00, 0, 783.99, 659.25,
      587.33, 0, 493.88, 587.33, 659.25, 0, 0, 0,
      783.99, 0, 880.00, 987.77, 880.00, 0, 783.99, 659.25,
      587.33, 659.25, 493.88, 0, 440.00, 0, 0, 0,
    ];
    const bass = [
      293.66, 0, 0, 0, 220.00, 0, 0, 0,
      246.94, 0, 0, 0, 196.00, 0, 0, 0,
      293.66, 0, 0, 0, 220.00, 0, 0, 0,
      196.00, 0, 220.00, 0, 293.66, 0, 0, 0,
    ];

    this.bgmTimer = setInterval(() => {
      if (!this.bgmEnabled || !this.ctx || this.ctx.state !== 'running') return;
      const idx = this.bgmStep % melody.length;
      const m = melody[idx];
      const b = bass[idx];
      const now = this.ctx.currentTime;

      if (m > 0) {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(m, now);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.028, now + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.52);
        osc.connect(g);
        g.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.56);
      }
      if (b > 0) {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(b, now);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.02, now + 0.03);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.82);
        osc.connect(g);
        g.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.88);
      }

      this.bgmStep++;
    }, 410);
  }

  stopBgmLoop() {
    if (this.bgmTimer) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }
}
