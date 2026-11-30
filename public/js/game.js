// Núcleo do jogo: cena, laço principal, câmera, cômodos, construção, rede e salvamento.
import * as THREE from 'three';
import { curveUniforms, fadeUniforms, pickGround, bendPoint, curved } from './curve.js';
import { platAt } from '/shared/terrain.js';
import { WorldView } from './renderer.js';
import { Avatar, PlayerController } from './avatar.js';
import { Input } from './input.js';
import { Net } from './net.js';
import { settings, onSettings, setSetting, shownNum, bossCustom, islandCustom } from './settings.js';
import { saveGame } from './storage.js';
import { NpcManager, Pickups, Projectiles } from './npc.js';
import { InkLayer } from './ink.js';
import { pushDefaults } from './defaults-sync.js';
import { Inventory, ITEMS, weaponSvg, weaponStats, armorStats, slotKey, WEAPON_IDS, ARMOR_IDS, RECIPES, PART_IDS } from './items.js';
import { sound } from './audio.js';
import { WifiHost, WifiGuest } from './wifi.js';
import { scheduleWorldPush, pushWorld } from './world-sync.js';
// mundo padrão embutido no build (o save do dono, lido do banco do artifact)
const BUILT_WORLD = globalThis.__DEFAULT_WORLD__ || null;
const builtWorld = () => BUILT_WORLD?.world ? normalizeWorld(clone(BUILT_WORLD.world)) : null;
const NO_BREAK = new Set(['sign', 'weaponrack', 'stall', 'anvil', 'lamp', 'herbplant', 'bed', 'chair', 'table', 'dummy']);
const OBJ_HP = { tree: 6, fruittree: 6, bush: 2, rock: 9, samauma: 14, jtree: 6, fern: 2, bromelia: 1, mandacaru: 4, xiquexique: 2, drybush: 2, juazeiro: 6, caranda: 6, tuiuiu: 1, cupim: 5, pequi: 6, ipe: 6, buriti: 6 };
// aparência com as peças de armadura: tronco = roupa, pernas = short, cabeça = elmo, mãos = luvas, pés = botas
export function gearLook(look, inv) {
  const l = { ...look };
  if (!inv) return l;
  if (inv.hat && ITEMS[inv.hat]?.hat) l.hat = ITEMS[inv.hat].hat;
  if (inv.armor && ITEMS[inv.armor]) l.shirtColor = ITEMS[inv.armor].color;
  if (inv.legs && ITEMS[inv.legs]) l.pantsColor = ITEMS[inv.legs].color;
  if (inv.head && ITEMS[inv.head]) l.helmet = ITEMS[inv.head].color;
  if (inv.hands && ITEMS[inv.hands]) l.gloves = ITEMS[inv.hands].color;
  if (inv.feet && ITEMS[inv.feet]) l.boots = ITEMS[inv.feet].color;
  return l;
}
export const STATUS_ICON = { poison: '☠', fire: '🔥', sleep: '💤', paralysis: '⚡' };
export const STATUS_NAME = { poison: 'envenenado', fire: 'queimando', sleep: 'dormindo', paralysis: 'paralisado' };
import { loadLook, saveLook, normalizeLook, randomLook, EXPRESSIONS, CLOTH_SLOTS, clothOf } from './character.js';
import { MISSIONS, MISSION_FOLDERS, folderUnlocked, missionStart, saveableWorld, testRoom, MOB_TYPES, BOSS_BASE, sanitizeNpc, applyOp, createDefaultWorld, normalizeWorld, makeId, canPlace, portalPoint, footprint, portalRoomOps, clone, objCenter } from '/shared/world.js';

