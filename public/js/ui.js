// Interface: tela inicial, HUD, barra de construção, editor de tileset,
// gerenciador de cômodos, configurações e salvamentos.
import { settings, SETTINGS_DEF, setSetting, resetSettings, exportSettings, importSettings, saveAsDefaults, clearUserDefaults, hasUserDefaults } from './settings.js';
import { listSaves, loadGame, deleteSave, downloadJson, pickFile, renameSave } from './storage.js';
import { drawEntry, svgToDataUrl } from './textures.js';
import { hashStr } from './renderer.js';
import { DEFAULT_TILESET } from '/shared/tileset.js';
import { makeId, clone, normalizeWorld, sanitizeEntry, NPC_BEHAVIORS, ROOM_KINDS, NPC_AI } from '/shared/world.js';
import { LOOK_OPTIONS, DEFAULT_LOOK, lookSvg, normalizeLook, randomLook } from './character.js';
import { ITEMS } from './items.js';

const STANDALONE = !!window.__STANDALONE__;

// ---------- utilitários DOM ----------
export function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else if (k === 'style') el.style.cssText = v;
    else if (k in el && typeof v !== 'string') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat()) if (c != null && c !== false) el.append(c instanceof Node ? c : document.createTextNode(c));
  return el;
}
const $ = s => document.querySelector(s);

const CAT_LABEL = { ground: 'Chão', object: 'Objetos', portal: 'Portais', wall: 'Paredes', creature: 'Criaturas' };
const BUILD_CATS = ['ground', 'object', 'portal', 'wall'];

const thumbCache = new Map();
export async function thumb(entry, sheets) {
  const key = entry.id + hashStr(entry.svg || '') + JSON.stringify(entry.sheet || '');
  if (thumbCache.has(key)) return thumbCache.get(key);
  let url;
  if (entry.svg && !entry.sheet) url = svgToDataUrl(entry.svg);
  else url = (await drawEntry(entry, sheets, 96, 96 / ((entry.sheet?.w || 1) / (entry.sheet?.h || 1)))).toDataURL();
  thumbCache.set(key, url);
  return url;
}

function tileButton(entry, sheets, on, onclick) {
  const img = h('img', { alt: '' });
  thumb(entry, sheets).then(u => { img.src = u; });
  return h('button', { class: 'tile' + (on ? ' on' : ''), title: entry.name, onclick }, img, h('span', {}, entry.name));
}

export class UI {
  constructor(game) {
    this.game = game;
    this.modal = $('#modal');
    this.modal.querySelector('.x').onclick = () => this.closeModal();
    this.modal.addEventListener('pointerdown', e => { if (e.target === this.modal) this.closeModal(); });
    this.buildCat = 'ground';
    this.invP = { open: false, idx: 0 }; this.contP = { open: false, idx: 0 };
    this.cb = { open: false, side: 'cont', idx: 0 };
    this.bindHud();
    this.bindGame();
    this.showStart();
  }

  // ---------- modal genérico ----------
  openModal(title, content, buttons = []) {
    this.modal.querySelector('h2').textContent = title;
    const c = this.modal.querySelector('.content');
    c.replaceChildren(content);
    const f = this.modal.querySelector('footer');
    f.replaceChildren(...buttons.map(([label, fn, cls = '']) => h('button', { class: 'btn ' + cls, onclick: fn }, label)));
    this.modal.classList.remove('hidden');
    this.game.input.enabled = false;
    this.onClose = null;
  }
  closeModal() {
    this.modal.classList.add('hidden');
    this.game.input.enabled = true;
    this.onClose?.();
  }
  toast(msg) {
    const d = h('div', {}, msg);
    $('#toasts').append(d);
    setTimeout(() => d.remove(), 3300);
  }
  // diálogos próprios (confirm/prompt nativos não funcionam dentro de artifacts)
  dialog(msg, { input = null, ok = 'OK', cancel = 'Cancelar' } = {}) {
    return new Promise(resolve => {
      const inp = input != null ? h('input', { value: input, style: 'width:100%' }) : null;
      const close = v => { ov.remove(); resolve(v); };
      const ov = h('div', { class: 'dialog' }, h('div', { class: 'dbox' },
        h('p', {}, msg), inp,
        h('div', { class: 'split', style: 'margin-top:10px' },
          cancel ? h('button', { class: 'btn', onclick: () => close(input != null ? null : false) }, cancel) : null,
          h('button', { class: 'btn primary', onclick: () => close(input != null ? inp.value : true) }, ok))));
      document.body.append(ov);
      inp?.focus();
      inp?.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') close(inp.value); });
    });
  }
  confirm(msg) { return this.dialog(msg); }
  prompt(msg, def = '') { return this.dialog(msg, { input: def }); }

  exportJson(filename, data) {
    const text = typeof data === 'string' ? data : JSON.stringify(data);
    if (!STANDALONE) return downloadJson(filename, text);
    // dentro do artifact downloads são bloqueados: mostra o JSON para copiar
    const ta = h('textarea', { rows: 10, style: 'width:100%', readOnly: true, value: text });
    const ov = h('div', { class: 'dialog' }, h('div', { class: 'dbox', style: 'width:min(560px,100%)' },
      h('p', {}, `Copie o conteúdo abaixo e salve como "${filename}". Para importar depois, cole num arquivo .json.`), ta,
      h('div', { class: 'split', style: 'margin-top:10px' },
        h('button', { class: 'btn', onclick: () => ov.remove() }, 'Fechar'),
        h('button', { class: 'btn primary', onclick: async e => {
          try { await navigator.clipboard.writeText(text); e.target.textContent = 'Copiado!'; } catch { ta.select(); e.target.textContent = 'Selecionado — use Ctrl+C'; }
        } }, 'Copiar'))));
    document.body.append(ov);
  }

  // ---------- tela inicial ----------
  showStart() {
    $('#start').classList.remove('hidden');
    $('#hud').classList.add('hidden');
    $('#buildbar').classList.add('hidden');
    const body = $('#start-body');
    const saves = listSaves();
    const savesEl = h('div', { class: 'saves' }, saves.length ? saves.map(s => h('div', { class: 'save' },
      h('div', { class: 'n' }, s.name, h('small', {}, new Date(s.updated).toLocaleString() + ' · ' + Math.round(s.size / 1024) + ' KB')),
      h('button', { class: 'btn primary', onclick: () => this.play(s.slot, loadGame(s.slot)) }, 'Jogar'),
      h('button', { class: 'btn', title: 'Renomear', onclick: async () => { const n = await this.prompt('Novo nome:', s.name); if (n) { renameSave(s.slot, n); this.showStart(); } } }, '✏️'),
      h('button', { class: 'btn', title: 'Exportar', onclick: () => this.exportJson(`${s.name}.json`, loadGame(s.slot)) }, '⬇'),
      h('button', { class: 'btn danger', title: 'Excluir', onclick: async () => { if (await this.confirm(`Excluir "${s.name}"?`)) { deleteSave(s.slot); this.showStart(); } } }, '🗑'),
    )) : h('div', { class: 'muted' }, 'Nenhum jogo salvo ainda.'));

    const name = h('input', { value: settings.playerName, maxlength: 20, oninput: e => setSetting('playerName', e.target.value || 'Aldeão') });
    const face = h('img', { class: 'face', src: svgToDataUrl(lookSvg(this.game.look)), alt: 'Seu personagem' });
    const host = h('input', { value: location.host, placeholder: 'ip:porta' });

    body.replaceChildren(...[
      h('div', { class: 'split', style: 'align-items:center' }, face, h('div', {}, h('label', { class: 'field' }, 'Seu nome', name),
        h('button', { class: 'btn', onclick: () => this.openCustomizer(this.game.look, l => { this.game.setLook(l); this.showStart(); }, 'Seu personagem') }, '👤 Personalizar personagem'))),
      h('button', { class: 'big primary', onclick: () => this.play('s' + Date.now().toString(36), null) }, '🌱 Novo mundo'),
      h('h3', {}, 'Mundos salvos'),
      savesEl,
      h('button', { class: 'big', onclick: () => this.importSave() }, '📂 Importar save (.json)'),
      STANDALONE ? null : h('h3', {}, 'Multijogador LAN'),
      STANDALONE ? h('p', { class: 'muted' }, 'O multijogador LAN funciona quando o jogo é aberto pelo servidor do projeto (npm start).') : [h('div', { class: 'muted' }, 'Rode "npm start" em um computador; os outros abrem o endereço LAN mostrado no terminal. O servidor guarda o mundo compartilhado.'),
      h('div', { class: 'split', style: 'align-items:end' }, h('label', { class: 'field' }, 'Servidor', host),
        h('button', { class: 'big', style: 'flex:0 0 auto;width:auto;padding:8px 14px', onclick: e => this.connect(host.value.trim(), e.target) }, '🌐 Entrar'))],
      h('button', { class: 'big', onclick: () => this.openSettings() }, '⚙️ Configurações'),
    ].flat().filter(Boolean));
  }

