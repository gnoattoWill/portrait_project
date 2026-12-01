// Configuração em tempo de execução.
// CFG     = valores em uso (desta build; "Testar agora" pode aplicar os pendentes só nesta sessão)
// BUILD   = valores embutidos nesta build (config/dev-config.json → window.__QCFG__)
// PENDING = mudanças feitas na barra de desenvolvedor, que entram na próxima build
import { DEF } from '../data/configdef.js';
import { store } from './util.js';

export const CFG = {};
export const BUILD = {};
export let PENDING = {};
const listeners = new Set();

export function initConfig() {
  const emb = (typeof window !== 'undefined' && window.__QCFG__) || {};
  for (const f in DEF) {
    CFG[f] = {}; BUILD[f] = {};
    for (const k in DEF[f].fields) {
      const d = DEF[f].fields[k];
      const v = emb[f] && emb[f][k] !== undefined ? emb[f][k] : d.v;
      BUILD[f][k] = clone(v); CFG[f][k] = clone(v);
    }
  }
  PENDING = store.get('quimera.cfg.pending', {}) || {};
}
const clone = v => (v && typeof v === 'object' ? JSON.parse(JSON.stringify(v)) : v);

export function getPending(f, k) { return PENDING[f] && k in PENDING[f] ? PENDING[f][k] : undefined; }
// valor que a próxima build vai ter
export function nextValue(f, k) { const p = getPending(f, k); return p !== undefined ? p : BUILD[f][k]; }
export function setPending(f, k, v) {
  const same = JSON.stringify(v) === JSON.stringify(BUILD[f][k]);
  if (same) { if (PENDING[f]) { delete PENDING[f][k]; if (!Object.keys(PENDING[f]).length) delete PENDING[f]; } }
  else { (PENDING[f] = PENDING[f] || {})[k] = clone(v); }
  store.set('quimera.cfg.pending', PENDING);
  listeners.forEach(fn => fn(f, k));
}
export function pendingCount() { let n = 0; for (const f in PENDING) n += Object.keys(PENDING[f]).length; return n; }
export function discardPending() { PENDING = {}; store.set('quimera.cfg.pending', PENDING); listeners.forEach(fn => fn()); }
export function onPending(fn) { listeners.add(fn); return () => listeners.delete(fn); }

// Pré-visualiza os pendentes agora (só nesta sessão; ao recarregar volta aos valores da build)
export function previewPending() { for (const f in PENDING) for (const k in PENDING[f]) if (CFG[f]) CFG[f][k] = clone(PENDING[f][k]); }
export function restoreBuild() { for (const f in BUILD) for (const k in BUILD[f]) CFG[f][k] = clone(BUILD[f][k]); }

// JSON completo da próxima build (é o que vai em config/dev-config.json)
export function exportNext() {
  const out = {};
  for (const f in DEF) { out[f] = {}; for (const k in DEF[f].fields) out[f][k] = nextValue(f, k); }
  return out;
}
