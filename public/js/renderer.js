// Renderização de um cômodo: chão (com laterais/desníveis), paredes de interior,
// objetos 2D em billboard ("tapa-buraco") e oceano.
import * as THREE from 'three';
import { curved } from './curve.js';
import { buildGroundAtlas, drawEntry, canvasTexture, entryAspect } from './textures.js';
import { tilesetMap } from '/shared/tileset.js';
import { footprint, objCenter, buildOccupancy } from '/shared/world.js';
import { settings } from './settings.js';
import { buildTerrainGroup, buildStructAtlas, thinMask, thinBoxes, platHeightAt, groundHeight, surfaceAt, platHeight, terrainBlock } from './terrain-view.js';

const WALL_H = 2.6;

let waveTex = null;
// textura de ondas (transparente, repetida por tile)
export function waveTexture() {
  if (waveTex) return waveTex;
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const ctx = c.getContext('2d');
  ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
  const wave = (x, y, w) => { ctx.beginPath(); ctx.moveTo(x, y); ctx.bezierCurveTo(x + w * 0.25, y - 6, x + w * 0.5, y - 6, x + w * 0.5, y); ctx.bezierCurveTo(x + w * 0.75, y + 6, x + w, y + 6, x + w, y); ctx.stroke(); };
  wave(10, 30, 46); wave(70, 84, 44); wave(30, 110, 30);
  ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 2; wave(78, 22, 34); wave(8, 70, 30);
  waveTex = canvasTexture(c, { repeat: true });
  waveTex.repeat.set(0.5, 0.5);
  return waveTex;
}

let blobTex = null;
export function shadowTexture() {
  if (blobTex) return blobTex;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 31);
  g.addColorStop(0, 'rgba(0,0,0,0.42)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 64);
  blobTex = canvasTexture(c);
  return blobTex;
}