  async play(slot, data) {
    try {
      await this.game.startLocal(slot, data);
      this.enterGame();
    } catch (e) { console.error(e); this.toast('Erro ao carregar: ' + e.message); }
  }

  async connect(hostStr, btn) {
    btn.disabled = true; btn.textContent = 'Conectando...';
    try {
      await this.game.startOnline(hostStr);
      this.enterGame();
    } catch (e) { this.toast(e.message); }
    btn.disabled = false; btn.textContent = '🌐 Entrar';
  }

  async importSave() {
    try {
      const f = await pickFile('.json');
      const d = JSON.parse(f.data);
      const data = d.world ? d : { world: d };
      data.world = normalizeWorld(data.world);
      await this.play('s' + Date.now().toString(36), data);
      this.game.save();
    } catch (e) { if (e.message !== 'nenhum arquivo') this.toast('Arquivo inválido: ' + e.message); }
  }

  enterGame() {
    $('#start').classList.add('hidden');
    $('#hud').classList.remove('hidden');
    this.updateBadge();
  }

  // ---------- HUD ----------
  bindHud() {
    const acts = {
      build: () => this.toggleBuild(),
      rooms: () => this.openRooms(),
      tileset: () => this.openTileset(),
      settings: () => this.openSettings(),
      character: () => this.openCustomizer(this.game.look, l => this.game.setLook(l), 'Seu personagem'),
      items: () => this.openInventory(),
      npcs: () => this.openNpcs(),
      save: () => this.openSaves(),
      menu: () => this.openSaves(),
    };
    for (const b of document.querySelectorAll('#hud-right button')) b.onclick = () => acts[b.dataset.act]();
    const g = this.game;
    // chat
    const chatin = $('#chatin');
    addEventListener('keydown', e => {
      if (e.key === 'Enter' && document.activeElement !== chatin && this.modal.classList.contains('hidden') && !$('#hud').classList.contains('hidden') && !g.nearPortal) { e.preventDefault(); chatin.focus(); }
      else if (e.key === 'Escape') { if (!this.modal.classList.contains('hidden')) this.closeModal(); else if (g.build.active) this.toggleBuild(); }
    });
    chatin.addEventListener('keydown', e => {
      if (e.key === 'Enter') { const t = chatin.value.trim(); if (t) g.sendChat(t); chatin.value = ''; chatin.blur(); e.preventDefault(); }
      if (e.key === 'Escape') chatin.blur();
      e.stopPropagation();
    });
  }

  updateBadge() {
    const g = this.game;
    $('#netbadge').textContent = g.mode === 'online'
      ? `🌐 Online · ${g.remotes.size + 1} jogador(es): ${[settings.playerName, ...[...g.remotes.values()].map(r => r.av.name)].join(', ')}`
      : '';
  }

  bindGame() {
    const g = this.game;
    g.addEventListener('toast', e => this.toast(e.detail));
    g.addEventListener('room', e => { this.setRoomName(e.detail); if (g.build.active) this.renderBuildbar(); });
    g.addEventListener('fade', e => $('#fade').classList.toggle('on', e.detail));
    g.addEventListener('players', () => this.updateBadge());
    g.addEventListener('world', () => { this.updateBadge(); if (g.build.active) this.renderBuildbar(); });
    g.addEventListener('saved', e => this.toast(g.mode === 'online' ? 'Mundo salvo no servidor' : `Jogo salvo (${Math.round(e.detail / 1024)} KB)`));
    g.addEventListener('togglebuild', () => this.toggleBuild());
    g.addEventListener('hp', () => this.renderHearts());
    g.addEventListener('closemodal', () => this.closeModal());
    g.addEventListener('focus', e => { const d = settings.showHints ? e.detail : null; const h = $('#hint'); h.textContent = d ? (d.kind === 'lock' ? '🎯 ' : d.kind === 'unlock' ? '🔓 ' : '👆 ') + d.label : ''; h.classList.toggle('lockhint', d?.kind === 'lock' || d?.kind === 'unlock'); });
    g.addEventListener('lock', e => { $('#hint').dataset.lock = e.detail || ''; });
    let stRaf = 0;
    g.addEventListener('stamina', () => {
      if (stRaf) return;
      stRaf = requestAnimationFrame(() => {
        stRaf = 0;
        const f = Math.max(0, g.stamina / settings.staminaMax);
        const el = $('#stamina');
        el.firstChild.style.width = (f * 100) + '%';
        el.classList.toggle('low', f < 0.3);
        el.title = `Stamina ${Math.round(g.stamina)}/${settings.staminaMax} · chance de acerto ${Math.round(g.hitChance() * 100)}%`;
        el.dataset.chance = Math.round(g.hitChance() * 100) + '%';
      });
    });
    g.addEventListener('panel', e => this.panel(e.detail));
    g.addEventListener('container', e => this.containerUi(e.detail));
    g.addEventListener('inventory', () => { if (this.invP.open) this.renderList('inv'); if (this.cb.open) this.renderContainer(); });
    g.addEventListener('ops', () => { if (this.cb.open) this.renderContainer(); });
    const tb = $('#talkbox');
    tb.addEventListener('pointerdown', e => { e.preventDefault(); g.advanceTalk(); });
    g.addEventListener('talk', e => {
      const d = e.detail;
      tb.hidden = !d;
      document.body.classList.toggle('talking', !!d);
      if (!d) return;
      tb.querySelector('.who').textContent = d.name;
      const txt = tb.querySelector('.txt');
      // efeito de digitação
      clearInterval(this._typeT);
      let n = 0; txt.textContent = '';
      this._typeT = setInterval(() => { n += 2; txt.textContent = d.text.slice(0, n); if (n >= d.text.length) clearInterval(this._typeT); }, 22);
      tb.querySelector('.more').textContent = d.last ? '✕' : '▼';
    });
    g.addEventListener('openinventory', () => { if (this.modal.classList.contains('hidden')) this.openInventory(); });
    g.addEventListener('inventory', () => { if (this._invOpen) this._invRender?.(); });
    g.addEventListener('buildchange', () => this.renderBuildbar());
    g.addEventListener('nearportal', e => {
      const p = e.detail;
            void p; // a dica agora vem do sistema de foco (interação só de perto)
    });
    g.addEventListener('ops', e => {
      if (e.detail.some(op => op.type.startsWith('tile') || op.type === 'sheetAdd' || op.type === 'tilesetReplace') && g.build.active) this.renderBuildbar();
    });
    g.addEventListener('portalplaced', e => this.portalDialog(e.detail, true));
    g.addEventListener('portaledit', e => this.portalDialog(e.detail, false));
    g.addEventListener('chat', e => {
      const log = $('#chatlog');
      const d = h('div', {}, h('b', {}, e.detail.name + ': '), e.detail.text);
      log.append(d);
      while (log.children.length > 8) log.firstChild.remove();
      setTimeout(() => d.remove(), 12500);
    });
  }

  // ---------- construção ----------
  toggleBuild() {
    const g = this.game;
    g.setBuild(!g.build.active);
    $('#buildbar').classList.toggle('hidden', !g.build.active);
    document.querySelector('[data-act=build]').classList.toggle('on', g.build.active);
    if (g.build.active) this.renderBuildbar();
  }

