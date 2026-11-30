// Som 100% sintetizado com Web Audio (sem arquivos): efeitos curtos + música
// procedural que muda com o lugar (praia, interior, caverna) e no combate.
// O navegador só libera o áudio depois do primeiro toque, então tudo espera isso.
import { settings, onSettings } from './settings.js';

const NOTE = n => 440 * Math.pow(2, (n - 69) / 12); // número MIDI → Hz

// progressões (graus em MIDI a partir da tônica) por clima
const MOODS = {
  beach:  { root: 60, prog: [[0, 4, 7], [-3, 0, 4], [-7, -3, 0], [-5, -1, 2]], scale: [0, 2, 4, 7, 9], drums: 'shaker', lead: 'triangle', swing: 0.12 },
  indoor: { root: 62, prog: [[0, 4, 7], [5, 9, 12], [-3, 0, 4], [-5, -1, 2]], scale: [0, 2, 4, 7, 9], drums: 'soft', lead: 'sine', swing: 0.08 },
  cave:   { root: 57, prog: [[0, 3, 7], [0, 3, 7], [-4, 0, 3], [-2, 2, 5]], scale: [0, 3, 5, 7, 10], drums: 'drip', lead: 'sine', swing: 0, sparse: true },
  combat: { root: 57, prog: [[0, 3, 7], [-4, 0, 3], [-2, 2, 5], [-5, -1, 2]], scale: [0, 3, 5, 7, 10], drums: 'fight', lead: 'square', swing: 0, fast: 1.25 },
};

export class Sound {
  constructor() {
    this.ctx = null; this.mood = 'beach'; this.want = 'beach';
    this.step = 0; this.next = 0; this.lastStep = 0;
    const unlock = () => this.unlock();
    addEventListener('pointerdown', unlock, { capture: true });
    addEventListener('keydown', unlock, { capture: true });
    onSettings(() => this.applyVolumes());
    document.addEventListener('visibilitychange', () => { if (!this.ctx) return; document.hidden ? this.ctx.suspend() : this.ctx.resume(); });
  }

  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended' && !document.hidden) this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try { this.ctx = new AC(); } catch { return; }
    const c = this.ctx;
    this.master = c.createGain(); this.master.connect(c.destination);
    // compressor leve para os golpes não estourarem
    this.comp = c.createDynamicsCompressor(); this.comp.threshold.value = -14; this.comp.ratio.value = 4;
    this.comp.connect(this.master);
    this.sfxBus = c.createGain(); this.sfxBus.connect(this.comp);
    this.musicBus = c.createGain(); this.musicBus.connect(this.comp);
    // eco suave só na música
    this.delay = c.createDelay(1); this.delay.delayTime.value = 0.31;
    this.fb = c.createGain(); this.fb.gain.value = 0.28;
    this.wet = c.createGain(); this.wet.gain.value = 0.22;
    this.delay.connect(this.fb); this.fb.connect(this.delay); this.delay.connect(this.wet); this.wet.connect(this.musicBus);
    // ruído reaproveitado (ondas, passos, chocalho)
    const len = c.sampleRate;
    this.noise = c.createBuffer(1, len, c.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.applyVolumes();
    this.next = c.currentTime + 0.1;
    this.timer = setInterval(() => this.schedule(), 90);
  }