export class Game extends EventTarget {
  constructor(canvas) {
    super();
    this.canvas = canvas;
    // gráficos: tenta o normal; se o aparelho recusar, tenta de novo mais simples (sem antialias)
    try { this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true }); }
    catch { this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'low-power', precision: 'mediump' }); }
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(45, 1, 0.1, 400);
    Avatar.camPos = this.camera.position; Avatar.camQuat = this.camera.quaternion;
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
    this.camYaw = 0; this.zoom = +settings.camZoom || 1; this.talkZoomCur = 1; // câmera fixa (sem giro)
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
  // tela inicial: a ilha padrão passa devagar no fundo (câmera viajando sobre o mapa)
  async startAttract() {
    if (this.running || this.attract) return;
    this.attract = { t: Math.random() * 100 };
    const world = builtWorld() || createDefaultWorld(7);
    this.world = world; this.roomId = 'main';
    await this.view.setWorld(world);
    if (!this.attract) return;
    await this.view.setRoom('main');
    if (!this.attract) return;
    this.applyLook();
    // personagem do save escolhido, parado na ilha
    if (!this.titleAv) this.titleAv = new Avatar(this.scene, { name: '', look: this.look, labels: this.labels });
    this.setTitleCharacter(this._titleChar === undefined ? { inv: null } : this._titleChar);
  }
  // tela de título: mostra o personagem com a arma/armadura do save (null = espaço para save novo)
  setTitleCharacter(info) {
    this._titleChar = info;
    const av = this.titleAv;
    if (!av) return;
    // fica onde o jogador começaria (posição salva na vila, ou a chegada)
    const r = this.world?.rooms.main;
    const pos = info?.pos && r && info.pos.x > 0 && info.pos.x < r.w && info.pos.z > 0 && info.pos.z < r.h ? info.pos : r ? r.spawn : { x: 0, z: 0 };
    av.x = pos.x; av.z = pos.z;
    this._titlePos = pos;
    if (!info) { av.setVisible(false); return; }
    const inv = info.inv || { weapon: 'sword_shield' };
    const l = gearLook(info.look ? normalizeLook(info.look) : this.look, inv);
    av.setProfile('', l);
    const w = inv.weapon && ITEMS[inv.weapon]?.wtype ? inv.weapon : 'sword_shield', ws = weaponStats(w);
    av.weaponRanged = false;
    av.setWeapon(weaponSvg(w), ws ? { len: ws.len, wid: ws.wid, offhand: ws.offhand, twoHanded: ws.twoHanded, gloves: ws.gloves, color: ITEMS[w].blade } : {});
    av.setVisible(true);
  }
  attractFrame(dt) {
    const A = this.attract, r = this.world?.rooms.main;
    if (!r) { this.renderer.render(this.scene, this.camera); return; }
    A.t += dt;
    // câmera parada onde o jogo começa (ajustável nas opções da tela inicial)
    const av = this.titleAv, pos = this._titlePos || r.spawn;
    {
      const yaw = THREE.MathUtils.degToRad(settings.menuCamYaw), pitch = THREE.MathUtils.degToRad(settings.menuCamPitch), dist = settings.menuCamDist;
      const hy = this.view.heightAt(pos.x, pos.z), ty = hy + settings.menuCamHeight;
      const tx = pos.x - Math.sin(yaw) * settings.menuCamShift, tz = pos.z - Math.cos(yaw) * settings.menuCamShift;
      this.camera.position.set(tx + Math.sin(yaw) * Math.cos(pitch) * dist, ty + Math.sin(pitch) * dist, tz + Math.cos(yaw) * Math.cos(pitch) * dist);
      this.camera.lookAt(tx, ty, tz);
      if (this.camera.fov !== settings.menuCamFov) { this.camera.fov = settings.menuCamFov; this.camera.updateProjectionMatrix(); }
      curveUniforms.uCurveCenter.value.set(tx, 0, tz);
      if (av && av.group.visible) { av.rot = yaw; av.speed = 0; av.update(dt, yaw, (x, z) => this.view.heightAt(x, z)); }
      this.view.update(yaw, dt);
      this.view.animateWater(this.clock.elapsedTime);
      this.renderer.render(this.scene, this.camera);
      return;
    }
    // passeio suave em forma de 8 sobre a ilha
    const cx = r.w / 2, cz = r.h / 2, x = cx + Math.sin(A.t * 0.06) * r.w * 0.28, z = cz + Math.sin(A.t * 0.12) * r.h * 0.22;
    this.camTarget.set(x, 0, z);
    const pitch = THREE.MathUtils.degToRad(settings.camPitch + 6), dist = settings.camDistance * 1.25;
    this.camera.position.set(x, 0.7 + Math.sin(pitch) * dist, z + Math.cos(pitch) * dist);
    this.camera.lookAt(x, 0.7, z);
    curveUniforms.uCurveCenter.value.set(x, 0, z);
    this.view.update(this.camYaw, dt);
    this.view.animateWater(this.clock.elapsedTime);
    this.view.followOcean(x, z);
    this.renderer.render(this.scene, this.camera);
  }

  async startLocal(slot, data) {
    this.attract = null;
    this.stopOnline();
    this.mode = 'local'; this.slot = slot;
    // novo jogo: começa do mundo padrão do build (seu save), ou gera a praia original
    const world = data?.world ? normalizeWorld(data.world) : builtWorld() || createDefaultWorld(Math.floor(Math.random() * 1e9));
    const player = data?.player || (BUILT_WORLD?.player?.inv ? { inv: clone(BUILT_WORLD.player.inv), stats: clone(BUILT_WORLD.player.stats || {}) } : undefined);
    await this.loadWorld(world, player);
    if (data) scheduleWorldPush(() => this.running && this.mode === 'local' ? this.snapshot() : null);
    this.dirty = !data;
    if (!data) this.save();
  }

  async startOnline(host) {
    this.attract = null;
    const m = await this.net.connect(host, { name: settings.playerName, look: this.effectiveLook() });
    this.mode = 'online'; this.slot = null;
    for (const r of this.remotes.values()) r.av.dispose();
    this.remotes.clear();
    await this.loadWorld(normalizeWorld(m.world), null);
    for (const p of m.players) this.addRemote(p);
    this.toast(`Conectado a ${host || location.host} (${m.players.length + 1} jogadores)`);
  }

  // rede ativa: servidor da LAN, convidado do Wi‑Fi, ou anfitrião do Wi‑Fi (que continua salvando local)
  netOn() { return this.mode === 'online' || !!this.hosting; }
  // anfitrião: abre a sala com código; o mundo dele vale para todos
  async hostWifi(code) {
    const h = new WifiHost(this.net, () => this.world);
    await h.open(code, { name: settings.playerName, look: this.effectiveLook() });
    this.net.transport = h; this.net.online = true; this.net.id = 'host';
    this.hosting = h;
    this.sendState(true);
    this.emit('players');
    return h;
  }
  // convidado: entra na sala do código, recebe o mundo do anfitrião
  async joinWifi(code) {
    const gst = new WifiGuest(this.net);
    const m = await gst.join(code, { name: settings.playerName, look: this.effectiveLook() });
    this.net.transport = gst; this.net.online = true; this.net.id = m.id;
    this.attract = null;
    this.mode = 'online'; this.slot = null;
    for (const r of this.remotes.values()) r.av.dispose();
    this.remotes.clear();
    await this.loadWorld(normalizeWorld(m.world), null);
    for (const p of m.players) this.addRemote(p);
    this.toast(`Conectado pelo Wi‑Fi (${m.players.length + 1} jogadores)`);
  }
  // sem o artifact: anfitrião por convite (código mandado por mensagem)
  hostWifiLocal() {
    const h = new WifiHost(this.net, () => this.world);
    h.openLocal({ name: settings.playerName, look: this.effectiveLook() });
    this.net.transport = h; this.net.online = true; this.net.id = 'host';
    this.hosting = h;
    this.emit('players');
    return h;
  }
  // convidado por convite: devolve o código de resposta; `done` termina quando chega o mundo
  async joinWifiInvite(code) {
    const gst = new WifiGuest(this.net);
    const { answer, welcome } = await gst.joinInvite(code, { name: settings.playerName, look: this.effectiveLook() });
    const done = welcome.then(async m => {
      this.net.transport = gst; this.net.online = true; this.net.id = m.id;
      this.attract = null; this.mode = 'online'; this.slot = null;
      for (const r of this.remotes.values()) r.av.dispose();
      this.remotes.clear();
      await this.loadWorld(normalizeWorld(m.world), null);
      for (const p of m.players) this.addRemote(p);
      this.toast(`Conectado pelo Wi‑Fi (${m.players.length + 1} jogadores)`);
    });
    return { answer, done, cancel: () => gst.close() };
  }
  stopWifi() { this.hosting = null; this.net.close(); }

  stopOnline() {
    if (this.net.online) this.net.close();
    for (const r of this.remotes.values()) r.av.dispose();
    this.remotes.clear();
  }

  async loadWorld(world, playerState) {
    this.world = world;
    // cada save tem o seu personagem
    if (playerState?.look) this.look = normalizeLook(playerState.look);
    await this.view.setWorld(world);
    if (!this.player) this.player = new Avatar(this.scene, { name: settings.playerName, look: this.effectiveLook(), labels: this.labels });
    this.pickups.clear();
    this.inv = new Inventory(playerState?.inv || { slots: [{ id: 'sword_shield', n: 1 }, { id: 'potion', n: 2 }, { id: 'coin', n: 20 }], weapon: 'sword_shield' });
    // vida salva é guardada junto com o máximo da época: se o máximo mudou, mantém a proporção
    // (antes um save com vida 2 ficava 2 de 18 depois de aumentar a vida máxima)
    const ps = playerState, M = settings.playerMaxHp;
    this.hp = ps?.hp == null || !ps.hpMax ? M : Math.min(M, Math.max(0.5, ps.hp / ps.hpMax * M));
    this._hpMax = M;
    this.stats = playerState?.stats || {};
    // arsenal (armas guardadas na cabana): começa com as armas corpo a corpo que você já tem
    if (!Array.isArray(this.stats.arsenal)) this.stats.arsenal = [];
    this.stats.arsenal = this.stats.arsenal.filter(id => ITEMS[id]?.wtype); // armas antigas foram removidas
    if (!Array.isArray(this.stats.armors)) this.stats.armors = [];
    // guarda-roupa: peças de roupa que você tem (a que está vestida sempre entra)
    if (!Array.isArray(this.stats.wardrobe)) this.stats.wardrobe = [];
    this.addWorn(this.look);
    // armas e armaduras ficam só no arsenal (saem do inventário)
    for (const s of [...this.inv.slots]) {
      const k = ITEMS[s.id]?.kind;
      if (k === 'weapon') { if (ITEMS[s.id].wtype && !this.stats.arsenal.includes(s.id)) this.stats.arsenal.push(s.id); this.inv.slots.splice(this.inv.slots.indexOf(s), 1); }
      if (k === 'armor') { if (!this.stats.armors.includes(s.id)) this.stats.armors.push(s.id); this.inv.slots.splice(this.inv.slots.indexOf(s), 1); }
    }
    if (!this.stats.arsenal.includes('sword_shield')) this.stats.arsenal.unshift('sword_shield'); // arma inicial sempre disponível
    this.stats.missions ||= {};
    this.grantTestItems();
    if (!this.inv.weapon || !ITEMS[this.inv.weapon]?.wtype) this.inv.weapon = 'sword_shield';
    if (this.inv.armor && !this.stats.armors.includes(this.inv.armor)) this.stats.armors.push(this.inv.armor);
    this.sortInv();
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
    if (!instant) { sound.play('door'); await sleep(180); }
    this.roomId = roomId;
    await this.view.setRoom(roomId);
    const r = this.view.room;
    this.npcs.setRoom(r);
    this.regrowObjects(true); this.clearHazards();
    this.setLock(null); if (this.talk) this.endTalk(); this.endWork();
    this.projectiles?.clear();
    this.player.x = clamp(x, 0.3, r.w - 0.3); this.player.z = clamp(z, 0.3, r.h - 0.3);
    // posição salva que ficou dentro de água/parede (a ilha mudou de tamanho): vai para a chegada
    if (this.view.isBlocked(Math.floor(this.player.x), Math.floor(this.player.z), 0)) { this.player.x = r.spawn.x; this.player.z = r.spawn.z; }
    this.ctrl.vx = this.ctrl.vz = 0; this.ctrl.vy = 0; this.ctrl.climb = null;
    this.player.pose = null; // mudou de lugar: levanta (não chega deitado na missão)
    this.player.py = this.view.heightAt(this.player.x, this.player.z);
    this.portalArmed = false;
    this.camTarget.set(this.player.x, this.player.py, this.player.z);
    this.snapCamera();
    this.view.setGrid(this.build.active && settings.showGrid);
    this.applyLook();
    this.updateRemoteVisibility();
    this.emit('room', r);
    this.emit('fade', false);
    sound.setMood(r.kind === 'cave' ? 'cave' : r.kind === 'indoor' ? 'indoor' : 'beach', false);
    this.sendState(true);
  }

  get room() { return this.world?.rooms[this.roomId]; }

  // aparência por tipo de cômodo: área externa, interior ou caverna (cada um com suas configurações)
  applyLook() {
    const r = this.room;
    const kind = r?.kind || (r?.outdoor ? 'outdoor' : 'indoor');
    const far = settings.fogFar;
    let bg, fogNear, fogFar, curve, light = 1;
    if (kind === 'cave') { bg = settings.caveBg; fogNear = settings.caveFog * 0.35; fogFar = settings.caveFog; curve = settings.curveCave / 100; light = settings.caveLight / 100; }
    else if (kind === 'indoor') { bg = settings.indoorBg; fogNear = far * 2; fogFar = far * 3; curve = settings.curveIndoor / 100; }
    else { bg = settings.skyColor; fogNear = far * 0.45; fogFar = far; curve = 1; }
    const sky = new THREE.Color(bg);
    this._baseSky = sky.clone();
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
    return kind === 'cave' ? settings.camCaveDistance : kind === 'indoor' ? settings.camIndoorDistance : settings.camDistance;
  }

  onSetting(k) {
    this.applyLook();
    this.input.layout(); // divisória/joystick sempre refletem as configurações
    if (k === 'renderScale' || k === '*') this.resize();
    if (k === 'spriteRes' || k === 'shadows' || k === '*') this.world && this.view.refreshTileset();
    if (k === 'windowGlass' || k === 'windowColor' || k === 'windowOpacity') this.world && this.view.refreshTileset(); // refaz as paredes com o vidro novo
    if (k === 'showGrid') this.view.setGrid(this.build.active && settings.showGrid);
    if (k.startsWith?.('joystick') || k === '*') this.input.layoutJoystick();
    if ((k === 'playerName' || k === '*') && this.player) this.setLook(this.look);
    if (k === 'testAllItems' || k === '*') this.grantTestItems();
    if (k === 'camZoom' || k === '*') this.zoom = clamp(+settings.camZoom || 1, settings.zoomMin / 100, settings.zoomMax / 100);
    if ((k === 'playerMaxHp' || k === '*') && this.hp != null) {
      const old = this._hpMax || settings.playerMaxHp;
      this.hp = Math.min(settings.playerMaxHp, Math.max(this.dead ? 0 : 0.5, this.hp / old * settings.playerMaxHp));
      this._hpMax = settings.playerMaxHp; this.emit('hp');
    }
    if (k === 'staminaMax' || k === 'stBarUnit' || k === 'stTick' || k === 'numScale' || k === 'showHitChance' || k === '*') this.emit('stamina');
    if (k === 'hpBarUnit' || k === 'hpBarHeight' || k === 'stBarHeight' || k === 'numScale' || k === '*') this.emit('hp');
  }

  resize() {
    const w = innerWidth, h = innerHeight;
    // limita a densidade total (tela × escala) para não derrubar o FPS em celulares de alta resolução
    this.renderer.setPixelRatio(Math.min(settings.maxPixelRatio, Math.min(2, devicePixelRatio) * settings.renderScale));
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  // ---------------- operações (edição do mundo) ----------------
  async doOps(ops, { local = true } = {}) {
    const applied = [];
    for (const op of ops) if (applyOp(this.world, op)) applied.push(op);
    if (!applied.length) return false;
    if (local && this.netOn()) this.net.send({ type: 'op', ops: applied });
    this.dirty = true;
    await this.reflectOps(applied);
    return true;
  }

  async reflectOps(ops) {
    let rebuildTs = false, rebuildRoom = false, ground = false;
    for (const op of ops) {
      switch (op.type) {
        case 'ground': if (op.room === this.roomId) ground = true; break;
        case 'terrain': if (op.room === this.roomId) ground = true; break;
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
      for (const [id, g] of this.view.objMeshes) g.position.y = this.view.objY(g.position.x, g.position.z, !!this.room.objects[id]?.up);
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
    // ilhas das missões não vão para o save: quem salva no meio de uma missão volta para a vila
    const temp = this.room?.temp || this.roomId.startsWith('isl_');
    return { world: saveableWorld(this.world), player: { room: temp ? 'main' : this.roomId, x: temp ? undefined : this.player.x, z: temp ? undefined : this.player.z, rot: this.player.rot, look: this.look, inv: this.inv.toJSON(), hp: this.hp, hpMax: settings.playerMaxHp, stats: this.stats }, savedAt: Date.now() };
  }
  save() {
    if (!this.world) return;
    if (this.mode === 'online') { this.net.send({ type: 'save' }); this.dirty = false; return; }
    try {
      const size = saveGame(this.slot, this.snapshot());
      this.dirty = false; this.lastSave = performance.now();
      scheduleWorldPush(() => this.running && this.mode === 'local' ? this.snapshot() : null);
      this.emit('saved', size);
    } catch (e) {
      this.toast('Erro ao salvar: ' + e.message);
    }
  }

  // botão do menu: usa o mundo atual como padrão já (sem esperar o salvamento automático)
  async publishWorld() {
    if (this.mode !== 'local' || !this.world) return this.toast('Funciona só no jogo local.');
    this.save();
    this.toast(await pushWorld(this.snapshot(), { force: true }) ? 'Este mundo virou o padrão: entra no próximo build.' : 'Não foi possível enviar (só funciona no artifact publicado, como dono).');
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
      const prevRoom = r.room;
      if (first || m.st.room !== r.room || Math.hypot(m.st.x - r.av.x, m.st.z - r.av.z) > 5) { r.av.x = m.st.x; r.av.z = m.st.z; }
      r.room = m.st.room;
      // outros jogadores chegam e vão embora de pássaro
      if (m.st.room === this.roomId && prevRoom !== this.roomId) { r.av.setVisible(false); this.emit('remotebird', { r, mode: 'drop' }); }
      else if (prevRoom === this.roomId && m.st.room !== this.roomId && !first) this.emit('remotebird', { r, mode: 'pickup' });
      else if (!r.bird) r.av.setVisible(r.room === this.roomId);
    });
    n.on('profile', m => { const r = this.remotes.get(m.id); if (r) r.av.setProfile(m.name, m.look); this.emit('players'); });
    n.on('op', m => this.doOps(m.ops, { local: false }).then(() => { this.dirty = false; }));
    n.on('sync', async m => {
      this.world = normalizeWorld(m.world);
      await this.view.setWorld(this.world);
      await this.view.setRoom(this.world.rooms[this.roomId] ? this.roomId : 'main');
      this.emit('world');
    });
    n.on('chat', m => { const r = this.remotes.get(m.id); if (r) sound.voice(m.text, r.av.look?.voice || 'mid'); this.emit('chat', m); });
    n.on('party', m => { if (m.room === this.roomId && !this.mission && !this.cutscene && this.running) this.emit('party', m); });
    n.on('saved', () => this.emit('saved', 0));
    n.on('disconnect', () => {
      if (this.hosting) { this.hosting = null; for (const r of this.remotes.values()) r.av.dispose(); this.remotes.clear(); this.emit('players'); this.toast('Sala do Wi‑Fi fechada.'); return; }
      this.toast('Desconectado. Continuando offline.');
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
    if (!this.netOn() || !this.player) return;
    const now = performance.now();
    if (!force && now - this.lastNet < 1000 / settings.netRate) return;
    this.lastNet = now;
    const p = this.player;
    this.net.send({ type: 'state', st: { room: this.roomId, x: +p.x.toFixed(3), z: +p.z.toFixed(3), rot: +p.rot.toFixed(3), sp: +p.speed.toFixed(2) } });
  }

  sendChat(text) {
    sound.voice(text, this.look?.voice || 'mid');
    if (this.netOn()) this.net.send({ type: 'chat', text });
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
    const ok = () => this.running && this.player && !this.cutscene;
    // zona de baixo: toque rápido = ataque
    inp.on('attackTap', e => { if (!ok()) return; if (this.talk) return this.advanceTalk(); this.attackTap(); });
    // zona de cima: interagir / travar mira
    inp.on('interactTap', e => { if (!ok()) return; if (this.talk) return this.advanceTalk(); this.interactTap(e); });
    // modo tela inteira: cada gesto executa a ação escolhida nas configurações
    // pinça: aproxima/afasta a câmera; o zoom fica salvo
    inp.on('pinch', r => { if (ok()) this.zoom = clamp(this.zoom * r, settings.zoomMin / 100, settings.zoomMax / 100); });
    inp.on('pinchEnd', () => setSetting('camZoom', +this.zoom.toFixed(3)));
    inp.on('gesture', g => { if (ok()) this.gestureAction(g === 'long' ? 'invUse' : settings['gest_' + g] || 'none'); }); // segurar: só usa o item ativo
    // gestos do inventário (parte de cima)
    inp.on('invOpen', () => { if (ok() && !this.talk) this.emit('panel', { open: 'inv' }); });
    inp.on('panelStep', a => this.emit('panel', { step: a.d, side: a.side }));
    inp.on('panelTap', a => this.emit('panel', { tap: a.side }));
    inp.on('panelSwipe', a => this.emit('panel', { swipe: a.dir }));
    // inventário fixo: ↑↓ escolhe, ← usa, → joga fora
    inp.on('invStep', d => { if (ok()) this.emit('invlist', { step: d }); });
    inp.on('invUse', () => { if (ok() && !this.talk) this.emit('invlist', { use: true }); });
    inp.on('invDrop', () => { if (ok() && !this.talk) this.emit('invlist', { drop: true }); });
    inp.on('swipeV', d => { if (ok() && !this.talk) this.swipeV(d); });
    // construção
    const paint = (e, click) => {
      const cell = this.cellAt(e);
      this.updateHover(cell);
      if (!cell || cell.key === lastCell) return;
      lastCell = cell.key;
      const e2 = this.view.ts.get(this.build.entry);
      const drag = this.build.entry?.startsWith('T:') || e2?.cat === 'ground' || e2?.cat === 'object';
      if (click || this.build.tool === 'erase' || (this.build.tool === 'place' && drag)) this.applyTool(cell, click);
    };
    inp.on('buildDown', e => { if (!ok()) return; painting = true; lastCell = null; paint(e, true); });
    inp.on('buildMove', e => { if (painting) paint(e, false); });
    inp.on('buildUp', () => { painting = false; });
    inp.on('buildTap', e => { if (!ok()) return; lastCell = null; paint(e, true); });
    inp.on('hover', e => { if (this.build.active && !painting) this.updateHover(this.cellAt(e)); });
    c.addEventListener('pointerleave', () => this.view.showCursor(null));
    c.addEventListener('wheel', e => {
      e.preventDefault();
      this.zoom = clamp(this.zoom * (e.deltaY > 0 ? 1.1 : 0.9), settings.zoomMin / 100, settings.zoomMax / 100);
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
    } else if (b.tool === 'place' && (e?.cat === 'ground' || b.entry?.startsWith('T:'))) {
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
    if (b.entry?.startsWith('T:')) { await this.terrainTool(b.entry.slice(2), cell, isClick); this.updateHover(cell); return; }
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
      if (this.player && (this.player.y || 0) > this.view.heightAt(cell.x + 0.5, cell.z + 0.5) + 0.5) obj.up = true; // em cima da laje onde você está
      if (b.flip) obj.flip = true;
      if (!canPlace(room, obj, this.view.ts, this.view.occ)) return;
      await this.doOps([{ type: 'place', room: this.roomId, obj }]);
      if (e.cat === 'portal') this.emit('portalplaced', this.room.objects[obj.id]);
    }
    this.updateHover(cell);
  }

  // ferramentas de terreno: subir/descer níveis, rampas e plataformas
  async terrainTool(kind, cell, isClick) {
    const r = this.room, b = this.build;
    const s = Math.max(b.brush, kind === 'raise' || kind === 'lower' || kind === 'flat' ? +settings.brushSize || 1 : 1), o = Math.floor((s - 1) / 2);
    const cells = [];
    for (let dz = 0; dz < s; dz++) for (let dx = 0; dx < s; dx++) { const x = cell.x - o + dx, z = cell.z - o + dz; if (x >= 0 && z >= 0 && x < r.w && z < r.h) cells.push([x, z]); }
    const lv = (x, z) => (r.lv && x >= 0 && z >= 0 && x < r.w && z < r.h) ? r.lv[z * r.w + x] : 0;
    const pl = (x, z) => (r.plat && x >= 0 && z >= 0 && x < r.w && z < r.h) ? r.plat[z * r.w + x] : 0;
    const { x, z } = cell, L = lv(x, z);
    let op;
    const m = b.smat || 0;
    if (kind === 'raise') op = { cells, set: { dlv: 1, ramp: 0, wm: m } };
    else if (kind === 'lower') op = { cells, set: { dlv: -1, ramp: 0 } };
    else if (kind === 'flat') op = { cells, set: { lv: 0, ramp: 0, plat: 0, wm: 0, pm: 0 } };
    else if (kind === 'paint') op = { cells, set: lv(x, z) || (r.ramp && r.ramp[z * r.w + x]) ? { wm: m } : { pm: m } };
    else if (kind === 'noplat') op = { cells: [[x, z]], set: { plat: 0, ramp: 0 } };
    else if (kind === 'ramp') {
      const dirs = [[1, 0, -1], [2, 1, 0], [3, 0, 1], [4, -1, 0]].filter(([, dx, dz]) => lv(x + dx, z + dz) === L + 1);
      if (!dirs.length) { if (isClick) this.toast('A rampa precisa de um vizinho um nível mais alto (use ⬆ Subir ao lado).'); return; }
      // se já é rampa, gira para a próxima direção possível
      const cur = r.ramp ? r.ramp[z * r.w + x] : 0, i = dirs.findIndex(d => d[0] === cur);
      op = { cells: [[x, z]], set: { ramp: dirs[(i + 1) % dirs.length][0], wm: m } };
    } else if (kind === 'plat') {
      // nível da plataforma: o de uma plataforma vizinha, ou o topo vizinho mais alto
      let P = 0;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) P = Math.max(P, pl(x + dx, z + dz));
      if (!P) for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) P = Math.max(P, lv(x + dx, z + dz));
      if (P <= L) P = L + 1;
      op = { cells: [[x, z]], set: { plat: P, pm: m } };
    }
    if (op) await this.doOps([{ type: 'terrain', room: this.roomId, ...op }]);
  }

  // transparência: penhascos/plataformas entre a câmera e o jogador, e tudo acima quando ele está embaixo de uma plataforma
  updateFade() {
    const p = this.player, U = fadeUniforms, r = this.room;
    const terrain = !!(r && (r.lv || r.plat));
    U.uFadeWalls.value = terrain && settings.fadeWalls ? 1 : 0;
    U.uFadeObj.value = settings.fadeObjects ? 1 : 0;
    U.uFadeOn.value = U.uFadeWalls.value || U.uFadeObj.value ? 1 : 0;
    U.uFadeKeep.value = settings.fadeOpacity / 100;
    U.uFadeRadius.value = settings.fadeRadius / 100;
    U.uFadeShape.value.set(settings.fadeWidth / 100, settings.fadeTall / 100);
    U.uFadeOffset.value = settings.fadeOffsetY / 50; // % da tela -> NDC
    U.uFadeSoft.value = Math.max(0.001, settings.fadeSoft / 100);
    U.uFadeMargin.value = settings.fadeMargin;
    U.uFadeMinH.value = settings.fadeMinHeight;
    this.updateInterior();
    const y = p.y || 0;
    U.uFadeFeet.value = y;
    // embaixo de plataforma (procura na célula e em volta, para não piscar na borda)
    let cut = 1e9;
    if (terrain && r.plat && settings.fadeUnder) {
      const lh = +settings.levelHeight || 1, cx = Math.floor(p.x), cz = Math.floor(p.z);
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
        if ((dx || dz) && Math.hypot(cx + 0.5 + dx - p.x, cz + 0.5 + dz - p.z) > 0.95) continue;
        const P = platAt(r, cx + dx, cz + dz) * lh;
        if (P && P > y + 0.9) cut = Math.min(cut, P - 0.3);
      }
    }
    U.uFadeCutOn.value = cut < 1e8 ? 1 : 0; U.uFadeCut.value = cut;
    if (!U.uFadeOn.value) return;
    const v = this._fadeV || (this._fadeV = new THREE.Vector3());
    this.camera.updateMatrixWorld();
    bendPoint(v.set(p.x, y + 0.8, p.z), v);
    v.applyMatrix4(this.camera.matrixWorldInverse);
    U.uFadeDepth.value = -v.z;
    v.applyMatrix4(this.camera.projectionMatrix);
    U.uFadeScreen.value.set(v.x, v.y);
    const sz = this._fadeSz || (this._fadeSz = new THREE.Vector2());
    this.renderer.getDrawingBufferSize(sz);
    U.uFadeRes.value.copy(sz);
  }

  // casa onde o jogador está: células com teto (laje) cercadas de paredes, achadas a partir da célula dele
  findInterior() {
    const r = this.room, p = this.player;
    if (!r?.plat || !r.lv) return null;
    const lh = +settings.levelHeight || 1, W = r.w;
    const ok = (x, z) => x >= 0 && z >= 0 && x < W && z < r.h && r.plat[z * W + x] > 0 && !r.lv[z * W + x] && !(r.ramp && r.ramp[z * W + x]);
    // célula do jogador, ou a vizinha mais perto (encostado numa parede fina ele fica na célula da parede)
    let cx = Math.floor(p.x), cz = Math.floor(p.z);
    if (!ok(cx, cz)) {
      const c = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dz]) => [cx + dx, cz + dz]).filter(([x, z]) => ok(x, z) && Math.abs(x + 0.5 - p.x) < 1.2 && Math.abs(z + 0.5 - p.z) < 1.2)
        .sort((a, b) => Math.hypot(a[0] + 0.5 - p.x, a[1] + 0.5 - p.z) - Math.hypot(b[0] + 0.5 - p.x, b[1] + 0.5 - p.z))[0];
      if (!c) return null;
      [cx, cz] = c;
    }
    if (r.plat[cz * W + cx] * lh < (p.y || 0) + 1) return null;
    const seen = new Set([cz * W + cx]), q = [[cx, cz]], cells = [];
    let walls = 0, open = 0;
    while (q.length) {
      const [x, z] = q.pop(); cells.push([x, z]);
      if (cells.length > 400) return null;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, nz = z + dz, k = nz * W + nx;
        if (seen.has(k)) continue;
        if (ok(nx, nz)) { seen.add(k); q.push([nx, nz]); }
        else if (nx >= 0 && nz >= 0 && nx < W && nz < r.h && r.lv[k]) walls++; else open++;
      }
    }
    if (walls < (walls + open) * 0.6) return null; // ponte ou varanda, não casa
    let x0 = 1e9, z0 = 1e9, x1 = -1, z1 = -1, zs = -1, P = 1e9;
    const isWall = (x, z) => x >= 0 && z >= 0 && x < W && z < r.h && r.lv[z * W + x] > 0;
    for (const [x, z] of cells) {
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z);
      if (!(isWall(x - 1, z) && isWall(x + 1, z))) zs = Math.max(zs, z); // porta na parede sul não conta
      P = Math.min(P, r.plat[z * W + x]);
    }
    if (zs < 0) zs = z1;
    return { key: x0 + ',' + z0 + ',' + x1 + ',' + z1, box: [x0 - 0.55, z0 - 0.55, x1 + 1.55, z1 + 1.55], roof: P * lh - 0.04, south: zs + 1.15 };
  }
  updateInterior() {
    const U = fadeUniforms, dt = this._lastDt || 0.016;
    const inside = (settings.houseView || settings.houseHide) && !this.build.active ? this.findInterior() : null;
    if (inside) { this.interior = inside; U.uInBox.value.set(...inside.box); U.uInRoof.value = inside.roof; U.uInSouth.value = inside.south; }
    U.uInHide.value = inside && settings.houseHide ? 1 : 0;
    // móveis embaixo de um teto só aparecem com você dentro dessa casa
    const r = this.room, key = inside?.key || '';
    if (r?.plat && this._indoorKey !== key + this.view.version + settings.houseFurnitureOutside) {
      this._indoorKey = key + this.view.version + settings.houseFurnitureOutside;
      const b = inside?.box;
      for (const [id, g] of this.view.objMeshes) {
        const o = r.objects[id];
        if (!o || o.up || !r.plat[o.z * r.w + o.x] || r.lv[o.z * r.w + o.x]) continue;
        // por opção os móveis aparecem também de fora (vistos pelos janelões); senão só com você dentro dessa casa
        g.visible = settings.houseFurnitureOutside || (!!b && o.x + 0.5 >= b[0] && o.x + 0.5 <= b[2] && o.z + 0.5 >= b[1] && o.z + 0.5 <= b[3]);
      }
    }
    const k = 1 - Math.exp(-dt / Math.max(0.02, settings.houseFadeTime / 3));
    const tgt = inside && settings.houseView ? settings.houseDark / 100 : 0;
    U.uInOn.value += (tgt - U.uInOn.value) * k;
    if (U.uInOn.value < 0.002) { U.uInOn.value = 0; if (!inside) this.interior = null; }
    this.houseZoomCur = (this.houseZoomCur || 1) + ((inside && settings.houseView ? settings.houseZoom / 100 : 1) - (this.houseZoomCur || 1)) * k;
    if (this._baseSky && this.scene.background) this.scene.background.copy(this._baseSky).lerp(new THREE.Color(0, 0, 0), U.uInOn.value);
  }

  // ---------------- laço principal ----------------
  frame() {
    const dt = Math.min(0.05, this.clock.getDelta());
    if (this.titleAv && !this.attract) { this.titleAv.dispose(); this.titleAv = null; }
    this._lastDt = dt;
    if ((!this.running || !this.player) && this.attract) return this.attractFrame(dt);
    if (!this.running || !this.player) { this.renderer.render(this.scene, this.camera); return; }
    const inp = this.input;

    let move = inp.getMove();
    if (this.workNpc && move.mag > 0.35) this.endWork(); // andar sai da conversa de trabalho
    if (this.talk || this.dead || this.cutscene) move = { x: 0, y: 0, mag: 0 };
    move = this.statusFrame(dt, move);
    move = this.hazardFrame(dt, move);
    if ((this._regrowT = (this._regrowT || 0) - dt) <= 0) { this._regrowT = 1; this.regrowObjects(); }
    if (this.lockTarget()) move.mag *= settings.lockStrafe / 100;
    if (this.player?.attackT > 0) move.mag *= 1 - settings.swingSlow / 100; // o golpe pesa: anda mais devagar golpeando
    if (this.player.pose && (move.mag > 0.25 || this.dead)) this.player.pose = null; // mexeu: levanta
    if (!this.player.pose) this.ctrl.step(this.player, dt, move, this.camYaw, this.view);
    else this.player.speed = 0;
    this.updateLock(move);
    this.player.hideWeapon = !!(this.workNpc || this.talk || this.cutscene);
    // na vila (ilha principal) a arma fica guardada; por opção, sempre guardada
    // entrou/saiu do quadrado de treino: pega ou guarda a arma
    const training = this.inTraining();
    if (training !== this._wasTraining && this.roomId === 'main') { if (this._wasTraining !== undefined) { this.floatText(this.player.x, this.player.z, training ? '⚔️ Treino!' : 'Arma guardada', training ? 'alert' : 'miss', this.player.h + 0.3); sound.play('equip'); } this._wasTraining = training; }
    const village = settings.sheathInVillage && this.roomId === 'main' && !training;
    const sheath = settings.sheathAlways || village || this.player.hideWeapon;
    this.player.sheath = sheath ? (this.player.hideWeapon && !settings.sheathAlways && !village ? 'hidden' : settings.sheathStyle) : null;
    this.player.update(dt, this.camYaw, (x, z, y) => this.view.surfaceAt(x, z, y));
    this.checkPortals();
    this.updateFocus();
    this.combatFrame(dt);
    // hit-stop: congela inimigos e projéteis por um instante quando um golpe acerta
    // câmera lenta curta ao derrotar um inimigo
    const slow = this.slowmoT > 0 ? (this.slowmoT -= dt, settings.killSlowmoScale / 100) : 1;
    const simDt = (this.hitStop > 0 ? (this.hitStop -= dt, dt * 0.05) : dt) * slow;
    // golpes com atraso (o dano sai no meio do movimento da arma)
    if (this.pendingHits?.length) for (const ph of [...this.pendingHits]) { ph.t -= dt; if (ph.t <= 0) { this.pendingHits.splice(this.pendingHits.indexOf(ph), 1); ph.fn(); } }
    this.camPunch = (this.camPunch || 0) * Math.exp(-dt * 9);
    if (this.input.enabled) { this.npcs.update(simDt); this.projectiles.update(simDt); }
    this.updateBossBar();
    this.updateSound(dt);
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
      r.av.update(dt, this.camYaw, (x, z, y) => this.view.surfaceAt(x, z, y));
    }

    // câmera
    const indoor = !this.room.outdoor;
    const sm = 1 - Math.exp(-settings.camSmooth * dt);
    // foco: o jogador, ou o meio da conversa com um NPC (com zoom)
    let fx = this.player.x, fz = this.player.z, offset = settings.camOffset;
    const lt = this.lockTarget();
    const wn = this.workNpc;
    if (wn && !this.talk) {
      // enquadra o NPC de trabalho à esquerda (settings.workNpcX % da largura) com ele inteiro na tela
      const fov = THREE.MathUtils.degToRad(settings.camFov), tanF = Math.tan(fov / 2), asp = innerWidth / innerHeight;
      const need = (wn.av.h + 0.5) / (2 * tanF * settings.workNpcHeight / 100); // distância para o NPC ocupar essa fração da altura
      this.workZoom = need / Math.max(0.1, this.camDistanceFor(this.room) * this.zoom);
      const shift = (0.5 - settings.workNpcX / 100) * 2 * need * tanF * asp;
      fx = wn.av.x + shift; fz = wn.av.z; offset = 0;
      this.workLookY = wn.av.h * 0.5 - 0.7; // olha para o meio do NPC
    } else this.workLookY = 0;
    if (this.talk) { fx = (fx + this.talk.npc.av.x) / 2; fz = (fz + this.talk.npc.av.z) / 2; offset = 0.2; }
    else if (lt) { const k = settings.lockFrame / 100; fx += (lt.av.x - fx) * k; fz += (lt.av.z - fz) * k; } // enquadra jogador e alvo
    // mira travada: se o jogador ou o alvo chegam perto da borda, a câmera se afasta;
    // quando eles se aproximam de novo, volta ao zoom normal
    if (lt && settings.lockAutoZoom) {
      const W = innerWidth, H = innerHeight, mx = W * settings.lockEdge / 100, mt = H * (settings.lockEdge / 100 + 0.08), mb = H * settings.lockEdge / 100;
      const out = q => !q.ok || q.x < mx || q.x > W - mx || q.y < mt || q.y > H - mb;
      const calm = q => q.ok && q.x > mx * 2 && q.x < W - mx * 2 && q.y > mt + mx && q.y < H - mb * 2;
      const a = this.screenOf(this.player.x, 0.7, this.player.z), b = this.screenOf(lt.av.x, lt.av.h * 0.5, lt.av.z);
      if (out(a) || out(b)) this.lockZoom = Math.min(settings.lockZoomMax / 100, (this.lockZoom || 1) + dt * 1.6);
      else if (calm(a) && calm(b)) this.lockZoom = Math.max(1, (this.lockZoom || 1) - dt * 0.8);
    } else this.lockZoom = 1;
    const zt = this.talk ? settings.talkZoom / 100 : wn ? this.workZoom : lt ? (this.lockZoom || 1) : 1;
    this.talkZoomCur += (zt - this.talkZoomCur) * (1 - Math.exp(-5 * dt));
    this.camTarget.x += (fx - this.camTarget.x) * sm;
    this.camTarget.z += (fz - this.camTarget.z) * sm;
    this.camTarget.y += (this.player.y - this.camTarget.y) * sm;
    this.camFocus.z += ((offset * this.talkZoomCur) - this.camFocus.z) * sm;
    const dist = this.camDistanceFor(this.room) * this.zoom * this.talkZoomCur * (this.houseZoomCur || 1) * (1 - (this.camPunch || 0));
    const pitch = THREE.MathUtils.degToRad(this.talk ? settings.camPitch * 0.8 : settings.camPitch);
    this.workLookCur = (this.workLookCur || 0) + ((this.workLookY || 0) - (this.workLookCur || 0)) * sm;
    const ty = this.camTarget.y + 0.7 + this.workLookCur;
    const lz = this.camTarget.z + this.camFocus.z; // desloca o olhar para o personagem ficar mais acima na tela
    this.camera.position.set(this.camTarget.x, ty + Math.sin(pitch) * dist, lz + Math.cos(pitch) * dist);
    // tremor da tela (golpes): deslocamento aleatório que decai
    let shx = 0, shy = 0;
    if (this.shakeT > 0) {
      this.shakeT -= dt;
      const k = Math.max(0, this.shakeT / this.shakeDur) * this.shakeAmp;
      shx = (Math.random() * 2 - 1) * k; shy = (Math.random() * 2 - 1) * k;
      this.camera.position.x += shx; this.camera.position.y += shy;
    }
    this.camera.lookAt(this.camTarget.x + shx * 0.5, ty + shy * 0.5, lz);
    curveUniforms.uCurveCenter.value.set(this.camTarget.x, 0, this.camTarget.z);

    this.view.update(this.camYaw, dt);
    this.view.animateWater(this.clock.elapsedTime);
    this.drawInk(this.clock.elapsedTime);
    this.drawDebug(this.clock.elapsedTime);
    this.updateFps(dt);
    this.view.followOcean(this.camTarget.x, this.camTarget.z);
    if ((this._cullT = (this._cullT || 0) - dt) <= 0) {
      this._cullT = 0.2;
      const R = settings.drawCull && this.room?.outdoor ? this.scene.fog.far + settings.drawCullMargin : 0;
      this.view.cullFar(this.camTarget.x, this.camTarget.z, R, [...this.npcs.list.values()].map(s => s.av));
    }
    this.updateFade();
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
  effectiveLook() { return gearLook(this.look, this.inv); }
  // proteção somada de todas as peças vestidas (máx. 90%)
  armorDef() { return Math.min(90, (this.inv?.worn() || []).reduce((a, id) => a + (armorStats(id)?.def || 0), 0)); }

  // guarda as peças vestidas no guarda-roupa (o que você escolheu ao criar o personagem também conta)
  addWorn(look) {
    const W = this.stats.wardrobe ||= [];
    for (const slot of Object.keys(CLOTH_SLOTS)) if (look[slot] && look[slot] !== 'none') { const k = clothOf(look, slot); if (!W.includes(k)) W.push(k); }
  }
  buyCloth(key, price) {
    if ((this.stats.wardrobe || []).includes(key)) return true;
    if (!this.pay(price)) return false;
    (this.stats.wardrobe ||= []).push(key); this.dirty = true; sound.play('pickup'); this.emit('inventory'); return true;
  }
  setLook(look) {
    this.look = normalizeLook(look);
    this.addWorn(this.look);
    this.dirty = true;
    saveLook(this.look);
    this.player?.setProfile(settings.playerName, this.effectiveLook());
    this.net.send({ type: 'profile', name: settings.playerName, look: this.effectiveLook() });
  }

  // ---------------- toque: ataque, mira travada e interação ----------------
  attackTap() {
    if (this.dead) return;
    if (this.status?.sleep) { this.status.sleep.t -= settings.sleepTapWake; this.floatText(this.player.x, this.player.z, 'acorda!', 'miss', this.player.h); return; }
    if (this.frozen) return;
    const t = this.lockTarget();
    this.attack(t ? Math.atan2(t.av.x - this.player.x, t.av.z - this.player.z) : undefined);
  }

  lockTarget() {
    const s = this.lock;
    if (!s) return null;
    if (s.deadUntil || this.npcs.list.get(s.def.id) !== s || Math.hypot(s.av.x - this.player.x, s.av.z - this.player.z) > settings.lockRange * settings.lockBreak / 100) {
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
      const ROLE = { vendor: ['Comprar com', 'shop'], smith: ['Ferreiro', 'smith'], quest: ['Missões com', 'missions'], net: ['Multijogador com', 'net'] }[s.def.role];
      if (d <= R) out.push({ kind: 'npc', ref: s, d, x: s.av.x, z: s.av.z, label: ROLE ? `${ROLE[0]} ${s.def.name}` : `Conversar com ${s.def.name}`,
        act: ROLE ? () => this.startWork(s) : () => this.startTalk(s) });
    }
    for (const it of this.pickups.items) {
      if (it.room !== this.roomId) continue;
      const d = Math.hypot(it.x - p.x, it.z - p.z);
      if (d <= R) out.push({ kind: 'item', ref: it, d: d - 0.3, x: it.x, z: it.z, label: `Pegar: ${ITEMS[it.id]?.name || it.id}`, act: () => this.pickups.take(it) });
    }
    for (const o of Object.values(this.room.objects)) {
      if (this.destroyed?.has(o.id)) continue;
      const en = this.view.ts.get(o.t);
      if (!en) continue;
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
    const bias = { npc: -1.0, item: -0.35, loot: -0.3, chest: -0.2, portal: -0.25, obj: 0 };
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
    }
    for (const it of this.pickups.items) if (it.room === this.roomId) consider('item', it, it.x, it.z, 0.6, 0.6);
    for (const o of Object.values(this.room.objects)) {
      if (this.destroyed?.has(o.id)) continue;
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
      if (d > settings.lockRange) continue;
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

  gestureAction(a) {
    if (a === 'none') return;
    if (this.workNpc && !this.talk) return; // no menu do NPC de trabalho os gestos não atacam
    if (this.talk && (a === 'attack' || a === 'interact')) return this.advanceTalk();
    if (this.talk || this.dead) return;
    switch (a) {
      case 'attack': if (settings.noVillageAttack && this.peaceful()) { if (this.lock) this.setLock(null); const f = this.focus; if (f && f.kind !== 'lock') f.act(); return; } return this.attackTap(); // na vila o toque interage (sem travar mira)
      case 'interact': { const t = this.tapAction(); if (t) return t.act(); return; }
      case 'lock': if (this.lock) return this.cycleLock(1); if (this.lockCand) return this.setLock(this.lockCand); return this.toast('Nenhum inimigo por perto.');
      case 'unlock': return this.setLock(null);
      case 'invUse': return this.emit('invlist', { use: true });
      case 'invDrop': return this.emit('invlist', { drop: true });
      case 'invNext': return this.emit('invlist', { step: 1 });
      case 'invPrev': return this.emit('invlist', { step: -1 });
      case 'menu': return this.emit('openmenu');
      case 'emote': return this.emit('emotes');
      case 'arsenal': return this.emit('arsenal');
    }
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
    const top = this.screenOf(t.av.x, t.av.y + t.av.h + 0.2, t.av.z);
    el.hidden = !top.ok;
    el.style.transform = `translate(${top.x.toFixed(1)}px, ${top.y.toFixed(1)}px) translate(-50%, -100%)`;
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
      case 'fruittree': return give('coin', 0.5, 'Nenhum coco caiu.');
      case 'tree': return give('coin', 0.2, 'O coqueiro balançou.');
      case 'rock': return give('coin', 0.3, 'Só areia embaixo da pedra.');
      case 'bush': return this.toast('Só folhas.');
      case 'sign': sound.play('sign'); return this.emit('sign', o);
      case 'herbplant': case 'crystal': case 'mushroom': return this.pickHerb(o);
      case 'weaponrack': sound.play('equip'); return this.emit('arsenal');
      case 'bed': this.heal(settings.playerMaxHp); this.stamina = settings.staminaMax; this.emit('stamina'); this.strikePose(o, 'lie'); return this.toast('Você deitou. Vida e stamina cheias.');
      case 'chair': case 'wchair': case 'stool': case 'bench': this.stamina = settings.staminaMax; this.emit('stamina'); return this.strikePose(o, 'sit');
      case 'lamp': this.stamina = settings.staminaMax; this.emit('stamina'); return this.toast('Você descansou na sombra. Stamina cheia.');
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
    // linhas leves: traço fino e contínuo, translúcido, sem contorno nem tremor
    const T = { width: 0.022, outline: false, jitter: 0 };
    // interação: linha e contorno podem ser desligados separadamente
    const IL = settings.interactLine, IC = settings.interactCircle;
    if ((IL || IC) && this.tapNow?.kind === 'lock' && this.lockCand) {
      const c = this.lockCand;
      if (IL) ink.line([[p.x, p.z], [c.av.x, c.av.z]], { ...T, color: BLOOD, alpha: 0.45 });
      if (IC) ink.poly(c.av.x, c.av.z, 0.42, 20, { ...T, color: BLOOD, alpha: 0.6 });
    }
    if ((IL || IC) && this.focus && !this.talk && this.tapNow === this.focus) {
      const f = this.focus;
      if (IL) ink.line([[p.x, p.z], [f.x, f.z]], { ...T, color: PINK, alpha: 0.5 });
      if (IC) ink.poly(f.x, f.z, 0.34, 20, { ...T, color: PINK, alpha: 0.7 });
    }
    const t = this.lockTarget();
    // mira travada: linha até o alvo + círculo em volta dele (além da seta acima)
    if (t && settings.lockLine) {
      ink.line([[p.x, p.z], [t.av.x, t.av.z]], { ...T, width: 0.028, color: BLOOD, alpha: 0.55 });
      ink.poly(t.av.x, t.av.z, 0.5, 24, { ...T, width: 0.03, color: BLOOD, alpha: 0.75 });
    }
    // aviso dos ataques inimigos (linha da investida, alcance do golpe, área do chefe)
    if (settings.aiTelegraph) for (const s of this.npcs.list.values()) {
      const tl = s.tele;
      if (!tl || s.deadUntil) continue;
      const a = 0.35 + 0.5 * tl.prog, dx = Math.sin(tl.dir), dz = Math.cos(tl.dir);
      if (tl.slam) ink.poly(tl.x, tl.z, tl.reach * Math.min(1, 0.3 + tl.prog), 28, { ...T, width: 0.05, color: BLOOD, alpha: a });
      else if (tl.type === 'charger') ink.line([[tl.x, tl.z], [tl.x + dx * 4.2, tl.z + dz * 4.2]], { ...T, width: 0.06, color: BLOOD, alpha: a });
      else if (tl.type === 'ranged' || tl.type === 'boss') ink.line([[tl.x, tl.z], [tl.x + dx * 3, tl.z + dz * 3]], { ...T, width: 0.03, color: BLOOD, alpha: a * 0.8 });
      else ink.sector(tl.x, tl.z, tl.dir, 1.2, tl.reach + 0.3, { ...T, width: 0.04, color: BLOOD, alpha: a });
    }
    // contorno do golpe: a direção, a abertura e o alcance reais do último ataque (tipo de arma + movimento)
    const sw = this.lastSwing;
    if (settings.showAttackArc && p.attackT > 0 && sw) ink.sector(p.x, p.z, sw.rot, Math.min(sw.arc, Math.PI * 1.999), sw.range, { width: 0.025, outline: false, jitter: 0, color: BONE, alpha: 0.6 });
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
  // números flutuantes: o dano sobe numa parábola (sobe e cai para o lado);
  // "errou" faz uma parábola para baixo; o resto (cura, alertas) só sobe
  floatText(x, z, text, cls, h = 1.4) {
    const el = document.createElement('div');
    el.className = 'floater ' + (cls || '');
    el.textContent = text;
    this.labels.appendChild(el);
    const side = Math.random() < 0.5 ? -1 : 1;
    const arc = settings.floatArc ? (cls === 'dmg' ? 'up' : cls === 'miss' ? 'down' : null) : null;
    const f = { el, x: x + (Math.random() - 0.5) * 0.3, z, y: h + 0.2, t: 0, arc, ox: 0, oy: 0, life: arc ? 0.85 : 0.9,
      vx: side * (50 + Math.random() * 50), vy: arc === 'up' ? -330 : arc === 'down' ? 30 : 0, gy: arc === 'up' ? 820 : 520 };
    this.floaters.push(f);
    if (this.floaters.length > 40) { const o = this.floaters.shift(); o.el.remove(); }
  }

  // balão de impacto de quadrinho (sem texto) no ponto do golpe
  comicHit(x, z, h, big) {
    // só no golpe que acerta; quando o inimigo é derrotado não aparece balão
    if (big || !settings.hitComic || settings.hitComicOpacity <= 0) return;
    const el = document.createElement('div');
    el.className = 'comic' + (big ? ' big' : '');
    el.style.setProperty('--sz', settings.hitComicSize * (big ? 1.35 : 1) + 'px');
    el.innerHTML = `<svg viewBox="-50 -50 100 100"><path d="${COMIC_STAR}" /></svg>`;
    this.labels.appendChild(el);
    this.floaters.push({ el, comic: true, x: x + (Math.random() - 0.5) * 0.25, z, y: h * 0.6, t: 0, life: 0.55, rot: (Math.random() - 0.5) * 30 });
  }

  updateFloaters(dt) {
    for (let i = this.floaters.length - 1; i >= 0; i--) {
      const f = this.floaters[i];
      f.t += dt;
      if (f.t > f.life) { f.el.remove(); this.floaters.splice(i, 1); continue; }
      const k = f.t / f.life;
      if (f.comic) {
        const s = this.screenOf(f.x, f.y, f.z);
        const sc = k < 0.25 ? 0.4 + k / 0.25 * 0.9 : 1.3 - (k - 0.25) * 0.4;
        f.el.style.transform = `translate(${s.x.toFixed(1)}px, ${s.y.toFixed(1)}px) translate(-50%, -50%) rotate(${f.rot}deg) scale(${sc.toFixed(3)})`;
        f.el.style.opacity = String((settings.hitComicOpacity / 100) * (k > 0.8 ? (1 - k) / 0.2 : 1));
        continue;
      }
      if (f.arc) { f.vy += f.gy * dt; f.ox += f.vx * dt; f.oy += f.vy * dt; } else f.y += dt * 0.9;
      const s = this.screenOf(f.x, f.y, f.z);
      f.el.style.transform = `translate(${(s.x + f.ox).toFixed(1)}px, ${(s.y + f.oy).toFixed(1)}px) translate(-50%, -50%) scale(${(1 + Math.max(0, 0.3 - f.t)).toFixed(3)})`;
      f.el.style.opacity = String(Math.max(0, Math.min(1, (1 - k) / 0.35)));
    }
  }

  // ---------------- teste de desempenho ----------------
  async runAction(name) {
    if (name === 'publishDefaults') return this.toast(await pushDefaults() ? 'Configurações enviadas: viram o padrão no próximo build.' : 'Não foi possível enviar (só funciona no artifact publicado, como dono).');
    if (!this.running || !this.room) return this.toast('Entre em um mundo primeiro.');
    if (name === 'testRoom') { this.emit('closemodal'); const r = testRoom(this.world); this.mission = null; await this.enterRoom(r.id, r.spawn.x, r.spawn.z); return this.emit('testpanel'); }
    if (name.startsWith('visit:')) { this.emit('closemodal'); return this.visitIsland(name.slice(6)); }
    if (name === 'testDeath') { this.emit('closemodal'); if (!this.dead && !this.cutscene) { this.hp = 0; this.emit('hp'); this.die(); } return; }
    if (name === 'buildFlatten') {
      const r = this.room, cells = [];
      for (let z = 0; z < r.h; z++) for (let x = 0; x < r.w; x++) cells.push([x, z]);
      await this.doOps([{ type: 'terrain', room: r.id, cells, set: { lv: 0, ramp: 0, plat: 0, wm: 0, pm: 0 } }]);
      return this.toast('Estruturas removidas da sala.');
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

  updateFps(dt) {
    const f = this.fps;
    f.frames++; f.t += dt;
    if (f.t < 0.5) return;
    if (f.el) {
      f.el.hidden = !settings.showFps;
      const v = Math.round(f.frames / f.t);
      f.el.textContent = v + ' fps';
      f.el.classList.toggle('bad', v < 25); f.el.classList.toggle('mid', v >= 25 && v < 45);
    }
    f.frames = 0; f.t = 0;
  }

  updateWeapon() {
    if (this.player) this.player.weaponRanged = !!ITEMS[this.inv.weapon]?.ranged;
    const ws = this.inv.weapon ? weaponStats(this.inv.weapon) : null;
    this.player?.setWeapon(this.inv.weapon ? weaponSvg(this.inv.weapon) : null, ws ? { len: ws.len, wid: ws.wid, offhand: ws.offhand, twoHanded: ws.twoHanded, gloves: ws.gloves, color: ITEMS[this.inv.weapon].blade } : {});
  }

  // ---------------- arsenal, loja, ferreiro e missões ----------------
  // teste: começa com todas as armas no arsenal, as armaduras e poções
  grantTestItems() {
    if (!settings.testAllItems || !this.inv) return;
    for (const id of WEAPON_IDS) if (!this.stats.arsenal.includes(id)) this.stats.arsenal.push(id);
    for (const id of ARMOR_IDS) if (!this.stats.armors.includes(id)) this.stats.armors.push(id);
    for (const id of PART_IDS) if (this.inv.count(id) < 5) this.inv.add(id, 5 - this.inv.count(id));
    if (this.inv.count('potion') < 10) this.inv.add('potion', 10 - this.inv.count('potion'));
    this.sortInv(); this.emit('inventory');
  }
  // ordem do inventário: arma, poções, armaduras, moedas
  sortInv() {
    const rank = id => ({ weapon: 0, food: 1, armor: 2, hat: 3, money: 9 }[ITEMS[id]?.kind] ?? 5);
    this.inv.slots.sort((a, b) => rank(a.id) - rank(b.id));
  }
  addToArsenal(id) {
    if (!this.stats.arsenal.includes(id)) this.stats.arsenal.push(id);
    this.dirty = true;
  }
  // troca a arma corpo a corpo (só no arsenal da cabana)
  equipFromArsenal(id) {
    if (!this.stats.arsenal.includes(id)) return;
    this.inv.weapon = id;
    sound.play('equip'); this.toast(`Agora você usa: ${ITEMS[id].name}`);
    this.dirty = true; this.updateWeapon(); this.emit('inventory');
  }
  // armadura: só pelo arsenal (null = sem armadura)
  // slot: parte do corpo para tirar (quando id é null)
  equipArmor(id, slot = 'torso') {
    if (id && !this.stats.armors.includes(id)) return;
    const sl = id ? ITEMS[id].slot || 'torso' : slot;
    this.inv[slotKey(sl)] = id; sound.play('equip');
    this.toast(id ? `Vestiu ${ITEMS[id].name} (proteção total ${this.armorDef()}%)` : 'Tirou a peça');
    this.dirty = true; this.setLook(this.look); this.emit('inventory');
  }
  pay(n) {
    if (settings.infiniteMoney) { this.emit('inventory'); return true; } // teste: dinheiro infinito
    if (this.inv.count('coin') < n) { this.toast('Moedas insuficientes.'); sound.play('block'); return false; }
    if (n > 0) this.inv.remove('coin', n);
    this.dirty = true; this.emit('inventory'); return true;
  }
  buy(id, price) { if (!this.pay(price)) return false; this.inv.add(id, 1); sound.play('pickup'); this.emit('inventory'); return true; }
  needsParts() { return settings.smithNeedsParts && !settings.freeCraft; }
  // partes que faltam para a receita: [[parte, quantidade que falta]]
  missingParts(id) {
    if (!this.needsParts()) return [];
    return Object.entries(RECIPES[id] || {}).map(([p, n]) => [p, n - this.inv.count(p)]).filter(([, n]) => n > 0);
  }
  // ganhar item: vai direto para o inventário (com texto flutuante) e, em missão, conta como saque
  gainItem(id, n = 1, x, z) {
    if (!ITEMS[id] || n <= 0) return;
    this.inv.add(id, n); this.sortInv();
    if (this.mission) {
      if (id === 'coin') this.mission.coins = (this.mission.coins || 0) + n;
      else this.mission.loot[id] = (this.mission.loot[id] || 0) + n;
    }
    if (x != null) this.floatText(x, z, `+${n} ${ITEMS[id].name}`, 'loot', 1.2);
    sound.play('pickup'); this.dirty = true; this.emit('inventory');
  }
  // fim da missão: só os escolhidos vão para casa; o resto do saque some
  keepLoot(keepIds) {
    const L = this.mission?.loot || this.lastLoot || {};
    for (const [id, n] of Object.entries(L)) if (!keepIds.includes(id)) this.inv.remove(id, Math.min(n, this.inv.count(id)));
    this.sortInv(); this.dirty = true; this.emit('inventory');
  }
  // desistir no meio: perde o saque da missão
  abandonMission() {
    if (!this.mission) return;
    this.keepLoot([]);
    this.mission = null;
  }
  craft(id) {
    const w = weaponStats(id), a = armorStats(id), price = w ? w.cost : a ? a.cost : 0;
    if (w && this.stats.arsenal.includes(id)) return this.toast('Você já tem essa arma no arsenal.');
    if (a && this.stats.armors.includes(id)) return this.toast('Você já tem essa armadura.');
    const miss = this.missingParts(id);
    if (miss.length) { this.toast('Faltam partes: ' + miss.map(([p, n]) => `${n}× ${ITEMS[p].name}`).join(', ')); sound.play('block'); return false; }
    if (!this.pay(price)) return false;
    if (this.needsParts()) for (const [p, n] of Object.entries(RECIPES[id] || {})) this.inv.remove(p, n);
    if (w) { this.addToArsenal(id); this.toast(`${ITEMS[id].name} forjada! Está no arsenal da sua cabana.`); }
    else { this.stats.armors.push(id); this.toast(`${ITEMS[id].name} pronta! Vista pelo arsenal.`); this.emit('tutorial', 'armor'); }
    sound.play('equip'); this.emit('inventory'); return true;
  }
  async startMission(id) {
    // a ilha é gerada de novo a cada ida (as antigas saem da memória)
    // estava numa ilha (visita): passa pela vila para a ilha ser gerada de novo, e não reaproveitada
    if (this.roomId?.startsWith('isl_')) { const h = this.world.rooms.main; await this.enterRoom('main', h.spawn.x, h.spawn.z, true); }
    for (const k of Object.keys(this.world.rooms)) if (k.startsWith('isl_') && k !== this.roomId) delete this.world.rooms[k];
    this.destroyed?.clear(); this.objHp?.clear(); this.clearHazards();
    const m = MISSIONS.find(m => m.id === id), r = m && missionStart(this.world, m, { tierHp: settings.tierHpMul / 100, tierDmg: settings.tierDmgAdd, bossOverride: bossCustom(m.id), island: islandCustom(m.id) });
    if (!r) return this.toast('Essa ilha não existe neste mundo.');
    // a ilha volta completa: todos os inimigos e o chefe renascem
    for (const room of Object.values(this.world.rooms)) if (room.id === r.id || room.id.startsWith(r.id + '_') || Object.values(room.npcs).some(n => n.mission === id))
      for (const k of [...this.npcs.dead.keys()]) if (k.startsWith(room.id + ':')) this.npcs.dead.delete(k);
    if (m.room === 'cave') for (const room of Object.values(this.world.rooms)) if (room.kind === 'cave') for (const k of [...this.npcs.dead.keys()]) if (k.startsWith(room.id + ':')) this.npcs.dead.delete(k);
    this.mission = { id, t: performance.now(), got: 0, loot: {}, kills: {}, coins: 0 };
    // missão de coleta: as plantas da ilha voltam a crescer
    if (m.type === 'gather') for (const o of Object.values(r.objects)) this.objHitCd.delete(o.id);
    await this.enterRoom(r.id, r.spawn.x, r.spawn.z);
    this.toast(`Missão: ${m.name}`);
  }
  // visitar a ilha de uma missão sem missão (Configurações → Ilhas): gera de novo com os valores da aba
  async visitIsland(id) {
    const m = MISSIONS.find(m => m.id === id);
    if (!m) return;
    if (this.mission) { this.toast('Termine ou saia da missão antes de visitar outra ilha.'); return; }
    const here = this.roomId === 'isl_' + id;
    if (here) await this.enterRoom('main', this.world.rooms.main.spawn?.x ?? 5, this.world.rooms.main.spawn?.z ?? 5, true);
    for (const k of Object.keys(this.world.rooms)) if (k.startsWith('isl_')) delete this.world.rooms[k];
    this.destroyed?.clear(); this.objHp?.clear(); this.clearHazards();
    for (const k of [...this.npcs.dead.keys()]) if (k.startsWith('isl_')) this.npcs.dead.delete(k);
    const r = missionStart(this.world, m, { tierHp: settings.tierHpMul / 100, tierDmg: settings.tierDmgAdd, bossOverride: bossCustom(m.id), island: islandCustom(m.id, true), visit: true });
    this.mission = null;
    await this.enterRoom(r.id, r.spawn.x, r.spawn.z);
    this.toast(`Visitando: ${m.name} (${r.w}×${r.h}). Volte pelo menu ou pelo mapa.`);
  }
  // ervas: vão direto para o inventário; na missão de coleta contam para o objetivo
  // coleta: erva, cristal ou cogumelo; na missão de coleta contam para o objetivo
  pickHerb(o) {
    const now = performance.now(), item = { herbplant: 'herb', crystal: 'crystal', mushroom: 'mushroom' }[o.t] || 'herb';
    if ((this.objHitCd.get(o.id) || 0) > now) return this.toast('Já foi colhido. Volta a crescer.');
    this.objHitCd.set(o.id, now + settings.herbRegrow * 1000);
    this.view.shake(o.id);
    this.gainItem(item, 1);
    // some do mapa (na missão não volta)
    if (this.room?.temp) { this.destroyed ||= new Map(); this.destroyed.set(o.id, { room: this.roomId, until: Infinity }); this.view.removeObj(o.id); }
    const m = this.mission && MISSIONS.find(x => x.id === this.mission.id);
    if (m?.type === 'gather' && m.item === item) this.missionProgress(m, `${ITEMS[item].name}`);
    else this.toast('+1 ' + ITEMS[item].name);
  }
  missionDef() { return this.mission && MISSIONS.find(x => x.id === this.mission.id); }
  // progresso das missões de coleta e de caça
  missionProgress(m, label) {
    this.mission.got = (this.mission.got || 0) + 1;
    const need = m.count || 10;
    this.floatText(this.player.x, this.player.z, `${label} ${Math.min(this.mission.got, need)}/${need}`, 'heal', this.player.h + 0.3);
    this.emit('mission');
    if (this.mission.got >= need && !this.mission.done) { this.mission.done = true; setTimeout(() => this.completeMission(m.id), 600); }
  }
  // vendedora: transforma ervas em poção
  brewPotion() {
    const n = settings.herbsPerPotion;
    if (this.inv.count('herb') < n) { this.toast(`Precisa de ${n} ervas.`); sound.play('block'); return false; }
    this.inv.remove('herb', n); this.inv.add('potion', 1); this.sortInv();
    sound.play('heal'); this.dirty = true; this.emit('inventory'); return true;
  }

  completeMission(id) {
    const m = MISSIONS.find(m => m.id === id);
    if (!m) return;
    const reward = Math.round(m.reward * settings.missionRewardMul / 100);
    const openBefore = MISSION_FOLDERS.filter(f => folderUnlocked(f.id, this.stats.missions, settings.unlockCount)).map(f => f.id);
    this.stats.missions[id] = (this.stats.missions[id] || 0) + 1;
    const unlocked = MISSION_FOLDERS.find(f => !openBefore.includes(f.id) && folderUnlocked(f.id, this.stats.missions, settings.unlockCount))?.id || null;
    if (reward > 0) this.inv.add('coin', reward);
    const ms = this.mission?.id === id ? this.mission : { loot: {}, kills: {}, coins: 0 };
    this.lastLoot = ms.loot;
    this.mission = null; this.dirty = true;
    sound.play('heal'); this.emit('inventory');
    this.emit('missiondone', { m, reward, unlocked, times: this.stats.missions[id], loot: { ...ms.loot }, kills: { ...ms.kills }, coins: ms.coins || 0 });
  }
  async returnHub() {
    const r = this.world.rooms.main;
    this.mission = null;
    await this.enterRoom('main', r.spawn.x, r.spawn.z);
  }

  // ---------------- conversa ----------------
  // antes de uma cena (pássaro): para tudo, solta a mira e põe a câmera no lugar certo na hora
  prepareCutscene() {
    this.cutscene = true;
    this.endWork(); if (this.talk) this.endTalk(); this.setLock(null);
    this.ctrl.vx = this.ctrl.vz = 0;
    this.input.enabled = false; this.input.endJoy?.();
    this.snapCamera();
  }
  snapCamera() {
    const p = this.player;
    this.talkZoomCur = 1; this.lockZoom = 1; this.workLookCur = 0; this.workLookY = 0;
    this.camTarget.set(p.x, p.y, p.z);
    this.camFocus.z = settings.camOffset;
  }
  endCutscene() { this.cutscene = false; this.carried = false; this.input.enabled = true; }

  // NPC de trabalho (vendedora, ferreiro, missões): a câmera aproxima e deixa o NPC à esquerda
  // com o sprite inteiro na tela; as opções aparecem à direita
  startWork(s) {
    this.setLock(null);
    this.workNpc = s;
    const p = this.player;
    p.rot = Math.atan2(s.av.x - p.x, s.av.z - p.z);
    s.av.rot = Math.atan2(p.x - s.av.x, p.z - s.av.z); s.wait = 999; s.target = null;
    if (s.def.dialog[0]) { s.av.say(s.def.dialog[0], 2500); this.npcVoice(s, s.def.dialog[0]); }
    sound.play('ui');
    this.emit('work', s);
    this.emit('tutorial', 'npcs');
  }
  endWork() {
    if (!this.workNpc) return;
    this.workNpc.wait = 1.5;
    this.workNpc = null;
    this.emit('workend');
  }

  startTalk(s) {
    s?.av?.setExpression?.('happy', 3); // o NPC sorri ao começar a conversa
    const lines = s.def.dialog.length ? s.def.dialog : ['...'];
    this.goal = null;
    this.talk = { npc: s, i: 0, lines };
    const p = this.player;
    s.av.rot = Math.atan2(p.x - s.av.x, p.z - s.av.z);
    p.rot = Math.atan2(s.av.x - p.x, s.av.z - p.z);
    s.wait = 999; s.target = null;
    this.emit('talk', { name: s.def.name, text: lines[0], last: lines.length === 1 });
    this.npcVoice(s, lines[0]); s.av.talkUntil = performance.now() + 400 + lines[0].length * 55;
    this.emit('tutorial', 'npcs');
  }

  advanceTalk() {
    const t = this.talk;
    if (!t) return;
    t.i++;
    if (t.i >= t.lines.length) return this.endTalk();
    this.emit('talk', { name: t.npc.def.name, text: t.lines[t.i], last: t.i === t.lines.length - 1 });
    this.npcVoice(t.npc, t.lines[t.i]); t.npc.av.talkUntil = performance.now() + 400 + t.lines[t.i].length * 55;
  }
  // voz do NPC: a escolhida na aparência dele, senão uma fixa sorteada pelo id
  npcVoice(s, text) {
    const V = ['high', 'mid', 'low', 'squeak', 'robot'];
    const v = s.def.look?.voice && s.def.look.voice !== 'mid' ? s.def.look.voice : s.def.sprite !== 'person' ? 'squeak' : V[[...s.def.id].reduce((a, c) => a + c.charCodeAt(0), 0) % 3];
    sound.voice(text, v);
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
    sound.play('bow');
    this.projectiles.fire({ x: p.x, z: p.z, dir: rot, speed: 13, dmg: settings.attackDamage + (w.damage || 0), owner: 'player', kind: 'arrow', chance });
    this.emit('stamina'); this.emit('inventory'); this.dirty = true;
  }

  updateBossBar() {
    const el = this.bossEl ||= document.getElementById('bossbar');
    if (!el) return;
    let boss = null;
    if (settings.bossBar && settings.bossHpBars !== false) for (const s of this.npcs.list.values()) if (s.def.boss && !s.deadUntil && s.combatT > 0) { boss = s; break; }
    if (!boss) { if (!el.hidden) el.hidden = true; return; }
    if (el.hidden) el.hidden = false;
    // só mexe no DOM quando algo mudou (evita recalcular layout a cada quadro)
    const name = boss.def.name + (boss.phase2 ? ' — fúria' : ''), w = Math.max(0, boss.hp / boss.maxHp * 100).toFixed(1) + '%';
    if (name !== this._bossName) { this._bossName = name; (this._bossB ||= el.querySelector('b')).textContent = name; }
    if (w !== this._bossW) { this._bossW = w; (this._bossI ||= el.querySelector('i')).style.width = w; }
  }

  // chance de acerto estilo Morrowind: cai com a stamina
  hitChance() {
    const weapon = this.inv.weapon ? ITEMS[this.inv.weapon] : null;
    const st = Math.max(0, this.stamina) / settings.staminaMax;
    const ws = weapon ? weaponStats(this.inv.weapon) : null;
    const z = settings.hitAtZero / 100; // com stamina zerada a chance cai para essa fração da base
    return clamp(settings.baseHit / 100 * (z + (1 - z) * st) + (weapon?.acc || 0) + (ws ? ws.hit / 100 : 0), settings.hitMin / 100, Math.max(settings.hitMin, settings.hitMax) / 100);
  }

  // quadrado de treino no meio da vila: lá dentro se luta normalmente
  inTraining() {
    const t = this.roomId === 'main' && this.room?.training, p = this.player;
    return !!t && p && p.x >= t.x0 && p.x <= t.x1 && p.z >= t.z0 && p.z <= t.z1;
  }
  peaceful() { return this.roomId === 'main' && !this.inTraining(); }
  attack(dirRot) {
    if (this.atkCd > 0 || this.dead) return;
    // na vila não se luta (só no quadrado de treino)
    if (settings.noVillageAttack && this.peaceful()) {
      if (performance.now() - (this._noAtkT || 0) > 2500) { this._noAtkT = performance.now(); this.floatText(this.player.x, this.player.z, 'Aqui na vila não se luta', 'miss', this.player.h); }
      return;
    }
    const p = this.player;
    const rot = dirRot ?? p.rot;
    const weaponDef = this.inv.weapon ? ITEMS[this.inv.weapon] : null;
    // tipo de arma (aba Armas): alcance, abertura, stamina, intervalo e dano próprios
    const ws = weaponDef ? weaponStats(this.inv.weapon) : null;
    this.atkCd = ws ? ws.cooldown : settings.attackCooldown;
    let arc = (ws ? ws.arc : settings.attackArc) * Math.PI / 180, range = ws ? ws.range : settings.attackRange;
    if (weaponDef?.ranged) return this.shootArrow(rot, weaponDef);
    const cost = ws ? ws.stamina : settings.staminaCost;
    if (settings.staminaRequire && this.stamina < cost) { this.atkCd = 0.25; if (performance.now() - (this._noStT || 0) > 1200) { this._noStT = performance.now(); this.floatText(p.x, p.z, 'Sem stamina', 'miss', p.h); } return; }
    // combo: cada arma tem uma sequência de movimentos (como o soco alternado)
    const now = performance.now();
    this.combo = now - (this.lastAtk || 0) < settings.comboWindow * 1000 ? (this.combo || 0) + 1 : 0;
    this.lastAtk = now;
    const seq = weaponDef?.motions || ['punch'];
    const style = seq[this.combo % seq.length];
    if (style === 'thrust') { arc = Math.min(arc, Math.PI * 40 / 180); if (!ws) range += 0.5; }
    else if (style === 'spin') { arc = Math.PI * 2; range += 0.2; }
    else if (style === 'slam') { arc = Math.PI * 140 / 180; }
    p.attack(rot, arc, style);
    this.lastSwing = { rot, arc, range };
    sound.play(style === 'punch' ? 'punch' : 'swing');
    if (style === 'spin' || style === 'slam') this.atkCd = (ws ? ws.cooldown : settings.attackCooldown) * 1.6;
    // avanço curto na direção do golpe
    const lunge = ws ? ws.lunge : settings.lunge;
    this.ctrl.vx += Math.sin(rot) * lunge;
    this.ctrl.vz += Math.cos(rot) * lunge;
    const chance = this.hitChance();
    this.stamina = Math.max(0, this.stamina - cost);
    this.staminaWait = settings.staminaDelay + (this.stamina <= 0 ? settings.exhaustDelay : 0);
    this.emit('stamina');
    const weapon = this.inv.weapon ? ITEMS[this.inv.weapon] : null;
    // poder: dano das armas × escala (arma inicial ≈ 50); god mode bate muito mais
    const dmg = (ws ? ws.damage : (settings.attackDamage + (weapon?.damage || 0)) * settings.playerDmgScale) * (settings.godMode ? settings.godDamage : 1);
    const bonus = style === 'spin' || style === 'slam' ? dmg * 0.5 : 0; // finalizador do combo bate mais forte
    // peso: armas grandes batem mais "pesado" (mais trava, tremor e empurrão)
    this.hitWeight = { greatsword: 1.5, cleaver: 1.4, spear_shield: 1.15, sword_shield: 1, dual_swords: 0.8, boxing_gloves: 0.7 }[this.inv.weapon] || 1;
    const knock = (ws ? ws.knock : settings.knockback) * settings.hitKnockMul / 100;
    const doHit = () => {
      this.npcs.knock = knock;
      const hits = dmg > 0 ? this.npcs.hit(p.x, p.z, rot, range, arc / 2, dmg + bonus, chance) : 0;
      this.npcs.knock = null;
      if (!hits) this.hitObjects(rot);
    };
    const delay = settings.hitWindup * (this.hitWeight || 1);
    if (delay > 0.005) (this.pendingHits ||= []).push({ t: delay, fn: doHit }); else doHit();
  }

  hitObjects(rot) {
    const p = this.player, now = performance.now();
    const fx = p.x + Math.sin(rot) * 0.8, fz = p.z + Math.cos(rot) * 0.8;
    const id = this.view.occ.get(Math.floor(fx) + ',' + Math.floor(fz));
    const o = id && this.room.objects[id];
    if (!o) return;
    this.view.shake(id);
    const ws = this.inv.weapon ? weaponStats(this.inv.weapon) : null;
    if (this.damageObject(id, (ws ? ws.damage : settings.attackDamage * settings.playerDmgScale) * (this.hitWeight || 1) * (settings.godMode ? settings.godDamage : 1))) return;
    if ((this.objHitCd.get(id) || 0) > now) return;
    const table = { fruittree: [['coin', 0.35]], tree: [['coin', 0.15]], rock: [['coin', 0.2]] }[o.t];
    if (!table) return;
    this.objHitCd.set(id, now + 2500);
    for (const [item, ch] of table) if (Math.random() < ch) { this.pickups.drop(item, o.x + 0.5, o.z + 1.1); break; }
  }

  // ---------- objetos destrutíveis (jogador e chefes) ----------
  isDestructible(o) {
    const e = o && this.view.ts.get(o.t);
    return !!(settings.objDestructible && e && e.cat === 'object' && !e.flat && !o.link && !NO_BREAK.has(o.t));
  }
  // devolve true se o objeto foi destruído
  damageObject(id, dmg, byBoss = false) {
    const o = this.room?.objects[id];
    if (!o || !this.isDestructible(o) || this.destroyed?.has(id)) return false;
    const e = this.view.ts.get(o.t);
    this.objHp ||= new Map();
    const max = Math.max(1, Math.round((OBJ_HP[o.t] ?? (2 + e.w * e.h)) * settings.objHpMul / 100 * settings.playerDmgScale));
    const hp = (this.objHp.get(id) ?? max) - dmg;
    this.view.shake(id);
    if (hp > 0) { this.objHp.set(id, hp); return false; }
    this.objHp.delete(id);
    this.destroyed ||= new Map();
    this.destroyed.set(id, { room: this.roomId, until: performance.now() + settings.objRegrow * 1000 });
    this.view.removeObj(id);
    sound.play('crash');
    this.floatText(o.x + 0.5, o.z + 0.5, byBoss ? 'CRASH!' : 'Crack!', 'dmg', 1.2);
    if (!byBoss && Math.random() < 0.25) this.pickups.drop('coin', o.x + 0.5, o.z + 1.1);
    return true;
  }
  smashArea(x, z, rad, dmg) {
    dmg *= settings.playerDmgScale;
    if (!settings.objDestructible || !this.room) return;
    for (let dz = -Math.ceil(rad); dz <= Math.ceil(rad); dz++) for (let dx = -Math.ceil(rad); dx <= Math.ceil(rad); dx++) {
      const cx = Math.floor(x) + dx, cz = Math.floor(z) + dz;
      if (Math.hypot(cx + 0.5 - x, cz + 0.5 - z) > rad + 0.5) continue;
      const id = this.view.occ.get(cx + ',' + cz);
      if (id) this.damageObject(id, dmg, true);
    }
  }
  // objetos voltam a crescer; ao entrar numa sala, os ainda destruídos somem de novo
  regrowObjects(force = false) {
    if (!this.destroyed?.size) return;
    const now = performance.now();
    for (const [id, d] of this.destroyed) {
      if (d.room !== this.roomId) continue;
      if (now >= d.until) { this.destroyed.delete(id); const o = this.room.objects[id]; if (o) this.view.addObj(o); }
      else if (force) this.view.removeObj(id);
    }
  }

  // ---------- áreas no chão (veneno, fogo, buraco, sono) e sombras de aviso ----------
  addHazard(type, x, z, r, life) {
    this.hazards ||= new Set();
    const col = { poison: 0x6ac04a, fire: 0xf08a3a, hole: 0x4a3a2a, sleep: 0xb8a8e8 }[type] || 0xffffff;
    const geo = new THREE.CircleGeometry(r, 28).rotateX(-Math.PI / 2);
    const mat = curved(new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: type === 'hole' ? 0.8 : 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
    const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; mesh.renderOrder = 3;
    mesh.position.set(x, this.view.heightAt(x, z) + 0.03, z);
    this.scene.add(mesh);
    this.hazards.add({ type, x, z, r, t: life, life, mesh, room: this.roomId });
  }
  addWarning(x, z, r, time, then = null) {
    this.warnings ||= new Set();
    const mat = this.view.shadowMat.clone(); mat.opacity = 0.9;
    const mesh = new THREE.Mesh(this.view.shadowGeo, mat); mesh.frustumCulled = false; mesh.renderOrder = 4;
    mesh.position.set(x, this.view.heightAt(x, z) + 0.04, z);
    this.scene.add(mesh);
    this.warnings.add({ x, z, r, t: 0, time, mesh, then });
  }
  clearHazards() {
    for (const h of this.hazards || []) { this.scene.remove(h.mesh); h.mesh.geometry.dispose(); h.mesh.material.dispose(); }
    for (const w of this.warnings || []) { this.scene.remove(w.mesh); w.mesh.material.dispose(); }
    this.hazards?.clear(); this.warnings?.clear();
  }
  hazardFrame(dt, move) {
    const p = this.player;
    for (const w of this.warnings || []) {
      w.t += dt;
      const k = Math.min(1, w.t / Math.max(0.05, w.time));
      const sc = w.r * 2 * (0.35 + 0.65 * k);
      w.mesh.scale.set(sc, 1, sc); w.mesh.material.opacity = 0.5 + 0.45 * k;
      if (w.t >= w.time) { this.scene.remove(w.mesh); w.mesh.material.dispose(); this.warnings.delete(w); w.then?.(); }
    }
    for (const h of this.hazards || []) {
      h.t -= dt;
      h.mesh.material.opacity = Math.min(h.type === 'hole' ? 0.8 : 0.55, h.t) * (h.type === 'fire' ? 0.8 + Math.sin(performance.now() / 90) * 0.2 : 1);
      if (h.t <= 0 || h.room !== this.roomId) { this.scene.remove(h.mesh); h.mesh.geometry.dispose(); h.mesh.material.dispose(); this.hazards.delete(h); continue; }
      if (Math.hypot(p.x - h.x, p.z - h.z) > h.r || (p.y || 0) > 0.6 || this.dead) continue;
      if (h.type === 'hole') move = { ...move, mag: move.mag * settings.holeSlow / 100 };
      else if (!this.status?.[h.type] && (this._hzCd || 0) <= 0) { this.applyStatus(h.type); this._hzCd = h.type === 'sleep' ? 2.5 : 0.5; }
    }
    this._hzCd = (this._hzCd || 0) - dt;
    return move;
  }

  damagePlayer(dmg, fx, fz, by = '') {
    if (this.invulnT > 0 || this.dead || dmg <= 0 || this.cutscene) return;
    if (by) this.lastHitBy = by;
    if (settings.godMode) { this.floatText(this.player.x, this.player.z, 'invencível', 'miss', 1.4); this.invulnT = 0.3; return; }
    // escudo: chance de bloquear (gasta stamina); opcionalmente só golpes vindos da frente
    const ws = this.inv.weapon ? weaponStats(this.inv.weapon) : null;
    if (ws?.block > 0 && this.stamina >= settings.blockStamina && this.player.attackT <= 0) {
      const toHit = Math.atan2(fx - this.player.x, fz - this.player.z), da = Math.abs(Math.atan2(Math.sin(toHit - this.player.rot), Math.cos(toHit - this.player.rot)));
      if ((!settings.blockFront || da < Math.PI * 0.6) && Math.random() * 100 < ws.block) {
        this.stamina -= settings.blockStamina; this.staminaWait = settings.staminaDelay; this.emit('stamina');
        this.invulnT = 0.25; this.floatText(this.player.x, this.player.z, 'Defendeu!', 'miss', this.player.h);
        sound.play('block'); this.hitFeedback(0.6, false);
        const dx = this.player.x - fx, dz = this.player.z - fz, d = Math.hypot(dx, dz) || 1;
        this.ctrl.vx = dx / d * settings.knockback * 0.4; this.ctrl.vz = dz / d * settings.knockback * 0.4;
        return;
      }
    }
    if (this.status?.sleep) { delete this.status.sleep; this.emit('status'); } // apanhar acorda
    // armadura reduz o dano
    const def = this.armorDef();
    if (def > 0) dmg = Math.max(0.5, Math.round(dmg * (1 - def / 100) * 2) / 2);
    this.hp = Math.max(0, this.hp - dmg);
    this.invulnT = settings.invulnTime;
    if (settings.playerDmgNumbers) this.floatText(this.player.x, this.player.z, '-' + shownNum(dmg), 'hurt', this.player.h);
    this.player.hurt(fx, fz); sound.play('hurt');
    if (settings.shakeOnHurt) this.hitFeedback(1.6, false);
    const dx = this.player.x - fx, dz = this.player.z - fz, d = Math.hypot(dx, dz) || 1;
    this.ctrl.vx = dx / d * settings.knockback; this.ctrl.vz = dz / d * settings.knockback;
    this.emit('hp'); this.dirty = true;
    if (this.hp <= 0) this.die();
  }

  // trilha conforme o lugar e se há inimigo em combate; passos no ritmo da caminhada
  updateSound(dt) {
    this._sndT = (this._sndT || 0) - dt;
    if (this._sndT <= 0) {
      this._sndT = 0.5;
      let fight = false;
      if (!this.dead) for (const s of this.npcs.list.values()) if (s.def.hostile && !s.deadUntil && s.combatT > 0) { fight = true; break; }
      const k = this.room?.kind;
      sound.setMood(k === 'cave' ? 'cave' : k === 'indoor' ? 'indoor' : 'beach', fight);
    }
    const sp = Math.hypot(this.ctrl.vx, this.ctrl.vz);
    if (sp > 0.8 && !this.dead) { this._stepT = (this._stepT || 0) - dt * sp; if (this._stepT <= 0) { this._stepT = 1.5; sound.play('step', Math.min(1, sp / 4)); } }
  }

  // resposta de impacto: tremor de tela + hit-stop (configurável)
  hitFeedback(strength = 1, fromPlayer = true) {
    // peso da arma: armas pesadas tremem e travam mais a tela
    if (fromPlayer) {
      strength *= (this.hitWeight || 1) * settings.hitWeight / 100;
      this.camPunch = Math.min(0.25, (this.camPunch || 0) + settings.camPunch / 100 * strength);
    }
    if (!settings.hitShake) { if (fromPlayer && settings.hitStop > 0) this.hitStop = Math.max(this.hitStop || 0, settings.hitStop * strength); return; }
    const amp = settings.shakeAmount * strength;
    if (amp > (this.shakeT > 0 ? this.shakeAmp * (this.shakeT / this.shakeDur) : 0)) { this.shakeAmp = amp; this.shakeDur = this.shakeT = settings.shakeDuration; }
    if (fromPlayer && settings.hitStop > 0) this.hitStop = Math.max(this.hitStop || 0, settings.hitStop * strength);
    if (navigator.vibrate && settings.hitVibrate) try { navigator.vibrate(fromPlayer ? 15 : 40); } catch {}
  }

  // ---------- estados: veneno, fogo, sono e paralisia ----------
  applyStatus(type) {
    if (this.dead || settings.godMode || !STATUS_ICON[type]) return;
    this.status ||= {}; this.immune ||= {};
    const now = performance.now();
    // peças de chefe com o mesmo elemento ajudam a resistir
    const resist = (this.inv?.worn() || []).filter(id => ITEMS[id]?.element === type).length * settings.gearResist;
    if (resist > 0 && Math.random() * 100 < resist) { this.floatText(this.player.x, this.player.z, `${STATUS_ICON[type]} resistiu`, 'miss', this.player.h + 0.3); return; }
    if ((this.immune[type] || 0) > now) { this.floatText(this.player.x, this.player.z, `${STATUS_ICON[type]} imune`, 'miss', this.player.h + 0.3); return; }
    const T = { poison: settings.poisonTime, fire: settings.fireTime, sleep: settings.sleepTime, paralysis: settings.paraTime }[type];
    const had = !!this.status[type];
    this.status[type] = { t: T, k: type === 'poison' ? settings.poisonTick : type === 'fire' ? settings.fireTick : settings.paraFreeze, max: T };
    if (!had) this.floatText(this.player.x, this.player.z, `${STATUS_ICON[type]} ${STATUS_NAME[type]}!`, 'dmg', this.player.h + 0.4);
    this.emit('status');
  }
  cureStatus(type, immunity = false) {
    this.status ||= {}; this.immune ||= {};
    delete this.status[type];
    if (immunity && settings.immuneTime > 0) this.immune[type] = performance.now() + settings.immuneTime * 1000;
    this.emit('status');
  }
  // aplica os estados a cada quadro; devolve o movimento modificado
  statusFrame(dt, move) {
    const st = this.status || {}, p = this.player;
    const hurt = (n, label) => { if (settings.godMode || this.dead) return; this.hp = Math.max(0, this.hp - n); this.floatText(p.x, p.z, '-' + shownNum(n) + ' ' + label, 'dmg', p.h); this.player.flash?.(); this.emit('hp'); if (this.hp <= 0) this.die(); };
    // água rasa: anda devagar e apaga o fogo
    const cell = this.room && this.room.ground[Math.floor(p.z) * this.room.w + Math.floor(p.x)];
    const inWater = cell && this.view.ts.get(cell)?.slow && (p.y || 0) < 0.3;
    if (inWater) { move = { ...move, mag: move.mag * settings.waterSlow / 100 }; if (st.fire) { delete st.fire; this.floatText(p.x, p.z, 'apagou!', 'heal', p.h); this.emit('status'); } }
    this.inWater = !!inWater;
    let frozen = false, changed = false;
    for (const [type, s] of Object.entries(st)) {
      s.t -= dt; s.k -= dt;
      if (type === 'poison' && s.k <= 0) { s.k = settings.poisonTick; hurt(settings.poisonDmg, '☠'); }
      if (type === 'fire' && s.k <= 0) { s.k = settings.fireTick; hurt(settings.fireDmg, '🔥'); }
      if (type === 'sleep') { frozen = true; if (s.k <= 0) { s.k = 1; this.floatText(p.x, p.z, 'Zzz', 'miss', p.h + 0.2); } }
      if (type === 'paralysis') {
        move = { ...move, mag: move.mag * settings.paraSlow / 100 };
        if (s.k <= 0) { s.k = settings.paraFreeze; s.freeze = 0.45; this.floatText(p.x, p.z, '⚡', 'miss', p.h); }
        if (s.freeze > 0) { s.freeze -= dt; frozen = true; }
      }
      if (s.t <= 0) { delete st[type]; changed = true; }
    }
    this.frozen = frozen;
    if (frozen) move = { x: 0, y: 0, mag: 0 };
    if (changed || (this._stT = (this._stT || 0) - dt) <= 0) { this._stT = 0.25; this.emit('status'); }
    return move;
  }

  // sentar/deitar num móvel: vai para cima dele e fica na pose até mexer o direcional
  strikePose(o, pose) {
    const e = this.view.ts.get(o.t), c = objCenter(o, e), p = this.player;
    p.x = c.x; p.z = c.z + (pose === 'lie' ? 0 : 0.05); p.rot = 0; p.pose = pose;
    this.ctrl.vx = this.ctrl.vz = 0;
    if (pose === 'lie') p.setExpression('sleepy', 6);
  }
  // sala de testes: cria um chefe, bicho ou NPC perto do jogador
  testSpawn(kind, key) {
    if (this.roomId !== 'sala_testes') return;
    const p = this.player, x = p.x + (Math.random() - 0.5) * 3, z = p.z - 5;
    let def;
    if (kind === 'boss') {
      const m = MISSIONS.find(mm => mm.id === key), b = { ...m.boss, ...(bossCustom(m.id) || {}) };
      def = { ...BOSS_BASE, ...b, x, z, mission: 'test', respawn: 0, radius: 99, hostile: true, attackable: true, special: b.special || '', hazard: b.hazard || '', status: b.status || '', shell: b.shell || '', partShape: b.part?.shape || '', partId: 'p_' + m.id, tierMul: 1, hpMul: b.hpMul || 1 };
    } else if (kind === 'mob') def = { ...MOB_TYPES[key], x, z, behavior: 'wander', radius: 3, hostile: true, attackable: true, respawn: 0 };
    else def = { name: 'Morador', sprite: 'person', look: randomLook(), x, z, behavior: 'wander', radius: 3, dialog: ['Oi! Estou só testando.'] };
    const s = sanitizeNpc({ id: makeId('n'), ...def });
    for (const k of ['special', 'hazard', 'status', 'shell', 'partShape', 'partId']) if (def[k]) s[k] = def[k];
    this.room.npcs[s.id] = s;
    this.npcs.spawn(s);
  }
  // limpar da sala de testes: 'boss', 'mob', 'npc' ou tudo
  testClear(kind = null) {
    if (this.roomId !== 'sala_testes') return 0;
    let n = 0;
    for (const [id, d] of Object.entries(this.room.npcs)) {
      const k = d.boss ? 'boss' : d.hostile ? 'mob' : 'npc';
      if (!kind || kind === k) { delete this.room.npcs[id]; n++; }
    }
    this.npcs.setRoom(this.room); if (!kind || kind === 'boss') this.clearHazards();
    return n;
  }
  // emote do jogador (e para os outros no multijogador, pelo chat)
  doEmote(name) {
    if (EXPRESSIONS[name]) this.player.setExpression(name); else this.player.emote(name); sound.play('ui');
    this.player.pose = null;
  }

  continueAfterDeath() { const r = this._deathContinue; this._deathContinue = null; r?.(); }

  heal(n) { this.hp = Math.min(settings.playerMaxHp, this.hp + n); this.emit('hp'); }

  async die() {
    this.dead = true;
    this.setLock(null);
    this.ctrl.vx = this.ctrl.vz = 0;
    this.player.fall(true); // cai no lugar onde estava
    sound.play('death');
    await sleep(500);
    this.emit('death', true);
    await sleep(settings.deathDelay * 1000);
    if (settings.deathTapToContinue) { this.emit('death', 'wait'); await new Promise(res => { this._deathContinue = res; }); }
    if (settings.deathRespawn === 'room' && this.room) await this.enterRoom(this.roomId, this.room.spawn.x, this.room.spawn.z);
    else { const r = this.world.rooms.main; await this.enterRoom('main', r.spawn.x, r.spawn.z); }
    this.player.fall(false);
    this.emit('death', false);
    this.hp = settings.playerMaxHp; this.stamina = settings.staminaMax; this.dead = false; this.invulnT = 2;
    this.emit('hp');
  }

  useItem(id) {
    const it = ITEMS[id];
    if (!it || !this.inv.count(id)) return;
    // só comida tem animação acima da cabeça; equipar armas/chapéus não mostra nada girando (confundia)
    if (settings.useAnim && it.kind === 'food' && this.hp < settings.playerMaxHp) this.player.playUse(it.kind, it.svg);
    if (it.kind === 'food' && it.cure) {
      this.inv.remove(id); sound.play('heal');
      this.cureStatus(it.cure, true);
      this.floatText(this.player.x, this.player.z, `${STATUS_ICON[it.cure]} protegido`, 'heal', 1.5);
      this.dirty = true; this.emit('inventory'); return;
    }
    if (it.kind === 'food') {
      if (this.hp >= settings.playerMaxHp) return this.toast('Sua vida já está cheia.');
      const before = this.hp;
      this.inv.remove(id); this.heal(it.potion ? settings.potionHeal : it.heal); sound.play('eat'); sound.play('heal');
      this.floatText(this.player.x, this.player.z, `+${shownNum(this.hp - before)}`, 'heal', 1.5);
    } else if (it.kind === 'weapon') {
      this.inv.weapon = this.inv.weapon === id ? null : id; sound.play('equip');
      this.toast(this.inv.weapon ? `Equipou ${it.name}` : `Guardou ${it.name}`);
    } else if (it.kind === 'armor') {
      const k = slotKey(it.slot); this.inv[k] = this.inv[k] === id ? null : id; sound.play('equip');
      this.toast(this.inv[k] ? `Vestiu ${it.name} (proteção total ${this.armorDef()}%)` : `Tirou ${it.name}`);
      this.setLook(this.look);
    } else if (it.kind === 'money') { this.toast(`Você tem ${this.inv.count('coin')} moedas.`);
    } else if (it.kind === 'hat') {
      this.inv.hat = this.inv.hat === id ? null : id; sound.play('equip');
      this.setLook(this.look);
    } else this.toast(it.desc);
    this.dirty = true;
    this.updateWeapon();
    this.emit('inventory');
  }

  dropItem(id) {
    if (!this.inv.remove(id)) return;
    if (this.inv.weapon === id && !this.inv.count(id)) this.inv.weapon = null;
    const p = this.player;
    this.pickups.drop(id, p.x + Math.sin(p.rot) * 1.1, p.z + Math.cos(p.rot) * 1.1); sound.play('drop');
    this.pickups.items[this.pickups.items.length - 1].t = -1.5;
    if (ITEMS[id].kind === 'hat') this.setLook(this.look);
    this.dirty = true;
    this.updateWeapon();
    this.emit('inventory');
  }

  combatFrame(dt) {
    this.atkCd -= dt; this.invulnT -= dt;
    this.staminaWait -= dt;
    if (this.staminaWait <= 0 && this.stamina < settings.staminaMax) {
      const moving = Math.hypot(this.ctrl.vx, this.ctrl.vz) > 0.5;
      this.stamina = Math.min(settings.staminaMax, this.stamina + settings.staminaRegen * (moving ? settings.staminaRegenMove / 100 : 1) * dt); this.emit('stamina');
    }
    this.player.group.visible = !this.carried && !(this.invulnT > 0 && Math.floor(this.invulnT * 12) % 2); // carregado pelo pássaro: some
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
    // teclado: Z/C percorre o inventário, U usa, X joga fora
    if (inp.consume('key:z')) this.emit('invlist', { step: -1 });
    if (inp.consume('key:c')) this.emit('invlist', { step: 1 });
    if (inp.consume('key:u')) this.emit('invlist', { use: true });
    if (inp.consume('key:x')) this.emit('invlist', { drop: true });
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

const OBJ_ACTIONS = { herbplant: 'Colher erva', crystal: 'Pegar cristal', mushroom: 'Colher cogumelo', weaponrack: 'Arsenal', fruittree: 'Pegar coco', tree: 'Sacudir', bush: 'Olhar', rock: 'Virar pedra', sign: 'Ler', bed: 'Deitar', lamp: 'Sentar na sombra', chair: 'Sentar', wchair: 'Sentar', stool: 'Sentar', bench: 'Sentar', table: 'Olhar', plant: 'Olhar', fence: 'Olhar' };

function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
// estrela de 12 pontas (balão de impacto de quadrinho)
const COMIC_STAR = Array.from({ length: 24 }, (_, i) => { const a = i / 24 * Math.PI * 2, r = i % 2 ? 26 + (i * 7 % 5) : 46 - (i * 5 % 7); return (i ? 'L' : 'M') + (Math.cos(a) * r).toFixed(1) + ' ' + (Math.sin(a) * r).toFixed(1); }).join('') + 'Z';

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }
export { clone };