export class WorldView {
  constructor(scene) {
    this.scene = scene;
    this.root = new THREE.Group();
    scene.add(this.root);
    this.world = null; this.room = null;
    this.ts = new Map();
    this.objMeshes = new Map(); // objId -> group
    this.entryCache = new Map(); // entryId -> {key, mat, geo, flat}
    this.billboards = [];
    this.groundMesh = null; this.wallGroup = null; this.ocean = null; this.waves = null; this.grid = null;
    this.atlas = null; this.atlasKey = '';
    this.occ = new Map();
    this.shaking = new Set();
    this.version = 0;

    const sm = curved(new THREE.MeshBasicMaterial({ map: shadowTexture(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    this.shadowMat = sm;
    this.shadowGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);

    this.cursor = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0.5, 0, 0.5),
      curved(new THREE.MeshBasicMaterial({ color: 0x40ff60, transparent: true, opacity: 0.45, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })));
    this.cursor.visible = false; this.cursor.frustumCulled = false; this.cursor.renderOrder = 5;
    scene.add(this.cursor);
  }

  async setWorld(world) {
    this.world = world;
    this.ts = tilesetMap(world.tileset);
    await this.refreshTileset();
  }

  async refreshTileset() {
    this.ts = tilesetMap(this.world.tileset);
    const key = hashStr(JSON.stringify(this.world.tileset.filter(e => e.cat === 'ground').map(e => [e.id, hashStr(e.svg), e.sheet, e.side]))) + settings.spriteRes;
    if (key !== this.atlasKey) {
      const a = await buildGroundAtlas(this.world.tileset, this.world.sheets, +settings.spriteRes || 128);
      if (this.atlas) this.atlas.tex.dispose();
      this.atlas = a; this.atlasKey = key;
      if (this.groundMat) this.groundMat.dispose();
      this.groundMat = curved(new THREE.MeshLambertMaterial({ map: a.tex }));
    }
    this.structAtlas = await buildStructAtlas(this.world);
    // invalida cache de objetos cujos dados mudaram
    for (const [id, c] of this.entryCache) {
      const e = this.ts.get(id);
      if (c.pending) { this.entryCache.delete(id); continue; }
      if (!e || c.key !== entryKey(e)) { c.mat.map?.dispose(); c.mat.dispose(); c.geo.dispose(); this.entryCache.delete(id); }
    }
    if (this.room) await this.buildRoom();
  }

  async setRoom(roomId) {
    this.room = this.world.rooms[roomId] || this.world.rooms.main;
    await this.buildRoom();
  }

  async buildRoom() {
    const v = ++this.version;
    // pré-carrega texturas dos objetos usados
    const used = new Set(Object.values(this.room.objects).map(o => o.t));
    await Promise.all([...used].map(id => this.entryAssets(id)));
    if (v !== this.version) return;
    this.clearRoom();
    this.occ = buildOccupancy(this.room, this.ts);
    this.buildGround();
    this.buildWalls();
    this.buildOcean();
    for (const o of Object.values(this.room.objects)) this.addObjSync(o);
    this.setGrid(this.gridVisible);
  }

  clearRoom() {
    for (const g of this.objMeshes.values()) this.root.remove(g);
    this.objMeshes.clear(); this.billboards = [];
    this.waves = null; this.oceanChunks = [];
    for (const k of ['groundMesh', 'wallGroup', 'ocean', 'grid']) {
      const m = this[k];
      if (!m) continue;
      this.root.remove(m);
      m.traverse?.(n => { if (n.geometry) n.geometry.dispose(); });
      this[k] = null;
    }
  }

  // ---------- chão ----------
  groundAt(x, z) {
    const r = this.room;
    if (x < 0 || z < 0 || x >= r.w || z >= r.h) return null;
    return this.ts.get(r.ground[z * r.w + x]) || null;
  }
  // altura do chão (níveis e rampas); sem terreno é tudo plano na altura 0
  heightAt(x, z) { return this.room?.lv ? groundHeight(this.room, x, z) : 0; }
  // superfície para quem está na altura y (pode ser uma plataforma)
  surfaceAt(x, z, y) { return this.room?.lv || this.room?.plat ? surfaceAt(this.room, x, z, y) : 0; }
  // altura onde os objetos ficam: em cima da plataforma se houver, senão no chão
  // altura dos objetos: no chão; em cima da laje só os marcados (up) ou itens soltos
  objY(x, z, up = true) {
    const r = this.room, g = this.heightAt(x, z);
    if (!r?.plat || !up) return g;
    const P = platHeight(r, Math.floor(x), Math.floor(z));
    return P > g ? P : g;
  }

  buildGround() {
    const g = buildTerrainGroup(this);
    g.frustumCulled = false;
    this.groundMesh = g;
    this.root.add(g);
  }

  rebuildGround() {
    if (!this.groundMesh) return;
    this.root.remove(this.groundMesh); this.groundMesh.traverse(n => n.geometry?.dispose());
    this.buildGround();
  }

  async buildWallsTex(id) {
    const e = this.ts.get(id);
    if (!e) return null;
    const res = +settings.spriteRes || 128;
    const c = await drawEntry(e, this.world.sheets, res, res * 2.5);
    return canvasTexture(c);
  }

  buildWalls() {
    const r = this.room;
    if (r.outdoor || !r.wall) return;
    const g = new THREE.Group();
    this.wallGroup = g;
    this.root.add(g);
    const id = r.wall;
    const build = tex => {
      if (this.wallGroup !== g) return;
      const mat = curved(new THREE.MeshLambertMaterial({ map: tex, side: THREE.DoubleSide }));
      const pos = [], uvs = [], nor = [], idx = [];
      const quad = (a, b, n) => { // a,b = pontos da base; parede sobe WALL_H
        const k = pos.length / 3;
        pos.push(a[0], 0, a[1], b[0], 0, b[1], b[0], WALL_H, b[1], a[0], WALL_H, a[1]);
        uvs.push(0, 0, 1, 0, 1, 1, 0, 1);
        for (let i = 0; i < 4; i++) nor.push(...n);
        idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
      };
      for (let x = 0; x < r.w; x++) quad([x, 0], [x + 1, 0], [0, 0, 1]);
      for (let z = 0; z < r.h; z++) quad([0, z + 1], [0, z], [1, 0, 0]);
      for (let z = 0; z < r.h; z++) quad([r.w, z], [r.w, z + 1], [-1, 0, 0]);
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      geo.setIndex(idx);
      const m = new THREE.Mesh(geo, mat); m.frustumCulled = false;
      g.add(m);
      // rodapé/topo das paredes
      const capMat = curved(new THREE.MeshLambertMaterial({ color: 0x5a3a24 }));
      const caps = [[r.w + 0.4, 0.2, r.w / 2, -0.1], [0.2, r.h, -0.1, r.h / 2], [0.2, r.h, r.w + 0.1, r.h / 2]];
      for (const [sx, sz, cx, cz] of caps) {
        const b = new THREE.Mesh(new THREE.BoxGeometry(sx, 0.12, sz), capMat);
        b.position.set(cx, WALL_H, cz); b.frustumCulled = false; g.add(b);
      }
    };
    this.buildWallsTex(id).then(t => t && build(t));
  }

  // Mar ao redor do mapa: anel fixo de células de 1 unidade (curva sem "atravessar"
  // o chão ao longe) + camada de ondas animadas sobre toda a água.
  buildOcean() {
    const r = this.room;
    const M = 64; // margem de mar em volta do mapa
    const C = 32; // blocos de 32×32 células: o corte por distância (cullFar) pula os longe
    const chunks = new Map(); // "cx,cz" -> { pos, uv, idx, wpos, wuv, widx }
    const chunk = (x, z) => {
      const k = Math.floor(x / C) + ',' + Math.floor(z / C);
      let c = chunks.get(k);
      if (!c) chunks.set(k, c = { cx: (Math.floor(x / C) + 0.5) * C, cz: (Math.floor(z / C) + 0.5) * C, pos: [], uv: [], idx: [], wpos: [], wuv: [], widx: [] });
      return c;
    };
    const quad = (P, U, I, x, z, y) => {
      const k = P.length / 3;
      P.push(x, y, z + 1, x + 1, y, z + 1, x + 1, y, z, x, y, z);
      U.push(x, -(z + 1), x + 1, -(z + 1), x + 1, -z, x, -z);
      I.push(k, k + 1, k + 2, k, k + 2, k + 3);
    };
    if (r.outdoor) {
      for (let z = -M; z < r.h + M; z++) for (let x = -M; x < r.w + M; x++) {
        if (x >= 0 && z >= 0 && x < r.w && z < r.h) continue;
        const c = chunk(x, z);
        quad(c.pos, c.uv, c.idx, x, z, -0.01);
        quad(c.wpos, c.wuv, c.widx, x, z, 0.004);
      }
    }
    // ondas também sobre os tiles de água do mapa
    for (let z = 0; z < r.h; z++) for (let x = 0; x < r.w; x++) {
      const e = this.ts.get(r.ground[z * r.w + x]);
      if (e && e.walk === false) { const c = chunk(x, z); quad(c.wpos, c.wuv, c.widx, x, z, 0.004); }
    }
    const mk = (P, U, I) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); return g; };
    const group = new THREE.Group();
    this.oceanChunks = [];
    const add = (m, c) => { m.frustumCulled = false; m.userData.cx = c.cx; m.userData.cz = c.cz; group.add(m); this.oceanChunks.push(m); };
    const seaMat = curved(new THREE.MeshBasicMaterial({ color: 0x2b7c98 }));
    const waveMat = curved(new THREE.MeshBasicMaterial({ map: waveTexture(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
    let anySea = false;
    for (const c of chunks.values()) {
      if (c.pos.length) { anySea = true; add(new THREE.Mesh(mk(c.pos, c.uv, c.idx), seaMat), c); }
      if (c.wpos.length) { const m = new THREE.Mesh(mk(c.wpos, c.wuv, c.widx), waveMat); m.renderOrder = 1; add(m, c); }
    }
    if (anySea) {
      const e = this.ts.get('deepwater') || [...this.ts.values()].find(t => t.cat === 'ground' && !t.walk);
      if (e) drawEntry(e, this.world.sheets, 128, 128).then(cv => {
        const t = canvasTexture(cv, { repeat: true });
        seaMat.map = t; seaMat.color.set(0xffffff); seaMat.needsUpdate = true;
      });
    }
    this.waves = { material: waveMat };
    this.ocean = group; this.root.add(group);
  }

  animateWater(t) {
    const tex = waveTexture();
    tex.offset.set(t * 0.035, Math.sin(t * 0.7) * 0.06);
    if (this.waves) this.waves.material.opacity = 0.75 + Math.sin(t * 1.3) * 0.2;
  }

  followOcean() { /* o mar agora é um anel fixo em volta do mapa */ }

  // ---------- grade (modo construção) ----------
  setGrid(on) {
    this.gridVisible = on;
    if (this.grid) { this.root.remove(this.grid); this.grid.geometry.dispose(); this.grid = null; }
    if (!on || !this.room) return;
    const r = this.room, p = [];
    const hy = (x, z) => this.heightAt(x, z) + 0.02;
    for (let z = 0; z <= r.h; z++) for (let x = 0; x < r.w; x++) { const y = hy(x + 0.5, Math.min(z, r.h - 1) + 0.5); p.push(x, y, z, x + 1, y, z); }
    for (let x = 0; x <= r.w; x++) for (let z = 0; z < r.h; z++) { const y = hy(Math.min(x, r.w - 1) + 0.5, z + 0.5); p.push(x, y, z, x, y, z + 1); }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    const l = new THREE.LineSegments(geo, curved(new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.25 })));
    l.frustumCulled = false;
    this.grid = l; this.root.add(l);
  }

  // ---------- objetos ----------
  async entryAssets(id) {
    const e = this.ts.get(id);
    if (!e) return null;
    const key = entryKey(e);
    const c = this.entryCache.get(id);
    if (c && c.key === key) return c;
    if (c?.pending) return c.pending;
    const res = +settings.spriteRes || 128;
    const aspect = e.w / e.h;
    const pending = (async () => {
      const ca = entryAspect(e);
      const cw = ca >= 1 ? res * 2 : res * 2 * ca, ch = ca >= 1 ? res * 2 / ca : res * 2;
      const canvas = await drawEntry(e, this.world.sheets, cw, ch);
      const tex = canvasTexture(canvas, { pixel: !!e.sheet });
      const mat = curved(new THREE.MeshBasicMaterial({
        map: tex, transparent: !!e.flat, alphaTest: e.flat ? 0.02 : 0.5, side: THREE.DoubleSide,
        depthWrite: !e.flat, polygonOffset: !!e.flat, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
      }), { cut: true, front: !e.flat, obj: true });
      let geo;
      // deitados: subdivididos para acompanhar a curvatura sem afundar no chão
      if (e.flat) geo = new THREE.PlaneGeometry(e.w, e.h, Math.ceil(e.w * 3), Math.ceil(e.h * 3)).rotateX(-Math.PI / 2);
      else geo = new THREE.PlaneGeometry(e.w, e.h).translate(0, e.h / 2, 0);
      const out = { key, mat, geo, flat: !!e.flat, aspect };
      this.entryCache.set(id, out);
      return out;
    })();
    this.entryCache.set(id, { key: '__pending', pending });
    return pending;
  }

  addObjSync(o) {
    const e = this.ts.get(o.t);
    const a = this.entryCache.get(o.t);
    if (!e || !a || !a.mat) return false;
    const c = objCenter(o, e);
    const g = new THREE.Group();
    const y = this.objY(c.x, c.z, !!o.up);
    g.position.set(c.x, y, c.z);
    const m = new THREE.Mesh(a.geo, a.mat);
    m.frustumCulled = false;
    if (o.flip) m.scale.x = -1;
    if (a.flat) m.position.y = 0.015;
    g.add(m);
    if (!a.flat && settings.shadows) {
      const s = new THREE.Mesh(this.shadowGeo, this.shadowMat);
      const { fw, fd } = footprint(e);
      s.scale.set(Math.min(e.w, fw * 1.1) * 0.9, 1, Math.min(fd, e.w * 0.6) * 0.8);
      s.position.y = 0.02; s.frustumCulled = false;
      g.add(s);
    }
    g.userData = { id: o.id, sprite: a.flat ? null : m };
    if (!a.flat) this.billboards.push(m);
    this.objMeshes.set(o.id, g);
    this.root.add(g);
    for (const [x, z] of cellsFor(o, e)) this.occ.set(x + ',' + z, o.id);
    return true;
  }

  async addObj(o) {
    await this.entryAssets(o.t);
    if (!this.room.objects[o.id] || this.objMeshes.has(o.id)) return;
    this.addObjSync(o);
  }

  removeObj(id) {
    const g = this.objMeshes.get(id);
    if (g) {
      this.root.remove(g); this.objMeshes.delete(id);
      const s = g.userData.sprite;
      if (s) this.billboards.splice(this.billboards.indexOf(s), 1);
    }
    for (const [k, v] of this.occ) if (v === id) this.occ.delete(k);
  }

  updateObj(o) { this.removeObj(o.id); this.addObj(o); }

  // atualiza a orientação dos billboards para encarar a câmera
  update(camYaw, dt = 0.016) {
    const tilt = settings.spritesFaceCam ? -THREE.MathUtils.degToRad(settings.camPitch) : 0; // opção: de frente para a câmera
    for (const b of this.billboards) { b.rotation.order = 'YXZ'; b.rotation.y = camYaw; b.rotation.x = tilt; }
    for (const id of this.shaking) {
      const g = this.objMeshes.get(id);
      if (!g) { this.shaking.delete(id); continue; }
      g.userData.shake -= dt;
      const s = g.userData.sprite;
      if (s) s.position.x = g.userData.shake > 0 ? Math.sin(g.userData.shake * 60) * 0.06 : 0;
      if (g.userData.shake <= 0) this.shaking.delete(id);
    }
  }

  // Corte por distância: como a curvatura é feita no shader, os objetos têm frustumCulled = false
  // e seriam todos desenhados. Os que estão além da neblina vão para a camada 1 (a câmera só vê a 0).
  // Usa camadas, não .visible, para não brigar com quem esconde objetos (interior das casas, mergulho).
  cullFar(px, pz, R, avatars) {
    const R2 = R * R, set = (obj, far) => {
      if (obj.userData.far === far) return;
      obj.userData.far = far;
      obj.traverse(o => { if (far) o.layers.set(1); else o.layers.set(0); });
    };
    for (const g of this.objMeshes.values()) { const dx = g.position.x - px, dz = g.position.z - pz; set(g, R > 0 && dx * dx + dz * dz > R2); }
    for (const av of avatars) { const dx = av.x - px, dz = av.z - pz; set(av.group, R > 0 && dx * dx + dz * dz > R2); }
    // blocos do mar: conta a meia diagonal do bloco (32×32)
    const Rc = R + 23, Rc2 = Rc * Rc;
    for (const m of this.oceanChunks || []) { const dx = m.userData.cx - px, dz = m.userData.cz - pz; set(m, R > 0 && dx * dx + dz * dz > Rc2); }
  }

  shake(id) {
    const g = this.objMeshes.get(id);
    if (!g) return;
    g.userData.shake = 0.3; this.shaking.add(id);
  }

  // ---------- consultas de colisão ----------
  // y (opcional): altura de quem anda; px,pz: ponto mais próximo da célula (para rampas)
  isBlocked(cx, cz, y, px, pz) {
    const e = this.groundAt(cx, cz);
    if (!e) return true;
    const r = this.room;
    const P = y != null && r.plat ? platHeight(r, cx, cz) : 0;
    const onPlat = P > 0 && P > this.heightAt(cx + 0.5, cz + 0.5) && y >= P - (+settings.stepHeight || 0.35) - 0.02;
    if (!onPlat && e.walk === false) return true;
    const id = this.occ.get(cx + ',' + cz);
    if (id) {
      const o = r.objects[id];
      const oe = o && this.ts.get(o.t);
      // objeto em cima da plataforma não bloqueia quem passa por baixo
      if (oe && oe.solid && settings.objCollision !== false && !(P > 0 && !onPlat && y < P - 1)) return true;
    }
    if (!onPlat && y != null && terrainBlock(r, cx, cz, y, px, pz)) return true;
    // teto baixo: não dá para entrar embaixo de uma laje sem espaço para a cabeça (ex.: subindo rampa)
    if (P > 0 && !onPlat && y != null) {
      const g = this.heightAt(px ?? cx + 0.5, pz ?? cz + 0.5);
      if (g + 0.9 > P && g < P) return true;
    }
    return false;
  }
  // caixas de colisão de uma célula bloqueada (paredes finas são só uma folha no meio)
  blockBoxes(cx, cz) {
    const r = this.room;
    if (!r?.lv || cx < 0 || cz < 0 || cx >= r.w || cz >= r.h) return null;
    const m = thinMask(r)[cz * r.w + cx];
    if (!m) return null;
    // se o bloqueio vem de outra coisa (água, objeto sólido), a célula inteira bloqueia
    const e = this.groundAt(cx, cz), id = this.occ.get(cx + ',' + cz), o = id && r.objects[id], oe = o && this.ts.get(o.t);
    if (e?.walk === false || oe?.solid) return null;
    return thinBoxes(cx, cz, m);
  }
  // laje acima de um ponto (para não atravessar plataformas vindo de baixo)
  ceilingAt(x, z) { return this.room?.plat ? platHeightAt(this.room, x, z) : 0; }
  // penhasco que bloqueia: devolve a altura do topo (para escalar) ou null
  cliffAt(cx, cz, y, px, pz) { const b = this.room?.lv && terrainBlock(this.room, cx, cz, y, px, pz); return b ? b.top : null; }

  showCursor(x, z, fw, fd, ok) {
    if (x == null) { this.cursor.visible = false; return; }
    this.cursor.visible = true;
    this.cursor.scale.set(fw, 1, fd);
    this.cursor.position.set(x, this.objY(x + 0.5, z + 0.5) + 0.03, z - fd + 1);
    this.cursor.material.color.set(ok ? 0x40ff60 : 0xff4040);
  }
}

function cellsFor(o, e) {
  const { fw, fd } = footprint(e);
  const out = [];
  for (let i = 0; i < fw; i++) for (let j = 0; j < fd; j++) out.push([o.x + i, o.z - j]);
  return out;
}

export function hashStr(s = '') {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0).toString(36);
}

function entryKey(e) {
  return [hashStr(e.svg), JSON.stringify(e.sheet || null), e.w, e.h, e.flat, settings.spriteRes].join('|');
}
