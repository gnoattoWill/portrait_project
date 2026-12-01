// Saves: lista de jogos salvos (nome, aparência, tempo jogado, missões, tutoriais vistos).
import { store } from '../core/util.js';
import { defaultLook } from '../art/character.js';

// completa campos que faltam (saves antigos ou corrompidos não podem travar o jogo)
const norm = s => ({
  id: s.id || 'legado_' + (s.created || 0) + '_' + (s.name || ''), name: String(s.name || 'Sem nome').slice(0, 14),
  look: { ...defaultLook(), ...(s.look || {}) }, playSec: +s.playSec || 0,
  done: { t1: false, t2: false, t3: false, ...(s.done || {}) }, flags: { hubTut: false, missionTut: false, ...(s.flags || {}) },
  created: s.created || Date.now(), updated: s.updated || Date.now(),
});

const KEY = 'quimera.saves';
export const MAX_SAVES = 6;

export const Saves = {
  list() { const l = store.get(KEY, []); return Array.isArray(l) ? l.filter(s => s && typeof s === 'object').map(norm) : []; },
  write(list) { store.set(KEY, list); },
  get(id) { return this.list().find(s => s.id === id) || null; },
  create(name, look) {
    const s = {
      id: 's' + Date.now().toString(36), name, look, playSec: 0,
      done: { t1: false, t2: false, t3: false }, flags: { hubTut: false, missionTut: false },
      created: Date.now(), updated: Date.now(),
    };
    const l = this.list(); l.push(s); this.write(l);
    return s;
  },
  update(save) {
    save.updated = Date.now();
    const l = this.list(), i = l.findIndex(s => s.id === save.id);
    if (i >= 0) l[i] = save; else l.push(save);
    this.write(l);
  },
  remove(id) { this.write(this.list().filter(s => s.id !== id)); },
};
export const fmtTime = sec => { const m = Math.floor(sec / 60); return `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}min`; };
