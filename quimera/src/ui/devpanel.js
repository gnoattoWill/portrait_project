// Barra de configurações de desenvolvedor. Abre embaixo da tela, deixando parte do jogo visível.
// Os valores são ajustados com um "medidor de volume". As mudanças ficam PENDENTES e passam a valer
// na próxima build (Exportar → config/dev-config.json). "Testar agora" aplica só nesta sessão.
import { CFG, BUILD, PENDING, setPending, nextValue, getPending, pendingCount, discardPending, onPending, exportNext, previewPending, restoreBuild } from '../core/config.js';
import { DEF } from '../data/configdef.js';
import { h, esc } from '../core/util.js';
import { meter, toggle, modal } from './widgets.js';
import { CHANGELOG } from '../data/changelog.js';
import { DEFAULT_SONGS, SCALE, NOTE_NAMES, DRUMS, SFX_LIST } from '../audio/audio.js';
import { PROPS, PROP_NAMES } from '../art/props.js';
import { MOB_STATES } from '../entities/mob.js';
import { BOSS_STATES } from '../entities/boss.js';
import { dbg } from '../game/game.js';
import { stats } from '../core/loop.js';

const fmtV = v => (typeof v === 'number' ? (Math.round(v * 1000) / 1000).toString() : typeof v === 'boolean' ? (v ? 'ligado' : 'desligado') : String(v));

export class DevPanel {
  constructor(root, app) {
    this.root = root; this.app = app; this.open = false; this.tab = 'versao'; this.live = [];
    this.btn = h('button.devbtn', { 'aria-label': 'Configurações de desenvolvedor', on: { click: () => this.toggle() } }, '🛠', this.badge = h('i.badge.hidden'));
    this.el = h('div.devpanel.hidden',
      this.tabs = h('div.dtabs'),
      this.body = h('div.dbody'),
      h('div.dfoot',
        this.pend = h('span.pend'),
        h('div.dbtns',
          this.previewBtn = h('button.dbtn', { on: { click: () => this.preview() } }, '▶ Testar agora'),
          h('button.dbtn', { on: { click: () => this.export() } }, '⬇ Exportar'),
          h('button.dbtn.ghost', { on: { click: () => this.discard() } }, '✕ Descartar'))));
    this.el.addEventListener('pointerdown', e => e.stopPropagation());
    root.append(this.btn, this.el);
    for (const f in DEF) this.tabs.append(h('button.dtab', { 'data-f': f, on: { click: () => this.show(f) } }, h('span', DEF[f].icon), DEF[f].label));
    onPending(() => this.updatePending());
    this.updatePending();
    this.previewing = false;
  }
  toggle() {
    this.open = !this.open;
    this.el.classList.toggle('hidden', !this.open);
    this.btn.classList.toggle('on', this.open);
    document.body.classList.toggle('dev-open', this.open);
    this.app.game.devPause = this.open; // a lógica do jogo para enquanto você ajusta (o desenho continua)
    this.app.audio.play('ui');
    if (this.open) { this.show(this.tab); this.timer = setInterval(() => this.tick(), 250); }
    else { clearInterval(this.timer); this.stopDaw(); }
  }
  updatePending() {
    const n = pendingCount();
    this.pend.innerHTML = n ? `<b>${n}</b> mudança${n > 1 ? 's' : ''} pendente${n > 1 ? 's' : ''} → próxima build` : 'Sem mudanças pendentes';
    this.badge.textContent = n; this.badge.classList.toggle('hidden', !n);
    for (const t of this.tabs.children) { const f = t.dataset.f; t.classList.toggle('pending', !!(PENDING[f] && Object.keys(PENDING[f]).length)); }
  }
  show(f) {
    this.tab = f; this.live = [];
    if (f !== 'audio') this.stopDaw();
    for (const t of this.tabs.children) t.classList.toggle('on', t.dataset.f === f);
    const b = this.body; b.innerHTML = '';
    b.append(h('div.ddesc', h('b', DEF[f].icon + ' ' + DEF[f].label), h('small', DEF[f].desc)));
    const custom = this['sec_' + f];
    if (custom) custom.call(this, b);
    const fields = Object.entries(DEF[f].fields).filter(([, d]) => d.type !== 'json');
    if (fields.length) {
      const grid = h('div.dgrid');
      for (const [k, d] of fields) grid.append(this.field(f, k, d));
      b.append(grid);
    }
    b.scrollTop = 0;
  }
  noteFor(f, k) {
    const p = getPending(f, k);
    return p !== undefined ? `build atual: ${fmtV(BUILD[f][k])} → próxima: ${fmtV(p)}` : '';
  }
  field(f, k, d) {
    const v = nextValue(f, k);
    let el;
    const onChange = nv => { setPending(f, k, nv); el.setNote(this.noteFor(f, k)); el.classList.toggle('pending', getPending(f, k) !== undefined); };
    if (d.type === 'bool') el = toggle({ label: d.label, value: v, onChange, note: this.noteFor(f, k) });
    else if (d.type === 'text') {
      const inp = h('input.dtext', { value: v, maxlength: 40 });
      const note = h('small.mnote');
      el = h('div.meter', h('div.mhead', h('span.mlabel', d.label)), inp, note);
      el.setNote = t => { note.textContent = t; note.style.display = t ? '' : 'none'; };
      inp.addEventListener('input', () => onChange(inp.value.trim() || d.v));
      el.setNote(this.noteFor(f, k));
    } else el = meter({ label: d.label, value: v, min: d.min, max: d.max, step: d.step, onChange, note: this.noteFor(f, k) });
    el.classList.toggle('pending', getPending(f, k) !== undefined);
    return el;
  }
  tick() { for (const fn of this.live) try { fn(); } catch (e) { /* painel ao vivo: ignora */ } }

