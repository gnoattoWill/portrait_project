// Salvamento local (localStorage) com múltiplos slots + exportar/importar arquivo.
const INDEX = 'cw.saves';
const PREFIX = 'cw.save.';

export function listSaves() {
  try { return JSON.parse(localStorage.getItem(INDEX) || '[]'); } catch { return []; }
}
function writeIndex(list) { localStorage.setItem(INDEX, JSON.stringify(list)); }

export function saveGame(slot, data) {
  const json = JSON.stringify(data);
  localStorage.setItem(PREFIX + slot, json);
  const list = listSaves().filter(s => s.slot !== slot);
  list.unshift({ slot, name: data.world?.name || slot, updated: Date.now(), size: json.length });
  writeIndex(list);
  return json.length;
}

export function loadGame(slot) {
  try { const s = localStorage.getItem(PREFIX + slot); return s ? JSON.parse(s) : null; } catch { return null; }
}

export function deleteSave(slot) {
  try { localStorage.removeItem(PREFIX + slot); writeIndex(listSaves().filter(s => s.slot !== slot)); } catch {}
}

export function renameSave(slot, name) {
  const d = loadGame(slot);
  if (!d) return;
  d.world.name = name;
  saveGame(slot, d);
}

export function downloadJson(filename, data) {
  const blob = new Blob([typeof data === 'string' ? data : JSON.stringify(data)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

export function pickFile(accept = '.json', asDataUrl = false) {
  return new Promise((resolve, reject) => {
    const inp = document.createElement('input');
    inp.type = 'file'; inp.accept = accept;
    inp.onchange = () => {
      const f = inp.files[0];
      if (!f) return reject(new Error('nenhum arquivo'));
      const r = new FileReader();
      r.onload = () => resolve({ name: f.name, type: f.type, data: r.result });
      r.onerror = reject;
      if (asDataUrl) r.readAsDataURL(f); else r.readAsText(f);
    };
    inp.click();
  });
}
