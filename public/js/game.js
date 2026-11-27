// Núcleo do jogo: cena, laço principal, câmera, cômodos, construção, rede e salvamento.
import * as THREE from 'three';
import { curveUniforms, pickGround, bendPoint } from './curve.js';
import { WorldView } from './renderer.js';
import { Avatar, PlayerController } from './avatar.js';
import { Input } from './input.js';
import { Net } from './net.js';
import { settings, onSettings, setSetting } from './settings.js';
import { saveGame } from './storage.js';
import { NpcManager, Pickups, Projectiles } from './npc.js';
import { InkLayer } from './ink.js';
import { Inventory, ITEMS, weaponSvg } from './items.js';
import { loadLook, saveLook, normalizeLook } from './character.js';
import { applyOp, createDefaultWorld, normalizeWorld, makeId, canPlace, portalPoint, footprint, portalRoomOps, clone, objCenter, testRoomOps } from '/shared/world.js';

export class Game extends EventTarget {
  constructor(canvas) {
    super();
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(45, 1, 0.1, 400);
    this.hemi = new THREE.HemisphereLight(0xffffff, 0xb8a888, 2.1);
    this.scene.add(this.hemi);
    const sun = this.sun = new THREE.DirectionalLight(0xfff2dc, 1.2);
    sun.position.set(-0.5, 1, 0.7);
    this.scene.add(sun);
    this.scene.fog = new THREE.Fog(0xa9d8e6, 22, 55);

    this.view = new WorldView(this.scene);
    this.input = new Input(canvas);
    this.net = new Net();
    this.ctrl = new PlayerController();
    this.labels = document.getElementById('labels');
    this.player = null;
    this.remotes = new Map();

    this.world = null; this.roomId = 'main';
    this.mode = null; this.slot = null; this.dirty = false;
    this.camYaw = 0; this.zoom = 1; this.talkZoomCur = 1; // câmera fixa (sem giro)
    this.lock = null; this.goal = null; this.talk = null;
    this.camFocus = new THREE.Vector3();
    this.camTarget = new THREE.Vector3();
    this.running = false;
    this.portalArmed = true;
    this.build = { active: false, tool: 'place', entry: 'grass', brush: 1, flip: false };
    this.hover = null;
    this.lastNet = 0; this.lastSave = performance.now();
    this.look = loadLook();
    this.inv = new Inventory();
    this.hp = settings.playerMaxHp; this.invulnT = 0; this.atkCd = 0; this.dead = false;
    this.stats = {};
    this.npcs = new NpcManager(this);
    this.pickups = new Pickups(this);
    this.projectiles = new Projectiles(this);
    this.objHitCd = new Map();
    this.ink = new InkLayer(this.scene);
    this.debugInk = new InkLayer(this.scene);
    this.fps = { frames: 0, t: 0, el: document.getElementById('fps') };
    this.floaters = [];
    this.stamina = settings.staminaMax; this.staminaWait = 0; this.exhausted = false;
    this.container = null;
    this.focus = null; this.focusKey = null; this.lockCand = null; this.tapNow = null;

    addEventListener('resize', () => this.resize());
    onSettings(k => this.onSetting(k));
    this.bindPointer();
    this.bindNet();
    this.resize();
    this.clock = new THREE.Clock();
    this.renderer.setAnimationLoop(() => this.frame());
  }

  emit(type, detail) { this.dispatchEvent(new CustomEvent(type, { detail })); }
  toast(msg) { this.emit('toast', msg); }

  // ---------------- início / término ----------------
  async startLocal(slot, data) {
    this.stopOnline();
    this.mode = 'local'; this.slot = slot;
    const world = data?.world ? normalizeWorld(data.world) : createDefaultWorld(Math.floor(Math.random() * 1e9));
    await this.loadWorld(world, data?.player);
    this.dirty = !data;
    if (!data) this.save();
  }

  async startOnline(host) {
    const m = await this.net.connect(host, { name: settings.playerName, look: this.effectiveLook() });
    this.mode = 'online'; this.slot = null;
    for (const r of this.remotes.values()) r.av.dispose();
    this.remotes.clear();
    await this.loadWorld(normalizeWorld(m.world), null);
    for (const p of m.players) this.addRemote(p);
    this.toast(`Conectado a ${host || location.host} (${m.players.length + 1} jogadores)`);
  }

  stopOnline() {
    if (this.net.online) this.net.close();
    for (const r of this.remotes.values()) r.av.dispose();
    this.remotes.clear();
  }

  async loadWorld(world, playerState) {
    this.world = world;
    await this.view.setWorld(world);
    if (!this.player) this.player = new Avatar(this.scene, { name: settings.playerName, look: this.effectiveLook(), labels: this.labels });
    this.pickups.clear();
    this.inv = new Inventory(playerState?.inv || { slots: [{ id: 'sword_wood', n: 1 }, { id: 'fruit', n: 2 }], weapon: 'sword_wood' });
    this.hp = Math.min(settings.playerMaxHp, playerState?.hp ?? settings.playerMaxHp);
    this.stats = playerState?.stats || {};
    this.player.setProfile(settings.playerName, this.effectiveLook());
    this.updateWeapon();
    this.stamina = settings.staminaMax;
    this.emit('hp'); this.emit('inventory'); this.emit('stamina');
    const room = playerState && world.rooms[playerState.room] ? playerState.room : 'main';
    const r = world.rooms[room];
    await this.enterRoom(room, playerState?.x ?? r.spawn.x, playerState?.z ?? r.spawn.z, true);
    if (playerState?.rot != null) this.player.rot = playerState.rot;
    this.running = true;
    this.emit('world');
  }

  // ---------------- cômodos ----------------
  async enterRoom(roomId, x, z, instant = false) {
    if (!this.world.rooms[roomId]) { this.toast('Esse cômodo não existe mais.'); return; }
    this.emit('fade', true);
    if (!instant) await sleep(180);
    this.roomId = roomId;
    await this.view.setRoom(roomId);
    const r = this.view.room;
    this.npcs.setRoom(r);
    this.setLock(null); if (this.talk) this.endTalk();
    this.projectiles?.clear();
    this.closeContainer();
    this.player.x = clamp(x, 0.3, r.w - 0.3); this.player.z = clamp(z, 0.3, r.h - 0.3);
    this.ctrl.vx = this.ctrl.vz = 0;
    this.portalArmed = false;
    this.camTarget.set(this.player.x, 0, this.player.z);
    this.view.setGrid(this.build.active && settings.showGrid);
    this.applyLook();
    this.updateRemoteVisibility();
    this.emit('room', r);
    this.emit('fade', false);
    this.sendState(true);
  }

  get room() { return this.world?.rooms[this.roomId]; }

  // aparência por tipo de cômodo: área externa, interior ou caverna (cada um com suas configurações)
  applyLook() {
    const r = this.room;
    const kind = r?.kind || (r?.outdoor ? 'outdoor' : 'indoor');
    const far = settings.fogFar;
    let bg, fogNear, fogFar, curve, light = 1;
    if (kind === 'test') { bg = settings.testBg; fogNear = 200; fogFar = 400; curve = settings.curveTest / 100; light = 1.05; }
    else if (kind === 'cave') { bg = settings.caveBg; fogNear = settings.caveFog * 0.35; fogFar = settings.caveFog; curve = settings.curveCave / 100; light = settings.caveLight / 100; }
    else if (kind === 'indoor') { bg = settings.indoorBg; fogNear = far * 2; fogFar = far * 3; curve = settings.curveIndoor / 100; }
    else { bg = settings.skyColor; fogNear = far * 0.45; fogFar = far; curve = 1; }
    const sky = new THREE.Color(bg);
    this.scene.background = sky;
    this.scene.fog.color.copy(sky);
    this.scene.fog.near = fogNear; this.scene.fog.far = fogFar;
    curveUniforms.uCurveKz.value = settings.curveForward * curve;
    curveUniforms.uCurveKx.value = settings.curveSide * curve;
    this.hemi.intensity = 2.1 * light; this.sun.intensity = 1.2 * light;
    this.camera.fov = settings.camFov;
    this.camera.updateProjectionMatrix();
  }

