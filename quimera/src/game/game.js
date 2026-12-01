// O jogo: monta as cenas (HUB e mapa de missão), liga os gestos às ações, roda o combate,
// as missões e as dicas de gesto, e desenha tudo a cada quadro.
import { CFG } from '../core/config.js';
import { clamp, lerp, angOf, angDiff, rng } from '../core/util.js';
import { HUB_MAP, MISSION_MAP, parseMap, paintGround, marginTrees, T } from '../world/maps.js';
import { Physics, makeBody } from '../world/physics.js';
import { PathFinder } from '../world/path.js';
import { Player } from '../entities/player.js';
import { Mob, MOB_STATES } from '../entities/mob.js';
import { Boss, BOSS_STATES } from '../entities/boss.js';
import { Npc } from '../entities/npc.js';
import { MISSIONS } from '../data/missions.js';
import { Saves } from './save.js';

export const dbg = { colliders: false, paths: false, states: false, sight: false, grid: false };
const tmp = { x: 0, y: 0, s: 0, d: 0 };

export class Game {
  constructor({ renderer, sprites, audio, gestures, ui }) {
    Object.assign(this, { renderer, sprites, audio, gestures, ui });
    this.scene = null; this.save = null; this.paused = true; this.mode = 'title';
    this.fx = []; this.tele = []; this.hitstop = 0; this.time = 0;
    this.hintKey = ''; this.bubble = null; this.saveT = 0;
    gestures.h = {
      onTap: (x, y) => this.onTap(x, y), onHold: () => this.onHold(), onHoldEnd: () => {},
      onSwipe: (dx, dy) => this.onSwipe(dx, dy), onPinch: k => this.onPinch(k),
    };
  }

  // ---------- cenas ----------
  buildScene(kind, missionId) {
    const rows = kind === 'hub' ? HUB_MAP : MISSION_MAP;
    const map = parseMap(rows, { name: kind, darkUnder: true });
    map.outer = kind === 'hub' ? T.dark : T.dark;
    map.flowers = kind === 'hub' ? CFG.cena.hubFlowers : 30;
    paintGround(map, kind === 'hub' ? 11 : 23);
    // pinheiros no meio da floresta fechada ficam mais espaçados (menos sprites para desenhar)
    map.props = map.props.filter(p => {
      if (p.type !== 'pine') return true;
      const tx = Math.floor(p.x), tz = Math.floor(p.z), sol = (x, z) => x < 0 || z < 0 || x >= map.w || z >= map.h || map.solid[z * map.w + x];
      const inner = sol(tx - 1, tz) && sol(tx + 1, tz) && sol(tx, tz - 1) && sol(tx, tz + 1) && sol(tx, tz + 2);
      return !inner || (tx + tz * 3) % 3 === 0;
    });
    map.props.push(...marginTrees(map));
    const scene = { kind, map, missionId, entities: [], mobs: [], crystals: [], crates: [], boss: null, npc: null, sky: kind === 'hub' ? ['#8fd3f4', '#e2f5fb'] : ['#7cc0e8', '#d8eef8'], clouds: true };
    scene.physics = new Physics(map);
    scene.path = new PathFinder(map);
    // props indexados por linha (z) para o recorte de visão
    const rowsIdx = new Map();
    for (const p of map.props) { const r = Math.floor(p.z); if (!rowsIdx.has(r)) rowsIdx.set(r, []); rowsIdx.get(r).push(p); }
    scene.propRows = rowsIdx;
    return scene;
  }