  renderBuildbar() {
    const g = this.game, b = g.build, bar = $('#buildbar');
    const tools = [['place', '✋ Colocar'], ['erase', '🧽 Apagar'], ['pick', '💧 Conta-gotas'], ['link', '🔗 Ligar portal']];
    const tb = bar.querySelector('.tools');
    tb.replaceChildren(
      ...tools.map(([t, l]) => h('button', { class: b.tool === t ? 'on' : '', onclick: () => { b.tool = t; this.renderBuildbar(); } }, l)),
      h('span', { class: 'muted' }, 'Pincel:'),
      ...[1, 2, 3, 5].map(s => h('button', { class: b.brush === s ? 'on' : '', onclick: () => { b.brush = s; this.renderBuildbar(); } }, s + '×' + s)),
      h('button', { class: b.flip ? 'on' : '', onclick: () => { b.flip = !b.flip; this.renderBuildbar(); } }, '↔ Espelhar'),
      h('button', { onclick: () => this.toggleBuild() }, '✔ Sair'),
    );
    const cur = g.view.ts.get(b.entry);
    if (cur && b.tool === 'place' && BUILD_CATS.includes(cur.cat)) this.buildCat = cur.cat;
    const tabs = bar.querySelector('.tabs');
    tabs.replaceChildren(...Object.entries(CAT_LABEL).filter(([c]) => BUILD_CATS.includes(c)).map(([c, l]) => h('button', { class: this.buildCat === c ? 'on' : '', onclick: () => { this.buildCat = c; this.renderBuildbar(); } }, l)),
      h('button', { onclick: () => this.openTileset() }, '＋ Editar tileset'));
    const pal = bar.querySelector('.palette');
    const list = g.world.tileset.filter(e => e.cat === this.buildCat && e.id !== 'exitmat' || (this.buildCat === 'portal' && e.id === 'exitmat'));
    pal.replaceChildren(...list.map(e => tileButton(e, g.world.sheets, b.entry === e.id && b.tool === 'place', () => {
      b.entry = e.id; b.tool = 'place'; this.renderBuildbar();
    })));
    if (this.buildCat === 'wall' && g.room.outdoor) pal.append(h('div', { class: 'muted', style: 'grid-column:1/-1' }, 'Entre em um interior para trocar o papel de parede.'));
  }

  // diálogo para ligar um portal a um cômodo novo/existente
  portalDialog(obj, isNew) {
    const g = this.game;
    const rooms = Object.values(g.world.rooms).filter(r => r.id !== g.roomId);
    const floors = g.world.tileset.filter(e => e.cat === 'ground');
    const walls = g.world.tileset.filter(e => e.cat === 'wall');
    const name = h('input', { value: '' , placeholder: 'Nome do cômodo' });
    const w = h('input', { type: 'number', value: 10, min: 4, max: 64 });
    const d = h('input', { type: 'number', value: 8, min: 4, max: 64 });
    const floor = h('select', {}, floors.map(f => h('option', { value: f.id, selected: f.id === 'wood' }, f.name)));
    const wall = h('select', {}, h('option', { value: '' }, '(sem paredes)'), walls.map(f => h('option', { value: f.id, selected: f.id === 'wallpaper' }, f.name)));
    const kind = h('select', {}, ROOM_KINDS.map(([v, l]) => h('option', { value: v, selected: v === 'indoor' }, l)));
    const sel = h('select', {}, rooms.map(r => h('option', { value: r.id, selected: obj.link?.room === r.id }, r.name)));
    const content = h('div', {},
      obj.link ? h('p', { class: 'muted' }, 'Leva atualmente para: ', h('b', {}, g.world.rooms[obj.link.room]?.name || '?')) : null,
      h('h3', {}, 'Criar novo cômodo'),
      h('label', { class: 'field' }, 'Nome', name),
      h('div', { class: 'split' }, h('label', { class: 'field' }, 'Largura', w), h('label', { class: 'field' }, 'Profundidade', d)),
      h('div', { class: 'split' }, h('label', { class: 'field' }, 'Piso', floor), h('label', { class: 'field' }, 'Paredes', wall)),
      h('label', { class: 'field' }, 'Tipo (cada tipo tem sua configuração em ⚙️)', kind),
      h('button', { class: 'btn primary', onclick: async () => {
        const r = await g.createRoomForPortal(obj, { name: name.value.trim() || undefined, w: +w.value, h: +d.value, floor: floor.value, wall: wall.value || null, kind: kind.value, outdoor: kind.value === 'outdoor' });
        this.toast(`Cômodo "${r.name}" criado!`);
        this.closeModal();
      } }, '✨ Criar e ligar'),
      rooms.length ? [h('h3', {}, 'Ou ligar a um cômodo existente'), h('div', { class: 'split' }, sel,
        h('button', { class: 'btn', style: 'flex:0 0 auto', onclick: async () => { await g.linkPortal(obj.id, sel.value); this.toast('Portal ligado.'); this.closeModal(); } }, '🔗 Ligar'))] : null,
    );
    this.openModal(isNew ? 'Novo portal' : 'Editar portal', content, [
      obj.link ? ['Remover ligação', async () => { await g.doOps([{ type: 'updateObj', room: g.roomId, id: obj.id, patch: { link: null } }]); this.closeModal(); }] : null,
      ['Fechar', () => this.closeModal()],
    ].filter(Boolean));
  }

  // ---------- cômodos ----------
  openRooms() {
    const g = this.game;
    const render = () => {
      const list = h('div', { class: 'rooms' }, Object.values(g.world.rooms).map(r => {
        const doors = Object.values(g.world.rooms).flatMap(rr => Object.values(rr.objects).filter(o => o.link?.room === r.id).map(() => rr.name));
        return h('div', { class: 'roomrow' },
          h('div', { class: 'n' }, ({ outdoor: '🏝 ', cave: '🪨 ', indoor: '🏠 ', test: '🧪 ' }[r.kind] || '🏠 ') + r.name + (r.id === g.roomId ? ' (aqui)' : ''),
            h('small', {}, `${r.w}×${r.h} · ${Object.keys(r.objects).length} objetos` + (doors.length ? ` · entradas: ${[...new Set(doors)].join(', ')}` : r.id === 'main' ? '' : ' · sem entrada'))),
          h('button', { class: 'btn primary', onclick: () => { this.closeModal(); g.enterRoom(r.id, r.spawn.x, r.spawn.z); } }, 'Ir'),
          h('button', { class: 'btn', onclick: () => this.editRoom(r, render) }, 'Editar'),
          r.id !== 'main' ? h('button', { class: 'btn danger', onclick: async () => { if (await this.confirm(`Excluir "${r.name}"? Os portais que levam até ele ficarão sem destino.`)) { await g.doOps([{ type: 'roomDelete', id: r.id }]); render(); } } }, '🗑') : null,
        );
      }));
      const content = h('div', {},
        h('p', { class: 'muted' }, 'Cômodos são mapas internos (casas, lojas, cavernas). Para criar um com entrada: abra Construir → Portais e coloque uma casa/porta no mapa. Você também pode criar um cômodo solto aqui e ligá-lo depois com a ferramenta "Ligar portal".'),
        list);
      this.openModal('Cômodos', content, [
        ['＋ Novo cômodo', () => this.newRoomForm(render), 'primary'],
        ['📍 Definir ponto de chegada aqui', async () => { await g.doOps([{ type: 'roomUpdate', id: g.roomId, patch: { spawn: { x: g.player.x, z: g.player.z } } }]); this.toast('Ponto de chegada atualizado.'); }],
        ['Fechar', () => this.closeModal()],
      ]);
    };
    render();
  }

  newRoomForm(back) {
    const g = this.game;
    const floors = g.world.tileset.filter(e => e.cat === 'ground');
    const walls = g.world.tileset.filter(e => e.cat === 'wall');
    const name = h('input', { value: 'Novo cômodo' });
    const w = h('input', { type: 'number', value: 10, min: 4, max: 128 });
    const d = h('input', { type: 'number', value: 8, min: 4, max: 128 });
    const floor = h('select', {}, floors.map(f => h('option', { value: f.id, selected: f.id === 'wood' }, f.name)));
    const wall = h('select', {}, h('option', { value: '' }, '(sem paredes)'), walls.map(f => h('option', { value: f.id }, f.name)));
    const kind = h('select', {}, ROOM_KINDS.map(([v, l]) => h('option', { value: v, selected: v === 'indoor' }, l)));
    this.openModal('Novo cômodo', h('div', {},
      h('label', { class: 'field' }, 'Tipo', kind),
      h('label', { class: 'field' }, 'Nome', name),
      h('div', { class: 'split' }, h('label', { class: 'field' }, 'Largura', w), h('label', { class: 'field' }, 'Profundidade', d)),
      h('div', { class: 'split' }, h('label', { class: 'field' }, 'Piso', floor), h('label', { class: 'field' }, 'Paredes', wall)),
      h('p', { class: 'muted' }, 'O capacho de saída do novo cômodo leva de volta para onde você está agora.'),
    ), [
      ['Cancelar', back],
      ['Criar e entrar', async () => {
        const r = await g.createRoom({ name: name.value.trim() || 'Cômodo', w: +w.value, h: +d.value, floor: floor.value, wall: wall.value || null, kind: kind.value, outdoor: kind.value === 'outdoor' });
        this.closeModal();
        g.enterRoom(r.id, r.spawn.x, r.spawn.z);
      }, 'primary'],
    ]);
  }

