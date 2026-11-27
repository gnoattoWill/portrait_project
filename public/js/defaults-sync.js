// Envia as configurações atuais para o banco do artifact (documento config/defaults).
// No próximo build, esses valores são lidos e embutidos como os padrões do jogo.
import { settings, onSettings } from './settings.js';

const SKIP = new Set(['playerName', '_v']);
let dbP = null, busy = false, again = false, timer = null;

function db() {
  if (!dbP) dbP = (async () => { try { return (await window.claude?.use?.('db')) || null; } catch { return null; } })();
  return dbP;
}

export async function pushDefaults() {
  const d = await db();
  if (!d) return false;
  if (busy) { again = true; return true; }
  busy = true;
  try {
    const data = {};
    for (const [k, v] of Object.entries(settings)) if (!SKIP.has(k)) data[k] = v;
    await d.doc('config/defaults').set({ settings: data, updatedAt: Date.now() });
    return true;
  } catch { return false; }
  finally { busy = false; if (again) { again = false; pushDefaults(); } }
}

// grava sozinho 2 s depois de cada alteração nas configurações
export function startDefaultsSync() {
  onSettings(() => { clearTimeout(timer); timer = setTimeout(pushDefaults, 2000); });
}