  start(save) {
    this.save = save;
    this.enterHub(true);
  }
  enterHub(first) {
    const s = this.buildScene('hub');
    const sp = s.map.spawns;
    this.setScene(s, sp.player);
    s.npc = new Npc(sp.npc.x, sp.npc.z);
    s.physics.add(s.npc.body);
    s.crates = sp.crates.map(c => { const b = makeBody(c.x, c.z, 0.42, CFG.fisica.crateMass); s.physics.add(b); return b; });
    this.audio.playSong('hub');
    this.ui.hud.setMission(null);
    this.mode = 'hub';
    if (!this.save.flags.hubTut && CFG.ui.tutorials) {
      this.save.flags.hubTut = true; Saves.update(this.save);
      this.ui.popups.show('hub', () => {});
    }
  }
  enterMission(id) {
    const m = MISSIONS[id];
    const s = this.buildScene('mission', id);
    const sp = s.map.spawns, R = rng(Date.now() & 0xffff);
    this.setScene(s, sp.player);
    const shuffle = a => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
    const mission = { id, type: m.type, name: m.name, count: 0, goal: 1, done: false, doneT: 0 };
    if (m.type === 'collect') {
      const spots = shuffle(sp.crystals).slice(0, CFG.cena.crystals);
      s.crystals = spots.map(p => ({ x: p.x, z: p.z, t: R() * 6, taken: false, takeT: 0 }));
      mission.goal = Math.min(CFG.logica.collectGoal, s.crystals.length);
    } else if (m.type === 'kill') {
      const spots = shuffle(sp.mobs).slice(0, CFG.cena.mobs);
      for (const p of spots) this.spawnMob(p.x, p.z);
      mission.goal = Math.min(CFG.logica.killGoal, spots.length);
    } else {
      s.boss = new Boss(sp.boss.x, sp.boss.z);
      s.physics.add(s.boss.body);
      mission.goal = 1;
    }
    s.mission = mission;
    this.audio.playSong('missao');
    this.mode = 'mission';
    this.updateMissionHud();
    if (!this.save.flags.missionTut && CFG.ui.tutorials) {
      this.save.flags.missionTut = true; Saves.update(this.save);
      this.ui.popups.show('missao', () => {});
    }
  }
  setScene(s, spawn) {
    this.scene = s; this.fx.length = 0; this.tele.length = 0;
    this.player = new Player(this.save.look, spawn.x, spawn.z);
    this.player.ang = Math.PI; // de costas para a câmera, olhando para o mapa
    this.player.hp = this.player.maxHp = CFG.logica.playerHp;
    s.physics.add(this.player.body);
    s.spawn = spawn;
    this.physics = s.physics; this.path = s.path;
    const cam = this.renderer.cam;
    cam.tx = spawn.x; cam.tz = spawn.z; cam.tOffX = cam.tOffY = 0; cam.extraZoom = 1; cam.snap();
    this.talking = false;
    this.paused = false;
    this.ui.hud.setHearts(this.player.hp, this.player.maxHp);
    if (CFG.recursos.preload) this.preload();
  }
  // pré-carrega os sprites da cena (8 direções × quadros)
  preload() {
    const S = this.sprites, look = this.save.look;
    for (let d = 0; d < 8; d++) {
      for (let f = 0; f < 3; f++) { S.char('player', look, d, f, 'back'); if (this.scene.kind === 'mission') S.char('player', look, d, f, 'none'); }
      if (this.scene.kind === 'hub') { S.char('npc', this.scene.npc ? this.scene.npc.look : look, d, 0, 'none', true); }
      if (this.scene.kind === 'mission') { for (let f = 0; f < 3; f++) S.mob(d, f); if (this.scene.mission && this.scene.mission.type === 'boss') for (let f = 0; f < 4; f++) S.boss(d, f); }
    }
    for (const n of ['tree', 'pine', 'bush', 'rock', 'stump', 'mushroom', 'crate', 'crystal', 'house', 'lamp', 'sign', 'board', 'portal']) S.prop(n);
  }

  // ---------- gestos ----------
  onTap() {
    if (this.paused || !this.scene) return;
    const p = this.player;
    if (this.talking) return;
    if (this.mode === 'mission') {
      if (p.drawn) { p.tapCharge(this); return; }
      const c = this.nearCrystal();
      if (c) this.collect(c);
      return;
    }
    if (this.mode === 'hub') {
      const t = this.hubTarget();
      if (t && t.kind === 'sign') { this.audio.play('ui'); this.ui.popups.message('Placa', 'Bem-vindo ao vilarejo Quimera! As missões ficam com a Nara, perto do quadro.'); }
      if (t && t.kind === 'board') { this.audio.play('ui'); this.ui.popups.message('Quadro de missões', 'Segure o toque perto da Nara para ver as missões da pasta Teste.'); }
    }
  }
  onHold() {
    if (this.paused || !this.scene || this.talking) return;
    const p = this.player;
    if (this.mode === 'hub') {
      const t = this.hubTarget();
      if (t && t.kind === 'npc') this.enterTalk();
      return;
    }
    if (this.mode === 'mission' && !p.dead && p.rollT < 0 && p.swingT < 0) {
      p.setDrawn(!p.drawn);
      this.audio.play(p.drawn ? 'draw' : 'sheathe');
    }
  }
  onSwipe(dx, dy) {
    if (this.paused || !this.scene || this.talking) return;
    if (this.mode === 'mission' && this.player.drawn) this.player.roll(dx, dy, this);
  }
  onPinch(k) {
    if (!this.scene || this.talking) return;
    const cam = this.renderer.cam;
    cam.userZoom = clamp(cam.userZoom * k, CFG.input.zoomMin, CFG.input.zoomMax);
  }

