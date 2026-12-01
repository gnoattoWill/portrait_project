// Utilitários: matemática, criação de elementos DOM e armazenamento (Capacitor Preferences ou localStorage).
export const TAU = Math.PI * 2;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const rand = (a, b) => a + Math.random() * (b - a);
export const dist2 = (ax, az, bx, bz) => (ax - bx) * (ax - bx) + (az - bz) * (az - bz);
export function angDiff(a, b) { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; }
// ângulo (0 = virado para a câmera/sul, sentido horário visto de cima) → índice de direção 0..7
export const dirIndex = ang => ((Math.round(ang / (Math.PI / 4)) % 8) + 8) % 8;
// vetor de frente a partir do ângulo: x = sin, z = cos (z positivo = em direção à câmera)
export const fwdX = a => Math.sin(a), fwdZ = a => Math.cos(a);
export const angOf = (x, z) => Math.atan2(x, z);
// gerador pseudoaleatório com semente (mapas e decoração sempre iguais)
export function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 100000) / 100000; }; }

// h('div.classe#id', {atributos, on:{click}}, filhos...)
export function h(sel, attrs, ...kids) {
  const m = sel.match(/^([a-z0-9]+)?(.*)$/i);
  const el = document.createElement(m[1] || 'div');
  (m[2].match(/[.#][^.#]+/g) || []).forEach(p => (p[0] === '.' ? el.classList.add(p.slice(1)) : (el.id = p.slice(1))));
  if (attrs && (typeof attrs !== 'object' || attrs instanceof Node || Array.isArray(attrs))) { kids.unshift(attrs); attrs = null; }
  if (attrs) for (const k in attrs) {
    const v = attrs[k];
    if (k === 'on') for (const e in v) el.addEventListener(e, v[e]);
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (k === 'html') el.innerHTML = v;
    else if (v === true) el.setAttribute(k, '');
    else if (v != null && v !== false) el.setAttribute(k, v);
  }
  for (const k of kids.flat()) if (k != null && k !== false) el.append(k instanceof Node ? k : String(k));
  return el;
}
export const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// ---------- armazenamento ----------
// Tudo fica num cache em memória (leitura síncrona). A gravação vai para o Capacitor Preferences
// no APK, ou para o localStorage no navegador. Se nada disso existir, o jogo funciona só na memória.
const KEYS = ['quimera.saves', 'quimera.cfg.pending', 'quimera.options'];
export const store = {
  cache: {},
  prefs: null,
  async init() {
    this.prefs = (typeof window !== 'undefined' && window.Capacitor?.Plugins?.Preferences) || null;
    for (const k of KEYS) {
      let v = null;
      try { v = this.prefs ? (await this.prefs.get({ key: k })).value : localStorage.getItem(k); } catch { v = null; }
      if (v != null) try { this.cache[k] = JSON.parse(v); } catch { /* valor corrompido: ignora */ }
    }
  },
  get(k, def = null) { return k in this.cache ? this.cache[k] : def; },
  set(k, v) {
    this.cache[k] = v;
    const s = JSON.stringify(v);
    try { if (this.prefs) this.prefs.set({ key: k, value: s }); else localStorage.setItem(k, s); } catch { /* sem armazenamento */ }
  },
  del(k) { delete this.cache[k]; try { if (this.prefs) this.prefs.remove({ key: k }); else localStorage.removeItem(k); } catch { /* */ } },
};
