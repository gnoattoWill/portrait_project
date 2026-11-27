// Núcleo do jogo: cena, laço principal, câmera, cômodos, construção, rede e salvamento.
import * as THREE from 'three';
import { curveUniforms, pickGround } from './curve.js';
import { WorldView } from './renderer.js';
import { Avatar, PlayerController } from './avatar.js';
import { Input } from './input.js';
import { Net } from './net.js';
import { settings, onSettings } from './settings.js';
import { saveGame } from './storage.js';
import { NpcManager, Pickups } from './npc.js';
import { Inventory, ITEMS } from './items.js';
import { loadLook, saveLook, normalizeLook } from './character.js';
import { applyOp, createDefaultWorld, normalizeWorld, makeId, canPlace, portalPoint, footprint, portalRoomOps, clone } from '/shared/world.js';

export class Game extends EventTarget {
  constructor(canvas) {
    super();
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(45, 1, 0.1, 400);
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0x8a9a70, 2.0));
    const sun = new THREE.DirectionalLight(0xffffff, 1.4);
    sun.position.set(-0.5, 1, 0.7);
    this.scene.add(sun);
    this.scene.fog = new THREE.Fog(0x9fd8f5, 20, 48);

    this.view = new WorldView(this.scene);
    this.input = new Input();
    this.net = new Net();
    this.ctrl = new PlayerController();
    this.labels = document.getElementById('labels');
    this.player = null;
    this.remotes = new Map();

    this.world = null; this.roomId = 'main';
    this.mode = null; this.slot = null; this.dirty = false;
    this.camYaw = 0; this.camYawTarget = 0; this.zoom = 1;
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
    const sky = indoor ? new THREE.Color(0x1a1410) : new THREE.Color(settings.skyColor);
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
    const c = this.canvas;
    let painting = false, rotating = false, lastX = 0, lastCell = null;
    c.addEventListener('contextmenu', e => e.preventDefault());
    c.addEventListener('pointerdown', e => {
      if (!this.running) return;
      if (e.button === 2 || (e.button === 0 && e.altKey)) { rotating = true; lastX = e.clientX; c.setPointerCapture(e.pointerId); return; }
      if (e.button === 0 && !this.build.active) { this.tapAttack(e); return; }
      if (e.button !== 0 || !this.build.active) return;
      painting = true; lastCell = null;
      c.setPointerCapture(e.pointerId);
      const cell = this.cellAt(e);
      if (cell) { this.applyTool(cell, true); lastCell = cell.key; }
    });
    c.addEventListener('pointermove', e => {
      if (rotating) {
        if (settings.camRotate) this.camYawTarget -= (e.clientX - lastX) * 0.005 * settings.camRotateSpeed;
        lastX = e.clientX; return;
      }
      if (!this.build.active) return;
      const cell = this.cellAt(e);
      this.updateHover(cell);
      if (painting && cell && cell.key !== lastCell) {
        lastCell = cell.key;
        const e2 = this.view.ts.get(this.build.entry);
        if (this.build.tool === 'erase' || (this.build.tool === 'place' && (e2?.cat === 'ground' || e2?.cat === 'object'))) this.applyTool(cell, false);
      }
    });
    const up = () => { painting = false; rotating = false; };
    c.addEventListener('pointerup', up);
    c.addEventListener('pointercancel', up);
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

    // giro de câmera por teclado
    if (settings.camRotate) {
      if (inp.keys.has('q')) this.camYawTarget += dt * settings.camRotateSpeed * 1.5;
      if (inp.keys.has('e') && !this.nearPortal) this.camYawTarget -= dt * settings.camRotateSpeed * 1.5;
      this.camYawTarget += inp.camDelta; inp.camDelta = 0;
    } else this.camYawTarget = 0;
    this.camYaw += (this.camYawTarget - this.camYaw) * (1 - Math.exp(-10 * dt));

    const move = inp.getMove();
    this.ctrl.step(this.player, dt, move, this.camYaw, this.view);
    this.player.update(dt, this.camYaw, (x, z) => this.view.heightAt(x, z));
    this.checkPortals(move);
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
    this.camTarget.x += (this.player.x - this.camTarget.x) * sm;
    this.camTarget.z += (this.player.z - this.camTarget.z) * sm;
    this.camTarget.y += (this.player.y - this.camTarget.y) * sm;
    const dist = (indoor ? settings.camIndoorDistance : settings.camDistance) * this.zoom;
    const pitch = THREE.MathUtils.degToRad(settings.camPitch);
    const ty = this.camTarget.y + 0.7;
    this.camera.position.set(
      this.camTarget.x + Math.sin(this.camYaw) * Math.cos(pitch) * dist,
      ty + Math.sin(pitch) * dist,
      this.camTarget.z + Math.cos(this.camYaw) * Math.cos(pitch) * dist);
    this.camera.lookAt(this.camTarget.x, ty, this.camTarget.z);
    curveUniforms.uCurveCenter.value.set(this.camTarget.x, 0, this.camTarget.z);

    this.view.update(this.camYaw, dt);
    this.view.followOcean(this.camTarget.x, this.camTarget.z);
    this.renderer.render(this.scene, this.camera);

    const w = innerWidth, h = innerHeight;
    this.player.updateLabel(this.camera, w, h);
    this.npcs.updateLabels(this.camera, w, h);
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

  tapAttack(e) {
    if (!settings.tapToAttack || this.dead) return;
    const cell = this.cellAt(e);
    const p = this.player;
    if (cell) {
      // tocar perto de um NPC amigável = conversar
      const npc = this.npcs.nearestTalkable(cell.px, cell.pz, 0.9);
      if (npc && Math.hypot(npc.av.x - p.x, npc.av.z - p.z) < 2.2) { this.npcs.talk(npc); return; }
      this.attack(Math.atan2(cell.px - p.x, cell.pz - p.z));
    } else this.attack();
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
    const ke = inp.consume('key:e'), ken = inp.consume('key:enter'), ksp = inp.consume('key: '), ka = inp.consume('action');
    if (ke || ken || ksp || ka) {
      const npc = this.npcs.nearestTalkable(this.player.x, this.player.z);
      if (npc) this.npcs.talk(npc);
      else if (ksp || ka) this.attack();
    }
    if (inp.consume('key:f') || inp.consume('key:j') || inp.consume('attack')) this.attack();
    if (inp.consume('key:i')) this.emit('openinventory');
  }

  checkPortals(move) {
    const p = this.player, room = this.room;
    let near = null, nearD = 1e9;
    for (const o of Object.values(room.objects)) {
      const e = this.view.ts.get(o.t);
      if (!e || e.cat !== 'portal') continue;
      const pp = portalPoint(o, e);
      const { fw } = footprint(e);
      const dx = Math.max(0, Math.abs(p.x - pp.x) - (e.solid ? Math.max(0, fw / 2 - 0.9) : 0));
      const d = Math.hypot(dx, p.z - pp.z);
      if (d < nearD) { nearD = d; near = { o, e, d }; }
    }
    if (!this.portalArmed) { if (!near || near.d > 0.85) this.portalArmed = true; this.nearPortal = null; return; }
    this.nearPortal = near && near.d < 0.6 ? near : null;
    this.emit('nearportal', this.nearPortal);
    if (!this.nearPortal) return;
    const { o, e } = this.nearPortal;
    // direção desejada no mundo (mesma conversão do PlayerController)
    const wantX = Math.cos(this.camYaw) * move.x - Math.sin(this.camYaw) * move.y;
    const wantZ = -Math.sin(this.camYaw) * move.x - Math.cos(this.camYaw) * move.y;
    const pushing = e.solid ? (wantZ < -0.4) : (move.mag > 0.1 && Math.hypot(wantX, wantZ) > 0.1);
    const action = this.input.consume('key:e') || this.input.consume('key: ') || this.input.consume('key:enter') || this.input.consume('action');
    if (pushing || action) {
      if (!o.link) { if (action || !this._warned) this.toast('Este portal ainda não leva a lugar nenhum. Use Construir → Ligar portal.'); this._warned = true; this.portalArmed = false; return; }
      this._warned = false;
      this.enterRoom(o.link.room, o.link.x, o.link.z);
    }
  }
}

function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }
export { clone };
