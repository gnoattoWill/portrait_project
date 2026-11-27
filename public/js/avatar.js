// Personagens (jogador local e remotos) + física de movimento 360°.
import * as THREE from 'three';
import { curved, bendPoint } from './curve.js';
import { characterSvg, characterBackSvg, svgCanvas, canvasTexture } from './textures.js';
import { shadowTexture } from './renderer.js';
import { settings } from './settings.js';

const texCache = new Map();
function avatarTextures(color) {
  if (texCache.has(color)) return texCache.get(color);
  const set = { front: [], back: [], ready: null };
  set.ready = Promise.all([0, 1, 2].flatMap(f => [
    svgCanvas(characterSvg(color, f), 128, 192).then(c => { set.front[f] = canvasTexture(c); }),
    svgCanvas(characterBackSvg(color, f), 128, 192).then(c => { set.back[f] = canvasTexture(c); }),
  ]));
  texCache.set(color, set);
  return set;
}

const SPR_W = 0.95, SPR_H = 1.42;
const sprGeo = new THREE.PlaneGeometry(SPR_W, SPR_H).translate(0, SPR_H / 2, 0);
const shadowGeo = new THREE.PlaneGeometry(0.75, 0.5).rotateX(-Math.PI / 2);

export class Avatar {
  constructor(scene, { name = '', color = '#f08a3a', labels } = {}) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.mat = curved(new THREE.MeshBasicMaterial({ transparent: false, alphaTest: 0.5, side: THREE.DoubleSide }));
    this.sprite = new THREE.Mesh(sprGeo, this.mat);
    this.sprite.frustumCulled = false;
    this.shadow = new THREE.Mesh(shadowGeo, curved(new THREE.MeshBasicMaterial({ map: shadowTexture(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })));
    this.shadow.position.y = 0.02; this.shadow.frustumCulled = false;
    this.group.add(this.sprite, this.shadow);
    scene.add(this.group);
    this.x = 0; this.y = 0; this.z = 0; this.rot = 0; this.speed = 0;
    this.walkT = 0;
    this.label = null;
    if (labels) {
      this.label = document.createElement('div');
      this.label.className = 'nametag';
      labels.appendChild(this.label);
    }
    this.setProfile(name, color);
  }

  setProfile(name, color) {
    this.name = name; this.color = color;
    this.tex = avatarTextures(color);
    this.tex.ready.then(() => this.applyTex(true));
    if (this.label) this.label.textContent = name;
  }

  applyTex(force) {
    const dirSet = this.facingBack ? this.tex.back : this.tex.front;
    const frame = this.speed > 0.2 ? (Math.floor(this.walkT * 2) % 2 ? 1 : 2) : 0;
    const t = dirSet[frame];
    if (t && (force || this.mat.map !== t)) { this.mat.map = t; this.mat.needsUpdate = true; }
  }

  update(dt, camYaw, heightAt) {
    this.y = heightAt ? heightAt(this.x, this.z) : 0;
    const bob = this.speed > 0.2 ? Math.abs(Math.sin(this.walkT * Math.PI)) * 0.06 : 0;
    this.walkT += dt * (1.4 + this.speed * 0.9);
    this.group.position.set(this.x, this.y, this.z);
    this.sprite.position.y = bob;
    this.sprite.rotation.y = camYaw;
    // direção do personagem em relação à câmera
    const dx = Math.sin(this.rot), dz = Math.cos(this.rot);
    const toCam = dx * Math.sin(camYaw) + dz * Math.cos(camYaw);
    const side = dx * Math.cos(camYaw) - dz * Math.sin(camYaw);
    this.facingBack = toCam < -0.25;
    this.sprite.scale.x = side < -0.05 ? -1 : 1;
    this.sprite.rotation.z = -side * Math.min(1, this.speed / 5) * 0.12;
    const sq = 1 + bob * 0.6;
    this.sprite.scale.y = sq;
    this.shadow.visible = settings.shadows;
    this.applyTex(false);
  }