  editRoom(r, back) {
    const g = this.game;
    const floors = g.world.tileset.filter(e => e.cat === 'ground');
    const walls = g.world.tileset.filter(e => e.cat === 'wall');
    const name = h('input', { value: r.name });
    const w = h('input', { type: 'number', value: r.w, min: 4, max: 256 });
    const d = h('input', { type: 'number', value: r.h, min: 4, max: 256 });
    const floor = h('select', {}, floors.map(f => h('option', { value: f.id, selected: f.id === r.floor }, f.name)));
    const repaint = h('input', { type: 'checkbox', checked: true });
    const wall = h('select', { disabled: r.outdoor }, h('option', { value: '' }, '(sem paredes)'), walls.map(f => h('option', { value: f.id, selected: f.id === r.wall }, f.name)));
    const kind = h('select', {}, ROOM_KINDS.map(([v, l]) => h('option', { value: v, selected: v === (r.kind || (r.outdoor ? 'outdoor' : 'indoor')) }, l)));
    if (r.id === 'main') kind.disabled = true;
    this.openModal('Editar: ' + r.name, h('div', {},
      h('label', { class: 'field' }, 'Nome', name),
      h('label', { class: 'field' }, 'Tipo (cada tipo tem sua configuração em ⚙️)', kind),
      h('div', { class: 'split' }, h('label', { class: 'field' }, 'Largura', w), h('label', { class: 'field' }, 'Profundidade', d)),
      h('div', { class: 'split' }, h('label', { class: 'field' }, 'Piso padrão', floor), h('label', { class: 'field' }, 'Paredes', wall)),
      h('label', { class: 'field inline' }, 'Repintar o piso antigo com o novo', repaint),
      h('p', { class: 'muted' }, 'Diminuir o tamanho remove objetos fora da nova área.'),
    ), [
      ['Voltar', back],
      ['Aplicar', async () => {
        const patch = { name: name.value.trim(), floor: floor.value, repaint: repaint.checked };
        if (+w.value !== r.w) patch.w = +w.value;
        if (+d.value !== r.h) patch.h = +d.value;
        if (!r.outdoor) patch.wall = wall.value || null;
        if (r.id !== 'main') patch.kind = kind.value;
        await g.doOps([{ type: 'roomUpdate', id: r.id, patch }]);
        if (r.id === g.roomId) { g.applyLook(); this.setRoomName(g.world.rooms[r.id]); }
        back();
      }, 'primary'],
    ]);
  }

