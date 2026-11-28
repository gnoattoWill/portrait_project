// Envia o seu save atual (mundo + inventário) para o banco do artifact (documento config/world).
// No próximo build ele é lido e embutido: "Novo mundo" passa a começar exatamente assim.
// Só o dono do artifact consegue gravar; para os outros isso não faz nada.
let dbP = null, timer = null, last = '';

function db() {
  if (!dbP) dbP = (async () => { try { return (await window.claude?.use?.('db')) || null; } catch { return null; } })();
  return dbP;
}

// o que vira padrão: o mundo inteiro e os itens do jogador (sem posição/vida)
export function defaultFromSnapshot(snap) {
  return { world: snap.world, player: { inv: snap.player?.inv, stats: snap.player?.stats || {} } };
}

export async function pushWorld(snap, { force = false } = {}) {
  const d = await db();
  if (!d || !snap?.world) return false;
  const json = JSON.stringify(defaultFromSnapshot(snap));
  if (!force && json === last) return true;
  if (json.length > 900 * 1024) return false; // grande demais para um documento
  try {
    await d.doc('config/world').set({ json, name: snap.world.name || '', updatedAt: Date.now() });
    last = json;
    return true;
  } catch { return false; }
}

// grava sozinho alguns segundos depois de cada salvamento
export function scheduleWorldPush(getSnap) {
  clearTimeout(timer);
  timer = setTimeout(() => { const s = getSnap(); if (s) pushWorld(s); }, 4000);
}