  camDistanceFor(room) {
    const kind = room?.kind || (room?.outdoor ? 'outdoor' : 'indoor');
    return kind === 'test' ? settings.camTestDistance : kind === 'cave' ? settings.camCaveDistance : kind === 'indoor' ? settings.camIndoorDistance : settings.camDistance;
  }

  onSetting(k) {
    this.applyLook();
    this.input.layout(); // divisória/joystick sempre refletem as configurações
    if (k === 'renderScale' || k === '*') this.resize();
    if (k === 'spriteRes' || k === 'shadows' || k === '*') this.world && this.view.refreshTileset();
    if (k === 'showGrid') this.view.setGrid(this.build.active && settings.showGrid);
    if (k.startsWith?.('joystick') || k === '*') this.input.layoutJoystick();
    if ((k === 'playerName' || k === '*') && this.player) this.setLook(this.look);
    if (k === 'playerMaxHp') { this.hp = Math.min(this.hp, settings.playerMaxHp); this.emit('hp'); }
  }

  resize() {
    const w = innerWidth, h = innerHeight;
    this.renderer.setPixelRatio(Math.min(2, devicePixelRatio) * settings.renderScale);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  // ---------------- operações (edição do mundo) ----------------
  async doOps(ops, { local = true } = {}) {
    const applied = [];
    for (const op of ops) if (applyOp(this.world, op)) applied.push(op);
    if (!applied.length) return false;
    if (local && this.mode === 'online') this.net.send({ type: 'op', ops: applied });
    this.dirty = true;
    await this.reflectOps(applied);
    return true;
  }

  async reflectOps(ops) {
    let rebuildTs = false, rebuildRoom = false, ground = false;
    for (const op of ops) {
      switch (op.type) {
        case 'ground': if (op.room === this.roomId) ground = true; break;
        case 'place': if (op.room === this.roomId) this.view.addObj(this.room.objects[op.obj.id] || op.obj); break;
        case 'remove': if (op.room === this.roomId) this.view.removeObj(op.id); break;
        case 'updateObj': if (op.room === this.roomId && this.room.objects[op.id]) this.view.updateObj(this.room.objects[op.id]); break;
        case 'roomUpdate': if (op.id === this.roomId) rebuildRoom = true; break;
        case 'roomDelete': if (op.id === this.roomId) { const r = this.world.rooms.main; await this.enterRoom('main', r.spawn.x, r.spawn.z); } break;
        case 'tileAdd': case 'tileRemove': case 'tilesetReplace': case 'sheetAdd': rebuildTs = true; break;
        case 'worldReplace': await this.view.setWorld(this.world); { const r = this.world.rooms.main; await this.enterRoom('main', r.spawn.x, r.spawn.z, true); } break;
      }
    }
    if (ops.some(op => op.type.startsWith('npc') && op.room === this.roomId)) this.npcs.refresh(this.room);
    if (rebuildTs) { await this.view.refreshTileset(); this.npcs.setRoom(this.room); }
    else if (rebuildRoom) { await this.view.buildRoom(); this.applyLook(); }
    else if (ground) {
      this.view.rebuildGround();
      for (const g of this.view.objMeshes.values()) g.position.y = this.view.heightAt(g.position.x, g.position.z);
      if (this.view.gridVisible) this.view.setGrid(true);
    }
    this.emit('ops', ops);
  }

  // cria um cômodo novo ligado a um portal recém-colocado (ou existente)
  async createRoomForPortal(portalObj, opts) {
    if (this.room.objects[portalObj.id]) await this.doOps([{ type: 'remove', room: this.roomId, id: portalObj.id }]);
    const ops = portalRoomOps(this.world, this.roomId, portalObj, opts);
    await this.doOps(ops);
    return ops[0].room;
  }

  async linkPortal(objId, roomId) {
    const r = this.world.rooms[roomId];
    if (!r) return;
    await this.doOps([{ type: 'updateObj', room: this.roomId, id: objId, patch: { link: { room: roomId, x: r.spawn.x, z: r.spawn.z } } }]);
  }

  async createRoom(opts) {
    // cria cômodo solto (sem porta) — pode ser ligado depois a uma porta
    const fake = { id: makeId('o'), t: 'door', x: 0, z: 0 };
    const ops = portalRoomOps(this.world, this.roomId, fake, opts).slice(0, 1);
    // capacho de saída leva de volta ao ponto atual
    const room = ops[0].room;
    for (const o of Object.values(room.objects)) if (o.t === 'exitmat') o.link = { room: this.roomId, x: this.player.x, z: this.player.z };
    await this.doOps(ops);
    return room;
  }

  // ---------------- salvamento ----------------
  snapshot() {
    return { world: this.world, player: { room: this.roomId, x: this.player.x, z: this.player.z, rot: this.player.rot, inv: this.inv.toJSON(), hp: this.hp, stats: this.stats }, savedAt: Date.now() };
  }
  save() {
    if (!this.world) return;
    if (this.mode === 'online') { this.net.send({ type: 'save' }); this.dirty = false; return; }
    try {
      const size = saveGame(this.slot, this.snapshot());
      this.dirty = false; this.lastSave = performance.now();
      this.emit('saved', size);
    } catch (e) {
      this.toast('Erro ao salvar: ' + e.message);
    }
  }

  // ---------------- rede ----------------
  bindNet() {
    const n = this.net;
    n.on('join', m => { this.addRemote(m); this.toast(`${m.name} entrou`); this.emit('players'); });
    n.on('leave', m => { const r = this.remotes.get(m.id); if (r) { this.toast(`${r.av.name} saiu`); r.av.dispose(); this.remotes.delete(m.id); } this.emit('players'); });
    n.on('state', m => {
      const r = this.remotes.get(m.id);
      if (!r) return;
      const first = !r.st;
      r.st = m.st;
      if (first || m.st.room !== r.room || Math.hypot(m.st.x - r.av.x, m.st.z - r.av.z) > 5) { r.av.x = m.st.x; r.av.z = m.st.z; }
      r.room = m.st.room;
      r.av.setVisible(r.room === this.roomId);
    });
    n.on('profile', m => { const r = this.remotes.get(m.id); if (r) r.av.setProfile(m.name, m.look); this.emit('players'); });
    n.on('op', m => this.doOps(m.ops, { local: false }).then(() => { this.dirty = false; }));
    n.on('sync', async m => {
      this.world = normalizeWorld(m.world);
      await this.view.setWorld(this.world);
      await this.view.setRoom(this.world.rooms[this.roomId] ? this.roomId : 'main');
      this.emit('world');
    });
    n.on('chat', m => this.emit('chat', m));
    n.on('saved', () => this.emit('saved', 0));
    n.on('disconnect', () => {
      this.toast('Desconectado do servidor. Continuando offline.');
      for (const r of this.remotes.values()) r.av.dispose();
      this.remotes.clear();
      this.mode = 'local'; this.slot = 'lan-' + Date.now().toString(36);
      this.emit('players'); this.emit('world');
    });
  }

  addRemote(p) {
    if (p.id === this.net.id || this.remotes.has(p.id)) return;
    const av = new Avatar(this.scene, { name: p.name, look: p.look, labels: this.labels });
    const r = { av, st: null, room: null };
    this.remotes.set(p.id, r);
    if (p.st) { r.st = p.st; av.x = p.st.x; av.z = p.st.z; r.room = p.st.room; }
    av.setVisible(r.room === this.roomId);
  }

  updateRemoteVisibility() { for (const r of this.remotes.values()) r.av.setVisible(r.room === this.roomId); }

  sendState(force) {
    if (this.mode !== 'online' || !this.player) return;
    const now = performance.now();
    if (!force && now - this.lastNet < 1000 / settings.netRate) return;
    this.lastNet = now;
    const p = this.player;
    this.net.send({ type: 'state', st: { room: this.roomId, x: +p.x.toFixed(3), z: +p.z.toFixed(3), rot: +p.rot.toFixed(3), sp: +p.speed.toFixed(2) } });
  }

  sendChat(text) {
    if (this.mode === 'online') this.net.send({ type: 'chat', text });
    else this.emit('chat', { name: settings.playerName, text });
  }

  // ---------------- construção ----------------
  setBuild(on) {
    this.build.active = on;
    this.input.setBuildMode(on);
    this.view.setGrid(on && settings.showGrid);
    if (!on) this.view.showCursor(null);
    this.emit('build', on);
  }

  bindPointer() {
    const c = this.canvas, inp = this.input;
    let painting = false, lastCell = null;
    const ok = () => this.running && this.player;
    // zona de baixo: toque rápido = ataque
    inp.on('attackTap', e => { if (!ok()) return; if (this.talk) return this.advanceTalk(); this.attackTap(); });
    // zona de cima: interagir / travar mira
    inp.on('interactTap', e => { if (!ok()) return; if (this.talk) return this.advanceTalk(); this.interactTap(e); });
    // gestos do inventário (parte de cima)
    inp.on('invOpen', () => { if (ok() && !this.talk) this.emit('panel', { open: 'inv' }); });
    inp.on('panelStep', a => this.emit('panel', { step: a.d, side: a.side }));
    inp.on('panelTap', a => this.emit('panel', { tap: a.side }));
    inp.on('panelSwipe', a => this.emit('panel', { swipe: a.dir }));
    inp.on('contStep', d => this.emit('container', { step: d }));
    inp.on('contTap', () => this.emit('container', { tap: true }));
    inp.on('contSide', d => this.emit('container', { side: d }));
    inp.on('swipeV', d => { if (ok() && !this.talk) this.swipeV(d); });
    // construção
    const paint = (e, click) => {
      const cell = this.cellAt(e);
      this.updateHover(cell);
      if (!cell || cell.key === lastCell) return;
      lastCell = cell.key;
      const e2 = this.view.ts.get(this.build.entry);
      if (click || this.build.tool === 'erase' || (this.build.tool === 'place' && (e2?.cat === 'ground' || e2?.cat === 'object'))) this.applyTool(cell, click);
    };
    inp.on('buildDown', e => { if (!ok()) return; painting = true; lastCell = null; paint(e, true); });
    inp.on('buildMove', e => { if (painting) paint(e, false); });
    inp.on('buildUp', () => { painting = false; });
    inp.on('buildTap', e => { if (!ok()) return; lastCell = null; paint(e, true); });
    inp.on('hover', e => { if (this.build.active && !painting) this.updateHover(this.cellAt(e)); });
    c.addEventListener('pointerleave', () => this.view.showCursor(null));
    c.addEventListener('wheel', e => {
      e.preventDefault();
      this.zoom = clamp(this.zoom * (e.deltaY > 0 ? 1.1 : 0.9), 0.35, 3);
    }, { passive: false });
  }

  cellAt(e) {
    const r = this.canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    const ray = new THREE.Raycaster();
    ray.setFromCamera(ndc, this.camera);
    const p = pickGround(ray.ray, (x, z) => this.view.heightAt(x, z));
    if (!p) return null;
    const x = Math.floor(p.x), z = Math.floor(p.z);
    const room = this.room;
    if (x < 0 || z < 0 || x >= room.w || z >= room.h) return null;
    return { x, z, key: x + ',' + z, px: p.x, pz: p.z };
  }

  updateHover(cell) {
    this.hover = cell;
    if (!cell) return this.view.showCursor(null);
    const e = this.view.ts.get(this.build.entry);
    const b = this.build;
    if (b.tool === 'place' && e && e.cat !== 'ground' && e.cat !== 'wall') {
      const { fw, fd } = footprint(e);
      const ok = canPlace(this.room, { id: '_', t: e.id, x: cell.x, z: cell.z }, this.view.ts, this.view.occ);
      this.view.showCursor(cell.x, cell.z, fw, fd, ok);
    } else if (b.tool === 'place' && e?.cat === 'ground') {
      const s = b.brush, o = Math.floor((s - 1) / 2);
      this.view.showCursor(cell.x - o, cell.z - o + s - 1, s, s, true);
    } else {
      const id = this.view.occ.get(cell.key);
      this.view.showCursor(cell.x, cell.z, 1, 1, b.tool !== 'erase' || !!id);
    }
  }

  async applyTool(cell, isClick) {
    const b = this.build, room = this.room;
    const e = this.view.ts.get(b.entry);
    if (b.tool === 'pick') {
      const id = this.view.occ.get(cell.key);
      const o = id && room.objects[id];
      this.build.entry = o ? o.t : room.ground[cell.z * room.w + cell.x];
      this.build.tool = 'place';
      this.emit('buildchange');
      return;
    }
    if (b.tool === 'erase') {
      const id = this.view.occ.get(cell.key);
      if (id) {
        const o = room.objects[id];
        if (o?.t === 'exitmat' && !room.outdoor && Object.values(room.objects).filter(x => x.t === 'exitmat').length <= 1) {
          if (isClick) this.toast('Esta é a única saída do cômodo — não pode ser removida.');
          return;
        }
        await this.doOps([{ type: 'remove', room: this.roomId, id }]);
      }
      return;
    }
    if (b.tool === 'link') {
      const id = this.view.occ.get(cell.key);
      const o = id && room.objects[id];
      const oe = o && this.view.ts.get(o.t);
      if (o && oe?.cat === 'portal') this.emit('portaledit', o);
      else if (isClick) this.toast('Clique em um portal (casa, porta, capacho...)');
      return;
    }
    if (!e) return;
    if (e.cat === 'ground') {
      const s = b.brush, o = Math.floor((s - 1) / 2), cells = [];
      for (let dz = 0; dz < s; dz++) for (let dx = 0; dx < s; dx++) cells.push([cell.x - o + dx, cell.z - o + dz, e.id]);
      await this.doOps([{ type: 'ground', room: this.roomId, cells }]);
    } else if (e.cat === 'wall') {
      if (!room.outdoor) await this.doOps([{ type: 'roomUpdate', id: this.roomId, patch: { wall: e.id } }]);
      else if (isClick) this.toast('Paredes só existem em interiores.');
    } else {
      const obj = { id: makeId('o'), t: e.id, x: cell.x, z: cell.z };
      if (b.flip) obj.flip = true;
      if (!canPlace(room, obj, this.view.ts, this.view.occ)) return;
      await this.doOps([{ type: 'place', room: this.roomId, obj }]);
      if (e.cat === 'portal') this.emit('portalplaced', this.room.objects[obj.id]);
    }
    this.updateHover(cell);
  }

  // ---------------- laço principal ----------------
  frame() {
    const dt = Math.min(0.05, this.clock.getDelta());
    if (!this.running || !this.player) { this.renderer.render(this.scene, this.camera); return; }
    const inp = this.input;

    let move = inp.getMove();
    if (this.talk) move = { x: 0, y: 0, mag: 0, run: false };
    if (this.lockTarget()) move.mag *= settings.lockStrafe / 100;
    this.ctrl.step(this.player, dt, move, this.camYaw, this.view);
    this.updateLock(move);
    this.player.update(dt, this.camYaw, (x, z) => this.view.heightAt(x, z));
    this.checkPortals();
    this.updateFocus();
    this.checkContainerRange();
    this.combatFrame(dt);
    if (this.input.enabled) { this.npcs.update(dt); this.projectiles.update(dt); }
    this.updateBossBar();
    this.pickups.update(dt);

    // remotos com interpolação
    for (const r of this.remotes.values()) {
      if (!r.st || r.room !== this.roomId) continue;
      const k = 1 - Math.exp(-12 * dt);
      const ox = r.av.x, oz = r.av.z;
      r.av.x += (r.st.x - r.av.x) * k; r.av.z += (r.st.z - r.av.z) * k;
      let d = r.st.rot - r.av.rot; d = Math.atan2(Math.sin(d), Math.cos(d));
      r.av.rot += d * k;
      r.av.speed = Math.max(r.st.sp || 0, Math.hypot(r.av.x - ox, r.av.z - oz) / Math.max(dt, 1e-3) * 0.5);
      r.av.update(dt, this.camYaw, (x, z) => this.view.heightAt(x, z));
    }

    // câmera
    const indoor = !this.room.outdoor;
    const sm = 1 - Math.exp(-settings.camSmooth * dt);
    // foco: o jogador, ou o meio da conversa com um NPC (com zoom)
    let fx = this.player.x, fz = this.player.z, offset = settings.camOffset;
    const lt = this.lockTarget();
    if (this.talk) { fx = (fx + this.talk.npc.av.x) / 2; fz = (fz + this.talk.npc.av.z) / 2; offset = 0.2; }
    else if (lt) { fx += (lt.av.x - fx) * 0.35; fz += (lt.av.z - fz) * 0.35; } // enquadra jogador e alvo
    const zt = this.talk ? settings.talkZoom / 100 : lt ? 1.12 : 1;
    this.talkZoomCur += (zt - this.talkZoomCur) * (1 - Math.exp(-5 * dt));
    this.camTarget.x += (fx - this.camTarget.x) * sm;
    this.camTarget.z += (fz - this.camTarget.z) * sm;
    this.camTarget.y += (this.player.y - this.camTarget.y) * sm;
    this.camFocus.z += ((offset * this.talkZoomCur) - this.camFocus.z) * sm;
    const dist = this.camDistanceFor(this.room) * this.zoom * this.talkZoomCur;
    const pitch = THREE.MathUtils.degToRad(this.talk ? settings.camPitch * 0.8 : settings.camPitch);
    const ty = this.camTarget.y + 0.7;
    const lz = this.camTarget.z + this.camFocus.z; // desloca o olhar para o personagem ficar mais acima na tela
    this.camera.position.set(this.camTarget.x, ty + Math.sin(pitch) * dist, lz + Math.cos(pitch) * dist);
    this.camera.lookAt(this.camTarget.x, ty, lz);
    curveUniforms.uCurveCenter.value.set(this.camTarget.x, 0, this.camTarget.z);

    this.view.update(this.camYaw, dt);
    this.view.animateWater(this.clock.elapsedTime);
    this.drawInk(this.clock.elapsedTime);
    this.drawDebug(this.clock.elapsedTime);
    this.updateFps(dt);
    this.view.followOcean(this.camTarget.x, this.camTarget.z);
    this.renderer.render(this.scene, this.camera);

    const w = innerWidth, h = innerHeight;
    this.player.nameOn = settings.showOwnName;
    this.player.updateLabel(this.camera, w, h);
    this.npcs.updateLabels(this.camera, w, h);
    this.updateReticle();
    this.updateFloaters(dt);
    for (const r of this.remotes.values()) if (r.room === this.roomId) { r.av.nameOn = settings.showNames && Math.hypot(r.av.x - this.player.x, r.av.z - this.player.z) < settings.nameDistance; r.av.updateLabel(this.camera, w, h); }

    this.sendState(false);
    if (this.mode === 'local' && settings.autosave > 0 && this.dirty && performance.now() - this.lastSave > settings.autosave * 1000) this.save();
    if (inp.consume('key:b')) this.emit('togglebuild');
    inp.endFrame();
  }

  // ---------------- personagem / combate / itens ----------------
  effectiveLook() {
    const l = { ...this.look };
    if (this.inv?.hat && ITEMS[this.inv.hat]?.hat) l.hat = ITEMS[this.inv.hat].hat;
    return l;
  }

  setLook(look) {
    this.look = normalizeLook(look);
    saveLook(this.look);
    this.player?.setProfile(settings.playerName, this.effectiveLook());
    this.net.send({ type: 'profile', name: settings.playerName, look: this.effectiveLook() });
  }

  // ---------------- toque: ataque, mira travada e interação ----------------
  attackTap() {
    if (this.dead) return;
    const t = this.lockTarget();
    this.attack(t ? Math.atan2(t.av.x - this.player.x, t.av.z - this.player.z) : undefined);
  }

  lockTarget() {
    const s = this.lock;
    if (!s) return null;
    if (s.deadUntil || this.npcs.list.get(s.def.id) !== s || Math.hypot(s.av.x - this.player.x, s.av.z - this.player.z) > settings.lockRange * 1.25) {
      this.lock = null; this.emit('lock', null); return null;
    }
    return s;
  }

  setLock(s) {
    this.lock = s;
    this.emit('lock', s ? s.def.name : null);
  }

  lockables() {
    const p = this.player;
    return [...this.npcs.list.values()].filter(s => !s.deadUntil && (s.def.hostile || s.def.attackable) && Math.hypot(s.av.x - p.x, s.av.z - p.z) <= settings.lockRange);
  }

  // estilo Zelda/Souls: trava no inimigo mais à frente; repetir alterna entre alvos
  cycleLock(dir = 1) {
    const p = this.player;
    const list = this.lockables().map(s => {
      const dx = s.av.x - p.x, dz = s.av.z - p.z, d = Math.hypot(dx, dz);
      let a = Math.atan2(dx, dz) - p.rot; a = Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));
      return { s, score: d + a * 2.5 };
    }).sort((a, b) => a.score - b.score).map(x => x.s);
    if (!list.length) { this.setLock(null); this.toast('Nenhum inimigo por perto para mirar.'); return; }
    const i = list.indexOf(this.lock);
    this.setLock(i < 0 ? list[0] : list[(i + dir + list.length) % list.length]);
  }

  screenOf(x, y, z) {
    const v = bendPoint(new THREE.Vector3(x, y, z)).project(this.camera);
    return { x: (v.x * 0.5 + 0.5) * innerWidth, y: (-v.y * 0.5 + 0.5) * innerHeight, ok: v.z < 1 };
  }

  // distância do jogador até a pegada (retângulo) de um objeto
  distToObj(o, en) {
    const { fw, fd } = footprint(en);
    const x0 = o.x, x1 = o.x + fw, z0 = o.z - fd + 1, z1 = o.z + 1;
    const p = this.player;
    const dx = Math.max(x0 - p.x, 0, p.x - x1), dz = Math.max(z0 - p.z, 0, p.z - z1);
    return Math.hypot(dx, dz);
  }

  // tudo com que dá para interagir agora (só o que está perto)
  interactables() {
    const p = this.player, R = settings.interactRange, out = [];
    for (const s of this.npcs.list.values()) {
      if (s.deadUntil || s.def.hostile || (s.def.attackable && !s.def.dialog.length)) continue;
      const d = Math.hypot(s.av.x - p.x, s.av.z - p.z) - 0.3;
      if (d <= R) out.push({ kind: 'npc', ref: s, d, x: s.av.x, z: s.av.z, label: `Conversar com ${s.def.name}`, act: () => this.startTalk(s) });
    }
    for (const s of this.npcs.list.values()) {
      if (!s.deadUntil || !s.loot) continue;
      const d = Math.hypot(s.av.x - p.x, s.av.z - p.z) - 0.3;
      if (d <= R) out.push({ kind: 'loot', ref: s, d, x: s.av.x, z: s.av.z, label: s.loot.length ? `Pilhar: ${s.def.name}` : `${s.def.name} (vazio)`, act: () => this.openContainer('corpse', s) });
    }
    for (const it of this.pickups.items) {
      if (it.room !== this.roomId) continue;
      const d = Math.hypot(it.x - p.x, it.z - p.z);
      if (d <= R) out.push({ kind: 'item', ref: it, d: d - 0.3, x: it.x, z: it.z, label: `Pegar: ${ITEMS[it.id]?.name || it.id}`, act: () => this.pickups.take(it) });
    }
    for (const o of Object.values(this.room.objects)) {
      const en = this.view.ts.get(o.t);
      if (!en) continue;
      if (o.t === 'chest') {
        const d = this.distToObj(o, en), c = objCenter(o, en);
        if (d <= R) out.push({ kind: 'chest', ref: o, d, x: c.x, z: c.z, label: 'Abrir baú', act: () => this.openContainer('chest', o) });
        continue;
      }
      if (en.cat === 'portal') {
        const pp = portalPoint(o, en);
        const d = Math.hypot(pp.x - p.x, pp.z - p.z);
        if (d <= R) out.push({ kind: 'portal', ref: o, d, x: pp.x, z: pp.z, label: o.link ? `Entrar: ${this.world.rooms[o.link.room]?.name || '?'}` : 'Porta sem destino', act: () => this.usePortal(o) });
        continue;
      }
      if (en.flat) continue;
      const d = this.distToObj(o, en);
      if (d <= R) { const c = objCenter(o, en); out.push({ kind: 'obj', ref: o, d, x: c.x, z: c.z, label: (OBJ_ACTIONS[o.t] || 'Examinar') + ': ' + en.name, act: () => this.interactObject(o, en) }); }
    }
    const bias = { npc: -0.4, item: -0.35, loot: -0.3, chest: -0.2, portal: -0.25, obj: 0 };
    return out.sort((a, b) => (a.d + bias[a.kind]) - (b.d + bias[b.kind]));
  }

  updateFocus() {
    this.focus = this.talk || this.dead ? null : this.interactables()[0] || null;
    this.updateLockCandidate();
    const a = this.tapAction();
    const key = a ? a.label : null;
    if (key !== this.focusKey) { this.focusKey = key; this.emit('focus', a); }
    this.tapNow = a;
  }

  // Escolhe o que está sob o toque, com margem generosa: NPCs (mesmo andando),
  // objetos e portas. Compara a distância do toque ao centro do sprite na tela,
  // normalizada pelo tamanho dele, e também testa o ponto do chão tocado.
  pickTarget(e) {
    const tx = e.clientX, ty = e.clientY;
    const ground = this.cellAt(e);
    const p = this.player;
    let best = null, bs = Infinity, bestNpc = null, bn = Infinity;
    const consider = (kind, ref, x, z, h, w, wx, wz) => {
      const c = this.screenOf(x, h * 0.5, z);
      if (!c.ok) return;
      const top = this.screenOf(x, h, z), base = this.screenOf(x, 0, z), side = this.screenOf(x + w / 2, 0, z);
      const rh = Math.max(34, Math.abs(base.y - top.y) * 0.6), rw = Math.max(34, Math.abs(side.x - base.x) * 1.1);
      let score = Math.hypot((tx - c.x) / rw, (ty - c.y) / rh);
      if (ground) { const gd = Math.hypot(ground.px - (wx ?? x), ground.pz - (wz ?? z)); if (gd < 1.1) score = Math.min(score, 0.6 + gd * 0.3); }
      if (kind === 'npc' || kind === 'loot' || kind === 'item') { if (score < 1.7 && score < bn) { bn = score; bestNpc = { kind, ref }; } return; }
      if (score < 1.25 && score < bs) { bs = score; best = { kind, ref }; }
    };
    for (const s of this.npcs.list.values()) {
      if (Math.hypot(s.av.x - p.x, s.av.z - p.z) > 16) continue;
      if (!s.deadUntil) consider('npc', s, s.av.x, s.av.z, s.av.h, s.av.w);
      else if (s.loot) consider('loot', s, s.av.x, s.av.z, 0.5, 1);
    }
    for (const it of this.pickups.items) if (it.room === this.roomId) consider('item', it, it.x, it.z, 0.6, 0.6);
    for (const o of Object.values(this.room.objects)) {
      const en = this.view.ts.get(o.t);
      if (!en || en.flat) continue;
      const c = objCenter(o, en);
      if (Math.hypot(c.x - p.x, c.z - p.z) > 16) continue;
      if (en.cat === 'portal') { const pp = portalPoint(o, en); consider('portal', o, c.x, c.z, en.h, en.w, pp.x, pp.z); }
      else consider('obj', o, c.x, c.z, en.h, en.w);
    }
    // NPCs (que se movem) ganham do cenário, a menos que o objeto esteja bem mais certeiro
    if (bestNpc && (!best || bs > bn * 0.45)) return bestNpc;
    return best;
  }

  // inimigo destacado para travar com um toque em qualquer lugar (o mais perto e à frente)
  updateLockCandidate() {
    const p = this.player;
    let best = null, bs = Infinity;
    if (!this.lock && !this.talk && !this.dead) for (const s of this.lockables()) {
      const dx = s.av.x - p.x, dz = s.av.z - p.z, d = Math.hypot(dx, dz);
      if (d > settings.lockAutoRange) continue;
      let a = Math.atan2(dx, dz) - p.rot; a = Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));
      const sc = d + a * 1.5;
      if (sc < bs) { bs = sc; best = s; }
    }
    this.lockCand = best;
  }

  // o que um toque "no vazio" faria agora
  tapAction() {
    if (this.talk || this.dead) return null;
    if (this.lock) return { kind: 'unlock', label: `Toque: destravar · ↑↓ trocar alvo`, act: () => this.setLock(null) };
    const c = this.lockCand, f = this.focus;
    const cd = c ? Math.hypot(c.av.x - this.player.x, c.av.z - this.player.z) : Infinity;
    // inimigo destacado ganha de objetos; só conversa/porta bem mais perto ganham dele
    if (c && (!f || f.kind === 'obj' || cd <= f.d + 1)) return { kind: 'lock', label: `Travar mira: ${c.def.name}`, act: () => this.setLock(c) };
    if (f) return f;
    return null;
  }

  interactTap(e) {
    if (this.dead) return;
    const t = this.pickTarget(e);
    // tocou direto num inimigo: trava / troca / destrava
    if (t?.kind === 'npc' && (t.ref.def.hostile || (t.ref.def.attackable && !t.ref.def.dialog.length))) {
      const npc = t.ref;
      if (this.lock === npc) return this.setLock(null);
      if (Math.hypot(npc.av.x - this.player.x, npc.av.z - this.player.z) > settings.lockRange) return this.toast('Longe demais para mirar.');
      return this.setLock(npc);
    }
    if (this.lock) return this.setLock(null); // travado: tocar em qualquer lugar destrava
    // tocou direto em algo próximo: interage
    if (t) { const c = this.interactables().find(c => c.ref === t.ref); if (c) return c.act(); }
    // tocar em qualquer lugar: trava no inimigo destacado ou usa o objeto destacado
    if (performance.now() - (this.talkEndedAt || 0) < 700) return;
    const a = this.tapAction();
    if (a) return a.act();
    if (t) this.toast('Chegue mais perto para interagir.');
  }

  swipeV(dir) {
    if (this.lock) this.cycleLock(dir);
  }

  updateLock(move) {
    const t = this.lockTarget();
    if (!t) return;
    const want = Math.atan2(t.av.x - this.player.x, t.av.z - this.player.z);
    let d = want - this.player.rot; d = Math.atan2(Math.sin(d), Math.cos(d));
    this.player.rot += d * 0.35; // sempre encarando o alvo (strafe)
  }

  updateReticle() {
    const el = this.reticle ||= document.getElementById('reticle');
    const t = this.lockTarget();
    if (!t || !el) { if (el) el.hidden = true; return; }
    const c = this.screenOf(t.av.x, t.av.y + t.av.h * 0.5, t.av.z);
    const top = this.screenOf(t.av.x, t.av.y + t.av.h + 0.15, t.av.z);
    el.hidden = !c.ok;
    const size = Math.max(46, Math.abs(c.y - top.y) * 2.2);
    el.style.width = el.style.height = size + 'px';
    el.style.setProperty('--head', (c.y - top.y) + 'px');
    el.style.transform = `translate(${c.x}px, ${c.y}px) translate(-50%, -50%)`;
  }

  usePortal(o) {
    if (!o.link) { this.toast('Esta porta ainda não leva a lugar nenhum. Use Construir → Ligar portal.'); return; }
    this.setLock(null);
    this.enterRoom(o.link.room, o.link.x, o.link.z);
  }

  interactObject(o, en) {
    const now = performance.now();
    const p = this.player;
    const c = objCenter(o, en);
    p.rot = Math.atan2(c.x - p.x, c.z - p.z);
    this.view.shake(o.id);
    const ready = (this.objHitCd.get(o.id) || 0) <= now;
    const give = (item, ch, msg) => {
      if (!ready) return this.toast('Já peguei tudo daqui por enquanto.');
      this.objHitCd.set(o.id, now + 8000);
      if (Math.random() < ch) this.pickups.drop(item, o.x + 0.5, o.z + 1.1); else this.toast(msg);
    };
    switch (o.t) {
      case 'fruittree': return give('fruit', 0.8, 'Nenhum coco caiu.');
      case 'tree': return give('wood', 0.25, 'O coqueiro balançou.');
      case 'rock': return give('shell', 0.3, 'Só areia embaixo da pedra.');
      case 'bush': return this.toast('Só folhas.');
      case 'sign': return this.toast(o.label || 'A placa diz: "Proibido nadar depois das bandeiras vermelhas."');
      case 'bed': this.heal(settings.playerMaxHp); this.stamina = settings.staminaMax; this.emit('stamina'); return this.toast('Você descansou. Vida e stamina cheias.');
      case 'lamp': case 'chair': this.stamina = settings.staminaMax; this.emit('stamina'); return this.toast('Você descansou na sombra. Stamina cheia.');
      case 'table': return this.toast('Uma mesa simples de madeira.');
      case 'plant': return this.toast('Uma planta bem cuidada.');
      case 'fence': return this.toast('Cerca de corda.');
      default: return this.toast(en.name);
    }
  }

  // ---------------- tinta: linhas de interação e marcas de colisão ----------------
  drawInk(time) {
    const ink = this.ink, p = this.player;
    ink.begin(0); // sem "fervura": traço estável
    const PINK = '#f08a3a', BLOOD = '#d8453a', BONE = '#ffffff', VIOLET = '#3f8fa0';
    // linhas leves: traço fino, tracejado, translúcido, sem contorno nem tremor
    const T = { width: 0.022, outline: false, jitter: 0 };
    if (settings.showInteractLines && this.tapNow?.kind === 'lock' && this.lockCand) {
      const c = this.lockCand;
      ink.line([[p.x, p.z], [c.av.x, c.av.z]], { ...T, color: BLOOD, alpha: 0.45, dash: 0.22 });
      ink.poly(c.av.x, c.av.z, 0.42, 20, { ...T, color: BLOOD, alpha: 0.6 });
    }
    if (settings.showInteractLines && this.focus && !this.talk && this.tapNow === this.focus) {
      const f = this.focus;
      ink.line([[p.x, p.z], [f.x, f.z]], { ...T, color: PINK, alpha: 0.5, dash: 0.22 });
      ink.poly(f.x, f.z, 0.34, 20, { ...T, color: PINK, alpha: 0.7 });
    }
    const t = this.lockTarget();
    if (t) {
      ink.line([[p.x, p.z], [t.av.x, t.av.z]], { ...T, width: 0.03, color: BLOOD, alpha: 0.6 });
      ink.poly(t.av.x, t.av.z, 0.5, 24, { ...T, width: 0.03, color: BLOOD, alpha: 0.75 });
    }
    // aviso dos ataques inimigos (linha da investida, alcance do golpe, área do chefe)
    if (settings.aiTelegraph) for (const s of this.npcs.list.values()) {
      const tl = s.tele;
      if (!tl || s.deadUntil) continue;
      const a = 0.35 + 0.5 * tl.prog, dx = Math.sin(tl.dir), dz = Math.cos(tl.dir);
      if (tl.slam) ink.poly(tl.x, tl.z, tl.reach * Math.min(1, 0.3 + tl.prog), 28, { ...T, width: 0.05, color: BLOOD, alpha: a });
      else if (tl.type === 'charger') ink.line([[tl.x, tl.z], [tl.x + dx * 4.2, tl.z + dz * 4.2]], { ...T, width: 0.06, color: BLOOD, alpha: a, dash: 0.3 });
      else if (tl.type === 'ranged' || tl.type === 'boss') ink.line([[tl.x, tl.z], [tl.x + dx * 3, tl.z + dz * 3]], { ...T, width: 0.03, color: BLOOD, alpha: a * 0.8, dash: 0.18 });
      else ink.sector(tl.x, tl.z, tl.dir, 1.2, tl.reach + 0.3, { ...T, width: 0.04, color: BLOOD, alpha: a });
    }
    if (settings.showAttackArc && p.attackT > 0) ink.sector(p.x, p.z, p.rot, settings.attackArc * Math.PI / 180, settings.attackRange + 0.3, { width: 0.025, outline: false, jitter: 0, color: BONE, alpha: 0.6 });
    ink.end();
  }

  // marcas de colisão: traço fino e simples, redesenhado só 10x por segundo
  drawDebug(time) {
    const dbg = this.debugInk;
    if (!settings.debugCollision) { if (dbg.mesh.visible) { dbg.mesh.visible = false; } return; }
    dbg.mesh.visible = true;
    if (time - (this.lastDebug || 0) < 0.1) return;
    this.lastDebug = time;
    const p = this.player, W = 0.025;
    const L = { width: W, outline: false, jitter: 0, alpha: 0.55 };
    dbg.begin(0);
    const R = 6, cx = Math.floor(p.x), cz = Math.floor(p.z);
    for (let z = cz - R; z <= cz + R; z++) for (let x = cx - R; x <= cx + R; x++) {
      if (!this.view.isBlocked(x, z) || Math.hypot(x + 0.5 - p.x, z + 0.5 - p.z) > R) continue;
      dbg.line([[x + 0.08, z + 0.08], [x + 0.92, z + 0.08], [x + 0.92, z + 0.92], [x + 0.08, z + 0.92]], { ...L, color: '#d8453a', closed: true });
    }
    dbg.poly(p.x, p.z, settings.playerRadius, 8, { ...L, color: '#24323a', alpha: 0.8 });
    dbg.poly(p.x, p.z, settings.interactRange, 16, { ...L, color: '#f08a3a', alpha: 0.4 });
    for (const s of this.npcs.list.values()) {
      if (s.deadUntil) continue;
      dbg.poly(s.av.x, s.av.z, 0.3, 6, { ...L, color: s.def.hostile ? '#d8453a' : '#3f8fa0', alpha: 0.8 });
      if (s.def.hostile) dbg.poly(s.av.x, s.av.z, s.def.aggro, 20, { ...L, color: '#d8453a', alpha: 0.25 });
    }
    for (const o of Object.values(this.room.objects)) {
      const en = this.view.ts.get(o.t);
      if (en?.cat !== 'portal') continue;
      const pp = portalPoint(o, en);
      if (Math.hypot(pp.x - p.x, pp.z - p.z) < R) dbg.poly(pp.x, pp.z, 0.25, 4, { ...L, color: '#3f8fa0', rot: 0, alpha: 0.8 });
    }
    dbg.end();
  }

  // ---------------- textos flutuantes (dano / errou) ----------------
  floatText(x, z, text, cls, h = 1.4) {
    const el = document.createElement('div');
    el.className = 'floater ' + (cls || '');
    el.textContent = text;
    this.labels.appendChild(el);
    this.floaters.push({ el, x: x + (Math.random() - 0.5) * 0.3, z, y: h + 0.2, t: 0 });
  }

  updateFloaters(dt) {
    for (let i = this.floaters.length - 1; i >= 0; i--) {
      const f = this.floaters[i];
      f.t += dt; f.y += dt * 0.9;
      const s = this.screenOf(f.x, f.y, f.z);
      f.el.style.transform = `translate(${s.x}px, ${s.y}px) translate(-50%, -50%) scale(${1 + Math.max(0, 0.3 - f.t)})`;
      f.el.style.opacity = String(Math.max(0, 1 - f.t / 0.9));
      if (f.t > 0.9) { f.el.remove(); this.floaters.splice(i, 1); }
    }
  }

  // ---------------- teste de desempenho ----------------
  async runAction(name) {
    if (!this.running || !this.room) return this.toast('Entre em um mundo primeiro.');
    if (name === 'testRoom' || name === 'resetTestRoom') {
      const back = { room: this.roomId === 'testroom' ? 'main' : this.roomId, x: this.player.x, z: this.player.z };
      if (name === 'resetTestRoom' && this.world.rooms.testroom) { if (this.roomId === 'testroom') { const m = this.world.rooms.main; await this.enterRoom('main', m.spawn.x, m.spawn.z); } await this.doOps([{ type: 'roomDelete', id: 'testroom' }]); }
      if (!this.world.rooms.testroom) await this.doOps(testRoomOps(this.world, back));
      this.emit('closemodal');
      const r = this.world.rooms.testroom;
      return this.enterRoom('testroom', r.spawn.x, r.spawn.z);
    }
    const r = this.room, p = this.player, ts = this.view.ts;
    const rnd = (a, b) => a + Math.random() * (b - a);
    const free = (x, z) => x > 1 && z > 1 && x < r.w - 1 && z < r.h - 1 && !this.view.isBlocked(Math.floor(x), Math.floor(z));
    const spot = (rad) => { for (let i = 0; i < 40; i++) { const x = p.x + rnd(-rad, rad), z = p.z + rnd(-rad, rad); if (free(x, z)) return [x, z]; } return [p.x, p.z]; };
    if (name === 'stressNpcs' || name === 'stressFight') {
      const fight = name === 'stressFight', ops = [];
      const looks = ['slime', 'bat', 'bunny', 'dummy', 'person'];
      for (let i = 0; i < (fight ? 30 : 50); i++) {
        const [x, z] = spot(fight ? 6 : 14);
        const sprite = fight ? 'slime' : looks[i % looks.length];
        ops.push({ type: 'npcAdd', room: this.roomId, npc: { id: makeId('n'), stress: true, name: fight ? 'Inimigo de teste' : 'NPC de teste', sprite, x, z, behavior: 'wander', radius: 4, speed: 1.2, hostile: fight, attackable: true, hp: 3, damage: fight ? 1 : 0, respawn: 10, dialog: fight ? [] : ['Teste!'] } });
      }
      await this.doOps(ops);
      this.toast(`${ops.length} NPCs de teste criados.`);
    } else if (name === 'stressObjects') {
      const ids = [...ts.values()].filter(e => e.cat === 'object' && !e.flat && footprint(e).fw === 1 && footprint(e).fd === 1).map(e => e.id);
      const ops = [];
      for (let i = 0; i < 300; i++) {
        const [x, z] = spot(20);
        ops.push({ type: 'place', room: this.roomId, obj: { id: makeId('o'), t: ids[i % ids.length], x: Math.floor(x), z: Math.floor(z), stress: true } });
      }
      await this.doOps(ops);
      this.toast(`${Object.values(r.objects).filter(o => o.stress).length} objetos de teste no mapa.`);
    } else if (name === 'stressClear') {
      const ops = [];
      for (const [rid, room] of Object.entries(this.world.rooms)) {
        for (const o of Object.values(room.objects)) if (o.stress) ops.push({ type: 'remove', room: rid, id: o.id });
        for (const n of Object.values(room.npcs)) if (n.stress) ops.push({ type: 'npcRemove', room: rid, id: n.id });
      }
      await this.doOps(ops);
      this.toast(`${ops.length} itens de teste removidos.`);
    } else if (name === 'benchmark') {
      this.toast('Medindo FPS por 5 segundos...');
      let frames = 0, worst = 0, last = performance.now();
      const t0 = last;
      await new Promise(res => {
        const tick = () => {
          const now = performance.now(); frames++; worst = Math.max(worst, now - last); last = now;
          if (now - t0 < 5000) requestAnimationFrame(tick); else res();
        };
        requestAnimationFrame(tick);
      });
      const avg = frames / 5;
      this.toast(`Média: ${avg.toFixed(1)} FPS · pior quadro: ${worst.toFixed(0)} ms · ${this.npcs.list.size} NPCs · ${Object.keys(r.objects).length} objetos`);
    }
  }

  // ---------------- baús e pilhagem ----------------
  containerItems(c = this.container) {
    if (!c) return [];
    return c.kind === 'chest' ? (c.ref.items || []) : (c.ref.loot || []);
  }

  openContainer(kind, ref) {
    this.emit('panel', { swipe: 'right' }); // fecha o inventário lateral, se aberto
    this.container = { kind, ref };
    this.input.contOpen = true;
    this.emit('container', { open: true });
  }

  closeContainer() {
    if (!this.container) return;
    this.container = null;
    this.input.contOpen = false;
    this.emit('container', { open: false });
  }

  async takeFromContainer(idx) {
    const c = this.container;
    if (!c) return;
    const list = this.containerItems().map(i => ({ ...i }));
    const it = list[idx];
    if (!it) return;
    this.inv.add(it.id, it.n); // pega a pilha inteira
    list.splice(idx, 1);
    if (c.kind === 'chest') await this.doOps([{ type: 'updateObj', room: this.roomId, id: c.ref.id, patch: { items: list } }]);
    else { c.ref.loot.length = 0; c.ref.loot.push(...list); }
    this.dirty = true;
    this.toast(`+${it.n} ${ITEMS[it.id]?.name || it.id}`);
    this.updateWeapon();
    this.emit('inventory');
  }

  async storeInContainer(id) {
    const c = this.container;
    if (!c) return;
    const n = this.inv.count(id);
    if (!n || !this.inv.remove(id, n)) return; // guarda a pilha inteira
    const list = this.containerItems().map(i => ({ ...i }));
    const ex = list.find(i => i.id === id);
    if (ex) ex.n += n; else list.push({ id, n });
    if (c.kind === 'chest') await this.doOps([{ type: 'updateObj', room: this.roomId, id: c.ref.id, patch: { items: list } }]);
    else { c.ref.loot.length = 0; c.ref.loot.push(...list); }
    if (ITEMS[id]?.kind === 'hat') this.setLook(this.look);
    this.dirty = true;
    this.updateWeapon();
    this.emit('inventory');
  }

  checkContainerRange() {
    const c = this.container;
    if (!c) return;
    const p = this.player;
    let x, z;
    if (c.kind === 'chest') { if (!this.room.objects[c.ref.id]) return this.closeContainer(); const en = this.view.ts.get(c.ref.t); const cc = objCenter(c.ref, en); x = cc.x; z = cc.z; }
    else { if (!c.ref.deadUntil) return this.closeContainer(); x = c.ref.av.x; z = c.ref.av.z; }
    if (Math.hypot(x - p.x, z - p.z) > settings.interactRange + 1.5) this.closeContainer();
  }

  updateFps(dt) {
    const f = this.fps;
    f.frames++; f.t += dt;
    if (f.t < 0.5) return;
    if (f.el) {
      f.el.hidden = !settings.showFps;
      const v = Math.round(f.frames / f.t);
      f.el.textContent = v + ' fps';
      f.el.className = v < 25 ? 'bad' : v < 45 ? 'mid' : '';
    }
    f.frames = 0; f.t = 0;
  }

  updateWeapon() {
    if (this.player) this.player.weaponRanged = !!ITEMS[this.inv.weapon]?.ranged;
    this.player?.setWeapon(this.inv.weapon ? weaponSvg(this.inv.weapon) : null);
  }

  // ---------------- conversa ----------------
  startTalk(s) {
    const lines = s.def.dialog.length ? s.def.dialog : ['...'];
    this.goal = null;
    this.talk = { npc: s, i: 0, lines };
    const p = this.player;
    s.av.rot = Math.atan2(p.x - s.av.x, p.z - s.av.z);
    p.rot = Math.atan2(s.av.x - p.x, s.av.z - p.z);
    s.wait = 999; s.target = null;
    this.emit('talk', { name: s.def.name, text: lines[0], last: lines.length === 1 });
  }

  advanceTalk() {
    const t = this.talk;
    if (!t) return;
    t.i++;
    if (t.i >= t.lines.length) return this.endTalk();
    this.emit('talk', { name: t.npc.def.name, text: t.lines[t.i], last: t.i === t.lines.length - 1 });
  }

  endTalk() {
    if (!this.talk) return;
    this.talk.npc.wait = 1.5;
    this.talk = null;
    this.talkEndedAt = performance.now();
    this.emit('talk', null);
  }

  // arco: gasta uma flecha, a chance de acerto é decidida no impacto
  shootArrow(rot, w) {
    const p = this.player;
    if (!this.inv.remove('arrow', 1)) { this.toast('Sem flechas.'); this.atkCd = 0.4; return; }
    p.attack(rot, 0.01);
    const chance = this.hitChance();
    this.stamina = Math.max(0, this.stamina - settings.staminaCost * 0.6);
    this.staminaWait = settings.staminaDelay;
    this.atkCd = Math.max(settings.attackCooldown, 0.45);
    this.projectiles.fire({ x: p.x, z: p.z, dir: rot, speed: 13, dmg: settings.attackDamage + (w.damage || 0), owner: 'player', kind: 'arrow', chance });
    this.emit('stamina'); this.emit('inventory'); this.dirty = true;
  }

  updateBossBar() {
    const el = this.bossEl ||= document.getElementById('bossbar');
    if (!el) return;
    let boss = null;
    if (settings.bossBar) for (const s of this.npcs.list.values()) if (s.def.boss && !s.deadUntil && s.combatT > 0) { boss = s; break; }
    if (!boss) { if (!el.hidden) el.hidden = true; return; }
    el.hidden = false;
    el.querySelector('b').textContent = boss.def.name + (boss.phase2 ? ' — fúria' : '');
    el.querySelector('i').style.width = Math.max(0, boss.hp / boss.maxHp * 100) + '%';
  }

  // chance de acerto estilo Morrowind: cai com a stamina
  hitChance() {
    const weapon = this.inv.weapon ? ITEMS[this.inv.weapon] : null;
    const st = Math.max(0, this.stamina) / settings.staminaMax;
    return clamp(settings.baseHit / 100 * (0.3 + 0.7 * st) + (weapon?.acc || 0), 0.05, 0.98);
  }

  attack(dirRot) {
    if (this.atkCd > 0 || this.dead) return;
    this.atkCd = settings.attackCooldown;
    const p = this.player;
    const rot = dirRot ?? p.rot;
    const arc = settings.attackArc * Math.PI / 180;
    const weaponDef = this.inv.weapon ? ITEMS[this.inv.weapon] : null;
    if (weaponDef?.ranged) return this.shootArrow(rot, weaponDef);
    p.attack(rot, arc);
    // avanço curto na direção do golpe
    this.ctrl.vx += Math.sin(rot) * settings.lunge;
    this.ctrl.vz += Math.cos(rot) * settings.lunge;
    const chance = this.hitChance();
    this.stamina = Math.max(0, this.stamina - settings.staminaCost);
    this.staminaWait = settings.staminaDelay;
    this.emit('stamina');
    const weapon = this.inv.weapon ? ITEMS[this.inv.weapon] : null;
    const dmg = settings.attackDamage + (weapon?.damage || 0);
    const hits = dmg > 0 ? this.npcs.hit(p.x, p.z, rot, settings.attackRange, arc / 2, dmg, chance) : 0;
    if (!hits) this.hitObjects(rot);
  }

  hitObjects(rot) {
    const p = this.player, now = performance.now();
    const fx = p.x + Math.sin(rot) * 0.8, fz = p.z + Math.cos(rot) * 0.8;
    const id = this.view.occ.get(Math.floor(fx) + ',' + Math.floor(fz));
    const o = id && this.room.objects[id];
    if (!o) return;
    this.view.shake(id);
    if ((this.objHitCd.get(id) || 0) > now) return;
    const table = { fruittree: [['fruit', 0.5], ['wood', 0.15]], tree: [['wood', 0.25]], rock: [['shell', 0.15]] }[o.t];
    if (!table) return;
    this.objHitCd.set(id, now + 2500);
    for (const [item, ch] of table) if (Math.random() < ch) { this.pickups.drop(item, o.x + 0.5, o.z + 1.1); break; }
  }

  damagePlayer(dmg, fx, fz) {
    if (this.invulnT > 0 || this.dead || dmg <= 0) return;
    if (settings.godMode) { this.floatText(this.player.x, this.player.z, 'invencível', 'miss', 1.4); this.invulnT = 0.3; return; }
    this.hp = Math.max(0, this.hp - dmg);
    this.invulnT = settings.invulnTime;
    this.player.flash();
    const dx = this.player.x - fx, dz = this.player.z - fz, d = Math.hypot(dx, dz) || 1;
    this.ctrl.vx = dx / d * settings.knockback; this.ctrl.vz = dz / d * settings.knockback;
    this.emit('hp'); this.dirty = true;
    if (this.hp <= 0) this.die();
  }

  heal(n) { this.hp = Math.min(settings.playerMaxHp, this.hp + n); this.emit('hp'); }

  async die() {
    this.dead = true;
    this.toast('Você desmaiou! Voltando para o início...');
    await sleep(1200);
    const r = this.world.rooms.main;
    await this.enterRoom('main', r.spawn.x, r.spawn.z);
    this.hp = settings.playerMaxHp; this.stamina = settings.staminaMax; this.dead = false; this.invulnT = 2;
    this.emit('hp');
  }

  useItem(id) {
    const it = ITEMS[id];
    if (!it || !this.inv.count(id)) return;
    if (it.kind === 'food') {
      if (this.hp >= settings.playerMaxHp) return this.toast('Sua vida já está cheia.');
      this.inv.remove(id); this.heal(it.heal); this.toast(`Usou ${it.name} (+${it.heal} vida)`);
    } else if (it.kind === 'weapon') {
      this.inv.weapon = this.inv.weapon === id ? null : id;
      this.toast(this.inv.weapon ? `Equipou ${it.name}` : `Guardou ${it.name}`);
    } else if (it.kind === 'hat') {
      this.inv.hat = this.inv.hat === id ? null : id;
      this.setLook(this.look);
    } else this.toast(it.desc);
    this.dirty = true;
    this.updateWeapon();
    this.emit('inventory');
  }

  dropItem(id) {
    if (!this.inv.remove(id)) return;
    const p = this.player;
    this.pickups.drop(id, p.x + Math.sin(p.rot) * 1.1, p.z + Math.cos(p.rot) * 1.1);
    this.pickups.items[this.pickups.items.length - 1].t = -1.5;
    if (ITEMS[id].kind === 'hat') this.setLook(this.look);
    this.dirty = true;
    this.updateWeapon();
    this.emit('inventory');
  }

  combatFrame(dt) {
    this.atkCd -= dt; this.invulnT -= dt;
    this.staminaWait -= dt;
    if (this.staminaWait <= 0 && this.stamina < settings.staminaMax) { this.stamina = Math.min(settings.staminaMax, this.stamina + settings.staminaRegen * dt); this.emit('stamina'); }
    this.player.group.visible = !(this.invulnT > 0 && Math.floor(this.invulnT * 12) % 2);
    const inp = this.input;
    if (this.talk) {
      if (inp.consume('key: ') || inp.consume('key:enter') || inp.consume('key:e')) this.advanceTalk();
      if (inp.consume('key:escape')) this.endTalk();
      return;
    }
    if (inp.consume('key:f') || inp.consume('key:j') || inp.consume('key: ') || inp.consume('attack')) this.attackTap();
    if (inp.consume('key:q') || inp.consume('key:tab')) this.cycleLock();
    if (inp.consume('key:e') && this.tapNow) this.tapNow.act();
    if (inp.consume('key:g')) { setSetting('debugCollision', !settings.debugCollision); this.toast('Marcas de colisão: ' + (settings.debugCollision ? 'ligadas' : 'desligadas')); }
    if (inp.consume('key:i')) this.emit('openinventory');
  }

  // só mostra a dica; entrar exige tocar na porta (zona de interação)
  checkPortals() {
    const p = this.player, room = this.room;
    let near = null;
    for (const o of Object.values(room.objects)) {
      const e = this.view.ts.get(o.t);
      if (!e || e.cat !== 'portal') continue;
      const pp = portalPoint(o, e);
      const d = Math.hypot(p.x - pp.x, p.z - pp.z);
      if (d < 1.6 && (!near || d < near.d)) near = { o, e, d };
    }
    if ((near?.o.id || null) !== (this.nearPortal?.o.id || null)) this.emit('nearportal', near);
    this.nearPortal = near;
  }
}

const OBJ_ACTIONS = { fruittree: 'Pegar coco', tree: 'Sacudir', bush: 'Olhar', rock: 'Virar pedra', sign: 'Ler', bed: 'Descansar', lamp: 'Sentar na sombra', chair: 'Sentar', table: 'Olhar', plant: 'Olhar', fence: 'Olhar' };

function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }
export { clone };