  // ---------- interação ----------
  hubTarget() {
    const p = this.player, s = this.scene;
    if (s.npc && Math.hypot(s.npc.x - p.x, s.npc.z - p.z) < 1.9) return { kind: 'npc', x: s.npc.x, z: s.npc.z, h: 1.9, obj: s.npc };
    for (const g of s.map.spawns.signs) if (Math.hypot(g.x - p.x, g.z - p.z) < 1.5) return { kind: 'sign', x: g.x, z: g.z, h: 1.3 };
    const b = s.map.spawns.board; if (b && Math.hypot(b.x - p.x, b.z - p.z) < 1.8) return { kind: 'board', x: b.x, z: b.z, h: 1.8 };
    return null;
  }
  nearCrystal() {
    const p = this.player; let best = null, bd = 1.4;
    for (const c of this.scene.crystals) if (!c.taken) { const d = Math.hypot(c.x - p.x, c.z - p.z); if (d < bd) { bd = d; best = c; } }
    return best;
  }
  collect(c) {
    c.taken = true; c.takeT = 0; this.audio.play('pickup');
    const m = this.scene.mission; m.count++; this.updateMissionHud(); this.checkMission();
  }
  enterTalk() {
    const s = this.scene, npc = s.npc, p = this.player, cam = this.renderer.cam;
    this.talking = true; p.lock = true; p.targetAlpha = 0.28;
    p.ang = angOf(npc.x - p.x, npc.z - p.z);
    npc.ang = angOf(p.x - npc.x, p.z - npc.z);
    cam.extraZoom = CFG.cena.talkZoom;
    cam.tOffX = this.renderer.W * 0.2; cam.tOffY = this.renderer.H * 0.06;
    this.audio.play('ui');
    npc.talking = 0.8; this.audio.speak('Olá, ' + this.save.name, npc.look.voice, npc.look.voicePitch);
    this.ui.talk.open(npc, this.save, {
      onMission: id => { this.exitTalk(); this.goMission(id); },
      onSay: line => { npc.talking = Math.min(3, line.length * 0.045); this.audio.speak(line, npc.look.voice, npc.look.voicePitch); },
      onClose: () => this.exitTalk(),
    });
  }
  exitTalk() {
    const cam = this.renderer.cam, p = this.player;
    this.talking = false; p.lock = false; p.targetAlpha = 1;
    cam.extraZoom = 1; cam.tOffX = 0; cam.tOffY = 0;
  }
  goMission(id) {
    this.audio.play('portal');
    this.paused = true;
    this.ui.fade(() => this.enterMission(id));
  }

