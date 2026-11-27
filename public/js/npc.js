// NPCs (IA simples, diálogo, combate) e itens caídos no chão.
import * as THREE from 'three';
import { Avatar, resolve } from './avatar.js';
import { curved } from './curve.js';
import { svgCanvas, canvasTexture } from './textures.js';
import { ITEMS } from './items.js';
import { settings } from './settings.js';

const NPC_R = 0.3;

export class NpcManager {
  constructor(game) {
    this.game = game;
    this.list = new Map(); // id -> state
    this.dead = new Map(); // roomId:id -> tempo de renascer (persistente entre cômodos)
  }

  get view() { return this.game.view; }

  setRoom(room) {
    for (const s of this.list.values()) s.av.dispose();
    this.list.clear();
    for (const n of Object.values(room.npcs || {})) this.spawn(n);
  }

  spawn(def) {
    const g = this.game;
    const entry = def.sprite !== 'person' ? g.view.ts.get(def.sprite) : null;
    const av = new Avatar(g.scene, { name: def.name, look: def.look, labels: g.labels, sprite: entry, sheets: g.world.sheets });
    av.x = def.x; av.z = def.z;
    const st = { def, av, hp: def.hp, atkCd: 0, wait: Math.random() * 2, target: null, talk: 0, kx: 0, kz: 0, vx: 0, vz: 0 };
    if (def.attackable) av.setHp(def.hp, def.hp);
    const dead = this.dead.get(g.roomId + ':' + def.id);
    if (dead && dead.until > performance.now()) {
      st.deadUntil = dead.until; st.loot = dead.loot;
      av.x = dead.x; av.z = dead.z;
      av.update(0, g.camYaw, null); av.setCorpse(true);
    }
    this.list.set(def.id, st);
    return st;
  }

  // reflete alterações vindas de operações (editor de NPCs ou rede)
  refresh(room) {
    const ids = new Set(Object.keys(room.npcs || {}));
    for (const [id, s] of this.list) {
      if (!ids.has(id)) { s.av.dispose(); this.list.delete(id); continue; }
      const def = room.npcs[id];
      if (JSON.stringify(def) !== JSON.stringify(s.def)) {
        const pos = [s.av.x, s.av.z], moved = def.x !== s.def.x || def.z !== s.def.z;
        s.av.dispose(); this.list.delete(id);
        const ns = this.spawn(def);
        if (!moved) { ns.av.x = pos[0]; ns.av.z = pos[1]; }
      }
    }
    for (const id of ids) if (!this.list.has(id)) this.spawn(room.npcs[id]);
  }

  nearestTalkable(px, pz, maxD = 1.5) {
    let best = null, bd = maxD;
    for (const s of this.list.values()) {
      if (s.deadUntil || s.def.hostile) continue;
      const d = Math.hypot(s.av.x - px, s.av.z - pz);
      if (d < bd) { bd = d; best = s; }
    }
    return best;
  }

  talk(s) {
    const lines = s.def.dialog;
    const p = this.game.player;
    s.av.rot = Math.atan2(p.x - s.av.x, p.z - s.av.z);
    s.wait = 4; s.target = null;
    if (!lines.length) { s.av.say('...'); return; }
    s.av.say(lines[s.talk % lines.length], 4500);
    s.talk++;
  }

  // golpe do jogador. arc = meia-abertura em radianos. chance = 0..1 por alvo.
  // Retorna quantos alvos estavam na área.
  hit(px, pz, dirRot, range, arc, dmg, chance = 1) {
    let n = 0;
    const g = this.game;
    const dx = Math.sin(dirRot), dz = Math.cos(dirRot);
    for (const s of this.list.values()) {
      if (s.deadUntil || !s.def.attackable) continue;
      const ox = s.av.x - px, oz = s.av.z - pz, d = Math.hypot(ox, oz);
      if (d > range + NPC_R) continue;
      if (d > 0.35 && (ox * dx + oz * dz) / d < Math.cos(arc)) continue;
      n++;
      if (Math.random() > chance) { g.floatText(s.av.x, s.av.z, 'Errou!', 'miss', s.av.h); continue; }
      s.hp -= dmg;
      g.floatText(s.av.x, s.av.z, '-' + dmg, 'dmg', s.av.h);
      s.av.flash(); s.av.setHp(s.hp, s.def.hp);
      s.combatT = 5;
      if (!s.def.dummy && s.def.speed > 0) { const k = settings.knockback / Math.max(d, 0.3); s.kx = ox * k; s.kz = oz * k; }
      s.wait = 0.4;
      if (s.hp <= 0) this.kill(s);
    }
    return n;
  }

