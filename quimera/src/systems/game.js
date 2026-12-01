// O jogo: cenas (vila / ilha da missão), combate, missões, câmera e desenho do mundo.
// update(dt) roda em passo fixo; render(alpha) só desenha (interpola posições).
import { CFG } from '../data/config.js';
import { ENEMIES } from '../data/enemies.js';
import { missionById } from '../data/missions.js';
import { Player, CHAR_W, CHAR_H } from '../entities/player.js';
import { Enemy } from '../entities/enemy.js';
import { projectiles, pickups, numbers, sparks, clearPools } from '../entities/pools.js';
import { buildVillage } from '../world/village.js';
import { buildIsland, freeSpotNear } from '../world/island.js';
import { SpatialHash } from '../world/spatial.js';
import { angDiff, rng } from '../core/math.js';
import { Inventory } from './inventory.js';

const PC = CFG.player;
const byY = (a, b) => a.ry - b.ry;
const mix = (a, b, t) => a + (b - a) * t;

export class Game {
  constructor({ renderer, hud, input, audio, ui }) {
    this.renderer = renderer; this.hud = hud; this.input = input; this.audio = audio; this.ui = ui;
    this.player = new Player('p0');
    this.inventory = new Inventory(CFG.inventorySlots);
    this.coins = 0; this.done = {}; this.look = 'p0';
    this.mode = 'title';       // 'title' | 'play'
    this.paused = false;
    this.scene = null;         // 'village' | 'island'
    this.cam = { x: 0, y: 0 };
    this.enemies = []; this.npcs = []; this.mission = null;
    this.hitStop = 0; this.shake = 0; this.goalText = ''; this.bossBar = null;
    this.list = []; this.near = []; this.show = { pause: true, potion: true, talk: false, attack: true };
    // o mundo visto pelos inimigos (sem alocar nada por quadro)
    this.world = {
      map: null, player: this.player,
      shoot: (x, y, vx, vy, dmg) => { const p = projectiles.spawn(); p.x = p.px = x; p.y = p.py = y; p.vx = vx; p.vy = vy; p.life = 2.5; p.dmg = dmg; this.audio.play('shoot'); },
      hitPlayer: (dmg, x, y) => this.hurtPlayer(dmg, x, y),
      slam: (x, y, r, dmg) => { this.audio.play('slam'); this.shake = 0.35; if (Math.hypot(this.player.x - x, this.player.y - y) < r + this.player.r) this.hurtPlayer(dmg, x, y); for (let i = 0; i < 10; i++) this.spark(x, y, '#c4b08a'); },
    };
  }

  // ---------------- cenas ----------------
  newGame(look) { this.look = look; this.coins = 10; this.done = {}; this.inventory.load([{ id: 'potion', n: 2 }]); }
  loadSave(d) { this.look = d.look; this.coins = d.coins; this.done = d.done || {}; this.inventory.load(d.inv); }
  enterVillage() {
    const { map, npcs } = buildVillage();
    this.setScene('village', map); this.npcs = npcs; this.enemies = []; this.mission = null; this.goalText = ''; this.bossBar = null;
    this.player.look = this.look; this.player.reset(map.spawn.x, map.spawn.y); this.player.face = Math.PI; // olhando para a vila
    this.audio.mood = 'village';
  }
  startMission(id) {
    const m = missionById(id); if (!m) return;
    const isl = buildIsland(m), r = rng(m.seed * 7 + 3);
    this.setScene('island', isl.map); this.npcs = []; this.enemies = [];
    this.mission = { m, killed: 0, total: 0, boss: null, complete: false, endT: 0 };
    const arenas = isl.arenas.map((a, i) => ({ ...a, i })).filter(a => a.i !== isl.spawnArena);
    let k = 0;
    for (const [type, n] of m.enemies) for (let i = 0; i < n; i++) { const a = arenas[k++ % arenas.length], s = freeSpotNear(isl.map, a.x, a.y, r, 5); this.enemies.push(new Enemy(type, s.x, s.y)); }
    if (m.boss) { const a = isl.arenas[isl.lairArena], s = freeSpotNear(isl.map, a.x, a.y, r, 1); const b = new Enemy(m.boss, s.x, s.y); this.enemies.push(b); this.mission.boss = b; }
    this.mission.total = m.goal === 'clear' ? this.enemies.length : 1;
    this.player.reset(isl.map.spawn.x, isl.map.spawn.y);
    this.audio.mood = 'island';
    this.updateGoal();
  }
  setScene(scene, map) {
    this.scene = scene; this.world.map = map; this.map = map;
    this.spatial = new SpatialHash(map.w, map.h, 2);
    clearPools();
    this.cam.x = map.spawn.x; this.cam.y = map.spawn.y;
    for (const o of map.objects) { o.rk = 'obj'; o.ry = o.y; }
  }
  play() { this.mode = 'play'; this.paused = false; this.input.clearAll(); }