  // ---------- rodapé ----------
  preview() {
    this.previewing = !this.previewing;
    if (this.previewing) previewPending(); else restoreBuild();
    this.previewBtn.textContent = this.previewing ? '↩ Voltar à build' : '▶ Testar agora';
    this.previewBtn.classList.toggle('on', this.previewing);
    this.app.applyConfig();
  }
  export() {
    const json = JSON.stringify(exportNext(), null, 2);
    const name = 'dev-config.json';
    try {
      const a = h('a', { href: URL.createObjectURL(new Blob([json], { type: 'application/json' })), download: name });
      document.body.append(a); a.click(); a.remove();
    } catch { /* sem download (WebView): use o texto abaixo */ }
    const ta = h('textarea.json', { readonly: true }); ta.value = json;
    const copy = h('button.btn', { on: { click: async () => { try { await navigator.clipboard.writeText(json); copy.textContent = 'Copiado ✔'; } catch { ta.select(); document.execCommand('copy'); copy.textContent = 'Copiado ✔'; } } } }, '📋 Copiar JSON');
    modal(this.root, 'Configuração da próxima build', h('div',
      h('p', 'Salve este arquivo em ', h('code', 'quimera/config/dev-config.json'), ' (ou cole o JSON para o Claude) e rode ', h('code', 'npm run build'), '. As mudanças passam a valer nessa build.'),
      ta, h('div.prow', h('span'), copy)), { wide: true });
  }
  discard() {
    if (!pendingCount()) return;
    discardPending(); if (this.previewing) this.preview();
    this.show(this.tab);
  }