  // o corpo fica no chão com o saque até o NPC renascer
  kill(s) {
    const g = this.game;
    const respawn = s.def.respawn > 0 ? performance.now() + s.def.respawn * 1000 : Infinity;
    s.deadUntil = respawn;
    s.loot = [];
    if (!s.def.dummy) {
      if (s.def.drop && ITEMS[s.def.drop] && Math.random() < s.def.dropChance) s.loot.push({ id: s.def.drop, n: 1 });
      if (Math.random() < 0.25) s.loot.push({ id: 'fruit', n: 1 });
    } else s.loot = null; // boneco não tem saque
    s.av.setCorpse(true);
    s.kx = s.kz = 0;
    this.dead.set(g.roomId + ':' + s.def.id, { until: respawn, loot: s.loot, x: s.av.x, z: s.av.z });
    g.stats.kills = (g.stats.kills || 0) + 1;
    g.toast(`${s.def.name} derrotado!`);
  }

  update(dt) {
    const g = this.game, p = g.player, now = performance.now();
    for (const s of this.list.values()) {
      const { def, av } = s;
      if (s.deadUntil) {
        if (now < s.deadUntil) continue;
        s.deadUntil = 0; s.loot = null; this.dead.delete(g.roomId + ':' + def.id);
        if (g.container?.ref === s) g.closeContainer();
        av.setCorpse(false);
        s.hp = def.hp; av.x = def.x; av.z = def.z; av.setHp(def.hp, def.attackable ? def.hp : null);
        av.setVisible(true);
      }
      const toP = Math.hypot(p.x - av.x, p.z - av.z);
      // barra de vida só em combate e de perto (sendo atacado, atacando ou na mira)
      s.combatT = Math.max(0, (s.combatT || 0) - dt);
      if (def.hostile && !g.dead && toP < def.aggro) s.combatT = Math.max(s.combatT, 1.5);
      av.showHp(def.attackable && toP < 7 && (s.combatT > 0 || g.lock === s));
      av.nameOn = settings.showNames && toP < settings.nameDistance;
      let tx = null, tz = null, speed = def.speed;
      s.wait -= dt; s.atkCd -= dt;
      const homeD = Math.hypot(av.x - def.x, av.z - def.z);
      const leash = def.radius + def.aggro + 4;
      if (def.hostile && !g.dead && toP < def.aggro && homeD < leash) {
        tx = p.x; tz = p.z; speed = def.speed * 1.35;
        if (toP < 0.75 && s.atkCd <= 0) {
          s.atkCd = 1.0; av.attack(Math.atan2(p.x - av.x, p.z - av.z));
          if (Math.random() * 100 < settings.npcHitChance) g.damagePlayer(def.damage, av.x, av.z);
          else g.floatText(p.x, p.z, 'Desviou!', 'miss', p.h);
        }
        if (toP < 0.6) tx = null;
      } else if (def.behavior === 'follow' && toP < 10 && toP > 1.6) {
        tx = p.x; tz = p.z;
      } else if (def.behavior === 'wander' || (def.hostile && homeD > def.radius + 0.5) || (def.behavior === 'idle' && def.speed > 0 && toP > 3)) {
        // NPCs "parados" também dão uma voltinha de vez em quando (raio curto, pausas longas)
        const idle = def.behavior === 'idle';
        if (!s.target && s.wait <= 0) {
          const a = Math.random() * Math.PI * 2, r = Math.random() * (idle ? Math.min(1.5, def.radius) : def.radius);
          s.target = { x: def.x + Math.cos(a) * r, z: def.z + Math.sin(a) * r };
        }
        if (s.target) {
          tx = s.target.x; tz = s.target.z;
          if (Math.hypot(tx - av.x, tz - av.z) < 0.3) { s.target = null; s.wait = idle ? 5 + Math.random() * 8 : 1 + Math.random() * 3; tx = null; }
        }
      } else if (def.behavior === 'idle' && toP < 3 && s.wait <= 0) {
        // vira para o jogador quando perto
        let d = Math.atan2(p.x - av.x, p.z - av.z) - av.rot; d = Math.atan2(Math.sin(d), Math.cos(d));
        av.rot += d * Math.min(1, dt * 5);
      }
      if (s.wait > 0 && !(def.hostile && toP < def.aggro)) tx = null;
      let wx = 0, wz = 0;
      if (tx != null) {
        const dx = tx - av.x, dz = tz - av.z, m = Math.hypot(dx, dz) || 1;
        wx = dx / m * speed; wz = dz / m * speed;
        let d = Math.atan2(dx, dz) - av.rot; d = Math.atan2(Math.sin(d), Math.cos(d));
        av.rot += d * Math.min(1, dt * 8);
      }
      const k = 1 - Math.exp(-8 * dt);
      s.vx += (wx - s.vx) * k; s.vz += (wz - s.vz) * k;
      const ox = av.x, oz = av.z;
      av.x += (s.vx + s.kx) * dt; av.z += (s.vz + s.kz) * dt;
      s.kx *= Math.exp(-10 * dt); s.kz *= Math.exp(-10 * dt);
      resolve(av, NPC_R, this.view);
      // não atravessa o jogador
      const pd = Math.hypot(av.x - p.x, av.z - p.z), minD = NPC_R + settings.playerRadius;
      if (pd < minD && pd > 1e-4) { av.x = p.x + (av.x - p.x) / pd * minD; av.z = p.z + (av.z - p.z) / pd * minD; }
      if (tx != null && Math.hypot(av.x - ox, av.z - oz) < speed * dt * 0.2 && s.target) { s.target = null; s.wait = 0.5; }
      av.speed = Math.hypot(av.x - ox, av.z - oz) / Math.max(dt, 1e-3);
      av.update(dt, g.camYaw, (x, z) => this.view.heightAt(x, z));
    }
  }