  // ---------- editor de tileset ----------
  openTileset(selectId) {
    const g = this.game;
    let sel = g.world.tileset.find(e => e.id === (selectId || g.build.entry)) || g.world.tileset[0];
    let draft = clone(sel);
    let filter = 'all';
    const listEl = h('div', { class: 'ts-list' });
    const prevImg = h('img');
    const form = h('div');

    const renderList = () => {
      const items = g.world.tileset.filter(e => filter === 'all' || e.cat === filter);
      listEl.replaceChildren(...items.map(e => tileButton(e, g.world.sheets, e.id === sel?.id, () => { sel = e; draft = clone(e); renderList(); renderForm(); })));
    };
    const updatePreview = async () => {
      try { prevImg.src = await thumbFresh(draft, g.world.sheets); } catch { prevImg.removeAttribute('src'); }
    };
    const num = (k, label, step = 0.1, min = 0.1, max = 20, def = '') => h('label', { class: 'field' }, label,
      h('input', { type: 'number', step, min, max, value: draft[k] ?? def, oninput: e => { draft[k] = +e.target.value; } }));
    const check = (label, checked, fn) => h('label', { class: 'field check' }, h('input', { type: 'checkbox', checked, onchange: e => fn(e.target.checked) }), label);
    const renderForm = () => {
      if (!draft) { form.replaceChildren(h('p', { class: 'muted' }, 'Selecione um item.')); return; }
      const isNew = !g.world.tileset.some(e => e.id === draft.id);
      const svgArea = h('textarea', { rows: 9, style: 'width:100%', value: draft.svg || '', disabled: !!draft.sheet,
        oninput: e => { draft.svg = e.target.value; clearTimeout(this._pv); this._pv = setTimeout(updatePreview, 250); } });
      const cat = h('select', { onchange: e => { draft.cat = e.target.value; if (draft.cat !== 'ground' && !draft.w) { draft.w = 1; draft.h = 1; } renderForm(); } },
        Object.entries(CAT_LABEL).map(([c, l]) => h('option', { value: c, selected: draft.cat === c }, l)));
      const fields = [];
      if (draft.cat === 'ground') {
        fields.push(h('div', { class: 'split' },
          check('Andável', draft.walk !== false, v => { draft.walk = v; }),
          num('height', 'Altura do piso', 0.05, -2, 2),
          h('label', { class: 'field' }, 'Cor lateral', h('input', { type: 'color', value: draft.side || '#7a5a3a', oninput: e => { draft.side = e.target.value; } }))));
      } else if (draft.cat !== 'wall') {
        fields.push(h('div', { class: 'split' }, num('w', 'Largura (u)'), num('h', 'Altura (u)')));
        fields.push(h('div', { class: 'split' }, num('fw', 'Pegada X (tiles)', 1, 1, 16, 1), num('fd', 'Pegada Z (tiles)', 1, 1, 16, 1)));
        fields.push(h('div', { class: 'split' },
          check('Sólido (bloqueia)', !!draft.solid, v => { draft.solid = v; }),
          check('Deitado no chão', !!draft.flat, v => { draft.flat = v; })));
        fields.push(h('button', { class: 'btn', onclick: () => { const a = svgAspectOf(draft); draft.w = +(draft.h * a).toFixed(2); renderForm(); } }, '↔ Ajustar largura à proporção do SVG'));
      }
      form.replaceChildren(
        h('div', { class: 'ts-prev' }, prevImg),
        h('div', { class: 'split' },
          h('label', { class: 'field' }, 'ID', h('input', { value: draft.id, disabled: !isNew, oninput: e => { draft.id = e.target.value.replace(/[^\w\-]/g, '_'); } })),
          h('label', { class: 'field' }, 'Nome', h('input', { value: draft.name, oninput: e => { draft.name = e.target.value; } })),
          h('label', { class: 'field' }, 'Categoria', cat)),
        ...fields,
        draft.sheet ? h('p', { class: 'muted' }, `Recorte da folha "${draft.sheet.id}" (x ${draft.sheet.x}, y ${draft.sheet.y}, ${draft.sheet.w}×${draft.sheet.h}px)`) :
          h('label', { class: 'field' }, h('span', {}, 'SVG ', h('button', { class: 'btn', onclick: async () => {
            try { const f = await pickFile('.svg,image/svg+xml'); draft.svg = f.data; if (!draft.name || draft.name === 'Novo item') draft.name = f.name.replace(/\.svg$/i, ''); renderForm(); } catch {}
          } }, '📂 Carregar .svg')), svgArea),
        h('div', { class: 'split', style: 'margin-top:8px' },
          h('button', { class: 'btn primary', onclick: async () => {
            const e = sanitizeEntry(draft);
            if (!e) return this.toast('Item inválido (precisa de ID e SVG).');
            await g.doOps([{ type: 'tileAdd', entry: e }]);
            sel = g.world.tileset.find(x => x.id === e.id); draft = clone(sel);
            renderList(); renderForm(); this.toast('Salvo no tileset.');
          } }, isNew ? '＋ Adicionar' : '💾 Salvar'),
          h('button', { class: 'btn', onclick: () => { draft = { ...clone(draft), id: draft.id + '_' + Math.random().toString(36).slice(2, 5), name: draft.name + ' (cópia)' }; renderForm(); } }, '⧉ Duplicar'),
          h('button', { class: 'btn', onclick: () => { g.build.entry = draft.id; g.build.tool = 'place'; this.closeModal(); if (!g.build.active) this.toggleBuild(); else this.renderBuildbar(); } }, '✋ Usar'),
          !isNew ? h('button', { class: 'btn danger', onclick: async () => {
            if (!await this.confirm(`Remover "${draft.name}" do tileset? Objetos já colocados aparecerão como textura ausente.`)) return;
            await g.doOps([{ type: 'tileRemove', id: draft.id }]);
            sel = g.world.tileset[0]; draft = clone(sel); renderList(); renderForm();
          } }, '🗑') : null),
      );
      updatePreview();
    };

    const filters = h('div', { class: 'row', style: 'display:flex;gap:4px;flex-wrap:wrap;margin-bottom:6px' },
      [['all', 'Todos'], ...Object.entries(CAT_LABEL)].map(([c, l]) => h('button', { class: 'btn' + (filter === c ? ' on' : ''), onclick: e => { filter = c; [...filters.children].forEach(b => b.classList.remove('on')); e.target.classList.add('on'); renderList(); } }, l)));

    const content = h('div', {},
      h('p', { class: 'muted' }, 'Todos os objetos são desenhos 2D em SVG que funcionam como "tapa-buraco" no mundo 3D. Edite, crie novos, importe arquivos .svg ou uma folha de tiles (PNG/SVG) recortada em grade. O tileset é salvo junto com o mundo e compartilhado no multijogador.'),
      h('div', { class: 'ts-layout' }, h('div', {}, filters, listEl), form));
    this.openModal('Tileset', content, [
      ['＋ Novo item', () => { draft = { id: 'custom_' + Math.random().toString(36).slice(2, 7), name: 'Novo item', cat: filter === 'all' ? 'object' : filter, w: 1, h: 1, solid: true, svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">\n  <circle cx="32" cy="32" r="28" fill="#f0a040"/>\n</svg>' }; sel = null; renderList(); renderForm(); }],
      ['🧩 Importar folha (grade)', () => this.importSheet(() => this.openTileset())],
      ['⬇ Exportar tileset', () => this.exportJson('tileset.json', { tileset: g.world.tileset, sheets: g.world.sheets })],
      ['⬆ Importar tileset', async () => {
        try {
          const f = await pickFile('.json');
          const d = JSON.parse(f.data);
          const entries = Array.isArray(d) ? d : d.tileset;
          if (!Array.isArray(entries)) throw new Error('formato desconhecido');
          const merge = await this.dialog('Mesclar com o tileset atual ou substituir tudo?', { ok: 'Mesclar', cancel: 'Substituir' });
          const map = new Map((merge ? g.world.tileset : []).map(e => [e.id, e]));
          for (const e of entries) map.set(e.id, e);
          await g.doOps([{ type: 'tilesetReplace', entries: [...map.values()], sheets: { ...(merge ? g.world.sheets : {}), ...(d.sheets || {}) } }]);
          this.openTileset();
        } catch (e) { if (e.message !== 'nenhum arquivo') this.toast('Erro: ' + e.message); }
      }],
      ['↺ Restaurar padrão', async () => {
        if (!await this.confirm('Restaurar os itens padrão? Itens personalizados são mantidos.')) return;
        const map = new Map(g.world.tileset.map(e => [e.id, e]));
        for (const e of DEFAULT_TILESET) map.set(e.id, clone(e));
        await g.doOps([{ type: 'tilesetReplace', entries: [...map.values()] }]);
        this.openTileset();
      }],
    ]);
    renderList(); renderForm();
  }

  importSheet(back) {
    const g = this.game;
    let file = null, img = null;
    const info = h('p', { class: 'muted' }, 'Escolha uma imagem PNG ou SVG contendo vários tiles organizados em grade.');
    const cols = h('input', { type: 'number', value: 4, min: 1, max: 64 });
    const rows = h('input', { type: 'number', value: 4, min: 1, max: 64 });
    const cat = h('select', {}, Object.entries(CAT_LABEL).map(([c, l]) => h('option', { value: c, selected: c === 'object' }, l)));
    const prefix = h('input', { value: 'folha' });
    const size = h('input', { type: 'number', value: 1, step: 0.1, min: 0.1 });
    const solid = h('input', { type: 'checkbox', checked: true });
    const skipEmpty = h('input', { type: 'checkbox', checked: true });
    const preview = h('div', { class: 'ts-prev', style: 'height:auto;min-height:100px' });
    this.openModal('Importar folha de tiles', h('div', {},
      info,
      h('button', { class: 'btn', onclick: async () => {
        try {
          file = await pickFile('image/png,image/svg+xml,image/jpeg,image/webp,.svg,.png', true);
          img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = file.data; });
          info.textContent = `${file.name}: ${img.naturalWidth}×${img.naturalHeight}px`;
          preview.replaceChildren(h('img', { src: file.data, style: 'max-height:200px;image-rendering:pixelated' }));
          prefix.value = file.name.replace(/\.\w+$/, '').replace(/[^\w]/g, '_');
        } catch {}
      } }, '📂 Escolher imagem'),
      preview,
      h('div', { class: 'split' }, h('label', { class: 'field' }, 'Colunas', cols), h('label', { class: 'field' }, 'Linhas', rows)),
      h('div', { class: 'split' }, h('label', { class: 'field' }, 'Categoria', cat), h('label', { class: 'field' }, 'Prefixo do ID', prefix), h('label', { class: 'field' }, 'Altura (u)', size)),
      h('label', { class: 'field inline' }, 'Objetos sólidos', solid),
      h('label', { class: 'field inline' }, 'Ignorar células vazias (transparentes)', skipEmpty),
    ), [
      ['Voltar', back],
      ['Importar', async () => {
        if (!img) return this.toast('Escolha uma imagem primeiro.');
        const C = Math.max(1, +cols.value | 0), R = Math.max(1, +rows.value | 0);
        const cw = img.naturalWidth / C, ch = img.naturalHeight / R;
        const sheetId = prefix.value + '_' + Math.random().toString(36).slice(2, 6);
        const probe = document.createElement('canvas'); probe.width = img.naturalWidth; probe.height = img.naturalHeight;
        const pctx = probe.getContext('2d'); pctx.drawImage(img, 0, 0);
        const ops = [{ type: 'sheetAdd', id: sheetId, data: file.data }];
        let n = 0;
        for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) {
          const x = Math.round(c * cw), y = Math.round(r * ch), w = Math.round(cw), hh = Math.round(ch);
          if (skipEmpty.checked) {
            const d = pctx.getImageData(x, y, w, hh).data;
            let any = false; for (let i = 3; i < d.length; i += 16) if (d[i] > 10) { any = true; break; }
            if (!any) continue;
          }
          const hU = +size.value || 1;
          const e = { id: `${prefix.value}_${r}_${c}`, name: `${prefix.value} ${r + 1}-${c + 1}`, cat: cat.value, sheet: { id: sheetId, x, y, w, h: hh } };
          if (cat.value === 'ground') Object.assign(e, { walk: true, height: 0 });
          else if (cat.value !== 'wall') Object.assign(e, { w: +(hU * w / hh).toFixed(2), h: hU, solid: solid.checked });
          ops.push({ type: 'tileAdd', entry: e }); n++;
        }
        await g.doOps(ops);
        this.toast(`${n} itens importados.`);
        back();
      }, 'primary'],
    ]);
  }

  // ---------- inventário por gestos (lista vertical que entra pela esquerda) ----------
  // Painéis por gestos: inventário entra pela DIREITA; baú/saque pela ESQUERDA.
  // Com os dois abertos, a metade esquerda da tela controla o baú e a direita o inventário.
  panel(cmd) {
    const g = this.game;
    this.invP ||= { open: false, idx: 0 };
    this.contP ||= { open: false, idx: 0 };
    const show = (key, on) => {
      const P = key === 'inv' ? this.invP : this.contP, el = $(key === 'inv' ? '#invwheel' : '#lootwheel');
      if (P.open === on) { if (on) this.renderList(key); return; }
      P.open = on;
      if (on) { el.hidden = false; requestAnimationFrame(() => el.classList.add('open')); this.renderList(key); }
      else { el.classList.remove('open'); setTimeout(() => { if (!P.open) el.hidden = true; }, 220); }
      g.input.invOpen = this.invP.open || this.contP.open;
      $('#hint').classList.toggle('dim', g.input.invOpen);
    };
    if (cmd.open === 'inv') return show('inv', true);
    if (cmd.open === 'container') { this.contP.idx = 0; show('cont', true); show('inv', true); return; }
    if (cmd.closeContainer) { show('cont', false); show('inv', false); return; }
    if (cmd.swipe) {
      // → fecha tudo; ← guarda o item selecionado no baú, ou larga no chão se não houver baú
      if (cmd.swipe === 'right') { if (this.contP.open) g.closeContainer(); else show('inv', false); return; }
      const sl = g.inv.slots[this.invP.idx];
      if (!this.invP.open || !sl) return;
      if (g.container?.kind === 'chest') g.storeInContainer(sl.id);
      else { g.dropItem(sl.id); this.toast(`Largou: ${ITEMS[sl.id]?.name || sl.id}`); }
      return;
    }
    const side = cmd.side || (typeof cmd.tap === 'string' ? cmd.tap : null);
    const key = this.contP.open ? (side === 'right' ? 'inv' : 'cont') : 'inv';
    if (cmd.step) {
      const P = key === 'inv' ? this.invP : this.contP;
      const n = key === 'inv' ? g.inv.slots.length : g.containerItems().length;
      if (!n) return;
      const ni = Math.max(0, Math.min(n - 1, P.idx + cmd.step));
      if (ni !== P.idx) { P.idx = ni; this.renderList(key, cmd.step); }
      return;
    }
    if (cmd.tap) {
      if (key === 'cont') return g.takeFromContainer(this.contP.idx);
      const sl = g.inv.slots[this.invP.idx];
      if (sl) g.useItem(sl.id);
    }
  }

