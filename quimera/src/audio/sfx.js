// Sons sintetizados (Web Audio, sem arquivos). O AudioContext só nasce no primeiro toque (regra dos navegadores).
// A música é agendada pelo próprio laço do jogo (tick), sem setInterval.
export class Audio {
  constructor() {
    this.ctx = null; this.sfxVol = 0.8; this.musicVol = 0.5; this.nextNote = 0; this.step = 0; this.mood = 'village';
    const unlock = () => this.unlock();
    addEventListener('pointerdown', unlock, { capture: true });
    addEventListener('keydown', unlock, { capture: true });
    document.addEventListener('visibilitychange', () => { if (this.ctx) document.hidden ? this.ctx.suspend() : this.ctx.resume(); });
  }
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended' && !document.hidden) this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try { this.ctx = new AC(); } catch { return; }
    const c = this.ctx;
    this.sfx = c.createGain(); this.music = c.createGain();
    this.sfx.connect(c.destination); this.music.connect(c.destination);
    const len = Math.floor(c.sampleRate * 0.5); // ruído reaproveitado
    this.noise = c.createBuffer(1, len, c.sampleRate); const d = this.noise.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.setVolumes(this.sfxVol, this.musicVol);
    this.nextNote = c.currentTime + 0.2;
  }
  setVolumes(sfx, music) { this.sfxVol = sfx; this.musicVol = music; if (this.ctx) { this.sfx.gain.value = sfx; this.music.gain.value = music * 0.35; } }

  tone(freq, dur, { type = 'square', vol = 0.2, slide = 0, delay = 0, bus } = {}) {
    const c = this.ctx; if (!c) return;
    const t = c.currentTime + delay, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq * slide), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(bus || this.sfx); o.start(t); o.stop(t + dur + 0.02);
  }
  hiss(dur, { vol = 0.25, freq = 1200, q = 1 } = {}) {
    const c = this.ctx; if (!c) return;
    const t = c.currentTime, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noise; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(this.sfx); s.start(t); s.stop(t + dur);
  }
  play(name) {
    if (!this.ctx || this.sfxVol <= 0) return;
    switch (name) {
      case 'swing': this.hiss(0.12, { vol: 0.22, freq: 2400, q: 0.8 }); break;
      case 'hit': this.tone(180, 0.12, { type: 'triangle', vol: 0.35, slide: 0.5 }); this.hiss(0.06, { vol: 0.2, freq: 900 }); break;
      case 'kill': this.tone(320, 0.2, { type: 'square', vol: 0.15, slide: 0.3 }); break;
      case 'hurt': this.tone(140, 0.25, { type: 'sawtooth', vol: 0.22, slide: 0.6 }); break;
      case 'coin': this.tone(1320, 0.07, { vol: 0.12 }); this.tone(1760, 0.1, { vol: 0.12, delay: 0.06 }); break;
      case 'pickup': this.tone(660, 0.08, { type: 'triangle', vol: 0.2 }); this.tone(990, 0.1, { type: 'triangle', vol: 0.2, delay: 0.07 }); break;
      case 'heal': for (let i = 0; i < 3; i++) this.tone(523 * (1 + i * 0.26), 0.14, { type: 'sine', vol: 0.18, delay: i * 0.07 }); break;
      case 'shoot': this.tone(500, 0.12, { type: 'triangle', vol: 0.15, slide: 1.8 }); break;
      case 'slam': this.tone(70, 0.4, { type: 'sine', vol: 0.5, slide: 0.5 }); this.hiss(0.3, { vol: 0.3, freq: 300 }); break;
      case 'roar': this.tone(110, 0.6, { type: 'sawtooth', vol: 0.2, slide: 0.7 }); break;
      case 'ui': this.tone(880, 0.05, { type: 'triangle', vol: 0.12 }); break;
      case 'win': [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.18, { type: 'triangle', vol: 0.18, delay: i * 0.12 })); break;
      case 'death': [392, 330, 262].forEach((f, i) => this.tone(f, 0.3, { type: 'triangle', vol: 0.2, delay: i * 0.22 })); break;
    }
  }
  // música: melodia pentatônica simples, agendada um pouco à frente (chamada pelo jogo a cada passo)
  tick() {
    const c = this.ctx; if (!c || this.musicVol <= 0 || document.hidden) return;
    const SCALE = this.mood === 'fight' ? [220, 247, 294, 330, 392] : [262, 294, 330, 392, 440];
    const beat = this.mood === 'fight' ? 0.2 : 0.3;
    while (this.nextNote < c.currentTime + 0.25) {
      const s = this.step++, f = SCALE[(s * 3 + (s >> 2)) % SCALE.length] * (s % 8 === 0 ? 0.5 : 1);
      if (s % 2 === 0 || this.mood === 'fight') this.tone(f, beat * 0.9, { type: 'triangle', vol: 0.12, bus: this.music, delay: Math.max(0, this.nextNote - c.currentTime) });
      if (s % 4 === 0) this.tone(f / 2, beat * 1.8, { type: 'sine', vol: 0.12, bus: this.music, delay: Math.max(0, this.nextNote - c.currentTime) });
      this.nextNote += beat;
    }
  }
}