  applyVolumes() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(settings.masterVolume / 100, t, 0.05);
    this.sfxBus.gain.setTargetAtTime(settings.sfxOn ? settings.sfxVolume / 100 : 0, t, 0.05);
    this.musicBus.gain.setTargetAtTime(settings.musicOn ? (settings.musicVolume / 100) * 0.55 : 0, t, 0.3);
  }

  // escolhe a trilha: lugar + combate
  setMood(place, combat) {
    this.want = combat && settings.combatMusic ? 'combat' : (MOODS[place] ? place : 'beach');
  }

  // ---------------- blocos básicos ----------------
  // fala em balbucio (sílabas curtas com tom variando pelas letras); voice: high, mid, low, squeak, robot, none
  voice(text = '', voice = 'mid', vol = 1) {
    if (!this.ctx || voice === 'none' || !settings.voicesOn) return;
    const V = { high: [520, 'triangle', 0, 1.25], mid: [320, 'square', 1800, 1.18], low: [170, 'sawtooth', 900, 1.12], squeak: [900, 'sine', 0, 1.4], robot: [240, 'square', 1400, 1] }[voice] || [320, 'square', 1800, 1.18];
    const [base, type, filter, spread] = V;
    const chars = String(text).replace(/\s+/g, ' ').slice(0, 60);
    const n = Math.min(14, Math.max(2, Math.ceil(chars.length / 3)));
    let t = this.ctx.currentTime + 0.02;
    const v = 0.11 * vol * settings.voiceVolume / 100;
    for (let i = 0; i < n; i++) {
      const code = chars.charCodeAt((i * 3) % Math.max(1, chars.length)) || 97;
      const f = voice === 'robot' ? base : base * Math.pow(spread, ((code * 7) % 9) - 4) ;
      const dur = 0.05 + ((code % 3) * 0.015);
      this.tone(f, t, dur, { type, vol: v, attack: 0.006, filter, slide: voice === 'squeak' ? 1.3 : voice === 'robot' ? 1 : 0.92 });
      t += dur + 0.025 + (code % 5 === 0 ? 0.05 : 0);
    }
  }
  tone(f, t, dur, { type = 'sine', vol = 0.3, attack = 0.005, release = null, slide = 0, bus = this.sfxBus, filter = 0, detune = 0 } = {}) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); o.detune.value = detune;
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, f * slide), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + (release ?? dur));
    let out = o;
    if (filter) { const bq = c.createBiquadFilter(); bq.type = 'lowpass'; bq.frequency.value = filter; o.connect(bq); out = bq; }
    out.connect(g); g.connect(bus);
    o.start(t); o.stop(t + (release ?? dur) + 0.05);
    return g;
  }
  hiss(t, dur, { vol = 0.2, type = 'bandpass', freq = 2000, q = 1, sweep = 0, bus = this.sfxBus, attack = 0.003 } = {}) {
    const c = this.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noise; s.loop = true;
    f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
    if (sweep) f.frequency.exponentialRampToValueAtTime(Math.max(40, freq * sweep), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(bus);
    s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05);
  }

  // ---------------- efeitos ----------------
  play(name, k = 1) {
    if (!this.ctx || !settings.sfxOn || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime + 0.005, r = (a, b) => a + Math.random() * (b - a);
    switch (name) {
      case 'swing': this.hiss(t, 0.16, { vol: 0.25, freq: r(900, 1300), sweep: 3, q: 2.5 }); break;
      case 'punch': this.hiss(t, 0.09, { vol: 0.2, freq: 700, sweep: 2, q: 2 }); break;
      case 'hit': // pancada: grave que cai + estalo
        this.tone(r(150, 180), t, 0.16, { type: 'sine', vol: 0.6, slide: 0.35 });
        this.hiss(t, 0.07, { vol: 0.35, freq: 2500, q: 0.8 });
        this.tone(r(520, 600), t, 0.05, { type: 'square', vol: 0.08, filter: 2000 });
        break;
      case 'kill':
        this.tone(120, t, 0.35, { type: 'sine', vol: 0.7, slide: 0.3 });
        this.hiss(t, 0.25, { vol: 0.35, freq: 1500, sweep: 0.2, q: 0.7 });
        [72, 76, 79].forEach((n, i) => this.tone(NOTE(n), t + 0.08 + i * 0.06, 0.18, { type: 'triangle', vol: 0.12 }));
        break;
      case 'miss': this.hiss(t, 0.22, { vol: 0.14, freq: 600, sweep: 0.5, q: 1.5 }); this.tone(330, t, 0.15, { type: 'triangle', vol: 0.06, slide: 0.7 }); break;
      case 'hurt':
        this.tone(r(420, 460), t, 0.22, { type: 'square', vol: 0.14, slide: 0.45, filter: 1800 });
        this.tone(110, t, 0.18, { type: 'sine', vol: 0.5, slide: 0.5 });
        break;
      case 'death': [67, 64, 60, 55].forEach((n, i) => this.tone(NOTE(n), t + i * 0.18, 0.4, { type: 'triangle', vol: 0.2, release: 0.45 })); this.tone(90, t + 0.3, 0.8, { vol: 0.4, slide: 0.5 }); break;
      case 'bow': this.tone(r(180, 200), t, 0.22, { type: 'triangle', vol: 0.3, slide: 1.4 }); this.hiss(t + 0.02, 0.2, { vol: 0.12, freq: 3000, sweep: 0.4, q: 2 }); break;
      case 'shoot': this.tone(r(300, 340), t, 0.18, { type: 'sine', vol: 0.18, slide: 0.4 }); this.hiss(t, 0.12, { vol: 0.12, type: 'lowpass', freq: 900 }); break;
      case 'eat': for (let i = 0; i < 3; i++) this.hiss(t + i * 0.2, 0.07, { vol: 0.3, freq: r(1200, 2200), q: 3 }); break;
      case 'heal': [72, 76, 79, 84].forEach((n, i) => this.tone(NOTE(n), t + 0.55 + i * 0.07, 0.25, { type: 'sine', vol: 0.15 })); break;
      case 'pickup': this.tone(NOTE(79), t, 0.08, { type: 'square', vol: 0.08, filter: 3000 }); this.tone(NOTE(86), t + 0.07, 0.14, { type: 'square', vol: 0.08, filter: 3000 }); break;
      case 'drop': this.tone(NOTE(67), t, 0.08, { type: 'triangle', vol: 0.12 }); this.tone(NOTE(60), t + 0.06, 0.12, { type: 'triangle', vol: 0.12 }); break;
      case 'equip': this.hiss(t, 0.05, { vol: 0.2, freq: 4000, q: 4 }); this.tone(NOTE(84), t + 0.03, 0.1, { type: 'triangle', vol: 0.1 }); break;
      case 'alert': this.tone(NOTE(81), t, 0.07, { type: 'square', vol: 0.07, filter: 2500 }); this.tone(NOTE(88), t + 0.06, 0.1, { type: 'square', vol: 0.07, filter: 2500 }); break;
      case 'clank': this.tone(1400, t, 0.12, { type: 'square', vol: 0.06, slide: 0.9, filter: 3000 }); this.tone(2100, t, 0.2, { type: 'triangle', vol: 0.05 }); break;
      case 'breath': this.hiss(t, 0.55, { vol: 0.09, type: 'bandpass', freq: 650, q: 0.7 }); this.hiss(t + 0.7, 0.4, { vol: 0.06, type: 'bandpass', freq: 520, q: 0.7 }); break;
      case 'crash': this.hiss(t, 0.35, { vol: 0.25, type: 'lowpass', freq: 900 }); this.tone(110, t, 0.25, { type: 'square', vol: 0.12, slide: 0.5, filter: 700 }); break;
      case 'dig': this.hiss(t, 0.5, { vol: 0.18, type: 'lowpass', freq: 300 }); break;
      case 'splash': this.hiss(t, 0.45, { vol: 0.22, type: 'highpass', freq: 1500 }); break;
      case 'roar': this.tone(70, t, 0.9, { type: 'sawtooth', vol: 0.25, slide: 0.6, filter: 500, attack: 0.08 }); this.hiss(t, 0.8, { vol: 0.15, type: 'lowpass', freq: 400 }); break;
      case 'step': if (settings.stepSounds) this.hiss(t, 0.06, { vol: 0.05 * k, type: 'lowpass', freq: r(500, 800) }); break;
      case 'door': this.hiss(t, 0.45, { vol: 0.15, freq: 400, sweep: 3, q: 0.8, attack: 0.1 }); break;
      case 'ui': this.tone(NOTE(76), t, 0.06, { type: 'triangle', vol: 0.08 }); break;
      case 'sign': this.tone(NOTE(69), t, 0.1, { type: 'triangle', vol: 0.1 }); this.tone(NOTE(74), t + 0.08, 0.14, { type: 'triangle', vol: 0.1 }); break;
      case 'block': this.tone(1400, t, 0.12, { type: 'triangle', vol: 0.12, slide: 0.8 }); this.tone(2100, t, 0.09, { type: 'triangle', vol: 0.06 }); this.hiss(t, 0.06, { vol: 0.2, freq: 3500, q: 2 }); break;
    }
  }

  // ---------------- música procedural ----------------
  schedule() {
    const c = this.ctx;
    if (!c || c.state !== 'running') return;
    const ahead = c.currentTime + 0.35;
    if (this.next < c.currentTime - 0.5) this.next = c.currentTime + 0.05; // voltou de segundo plano
    while (this.next < ahead) {
      // troca de trilha no começo de um compasso
      if (this.step % 16 === 0 && this.want !== this.mood) { this.mood = this.want; this.step = 0; }
      this.playStep(this.step, this.next);
      const m = MOODS[this.mood];
      const eighth = 60 / settings.musicTempo / 2 / (m.fast || 1);
      const sw = this.step % 2 === 0 ? 1 + m.swing : 1 - m.swing;
      this.next += eighth * sw;
      this.step++;
    }
  }

  playStep(step, t) {
    if (!settings.musicOn || settings.musicVolume <= 0) return;
    const m = MOODS[this.mood], bus = this.musicBus;
    const bar = Math.floor(step / 16) % m.prog.length, pos = step % 16;
    const chord = m.prog[bar].map(n => m.root + n);
    const beat = 60 / settings.musicTempo / (m.fast || 1);
    // baixo
    if (pos === 0 || pos === 8 || (!m.sparse && pos === 11)) this.tone(NOTE(chord[0] - 24), t, beat * 1.4, { type: 'triangle', vol: 0.32, bus, attack: 0.01, filter: 600 });
    // acorde suave (pad) no início do compasso
    if (pos === 0) chord.forEach((n, i) => {
      this.tone(NOTE(n), t, beat * 7.5, { type: 'sine', vol: 0.05, bus, attack: 0.25, detune: i * 4 - 4 });
      this.tone(NOTE(n), t, beat * 7.5, { type: 'triangle', vol: 0.025, bus: this.delay, attack: 0.3 });
    });
    // melodia: passeio aleatório pela escala pentatônica
    const density = m.sparse ? 0.18 : this.mood === 'combat' ? 0.55 : 0.4;
    if (pos % 2 === 0 && Math.random() < density) {
      this.mel = this.mel ?? 2;
      this.mel = Math.max(0, Math.min(9, this.mel + Math.round((Math.random() - 0.5) * 3)));
      const sc = m.scale, n = m.root + 12 + sc[this.mel % sc.length] + 12 * Math.floor(this.mel / sc.length);
      const v = m.lead === 'square' ? 0.035 : 0.09;
      this.tone(NOTE(n), t, beat * (Math.random() < 0.3 ? 1.6 : 0.8), { type: m.lead, vol: v, bus, attack: 0.01, filter: m.lead === 'square' ? 1800 : 0 });
      this.tone(NOTE(n), t, beat * 0.8, { type: 'sine', vol: v * 0.5, bus: this.delay });
    }
    // percussão
    if (m.drums === 'shaker') { if (pos % 2 === 1) this.hiss(t, 0.05, { vol: 0.05, freq: 6000, q: 1, bus }); if (pos === 4 || pos === 12) this.hiss(t, 0.1, { vol: 0.08, freq: 2500, q: 1.5, bus }); }
    else if (m.drums === 'soft') { if (pos % 4 === 2) this.hiss(t, 0.04, { vol: 0.04, freq: 7000, q: 1, bus }); }
    else if (m.drums === 'drip') { if (Math.random() < 0.08) this.tone(NOTE(84 + Math.floor(Math.random() * 7)), t, 0.25, { type: 'sine', vol: 0.06, bus: this.delay, slide: 0.8 }); }
    else if (m.drums === 'fight') {
      if (pos % 4 === 0) this.tone(140, t, 0.16, { type: 'sine', vol: 0.45, slide: 0.35, bus });
      if (pos === 4 || pos === 12) this.hiss(t, 0.12, { vol: 0.14, freq: 1800, q: 0.9, bus });
      if (pos % 2 === 1) this.hiss(t, 0.03, { vol: 0.05, freq: 8000, q: 1, bus });
    }
    // ondas do mar ao fundo (só na praia)
    if (this.mood === 'beach' && pos === 0 && bar % 2 === 0) this.hiss(t, beat * 6, { vol: 0.05, type: 'lowpass', freq: 500, sweep: 1.8, attack: beat * 2.5, bus });
  }
}

export const sound = new Sound();
