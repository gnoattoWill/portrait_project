// Núcleo do jogo: cena, laço principal, câmera, cômodos, construção, rede e salvamento.
import * as THREE from 'three';
import { curveUniforms, pickGround, bendPoint } from './curve.js';
import { WorldView } from './renderer.js';
import { Avatar, PlayerController } from './avatar.js';
import { Input } from './input.js';
import { Net } from './net.js';
import { settings, onSettings } from './settings.js';
import { saveGame } from './storage.js';
import { NpcManager, Pickups } from './npc.js';
import { Inventory, ITEMS } from './items.js';
import { loadLook, saveLook, normalizeLook } from './character.js';
import { applyOp, createDefaultWorld, normalizeWorld, makeId, canPlace, portalPoint, footprint, portalRoomOps, clone, objCenter } from '/shared/world.js';

export class Game extends EventTarget {
  constructor(canvas) {
    super();
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(45, 1, 0.1, 400);
    this.scene.add(new THREE.HemisphereLight(0xe8d8ff, 0x3a2a48, 1.9));
    const sun = new THREE.DirectionalLight(0xffd8f0, 1.0);
    sun.position.set(-0.5, 1, 0.7);
    this.scene.add(sun);
    this.scene.fog = new THREE.Fog(0x2e2140, 18, 42);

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
    this.objHitCd = new Map();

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
    this.inv = new Inventory(playerState?.inv || { slots: [{ id: 'sword_wood', n: 1 }, { id: 'fruit', n: 3 }, { id: 'net', n: 1 }], weapon: 'sword_wood' });
    this.hp = Math.min(settings.playerMaxHp, playerState?.hp ?? settings.playerMaxHp);
    this.stats = playerState?.stats || {};
    this.player.setProfile(settings.playerName, this.effectiveLook());
    this.emit('hp'); this.emit('inventory');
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
    this.lock = null; this.goal = null; if (this.talk) this.endTalk();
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

  applyLook() {
    const r = this.room;
    const indoor = r && !r.outdoor;
    const sky = indoor ? new THREE.Color(0x120c18) : new THREE.Color(settings.skyColor);
    this.scene.background = sky;
    this.scene.fog.color.copy(sky);
    const far = settings.fogFar;
    this.scene.fog.near = indoor ? far * 2 : far * 0.45;
    this.scene.fog.far = indoor ? far * 3 : far;
    const f = indoor ? settings.curveIndoor / 100 : 1;
    curveUniforms.uCurveKz.value = settings.curveForward * f;
    curveUniforms.uCurveKx.value = settings.curveSide * f;
    this.camera.fov = settings.camFov;
    this.camera.updateProjectionMatrix();
  }

  onSetting(k) {
    this.applyLook();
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
    else move = this.autoWalk(move, dt);
    this.ctrl.step(this.player, dt, move, this.camYaw, this.view);
    this.updateLock(move);
    this.player.update(dt, this.camYaw, (x, z) => this.view.heightAt(x, z));
    this.checkPortals();
    this.combatFrame(dt);
    if (this.input.enabled) this.npcs.update(dt);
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
    if (this.talk) { fx = (fx + this.talk.npc.av.x) / 2; fz = (fz + this.talk.npc.av.z) / 2; offset = 0.2; }
    const zt = this.talk ? settings.talkZoom / 100 : 1;
    this.talkZoomCur += (zt - this.talkZoomCur) * (1 - Math.exp(-5 * dt));
    this.camTarget.x += (fx - this.camTarget.x) * sm;
    this.camTarget.z += (fz - this.camTarget.z) * sm;
    this.camTarget.y += (this.player.y - this.camTarget.y) * sm;
    this.camFocus.z += ((offset * this.talkZoomCur) - this.camFocus.z) * sm;
    const dist = (indoor ? settings.camIndoorDistance : settings.camDistance) * this.zoom * this.talkZoomCur;
    const pitch = THREE.MathUtils.degToRad(this.talk ? settings.camPitch * 0.8 : settings.camPitch);
    const ty = this.camTarget.y + 0.7;
    const lz = this.camTarget.z + this.camFocus.z; // desloca o olhar para o personagem ficar mais acima na tela
    this.camera.position.set(this.camTarget.x, ty + Math.sin(pitch) * dist, lz + Math.cos(pitch) * dist);
    this.camera.lookAt(this.camTarget.x, ty, lz);
    curveUniforms.uCurveCenter.value.set(this.camTarget.x, 0, this.camTarget.z);

    this.view.update(this.camYaw, dt);
    this.view.followOcean(this.camTarget.x, this.camTarget.z);
    this.renderer.render(this.scene, this.camera);

    const w = innerWidth, h = innerHeight;
    this.player.updateLabel(this.camera, w, h);
    this.npcs.updateLabels(this.camera, w, h);
    this.updateReticle(w, h);
    for (const r of this.remotes.values()) if (r.room === this.roomId) r.av.updateLabel(this.camera, w, h);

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

  // ---------------- toque: ataque, mira e interação ----------------
  attackTap() {
    if (this.dead) return;
    this.goal = null;
    const t = this.lockTarget();
    if (t) this.attack(Math.atan2(t.av.x - this.player.x, t.av.z - this.player.z));
    else this.attack();
  }

  lockTarget() {
    const s = this.lock;
    if (!s || s.deadUntil || !this.npcs.list.has(s.def.id) || this.npcs.list.get(s.def.id) !== s) { this.lock = null; return null; }
    if (Math.hypot(s.av.x - this.player.x, s.av.z - this.player.z) > settings.lockRange) { this.lock = null; return null; }
    return s;
  }

  // posição na tela de um ponto do mundo (já curvado)
  screenOf(x, y, z) {
    const v = bendPoint(new THREE.Vector3(x, y, z)).project(this.camera);
    return { x: (v.x * 0.5 + 0.5) * innerWidth, y: (-v.y * 0.5 + 0.5) * innerHeight, ok: v.z < 1 };
  }

  pickNpc(e) {
    let best = null, bd = Infinity;
    for (const s of this.npcs.list.values()) {
      if (s.deadUntil) continue;
      const a = this.screenOf(s.av.x, s.av.y + s.av.h * 0.5, s.av.z), b = this.screenOf(s.av.x, s.av.y, s.av.z);
      const r = Math.max(36, Math.abs(b.y - a.y) * 1.3);
      const d = Math.hypot(e.clientX - a.x, e.clientY - a.y);
      if (a.ok && d < r && d < bd) { bd = d; best = s; }
    }
    return best;
  }

  pickObject(e) {
    // objetos em pé: testa o retângulo do sprite na tela
    let best = null, bd = Infinity;
    for (const o of Object.values(this.room.objects)) {
      const en = this.view.ts.get(o.t);
      if (!en) continue;
      const c = objCenter(o, en);
      const base = this.screenOf(c.x, 0, c.z);
      if (!base.ok) continue;
      const top = this.screenOf(c.x, en.flat ? 0.01 : en.h, c.z);
      const side = this.screenOf(c.x + en.w / 2, 0, c.z);
      const hw = Math.max(18, Math.abs(side.x - base.x));
      const y0 = Math.min(top.y, base.y) - 6, y1 = Math.max(base.y, top.y) + (en.flat ? hw * 0.6 : 10);
      if (e.clientX < base.x - hw || e.clientX > base.x + hw || e.clientY < y0 || e.clientY > y1) continue;
      const d = Math.hypot(e.clientX - base.x, e.clientY - (y0 + y1) / 2) - (en.flat ? 30 : 0) + (en.flat ? 40 : 0);
      if (d < bd) { bd = d; best = { o, e: en, c }; }
    }
    return best;
  }

  interactTap(e) {
    if (this.dead) return;
    const p = this.player;
    // 1) NPC
    const npc = this.pickNpc(e);
    if (npc) {
      if (npc.def.hostile || (npc.def.attackable && !npc.def.dialog.length)) {
        this.lock = this.lock === npc ? null : npc;
        this.toast(this.lock ? `Mira travada em ${npc.def.name}` : 'Mira destravada');
        return;
      }
      return this.walkTo(npc.av, 1.5, () => this.startTalk(npc), true);
    }
    // 2) item no chão
    const g = this.cellAt(e);
    if (g) {
      const it = this.pickups.items.find(i => i.room === this.roomId && Math.hypot(i.x - g.px, i.z - g.pz) < 0.9);
      if (it) return this.walkTo({ x: it.x, z: it.z }, 0.3, null);
    }
    // 3) objetos / portais
    const ob = this.pickObject(e);
    if (ob) {
      const { o, e: en, c } = ob;
      if (en.cat === 'portal') {
        const pp = portalPoint(o, en);
        return this.walkTo(pp, 0.75, () => this.usePortal(o));
      }
      const { fw, fd } = footprint(en);
      const r = Math.max(fw, fd) / 2 + settings.playerRadius + 0.55;
      return this.walkTo(c, r, () => this.interactObject(o, en));
    }
    // 4) chão vazio: anda até lá
    if (g && settings.autoWalk) this.walkTo({ x: g.px, z: g.pz }, 0.25, null);
  }

  walkTo(target, range, onArrive, live = false) {
    const p = this.player;
    const tx = () => live ? target.x : target.x, tz = () => target.z;
    if (Math.hypot(tx() - p.x, tz() - p.z) <= range) { onArrive?.(); return; }
    if (!settings.autoWalk) { if (onArrive) this.toast('Chegue mais perto para interagir.'); return; }
    this.goal = { target, range, onArrive, best: Infinity, stuck: 0 };
  }

  autoWalk(move, dt) {
    const g = this.goal;
    if (!g) return move;
    if (move.mag > 0.05) { this.goal = null; return move; } // controle manual cancela
    const p = this.player;
    const dx = g.target.x - p.x, dz = g.target.z - p.z, d = Math.hypot(dx, dz);
    if (d <= g.range) { this.goal = null; g.onArrive?.(); return move; }
    if (d < g.best - 0.05) { g.best = d; g.stuck = 0; } else if ((g.stuck += dt) > 1.2) { this.goal = null; if (g.onArrive) this.toast('Não consigo chegar lá.'); return move; }
    // câmera fixa (yaw 0): frente = -z, direita = +x
    return { x: dx / d, y: -dz / d, mag: Math.min(1, d * 1.5 + 0.3), run: d > 5 };
  }

  updateLock(move) {
    const t = this.lockTarget();
    if (t && move.mag < 0.05) {
      const want = Math.atan2(t.av.x - this.player.x, t.av.z - this.player.z);
      let d = want - this.player.rot; d = Math.atan2(Math.sin(d), Math.cos(d));
      this.player.rot += d * 0.25;
    }
  }

  updateReticle(w, h) {
    const el = this.reticle ||= document.getElementById('reticle');
    const t = this.lockTarget();
    if (!t || !el) { if (el) el.hidden = true; return; }
    const s = this.screenOf(t.av.x, t.av.y + t.av.h * 0.5, t.av.z);
    el.hidden = !s.ok;
    el.style.transform = `translate(${s.x}px, ${s.y}px) translate(-50%, -50%)`;
  }

  usePortal(o) {
    if (!o.link) { this.toast('Esta porta ainda não leva a lugar nenhum. Use Construir → Ligar portal.'); return; }
    this.lock = null;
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
      case 'fruittree': return give('fruit', 0.85, 'Nenhuma maçã caiu...');
      case 'tree': case 'pine': return give('wood', 0.35, 'A árvore balançou.');
      case 'rock': return this.toast(o.label || 'Aqui jaz... um segredo. 🦇');
      case 'bush': return give('fruit', 0.1, 'Os olhinhos do arbusto piscaram para você.');
      case 'sign': return this.toast(o.label || 'A placa diz: "Cuidado com as gosminhas!"');
      case 'mailbox': return this.toast('Nenhuma carta... só teias de aranha.');
      case 'bed': this.heal(settings.playerMaxHp); return this.toast('Você tirou um cochilo no caixão. Vida cheia!');
      case 'bookshelf': return this.toast('Um grimório: "Feitiços fofos para noites sombrias".');
      case 'tv': return this.toast('O fantasminha da TV acenou para você.');
      default: return this.toast(en.name);
    }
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
    this.emit('talk', null);
  }

  attack(dirRot) {
    if (this.atkCd > 0 || this.dead) return;
    this.atkCd = settings.attackCooldown;
    const p = this.player;
    const rot = dirRot ?? p.rot;
    p.attack(rot);
    const weapon = this.inv.weapon ? ITEMS[this.inv.weapon] : null;
    const dmg = settings.attackDamage + (weapon?.damage || 0);
    const hits = dmg > 0 ? this.npcs.hit(p.x, p.z, rot, settings.attackRange, Math.PI / 2.6, dmg) : 0;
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
    const table = { fruittree: [['fruit', 0.6], ['wood', 0.2]], tree: [['wood', 0.35]], pine: [['wood', 0.35]], rock: [['stone', 0.4]], bush: [['fruit', 0.08]] }[o.t];
    if (!table) return;
    this.objHitCd.set(id, now + 2500);
    for (const [item, ch] of table) if (Math.random() < ch) { this.pickups.drop(item, o.x + 0.5, o.z + 1.1); break; }
  }

  damagePlayer(dmg, fx, fz) {
    if (this.invulnT > 0 || this.dead || dmg <= 0) return;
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
    this.hp = settings.playerMaxHp; this.dead = false; this.invulnT = 2;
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
    this.emit('inventory');
  }

  dropItem(id) {
    if (!this.inv.remove(id)) return;
    const p = this.player;
    this.pickups.drop(id, p.x + Math.sin(p.rot) * 1.1, p.z + Math.cos(p.rot) * 1.1);
    this.pickups.items[this.pickups.items.length - 1].t = -1.5;
    if (ITEMS[id].kind === 'hat') this.setLook(this.look);
    this.dirty = true;
    this.emit('inventory');
  }

  combatFrame(dt) {
    this.atkCd -= dt; this.invulnT -= dt;
    this.player.group.visible = !(this.invulnT > 0 && Math.floor(this.invulnT * 12) % 2);
    const inp = this.input;
    if (this.talk) {
      if (inp.consume('key: ') || inp.consume('key:enter') || inp.consume('key:e')) this.advanceTalk();
      if (inp.consume('key:escape')) this.endTalk();
      return;
    }
    if (inp.consume('key:f') || inp.consume('key:j') || inp.consume('key: ') || inp.consume('attack')) this.attackTap();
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

function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }
export { clone };