  // ---------------- passo fixo ----------------
  update(dt) {
    const inp = this.input;
    if (inp.consume('back') || inp.consume('pause')) { this.ui.back(); }
    this.audio.tick();
    if (this.mode !== 'play' || this.paused) { inp.tapN = 0; this.titleCam(dt); return; }
    const p = this.player;

    // toques: primeiro os botões da HUD; senão falar (perto de NPC) ou atacar na direção do toque
    inp.eachTap((x, y) => {
      const b = this.hud.hit(x, y, this.show);
      if (b === 'pause') return this.ui.pause();
      if (b === 'potion') return this.usePotion();
      if (b === 'talk') return this.talk();
      if (b === 'attack') return this.attack(p.face);
      const wx = this.renderer.worldX(x), wy = this.renderer.worldY(y);
      const npc = this.npcAt(wx, wy);
      if (npc && Math.hypot(npc.x - p.x, npc.y - p.y) < CFG.interactRange + 1) return this.talk(npc);
      this.attack(Math.atan2(wx - p.x, wy - (p.y - 0.5)));
    });
    if (inp.consume('attack')) this.attack(p.face);
    if (inp.consume('interact')) this.talk();
    if (inp.consume('potion')) this.usePotion();

    p.update(dt, inp.moveX, inp.moveY, this.map);
    this.combatPlayer();

    // inimigos com câmera lenta curta no impacto (hit-stop)
    const edt = this.hitStop > 0 ? (this.hitStop -= dt, dt * 0.08) : dt;
    this.spatial.clear();
    for (const e of this.enemies) if (!e.dead) this.spatial.insert(e);
    let fighting = false;
    for (const e of this.enemies) {
      e.update(edt, this.world, this.spatial.query(e.x, e.y, 1.5, this.near));
      if (!e.dead && e.state !== 'idle') fighting = true;
      if (e.dead && !e.counted) this.onKill(e);
    }
    { const E = this.enemies; let w = 0; for (let i = 0; i < E.length; i++) if (!(E[i].dead && E[i].deadT > 0.6)) E[w++] = E[i]; E.length = w; } // corpos somem (sem criar lista nova)
    this.audio.mood = fighting ? 'fight' : this.scene === 'village' ? 'village' : 'island';
    this.updateProjectiles(edt); this.updatePickups(dt); this.updateFx(dt);

    // NPC por perto: aparece o botão "Falar"
    this.nearNpc = null;
    for (const n of this.npcs) if (Math.hypot(n.x - p.x, n.y - p.y) < CFG.interactRange) this.nearNpc = n;
    this.show.talk = !!this.nearNpc;

    this.followCam(dt);
    if (this.shake > 0) this.shake -= dt;

    // fim da missão / morte
    if (p.dead && !this.deathShown) { this.deathShown = true; this.audio.play('death'); setTimeout(() => this.ui.death(), 900); }
    if (this.mission?.complete && (this.mission.endT -= dt) <= 0 && !this.mission.shown) { this.mission.shown = true; this.ui.missionDone(this.mission.m); }
  }