  setRoomName(r) { $('#roomname').textContent = ({ outdoor: '🏝 ', cave: '🪨 ', indoor: '🏠 ', test: '🧪 ' }[r.kind] || '🏠 ') + r.name; }

  // ---------- container (baú ou corpo): itens do container à esquerda, seus itens à direita ----------
  // Container (baú ou corpo): lista do container entra pela esquerda, a sua pela direita.
  // ↑↓ escolhe o item da lista ativa, ← → troca de lista (deslizar para fora fecha), toque passa o item.
  containerUi(cmd) {
    const g = this.game;
    const both = on => {
      for (const [key, sel] of [['cont', '#lootwheel'], ['inv', '#invwheel']]) {
        const P = key === 'inv' ? this.invP : this.contP, el = $(sel);
        P.open = on;
        if (on) { el.hidden = false; requestAnimationFrame(() => el.classList.add('open')); }
        else { el.classList.remove('open', 'active'); setTimeout(() => { if (!P.open) el.hidden = true; }, 220); }
      }
      $('#hint').classList.toggle('dim', on);
      g.input.invOpen = false;
    };
    if (cmd.open === true) {
      this.cb.open = true; this.cb.side = g.containerItems().length ? 'cont' : 'inv';
      this.contP.idx = 0; both(true); this.renderContainer();
    } else if (cmd.open === false) {
      this.cb.open = false; both(false);
    } else if (cmd.side && this.cb.open) {
      if (cmd.side === 'left') { if (this.cb.side === 'inv') this.cb.side = 'cont'; else return g.closeContainer(); }
      else { if (this.cb.side === 'cont') this.cb.side = 'inv'; else return g.closeContainer(); }
      this.renderContainer();
    } else if (cmd.step && this.cb.open) {
      const key = this.cb.side, P = key === 'inv' ? this.invP : this.contP;
      const n = key === 'inv' ? g.inv.slots.length : g.containerItems().length;
      if (!n) return;
      const ni = Math.max(0, Math.min(n - 1, P.idx + cmd.step));
      if (ni !== P.idx) { P.idx = ni; this.renderList(key, cmd.step); this.markActive(); }
    } else if (cmd.tap && this.cb.open) {
      const side = this.cb.side;
      const pr = side === 'cont' ? g.takeFromContainer(this.contP.idx) : (g.inv.slots[this.invP.idx] && g.storeInContainer(g.inv.slots[this.invP.idx].id));
      Promise.resolve(pr).then(() => this.renderContainer());
    }
  }

  renderContainer() {
    if (!this.cb.open) return;
    this.renderList('cont'); this.renderList('inv'); this.markActive();
  }

  markActive() {
    $('#lootwheel').classList.toggle('active', this.cb.open && this.cb.side === 'cont');
    $('#invwheel').classList.toggle('active', this.cb.open && this.cb.side === 'inv');
  }

  renderList(key, dir = 0) {
    const g = this.game, isInv = key === 'inv';
    const P = isInv ? this.invP : this.contP;
    const root = $(isInv ? '#invwheel' : '#lootwheel'), list = root.querySelector('.list');
    const slots = isInv ? g.inv.slots : g.containerItems();
    P.idx = Math.max(0, Math.min(P.idx, slots.length - 1));
    const chest = g.container?.kind === 'chest';
    const row = (k, cls) => {
      const sl = slots[k];
      if (!sl) return h('div', { class: 'wrow ghost ' + cls });
      const it = ITEMS[sl.id] || { name: sl.id, svg: '<svg xmlns="http://www.w3.org/2000/svg"/>' };
      const eq = isInv && (g.inv.weapon === sl.id || g.inv.hat === sl.id);
      let act;
      if (!isInv) act = 'pegar →';
      else if (this.cb.open) act = '← guardar';
      else act = it.kind === 'food' ? 'comer' : it.kind === 'weapon' ? (eq ? 'guardar' : 'empunhar') : it.kind === 'hat' ? (eq ? 'tirar' : 'vestir') : 'examinar';
      return h('div', { class: 'wrow ' + cls + (eq ? ' eq' : '') },
        h('img', { src: svgToDataUrl(it.svg), alt: '' }),
        h('div', { class: 'wtxt' }, h('b', {}, it.name + (sl.n > 1 ? ` ×${sl.n}` : '')), cls === 'cur' && act ? h('small', {}, `toque: ${act}` + (isInv && !this.cb.open ? ' · ← largar' : '')) : null));
    };
    if (!slots.length) list.replaceChildren(h('div', { class: 'wrow cur' }, h('div', { class: 'wtxt' }, h('b', {}, isInv ? 'Inventário vazio' : 'Vazio'))));
    else list.replaceChildren(row(P.idx - 1, 'prev'), row(P.idx, 'cur'), row(P.idx + 1, 'next'));
    list.classList.remove('up', 'down');
    if (dir) { void list.offsetWidth; list.classList.add(dir > 0 ? 'down' : 'up'); }
    const c = g.container;
    root.querySelector('.pos').textContent = (isInv ? 'Inventário' : c?.kind === 'chest' ? 'Baú' : `Saque: ${c?.ref?.def?.name || ''}`) + (slots.length ? ` · ${P.idx + 1}/${slots.length}` : '');
    root.querySelector('.help').textContent = this.cb.open
      ? (isInv ? '↑↓ escolhe · ← vai ao container · → fecha' : '↑↓ escolhe · → vai aos seus itens · ← fecha')
      : '↑↓ · toque usa · ← larga · → fecha';
  }

  // ---------- vida ----------
  renderHearts() {
    const g = this.game, el = $('#hearts');
    const max = settings.playerMaxHp, hp = g.hp;
    const parts = [];
    for (let i = 0; i < max; i += 2) {
      const v = Math.max(0, Math.min(2, hp - i));
      parts.push(h('span', { class: 'heart' + (v === 2 ? '' : v === 1 ? ' half' : ' empty') }, '♥'));
    }
    el.replaceChildren(...parts);
    el.title = `Vida: ${hp}/${max}`;
  }

  // ---------- personalização de personagem ----------
  openCustomizer(look, onSave, title = 'Personagem') {
    let L = normalizeLook(look);
    const front = h('img', { alt: 'frente' }), back = h('img', { alt: 'costas' });
    const body = h('div', { class: 'cust-opts' });
    const draw = () => {
      front.src = svgToDataUrl(lookSvg(L, 0, false));
      back.src = svgToDataUrl(lookSvg(L, 0, true));
      body.replaceChildren(...Object.entries(LOOK_OPTIONS).map(([k, o]) => h('div', { class: 'cust-row' },
        h('span', { class: 'cust-label' }, o.label),
        h('div', { class: 'cust-choices' }, o.type === 'color'
          ? [...o.swatches.map(c => h('button', { class: 'swatch' + (L[k] === c ? ' on' : ''), style: `background:${c}`, title: c, onclick: () => { L[k] = c; draw(); } })),
             h('input', { type: 'color', value: L[k], title: 'Outra cor', oninput: e => { L[k] = e.target.value; front.src = svgToDataUrl(lookSvg(L)); back.src = svgToDataUrl(lookSvg(L, 0, true)); }, onchange: () => draw() })]
          : o.options.map(([v, l]) => h('button', { class: 'btn' + (L[k] === v ? ' on' : ''), onclick: () => { L[k] = v; draw(); } }, l))))));
    };
    draw();
    this.openModal(title, h('div', { class: 'cust' }, h('div', { class: 'cust-prev' }, front, back), body), [
      ['🎲 Aleatório', () => { L = normalizeLook(randomLook()); draw(); }],
      ['↺ Padrão', () => { L = { ...DEFAULT_LOOK }; draw(); }],
      ['Cancelar', () => this.closeModal()],
      ['✔ Salvar', () => { onSave(L); this.closeModal(); }, 'primary'],
    ]);
  }

