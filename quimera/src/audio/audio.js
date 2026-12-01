// Áudio 100% sintetizado (Web Audio): efeitos, vozes balbuciadas e um sequenciador de músicas.
// O sequenciador é o mesmo usado pelo DAW da barra de desenvolvedor. Nada de arquivos de som:
// o APK fica leve e não há nada para carregar.
import { CFG } from '../core/config.js';

export const SCALE = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17, 19]; // dó maior, 12 notas
export const NOTE_NAMES = ['Dó', 'Ré', 'Mi', 'Fá', 'Sol', 'Lá', 'Si', 'Dó+', 'Ré+', 'Mi+', 'Fá+', 'Sol+'];
export const DRUMS = ['kick', 'snare', 'hat'];
const n16 = () => Array(16).fill(null);
const pat = (s, map) => { const a = n16(); s.split(' ').forEach((v, i) => { if (v !== '-' && i < 16) a[i] = map ? map(v) : +v; }); return a; };
const beat = s => s.split('').map(c => c === 'x');

export const DEFAULT_SONGS = {
  hub: {
    name: 'HUB', bpm: 96, root: 60,
    lead: { wave: 'triangle', vol: 0.55, notes: pat('4 - 7 - 9 - 7 - 4 - 2 - 4 - - -') },
    bass: { wave: 'sine', vol: 0.7, notes: pat('0 - - - 0 - - - 3 - - - 4 - - -') },
    drums: { vol: 0.5, kick: beat('x-------x-------'), snare: beat('----x-------x---'), hat: beat('--x---x---x---x-') },
  },
  missao: {
    name: 'Missão', bpm: 124, root: 57,
    lead: { wave: 'square', vol: 0.35, notes: pat('7 - 7 9 - 7 4 - 5 - 5 7 - 4 2 -') },
    bass: { wave: 'triangle', vol: 0.75, notes: pat('0 - 0 - 0 - 0 - 3 - 3 - 4 - 4 -') },
    drums: { vol: 0.6, kick: beat('x---x---x---x---'), snare: beat('----x--x----x---'), hat: beat('x-x-x-x-x-x-x-xx') },
  },
};
export const SFX_LIST = ['ui', 'tap', 'charge1', 'charge2', 'charge3', 'swing', 'hit', 'kill', 'hurt', 'roll', 'pickup', 'draw', 'sheathe', 'telegraph', 'slam', 'stuck', 'roar', 'summon', 'win', 'portal', 'step'];

const mtof = m => 440 * Math.pow(2, (m - 69) / 12);