  updateLabels(camera, w, h) { for (const s of this.list.values()) if (!s.deadUntil) s.av.updateLabel(camera, w, h); }
}

// ---------- itens no chão ----------
const itemTex = new Map();
function itemMaterial(id) {
  if (itemTex.has(id)) return itemTex.get(id);
  const mat = curved(new THREE.MeshBasicMaterial({ alphaTest: 0.5, side: THREE.DoubleSide }));
  svgCanvas(ITEMS[id].svg, 96, 96).then(c => { mat.map = canvasTexture(c); mat.needsUpdate = true; });
  itemTex.set(id, mat);
  return mat;
}
const itemGeo = new THREE.PlaneGeometry(0.55, 0.55).translate(0, 0.3, 0);

export class Pickups {
  constructor(game) { this.game = game; this.items = []; }
  take(it) {
    const g = this.game, i = this.items.indexOf(it);
    if (i < 0) return;
    g.inv.add(it.id);
    g.toast(`+1 ${ITEMS[it.id].name}`);
    g.dirty = true;
    g.scene.remove(it.mesh);
    this.items.splice(i, 1);
    g.emit('inventory');
  }
  clear() { for (const it of this.items) this.game.scene.remove(it.mesh); this.items = []; }
  drop(id, x, z) {
    const m = new THREE.Mesh(itemGeo, itemMaterial(id));
    m.frustumCulled = false;
    const a = Math.random() * Math.PI * 2;
    const it = { id, x: x + Math.cos(a) * 0.4, z: z + Math.sin(a) * 0.4, mesh: m, t: 0, room: this.game.roomId };
    this.items.push(it);
    this.game.scene.add(m);
  }
  update(dt) {
    const g = this.game, p = g.player;
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i];
      it.t += dt;
      it.mesh.visible = it.room === g.roomId;
      if (!it.mesh.visible) continue;
      it.mesh.position.set(it.x, g.view.heightAt(it.x, it.z) + Math.abs(Math.sin(it.t * 3)) * 0.12, it.z);
      it.mesh.rotation.y = g.camYaw;
      void p; // só é pego ao interagir (veja take)
    }
  }
}