  // ---------- inventário ----------
  openInventory() {
    const g = this.game;
    let sel = g.inv.slots[0]?.id || null;
    const content = h('div', {});
    const render = () => {
      if (sel && !g.inv.count(sel)) sel = g.inv.slots[0]?.id || null;
      const it = sel && ITEMS[sel];
      const weapon = g.inv.weapon ? ITEMS[g.inv.weapon] : null;
      const grid = h('div', { class: 'inv-grid' }, g.inv.slots.map(sl => h('button', { class: 'inv-slot' + (sl.id === sel ? ' on' : ''), title: ITEMS[sl.id].name, onclick: () => { sel = sl.id; render(); } },
        h('img', { src: svgToDataUrl(ITEMS[sl.id].svg), alt: '' }), sl.n > 1 ? h('b', {}, sl.n) : null,
        (g.inv.weapon === sl.id || g.inv.hat === sl.id) ? h('i', {}, 'E') : null)),
        ...Array.from({ length: Math.max(0, 12 - g.inv.slots.length) }, () => h('div', { class: 'inv-slot empty' })));
      content.replaceChildren(
        h('div', { class: 'inv-stats' },
          h('span', {}, `♥ ${g.hp}/${settings.playerMaxHp}`),
          h('span', {}, `⚔ Dano ${settings.attackDamage + (weapon?.damage || 0)}` + (weapon ? ` (${weapon.name})` : ' (mãos)')),
          h('span', {}, `🏆 ${g.stats.kills || 0} derrotados`)),
        grid,
        it ? h('div', { class: 'inv-detail' },
          h('img', { src: svgToDataUrl(it.svg), alt: '' }),
          h('div', { style: 'flex:1;min-width:0' }, h('b', {}, it.name, ` ×${g.inv.count(sel)}`), h('p', { class: 'muted', style: 'margin:4px 0' }, it.desc),
            h('div', { class: 'split', style: 'flex-wrap:wrap' },
              it.kind === 'food' ? h('button', { class: 'btn primary', onclick: () => { g.useItem(sel); render(); } }, '🍴 Usar') : null,
              it.kind === 'weapon' || it.kind === 'hat' ? h('button', { class: 'btn primary', onclick: () => { g.useItem(sel); render(); } }, (g.inv.weapon === sel || g.inv.hat === sel) ? 'Desequipar' : '⚔ Equipar') : null,
              h('button', { class: 'btn', onclick: () => { g.dropItem(sel); render(); } }, '⬇ Largar')))) :
          h('p', { class: 'muted' }, 'Inventário vazio. Derrote criaturas ou bata em árvores e pedras para conseguir itens.'),
      );
    };
    this._invRender = render; this._invOpen = true;
    render();
    this.openModal('🎒 Itens', content, [['Fechar', () => this.closeModal(), 'primary']]);
    this.onClose = () => { this._invOpen = false; };
  }

  // ---------- NPCs ----------
  openNpcs() {
    const g = this.game;
    const room = g.room;
    const list = Object.values(room.npcs || {});
    const ts = g.view.ts;
    const icon = n => {
      const e = n.sprite !== 'person' && ts.get(n.sprite);
      return h('img', { class: 'npc-ic', src: e ? svgToDataUrl(e.svg || '<svg xmlns="http://www.w3.org/2000/svg"/>') : svgToDataUrl(lookSvg(n.look)), alt: '' });
    };
    const content = h('div', {},
      h('p', { class: 'muted' }, `NPCs de "${room.name}". Hostis perseguem e atacam o jogador; atacáveis podem ser derrotados e soltam itens. Use criaturas do tileset (categoria Criaturas) ou pessoas personalizadas.`),
      h('div', { class: 'rooms' }, list.length ? list.map(n => h('div', { class: 'roomrow' }, icon(n),
        h('div', { class: 'n' }, n.name, h('small', {}, [NPC_BEHAVIORS.find(b => b[0] === n.behavior)?.[1], n.hostile ? '⚔ hostil' : 'amigável', n.attackable ? `♥ ${n.hp}` : null, n.drop ? `solta ${ITEMS[n.drop]?.name || n.drop}` : null].filter(Boolean).join(' · '))),
        h('button', { class: 'btn', onclick: () => { this.closeModal(); g.player.x = n.x; g.player.z = n.z + 1; } }, 'Ir até'),
        h('button', { class: 'btn primary', onclick: () => this.editNpc(n) }, 'Editar'),
        h('button', { class: 'btn danger', onclick: async () => { if (await this.confirm(`Remover ${n.name}?`)) { await g.doOps([{ type: 'npcRemove', room: g.roomId, id: n.id }]); this.openNpcs(); } } }, '🗑'),
      )) : h('p', { class: 'muted' }, 'Nenhum NPC neste cômodo.')));
    const add = async preset => {
      const p = g.player;
      const n = { id: makeId('n'), x: +(p.x + Math.sin(p.rot) * 1.2).toFixed(2), z: +(p.z + Math.cos(p.rot) * 1.2).toFixed(2), ...preset };
      await g.doOps([{ type: 'npcAdd', room: g.roomId, npc: n }]);
      this.editNpc(g.room.npcs[n.id]);
    };
    this.openModal('🧑 NPCs', content, [
      ['＋ Morador', () => add({ name: 'Morador', sprite: 'person', look: randomLook(), behavior: 'wander', radius: 3, dialog: ['Olá!'] }), 'primary'],
      ['＋ Boneco de treino', () => add({ name: 'Boneco de treino', sprite: 'dummy', behavior: 'idle', speed: 0, dummy: true, attackable: true, hostile: false, hp: 30, damage: 0, drop: '', respawn: 3, dialog: [] }), 'primary'],
      ['＋ Atirador', () => add({ name: 'Polvo', sprite: 'octopus', behavior: 'wander', hostile: true, attackable: true, ai: 'ranged', hp: 4, damage: 1, aggro: 8, drop: 'arrow', speed: 1.2 }), 'primary'],
      ['＋ Chefe', () => add({ name: 'Polvo Gigante', sprite: 'kraken', behavior: 'idle', hostile: true, attackable: true, ai: 'boss', boss: true, hp: 45, damage: 2, aggro: 9, reach: 2.4, windup: 0.8, fireRate: 2.2, drop: 'sword_iron', dropChance: 1, respawn: 180, speed: 1.3 }), 'primary'],
      ['＋ Inimigo', () => add({ name: 'Caranguejo', sprite: 'slime', behavior: 'wander', hostile: true, attackable: true, hp: 3, damage: 1, drop: 'shell', speed: 1.5 }), 'primary'],
      ['Fechar', () => this.closeModal()],
    ]);
  }