  // ---------- combate ----------
  swordHit(p) {
    const L = CFG.logica, range = L.swordRange, half = L.swordArc * Math.PI / 360;
    const fx = Math.sin(p.swingAng), fz = Math.cos(p.swingAng);
    const inArc = (x, z, r = 0) => {
      const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz);
      if (d > range + r) return false;
      return d < 0.4 + r || Math.abs(angDiff(p.swingAng, angOf(dx, dz))) <= half;
    };
    let hit = false;
    for (const m of this.scene.mobs) if (!m.dead && inArc(m.x, m.z, m.body.r)) { m.damage(this, L.swordDmg, p.x, p.z); hit = true; this.fxSpark(m.x, 0.4, m.z); }
    const b = this.scene.boss;
    if (b && !b.dead && inArc(b.x, b.z, b.body.r)) { b.damage(this, L.swordDmg); hit = true; this.fxSpark(b.x - fx * 0.8, 1, b.z - fz * 0.8); }
    for (const c of this.scene.crates) if (inArc(c.x, c.z, c.r)) { this.physics.impulse(c, fx, fz, 14, 2); hit = true; }
    if (hit) { this.audio.play('hit'); this.hitstop = 0.06; this.renderer.cam.shake = Math.min(1, this.renderer.cam.shake + 0.35); }
  }
  spawnMob(x, z, summoned) {
    const m = new Mob(x, z);
    if (summoned) { m.set('chase'); this.fxPoof(x, z); }
    this.scene.mobs.push(m); this.physics.add(m.body);
    return m;
  }
  aliveMobs() { let n = 0; for (const m of this.scene.mobs) if (!m.dead) n++; return n; }
  fleePoints() {
    const s = this.scene.map.spawns;
    return [...s.crystals, ...s.mobs].filter(p => p.z < 26).concat(s.boss ? [s.boss] : []);
  }
  onMobKilled(m) {
    this.audio.play('kill'); this.fxPoof(m.x, m.z);
    const mi = this.scene.mission;
    if (mi && mi.type === 'kill') { mi.count++; this.updateMissionHud(); this.checkMission(); }
  }
  onBossKilled() {
    this.audio.play('kill'); this.renderer.cam.shake = 1;
    for (const m of this.scene.mobs) if (!m.dead) m.damage(this, 99, m.x, m.z);
    const mi = this.scene.mission; mi.count = 1; this.updateMissionHud(); this.checkMission();
  }
  updateMissionHud() {
    const m = this.scene.mission; if (!m) return;
    const what = m.type === 'collect' ? 'Cristais' : m.type === 'kill' ? 'Pompons' : 'Javali-Rocha';
    this.ui.hud.setMission(`${MISSIONS[m.id].icon} ${m.name} · ${what} ${Math.min(m.count, m.goal)}/${m.goal}`, m.count >= m.goal);
  }
  checkMission() {
    const m = this.scene.mission;
    if (!m || m.done || m.count < m.goal) return;
    m.done = true; m.doneT = 0;
    this.save.done[m.id] = true; Saves.update(this.save);
    this.audio.play('win');
    this.ui.hud.banner('Missão cumprida!', 'Voltando ao HUB…');
  }

  // ---------- efeitos ----------
  fxText(x, y, z, text, color) { if (text) this.fx.push({ k: 'text', x, y, z, text, color, t: 0, T: 0.9 }); }
  fxMark(e, text) { this.fx.push({ k: 'mark', e, text, t: 0, T: 0.7 }); }
  fxPoof(x, z) { for (let i = 0; i < 7; i++) { const a = i / 7 * 6.28; this.fx.push({ k: 'puff', x, z, y: 0.3, vx: Math.cos(a) * 1.6, vz: Math.sin(a) * 1.6, t: 0, T: 0.5 }); } }
  fxSpark(x, y, z) { for (let i = 0; i < 5; i++) { const a = Math.random() * 6.28; this.fx.push({ k: 'spark', x, y, z, vx: Math.cos(a) * 3, vz: Math.sin(a) * 3, vy: 2 + Math.random() * 2, t: 0, T: 0.3 }); } }
  fxRing(x, z, r) { this.fx.push({ k: 'ring', x, z, r, t: 0, T: 0.4 }); }
  addTele(t) { t.t = 0; this.tele.push(t); return t; }
  removeTele(t) { const i = this.tele.indexOf(t); if (i >= 0) this.tele.splice(i, 1); }

  // ---------- atualização ----------
  update(dt) {
    this.gestures.update();
    this.audio.tick();
    if (!this.scene || this.paused || this.devPause) return;
    this.time += dt;
    this.save.playSec += dt;
    this.saveT += dt; if (this.saveT > 30) { this.saveT = 0; Saves.update(this.save); }
    const cam = this.renderer.cam, p = this.player, s = this.scene;
    cam.update(dt);
    if (this.hitstop > 0) { this.hitstop -= dt; return; }
    // jogador
    p.update(dt, this, this.talking ? 0 : this.gestures.mx, this.talking ? 0 : this.gestures.my);
    if (s.npc) s.npc.update(dt, this);
    for (const m of s.mobs) m.update(dt, this);
    for (let i = s.mobs.length - 1; i >= 0; i--) if (s.mobs[i].remove) { this.physics.remove(s.mobs[i].body); s.mobs.splice(i, 1); }
    if (s.boss) s.boss.update(dt, this);
    this.physics.step(dt);
    for (const c of s.crystals) { c.t += dt; if (c.taken) c.takeT += dt; }
    for (const t of this.tele) t.t += dt;
    for (let i = this.fx.length - 1; i >= 0; i--) { const f = this.fx[i]; f.t += dt; if (f.vx != null) { f.x += f.vx * dt; f.z += f.vz * dt; if (f.vy != null) { f.y += f.vy * dt; f.vy -= 12 * dt; } } if (f.t >= f.T) this.fx.splice(i, 1); }
    if (!this.talking) { cam.tx = p.x; cam.tz = p.z; }
    else { cam.tx = s.npc.x; cam.tz = s.npc.z + 0.2; }
    this.ui.hud.setHearts(p.hp, p.maxHp);
    if (s.boss) this.ui.hud.setBoss(s.boss.dead ? null : s.boss.hp / s.boss.maxHp, s.boss.vulnerable); else this.ui.hud.setBoss(null);
    // morte → renasce no começo do mapa
    if (p.dead) {
      p.deadT = (p.deadT || 0) + dt;
      if (p.deadT > 1.2 && !this.reviving) {
        this.reviving = true;
        this.ui.fade(() => {
          this.reviving = false;
          p.dead = false; p.deadT = 0; p.hp = p.maxHp; p.charge = 0; p.stunT = 0;
          p.body.x = p.body.px = s.spawn.x; p.body.z = p.body.pz = s.spawn.z; p.body.vx = p.body.vz = 0;
          cam.tx = p.x; cam.tz = p.z; cam.snap();
        }, 'Você desmaiou… tente de novo!');
      }
    }
    // missão cumprida → volta ao HUB
    const mi = s.mission;
    if (mi && mi.done) {
      mi.doneT += dt;
      if (mi.doneT > CFG.logica.returnDelay && !this.returning) {
        this.returning = true;
        this.ui.fade(() => { this.returning = false; this.enterHub(); });
      }
    }
    this.updateHints();
  }

  updateHints() {
    const p = this.player, H = [], s = this.scene;
    let bubble = null;
    if (this.talking) H.push(['👆', 'Toque: escolher opção']);
    else if (this.mode === 'hub') {
      const t = this.hubTarget();
      H.push(['🕹️', 'Arraste: andar']);
      if (t && t.kind === 'npc') { H.push(['✋', 'Segure: falar com a Nara', 1]); bubble = { ...t, icon: '✋', text: 'Segure: falar' }; }
      else if (t) { H.push(['👆', t.kind === 'sign' ? 'Toque: ler placa' : 'Toque: ver quadro', 1]); bubble = { ...t, icon: '👆', text: t.kind === 'sign' ? 'Toque: ler' : 'Toque: ver' }; }
      else H.push(['🤏', 'Pinça: zoom']);
    } else if (this.mode === 'mission') {
      const c = this.nearCrystal();
      if (p.drawn) {
        H.push(['👆', `Toque: carregar golpe (${CFG.logica.tapsPerAttack}×)`], ['👉', 'Deslize: rolar'], ['✋', 'Segure: guardar']);
        if (c) bubble = { x: c.x, z: c.z, h: 1.1, icon: '✋', text: 'Guarde a arma para pegar' };
      } else {
        H.push(['🕹️', 'Arraste: andar'], ['✋', 'Segure: empunhar espada']);
        if (c) { H.push(['👆', 'Toque: pegar cristal', 1]); bubble = { x: c.x, z: c.z, h: 1.1, icon: '👆', text: 'Toque: pegar' }; }
      }
    }
    this.bubble = CFG.ui.worldHints ? bubble : null;
    const key = H.map(h => h.join('')).join('|');
    if (key !== this.hintKey) { this.hintKey = key; this.ui.hud.setHints(H); }
  }

  // ---------- desenho ----------
  render(alpha) {
    const R = this.renderer, ctx = R.ctx, s = this.scene;
    if (!s) { ctx.fillStyle = '#8fd3f4'; ctx.fillRect(0, 0, R.W, R.H); return; }
    const cam = R.cam;
    R.drawWorld(s);
    // decalques no chão: avisos de golpe do chefe
    for (const t of this.tele) {
      const k = clamp(t.t / t.T, 0, 1), pulse = 0.35 + 0.25 * Math.sin(t.t * 18);
      if (t.kind === 'circle') {
        R.groundEllipse(t.x, t.z, t.r, t.r, `rgba(230,60,50,${0.18 + 0.1 * k})`, `rgba(255,80,60,${pulse + 0.3})`, 3);
        R.groundEllipse(t.x, t.z, t.r * k, t.r * k, 'rgba(255,70,50,.35)');
      } else {
        const fx = Math.sin(t.ang), fz = Math.cos(t.ang), rx = Math.cos(t.ang), rz = -Math.sin(t.ang), w = t.w / 2;
        const pts = [t.x + rx * w, t.z + rz * w, t.x + rx * w + fx * t.len, t.z + rz * w + fz * t.len, t.x - rx * w + fx * t.len, t.z - rz * w + fz * t.len, t.x - rx * w, t.z - rz * w];
        R.groundPoly(pts, `rgba(230,60,50,${0.15 + 0.15 * k})`, `rgba(255,80,60,${pulse + 0.3})`, 3);
      }
    }
    for (const f of this.fx) if (f.k === 'ring') { const k = f.t / f.T; R.groundEllipse(f.x, f.z, f.r * (0.6 + k), f.r * (0.6 + k), null, `rgba(255,255,255,${1 - k})`, 4); }
    if (dbg.colliders || dbg.sight || dbg.grid) this.drawDebugGround();
    // lista de desenho
    R.begin();
    this.pushProps();
    for (const c of s.crates) R.sprite(this.sprites.prop('crate'), this.crateO(c, alpha));
    for (const c of s.crystals) {
      if (c.taken && c.takeT > 0.5) continue;
      const o = c._o || (c._o = {});
      o.x = c.x; o.z = c.z; o.y = 0.1 + Math.sin(c.t * 3) * 0.08 + (c.taken ? c.takeT * 2.5 : 0); o.alpha = c.taken ? 1 - c.takeT * 2 : 1;
      R.shadow(c.x, c.z, 0.25, 0.18);
      R.sprite(this.sprites.prop('crystal'), o);
    }
    if (s.npc) s.npc.draw(this);
    for (const m of s.mobs) m.draw(this, alpha);
    if (s.boss) s.boss.draw(this, alpha);
    this.player.draw(this, alpha);
    R.flush();
    this.drawFx();
    if (dbg.paths || dbg.states) this.drawDebugTop();
    this.drawBubble();
    this.drawOverlay();
  }
  crateO(c, a) { const o = c._o || (c._o = {}); o.x = lerp(c.px, c.x, a); o.z = lerp(c.pz, c.z, a); o.y = lerp(c.py, c.y, a); this.renderer.shadow(o.x, o.z, 0.45, 0.2); return o; }
  pushProps() {
    const R = this.renderer, cam = R.cam, s = this.scene, px = this.player.x, pz = this.player.z;
    const z0 = Math.floor(cam.z + R.horizonDz - 4), z1 = Math.ceil(cam.z + 16);
    for (let r = z0; r <= z1; r++) {
      const row = s.propRows.get(r); if (!row) continue;
      if (!cam.project(cam.x, 0, r + 0.5, tmp)) continue;
      const half = (R.W / 2 + Math.abs(cam.offX)) / tmp.s + 2.5;
      for (const p of row) {
        if (Math.abs(p.x - cam.x) > half) continue;
        const o = p._o || (p._o = { x: p.x, z: p.z, y: 0 });
        const dz = p.z - pz, dx = Math.abs(p.x - px);
        o.alpha = dz > 0.3 && dz < 4 && dx < 1.4 + dz * 0.3 ? CFG.cena.nearFade : dz > 2.5 ? Math.max(CFG.cena.nearFade, 1 - (dz - 2.5) * 0.3) : 1;
        R.sprite(this.sprites.prop(p.type), o);
      }
    }
  }
  drawFx() {
    const R = this.renderer, ctx = R.ctx, cam = R.cam, dpr = R.dpr;
    for (const f of this.fx) {
      const k = f.t / f.T;
      if (f.k === 'puff') { if (!cam.project(f.x, f.y + k * 0.4, f.z, tmp)) continue; ctx.fillStyle = `rgba(255,255,255,${0.8 * (1 - k)})`; ctx.beginPath(); ctx.arc(tmp.x, tmp.y, (0.12 + k * 0.15) * tmp.s, 0, 7); ctx.fill(); }
      else if (f.k === 'spark') { if (!cam.project(f.x, f.y, f.z, tmp)) continue; ctx.fillStyle = `rgba(255,230,120,${1 - k})`; ctx.fillRect(tmp.x - 3 * dpr, tmp.y - 3 * dpr, 6 * dpr, 6 * dpr); }
      else if (f.k === 'text' || f.k === 'mark') {
        const x = f.e ? f.e.x : f.x, z = f.e ? f.e.z : f.z, y = f.e ? 1.3 : f.y;
        if (!cam.project(x, y + k * 0.5, z, tmp)) continue;
        ctx.globalAlpha = 1 - k * k; ctx.font = `bold ${Math.round((f.k === 'mark' ? 26 : 18) * dpr * CFG.ui.fontScale)}px system-ui,sans-serif`; ctx.textAlign = 'center';
        ctx.lineWidth = 4 * dpr; ctx.strokeStyle = '#2b2735'; ctx.strokeText(f.text, tmp.x, tmp.y); ctx.fillStyle = f.color || '#ffd84a'; ctx.fillText(f.text, tmp.x, tmp.y);
        ctx.globalAlpha = 1;
      }
    }
  }
  // dica em cima do objeto interativo
  drawBubble() {
    const b = this.bubble; if (!b || this.talking) return;
    const R = this.renderer, ctx = R.ctx, dpr = R.dpr;
    if (!R.cam.project(b.x, b.h + 0.35 + Math.sin(this.time * 4) * 0.05, b.z, tmp)) return;
    const fs = Math.round(13 * dpr * CFG.ui.fontScale * CFG.ui.hudScale);
    ctx.font = `600 ${fs}px system-ui,sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const text = b.icon + ' ' + b.text, w = ctx.measureText(text).width + fs * 1.2, h = fs * 1.9;
    const x = tmp.x, y = tmp.y - h / 2;
    ctx.fillStyle = 'rgba(255,255,255,.95)'; ctx.strokeStyle = '#2b2735'; ctx.lineWidth = 2.5 * dpr;
    rrect(ctx, x - w / 2, y - h / 2, w, h, h / 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x - 6 * dpr, y + h / 2 - 1); ctx.lineTo(x, y + h / 2 + 7 * dpr); ctx.lineTo(x + 6 * dpr, y + h / 2 - 1); ctx.fill();
    ctx.fillStyle = '#2b2735'; ctx.fillText(text, x, y + 1);
    ctx.textBaseline = 'alphabetic';
  }
  // joystick, barra da arma e FPS
  drawOverlay() {
    const R = this.renderer, ctx = R.ctx, dpr = R.dpr, j = this.gestures.joy, sc = CFG.ui.hudScale;
    if (j.active && !this.talking) {
      const rad = CFG.input.joyRadius * dpr;
      ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.lineWidth = 3 * dpr;
      ctx.beginPath(); ctx.arc(j.bx * dpr, j.by * dpr, rad, 0, 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.beginPath(); ctx.arc((j.bx + j.kx) * dpr, (j.by + j.ky) * dpr, rad * 0.42, 0, 7); ctx.fill();
    }
    if (this.mode === 'mission' && !this.talking) {
      const p = this.player, n = CFG.logica.tapsPerAttack;
      const w = R.W * CFG.ui.barWidth, h = 16 * dpr * sc, x = (R.W - w) / 2, y = R.H - 46 * dpr * sc - (window.__safeBottom || 0) * dpr;
      ctx.globalAlpha = p.drawn ? 1 : 0.45;
      ctx.fillStyle = 'rgba(43,39,53,.75)'; rrect(ctx, x - 4 * dpr, y - 4 * dpr, w + 8 * dpr, h + 8 * dpr, 10 * dpr); ctx.fill();
      ctx.fillStyle = p.charge >= 0.999 || p.swingT >= 0 ? '#ffffff' : '#ffd84a';
      const fill = p.swingT >= 0 ? 1 - p.swingT / CFG.logica.swingTime : p.charge;
      if (fill > 0) { rrect(ctx, x, y, w * fill, h, 6 * dpr); ctx.fill(); }
      ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 2 * dpr;
      for (let i = 1; i < n; i++) { const xx = x + w * i / n; ctx.beginPath(); ctx.moveTo(xx, y); ctx.lineTo(xx, y + h); ctx.stroke(); }
      ctx.font = `700 ${Math.round(12 * dpr * sc * CFG.ui.fontScale)}px system-ui,sans-serif`; ctx.textAlign = 'center'; ctx.fillStyle = '#fff';
      ctx.fillText(p.drawn ? (p.stunT > 0 ? 'Atordoado!' : '⚔️ Espada') : '✋ Segure para empunhar', R.W / 2, y - 10 * dpr);
      ctx.globalAlpha = 1;
    }
    if (CFG.loop.showFps) {
      const st = this.statsRef;
      ctx.font = `600 ${12 * dpr}px monospace`; ctx.textAlign = 'left'; ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.fillRect(6 * dpr, R.H - 26 * dpr, 150 * dpr, 20 * dpr);
      ctx.fillStyle = '#fff'; ctx.fillText(`${st ? st.fps : 0} fps · ${R.stats.sprites} spr · ${R.stats.strips} faixas`, 10 * dpr, R.H - 11 * dpr);
    }
  }
  drawDebugGround() {
    const R = this.renderer, s = this.scene;
    if (dbg.colliders || dbg.grid) {
      for (const b of this.physics.bodies) R.groundEllipse(b.x, b.z, b.r, b.r, null, '#ff3df0', 2);
      const cam = R.cam;
      for (let z = Math.floor(cam.z - 10); z < cam.z + 8; z++) for (let x = Math.floor(cam.x - 7); x < cam.x + 7; x++) {
        if (x < 0 || z < 0 || x >= s.map.w || z >= s.map.h || !s.map.solid[z * s.map.w + x]) continue;
        R.groundPoly([x, z, x + 1, z, x + 1, z + 1, x, z + 1], 'rgba(255,61,240,.15)', 'rgba(255,61,240,.6)', 1);
      }
      for (const row of s.propRows.values()) for (const p of row) if (p.r > 0 && Math.abs(p.z - cam.z) < 10 && Math.abs(p.x - cam.x) < 8) R.groundEllipse(p.x, p.z, p.r, p.r, null, '#3dd8ff', 2);
    }
    if (dbg.sight) for (const m of s.mobs) R.groundEllipse(m.x, m.z, CFG.ia.sight, CFG.ia.sight, 'rgba(255,220,0,.06)', 'rgba(255,200,0,.5)', 1.5);
  }
  drawDebugTop() {
    const R = this.renderer, ctx = R.ctx, cam = R.cam, dpr = R.dpr, s = this.scene;
    const ents = [...s.mobs, ...(s.boss ? [s.boss] : [])];
    for (const m of ents) {
      if (dbg.paths && m.path && m.path.length) {
        ctx.strokeStyle = '#3dd8ff'; ctx.lineWidth = 2 * dpr; ctx.beginPath();
        cam.project(m.x, 0.05, m.z, tmp); ctx.moveTo(tmp.x, tmp.y);
        for (const w of m.path) { cam.project(w.x, 0.05, w.z, tmp); ctx.lineTo(tmp.x, tmp.y); }
        ctx.stroke();
      }
      if (dbg.states && cam.project(m.x, m === s.boss ? 3 : 1.2, m.z, tmp)) {
        const label = (m === s.boss ? BOSS_STATES : MOB_STATES)[m.state].label;
        ctx.font = `600 ${11 * dpr}px system-ui`; ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(0,0,0,.6)';
        const w = ctx.measureText(label).width + 8 * dpr; ctx.fillRect(tmp.x - w / 2, tmp.y - 12 * dpr, w, 16 * dpr);
        ctx.fillStyle = '#fff'; ctx.fillText(label, tmp.x, tmp.y);
      }
    }
  }
}

export function rrect(ctx, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
