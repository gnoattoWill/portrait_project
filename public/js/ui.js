// Interface: tela inicial, HUD, barra de construção, editor de tileset,
// gerenciador de cômodos, configurações e salvamentos.
import { settings, SETTINGS_DEF, SETTINGS_CATS, onSettings, setSetting, resetSettings, exportSettings, importSettings, saveAsDefaults, clearUserDefaults, hasUserDefaults, fmtNum } from './settings.js';
import { listSaves, loadGame, saveGame, deleteSave, downloadJson, pickFile, renameSave } from './storage.js';
import { drawEntry, svgToDataUrl } from './textures.js';
import { STRUCT_SETS } from '/shared/terrain.js';
import { hashStr } from './renderer.js';
import { DEFAULT_TILESET } from '/shared/tileset.js';
import { makeId, clone, normalizeWorld, sanitizeEntry, NPC_BEHAVIORS, ROOM_KINDS, NPC_AI } from '/shared/world.js';
import { LOOK_OPTIONS, DEFAULT_LOOK, lookSvg, normalizeLook, randomLook, firstLook, EXPRESSIONS, CLOTH_SLOTS, parseCloth, wearCloth, clothKey, clothOf, CLOTH_REMOVABLE, FACE_DIMS } from './character.js';
import { ITEMS, WEAPON_IDS, ARMOR_IDS, weaponStats, armorStats, RECIPES, SLOTS, slotKey, GEAR_BY_BOSS, BASIC_WEAPONS, BASIC_ARMORS, ELEMENT_NAME } from './items.js';
import { MISSIONS, MISSION_FOLDERS, STORY, folderUnlocked, MOB_TYPES } from '/shared/world.js';
import { BirdScene, birdVisit } from './cutscene.js';
import { VERSION, CHANGELOG } from './version.js';
import { Tutorials, TUTORIALS, resetTutorials } from './tutorial.js';
import { sound } from './audio.js';

const STANDALONE = !!window.__STANDALONE__;

// ---------- utilitários DOM ----------
export function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else if (k === 'style') el.style.cssText = v;
    else if (k === 'value') el.value = v; // textarea/input: a propriedade, não o atributo
    else if (k in el && typeof v !== 'string') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat()) if (c != null && c !== false) el.append(c instanceof Node ? c : document.createTextNode(c));
  return el;
}
const $ = s => document.querySelector(s);