  // ---------- seções especiais ----------
  sec_versao(b) {
    const v = this.app.version;
    b.append(h('div.dcard', h('div.kv', h('span', 'Versão'), h('b', v)), h('div.kv', h('span', 'Build'), h('b', this.app.buildDate)),
      h('div.kv', h('span', 'Arquivo do artifact (próxima build)'), h('b', esc(nextValue('versao', 'artifactName')) + '.html'))));
    const log = h('div.dcard.log');
    for (const c of CHANGELOG) log.append(h('b', `${c.v} · ${c.date}`), h('ul', c.items.map(i => h('li', i))));
    b.append(h('div.dsub', 'Últimas mudanças'), log);
  }
  sec_fisica(b) {
    b.append(this.dbgToggles([['colliders', 'Mostrar colisores (corpos, tiles e objetos)']]));
    const info = h('div.dcard');
    this.live.push(() => {
      const s = this.app.game.scene;
      info.innerHTML = s ? `<div class="kv"><span>Corpos rígidos na cena</span><b>${s.physics.bodies.length}</b></div><div class="kv"><span>Colisores de objetos</span><b>${[...s.physics.cols.values()].reduce((a, l) => a + l.length, 0)}</b></div><div class="kv"><span>Tiles sólidos</span><b>${s.map.solid.reduce((a, v) => a + v, 0)}</b></div>` : '<small>Entre em um jogo para ver os corpos.</small>';
    });
    b.append(info);
  }
  dbgToggles(list) {
    const w = h('div.dgrid');
    for (const [k, label] of list) w.append(toggle({ label: '🐞 ' + label, value: dbg[k], onChange: v => { dbg[k] = v; }, note: 'depuração: vale na hora' }));
    return w;
  }
  // ---- DAW ----
  stopDaw() { const a = this.app.audio; if (this.dawPlaying) { this.dawPlaying = false; a.onStep = null; this.app.resumeMusic(); } }
  sec_audio(b) {
    const A = this.app.audio;
    const songs = JSON.parse(JSON.stringify(nextValue('audio', 'songs') || DEFAULT_SONGS));
    let songId = this.dawSong || 'hub', track = this.dawTrack || 'lead';
    const save = () => { setPending('audio', 'songs', songs); if (this.dawPlaying) A.setSong(songId, songs[songId]); };
    const daw = h('div.daw');
    const head = h('div.dawhead');
    const grid = h('div.dawgrid');
    const side = h('div.dawside');
    const render = () => {
      this.dawSong = songId; this.dawTrack = track;
      const S = songs[songId];
      head.innerHTML = '';
      head.append(
        h('div.seg', Object.keys(songs).map(id => h('button' + (id === songId ? '.on' : ''), { on: { click: () => { songId = id; if (this.dawPlaying) A.setSong(id, songs[id]); render(); } } }, songs[id].name))),
        h('button.dbtn' + (this.dawPlaying ? '.on' : ''), { on: { click: () => { if (this.dawPlaying) this.stopDaw(); else { A.unlock(); this.dawPlaying = true; A.setSong(songId, S); A.playing = true; A.step = 0; if (A.ctx) A.next = A.ctx.currentTime + 0.05; A.onStep = st => { this.playhead = st; }; } render(); } } }, this.dawPlaying ? '■ Parar' : '▶ Tocar'),
        h('div.seg', [['lead', 'Melodia'], ['bass', 'Baixo'], ['drums', 'Bateria']].map(([id, l]) => h('button' + (id === track ? '.on' : ''), { on: { click: () => { track = id; render(); } } }, l))));
      grid.innerHTML = '';
      const rows = track === 'drums' ? DRUMS.map(d => [d, { kick: 'Bumbo', snare: 'Caixa', hat: 'Chimbal' }[d]]) : NOTE_NAMES.map((n, i) => [i, n]).reverse();
      for (const [key, label] of rows) {
        const row = h('div.drow', h('span.dlab', label));
        for (let s = 0; s < 16; s++) {
          const on = track === 'drums' ? S.drums[key][s] : S[track].notes[s] === key;
          row.append(h('button.dcell' + (on ? '.on' : '') + (s % 4 === 0 ? '.beat' : ''), {
            'data-s': s,
            on: { click: () => {
              if (track === 'drums') { S.drums[key][s] = !S.drums[key][s]; if (S.drums[key][s]) A.playNote(key, 0, S); }
              else { S[track].notes[s] = S[track].notes[s] === key ? null : key; if (S[track].notes[s] != null) A.playNote(track, key, S); }
              save(); render();
            } },
          }));
        }
        grid.append(row);
      }
      side.innerHTML = '';
      side.append(meter({ label: 'Andamento (BPM)', value: S.bpm, min: 60, max: 180, step: 1, onChange: v => { S.bpm = v; save(); } }));
      if (track !== 'drums') {
        side.append(h('div.meter', h('div.mhead', h('span.mlabel', 'Timbre')), h('div.seg', ['sine', 'triangle', 'square', 'sawtooth'].map(w => h('button' + (S[track].wave === w ? '.on' : ''), { on: { click: () => { S[track].wave = w; save(); render(); } } }, { sine: 'Seno', triangle: 'Triângulo', square: 'Quadrada', sawtooth: 'Serra' }[w])))));
        side.append(meter({ label: 'Volume da trilha', value: S[track].vol, min: 0, max: 1, step: 0.05, onChange: v => { S[track].vol = v; save(); } }));
      } else side.append(meter({ label: 'Volume da bateria', value: S.drums.vol, min: 0, max: 1, step: 0.05, onChange: v => { S.drums.vol = v; save(); } }));
      side.append(h('button.dbtn.ghost', { on: { click: () => { songs[songId] = JSON.parse(JSON.stringify(DEFAULT_SONGS[songId])); save(); render(); } } }, '↺ Música original'));
    };
    this.live.push(() => {
      if (!this.dawPlaying) return;
      for (const c of grid.querySelectorAll('.dcell')) c.classList.toggle('ph', +c.dataset.s === this.playhead);
    });
    render();
    daw.append(head, h('div.dawwrap', grid), side);
    b.append(h('div.dsub', '🎹 DAW — sequenciador de 16 passos (toque nas casas)'), daw);
    const sfx = h('div.sfxlist');
    for (const n of SFX_LIST) sfx.append(h('button.dbtn.ghost', { on: { click: () => { A.unlock(); A.play(n); } } }, '🔊 ' + n));
    sfx.append(h('button.dbtn.ghost', { on: { click: () => { A.unlock(); const l = this.app.game.save ? this.app.game.save.look : { voice: 'media', voicePitch: 1 }; A.speak('Olá, tudo bem com você?', l.voice, l.voicePitch); } } }, '🗣️ voz'));
    b.append(h('div.dsub', 'Sons do jogo'), sfx);
  }
  sec_input(b) {
    const g = this.app.gestures;
    const live = h('div.dcard');
    this.live.push(() => {
      const j = g.joy;
      live.innerHTML = `<div class="kv"><span>Último gesto</span><b>${esc(g.last)}</b></div><div class="kv"><span>Histórico</span><b>${esc(g.log.join(' · ') || '—')}</b></div><div class="kv"><span>Joystick</span><b>${j.active ? `ativo (${j.vx.toFixed(2)}, ${j.vy.toFixed(2)})` : 'parado'}</b></div><div class="kv"><span>Dedos na tela</span><b>${g.ptrs.size}</b></div>`;
    });
    b.append(h('div.dsub', 'Teste ao vivo (use a parte de cima da tela)'), live);
    b.append(h('div.dcard', h('small', 'Gestos: toque (rápido, sem mover) · segurar (parado por “tempo para segurar”) · deslizar (rápido e longo) · joystick (arrastar em qualquer lugar) · pinça (dois dedos). Teclado: WASD anda, Espaço toca, E segura, Q/Shift rola, +/− zoom.')));
  }
  sec_logica(b) {
    b.append(h('div.dcard', h('small', 'Regras: Teste 1 = pegar cristais · Teste 2 = derrotar Pompons · Teste 3 = derrotar o Javali-Rocha. O jogador só volta ao HUB quando o objetivo é cumprido. A barra da arma enche 1/N por toque e o golpe sai quando enche.')));
    const live = h('div.dcard');
    this.live.push(() => {
      const G = this.app.game, s = G.scene, p = G.player;
      live.innerHTML = s ? `<div class="kv"><span>Modo</span><b>${G.mode}</b></div>` + (p ? `<div class="kv"><span>Arma</span><b>${p.drawn ? 'empunhada' : 'guardada'} · barra ${(p.charge * 100 | 0)}%</b></div><div class="kv"><span>Vida</span><b>${p.hp}/${p.maxHp}</b></div>` : '') + (s.mission ? `<div class="kv"><span>Missão</span><b>${s.mission.name}: ${s.mission.count}/${s.mission.goal}${s.mission.done ? ' ✓' : ''}</b></div>` : '') : '<small>Fora do jogo.</small>';
    });
    b.append(live);
  }
  sec_cena(b) {
    b.append(this.dbgToggles([['grid', 'Destacar tiles sólidos (com colisores)']]));
    const tree = h('div.tree');
    const open = this.treeOpen || (this.treeOpen = { ent: true });
    const node = (id, label, kids, info) => {
      const has = kids && kids.length;
      const row = h('div.tnode', h('button.tg', { on: { click: () => { open[id] = !open[id]; draw(); } } }, has ? (open[id] ? '▾' : '▸') : '•'), h('span', label), info ? h('small', info) : null);
      const wrap = h('div', row);
      if (has && open[id]) wrap.append(h('div.tkids', kids));
      return wrap;
    };
    const draw = () => {
      const G = this.app.game, s = G.scene;
      tree.innerHTML = '';
      if (!s) { tree.append(h('small', 'Nenhuma cena carregada.')); return; }
      const byType = {};
      for (const p of s.map.props) (byType[p.type] = byType[p.type] || []).push(p);
      const ents = [];
      if (G.player) ents.push(node('pl', '🧍 Jogador', null, `(${G.player.x.toFixed(1)}, ${G.player.z.toFixed(1)}) vida ${G.player.hp}`));
      if (s.npc) ents.push(node('npc', '👵 NPC Nara', null, `(${s.npc.x.toFixed(1)}, ${s.npc.z.toFixed(1)})`));
      if (s.mobs.length) ents.push(node('mobs', `🐹 Mobs (${s.mobs.length})`, s.mobs.map(m => node(m.id, m.id, null, `${MOB_STATES[m.state].label} · vida ${m.hp} · (${m.x.toFixed(1)}, ${m.z.toFixed(1)})`))));
      if (s.boss) ents.push(node('boss', '🐗 Chefe', null, `${BOSS_STATES[s.boss.state].label} · vida ${Math.ceil(s.boss.hp)}/${s.boss.maxHp}`));
      if (s.crystals.length) ents.push(node('cry', `💎 Cristais (${s.crystals.filter(c => !c.taken).length})`));
      tree.append(node('root', `🌍 Cena: ${s.kind === 'hub' ? 'HUB' : 'Missão ' + (s.mission ? s.mission.name : '')}`, [
        node('map', `🗺️ Mapa ${s.map.w}×${s.map.h}`, [node('tex', '🟩 Chão', null, `textura ${s.map.tex.width}×${s.map.tex.height}px`)]),
        node('props', `🌳 Objetos (${s.map.props.length})`, Object.keys(byType).map(t => node('p_' + t, t, null, `${byType[t].length}`))),
        node('bodies', `🧱 Corpos rígidos (${s.physics.bodies.length})`, s.crates.length ? [node('crates', `📦 Caixas (${s.crates.length})`)] : null),
        node('ent', `👥 Entidades (${ents.length})`, ents),
        node('fx', `✨ Efeitos (${G.fx.length}) · avisos de golpe (${G.tele.length})`),
      ]));
    };
    open.root = open.root ?? true;
    draw();
    let t = 0; this.live.push(() => { if (++t % 4 === 0) draw(); });
    b.append(h('div.dsub', 'Hierarquia da cena (ao vivo)'), tree);
  }
  sec_sprites(b) {
    let name = this.spName || 'tree';
    const ov = () => ({ ...(nextValue('sprites', 'overrides') || {}) });
    const area = h('textarea.svgcode', { spellcheck: 'false' });
    const pv = h('div.svgpv');
    const colors = h('div.swatches');
    const sel = h('select.dsel', PROP_NAMES.map(n => h('option', { value: n, selected: n === name }, n)));
    const load = () => { this.spName = name; const o = ov(); area.value = o[name] || PROPS[name].svg; upd(); };
    const upd = () => {
      const p = PROPS[name];
      pv.innerHTML = `<svg viewBox="0 0 ${p.w} ${p.h}" xmlns="http://www.w3.org/2000/svg">${area.value}</svg>`;
      const found = [...new Set(area.value.match(/#[0-9a-fA-F]{6}\b/g) || [])];
      colors.innerHTML = '';
      for (const c of found) {
        const inp = h('input', { type: 'color', value: c });
        inp.addEventListener('input', () => { area.value = area.value.split(c).join(inp.value); upd(); });
        colors.append(h('label.colorpick', inp, h('small', c)));
      }
    };
    sel.addEventListener('change', () => { name = sel.value; load(); });
    area.addEventListener('input', () => { clearTimeout(this.svgT); this.svgT = setTimeout(upd, 200); });
    b.append(h('div.svged', h('div.svgleft', sel, pv, h('small', `${PROPS[name].w}×${PROPS[name].h} · altura no mundo ${PROPS[name].worldH}`)), h('div.svgright', area, h('div.dsub', 'Cores (toque para trocar)'), colors,
      h('div.dbtns',
        h('button.dbtn', { on: { click: () => { const o = ov(); o[name] = area.value; setPending('sprites', 'overrides', o); this.app.audio.play('pickup'); } } }, '💾 Salvar p/ próxima build'),
        h('button.dbtn.ghost', { on: { click: () => { CFG.sprites.overrides = { ...(CFG.sprites.overrides || {}), [name]: area.value }; this.app.audio.play('ui'); } } }, '👁 Ver no jogo'),
        h('button.dbtn.ghost', { on: { click: () => { const o = ov(); delete o[name]; setPending('sprites', 'overrides', Object.keys(o).length ? o : null); if (CFG.sprites.overrides) delete CFG.sprites.overrides[name]; load(); } } }, '↺ Original')))));
    b.append(h('div.dcard', h('small', 'Personagens, mobs e chefe são montados por código (partes em 3D projetadas nas 8 direções): veja src/art/character.js e src/art/creatures.js.')));
    load();
  }
  sec_animacao(b) {
    const cv = h('canvas.ikcv', { width: 520, height: 300 });
    const g = cv.getContext('2d');
    let tx = 330, ty = 140;
    const draw = () => {
      const A = CFG.animacao, sc = 420;
      const L1 = nextValue('animacao', 'upperArm') * sc, L2 = nextValue('animacao', 'foreArm') * sc;
      g.fillStyle = '#1e1b26'; g.fillRect(0, 0, 520, 300);
      g.strokeStyle = '#3a3548'; g.lineWidth = 1;
      for (let x = 0; x < 520; x += 26) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 300); g.stroke(); }
      for (let y = 0; y < 300; y += 26) { g.beginPath(); g.moveTo(0, y); g.lineTo(520, y); g.stroke(); }
      const sx = 170, sy = 110;
      g.strokeStyle = 'rgba(255,255,255,.2)'; g.beginPath(); g.arc(sx, sy, L1 + L2, 0, 7); g.stroke();
      let dx = tx - sx, dy = ty - sy, d = Math.hypot(dx, dy) || 1;
      const reach = (L1 + L2) * 0.999; let hx = tx, hy = ty;
      if (d > reach) { hx = sx + dx / d * reach; hy = sy + dy / d * reach; d = reach; }
      const a = Math.acos(Math.max(-1, Math.min(1, (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d)))), base = Math.atan2(hy - sy, hx - sx);
      const ex = sx + Math.cos(base + a) * L1, ey = sy + Math.sin(base + a) * L1;
      g.lineCap = 'round';
      g.strokeStyle = '#4f8fd8'; g.lineWidth = 16; g.beginPath(); g.moveTo(sx, sy); g.lineTo(ex, ey); g.stroke();
      g.strokeStyle = '#f6c79f'; g.beginPath(); g.moveTo(ex, ey); g.lineTo(hx, hy); g.stroke();
      for (const [x, y, c] of [[sx, sy, '#fff'], [ex, ey, '#ffd84a'], [hx, hy, '#f6c79f']]) { g.fillStyle = c; g.beginPath(); g.arc(x, y, 7, 0, 7); g.fill(); }
      g.strokeStyle = '#ff5a8a'; g.lineWidth = 2; g.beginPath(); g.arc(tx, ty, 12, 0, 7); g.stroke();
      g.fillStyle = '#ddd'; g.font = '13px system-ui';
      g.fillText(`ombro → cotovelo ${(a * 180 / Math.PI).toFixed(0)}°   ossos ${L1.toFixed(0)}px + ${L2.toFixed(0)}px`, 12, 286);
      g.fillText('arraste o alvo rosa', 12, 22);
    };
    const mv = e => { const r = cv.getBoundingClientRect(); tx = (e.clientX - r.left) / r.width * 520; ty = (e.clientY - r.top) / r.height * 300; draw(); };
    let drag = false;
    cv.addEventListener('pointerdown', e => { drag = true; mv(e); });
    cv.addEventListener('pointermove', e => drag && mv(e));
    cv.addEventListener('pointerup', () => (drag = false));
    this.live.push(draw);
    draw();
    b.append(h('div.dsub', '🦴 Cinemática inversa (braço de 2 ossos, igual ao do personagem)'), cv,
      h('div.dcard', h('small', 'Esqueleto: tronco/cabeça/pernas vêm do SVG; os dois braços são ossos resolvidos por IK a cada quadro, mirando a espada (carga e golpe) e o escudo. “Tempo de mistura” faz o blend entre a pose com a arma guardada e empunhada.')),
      h('div.dbtns', h('button.dbtn', { on: { click: () => { const G = this.app.game; if (G.player && G.mode === 'mission') { G.player.setDrawn(true); G.player.startSwing(G); } } } }, '⚔️ Testar golpe no jogo (missão)')));
  }
  sec_ia(b) {
    b.append(this.dbgToggles([['paths', 'Mostrar caminhos (A*)'], ['states', 'Mostrar estado acima de cada inimigo'], ['sight', 'Mostrar raio de visão']]));
    const diag = (title, states, getCur) => {
      const box = h('div.fsm');
      const draw = () => {
        const cur = getCur();
        box.innerHTML = '';
        for (const [id, s] of Object.entries(states)) box.append(h('div.fst' + (cur === id ? '.on' : ''), h('b', s.label), h('small', s.to.length ? '→ ' + s.to.map(t => states[t].label).join(', ') : 'fim')));
      };
      this.live.push(draw); draw();
      return h('div', h('div.dsub', title), box);
    };
    const G = () => this.app.game;
    b.append(diag('Máquina de estados: mob (o mais perto acende)', MOB_STATES, () => {
      const g = G(); if (!g.scene || !g.scene.mobs.length) return null;
      let best = null, bd = 1e9; for (const m of g.scene.mobs) { const d = Math.hypot(m.x - g.player.x, m.z - g.player.z); if (d < bd) { bd = d; best = m; } }
      return best && best.state;
    }));
    b.append(diag('Máquina de estados: chefe', BOSS_STATES, () => { const g = G(); return g.scene && g.scene.boss ? g.scene.boss.state : null; }));
    const pf = h('div.dcard');
    this.live.push(() => { const g = G(); pf.innerHTML = g.scene ? `<div class="kv"><span>A*: nós expandidos na última busca</span><b>${g.scene.path.lastExpanded}</b></div>` : ''; });
    b.append(pf);
  }
  sec_recursos(b) {
    const S = this.app.sprites;
    const info = h('div.dcard'), list = h('div.reslist');
    this.live.push(() => {
      info.innerHTML = `<div class="kv"><span>Sprites em cache</span><b>${S.map.size}</b></div><div class="kv"><span>Memória dos bitmaps</span><b>${(S.totalBytes() / 1048576).toFixed(1)} MB</b></div><div class="kv"><span>Carregando</span><b>${S.pending}</b></div><div class="kv"><span>Falhas</span><b>${S.failed}</b></div>` +
        (this.app.game.scene ? `<div class="kv"><span>Textura do chão</span><b>${this.app.game.scene.map.tex.width}×${this.app.game.scene.map.tex.height}px</b></div>` : '') +
        `<div class="kv"><span>Sons</span><b>${SFX_LIST.length} sintetizados (sem arquivos)</b></div>`;
    });
    const fill = () => {
      list.innerHTML = '';
      const groups = {};
      for (const e of S.map.values()) { const k = e.key.split(':')[0] + ':' + e.key.split(':')[1]; (groups[k] = groups[k] || []).push(e); }
      for (const k of Object.keys(groups).sort()) {
        const g = groups[k], e = g[0];
        list.append(h('div.res', e.canvas ? h('span.rthumb', e.canvas.cloneNode ? (() => { const c = document.createElement('canvas'); c.width = 40; c.height = 40; const x = c.getContext('2d'); const s = Math.min(40 / e.w, 40 / e.h); x.drawImage(e.canvas, (40 - e.w * s) / 2, (40 - e.h * s) / 2, e.w * s, e.h * s); return c; })() : '') : h('span.rthumb'), h('span', k), h('small', `${g.length} × ${e.w}×${e.h}px`)));
      }
    };
    fill();
    b.append(info, h('div.dbtns', h('button.dbtn.ghost', { on: { click: fill } }, '↻ Atualizar lista'), h('button.dbtn.ghost', { on: { click: () => { S.clear(); this.app.game.scene && this.app.game.preload(); setTimeout(fill, 400); } } }, '🗑 Limpar cache e recarregar')), h('div.dsub', 'Sprites carregados'), list);
  }
  sec_ui(b) {
    b.append(h('div.dcard', h('small', 'Menus são DOM (só aparecem quando precisam); a HUD do combate (joystick, barra da arma, dicas sobre objetos) é desenhada no canvas.')));
  }
  sec_loop(b) {
    const cv = h('canvas.graph', { width: 520, height: 110 });
    const g = cv.getContext('2d');
    const info = h('div.dcard');
    this.live.push(() => {
      const R = this.app.renderer;
      info.innerHTML = `<div class="kv"><span>FPS</span><b>${stats.fps}</b></div><div class="kv"><span>Lógica (update)</span><b>${stats.updMs.toFixed(2)} ms · ${stats.steps} passos</b></div><div class="kv"><span>Desenho (render)</span><b>${stats.renMs.toFixed(2)} ms</b></div><div class="kv"><span>Faixas do chão / itens desenhados</span><b>${R.stats.strips} / ${R.stats.sprites}</b></div><div class="kv"><span>Resolução do canvas</span><b>${R.W}×${R.H} (${R.dpr.toFixed(2)}×)</b></div>`;
      g.fillStyle = '#1e1b26'; g.fillRect(0, 0, 520, 110);
      const y16 = 110 - 16.7 * 2.5, y33 = 110 - 33.3 * 2.5;
      g.strokeStyle = '#3a3548'; g.beginPath(); g.moveTo(0, y16); g.lineTo(520, y16); g.moveTo(0, y33); g.lineTo(520, y33); g.stroke();
      g.fillStyle = '#888'; g.font = '11px system-ui'; g.fillText('16,7 ms (60 fps)', 4, y16 - 3); g.fillText('33 ms (30 fps)', 4, y33 - 3);
      const n = stats.hist.length, w = 520 / n;
      for (let i = 0; i < n; i++) { const v = stats.hist[(stats.hi + 1 + i) % n]; g.fillStyle = v > 34 ? '#e05a5a' : v > 18 ? '#f2c64a' : '#5ab870'; g.fillRect(i * w, 110 - Math.min(110, v * 2.5), w - 1, Math.min(110, v * 2.5)); }
    });
    const L = this.app.loop;
    b.append(h('div.dsub', 'Tempo de cada quadro'), cv, info,
      h('div.dbtns', h('button.dbtn', { on: { click: e => { L.setPaused(!L.paused); e.currentTarget.textContent = L.paused ? '▶ Continuar' : '⏸ Pausar lógica'; } } }, L.paused ? '▶ Continuar' : '⏸ Pausar lógica'), h('button.dbtn.ghost', { on: { click: () => L.step() } }, '⏭ Avançar 1 passo')),
      h('div.dcard', h('small', 'Ciclo: requestAnimationFrame → acumula o tempo → roda a lógica em passos fixos (1/passos por segundo, no máximo N por quadro) → desenha interpolando entre os passos. O limite de FPS pula quadros para poupar bateria.')));
  }
}
