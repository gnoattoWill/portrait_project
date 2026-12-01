// Save leve: só o progresso (poucos KB). No APK usa @capacitor/preferences (armazenamento nativo);
// no navegador, localStorage. Tudo assíncrono, nunca dentro do laço do jogo.
const KEY = 'quimera.save.v1', OPT = 'quimera.options.v1';

function backend() {
  const P = typeof window !== 'undefined' && window.Capacitor?.Plugins?.Preferences;
  if (P) return { get: k => P.get({ key: k }).then(r => r.value), set: (k, v) => P.set({ key: k, value: v }), del: k => P.remove({ key: k }) };
  const ls = globalThis.localStorage;
  return { get: async k => { try { return ls.getItem(k); } catch { return null; } }, set: async (k, v) => { try { ls.setItem(k, v); } catch { /* cheio ou bloqueado */ } }, del: async k => { try { ls.removeItem(k); } catch { } } };
}
const parse = s => { try { return s ? JSON.parse(s) : null; } catch { return null; } };

// formato do save (versão 1)
export function makeSave({ look, coins, inventory, done }) { return { v: 1, look, coins: coins | 0, inv: inventory.toJSON(), done: { ...done }, at: Date.now() }; }
export function validSave(d) { return !!d && d.v === 1 && typeof d.look === 'string' && Number.isFinite(d.coins); }

export async function loadGame() { const d = parse(await backend().get(KEY)); return validSave(d) ? d : null; }
export async function saveGame(data) { await backend().set(KEY, JSON.stringify(data)); }
export async function deleteGame() { await backend().del(KEY); }
export async function loadOptions(defaults) { return { ...defaults, ...(parse(await backend().get(OPT)) || {}) }; }
export async function saveOptions(o) { await backend().set(OPT, JSON.stringify(o)); }