const CAT_LABEL = { ground: 'Chão', mat: 'Materiais', struct: 'Estruturas', object: 'Objetos', portal: 'Portais', wall: 'Paredes', creature: 'Criaturas' };
// ferramentas de estruturas (polígonos simples sobre o mundo plano)
const TERRAIN_TOOLS = [
  ['T:raise', '🧱', 'Parede', 'Parede: cada toque sobe um nível (escalável andando contra ela)'],
  ['T:lower', '⬇', 'Baixar', 'Baixa a parede um nível'],
  ['T:ramp', '📐', 'Rampa', 'Rampa subindo para a parede vizinha um nível mais alta'],
  ['T:plat', '🌉', 'Laje', 'Plataforma/teto: anda por cima e passa por baixo (paredes + laje = casa ou caverna)'],
  ['T:paint', '🖌', 'Pintar', 'Troca o material da parede ou da laje'],
  ['T:noplat', '✂', 'Tirar laje', 'Remove a laje e a rampa'],
  ['T:flat', '🧽', 'Apagar', 'Apaga a estrutura da célula'],
];
// materiais = conjuntos de sprites do tileset (folha da parede / laje)
const STRUCT_MATS = [[0, 'Padrão'], [1, 'Pedra'], [9, 'Pedra c/ janela'], [12, 'Pedra c/ janelão'], [2, 'Madeira'], [8, 'Madeira c/ janela'], [11, 'Madeira c/ janelão'], [3, 'Rocha'], [4, 'Arenito'], [5, 'Casa'], [7, 'Casa c/ janela'], [10, 'Casa c/ janelão'], [6, 'Telhado']];
const BUILD_CATS = ['ground', 'struct', 'object', 'portal', 'wall'];
// abas do painel do tileset (direita) e seus ícones
const TILE_CATS = ['ground', 'object', 'mat'];
const TILE_ICON = { ground: '🟩', object: '🌴', mat: '🧱' };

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
    // tocar em qualquer lugar fora da janela fecha (configurações, menu, etc.)
    this.modal.addEventListener('pointerdown', e => { if (!e.target.closest('.box') || this.modal.classList.contains('tapclose')) { e.preventDefault(); this.closeModal(); } });
    this.buildCat = 'ground';
    this.invIdx = 0;
    onSettings(() => { this.game.emit('hp'); this.game.emit('stamina'); this.renderCoins(); this.renderInv(); this.applyTitle(); this._ghKey = null; this.renderGestHint(); this.applyHud(); });
    addEventListener('resize', () => this.applyHud());
    setTimeout(() => this.applyHud(), 0);
    this.bindHud();
    this.bindGame();
    this.showStart();
  }

  // ---------- modal genérico ----------
  openModal(title, content, buttons = []) {
    sound.play('ui');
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
    this.modal.classList.remove('tapclose');
    this.game.input.enabled = true;
    this.onClose?.();
  }
  toast(msg) {
    const d = h('div', {}, msg);
    $('#toasts').append(d);
    setTimeout(() => d.remove(), 3300);
  }
  // diálogos próprios (confirm/prompt nativos não funcionam dentro de artifacts)
  dialog(msg, { input = null, ok = 'OK', cancel = 'Cancelar', multiline = false, max = 0, cls = '' } = {}) {
    return new Promise(resolve => {
      const inp = input != null ? h(multiline ? 'textarea' : 'input', { value: input, rows: multiline ? 4 : undefined, maxLength: max || undefined, style: 'width:100%;font:inherit' }) : null;
      const close = v => { ov.remove(); resolve(v); };
      const ov = h('div', { class: 'dialog' }, h('div', { class: 'dbox ' + cls },
        h('p', {}, msg), inp,
        h('div', { class: 'split', style: 'margin-top:10px' },
          cancel ? h('button', { class: 'btn', onclick: () => close(input != null ? null : false) }, cancel) : null,
          h('button', { class: 'btn primary', onclick: () => close(input != null ? inp.value : true) }, ok))));
      document.body.append(ov);
      inp?.focus();
      inp?.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter' && !multiline) close(inp.value); });
    });
  }
  // placa: mostra a mensagem e deixa escrever uma nova (fica salva no mundo, e no online todos veem)
  async readSign(o) {
    const g = this.game;
    const text = o.label || 'Proibido nadar depois das bandeiras vermelhas.';
    const edit = await this.dialog(text, { ok: '✏️ Escrever', cancel: 'Fechar', cls: 'signbox' });
    if (!edit) return;
    const v = await this.dialog('Mensagem da placa:', { input: o.label || '', multiline: true, max: 200, ok: 'Salvar', cls: 'signbox' });
    if (v == null) return;
    await g.doOps([{ type: 'updateObj', room: g.roomId, id: o.id, patch: { label: v.trim() } }]);
    this.toast(v.trim() ? 'Mensagem escrita na placa.' : 'Placa apagada.');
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
  applyTitle() {
    document.title = (settings.gameTitle || 'Mundo Cilíndrico') + ' ' + VERSION;
    const h1 = $('#start h1'); if (h1) h1.textContent = settings.gameTitle || 'Mundo Cilíndrico';
    const sub = $('#start .sub'); if (sub) sub.textContent = settings.gameSubtitle || '';
    let ver = $('#start .ver'); if (!ver && $('#start .title')) { ver = h('p', { class: 'ver' }); $('#start .title').append(ver); }
    if (ver) ver.textContent = `build ${VERSION}`;
  }

  showStart() {
    this.applyTitle();
    this.game.startAttract();
    $('#start').classList.remove('hidden');
    $('#start').classList.add('titlemode');
    $('#hud').classList.add('hidden');
    $('#buildbar').classList.add('hidden');
    const body = $('#start-body');
    // saves + um espaço em branco no fim para criar um novo; o cenário já é o lugar onde o jogo começa
    const slots = [...listSaves(), { new: true }];
    this.titleIdx = Math.max(0, Math.min(slots.length - 1, this.titleIdx ?? 0));
    const info = h('div', { class: 'tinfo' }), dots = h('div', { class: 'tdots' }), paper = h('div', { class: 'tpaper' }, h('b', {}, '＋'), 'Toque para criar um novo jogo');
    const play = h('div', { class: 'tplay' }, 'Toque para jogar');
    const show = () => {
      const sl = slots[this.titleIdx];
      paper.hidden = !sl.new;
      play.textContent = sl.new ? 'Toque para criar' : 'Toque para jogar';
      if (sl.new) { info.replaceChildren(h('b', {}, 'Novo jogo')); this.game.setTitleCharacter(null); }
      else {
        const d = loadGame(sl.slot), pl = d?.player;
        info.replaceChildren(h('b', {}, sl.name), h('small', {}, new Date(sl.updated).toLocaleDateString()));
        this.game.setTitleCharacter({ inv: pl?.inv || null, look: pl?.look || null, pos: pl && (pl.room || 'main') === 'main' && pl.x != null ? { x: pl.x, z: pl.z } : null });
      }
      info.hidden = slots.length < 2 && sl.new;
      dots.replaceChildren(...slots.map((x, k) => h('i', { class: (k === this.titleIdx ? 'on' : '') + (x.new ? ' new' : '') })));
      dots.hidden = slots.length < 2;
    };
    const go = d => { this.titleIdx = (this.titleIdx + d + slots.length) % slots.length; sound.play('ui'); show(); };
    const start = () => { const sl = slots[this.titleIdx]; if (sl.new) this.play('s' + Date.now().toString(36), null); else this.play(sl.slot, loadGame(sl.slot)); };
    const area = h('div', { class: 'tarea' }, paper);
    // deslizar para os lados troca de save; tocar em qualquer lugar joga
    let p0 = null;
    const root = $('#start');
    root.onpointerdown = e => { if (e.target.closest('button, input, .dialog, #modal, #custpanel, .camadj')) return; p0 = { x: e.clientX, y: e.clientY }; };
    root.onpointerup = e => {
      if (!p0 || e.target.closest('button, input, .camadj')) { p0 = null; return; }
      const dx = e.clientX - p0.x, dy = e.clientY - p0.y; p0 = null;
      if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) && slots.length > 1) go(dx < 0 ? 1 : -1);
      else if (Math.hypot(dx, dy) < 14) start();
    };
    const opts = h('button', { class: 'topts', onclick: e => { e.stopPropagation(); this.titleOptions(slots[this.titleIdx]); } }, '⚙️ Opções');
    body.replaceChildren(area, h('div', { class: 'tbottom' }, info, dots, play), opts);
    show();
  }
  // todas as opções da tela inicial num lugar só
  titleOptions(sl) {
    const cur = sl && !sl.new ? sl : null;
    const b = (icon, label, fn) => h('button', { class: 'big', onclick: () => { this.closeModal(); fn(); } }, `${icon} ${label}`);
    this.openModal('⚙️ Opções', h('div', { class: 'topt-list' },
      cur ? b('👤', 'Personagem deste save', () => { const d = loadGame(cur.slot); this.openCustomizer(d?.player?.look || this.game.look, l => { if (d) { d.player = { ...(d.player || {}), look: l }; saveGame(cur.slot, d); } this.showStart(); }, cur.name, { saveChar: true }); }) : null,
      b('✏️', 'Seu nome', async () => { const n = await this.prompt('Seu nome:', settings.playerName); if (n) setSetting('playerName', n.slice(0, 20)); }),
      cur ? b('🏷️', 'Renomear este save', async () => { const n = await this.prompt('Nome do save:', cur.name); if (n) { renameSave(cur.slot, n); this.showStart(); } }) : null,
      cur ? b('⬇', 'Exportar este save', () => this.exportJson(`${cur.name}.json`, { ...loadGame(cur.slot), settings: exportableSettings() })) : null,
      cur ? b('🗑', 'Excluir este save', async () => { if (await this.confirm(`Excluir "${cur.name}"?`)) { deleteSave(cur.slot); this.titleIdx = 0; this.showStart(); } }) : null,
      b('📂', 'Importar save (.json)', () => this.importSave()),
      STANDALONE ? null : b('🌐', 'Multijogador LAN', () => this.openLan()),
      b('🔧', 'Configurações', () => this.openSettings()),
    ), [['Fechar', () => this.closeModal(), 'primary']]);
  }
  // ajuste da câmera da tela inicial com o cenário visível
  // multijogador pela LAN (servidor do projeto)
  openLan() {
    const host = h('input', { value: location.host, placeholder: 'ip:porta' });
    this.openModal('🌐 Multijogador LAN', h('div', {},
      h('p', { class: 'muted' }, 'Rode "npm start" em um computador; os outros abrem o endereço LAN mostrado no terminal. O servidor guarda o mundo compartilhado.'),
      h('label', { class: 'field' }, 'Servidor', host)), [
      ['Fechar', () => this.closeModal()],
      ['🌐 Entrar', e => { this.closeModal(); this.connect(host.value.trim(), e?.target); }, 'primary'],
    ]);
  }

  async play(slot, data, created = false) {
    // save novo: primeiro cria o personagem (ele fica só neste save)
    if (!data && !created) {
      return this.openCustomizer(firstLook(), l => { this.game.look = normalizeLook(l); this.play(slot, null, true); }, 'Novo personagem', { create: true });
    }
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
      // o arquivo exportado também traz as configurações: aplica se você quiser
      if (d.settings && await this.confirm('Este arquivo também tem configurações. Usar essas configurações?')) importSettings(JSON.stringify(d.settings));
      delete data.settings;
      await this.play('s' + Date.now().toString(36), data);
      this.game.save();
    } catch (e) { if (e.message !== 'nenhum arquivo') this.toast('Arquivo inválido: ' + e.message); }
  }

  enterGame() {
    setTimeout(() => this.game.emit('tutorial', 'move'), 1200);
    setTimeout(() => this.renderInv(), 0);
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
      character: () => this.openCustomizer(this.game.look, l => this.game.setLook(l), 'Seu personagem', { saveChar: true }),
      npcs: () => this.openNpcs(),
      menu: () => this.openMenu(),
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
    $('#netbadge').textContent = g.netOn()
      ? `${g.hosting ? '📶 Sala ' + g.hosting.code : g.net.transport ? '📶 Wi‑Fi' : '🌐 Online'} · ${g.remotes.size + 1} jogador(es): ${[settings.playerName, ...[...g.remotes.values()].map(r => r.av.name)].join(', ')}`
      : '';
  }

  bindGame() {
    const g = this.game;
    g.addEventListener('toast', e => this.toast(e.detail));
    g.addEventListener('sign', e => this.readSign(e.detail));
    g.addEventListener('shop', e => this.openShop(e.detail));
    g.addEventListener('smith', e => this.openSmith(e.detail));
    g.addEventListener('missions', e => this.openMissions(e.detail));
    g.addEventListener('arsenal', () => this.openArsenal());
    g.addEventListener('work', e => this.openWork(e.detail));
    g.addEventListener('remotebird', e => { const { r, mode } = e.detail; if (settings.birdCutscene) birdVisit(g, r, mode, svgToDataUrl(lookSvg(r.av.look || {}))); else r.av.setVisible(r.room === g.roomId); });
    g.addEventListener('party', e => { this.toast(`${e.detail.name} chamou você para a missão!`); this.closeModal(); this.closeWork(); g.endWork(); this.goMission(e.detail.mission, true); });
    this.tut = new Tutorials(this);
    g.addEventListener('tutorial', e => this.tut.trigger(e.detail, settings.tutorials));
    g.addEventListener('workend', () => this.closeWork());
    g.addEventListener('talk', e => { if (!e.detail && this.game.workNpc) setTimeout(() => this.openWork(this.game.workNpc), 50); });
    // barra inferior: inventário, mapa e configurações
    for (const b of document.querySelectorAll('#tabbar button')) b.addEventListener('click', e => {
      e.stopPropagation();
      ({ inv: () => this.openInventory(), map: () => this.openMap(), menu: () => this.openMenu(), set: () => this.openSettings() })[b.dataset.tab]?.();
    });
    g.addEventListener('missiondone', e => this.missionDone(e.detail));
    g.addEventListener('status', () => this.renderStatus());
    g.addEventListener('emotes', () => this.openEmotes());
    g.addEventListener('testpanel', () => this.openTestPanel());
    g.addEventListener('inventory', () => this.renderCoins());
    g.addEventListener('room', () => this.renderCoins());
    g.addEventListener('openmenu', () => this.openMenu());
    g.addEventListener('room', e => { this.setRoomName(e.detail); if (g.build.active) this.renderBuildbar(); });
    g.addEventListener('fade', e => $('#fade').classList.toggle('on', e.detail));
    g.addEventListener('players', () => { this.updateBadge(); if (document.querySelector('#workpanel.sub') && this.game.workNpc?.def.role === 'net') this._netRender?.(); });
    g.addEventListener('world', () => { this.updateBadge(); if (g.build.active) this.renderBuildbar(); });
    g.addEventListener('saved', e => this.toast(g.mode === 'online' ? 'Mundo salvo no servidor' : `Jogo salvo (${Math.round(e.detail / 1024)} KB)`));
    g.addEventListener('togglebuild', () => this.toggleBuild());
    g.addEventListener('closemodal', () => this.closeModal());
    g.addEventListener('hp', () => this.renderBars());
    g.addEventListener('closemodal', () => this.closeModal());
    // (a descrição antiga da interação foi substituída pelas dicas de gesto)
    g.addEventListener('lock', e => { $('#hint').dataset.lock = e.detail || ''; this.renderGestHint(); });
    g.addEventListener('focus', e => { this._focus = e.detail; this.renderGestHint(); });
    g.addEventListener('death', () => this.renderGestHint());
    g.addEventListener('talk', () => this.renderGestHint());
    let stRaf = 0;
    g.addEventListener('stamina', () => {
      if (stRaf) return;
      stRaf = requestAnimationFrame(() => {
        stRaf = 0;
        this.setBar($('#stbar'), g.stamina, settings.staminaMax, settings.stBarUnit, settings.stTick, 'Stamina', Math.round(g.hitChance() * 100), 1);
      });
    });
    g.addEventListener('invlist', e => this.invList(e.detail));
    g.addEventListener('inventory', () => this.renderInv());
    g.addEventListener('world', () => this.renderInv());
    g.addEventListener('death', e => this.deathScreen(e.detail));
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
    document.querySelector('[data-act=build]')?.classList.toggle('on', g.build.active);
    document.body.classList.toggle('building', g.build.active);
    if (g.build.active) this.renderBuildbar();
  }

  renderBuildbar() {
    const g = this.game, b = g.build, bar = $('#buildbar');
    const top = bar.querySelector('.bleft'), tiles = bar.querySelector('.bright');
    const btn = (on, ic, label, onclick, title = label, cls = '') => h('button', { class: (on ? 'on ' : '') + cls, title, 'aria-label': title, onclick }, h('span', { class: 'ic' }, ic), label ? h('small', {}, label) : null);
    const pickEntry = id => { b.entry = id; b.tool = 'place'; this.renderBuildbar(); };
    // ---- faixa 1: ferramentas de construção ----
    top.replaceChildren(
      btn(false, '✔', 'Sair', () => this.toggleBuild(), 'Sair da construção', 'exit'),
      ...TERRAIN_TOOLS.map(([id, ic, name, tip]) => btn(b.tool === 'place' && b.entry === id, ic, name, () => { pickEntry(id); this.toast(tip + (id === 'T:raise' ? ` · escalável até ${settings.climbMaxLevels} níveis` : '')); }, tip)),
      h('span', { class: 'sep' }),
      btn(b.tool === 'erase', '🧽', 'Apagar', () => { b.tool = 'erase'; this.renderBuildbar(); }, 'Apagar objeto'),
      btn(b.tool === 'pick', '💧', 'Copiar', () => { b.tool = 'pick'; this.renderBuildbar(); }, 'Conta-gotas'),
      btn(b.flip, '↔', 'Espelhar', () => { b.flip = !b.flip; this.renderBuildbar(); }),
      ...[1, 2, 3, 5].map(n => btn(b.brush === n, String(n), 'Pincel', () => { b.brush = n; this.renderBuildbar(); }, `Pincel ${n}×${n}`)),
    );
    // ---- faixa 2: tileset (chão, objetos e materiais das estruturas) ----
    const cur = g.view.ts.get(b.entry);
    if (b.entry !== this._lastEntry) { this._lastEntry = b.entry; if (cur && TILE_CATS.includes(cur.cat)) this.buildCat = cur.cat; }
    if (!TILE_CATS.includes(this.buildCat)) this.buildCat = 'ground';
    let items;
    if (this.buildCat === 'mat') {
      items = STRUCT_MATS.map(([m, name]) => {
        const set = STRUCT_SETS[m], e = set && g.view.ts.get(set[m === 6 ? 'plat' : 'wall']);
        return h('button', { class: 'tile mat' + ((b.smat || 0) === m ? ' on' : ''), title: 'Material das paredes e lajes: ' + name, onclick: () => { b.smat = m; if (!b.entry?.startsWith('T:')) b.entry = 'T:raise'; b.tool = 'place'; this.renderBuildbar(); } },
          e?.svg ? h('img', { src: svgToDataUrl(e.svg), alt: name }) : h('span', { class: 'ic' }, '◌'), h('span', {}, name));
      });
    } else {
      const list = g.world.tileset.filter(e => e.cat === this.buildCat);
      items = list.map(e => tileButton(e, g.world.sheets, b.entry === e.id && b.tool === 'place', () => pickEntry(e.id)));
    }
    tiles.replaceChildren(
      ...TILE_CATS.map(c => h('button', { class: 'tab' + (this.buildCat === c ? ' on' : ''), onclick: () => { this.buildCat = c; this.renderBuildbar(); } }, TILE_ICON[c], h('small', {}, CAT_LABEL[c]))),
      h('button', { class: 'tab', title: 'Editar tileset', onclick: () => this.openTileset() }, '🎨', h('small', {}, 'Editar')),
      h('span', { class: 'sep' }),
      ...items,
    );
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
  setRoomName(r) { $('#roomname').textContent = ({ outdoor: '🏝 ', cave: '🪨 ', indoor: '🏠 ', test: '🧪 ' }[r.kind] || '🏠 ') + r.name; }

  // ---------- inventário fixo (lista à esquerda, sempre visível) ----------
  // ↑↓ escolhe · ← usa · → joga fora. Mostra o item ativo e os vizinhos de cima e de baixo.
  invList(cmd) {
    const g = this.game, slots = g.inv.slots;
    this.invIdx = Math.max(0, Math.min(this.invIdx || 0, slots.length - 1));
    const sl = slots[this.invIdx];
    if (cmd.step) { if (!slots.length) return; this.invIdx = Math.max(0, Math.min(slots.length - 1, this.invIdx + cmd.step)); this.renderInv(cmd.step); return; }
    if (!sl) return;
    if (cmd.use) { g.useItem(sl.id); this.flashInv('use'); }
    if (cmd.drop) { g.dropItem(sl.id); this.flashInv('drop'); this.toast(`Jogou fora: ${ITEMS[sl.id]?.name || sl.id}`); }
  }

  flashInv(kind) {
    const el = $('#invlist');
    el.classList.remove('use', 'drop'); void el.offsetWidth; el.classList.add(kind);
  }

  // nome curto do gesto que faz uma ação, conforme o esquema de controle configurado
  gestFor(action) {
    const nm = k => settings['ghName_' + k] ?? k;
    const N = { tap: nm('tap'), left: nm('left'), right: nm('right'), up: nm('up'), down: nm('down'), long: nm('long'), double: nm('double'), two: nm('two') };
    const SHORT = { left: '←', right: '→', up: '↑', down: '↓' };
    for (const g of ['tap', 'left', 'right', 'up', 'down', 'long', 'double', 'two']) if (settings['gest_' + g] === action) return (action.startsWith('inv') && SHORT[g]) || N[g];
    return null;
  }
  // linha de dicas do item ativo (dentro da caixa): só os gestos que estão configurados
  invGestText(act) {
    const u = this.gestFor('invUse'), d = this.gestFor('invDrop');
    const parts = [u && `${u} ${act}`, d && `${d} jogar fora`].filter(Boolean);
    return parts.length ? h('small', {}, parts.map((p, i) => h('span', {}, p))) : null;
  }

  // dicas de gesto na tela: aparecem só quando a ação pode ser usada agora
  renderGestHint() {
    const el = $('#gesthint'), g = this.game;
    document.body.classList.add('full-ctl');
    if (!el) return;
    if (!settings.gestureHints || !g.running || g.build?.active || g.dead || g.workNpc) { el.hidden = true; return; }
    const tips = [];
    const add = (action, text, alt) => { if (!text) return; const k = this.gestFor(action) || (alt && this.gestFor(alt)); if (k) tips.push([k, text]); };
    const f = this._focus;
    // mensagens escritas nas configurações: {nome} = alvo, {acao} = ação do objeto
    const msg = (k, vars = {}) => String(settings['ghTxt_' + k] ?? '').replace(/\{(nome|acao)\}/g, (_, v) => vars[v] ?? '');
    if (g.talk) add('interact', msg('talk'), 'attack');
    else {
      if (f?.kind === 'lock') add(this.gestFor('lock') ? 'lock' : 'interact', msg('lock', { nome: g.lockCand?.def.name || f.label.replace('Travar mira: ', '') }));
      else if (f?.kind === 'unlock') { add('unlock', msg('unlock'), 'interact'); add('lock', msg('switch')); }
      else if (f) add('interact', msg('interact', { acao: f.label, nome: f.label }));
      if (g.lock || f?.kind === 'lock') add('attack', msg('attack'));
    }
    el.dataset.align = settings.ghAlign;
    const key = JSON.stringify(tips);
    if (key === this._ghKey) return;
    this._ghKey = key;
    el.hidden = !tips.length;
    el.replaceChildren(...tips.map(([k, t]) => h('div', { class: 'gh' }, h('b', {}, k), h('span', {}, t))));
  }

  renderInv(dir = 0) {
    const g = this.game, el = $('#invlist');
    if (!el || !g.inv) return;
    el.hidden = !settings.showInventory || !g.running;
    el.style.setProperty('--inv-op', settings.invOpacity / 100);
    if (!this.hudPos('invlist')) el.style.top = settings.invTop + '%';
    el.style.setProperty('--inv-scale', settings.invScale / 100);
    const slots = g.inv.slots;
    this.invIdx = Math.max(0, Math.min(this.invIdx || 0, slots.length - 1));
    // estilo "quadradinho": só o ícone do item ativo (quantidade no canto)
    el.classList.toggle('square', settings.invStyle === 'square');
    if (settings.invStyle === 'square') {
      el.style.setProperty('--sq', settings.invSquare + 'px');
      const sl = slots[this.invIdx], it = sl && (ITEMS[sl.id] || { name: sl.id, svg: '<svg xmlns="http://www.w3.org/2000/svg"/>' });
      const eq = sl && (g.inv.weapon === sl.id || g.inv.hat === sl.id || g.inv.armor === sl.id);
      el.replaceChildren(h('div', { class: 'isq' + (eq ? ' eq' : '') + (sl ? '' : ' empty') + (dir ? (dir > 0 ? ' down' : ' up') : ''), title: it ? it.name : 'Sem itens' },
        it ? h('img', { src: svgToDataUrl(it.svg), alt: it.name, class: it.kind === 'weapon' && !['sword_shield', 'spear_shield', 'dual'].includes(it.wtype) ? 'tall' : '' }) : h('span', {}, '·'),
        sl && sl.n > 1 ? h('b', {}, '×' + sl.n) : null));
      return;
    }
    const row = (k, cls) => {
      const sl = slots[k];
      if (!sl) return h('div', { class: 'irow ghost ' + cls });
      const it = ITEMS[sl.id] || { name: sl.id, svg: '<svg xmlns="http://www.w3.org/2000/svg"/>' };
      const eq = g.inv.weapon === sl.id || g.inv.hat === sl.id || g.inv.armor === sl.id;
      const act = it.kind === 'food' ? (it.potion ? 'beber' : 'comer') : it.kind === 'weapon' ? (eq ? 'guardar' : 'empunhar') : it.kind === 'hat' || it.kind === 'armor' ? (eq ? 'tirar' : 'vestir') : it.kind === 'ammo' ? 'munição' : it.kind === 'money' ? 'contar' : 'examinar';
      return h('div', { class: 'irow ' + cls + (eq ? ' eq' : '') },
        h('img', { src: svgToDataUrl(it.svg), alt: '' }),
        h('div', { class: 'itxt' }, h('b', {}, it.name + (sl.n > 1 ? ` ×${sl.n}` : '')), cls === 'cur' ? this.invGestText(act) : null));
    };
    const list = slots.length ? [row(this.invIdx - 1, 'prev'), row(this.invIdx, 'cur'), row(this.invIdx + 1, 'next')] : [h('div', { class: 'irow cur empty' }, h('div', { class: 'itxt' }, h('b', {}, 'Sem itens')))];
    const box = h('div', { class: 'ilist' + (dir ? (dir > 0 ? ' down' : ' up') : '') }, list);
    el.replaceChildren(box);
  }

  // ---------- mensagem de morte ----------
  deathScreen(on) {
    const el = $('#death');
    if (on === 'wait') {
      const t = h('div', { class: 'dtap' }, settings.deathTapText);
      el.append(t);
      el.classList.add('wait');
      const go = e => { e.preventDefault(); el.removeEventListener('pointerdown', go); removeEventListener('keydown', go); el.classList.remove('wait'); this.game.continueAfterDeath(); };
      setTimeout(() => { el.addEventListener('pointerdown', go); addEventListener('keydown', go); }, 150);
      return;
    }
    if (!on) { el.classList.remove('on'); setTimeout(() => { if (!el.classList.contains('on')) el.hidden = true; }, 400); return; }
    const c = settings.deathColor, a = settings.deathOpacity / 100;
    const n = parseInt(c.slice(1), 16);
    el.style.background = `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${a})`;
    const killer = settings.deathShowKiller && this.game.lastHitBy ? `Derrotado por: ${this.game.lastHitBy}` : '';
    el.replaceChildren(...[h('h2', {}, settings.deathTitle), h('p', {}, settings.deathText), killer ? h('small', {}, killer) : null].filter(Boolean));
    el.hidden = false; requestAnimationFrame(() => el.classList.add('on'));
  }

  // ---------- vida ----------
  // barras estilo Dark Souls: o comprimento cresce com o máximo, régua com marcas
  // pequenas e grandes, e um rastro amarelo que mostra o quanto acabou de perder
  renderBars() {
    const g = this.game;
    $('#hpbar')?.style.setProperty('--bh', settings.hpBarHeight + 'px'); $('#stbar')?.style.setProperty('--bh', settings.stBarHeight + 'px');
    this.setBar($('#hpbar'), g.hp, settings.playerMaxHp, settings.hpBarUnit, 1, 'Vida', null, settings.numScale);
  }
  setBar(el, v, max, unitPx, tickEvery, name, chance, sc = 1) {
    if (!el) return;
    const w = Math.round(Math.min(innerWidth * 0.62, Math.max(70, max * unitPx)));
    const f = Math.max(0, Math.min(1, v / max));
    if (el._w !== w || el._max !== max) {
      el._w = w; el._max = max;
      el.style.setProperty('--w', w + 'px');
      // marcas: menor a cada `tickEvery` (valor exibido), maior a cada 5 marcas
      const minor = w / (max / tickEvery);
      el.style.setProperty('--tk', Math.max(3, minor) + 'px');
      el.style.setProperty('--tk5', Math.max(15, minor * 5) + 'px');
    }
    const fill = el.querySelector('.fill'), lag = el.querySelector('.lag');
    fill.style.width = (f * 100) + '%';
    if (el._f == null || f >= el._f) { lag.style.transition = 'none'; lag.style.width = (f * 100) + '%'; }
    else { clearTimeout(el._lagT); lag.style.transition = 'none'; el._lagT = setTimeout(() => { lag.style.transition = ''; lag.style.width = (f * 100) + '%'; }, 450); }
    el._f = f;
    el.classList.toggle('low', f < 0.3);
    el.querySelector('.num').style.display = settings.barNumbers === false ? 'none' : '';
    el.querySelector('.num').textContent = `${fmtNum(v * sc)} / ${fmtNum(max * sc)}` + (chance != null && settings.showHitChance ? `  ·  ${chance}%` : '');
    el.title = `${name}: ${fmtNum(v * sc)} de ${fmtNum(max * sc)}`;
  }

  // ---------- personalização de personagem ----------
  // personalização: o personagem grande à esquerda e as opções à direita (como a conversa com NPCs)
  openCustomizer(look, onSave, title = 'Personagem', opt = {}) {
    this.closeModal();
    document.getElementById('custpanel')?.remove();
    let L = normalizeLook(look), cat = null, showBack = false;
    // o cenário 3D fica ao fundo: some o boneco 3D e a HUD enquanto personaliza
    const g = this.game, hidden = [g.player, g.titleAv].filter(a => a?.group.visible);
    hidden.forEach(a => a.setVisible(false));
    document.body.classList.add('customizing');
    const HEAD = new Set(['hair', 'hairColor', 'eyes', 'mouth', 'glasses', 'beard', 'hat', 'hatColor', 'head', 'nose', 'ears', 'brows', 'tattoo']);
    // miniatura do personagem com a opção (cabeça para cabelo/rosto/chapéu; corpo para roupa)
    const thumb = (k, v) => { const svg = lookSvg({ ...L, [k]: v }); return svgToDataUrl(HEAD.has(k) ? svg.replace('viewBox="0 0 64 96"', 'viewBox="6 2 52 54"') : svg); };
    const img = h('img', { alt: 'personagem' });
    const side = h('div', { class: 'cust-side' });
    const panel = h('div', { id: 'custpanel' },
      h('div', { class: 'cust-stage' }, h('div', { class: 'cust-name' }, title), img,
        h('button', { class: 'btn', onclick: () => { showBack = !showBack; draw(); } }, '↻ Virar')),
      side);
    const close = () => { panel.remove(); document.body.classList.remove('customizing'); hidden.forEach(a => a.setVisible(true)); };
    onSettings(() => { if (panel.isConnected) draw(); }); // mudou o corpo nas configurações: redesenha o modelo
    const label = (k) => { const o = LOOK_OPTIONS[k]; return o.type === 'color' ? '' : (o.options.find(x => x[0] === L[k])?.[1] || ''); };
    // cores ficam dentro da grade da parte (cabelo → cor do cabelo...); o rosto é um grupo com as partes dele
    const COLOR_OF = { hair: 'hairColor', shirt: 'shirtColor', pants: 'pantsColor', hat: 'hatColor' };
    const FACE = ['head', 'hair', 'brows', 'eyes', 'nose', 'mouth', 'ears', 'beard'];
    const HIDE_CREATE = new Set(['glasses', 'hat', 'tattoo', 'accessory']); // na criação: só o corpo (o resto vem depois)
    const tile = ({ img: src, icon, sw, title, on, onClick }) => h('button', { class: 'ctile' + (on ? ' on' : ''), onclick: onClick },
      src ? h('img', { src, alt: '' }) : sw ? h('i', { class: 'ctile-sw', style: `background:${sw}` }) : h('span', { class: 'ctile-ic' }, icon || '•'), h('small', {}, title));
    const catBtn = (k) => { const o = LOOK_OPTIONS[k];
      return this.wbtn({ icon: o.icon || '•', img: o.type === 'choice' && k !== 'voice' && k !== 'hand' ? thumb(k, L[k]) : null, title: o.label,
        lines: [o.type === 'color' ? h('i', { class: 'cust-dot', style: `background:${L[k]}` }) : label(k)], onClick: () => { cat = k; draw(); } }); };
    let gridScroll = 0;
    const draw = () => {
      img.src = svgToDataUrl(lookSvg(L, 0, showBack));
      const oldGrid = side.querySelector('.cust-grid, .wlist'); if (oldGrid) gridScroll = oldGrid.scrollTop;
      if (!cat) {
        const keys = Object.keys(LOOK_OPTIONS).filter(k => {
          const o = LOOK_OPTIONS[k];
          if (Object.values(COLOR_OF).includes(k)) return false; // cor vai dentro da grade
          if (FACE.includes(k)) return false; // dentro de "Rosto"
          if ((opt.create || opt.saveChar) && HIDE_CREATE.has(k)) return false; // criação e personagem do save: sem óculos, chapéu, tatuagem e acessórios
          return !(opt.wardrobe && o.cloth && o.type === 'color');
        });
        const faceBtn = this.wbtn({ icon: '🙂', img: svgToDataUrl(lookSvg(L).replace('viewBox="0 0 64 96"', 'viewBox="6 2 52 54"')), title: 'Rosto', lines: ['formato, cabelo, sobrancelhas, olhos, nariz, boca, orelhas e barba'], onClick: () => { cat = '@face'; draw(); } });
        const list = keys.map(catBtn); list.splice(1, 0, faceBtn); // logo depois da pele
        side.replaceChildren(
          h('div', { class: 'who' }, 'Personalizar', h('small', {}, 'Escolha o que mudar')),
          h('div', { class: 'wlist' }, list),
          h('div', { class: 'cust-actions' },
            h('button', { onclick: () => { const R = randomLook(); if (opt.wardrobe) for (const k of Object.keys(LOOK_OPTIONS)) if (LOOK_OPTIONS[k].cloth) R[k] = L[k]; for (const k of HIDE_CREATE) R[k] = L[k]; /* aleatório não escolhe óculos, chapéu, tatuagem nem acessórios */ L = normalizeLook({ ...R, voice: L.voice, hand: L.hand }); draw(); } }, h('span', {}, '🎲'), 'Aleatório'),
            opt.create ? h('button', { onclick: async () => { const n = await this.prompt('Nome do personagem:', settings.playerName); if (n) { setSetting('playerName', n.slice(0, 20)); panel.querySelector('.cust-name').textContent = n.slice(0, 20); } } }, h('span', {}, '✏️'), 'Nome') : null,
            settings.custSettingsBtn ? h('button', { onclick: () => this.openSettings(Math.max(0, SETTINGS_CATS.indexOf('Animações'))) }, h('span', {}, '⚙️'), 'Configurações') : null,
            h('button', { onclick: close }, h('span', {}, '✕'), opt.create ? 'Voltar' : 'Cancelar'),
            h('button', { class: 'primary', onclick: () => { close(); onSave(L); } }, h('span', {}, '✔'), opt.create ? 'Começar!' : 'Salvar')));
        return;
      }
      if (cat === '@face') {
        side.replaceChildren(h('div', { class: 'who' }, '🙂 Rosto', h('small', {}, 'Escolha o que mudar')), h('div', { class: 'wlist' }, FACE.map(catBtn)),
          h('button', { onclick: () => { cat = null; draw(); } }, h('span', {}, '←'), 'Voltar'));
        return;
      }
      const o = LOOK_OPTIONS[cat];
      const back = h('button', { onclick: () => { cat = FACE.includes(cat) ? '@face' : null; gridScroll = 0; draw(); } }, h('span', {}, '←'), 'Voltar');
      const items = [];
      // cores da parte (no topo da grade)
      const colorKey = o.type === 'color' ? cat : COLOR_OF[cat] && !(opt.wardrobe && LOOK_OPTIONS[COLOR_OF[cat]].cloth) ? COLOR_OF[cat] : null;
      if (colorKey) {
        const co = LOOK_OPTIONS[colorKey];
        if (colorKey !== cat) items.push(h('p', { class: 'cgrid-title span2' }, co.label));
        items.push(h('div', { class: 'cust-swatches span2' }, ...co.swatches.map(c => h('button', { class: 'swatch' + (L[colorKey] === c ? ' on' : ''), style: `background:${c}`, title: c, onclick: () => { L[colorKey] = c; draw(); } })),
          h('input', { type: 'color', value: L[colorKey], title: 'Outra cor', oninput: e => { L[colorKey] = e.target.value; img.src = svgToDataUrl(lookSvg(L, 0, showBack)); }, onchange: () => draw() })));
      }
      // posição e tamanho (sobrancelhas, olhos, nariz e boca)
      if (FACE_DIMS[cat]) {
        items.push(h('p', { class: 'cgrid-title span2' }, 'Posição e tamanho'));
        for (const [k, [mn, mx, def, st, nm]] of Object.entries(FACE_DIMS[cat])) {
          const val = h('b', {}, String(L[k]));
          items.push(h('label', { class: 'cust-slider span2' }, h('span', {}, nm, ' ', val), h('input', { type: 'range', min: mn, max: mx, step: st, value: L[k],
            oninput: e => { L[k] = +e.target.value; val.textContent = String(L[k]); img.src = svgToDataUrl(lookSvg(L, 0, showBack)); }, onchange: () => draw() })));
        }
        items.push(h('button', { class: 'span2 cust-reset', onclick: () => { for (const [k, d] of Object.entries(FACE_DIMS[cat])) L[k] = d[2]; draw(); } }, '↺ Posição e tamanho padrão'));
      }
      if (o.type === 'choice' && opt.wardrobe && o.cloth) { // roupas do guarda-roupa (itens que você tem) + tirar a peça
        const keys = [...new Set([clothOf(L, cat), ...opt.wardrobe])].map(parseCloth).filter(c => c && c.slot === cat);
        const cur = clothOf(L, cat);
        if (CLOTH_REMOVABLE[cat]) items.push(tile({ icon: '🚫', title: CLOTH_REMOVABLE[cat], on: L[cat] === 'none', onClick: () => { L[cat] = 'none'; draw(); } }));
        for (const c of keys) { const k = clothKey(c.slot, c.style, c.color), Lw = wearCloth(L, k);
          items.push(tile({ img: svgToDataUrl(HEAD.has(cat) ? lookSvg(Lw).replace('viewBox="0 0 64 96"', 'viewBox="6 2 52 54"') : lookSvg(Lw)), title: o.options.find(x => x[0] === c.style)[1], on: L[cat] !== 'none' && cur === k, onClick: () => { L = normalizeLook(Lw); draw(); } })); }
        items.push(h('p', { class: 'muted span2' }, 'Mais roupas na loja da costureira.'));
      } else if (o.type === 'choice') {
        if (FACE_DIMS[cat] || colorKey) items.push(h('p', { class: 'cgrid-title span2' }, 'Modelo'));
        for (const [v, l] of o.options) items.push(tile({ icon: cat === 'voice' ? '🔊' : cat === 'hand' ? (v === 'left' ? '🫲' : '🫱') : '', img: cat === 'voice' || cat === 'hand' ? null : thumb(cat, v), title: l, on: L[cat] === v,
          onClick: () => { L[cat] = v; if (cat === 'voice') sound.voice('Olá! Tudo bem por aqui?', v); draw(); } }));
      }
      const grid = h('div', { class: 'cust-grid' }, items);
      side.replaceChildren(h('div', { class: 'who' }, (o.icon || '') + ' ' + o.label, h('small', {}, cat === 'voice' ? 'Toque para ouvir' : 'Toque para escolher')), grid, back);
      grid.scrollTop = gridScroll;
    };
    draw();
    document.body.append(panel);
  }

  // ---------- NPCs ----------
  openNpcs() {
    const g = this.game;
    const room = g.room;
    const list = Object.values(room.npcs || {});
    const ts = g.view.ts;
    const icon = n => {
      const e = n.sprite !== 'person' && ts.get(n.sprite);
      return h('img', { class: 'npc-ic', src: e ? svgToDataUrl(e.svg || '<svg xmlns="http://www.w3.org/2000/svg"/>') : svgToDataUrl(lookSvg(n.look)), alt: '', style: n.hue ? `filter:hue-rotate(${n.hue}deg)` : '' });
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
      preview.style.filter = d.hue ? `hue-rotate(${d.hue}deg)` : '';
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
        lookBtn,
        field('Matiz da cor (°)', this.hueControl(d.hue || 0, v => { d.hue = v; upd(); })))),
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
        field('Alcance do golpe', num('reach', 0.1, 0.3, 4)), field('Aviso antes do golpe (s)', num('windup', 0.05, 0.05, 3)), field('Distância do dash (0 = config.)', num('chargeDist', 0.5, 0, 30))),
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

  // controle de matiz: − / número / + e uma faixa colorida para ver a cor
  hueControl(v, onChange) {
    const inp = h('input', { type: 'number', min: -180, max: 180, step: 10, value: v, class: 'num', onkeydown: e => e.stopPropagation(),
      onchange: e => set(parseFloat(String(e.target.value).replace(',', '.')) || 0) });
    const sw = h('span', { class: 'hueswatch' });
    const set = x => { x = Math.max(-180, Math.min(180, Math.round(x))); inp.value = x; sw.style.filter = `hue-rotate(${x}deg)`; onChange(x); };
    sw.style.filter = `hue-rotate(${v}deg)`;
    const b = (d, t) => h('button', { type: 'button', class: 'nbtn', onclick: e => { e.preventDefault(); set((+inp.value || 0) + d); } }, t);
    return h('span', { class: 'nrow huerow' }, b(-20, '−'), inp, b(20, '+'), sw, h('button', { type: 'button', class: 'nbtn', title: 'Cor original', onclick: e => { e.preventDefault(); set(0); } }, '↺'));
  }

  // cor (matiz) de cada NPC da sala atual, direto pelas configurações
  openNpcColors() {
    const g = this.game, room = g.room;
    const npcs = Object.values(room?.npcs || {});
    const pending = {};
    const rows = npcs.map(n => {
      const e = n.sprite !== 'person' && g.view.ts.get(n.sprite);
      const img = h('img', { class: 'npc-mini', alt: '', src: e ? (e.svg ? svgToDataUrl(e.svg) : '') : svgToDataUrl(lookSvg(n.look)) });
      img.style.filter = n.hue ? `hue-rotate(${n.hue}deg)` : '';
      return h('div', { class: 'field numfield' }, h('span', { class: 'nlabel' }, img, ' ', n.name),
        this.hueControl(n.hue || 0, v => { pending[n.id] = v; img.style.filter = v ? `hue-rotate(${v}deg)` : ''; }));
    });
    this.openModal('Cores dos NPCs — ' + (room?.name || ''), h('div', {},
      h('p', { class: 'muted' }, 'Gire a matiz para mudar a cor de cada NPC desta sala (−180° a 180°). Toque em Aplicar para ver no jogo.'),
      rows.length ? rows : h('p', {}, 'Nenhum NPC nesta sala.')), [
      ['Voltar', () => this.openSettings()],
      ['✔ Aplicar', async () => {
        const ops = Object.entries(pending).map(([id, hue]) => ({ type: 'npcUpdate', room: g.roomId, id, patch: { hue } }));
        if (ops.length) await g.doOps(ops);
        this.toast(ops.length ? 'Cores aplicadas.' : 'Nada mudou.');
        this.closeModal();
      }, 'primary'],
    ]);
  }

  // ---------- moedas, loja, ferreiro, missões e arsenal ----------
  renderCoins() {
    const el = $('#coins'); if (!el || !this.game.inv) return;
    el.textContent = '🪙 ' + (settings.infiniteMoney ? '∞' : this.game.inv.count('coin'));
    el.classList.toggle('off', !settings.showCoins);
  }
  coinsLine() { return h('p', { class: 'coinline' }, `Suas moedas: 🪙 ${settings.infiniteMoney ? '∞ (teste)' : this.game.inv.count('coin')}`); }
  // linha da receita: partes com quanto você tem
  recipeLine(id) {
    const g = this.game, R = RECIPES[id];
    if (!R || !g.needsParts()) return null;
    return h('span', { class: 'recipe' }, Object.entries(R).map(([p, n]) => { const have = g.inv.count(p);
      return h('span', { class: 'part' + (have >= n ? ' ok' : '') }, h('img', { src: svgToDataUrl(ITEMS[p].svg), alt: '' }), `${Math.min(have, n)}/${n} ${ITEMS[p].name}`); }));
  }
  itemRow(id, info, btnLabel, onClick, disabled) {
    const it = ITEMS[id];
    return h('div', { class: 'shoprow' }, h('img', { src: svgToDataUrl(it.svg), alt: '' }),
      h('div', { class: 'si' }, h('b', {}, it.name), (Array.isArray(info) ? info : [info]).filter(Boolean).map(x => typeof x === 'string' ? h('small', {}, x) : x)),
      h('button', { class: 'btn primary', disabled: !!disabled, onclick: onClick }, btnLabel));
  }
  openShop(npc) {
    const g = this.game, P = settings.potionPrice;
    if (npc?.def && g.workNpc === npc) {
      const render = () => this.workView(npc, '🛒 Loja', [
        h('p', { class: 'wcoins' }, `🪙 ${settings.infiniteMoney ? '∞' : g.inv.count('coin')}`),
        this.wbtn({ img: svgToDataUrl(ITEMS.potion.svg), title: `Comprar poção (🪙 ${P})`, lines: [`Recupera ${fmtNum(settings.potionHeal * settings.numScale)} · você tem ${g.inv.count('potion')}`], onClick: () => { if (g.buy('potion', P)) { this.toast('Comprou 1 poção.'); render(); } } }),
        this.wbtn({ img: svgToDataUrl(ITEMS.herb.svg), title: 'Fazer poção com ervas', lines: [`${settings.herbsPerPotion} ervas = 1 poção · você tem ${g.inv.count('herb')}`], disabled: g.inv.count('herb') < settings.herbsPerPotion, onClick: () => { if (g.brewPotion()) { this.toast('A Marta fez 1 poção com suas ervas.'); render(); } } }),
        ...['antidote', 'burnheal', 'wakeup', 'antipara'].map(id => this.wbtn({ img: svgToDataUrl(ITEMS[id].svg), title: `${ITEMS[id].name} (🪙 ${settings.curePrice})`, lines: [`${ITEMS[id].desc} · você tem ${g.inv.count(id)}`],
          onClick: () => { if (g.buy(id, settings.curePrice)) { this.toast(`Comprou ${ITEMS[id].name}.`); render(); } } })),
      ], () => this.openWork(npc));
      return render();
    }
    const render = () => this.openModal(`🛒 ${npc?.def.name || 'Vendedora'}`, h('div', {},
      h('p', { class: 'muted' }, '“Poções fresquinhas! Por enquanto é só isso que eu tenho.”'), this.coinsLine(),
      this.itemRow('potion', `Recupera ${fmtNum(settings.potionHeal * settings.numScale)} de vida · 🪙 ${P} · você tem ${g.inv.count('potion')}`, `Comprar (${P})`, () => { if (g.buy('potion', P)) { this.toast('Comprou 1 poção.'); render(); } }),
      h('h3', {}, 'Fazer poção com ervas'),
      this.itemRow('herb', `${settings.herbsPerPotion} ervas medicinais = 1 poção · você tem ${g.inv.count('herb')} ervas`, 'Fazer poção', () => { if (g.brewPotion()) { this.toast('A Marta fez 1 poção com suas ervas.'); render(); } }, g.inv.count('herb') < settings.herbsPerPotion),
      h('h3', {}, 'Remédios (curam e protegem)'),
      ...['antidote', 'burnheal', 'wakeup', 'antipara'].map(id => this.itemRow(id, `${ITEMS[id].desc} · 🪙 ${settings.curePrice} · você tem ${g.inv.count(id)}`, `Comprar (${settings.curePrice})`, () => { if (g.buy(id, settings.curePrice)) { this.toast(`Comprou ${ITEMS[id].name}.`); render(); } }))),
      [['Fechar', () => this.closeModal(), 'primary']]);
    render();
  }
  // ferreiro: básicos e, para cada chefe com troféu (ou já derrotado), as 5 armas e 5 armaduras únicas
  openSmith(npc, group = null) {
    const g = this.game;
    const wLine = id => { const w = weaponStats(id); return `🪙 ${w.cost} · dano ${fmtNum(w.damage * settings.numScale)} · alcance ${w.range}${w.element ? ' · ' + ELEMENT_NAME[w.element] : ''}`; };
    const aLine = id => { const a = armorStats(id); return `🪙 ${a.cost} · ${SLOTS[a.slot]} · −${a.def}% de dano`; };
    const own = id => ITEMS[id].kind === 'weapon' ? g.stats.arsenal.includes(id) : g.stats.armors.includes(id);
    const known = MISSIONS.filter(m => GEAR_BY_BOSS[m.id] && (g.inv.count('p_' + m.id) > 0 || (g.stats.missions?.[m.id] || 0) > 0 || settings.testAllItems));
    const groups = [['basicw', '🗡️ Armas básicas', BASIC_WEAPONS], ['basica', '🛡️ Armaduras básicas', BASIC_ARMORS], ...known.map(m => ['b_' + m.id, `🏆 ${m.boss.name}`, GEAR_BY_BOSS[m.id], m])];
    const render = () => {
      if (npc?.def && g.workNpc === npc) {
        if (!group) return this.workView(npc, '⚒️ Ferreiro', [h('p', { class: 'wcoins' }, `🪙 ${settings.infiniteMoney ? '∞' : g.inv.count('coin')}`),
          ...groups.map(([id, name, list, m]) => this.wbtn({ img: m ? svgToDataUrl(ITEMS['p_' + m.id].svg) : null, icon: m ? '' : name.slice(0, 2), title: m ? name.slice(2) : name.slice(2),
            lines: [`${list.filter(own).length} de ${list.length} feitos` + (m ? ` · troféus: ${g.inv.count('p_' + m.id)}` : '')], onClick: () => { group = id; render(); } })),
          ...(known.length < MISSIONS.length ? [h('p', { class: 'wsec' }, 'Derrote mais chefes para ver os itens deles.')] : [])], () => this.openWork(npc));
        const gr = groups.find(x => x[0] === group);
        return this.workView(npc, gr[1], gr[2].map(id => this.wbtn({ img: svgToDataUrl(ITEMS[id].svg), title: ITEMS[id].name, lines: [ITEMS[id].kind === 'weapon' ? wLine(id) : aLine(id), this.recipeLine(id)],
          check: own(id) ? true : null, disabled: own(id) || g.missingParts(id).length > 0, onClick: () => { if (g.craft(id)) render(); } })), () => { group = null; render(); });
      }
      const sections = groups.map(([id, name, list]) => [h('h3', {}, name), ...list.map(iid => this.itemRow(iid, [ITEMS[iid].kind === 'weapon' ? wLine(iid) : aLine(iid), this.recipeLine(iid)],
        own(iid) ? 'Já tem' : 'Forjar', () => { if (g.craft(iid)) render(); }, own(iid) || g.missingParts(iid).length > 0))]);
      this.openModal(`⚒️ ${npc?.def.name || 'Ferreiro'}`, h('div', {}, h('p', { class: 'muted' }, '“Armas e armaduras novas vão para o arsenal da sua casa.”'), this.coinsLine(), sections),
        [['Fechar', () => this.closeModal(), 'primary']]);
    };
    render();
  }
  // missões: primeiro a pasta (dificuldade / suprimentos), depois a missão; checklist de concluídas
  openMissions(npc, folder = null) {
    const g = this.game, done = id => (g.stats.missions?.[id] || 0) > 0;
    if (npc?.def && g.workNpc === npc) {
      const open = f => (settings.unlockAllMissions || folderUnlocked(f.id, g.stats.missions, settings.unlockCount));
      if (!folder) return this.workView(npc, '🗺️ Missões', [this.wbtn({ icon: '📖', title: 'História', lines: ['Capítulos que você já abriu'], onClick: () => this.openStory() }), ...MISSION_FOLDERS.map((f, i) => {
        const ms = MISSIONS.filter(m => m.folder === f.id), n = ms.filter(m => done(m.id)).length, all = ms.length > 0 && n === ms.length;
        const ok = open(f);
        return this.wbtn({ icon: ok ? f.icon : '🔒', title: f.name, disabled: !ok,
          lines: [ok ? `${n} de ${ms.length} concluídas` : `Complete ${settings.unlockCount} missões da pasta ${MISSION_FOLDERS[i - 1].id}`], check: all, onClick: () => this.openMissions(npc, f.id) });
      })], () => this.openWork(npc));
      const f = MISSION_FOLDERS.find(x => x.id === folder);
      return this.workView(npc, `${f.icon} ${f.name}`, MISSIONS.filter(m => m.folder === folder).map(m => this.wbtn({
        icon: m.type === 'gather' ? '🌿' : m.type === 'hunt' ? '🎯' : '👑', title: m.name,
        lines: [m.desc, `🪙 ${Math.round(m.reward * settings.missionRewardMul / 100)} · ${done(m.id) ? 'toque para repetir' : 'toque para ir'}`],
        check: done(m.id), onClick: () => { this.closeWork(); this.goMission(m.id); } })), () => this.openMissions(npc));
    }
    const title = `🗺️ Missões${npc?.def ? ' — ' + npc.def.name : ''}`;
    if (!folder) {
      const rows = MISSION_FOLDERS.map(f => {
        const ms = MISSIONS.filter(m => m.folder === f.id), n = ms.filter(m => done(m.id)).length, all = ms.length > 0 && n === ms.length;
        if (!(settings.unlockAllMissions || folderUnlocked(f.id, g.stats.missions, settings.unlockCount))) return h('div', { class: 'shoprow folder' }, h('span', { class: 'ficon' }, '🔒'), h('div', { class: 'si' }, h('b', {}, f.name), h('small', {}, `Trancada: complete ${settings.unlockCount} missões da pasta anterior`)));
        return h('button', { class: 'shoprow folder' + (all ? ' done' : ''), onclick: () => this.openMissions(npc, f.id) },
          h('span', { class: 'ficon' }, f.icon),
          h('div', { class: 'si' }, h('b', {}, f.name), h('small', {}, ms.length ? `${n} de ${ms.length} concluídas` : 'Em breve')),
          h('span', { class: 'check' + (all ? ' on' : '') }, all ? '✓' : ''));
      });
      return this.openModal(title, h('div', {}, h('p', { class: 'muted' }, 'Escolha uma pasta de missões.'), rows),
        [['Fechar', () => this.closeModal(), 'primary']]);
    }
    const f = MISSION_FOLDERS.find(x => x.id === folder);
    const ms = MISSIONS.filter(m => m.folder === folder);
    const rows = ms.map(m => h('div', { class: 'shoprow mission' + (done(m.id) ? ' done' : '') },
      h('span', { class: 'check' + (done(m.id) ? ' on' : '') }, done(m.id) ? '✓' : ''),
      h('div', { class: 'si' }, h('b', {}, m.name), h('small', {}, m.desc),
        h('small', {}, `Recompensa: 🪙 ${Math.round(m.reward * settings.missionRewardMul / 100)}${done(m.id) ? ' · ✅ Concluída' : ''}`)),
      h('button', { class: 'btn primary', onclick: () => { this.closeModal(); g.endWork(); this.goMission(m.id); } }, done(m.id) ? '⛵ Repetir' : '⛵ Ir')));
    this.openModal(`${f.icon} ${f.name}`, h('div', {}, rows.length ? rows : h('p', { class: 'muted' }, 'Nenhuma missão nesta pasta ainda.')),
      [['← Pastas', () => this.openMissions(npc)], ['Fechar', () => this.closeModal(), 'primary']]);
  }
  // costureira: compra de roupas (parte → estilo → cor). Comprou, vai para o guarda-roupa; dá para vestir na hora.
  openClothes(npc, slot = null, style = null) {
    const g = this.game, W = () => g.stats.wardrobe || [], price = sl => Math.round(settings.clothesPrice * ({ shirt: 1, pants: 1, hat: 0.8, glasses: 0.9, accessory: 0.7 }[sl] || 1));
    const back = () => style ? this.openClothes(npc, slot) : slot ? this.openClothes(npc) : this.openWork(npc);
    const coins = h('p', { class: 'wcoins' }, `🪙 ${settings.infiniteMoney ? '∞' : g.inv.count('coin')}`);
    const pic = (L, head) => svgToDataUrl(head ? lookSvg(L).replace('viewBox="0 0 64 96"', 'viewBox="6 2 52 54"') : lookSvg(L));
    const HEADS = new Set(['hat', 'glasses']);
    const buy = key => {
      const owned = W().includes(key);
      if (!owned && !g.buyCloth(key, price(slot))) return;
      g.setLook(wearCloth(g.look, key));
      this.toast(owned ? 'Vestiu.' : `Comprou e vestiu: ${LOOK_OPTIONS[slot].options.find(x => x[0] === parseCloth(key).style)[1]}.`);
      npc?.av?.setExpression?.('happy', 2.5);
      this.openClothes(npc, slot, style);
    };
    if (!slot) return this.workView(npc, '👗 Loja de roupas', [coins,
      this.wbtn({ icon: '🪞', title: 'Meu guarda-roupa', lines: [`${W().length} peças · trocar e tirar roupas`], onClick: () => { this.closeWork(true); this.openCustomizer(g.look, l => g.setLook(l), 'Seu personagem', { wardrobe: W() }); } }),
      ...Object.entries(CLOTH_SLOTS).map(([k, c]) => this.wbtn({ icon: LOOK_OPTIONS[k].icon, title: c.name, lines: [`a partir de 🪙 ${price(k)}`], onClick: () => this.openClothes(npc, k) }))], () => this.openWork(npc));
    const o = LOOK_OPTIONS[slot], colorK = CLOTH_SLOTS[slot].color;
    if (!style) return this.workView(npc, `${o.icon} ${CLOTH_SLOTS[slot].name}`, [coins,
      ...o.options.filter(([v]) => v !== 'none').map(([v, l]) => this.wbtn({ img: pic({ ...g.look, [slot]: v }, HEADS.has(slot)), title: l, lines: [`🪙 ${price(slot)}` + (colorK ? ' · várias cores' : '')],
        check: W().some(k => k.startsWith(`${slot}|${v}|`)), onClick: () => colorK ? this.openClothes(npc, slot, v) : buy(clothKey(slot, v)) }))], back);
    const name = o.options.find(x => x[0] === style)[1];
    return this.workView(npc, `${o.icon} ${name}`, [coins, ...LOOK_OPTIONS[colorK].swatches.map(c => { const key = clothKey(slot, style, c), owned = W().includes(key);
      return this.wbtn({ img: pic(wearCloth(g.look, key), HEADS.has(slot)), title: owned ? 'Vestir' : `Comprar (🪙 ${price(slot)})`, lines: [h('i', { class: 'cust-dot', style: `background:${c}` }), owned ? ' já é sua' : ''], check: clothOf(g.look, slot) === key, onClick: () => buy(key) }); })], back);
  }
  // sala de testes: criar qualquer chefe, bicho ou NPC
  openTestPanel() {
    const g = this.game;
    if (g.roomId !== 'sala_testes') return this.toast('Entre na sala de testes (Configurações → Testes).');
    const b = (label, fn) => h('button', { class: 'btn', style: 'margin:3px', onclick: () => { fn(); this.toast(label + ' criado'); } }, label);
    this.openModal('🧪 Sala de testes', h('div', {},
      h('p', { class: 'muted' }, 'Os criados aparecem na sua frente. Chefes usam a IA completa (fuga, ataques escondidos, golpes).'),
      h('h3', {}, 'Chefes'), h('div', {}, MISSIONS.filter(m => m.boss).map(m => b(m.boss.name, () => g.testSpawn('boss', m.id)))),
      h('h3', {}, 'Bichos'), h('div', {}, Object.entries(MOB_TYPES).map(([k, d]) => b(d.name, () => g.testSpawn('mob', k)))),
      h('h3', {}, 'Pessoas'), h('div', {}, b('Morador', () => g.testSpawn('npc')))),
      [['🧹 Chefes', () => this.toast(`${g.testClear('boss')} chefes removidos.`)], ['🧹 Bichos', () => this.toast(`${g.testClear('mob')} bichos removidos.`)], ['🧹 NPCs', () => this.toast(`${g.testClear('npc')} NPCs removidos.`)],
       ['🧹 Tudo', () => { g.testClear(); this.toast('Sala limpa.'); }, 'danger'], ['Fechar', () => this.closeModal(), 'primary']]);
  }
  // expressões faciais (no lugar dos emotes): o rosto do personagem muda por alguns segundos
  openEmotes() {
    const g = this.game, L = g.look;
    const face = k => svgToDataUrl(lookSvg(L, 0, 0, 'full', { expr: k }).replace('viewBox="0 0 64 96"', 'viewBox="10 10 44 44"'));
    this.openModal('😊 Expressões', h('div', { class: 'exprs' }, Object.entries(EXPRESSIONS).map(([k, x]) => h('button', { class: 'expr', onclick: () => { this.closeModal(); g.doEmote(k); } }, h('img', { src: face(k), alt: '' }), h('small', {}, x.name)))), [['Fechar', () => this.closeModal()]]);
  }
  // ícones dos estados ativos (veneno, fogo, sono, paralisia) e das proteções dos remédios
  renderStatus() {
    const g = this.game;
    let el = document.getElementById('statusbar');
    if (!el) { el = h('div', { id: 'statusbar' }); $('#hud').append(el); }
    const now = performance.now(), icon = { poison: '☠', fire: '🔥', sleep: '💤', paralysis: '⚡' };
    const items = [
      ...Object.entries(g.status || {}).map(([k, v]) => h('span', { class: 'st ' + k }, icon[k], h('small', {}, Math.ceil(v.t) + 's'))),
      ...Object.entries(g.immune || {}).filter(([, t]) => t > now).map(([k, t]) => h('span', { class: 'st imm' }, '🛡' + icon[k], h('small', {}, Math.ceil((t - now) / 1000) + 's'))),
    ];
    el.replaceChildren(...items);
    el.hidden = !items.length;
  }
  // história: abertura de cada pasta aberta e o que aconteceu em cada missão concluída
  openStory() {
    const g = this.game, done = id => (g.stats.missions?.[id] || 0) > 0;
    const parts = [];
    for (const f of MISSION_FOLDERS) {
      if (!(settings.unlockAllMissions || folderUnlocked(f.id, g.stats.missions, settings.unlockCount))) break;
      const st = STORY[f.id];
      parts.push(h('h3', {}, st.title), h('p', {}, st.text));
      for (const m of MISSIONS.filter(m => m.folder === f.id && done(m.id))) parts.push(h('p', { class: 'muted' }, h('b', {}, m.name + ': '), m.story));
    }
    this.openModal('📖 História', h('div', { class: 'story' }, parts), [['Fechar', () => this.closeModal(), 'primary']]);
  }
  openArsenal() {
    const g = this.game;
    g.emit('tutorial', 'weapons'); if (g.stats.armors.length) g.emit('tutorial', 'armor');
    // armas agrupadas: básicas e por chefe
    let lastB = null;
    const rows = g.stats.arsenal.filter(id => ITEMS[id]).sort((a, b) => (ITEMS[a].boss || '').localeCompare(ITEMS[b].boss || '')).flatMap(id => { const w = weaponStats(id), cur = g.inv.weapon === id;
      const b = ITEMS[id].boss || '', head = b !== lastB ? [h('h4', {}, b ? '🏆 ' + MISSIONS.find(m => m.id === b)?.boss.name : 'Básicas')] : [];
      lastB = b;
      return [...head, this.itemRow(id, w ? `Dano ${fmtNum(w.damage * settings.numScale)} · alcance ${w.range} · abertura ${w.arc}° · stamina ${w.stamina}${w.block ? ` · bloqueio ${w.block}%` : ''}` : ITEMS[id].desc,
        cur ? 'Em uso' : 'Usar', () => { g.equipFromArsenal(id); this.openArsenal(); }, cur)]; });
    const arm = Object.keys(SLOTS).flatMap(slot => {
      const list = g.stats.armors.filter(id => ITEMS[id] && (ITEMS[id].slot || 'torso') === slot);
      if (!list.length) return [];
      return [h('h4', {}, SLOTS[slot]), ...list.map(id => { const cur = g.inv[slotKey(slot)] === id;
        return this.itemRow(id, `${SLOTS[slot]} · −${armorStats(id).def}% de dano`, cur ? 'Tirar' : 'Vestir', () => { g.equipArmor(cur ? null : id, slot); this.openArsenal(); }, false); })];
    });
    this.openModal('🗡️ Arsenal', h('div', {}, h('p', { class: 'muted' }, 'Armas e armaduras são trocadas só aqui. Novas são feitas pelo ferreiro.'),
      h('h3', {}, 'Armas'), rows, h('h3', {}, `Armaduras (proteção total ${g.armorDef()}%)`), arm.length ? arm : h('p', { class: 'muted' }, 'Nenhuma armadura ainda.')),
      [['Fechar', () => this.closeModal(), 'primary']]);
  }
  // ---------- ida e volta das missões (com o pássaro) ----------
  async goMission(id, fromParty = false) {
    const g = this.game, m = MISSIONS.find(x => x.id === id);
    // no multijogador, quem está na mesma sala vai junto
    if (!fromParty && g.netOn()) g.net.send({ type: 'party', mission: id, room: g.roomId });
    if (!settings.birdCutscene) return g.startMission(id);
    g.prepareCutscene(); // escolheu a missão: para de andar na hora
    const cs = new BirdScene(g);
    cs.setPlayerImg(svgToDataUrl(lookSvg(g.effectiveLook())));
    try {
      await cs.pickup();
      await cs.travel(`Indo para: ${m?.name || ''}`, () => g.startMission(id));
      await cs.drop();
    } finally { cs.close(); }
  }
  // volta para casa (com tabela opcional da missão)
  async flyHome(summary) {
    const g = this.game;
    if (!settings.birdCutscene) { if (summary) await this.dialogNode(summary); await g.returnHub(); return g.endCutscene(); }
    const cs = new BirdScene(g);
    cs.setPlayerImg(svgToDataUrl(lookSvg(g.effectiveLook())));
    try {
      await cs.pickup();
      await cs.travel('Voltando para casa...', null, summary ? 600 : 1500);
      if (summary) await cs.showCard(summary);
      await g.returnHub();
      await cs.drop();
    } finally { cs.close(); }
  }
  async goHome() {
    const g = this.game;
    if (g.mission) {
      if (!await this.confirm('Abandonar a missão? Os itens que você pegou nela serão perdidos.')) return;
      g.abandonMission();
    }
    this.flyHome(null);
  }
  dialogNode(node) { return new Promise(res => this.openModal('Resumo da missão', node, [['Continuar', () => { this.closeModal(); res(); }, 'primary']])); }
  // fim da missão: escolhe o que levar → pássaro → tabela → volta para a ilha
  async missionDone({ m, reward, loot, kills, coins, times, unlocked }) {
    const g = this.game;
    g.prepareCutscene(); // missão acabou: o personagem para onde está até o pássaro chegar
    const stacks = Object.entries(loot).filter(([id, n]) => ITEMS[id] && n > 0);
    let keep = stacks.map(([id]) => id);
    if (stacks.length > settings.missionKeep) keep = await this.chooseLoot(m, stacks);
    g.keepLoot(keep);
    const kept = stacks.filter(([id]) => keep.includes(id));
    const killRows = Object.entries(kills);
    const sum = h('div', { class: 'summary' },
      h('h2', {}, '✅ ' + m.name),
      h('table', {},
        h('tr', {}, h('th', { colspan: 2 }, '🎒 Itens levados para casa')),
        kept.length ? kept.map(([id, n]) => h('tr', {}, h('td', {}, h('img', { src: svgToDataUrl(ITEMS[id].svg), alt: '' }), ITEMS[id].name), h('td', {}, '×' + n))) : h('tr', {}, h('td', { colspan: 2, class: 'muted' }, 'Nenhum')),
        h('tr', {}, h('th', { colspan: 2 }, '⚔️ Monstros derrotados')),
        killRows.length ? killRows.map(([n, k]) => h('tr', {}, h('td', {}, n), h('td', {}, '×' + k))) : h('tr', {}, h('td', { colspan: 2, class: 'muted' }, 'Nenhum')),
        h('tr', {}, h('th', { colspan: 2 }, '🪙 Dinheiro')),
        h('tr', {}, h('td', {}, 'Moedas dos monstros'), h('td', {}, '+' + coins)),
        h('tr', {}, h('td', {}, 'Recompensa da missão'), h('td', {}, '+' + reward)),
        h('tr', { class: 'total' }, h('td', {}, 'Total ganho'), h('td', {}, '+' + (coins + reward)))));
    await this.flyHome(sum);
    // história: o que aconteceu, e o capítulo novo se uma pasta abriu
    if (times === 1 && m.story) await this.dialog('📖 ' + m.story, { ok: 'Continuar', cancel: null });
    if (unlocked && STORY[unlocked]) { sound.play('heal'); await this.dialog(`🔓 ${STORY[unlocked].title}\n\n${STORY[unlocked].text}`, { ok: 'Vamos!', cancel: null }); }
  }
  // escolher até N pilhas do saque
  chooseLoot(m, stacks) {
    const N = settings.missionKeep;
    return new Promise(res => {
      const sel = new Set();
      const btn = h('button', { class: 'btn primary', onclick: () => { this.closeModal(); res([...sel]); } }, 'Levar escolhidos');
      const count = h('p', { class: 'coinline' });
      const upd = () => { count.textContent = `Escolhidos: ${sel.size} de ${N}`; };
      const rows = stacks.map(([id, n]) => {
        const row = h('button', { class: 'shoprow pick', onclick: () => {
          if (sel.has(id)) sel.delete(id); else if (sel.size < N) sel.add(id); else return this.toast(`Só dá para levar ${N}.`);
          row.classList.toggle('on', sel.has(id)); row.querySelector('.check').textContent = sel.has(id) ? '✓' : ''; row.querySelector('.check').classList.toggle('on', sel.has(id)); upd();
        } }, h('img', { src: svgToDataUrl(ITEMS[id].svg), alt: '' }), h('div', { class: 'si' }, h('b', {}, ITEMS[id].name), h('small', {}, `×${n}`)), h('span', { class: 'check' }));
        return row;
      });
      upd();
      this.openModal(`🎒 O que levar para casa?`, h('div', {}, h('p', { class: 'muted' }, `Missão concluída! Você só pode levar ${N} tipos de item. O resto fica na ilha.`), count, rows), []);
      this.modal.querySelector('footer').replaceChildren(btn);
      this.onClose = () => res([...sel]);
    });
  }

  // ---------- NPCs de trabalho: opções na tela ----------
  openWork(s) {
    const g = this.game; if (!s) return;
    this.closeWork(true);
    document.body.classList.add('working');
    const R = { vendor: ['🛒', 'Loja', 'Vendedora', () => this.openShop(s)], smith: ['⚒️', 'Ferreiro', 'Ferreiro', () => this.openSmith(s)], quest: ['🗺️', 'Missões', 'Capitã', () => this.openMissions(s)], net: ['🌐', 'Multijogador local', 'Rede local', () => this.openNet(s)], tailor: ['👗', 'Loja de roupas', 'Costureira', () => this.openClothes(s)] }[s.def.role];
    const panel = h('div', { id: 'workpanel' },
      h('div', { class: 'who' }, s.def.name, h('small', {}, R ? R[2] : '')),
      R ? h('button', { class: 'primary', onclick: () => R[3]() }, h('span', {}, R[0]), R[1]) : null,
      h('button', { onclick: () => { this.closeWork(true); g.startTalk(s); } }, h('span', {}, '💬'), 'Conversar'),
      h('button', { onclick: () => g.endWork() }, h('span', {}, '👋'), 'Sair'));
    document.body.append(panel);
  }
  // tela do painel da direita (mesmo formato dos botões de interação): título, lista que rola e "voltar"
  workView(s, title, items, onBack) {
    this.closeWork(true);
    document.body.classList.add('working');
    const panel = h('div', { id: 'workpanel', class: 'sub' },
      h('div', { class: 'who' }, title, h('small', {}, s.def.name)),
      h('div', { class: 'wlist' }, items),
      h('button', { onclick: onBack }, h('span', {}, '←'), 'Voltar'));
    document.body.append(panel);
  }
  // botão de lista: ícone (emoji ou imagem), título, linhas pequenas, check opcional
  wbtn({ icon, img, title, lines = [], check = null, disabled = false, onClick }) {
    return h('button', { class: 'wb' + (check ? ' done' : ''), disabled, onclick: onClick },
      img ? h('img', { src: img, alt: '' }) : h('span', {}, icon || ''),
      h('div', { class: 'wt' }, h('b', {}, title), lines.filter(Boolean).map(l => typeof l === 'string' ? h('small', {}, l) : l)),
      check != null ? h('i', { class: 'check' + (check ? ' on' : '') }, check ? '✓' : '') : null);
  }
  // NPC da rede: conectar ao servidor da LAN, ver quem está jogando, desconectar
  // caixinha com um código (copiar / compartilhar por mensagem)
  codeBox(code, label) {
    const ta = h('textarea', { class: 'wcodebox', readOnly: true, rows: 3, value: code, onclick: e => e.target.select() });
    const copy = async () => { try { await navigator.clipboard.writeText(code); this.toast('Código copiado.'); } catch { ta.select(); document.execCommand?.('copy'); this.toast('Código copiado.'); } };
    const share = async () => { try { await navigator.share({ text: `${label}: ${code}` }); } catch { copy(); } };
    return [h('p', { class: 'wsec' }, label), ta, h('div', { class: 'wrow2' },
      h('button', { class: 'wb', onclick: copy }, h('span', {}, '📋'), h('div', { class: 'wt' }, h('b', {}, 'Copiar'))),
      navigator.share ? h('button', { class: 'wb', onclick: share }, h('span', {}, '📤'), h('div', { class: 'wt' }, h('b', {}, 'Enviar'))) : null)];
  }
  pasteBox(ph) { return h('textarea', { class: 'wcodebox', rows: 3, placeholder: ph, onkeydown: e => e.stopPropagation() }); }

  // NPC da rede: Wi‑Fi direto entre aparelhos. Com o artifact: código de sala; sem ele: convite por mensagem.
  openNet(s, view = null) {
    const g = this.game;
    const back = () => this.openNet(s);
    const list = () => [settings.playerName + ' (você)', ...[...g.remotes.values()].map(r => r.av.name + (r.room === g.roomId ? '' : ' · em outro lugar'))].map(n => this.wbtn({ icon: '🧑', title: n, disabled: true }));
    const render = async () => {
      if (g.workNpc !== s) return;
      const items = [];
      // ---- anfitrião por convite: gerar convite para mais um jogador ----
      if (view === 'invite') {
        const inv = await g.hosting.invite();
        const ans = this.pasteBox('Cole aqui a resposta do amigo (começa com CW)');
        items.push(h('p', { class: 'wnote' }, '1) Mande este convite para o amigo (WhatsApp, por exemplo). 2) Ele cola o convite no jogo dele e te devolve uma resposta. 3) Cole a resposta abaixo.'),
          ...this.codeBox(inv.code, 'Convite do jogo'), h('p', { class: 'wsec' }, 'Resposta do amigo'), ans,
          this.wbtn({ icon: '✅', title: 'Conectar', onClick: async e => { const b = e.currentTarget; b.disabled = true; try { await inv.accept(ans.value); this.toast('Conectando...'); await inv.connected(); this.toast('Amigo conectado!'); back(); } catch (err) { this.toast(err.message); b.disabled = false; } } }));
        return this.workView(s, '➕ Convidar jogador', items, back);
      }
      // ---- convidado por convite ----
      if (view === 'join') {
        const inv = this.pasteBox('Cole aqui o convite do anfitrião (começa com CW)');
        const fromLink = (location.hash.match(/CW[01][A-Za-z0-9_-]+/) || [])[0];
        if (fromLink) inv.value = fromLink;
        items.push(h('p', { class: 'wnote' }, 'Cole o convite que o anfitrião mandou. O jogo vai gerar uma resposta para você mandar de volta.'), inv,
          this.wbtn({ icon: '➡️', title: 'Gerar resposta', onClick: async e => { const b = e.currentTarget; b.disabled = true; try {
            const j = await g.joinWifiInvite(inv.value);
            const box = h('div', { class: 'wlist' }, h('p', { class: 'wnote' }, 'Mande esta resposta para o anfitrião e espere ele colar. O jogo entra sozinho quando conectar.'), ...this.codeBox(j.answer, 'Resposta para o anfitrião'), h('p', { class: 'wnote' }, '⏳ Esperando o anfitrião...'));
            this.workView(s, '🔗 Entrar com convite', [box], () => { j.cancel(); back(); });
            await j.done; this.closeWork(); g.endWork(); this.enterGame();
          } catch (err) { this.toast(err.message); b.disabled = false; } } }));
        return this.workView(s, '🔗 Entrar com convite', items, back);
      }
      if (g.hosting) {
        if (g.hosting.local) items.push(h('p', { class: 'wnote' }, 'Você é o anfitrião. Para cada amigo, toque em "Convidar jogador" e troque os códigos por mensagem. Todos precisam estar no mesmo Wi‑Fi.'),
          ...list(), this.wbtn({ icon: '➕', title: 'Convidar jogador', onClick: () => this.openNet(s, 'invite') }));
        else items.push(h('div', { class: 'wcode' }, h('small', {}, 'Código da sala'), h('b', {}, g.hosting.code)),
          h('p', { class: 'wnote' }, 'Nos outros celulares (na mesma rede Wi‑Fi), abra o jogo pelo link do artifact, fale com a Lia e toque em "Entrar com código".'), ...list());
        items.push(this.wbtn({ icon: '✖️', title: 'Fechar a sala', onClick: () => { g.stopWifi(); render(); } }));
      } else if (g.mode === 'online') {
        items.push(h('p', { class: 'wnote' }, g.net.transport ? 'Conectado pelo Wi‑Fi. Quem estiver nesta sala vai junto de pássaro quando alguém sair para uma missão.' : `Conectado a ${location.host}.`), ...list(),
          this.wbtn({ icon: '🔌', title: 'Desconectar', lines: ['Continua jogando sozinho'], onClick: () => { g.net.close(); setTimeout(render, 300); } }));
      } else {
        if (typeof RTCPeerConnection === 'undefined') items.push(h('p', { class: 'wnote' }, 'Este navegador não tem suporte para jogar pelo Wi‑Fi.'));
        else {
          items.push(h('p', { class: 'wnote' }, 'Jogue com amigos no mesmo Wi‑Fi, direto de celular para celular, sem internet de servidor. Funciona no HTML e no link.'),
            h('p', { class: 'wsec' }, 'Por convite (código por mensagem)'),
            this.wbtn({ icon: '📶', title: 'Criar sala', lines: ['Você é o anfitrião: seu mundo vale para todos'], onClick: () => { g.hostWifiLocal(); this.openNet(s, 'invite'); } }),
            this.wbtn({ icon: '🔗', title: 'Entrar com convite', lines: ['Cole o código que o anfitrião mandou'], onClick: () => this.openNet(s, 'join') }));
          const room = await (await import('./wifi.js')).wifiRoom();
          if (room) {
            const code = h('input', { placeholder: 'CÓDIGO', maxlength: 4, class: 'whost wcodein', onkeydown: e => e.stopPropagation(), oninput: e => { e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); } });
            items.push(h('p', { class: 'wsec' }, 'Pelo link do artifact (código de 4 letras)'),
              this.wbtn({ icon: '🏠', title: 'Criar sala com código', onClick: async e => { e.currentTarget.disabled = true; try { await g.hostWifi((await import('./wifi.js')).newCode()); render(); } catch (err) { this.toast(err.message); render(); } } }),
              code,
              this.wbtn({ icon: '🔑', title: 'Entrar com código', onClick: async e => { const c = code.value.trim(); if (c.length !== 4) return this.toast('Digite o código de 4 letras.'); const b = e.currentTarget; b.disabled = true; this.toast('Conectando pelo Wi‑Fi...'); try { this.closeWork(); g.endWork(); await g.joinWifi(c); this.enterGame(); } catch (err) { this.toast(err.message); b.disabled = false; } } }));
          }
        }
        if (!STANDALONE) {
          const host = h('input', { value: location.host, placeholder: 'ip:porta', class: 'whost', onkeydown: e => e.stopPropagation() });
          items.push(h('p', { class: 'wsec' }, 'Servidor da LAN'), host,
            this.wbtn({ icon: '🌐', title: 'Conectar ao servidor', onClick: async e => { const b = e.currentTarget; b.disabled = true; try { this.closeWork(); g.endWork(); await g.startOnline(host.value.trim()); this.enterGame(); } catch (err) { this.toast(err.message); b.disabled = false; } } }));
        }
      }
      if (g.workNpc === s) this.workView(s, '📶 Multijogador local', items, () => this.openWork(s));
    };
    this._netRender = view ? null : render;
    render();
  }
  closeWork(keepState) {
    document.getElementById('workpanel')?.remove();
    if (!keepState) document.body.classList.remove('working');
  }

  // ---------- tutoriais (rever) ----------
  openTutorials() {
    this.openModal('📖 Tutoriais', h('div', {},
      h('p', { class: 'muted' }, 'Toque para ver de novo.'),
      h('div', { class: 'mgrid' }, TUTORIALS.map(t => h('button', { class: 'mtile', onclick: () => this.tut.show(t.id) }, h('span', {}, t.icon), t.title)))),
      [['↺ Mostrar de novo durante o jogo', () => { resetTutorials(); this.toast('Os tutoriais vão aparecer de novo.'); }], ['Fechar', () => this.closeModal(), 'primary']]);
  }

  // ---------- menu de inventário ----------
  openInventory() {
    const g = this.game;
    const eqW = g.inv.weapon && ITEMS[g.inv.weapon], eqA = g.inv.armor && ITEMS[g.inv.armor];
    const card = (id, n, extra) => { const it = ITEMS[id];
      return h('div', { class: 'invcard' + (extra?.on ? ' on' : '') }, h('img', { src: svgToDataUrl(it.svg), alt: '' }),
        n > 1 ? h('b', { class: 'cnt' }, '×' + n) : null, h('strong', {}, it.name), h('small', {}, extra?.desc || it.desc || ''),
        extra?.btn ? h('button', { class: 'btn primary', onclick: extra.btn[1] }, extra.btn[0]) : null); };
    const items = g.inv.slots.filter(s => ITEMS[s.id]).map(s => {
      const it = ITEMS[s.id];
      const btn = it.kind === 'food' ? [it.potion ? 'Beber' : 'Comer', () => { g.useItem(s.id); this.openInventory(); }] : null;
      return card(s.id, s.n, { btn, desc: it.potion ? `Recupera ${fmtNum(settings.potionHeal * settings.numScale)} de vida.` : it.kind === 'money' && settings.infiniteMoney ? 'Dinheiro infinito (teste).' : it.desc });
    });
    this.openModal('🎒 Inventário', h('div', {},
      h('h3', {}, 'Equipado'),
      h('div', { class: 'invgrid' },
        eqW ? card(g.inv.weapon, 1, { on: true, desc: 'Arma em uso' }) : h('p', { class: 'muted' }, 'Sem arma.'),
        eqA ? card(g.inv.armor, 1, { on: true, desc: `Armadura em uso (−${armorStats(g.inv.armor).def}% de dano)` }) : h('p', { class: 'muted' }, 'Sem armadura.')),
      h('p', { class: 'muted' }, 'Armas e armaduras são trocadas no arsenal.'),
      h('h3', {}, 'Itens'),
      items.length ? h('div', { class: 'invgrid' }, items) : h('p', { class: 'muted' }, 'Nenhum item.')),
      [['🗡️ Arsenal', () => this.openArsenal()], ['Fechar', () => this.closeModal(), 'primary']]);
  }

  // ---------- mapa da área atual ----------
  openMap() {
    const g = this.game, r = g.room;
    if (!r) return;
    const ts = g.view.ts;
    const maxW = Math.min(innerWidth - 60, 640), cell = Math.max(3, Math.floor(Math.min(maxW / r.w, (innerHeight * 0.55) / r.h)));
    const cv = h('canvas', { class: 'mapcv', width: r.w * cell, height: r.h * cell });
    const c = cv.getContext('2d');
    const GROUND = { deepwater: '#1f6f8b', water: '#46a3ba', sand: '#e3cf9a', grass: '#7aa85a', path: '#a88560', wood: '#b8956c', rock: '#6e6a64' };
    const hash = id => '#' + [...id].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) & 0xffffff, 7).toString(16).padStart(6, '8');
    for (let z = 0; z < r.h; z++) for (let x = 0; x < r.w; x++) { const t = r.ground[z * r.w + x]; c.fillStyle = GROUND[t] || ts.get(t)?.side || hash(t); c.fillRect(x * cell, z * cell, cell, cell); }
    if (!r.outdoor) { c.strokeStyle = '#24323a'; c.lineWidth = 2; c.strokeRect(1, 1, r.w * cell - 2, r.h * cell - 2); }
    // estruturas: paredes/montanhas mais escuras quanto mais altas, lajes em madeira
    if (r.lv || r.plat) for (let z = 0; z < r.h; z++) for (let x = 0; x < r.w; x++) {
      const i = z * r.w + x, L = r.lv?.[i] || 0, P = r.plat?.[i] || 0;
      if (L) { c.fillStyle = `rgba(60,48,38,${Math.min(0.85, 0.3 + L * 0.14)})`; c.fillRect(x * cell, z * cell, cell, cell); }
      else if (P) { c.fillStyle = 'rgba(140,90,58,0.55)'; c.fillRect(x * cell, z * cell, cell, cell); }
    }
    // ilhas das missões: os 9 quadrantes por onde o chefe anda
    if (r.quads) { c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 1; c.setLineDash([4, 4]); for (const k of [1, 2]) { c.beginPath(); c.moveTo(r.w * cell * k / 3, 0); c.lineTo(r.w * cell * k / 3, r.h * cell); c.moveTo(0, r.h * cell * k / 3); c.lineTo(r.w * cell, r.h * cell * k / 3); c.stroke(); } c.setLineDash([]); }
    const legend = [];
    // objetos: árvores verdes, pedras cinza, portas em laranja com destino, resto marrom
    for (const o of Object.values(r.objects)) {
      if (g.destroyed?.has(o.id)) continue;
      const e = ts.get(o.t); if (!e || e.cat === 'ground') continue;
      const fw = e.fw || 1, fd = e.fd || 1, X = o.x * cell, Z = o.z * cell;
      if (e.cat === 'portal') {
        c.fillStyle = '#e0a83a'; c.strokeStyle = '#24323a'; c.lineWidth = 1.5;
        c.fillRect(X, Z, fw * cell, fd * cell); c.strokeRect(X, Z, fw * cell, fd * cell);
        const dest = o.link ? g.world.rooms[o.link.room]?.name : null;
        if (dest) legend.push(['🚪', dest]);
        continue;
      }
      const col = { tree: '#3e7a3a', fruittree: '#3e7a3a', bush: '#5a9a48', rock: '#8a8680', herbplant: '#d8453a', sign: '#c89a62', weaponrack: '#5e6a74', anvil: '#4a545c', stall: '#d0614a' }[o.t] || '#8a6a48';
      c.fillStyle = col;
      if (o.t === 'tree' || o.t === 'fruittree' || o.t === 'bush') { c.beginPath(); c.arc(X + cell / 2, Z + cell / 2, cell * 0.45, 0, Math.PI * 2); c.fill(); }
      else c.fillRect(X + cell * 0.15, Z + cell * 0.15, fw * cell * 0.7 + (fw - 1) * cell * 0.3, fd * cell * 0.7 + (fd - 1) * cell * 0.3);
      if (o.t === 'sign' || o.t === 'weaponrack' || o.t === 'stall' || o.t === 'anvil') legend.push([{ sign: '🪧', weaponrack: '🗡️', stall: '🛒', anvil: '⚒️' }[o.t], e.name]);
    }
    // itens no chão
    for (const it of g.pickups.items) if (it.room === g.roomId) { c.fillStyle = '#ffd84a'; c.beginPath(); c.arc(it.x * cell, it.z * cell, Math.max(2, cell * 0.25), 0, Math.PI * 2); c.fill(); }
    // NPCs
    const npcs = [...g.npcs.list.values()].filter(s => !s.deadUntil);
    for (const s of npcs) {
      const d = s.def, boss = d.boss, col = boss ? '#7a1712' : d.hostile ? '#d8453a' : d.role ? '#e0a83a' : '#3f8fa0';
      const R = Math.max(3, cell * (boss ? 0.7 : 0.45));
      c.fillStyle = col; c.strokeStyle = '#fff'; c.lineWidth = 1.5;
      c.beginPath(); c.arc(s.av.x * cell, s.av.z * cell, R, 0, Math.PI * 2); c.fill(); c.stroke();
      if (d.role || boss) { c.fillStyle = '#fff'; c.font = `bold ${Math.max(8, R * 1.3)}px system-ui`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(boss ? '★' : { vendor: '$', smith: 'F', quest: '!', net: 'R' }[d.role], s.av.x * cell, s.av.z * cell + 0.5); }
    }
    // objetivo da missão: alvo pulsando no chefe e linha tracejada até ele
    const mDef = g.mission && MISSIONS.find(m => m.id === g.mission.id);
    const goal = mDef && [...g.npcs.list.values()].find(s => s.def.mission === mDef.id && s.def.boss && !s.deadUntil);
    let goalText = null;
    if (mDef) {
      if (goal) {
        const gx = goal.av.x * cell, gz = goal.av.z * cell, R = Math.max(8, cell * 1.6);
        c.setLineDash([6, 5]); c.strokeStyle = 'rgba(255,255,255,0.85)'; c.lineWidth = 2;
        c.beginPath(); c.moveTo(g.player.x * cell, g.player.z * cell); c.lineTo(gx, gz); c.stroke(); c.setLineDash([]);
        c.strokeStyle = '#ffd84a'; c.lineWidth = 3;
        for (const k of [1, 1.6]) { c.beginPath(); c.arc(gx, gz, R * k, 0, Math.PI * 2); c.stroke(); }
        const dist = Math.round(Math.hypot(goal.av.x - g.player.x, goal.av.z - g.player.z));
        const dir = (() => { const dx = goal.av.x - g.player.x, dz = goal.av.z - g.player.z; return Math.abs(dz) > Math.abs(dx) ? (dz < 0 ? 'norte' : 'sul') : (dx < 0 ? 'oeste' : 'leste'); })();
        goalText = `Derrote ${goal.def.name} — ${dist} passos ao ${dir}`;
      } else if (mDef.type === 'gather' || mDef.type === 'hunt') {
        goalText = `${mDef.type === 'gather' ? 'Colete' : 'Derrote'} ${mDef.count} ${mDef.type === 'gather' ? ITEMS[mDef.item]?.name.toLowerCase() + 's' : mDef.target} — ${g.mission.got || 0}/${mDef.count}`;
        // marca os alvos no mapa
        c.strokeStyle = '#ffd84a'; c.lineWidth = 2;
        if (mDef.type === 'gather') for (const o of Object.values(r.objects)) { if (o.t === mDef.obj && !g.destroyed?.has(o.id)) { c.beginPath(); c.arc(o.x * cell + cell / 2, o.z * cell + cell / 2, Math.max(4, cell), 0, Math.PI * 2); c.stroke(); } }
        else for (const s of g.npcs.list.values()) if (!s.deadUntil && s.def.name === mDef.target) { c.beginPath(); c.arc(s.av.x * cell, s.av.z * cell, Math.max(4, cell), 0, Math.PI * 2); c.stroke(); }
      } else goalText = 'Chefe derrotado! Volte de pássaro.';
    }
    // você: seta na direção em que olha
    const p = g.player, a = p.rot;
    c.save(); c.translate(p.x * cell, p.z * cell); c.rotate(-a + Math.PI);
    const S = Math.max(5, cell * 0.8);
    c.fillStyle = '#ffffff'; c.strokeStyle = '#24323a'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(0, -S); c.lineTo(S * 0.7, S * 0.7); c.lineTo(0, S * 0.35); c.lineTo(-S * 0.7, S * 0.7); c.closePath(); c.fill(); c.stroke(); c.restore();
    // lista: NPCs agrupados por tipo
    const groups = {};
    for (const s of npcs) { const k = s.def.boss ? '★ Chefe' : s.def.hostile ? '⚔️ Inimigos' : s.def.role ? { vendor: '🛒 Vendedora', smith: '⚒️ Ferreiro', quest: '🗺️ Missões', net: '🌐 Rede local' }[s.def.role] : '🙂 Moradores'; (groups[k] ||= []).push(s.def.name); }
    const count = arr => Object.entries(arr.reduce((m, n) => (m[n] = (m[n] || 0) + 1, m), {})).map(([n, k]) => k > 1 ? `${n} ×${k}` : n).join(', ');
    const dot = col => h('i', { class: 'mdot', style: `background:${col}` });
    this.openModal(`🗺️ ${r.name}`, h('div', { class: 'mapwrap' },
      goalText ? h('div', { class: 'mapgoal' }, '🎯 ', h('b', {}, 'Objetivo: '), goalText) : null,
      h('div', { class: 'mapbox' }, cv),
      h('div', { class: 'maplegend' },
        h('span', {}, h('i', { class: 'marrow' }, '▲'), 'Você'), h('span', {}, dot('#d8453a'), 'Inimigo'), h('span', {}, dot('#7a1712'), 'Chefe'),
        h('span', {}, dot('#e0a83a'), 'Vendedora / ferreiro / missões'), h('span', {}, dot('#3f8fa0'), 'Morador'), h('span', {}, dot('#ffd84a'), 'Item no chão'), h('span', {}, h('i', { class: 'msq' }), 'Porta'), h('span', {}, dot('rgba(60,48,38,.8)'), 'Parede / montanha'), mDef ? h('span', {}, dot('#ffd84a'), 'Objetivo') : null),
      h('div', { class: 'mapinfo' },
        Object.entries(groups).map(([k, v]) => h('p', {}, h('b', {}, k + ': '), count(v))),
        legend.length ? h('p', {}, h('b', {}, 'Lugares: '), [...new Set(legend.map(([i, n]) => i + ' ' + n))].join(' · ')) : null,
        g.mission ? h('p', {}, h('b', {}, 'Missão: '), (MISSIONS.find(m => m.id === g.mission.id)?.name || '') + (g.mission.got != null && MISSIONS.find(m => m.id === g.mission.id)?.type === 'gather' ? ` — ervas ${g.mission.got}/${settings.herbMissionCount}` : '')) : null)),
      [['Fechar', () => this.closeModal(), 'primary']]);
    this.modal.classList.add('tapclose'); // tocar em qualquer lugar do mapa volta para o jogo
  }

  // ---------- layout da HUD ----------
  hudLayout() { try { return JSON.parse(settings.hudLayout || '{}') || {}; } catch { return {}; } }
  hudPos(id) { return this.hudLayout()[id]; }
  applyHud() {
    const L = this.hudLayout(), root = document.documentElement;
    root.style.setProperty('--hud-scale', settings.hudScale / 100);
    root.style.setProperty('--hud-op', settings.hudOpacity / 100);
    $('#roomname')?.classList.toggle('off', !settings.showRoomName);
    $('#tabbar')?.classList.toggle('off', !settings.showTabbar);
    for (const id of ['hpbar', 'stbar']) $('#' + id)?.classList.toggle('off', !settings.showBars);
    for (const id of HUD_ITEMS) {
      const el = document.getElementById(id); if (!el) continue;
      const p = L[id];
      // tamanho: geral × individual (× tamanho do inventário)
      // a barra inferior usa só o tamanho dela (o geral a faria passar da largura da tela)
      el.style.scale = String((id === 'tabbar' ? 1 : settings.hudScale / 100) * ((settings['hudSize_' + id] ?? 100) / 100) * (id === 'invlist' ? settings.invScale / 100 : 1));
      el.classList.toggle('hud-placed', !!p);
      if (p) {
        // guarda a posição como fração da tela, mantendo o elemento inteiro visível
        const r = el.getBoundingClientRect();
        const x = Math.max(0, Math.min(innerWidth - Math.min(r.width, innerWidth), p.x * innerWidth));
        const y = Math.max(0, Math.min(innerHeight - Math.min(r.height || 20, innerHeight), p.y * innerHeight));
        Object.assign(el.style, { position: 'fixed', left: x + 'px', top: y + 'px', right: 'auto', bottom: 'auto', margin: '0' });
      } else for (const k of ['position', 'left', 'top', 'right', 'bottom', 'margin']) if (!(id === 'invlist' && k === 'top')) el.style[k] = '';
    }
  }
  // modo de edição: arraste cada elemento da tela; ✔ salva
  hudEdit() {
    this.closeModal();
    const g = this.game;
    document.body.classList.add('hud-edit');
    const gh = $('#gesthint'); gh.hidden = false; this._ghKey = 'edit';
    gh.replaceChildren(h('div', { class: 'gh' }, h('b', {}, '✌️ gesto'), h('span', {}, 'dicas de gesto')));
    $('#invlist').hidden = false; $('#fps').hidden = false;
    const L = this.hudLayout();
    const bar = h('div', { id: 'hudbar' }, h('span', {}, 'Arraste os elementos da tela'),
      h('button', { class: 'btn', onclick: () => { for (const k of Object.keys(L)) delete L[k]; this.applyHudTemp(L); } }, '↺ Padrão'),
      h('button', { class: 'btn primary', onclick: () => done() }, '✔ Pronto'));
    document.body.append(bar);
    const cleanup = [];
    for (const id of HUD_ITEMS) {
      const el = document.getElementById(id); if (!el) continue;
      el.classList.add('hud-drag');
      const down = e => {
        if (e.target.closest('#hudbar')) return;
        e.preventDefault(); e.stopPropagation();
        const r = el.getBoundingClientRect(), ox = e.clientX - r.left, oy = e.clientY - r.top;
        el.setPointerCapture?.(e.pointerId);
        const mv = ev => {
          const x = Math.max(0, Math.min(innerWidth - r.width, ev.clientX - ox)), y = Math.max(0, Math.min(innerHeight - r.height, ev.clientY - oy));
          L[id] = { x: x / innerWidth, y: y / innerHeight };
          Object.assign(el.style, { position: 'fixed', left: x + 'px', top: y + 'px', right: 'auto', bottom: 'auto', margin: '0' });
          el.classList.add('hud-placed');
        };
        const up = () => { el.removeEventListener('pointermove', mv); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up); };
        el.addEventListener('pointermove', mv); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
      };
      el.addEventListener('pointerdown', down, true);
      cleanup.push(() => { el.removeEventListener('pointerdown', down, true); el.classList.remove('hud-drag'); });
    }
    const done = () => {
      cleanup.forEach(f => f()); bar.remove();
      document.body.classList.remove('hud-edit');
      setSetting('hudLayout', Object.keys(L).length ? JSON.stringify(L) : '');
      this._ghKey = null; this.renderGestHint(); this.renderInv(); this.applyHud();
      $('#fps').hidden = !settings.showFps;
      this.toast('Layout da HUD salvo.');
    };
    void g;
  }
  applyHudTemp(L) { const keep = settings.hudLayout; settings.hudLayout = JSON.stringify(L); this.applyHud(); settings.hudLayout = keep; }

  // ---------- configurações ----------
  // configurações divididas em abas (uma por tema)
  openSettings(tab) {
    // abas = categorias; dentro, seções com título
    // guarda a rolagem: barra de abas (horizontal) e conteúdo de cada aba (vertical)
    const cEl = this.modal.querySelector('.content'), oldTabs = cEl.querySelector('.stabs');
    this._setScroll ||= {};
    if (oldTabs && !this.modal.classList.contains('hidden')) { this._tabsX = oldTabs.scrollLeft; this._setScroll[this.settingsTab] = cEl.scrollTop; }
    this.settingsTab = Math.min(SETTINGS_CATS.length - 1, tab ?? this.settingsTab ?? 0);
    const cat = SETTINGS_CATS[this.settingsTab];
    const tabs = h('div', { class: 'stabs' }, SETTINGS_CATS.map((c, i) => h('button', { class: 'btn' + (i === this.settingsTab ? ' on' : ''), onclick: () => this.openSettings(i) }, c)));
    const groups = SETTINGS_DEF.filter(g => g.cat === cat);
    const body = h('div', { class: 'sbody' }, groups.map(g => h('section', { class: 'sgroup' },
      groups.length > 1 || g.group !== cat ? h('h3', {}, g.group) : null,
      g.items.filter(it => it.type !== 'hidden').map(it => this.settingField(it)))));
    this.openModal('Configurações', h('div', {}, tabs, body), [
      ['⬇ Exportar', () => this.exportJson('configuracoes.json', exportSettings())],
      ['⬆ Importar', async () => { try { const f = await pickFile('.json'); importSettings(f.data); this.openSettings(); } catch {} }],
      ['⭐ Usar atuais como padrão', () => { saveAsDefaults(); this.toast('Configurações atuais salvas como seu padrão.'); }],
      ['↺ Meus padrões', async () => { if (await this.confirm(hasUserDefaults() ? 'Voltar para os seus padrões?' : 'Você ainda não salvou padrões; voltar aos de fábrica?')) { resetSettings(); this.openSettings(); } }],
      ['🏭 Padrões de fábrica', async () => { if (await this.confirm('Voltar às configurações de fábrica? (seus padrões salvos são apagados)')) { clearUserDefaults(); resetSettings(true); this.openSettings(); } }, 'danger'],
      ['Fechar', () => this.closeModal(), 'primary'],
    ]);
    const nt = cEl.querySelector('.stabs');
    if (nt) { nt.scrollLeft = this._tabsX || 0; nt.querySelector('.on')?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' }); }
    cEl.scrollTop = this._setScroll[this.settingsTab] || 0;
    this.onClose = () => this.updateBadge();
  }

  settingField(it) {
    const v = settings[it.key];
    if (it.type === 'range') {
      // número escrito (em vez de barra): digite o valor ou use − / +
      const dec = String(it.step).includes('.') ? String(it.step).split('.')[1].length : 0;
      // sem limites de mínimo e máximo: qualquer número vale (os botões andam de “step” em “step”)
      const put = x => { x = +(+x).toFixed(Math.max(dec, 4)); inp.value = x; setSetting(it.key, x); };
      const inp = h('input', { type: 'number', inputmode: 'decimal', step: 'any', value: v, class: 'num',
        onchange: e => { const x = parseFloat(String(e.target.value).replace(',', '.')); if (Number.isFinite(x)) put(x); else e.target.value = settings[it.key]; },
        onkeydown: e => e.stopPropagation() });
      const bump = d => h('button', { type: 'button', class: 'nbtn', 'aria-label': d < 0 ? 'Diminuir' : 'Aumentar', onclick: e => { e.preventDefault(); put(+((+settings[it.key] || 0) + d * it.step).toFixed(dec)); } }, d < 0 ? '−' : '+');
      return h('div', { class: 'field numfield' }, h('span', { class: 'nlabel' }, it.label),
        h('span', { class: 'nrow' }, bump(-1), inp, bump(1)));
    }
    if (it.type === 'changelog') return h('div', { class: 'changelog' },
      h('p', { class: 'ver' }, `Build atual: ${VERSION}`),
      CHANGELOG.map(c => h('section', {}, h('h4', {}, c.v.startsWith('antes') ? c.v[0].toUpperCase() + c.v.slice(1) : `Build ${c.v}`, c.date ? h('small', {}, ' · ' + c.date.split('-').reverse().join('/')) : null), h('ul', {}, c.items.map(t => h('li', {}, t))))));
    if (it.type === 'note') return h('p', { class: 'muted', style: 'margin:4px 0;font-size:12px' }, it.label);
    if (it.type === 'info') return h('p', { class: 'muted', style: 'margin:2px 0 6px' }, it.label);
    if (it.type === 'action') return h('button', { class: 'btn', style: 'margin:3px 4px 3px 0', onclick: () => it.action === 'npcColors' ? this.openNpcColors() : it.action === 'hudEdit' ? this.hudEdit() : it.action === 'hudReset' ? (setSetting('hudLayout', ''), this.toast('Layout da HUD restaurado.')) : it.action === 'buildOpen' ? (this.closeModal(), this.game.running ? (this.game.build.active || this.toggleBuild()) : this.toast('Entre em um mundo primeiro.')) : this.game.runAction(it.action) }, it.label);
    if (it.type === 'bool') return h('label', { class: 'field inline' }, it.label, h('input', { type: 'checkbox', checked: !!v, onchange: e => setSetting(it.key, e.target.checked) }));
    if (it.type === 'color') return h('label', { class: 'field inline' }, it.label, h('input', { type: 'color', value: v, oninput: e => setSetting(it.key, e.target.value) }));
    if (it.type === 'select') return h('label', { class: 'field inline' }, it.label, h('select', { onchange: e => setSetting(it.key, e.target.value) }, it.options.map(([o, l]) => h('option', { value: o, selected: String(v) === o }, l))));
    return h('label', { class: 'field' }, it.label, h('input', { value: v, onchange: e => setSetting(it.key, e.target.value) }));
  }

  // ---------- salvamentos / menu ----------
  // menu único com todos os atalhos (personagem, construção, cômodos, configurações, salvar...)
  openMenu() {
    const g = this.game;
    const online = g.mode === 'online';
    const tile = (icon, label, fn) => h('button', { class: 'mtile', onclick: () => { this.closeModal(); fn(); } }, h('span', {}, icon), label);
    const grid = h('div', { class: 'mgrid' },
      tile('👤', 'Personagem', () => this.openCustomizer(g.look, l => g.setLook(l), 'Seu personagem', { saveChar: true })), // o mesmo menu da criação
      tile('😊', 'Expressões', () => this.openEmotes()),
      tile('⚡', settings.godMode ? 'God mode: LIGADO' : 'God mode: desligado', () => { setSetting('godMode', !settings.godMode); this.toast(settings.godMode ? 'God mode ligado' : 'God mode desligado'); this.closeModal(); }),
      g.roomId === 'sala_testes' ? tile('🧪', 'Criar na sala', () => this.openTestPanel()) : null,
      tile('🔨', 'Construir', () => this.toggleBuild()),
      tile('🧑', 'NPCs', () => this.openNpcs()),
      tile('🚪', 'Cômodos', () => this.openRooms()),
      tile('🎨', 'Tileset', () => this.openTileset()),
      tile('⚙️', 'Configurações', () => this.openSettings()),
      tile('⭐', 'Usar este mundo como padrão', () => g.publishWorld()),
      tile('🗡️', 'Arsenal', () => this.openArsenal()),
      tile('📖', 'Tutoriais', () => this.openTutorials()),
      g.roomId !== 'main' ? tile('⛵', 'Voltar ao hub', () => this.goHome()) : null,
    );
    const sTabs = h('div', { class: 'mtabs' }, SETTINGS_CATS.map((c, i) => h('button', { class: 'btn', onclick: () => this.openSettings(i) }, c)));
    this.openModal('Menu', h('div', {}, grid, h('h3', {}, 'Configurações'), sTabs, h('h3', {}, 'Jogo salvo'),
      h('p', { class: 'muted' }, online ? 'No multijogador o mundo é salvo automaticamente no servidor (pasta saves/).' : `Salvamento local no navegador. Salvamento automático: ${settings.autosave ? 'a cada ' + settings.autosave + 's' : 'desligado'}.`),
      h('label', { class: 'field' }, 'Nome do mundo', h('input', { value: g.world.name, onchange: e => { g.world.name = e.target.value || 'Mundo'; g.dirty = true; } })),
    ), [
      ['💾 Salvar agora', () => { g.save(); }, 'primary'],
      !online ? ['📄 Salvar como novo', () => { g.slot = 's' + Date.now().toString(36); g.save(); }] : null,
      ['⬇ Exportar .json', () => { this.exportJson(`${g.world.name}.json`, { ...g.snapshot(), settings: exportableSettings() }); g.publishWorld(); }],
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
        this.closeModal(); this.showStart(); this.renderInv();
      }, 'danger'],
    ].filter(Boolean));
  }
}

const HUD_ITEMS = ['roomname', 'hpbar', 'stbar', 'coins', 'fps', 'invlist', 'gesthint', 'tabbar'];
function exportableSettings() { const o = {}; for (const [k, v] of Object.entries(settings)) if (k !== '_v') o[k] = v; return o; }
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