  updateLabel(camera, w, h) {
    if (!this.label) return;
    const p = bendPoint(new THREE.Vector3(this.x, this.y + SPR_H + 0.25, this.z));
    p.project(camera);
    const vis = this.group.visible && p.z < 1 && p.z > -1;
    this.label.style.display = vis ? '' : 'none';
    if (vis) this.label.style.transform = `translate(-50%,-100%) translate(${(p.x * 0.5 + 0.5) * w}px, ${(-p.y * 0.5 + 0.5) * h}px)`;
  }

  setVisible(v) { this.group.visible = v; if (this.label) this.label.style.display = v ? '' : 'none'; }

  dispose() {
    this.scene.remove(this.group);
    this.label?.remove();
  }
}

// ---------- física do jogador ----------
export class PlayerController {
  constructor() { this.vx = 0; this.vz = 0; }

  step(av, dt, move, camYaw, view) {
    const fx = -Math.sin(camYaw), fz = -Math.cos(camYaw); // frente da câmera no chão
    const rx = Math.cos(camYaw), rz = -Math.sin(camYaw);  // direita
    const wx = rx * move.x + fx * move.y, wz = rz * move.x + fz * move.y;
    const target = (move.run ? settings.runSpeed : settings.walkSpeed) * move.mag;
    const wm = Math.hypot(wx, wz) || 1;
    const tvx = wx / wm * target, tvz = wz / wm * target;
    const k = 1 - Math.exp(-(move.mag > 0.01 ? settings.accel : settings.friction) * dt);
    this.vx += (tvx - this.vx) * k;
    this.vz += (tvz - this.vz) * k;
    if (Math.hypot(this.vx, this.vz) < 0.01 && move.mag < 0.01) this.vx = this.vz = 0;

    // rotação suave em direção ao movimento desejado (360°)
    if (move.mag > 0.05) {
      const want = Math.atan2(wx, wz);
      let d = want - av.rot;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      av.rot += d * (1 - Math.exp(-settings.turnSpeed * dt));
    }

    const r = settings.playerRadius;
    const sub = Math.max(1, Math.ceil(Math.hypot(this.vx, this.vz) * dt / (r * 0.5)));
    for (let i = 0; i < sub; i++) {
      av.x += this.vx * dt / sub;
      av.z += this.vz * dt / sub;
      if (settings.collision) resolve(av, r, view);
    }
    if (!settings.collision) {
      av.x = Math.max(0.1, Math.min(view.room.w - 0.1, av.x));
      av.z = Math.max(0.1, Math.min(view.room.h - 0.1, av.z));
    }
    av.speed = Math.hypot(this.vx, this.vz);
  }
}

function resolve(av, r, view) {
  for (let it = 0; it < 3; it++) {
    let moved = false;
    const x0 = Math.floor(av.x - r), x1 = Math.floor(av.x + r);
    const z0 = Math.floor(av.z - r), z1 = Math.floor(av.z + r);
    for (let cz = z0; cz <= z1; cz++) for (let cx = x0; cx <= x1; cx++) {
      if (!view.isBlocked(cx, cz)) continue;
      const px = Math.max(cx, Math.min(av.x, cx + 1));
      const pz = Math.max(cz, Math.min(av.z, cz + 1));
      let dx = av.x - px, dz = av.z - pz;
      const d = Math.hypot(dx, dz);
      if (d >= r) continue;
      if (d < 1e-6) { // centro dentro da célula: empurra pelo menor eixo
        const l = av.x - cx, rr = cx + 1 - av.x, t = av.z - cz, b = cz + 1 - av.z;
        const m = Math.min(l, rr, t, b);
        if (m === l) av.x = cx - r; else if (m === rr) av.x = cx + 1 + r; else if (m === t) av.z = cz - r; else av.z = cz + 1 + r;
      } else {
        av.x = px + dx / d * r; av.z = pz + dz / d * r;
      }
      moved = true;
    }
    if (!moved) break;
  }
}