export class AudioEngine {
  constructor() {
    this.ctx = null; this.song = null; this.songId = null; this.playing = false;
    this.step = 0; this.next = 0; this.onStep = null;
    const unlock = () => this.unlock();
    addEventListener('pointerdown', unlock, { capture: true });
    addEventListener('keydown', unlock, { capture: true });
    document.addEventListener('visibilitychange', () => { if (this.ctx) (document.hidden ? this.ctx.suspend() : this.ctx.resume()).catch(() => {}); });
  }
  songs() { return CFG.audio.songs || DEFAULT_SONGS; }
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended' && !document.hidden) this.ctx.resume().catch(() => {}); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    try { this.ctx = new AC(); } catch { return; }
    const c = this.ctx;
    this.master = c.createGain(); this.master.connect(c.destination);
    this.busSfx = c.createGain(); this.busMusic = c.createGain(); this.busVoice = c.createGain();
    this.busSfx.connect(this.master); this.busMusic.connect(this.master); this.busVoice.connect(this.master);
    const len = c.sampleRate * 0.5 | 0;
    this.noise = c.createBuffer(1, len, c.sampleRate); const d = this.noise.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.applyVolumes();
    this.next = c.currentTime + 0.1;
  }
  applyVolumes() {
    if (!this.ctx) return; const A = CFG.audio;
    const U = this.user || {};
    this.master.gain.value = A.master; this.busSfx.gain.value = A.sfx * (U.sfx ?? 1); this.busMusic.gain.value = A.music * 0.5 * (U.music ?? 1); this.busVoice.gain.value = A.voice;
  }
  tone(f, dur, { type = 'square', vol = 0.2, slide = 0, delay = 0, bus, attack = 0.005, at } = {}) {
    const c = this.ctx; if (!c) return;
    const t = at != null ? at : c.currentTime + delay, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, f * slide), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(bus || this.busSfx); o.start(t); o.stop(t + dur + 0.03);
  }
  hiss(dur, { vol = 0.25, freq = 1200, q = 1, delay = 0, bus, at, type = 'bandpass' } = {}) {
    const c = this.ctx; if (!c) return;
    const t = at != null ? at : c.currentTime + delay, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noise; f.type = type; f.frequency.value = freq; f.Q.value = q;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(bus || this.busSfx); s.start(t); s.stop(t + dur + 0.02);
  }
  play(name) {
    if (!this.ctx) return;
    switch (name) {
      case 'ui': this.tone(880, 0.06, { type: 'triangle', vol: 0.15 }); break;
      case 'tap': this.tone(660, 0.05, { type: 'triangle', vol: 0.12 }); break;
      case 'charge1': this.tone(440, 0.09, { type: 'square', vol: 0.1 }); break;
      case 'charge2': this.tone(587, 0.09, { type: 'square', vol: 0.1 }); break;
      case 'charge3': this.tone(784, 0.12, { type: 'square', vol: 0.12 }); break;
      case 'swing': this.hiss(0.16, { vol: 0.3, freq: 2600, q: 0.7 }); break;
      case 'hit': this.tone(200, 0.12, { type: 'triangle', vol: 0.35, slide: 0.5 }); this.hiss(0.08, { vol: 0.25, freq: 900 }); break;
      case 'kill': this.tone(520, 0.12, { type: 'square', vol: 0.12, slide: 1.8 }); this.tone(780, 0.14, { type: 'triangle', vol: 0.12, delay: 0.08 }); break;
      case 'hurt': this.tone(160, 0.25, { type: 'sawtooth', vol: 0.22, slide: 0.55 }); break;
      case 'roll': this.hiss(0.22, { vol: 0.22, freq: 600, q: 0.6 }); break;
      case 'pickup': [880, 1175, 1568].forEach((f, i) => this.tone(f, 0.1, { type: 'triangle', vol: 0.15, delay: i * 0.06 })); break;
      case 'draw': this.hiss(0.18, { vol: 0.2, freq: 4200, q: 3 }); this.tone(1320, 0.12, { type: 'sine', vol: 0.06, delay: 0.1 }); break;
      case 'sheathe': this.hiss(0.14, { vol: 0.18, freq: 3000, q: 2 }); this.tone(220, 0.06, { type: 'square', vol: 0.06, delay: 0.12 }); break;
      case 'telegraph': this.tone(330, 0.25, { type: 'sawtooth', vol: 0.08, slide: 1.5 }); break;
      case 'slam': this.tone(70, 0.45, { type: 'sine', vol: 0.55, slide: 0.5 }); this.hiss(0.35, { vol: 0.35, freq: 260 }); break;
      case 'stuck': this.tone(140, 0.5, { type: 'square', vol: 0.12, slide: 0.8 }); this.tone(700, 0.2, { type: 'triangle', vol: 0.1, delay: 0.3 }); break;
      case 'roar': this.tone(110, 0.7, { type: 'sawtooth', vol: 0.22, slide: 0.65 }); this.hiss(0.6, { vol: 0.15, freq: 400 }); break;
      case 'summon': [330, 415, 494].forEach((f, i) => this.tone(f, 0.18, { type: 'sawtooth', vol: 0.08, delay: i * 0.09 })); break;
      case 'win': [523, 659, 784, 1047, 784, 1047].forEach((f, i) => this.tone(f, 0.2, { type: 'triangle', vol: 0.18, delay: i * 0.11 })); break;
      case 'portal': this.tone(300, 0.8, { type: 'sine', vol: 0.18, slide: 3 }); break;
      case 'step': this.hiss(0.04, { vol: 0.06, freq: 500 }); break;
    }
  }
  // voz balbuciada (estilo "animalese"): uma sílaba a cada 2 letras
  speak(text, voice = 'media', pitch = 1) {
    const c = this.ctx; if (!c) return;
    const base = { aguda: 520, media: 340, grave: 190, robo: 260, sussurro: 900 }[voice] || 340;
    let t = c.currentTime + 0.02;
    const clean = text.replace(/[^a-zà-ú0-9]/gi, '');
    for (let i = 0; i < clean.length && i < 60; i += 2) {
      const code = clean.charCodeAt(i), v = /[aeiouàáâãéêíóôõú]/i.test(clean[i]) ? 1.12 : 1;
      const f = base * pitch * v * (1 + ((code * 7) % 9) / 30);
      if (voice === 'sussurro') this.hiss(0.06, { vol: 0.2, freq: f * 2, q: 4, at: t, bus: this.busVoice });
      else this.tone(f, 0.07, { type: voice === 'robo' ? 'square' : 'triangle', vol: voice === 'robo' ? 0.08 : 0.16, at: t, bus: this.busVoice, slide: voice === 'robo' ? 0 : 0.92 });
      t += 0.075;
    }
  }

  // ---------- sequenciador ----------
  playSong(id) {
    if (this.songId === id && this.playing) return;
    this.songId = id; this.song = this.songs()[id] || null; this.playing = !!this.song; this.step = 0;
    if (this.ctx) this.next = this.ctx.currentTime + 0.05;
  }
  setSong(id, song) { this.songId = id; this.song = song; }
  stopSong() { this.playing = false; }
  playNote(track, idx, song, at) {
    const S = song || this.song; if (!S) return;
    if (track === 'lead' || track === 'bass') {
      const tr = S[track], m = S.root + SCALE[idx] + (track === 'bass' ? -12 : 12);
      const len = 60 / S.bpm / 4 * (track === 'bass' ? 1.8 : 1.5);
      this.tone(mtof(m), len, { type: tr.wave, vol: 0.22 * tr.vol, at, bus: this.busMusic, attack: 0.01 });
    } else {
      const v = S.drums.vol;
      if (track === 'kick') this.tone(120, 0.18, { type: 'sine', vol: 0.6 * v, slide: 0.35, at, bus: this.busMusic });
      if (track === 'snare') this.hiss(0.14, { vol: 0.3 * v, freq: 1800, q: 0.8, at, bus: this.busMusic });
      if (track === 'hat') this.hiss(0.04, { vol: 0.18 * v, freq: 8000, q: 1, at, bus: this.busMusic, type: 'highpass' });
    }
  }
  tick() {
    const c = this.ctx; if (!c || !this.playing || !this.song || document.hidden) return;
    const S = this.song, dur = 60 / S.bpm / 4;
    if (this.next < c.currentTime - 0.5) this.next = c.currentTime + 0.05;
    while (this.next < c.currentTime + 0.15) {
      const s = this.step % 16;
      if (S.lead.notes[s] != null) this.playNote('lead', S.lead.notes[s], S, this.next);
      if (S.bass.notes[s] != null) this.playNote('bass', S.bass.notes[s], S, this.next);
      for (const d of DRUMS) if (S.drums[d][s]) this.playNote(d, 0, S, this.next);
      if (this.onStep) this.onStep(s);
      this.step++; this.next += dur;
    }
  }
}