  editNpc(n) {
    const g = this.game;
    const d = clone(n);
    const creatures = g.world.tileset.filter(e => e.cat === 'creature' || e.cat === 'object');
    const preview = h('img', { class: 'npc-prev', alt: '' });
    const upd = () => {
      const e = d.sprite !== 'person' && g.view.ts.get(d.sprite);
      preview.src = e ? (e.svg ? svgToDataUrl(e.svg) : '') : svgToDataUrl(lookSvg(d.look));
      lookBtn.hidden = d.sprite !== 'person';
    };
    const field = (label, el) => h('label', { class: 'field' }, label, el);
    const num = (k, step, min, max) => h('input', { type: 'number', step, min, max, value: d[k], oninput: e => { d[k] = +e.target.value; } });
    const chk = (k, label) => h('label', { class: 'field check' }, h('input', { type: 'checkbox', checked: !!d[k], onchange: e => { d[k] = e.target.checked; } }), label);
    const lookBtn = h('button', { class: 'btn', onclick: () => {
      const back = () => this.editNpc({ ...d });
      this.openCustomizer(d.look, l => { d.look = l; setTimeout(back); }, 'Aparência de ' + d.name);
      this.onClose = () => setTimeout(back);
    } }, '👤 Personalizar aparência');
    const dialog = h('textarea', { rows: 4, style: 'width:100%;font-family:inherit;font-size:14px', value: (d.dialog || []).join('\n'), placeholder: 'Uma fala por linha', oninput: e => { d.dialog = e.target.value.split('\n').map(x => x.trim()).filter(Boolean); } });
    this.openModal('Editar NPC', h('div', {},
      h('div', { class: 'split', style: 'align-items:center' }, preview, h('div', {},
        field('Nome', h('input', { value: d.name, oninput: e => { d.name = e.target.value; } })),
        field('Visual', h('select', { onchange: e => { d.sprite = e.target.value; upd(); } },
          h('option', { value: 'person', selected: d.sprite === 'person' }, 'Pessoa (personalizável)'),
          creatures.map(c => h('option', { value: c.id, selected: d.sprite === c.id }, `${c.name}${c.cat === 'object' ? ' (objeto)' : ''}`)))),
        lookBtn)),
      h('h3', {}, 'Comportamento'),
      h('div', { class: 'split' },
        field('Movimento', h('select', { onchange: e => { d.behavior = e.target.value; } }, NPC_BEHAVIORS.map(([v, l]) => h('option', { value: v, selected: d.behavior === v }, l)))),
        field('Velocidade', num('speed', 0.1, 0, 12)), field('Raio de passeio', num('radius', 0.5, 0, 50))),
      h('div', { class: 'split' }, field('Posição X', num('x', 0.5, 0, 1e4)), field('Posição Z', num('z', 0.5, 0, 1e4)),
        h('button', { class: 'btn', style: 'align-self:end', onclick: () => { d.x = +g.player.x.toFixed(2); d.z = +g.player.z.toFixed(2); this.toast('Posição definida onde você está.'); } }, '📍 Aqui')),
      h('h3', {}, 'Combate'),
      h('div', { class: 'split' }, chk('hostile', 'Hostil (persegue e ataca)'), chk('attackable', 'Pode ser atacado'), chk('boss', 'Chefe')),
      h('div', { class: 'split' },
        field('Estilo de combate (IA)', h('select', { onchange: e => { d.ai = e.target.value; } }, NPC_AI.map(([v, l]) => h('option', { value: v, selected: d.ai === v }, l)))),
        field('Alcance do golpe', num('reach', 0.1, 0.3, 4)), field('Aviso antes do golpe (s)', num('windup', 0.05, 0.05, 3))),
      h('div', { class: 'split' }, field('Velocidade do projétil', num('projSpeed', 0.5, 1, 30)), field('Dano do projétil', num('projDamage', 0.5, 0, 99)), field('Intervalo de ataque (s)', num('fireRate', 0.1, 0.2, 20))),
      h('div', { class: 'split' }, field('Vida', num('hp', 1, 1, 999)), field('Dano', num('damage', 0.5, 0, 99)), field('Visão (aggro)', num('aggro', 0.5, 0, 50))),
      h('div', { class: 'split' },
        field('Item que solta', h('select', { onchange: e => { d.drop = e.target.value; } }, h('option', { value: '' }, '(nada)'), Object.entries(ITEMS).map(([id, it]) => h('option', { value: id, selected: d.drop === id }, it.name)))),
        field('Chance (0–1)', num('dropChance', 0.05, 0, 1)), field('Renasce em (s, 0 = nunca)', num('respawn', 1, 0, 3600))),
      h('h3', {}, 'Diálogo'),
      dialog,
    ), [
      ['Voltar', () => this.openNpcs()],
      ['💾 Salvar', async () => {
        const { id, ...patch } = d;
        await g.doOps([{ type: 'npcUpdate', room: g.roomId, id: n.id, patch }]);
        this.toast('NPC salvo.');
        this.openNpcs();
      }, 'primary'],
    ]);
    upd();
  }

  // ---------- configurações ----------
  // configurações divididas em abas (uma por tema)
  openSettings(tab) {
    this.settingsTab = tab ?? this.settingsTab ?? 0;
    const tabs = h('div', { class: 'stabs' }, SETTINGS_DEF.map((grp, i) => h('button', { class: 'btn' + (i === this.settingsTab ? ' on' : ''), onclick: () => this.openSettings(i) }, grp.group)));
    const grp = SETTINGS_DEF[this.settingsTab] || SETTINGS_DEF[0];
    const body = h('div', { class: 'sbody' }, grp.items.map(it => this.settingField(it)));
    this.openModal('Configurações', h('div', {}, tabs, body), [
      ['⬇ Exportar', () => this.exportJson('configuracoes.json', exportSettings())],
      ['⬆ Importar', async () => { try { const f = await pickFile('.json'); importSettings(f.data); this.openSettings(); } catch {} }],
      ['⭐ Usar atuais como padrão', () => { saveAsDefaults(); this.toast('Configurações atuais salvas como seu padrão.'); }],
      ['↺ Meus padrões', async () => { if (await this.confirm(hasUserDefaults() ? 'Voltar para os seus padrões?' : 'Você ainda não salvou padrões; voltar aos de fábrica?')) { resetSettings(); this.openSettings(); } }],
      ['🏭 Padrões de fábrica', async () => { if (await this.confirm('Voltar às configurações de fábrica? (seus padrões salvos são apagados)')) { clearUserDefaults(); resetSettings(true); this.openSettings(); } }, 'danger'],
      ['Fechar', () => this.closeModal(), 'primary'],
    ]);
    this.onClose = () => this.updateBadge();
  }

  settingField(it) {
    const v = settings[it.key];
    if (it.type === 'range') {
      const val = h('span', { class: 'val' }, fmt(v, it));
      return h('label', { class: 'field' }, h('span', {}, it.label + ' ', val),
        h('input', { type: 'range', min: it.min, max: it.max, step: it.step, value: v, oninput: e => { setSetting(it.key, +e.target.value); val.textContent = fmt(+e.target.value, it); } }));
    }
    if (it.type === 'action') return h('button', { class: 'btn', style: 'margin:3px 4px 3px 0', onclick: () => this.game.runAction(it.action) }, it.label);
    if (it.type === 'bool') return h('label', { class: 'field inline' }, it.label, h('input', { type: 'checkbox', checked: !!v, onchange: e => setSetting(it.key, e.target.checked) }));
    if (it.type === 'color') return h('label', { class: 'field inline' }, it.label, h('input', { type: 'color', value: v, oninput: e => setSetting(it.key, e.target.value) }));
    if (it.type === 'select') return h('label', { class: 'field inline' }, it.label, h('select', { onchange: e => setSetting(it.key, e.target.value) }, it.options.map(([o, l]) => h('option', { value: o, selected: String(v) === o }, l))));
    return h('label', { class: 'field' }, it.label, h('input', { value: v, onchange: e => setSetting(it.key, e.target.value) }));
  }

  // ---------- salvamentos / menu ----------
  openSaves() {
    const g = this.game;
    const online = g.mode === 'online';
    this.openModal('Menu', h('div', {},
      h('p', { class: 'muted' }, online ? 'No multijogador o mundo é salvo automaticamente no servidor (pasta saves/).' : `Salvamento local no navegador. Salvamento automático: ${settings.autosave ? 'a cada ' + settings.autosave + 's' : 'desligado'}.`),
      h('label', { class: 'field' }, 'Nome do mundo', h('input', { value: g.world.name, onchange: e => { g.world.name = e.target.value || 'Mundo'; g.dirty = true; } })),
    ), [
      ['💾 Salvar agora', () => { g.save(); }, 'primary'],
      !online ? ['📄 Salvar como novo', () => { g.slot = 's' + Date.now().toString(36); g.save(); }] : null,
      ['⬇ Exportar .json', () => this.exportJson(`${g.world.name}.json`, g.snapshot())],
      online ? ['⬆ Enviar save (.json) p/ servidor', async () => {
        try {
          const f = await pickFile('.json'); const d = JSON.parse(f.data);
          if (!await this.confirm('Substituir o mundo do servidor por este arquivo? (afeta todos)')) return;
          await g.doOps([{ type: 'worldReplace', world: normalizeWorld(d.world || d) }]);
        } catch {}
      }] : null,
      ['🏠 Sair para o menu', () => {
        if (!online) g.save();
        g.stopOnline(); g.running = false; g.setBuild(false);
        this.closeModal(); this.showStart();
      }, 'danger'],
    ].filter(Boolean));
  }
}

function fmt(v, it) { return (Math.round(v * 1000) / 1000) + (it.unit ? ' ' + it.unit : ''); }

async function thumbFresh(entry, sheets) {
  if (entry.svg && !entry.sheet) return svgToDataUrl(entry.svg);
  return (await drawEntry(entry, sheets, 128, 128)).toDataURL();
}

function svgAspectOf(e) {
  if (e.sheet) return e.sheet.w / e.sheet.h;
  const m = /viewBox\s*=\s*["']\s*[-\d.]+[\s,]+[-\d.]+[\s,]+([\d.]+)[\s,]+([\d.]+)/i.exec(e.svg || '');
  return m ? (+m[1]) / (+m[2]) : 1;
}

export { makeId };