  attack(dir) {
    if (this.scene === 'village') { if (this.nearNpc) this.talk(); return; } // vila: sem luta
    if (this.player.attack(dir)) this.audio.play('swing');
  }
  // golpe: acerta uma vez, no meio do movimento, quem está no arco e no alcance
  combatPlayer() {
    const p = this.player;
    if (!p.swinging || p.swingHit || p.swingProgress() < 0.35) return;
    p.swingHit = true;
    const list = this.spatial.query(p.x, p.y, PC.range + 1.2, this.near);
    let any = false;
    for (const e of list) {
      if (e.dead) continue;
      const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy);
      if (d > PC.range + e.r) continue;
      if (d > e.r + 0.3 && Math.abs(angDiff(p.swingDir, Math.atan2(dx, dy))) > PC.arc / 2) continue;
      const dmg = Math.round(PC.damage * (0.85 + Math.random() * 0.3));
      e.hurt(dmg, p.x, p.y, PC.knock);
      this.number(e.x, e.y - 1, String(dmg), '#fff7e6');
      for (let i = 0; i < 5; i++) this.spark(e.x, e.y - 0.4, '#fff3c0');
      any = true;
    }
    if (any) { this.audio.play('hit'); this.hitStop = PC.hitStop; this.shake = 0.12; this.vibrate(15); }
  }
  hurtPlayer(dmg, x, y) {
    if (!this.player.hurt(dmg, x, y)) return false;
    this.audio.play('hurt'); this.shake = 0.25; this.vibrate(40);
    this.number(this.player.x, this.player.y - 1.5, '-' + dmg, '#ff8a7a');
    return true;
  }
  onKill(e) {
    e.counted = true;
    this.audio.play(e.boss ? 'roar' : 'kill');
    const [a, b] = e.def.coins, n = a + Math.floor(Math.random() * (b - a + 1));
    for (let i = 0; i < n; i++) this.drop('coin', e.x, e.y);
    if (Math.random() < (e.boss ? 1 : 0.12)) this.drop('potion', e.x, e.y);
    else if (Math.random() < 0.15) this.drop('herb', e.x, e.y);
    const M = this.mission;
    if (M && !M.complete) {
      if (M.m.goal === 'clear') M.killed++;
      if (M.m.goal === 'boss' && e === M.boss) M.killed = 1;
      if (M.killed >= M.total) { M.complete = true; M.endT = 1.4; this.audio.play('win'); }
      this.updateGoal();
    }
  }
  updateGoal() {
    const M = this.mission;
    if (!M) { this.goalText = ''; this.bossBar = null; return; }
    this.goalText = M.complete ? 'Missão concluída!' : M.m.goal === 'boss' ? `Derrote: ${ENEMIES[M.m.boss].name}` : `Inimigos: ${M.killed}/${M.total}`;
  }
  usePotion() {
    const p = this.player, id = this.inventory.count('potion') ? 'potion' : this.inventory.count('herb') ? 'herb' : null;
    if (!id || p.dead || p.hp >= p.maxHp) return;
    this.inventory.remove(id, 1);
    const heal = id === 'potion' ? CFG.potionHeal : 2;
    p.hp = Math.min(p.maxHp, p.hp + heal); this.audio.play('heal'); this.number(p.x, p.y - 1.6, '+' + heal, '#9be07a');
  }
  talk(npc = this.nearNpc) { if (npc) { this.audio.play('ui'); this.ui.talk(npc); } }
  npcAt(x, y) { for (const n of this.npcs) if (Math.abs(n.x - x) < 0.7 && y > n.y - CHAR_H - 0.2 && y < n.y + 0.4) return n; return null; }

  // ---------------- projéteis, itens, efeitos (pools) ----------------
  updateProjectiles(dt) {
    const p = this.player;
    for (const b of projectiles.items) {
      if (!b.alive) continue;
      b.px = b.x; b.py = b.y; b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
      if (b.life <= 0 || this.map.isSolid(Math.floor(b.x), Math.floor(b.y))) { b.alive = false; continue; }
      if (Math.hypot(p.x - b.x, p.y - 0.3 - b.y) < p.r + 0.25) { this.hurtPlayer(b.dmg, b.x - b.vx, b.y - b.vy); b.alive = false; }
    }
  }
  drop(kind, x, y) {
    const it = pickups.spawn(); it.kind = kind; it.x = it.px = x + (Math.random() - 0.5) * 0.8; it.y = it.py = y + (Math.random() - 0.5) * 0.8; it.z = 0; it.vz = 4 + Math.random() * 2; it.t = 0; it.magnet = false; it.rk = 'pickup';
  }
  updatePickups(dt) {
    const p = this.player;
    for (const it of pickups.items) {
      if (!it.alive) continue;
      it.px = it.x; it.py = it.y; it.t += dt;
      it.vz -= 18 * dt; it.z = Math.max(0, it.z + it.vz * dt); if (it.z === 0) it.vz = 0;
      const dx = p.x - it.x, dy = p.y - it.y, d = Math.hypot(dx, dy);
      if (it.t > 0.4 && d < CFG.magnetRadius) it.magnet = true;
      if (it.magnet && !p.dead) { const sp = 9 * dt / Math.max(d, 0.001); it.x += dx * Math.min(1, sp); it.y += dy * Math.min(1, sp); }
      if (it.t > 0.4 && d < CFG.pickupRadius && !p.dead) {
        if (it.kind === 'coin') { this.coins++; this.audio.play('coin'); }
        else if (this.inventory.add(it.kind, 1)) this.audio.play('pickup');
        else continue; // inventório cheio: fica no chão
        it.alive = false;
      }
      if (it.t > 30) it.alive = false;
    }
  }
  number(x, y, text, color) { const n = numbers.spawn(); n.x = x; n.y = y; n.t = 0; n.text = text; n.color = color; }
  spark(x, y, color) { const s = sparks.spawn(); s.x = x; s.y = y; const a = Math.random() * Math.PI * 2, v = 2 + Math.random() * 3; s.vx = Math.cos(a) * v; s.vy = Math.sin(a) * v - 1.5; s.t = 0; s.life = 0.35 + Math.random() * 0.2; s.color = color; }
  updateFx(dt) {
    for (const n of numbers.items) if (n.alive && (n.t += dt) > 0.8) n.alive = false;
    for (const s of sparks.items) if (s.alive) { s.t += dt; s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 8 * dt; if (s.t > s.life) s.alive = false; }
  }
  vibrate(ms) { if (this.options?.vibrate && navigator.vibrate) navigator.vibrate(ms); }

  // ---------------- câmera ----------------
  followCam(dt) {
    const k = 1 - Math.exp(-8 * dt), p = this.player;
    this.cam.x += (p.x - this.cam.x) * k; this.cam.y += (p.y - 0.5 - this.cam.y) * k;
  }
  titleCam(dt) { if (this.mode === 'title' && this.map) { this.titleT = (this.titleT || 0) + dt; this.cam.x = this.map.spawn.x + Math.sin(this.titleT * 0.15) * 3; this.cam.y = this.map.spawn.y - 2 + Math.cos(this.titleT * 0.1) * 2; } }

  // ---------------- desenho ----------------
  render(alpha) {
    if (!this.map) return;
    if (this.paused && this.renderedPaused) return; // pausado: a tela não muda
    this.renderedPaused = this.paused;
    const R = this.renderer, ctx = R.ctx, cam = this.cam;
    const sh = this.shake > 0 ? this.shake * 0.3 : 0;
    R.begin(this.map, { x: cam.x + (Math.random() - 0.5) * sh, y: cam.y + (Math.random() - 0.5) * sh });

    // avisos no chão (área do pisão do chefe, preparação)
    for (const e of this.enemies) if (!e.dead && e.state === 'slamUp') R.ring(e.x, e.y, e.def.slamRadius, '#d8453a', 0.25 + 0.35 * (1 - e.t / e.def.windup), 1);
    for (const e of this.enemies) if (!e.dead && e.telegraph && e.state !== 'slamUp') R.ring(e.x, e.y, e.r * 1.4, '#d8453a', 0.7);

    // lista de desenho ordenada pela profundidade (y)
    const L = this.list; L.length = 0;
    for (const o of this.map.objects) if (R.visible(o.x, o.y, 4)) L.push(o);
    for (const n of this.npcs) { n.rk = 'npc'; n.ry = n.y; L.push(n); }
    for (const e of this.enemies) { e.rk = 'enemy'; e.ry = mix(e.py, e.y, alpha); L.push(e); }
    for (const it of pickups.items) if (it.alive) { it.ry = mix(it.py, it.y, alpha); L.push(it); }
    if (this.mode === 'play') { const p = this.player; p.rk = 'player'; p.ry = mix(p.py, p.y, alpha); L.push(p); }
    L.sort(byY);
    for (const o of L) {
      if (o.rk === 'obj') { if (o.flat) R.sprite('o_' + o.kind, o.x, o.y + o.h / 2, o.w, o.h); else R.sprite('o_' + o.kind, o.x, o.y, o.w, o.h); }
      else if (o.rk === 'npc') this.drawNpc(o);
      else if (o.rk === 'enemy') this.drawEnemy(o, mix(o.px, o.x, alpha), o.ry);
      else if (o.rk === 'pickup') { R.shadow(mix(o.px, o.x, alpha), o.ry, 0.18); R.sprite(o.kind === 'coin' ? 'i_coin' : 'i_' + o.kind, mix(o.px, o.x, alpha), o.ry - o.z * 0.2 - 0.05, 0.42, 0.42); }
      else if (o.rk === 'player') this.drawPlayer(mix(o.px, o.x, alpha), o.ry);
    }
    // projéteis, faíscas e números
    ctx.fillStyle = '#7ab84a';
    for (const b of projectiles.items) if (b.alive) { ctx.beginPath(); ctx.arc(R.sx(mix(b.px, b.x, alpha)), R.sy(mix(b.py, b.y, alpha)), R.tp * 0.13, 0, Math.PI * 2); ctx.fill(); }
    for (const s of sparks.items) if (s.alive) { ctx.globalAlpha = 1 - s.t / s.life; ctx.fillStyle = s.color; const z = R.tp * 0.07; ctx.fillRect(R.sx(s.x) - z, R.sy(s.y) - z, z * 2, z * 2); }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center'; ctx.font = `800 ${Math.round(R.tp * 0.38)}px system-ui, sans-serif`; ctx.lineWidth = R.tp * 0.08; ctx.strokeStyle = '#24323a';
    for (const n of numbers.items) if (n.alive) { const y = R.sy(n.y - n.t * 0.8); ctx.globalAlpha = n.t > 0.55 ? (0.8 - n.t) / 0.25 : 1; ctx.strokeText(n.text, R.sx(n.x), y); ctx.fillStyle = n.color; ctx.fillText(n.text, R.sx(n.x), y); }
    ctx.globalAlpha = 1;
    // barra do chefe (só lutando)
    const B = this.mission?.boss;
    this.bossBar = B && !B.dead && B.state !== 'idle' ? (this._bb ||= { name: B.def.name, hp: 0, max: B.maxHp }) : null;
    if (this.bossBar) this.bossBar.hp = B.hp;
    this.show.potion = this.scene === 'island'; this.show.attack = this.scene === 'island';
    if (this.mode === 'play') this.hud.draw(this, this.show);
  }

  drawPlayer(x, y) {
    const R = this.renderer, p = this.player, ctx = R.ctx;
    R.shadow(x, y, 0.32);
    if (p.dead) { ctx.globalAlpha = 0.5; }
    if (p.invuln > 0 && !p.dead && Math.floor(p.invuln * 14) % 2) ctx.globalAlpha = 0.35; // pisca invencível
    const f = p.frame();
    const swordBehind = f.back;
    if (this.scene === 'island' && swordBehind) this.drawSword(x, y);
    R.sprite(f.name, x, y + 0.02, CHAR_W, CHAR_H, f.flip);
    if (this.scene === 'island' && !swordBehind) this.drawSword(x, y);
    ctx.globalAlpha = 1;
    // rastro do golpe
    if (p.swinging) {
      const t = p.swingProgress(), a0 = p.swingDir - PC.arc / 2, a1 = a0 + PC.arc * Math.min(1, t * 1.3);
      ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = R.tp * 0.12; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.ellipse(R.sx(x), R.sy(y - 0.45), PC.range * 0.85 * R.tp, PC.range * 0.6 * R.tp, 0, Math.PI / 2 - a1, Math.PI / 2 - a0); ctx.stroke();
    }
  }
  // espada na mão: aponta para a frente parada e varre o arco no golpe
  drawSword(x, y) {
    const R = this.renderer, p = this.player, ctx = R.ctx, fr = R.atlas.frames.w_sword; if (!fr) return;
    let a = p.face + 0.6;
    if (p.swinging) { const t = p.swingProgress(), e = 1 - (1 - t) * (1 - t); a = p.swingDir - PC.arc / 2 + PC.arc * e; }
    const hx = x + Math.sin(p.face + 0.9) * 0.28, hy = y - 0.55 + Math.cos(p.face + 0.9) * 0.12;
    const vx = Math.sin(a), vy = Math.cos(a) * 0.75, rot = Math.atan2(vx, -vy), c = Math.cos(rot), s = Math.sin(rot);
    const w = 0.32 * R.tp * 0.9, h = 0.96 * R.tp * 0.9;
    ctx.setTransform(c, s, -s, c, R.sx(hx), R.sy(hy));
    ctx.drawImage(R.atlas.img, fr[0], fr[1], fr[2], fr[3], -w / 2, -h * 0.8, w, h);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }
  drawEnemy(e, x, y) {
    const R = this.renderer, d = e.def, ctx = R.ctx, fr = R.atlas.frames[d.sprite]; if (!fr) return;
    const u = R.atlas.unit, w = fr[2] / u * d.scale, h = fr[3] / u * d.scale;
    R.shadow(x, y, Math.max(0.3, w * 0.4));
    if (e.dead) ctx.globalAlpha = Math.max(0, 1 - e.deadT / 0.6);
    else if (e.telegraph && Math.floor(e.t * 12) % 2) ctx.globalAlpha = 0.55; // pisca preparando o golpe
    const sq = e.flash > 0 ? 1.15 : 1; // "amassa" quando apanha
    R.sprite(d.sprite, x, y + 0.05, w * sq, h / sq, !e.faceRight);
    ctx.globalAlpha = 1;
    if (!e.dead && !d.boss && e.hp < e.maxHp) { // barrinha de vida
      const bx = R.sx(x) - R.tp * 0.4, by = R.sy(y - h) - R.tp * 0.2;
      ctx.fillStyle = 'rgba(36,50,58,.6)'; ctx.fillRect(bx, by, R.tp * 0.8, R.tp * 0.1);
      ctx.fillStyle = '#d8453a'; ctx.fillRect(bx, by, R.tp * 0.8 * Math.max(0, e.hp / e.maxHp), R.tp * 0.1);
    }
  }
  drawNpc(n) {
    const R = this.renderer, ctx = R.ctx;
    R.shadow(n.x, n.y, 0.32);
    R.sprite(`c_${n.sprite}_0_0`, n.x, n.y + 0.02, CHAR_W, CHAR_H);
    // nome (e um "!" quando o jogador está perto)
    ctx.textAlign = 'center'; ctx.font = `700 ${Math.round(R.tp * 0.26)}px system-ui, sans-serif`; ctx.lineWidth = R.tp * 0.06; ctx.strokeStyle = 'rgba(250,247,240,.9)'; ctx.fillStyle = '#24323a';
    const ty = R.sy(n.y - CHAR_H - 0.12);
    ctx.strokeText(n.name, R.sx(n.x), ty); ctx.fillText(n.name, R.sx(n.x), ty);
    if (this.nearNpc === n) { ctx.font = `900 ${Math.round(R.tp * 0.5)}px system-ui, sans-serif`; ctx.fillStyle = '#e0a83a'; ctx.strokeText('!', R.sx(n.x), ty - R.tp * 0.32); ctx.fillText('!', R.sx(n.x), ty - R.tp * 0.32); }
  }
}
