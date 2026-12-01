// Testes de lógica (rodam em Node, sem navegador): npm test
import assert from 'node:assert/strict';
import { initConfig, CFG, setPending, exportNext, pendingCount, discardPending } from '../src/core/config.js';
import { HUB_MAP, MISSION_MAP, parseMap, isSolid } from '../src/world/maps.js';
import { Physics, makeBody } from '../src/world/physics.js';
import { PathFinder } from '../src/world/path.js';
import { Mob, MOB_STATES } from '../src/entities/mob.js';
import { Boss, BOSS_STATES } from '../src/entities/boss.js';
import { Player } from '../src/entities/player.js';
import { charSvg, OPTIONS, defaultLook, randomLook } from '../src/art/character.js';
import { mobSvg, bossSvg } from '../src/art/creatures.js';
import { Saves, fmtTime } from '../src/game/save.js';
import { DEF } from '../src/data/configdef.js';

let n = 0;
const test = (name, fn) => { try { fn(); n++; console.log('ok  ' + name); } catch (e) { console.error('ERRO ' + name + '\n', e); process.exit(1); } };

initConfig();

test('config: todos os campos têm padrão e limites válidos', () => {
  for (const f in DEF) for (const k in DEF[f].fields) {
    const d = DEF[f].fields[k];
    assert.ok(k in CFG[f], f + '.' + k);
    if (!d.type || d.type === 'num') assert.ok(d.v >= d.min && d.v <= d.max, `${f}.${k} fora dos limites`);
  }
});
test('config: pendentes entram no JSON da próxima build e não mudam a build atual', () => {
  const before = CFG.fisica.gravity;
  setPending('fisica', 'gravity', 40);
  assert.equal(pendingCount(), 1);
  assert.equal(exportNext().fisica.gravity, 40);
  assert.equal(CFG.fisica.gravity, before);
  discardPending();
  assert.equal(pendingCount(), 0);
});

const hub = parseMap(HUB_MAP), mis = parseMap(MISSION_MAP);
test('mapas: HUB e missão têm início, NPC, chefe e lugares de cristais/mobs', () => {
  assert.ok(hub.spawns.player && hub.spawns.npc);
  assert.ok(mis.spawns.player && mis.spawns.boss);
  assert.ok(mis.spawns.crystals.length >= CFG.logica.collectGoal);
  assert.ok(mis.spawns.mobs.length >= CFG.logica.killGoal);
  assert.ok(!isSolid(mis, Math.floor(mis.spawns.player.x), Math.floor(mis.spawns.player.z)));
  assert.ok(mis.w * mis.h > hub.w * hub.h, 'o mapa da missão é maior');
});
test('A*: do início da missão até o chefe, a todos os cristais e mobs', () => {
  const pf = new PathFinder(mis), s = mis.spawns.player;
  for (const t of [mis.spawns.boss, ...mis.spawns.crystals, ...mis.spawns.mobs]) {
    const path = pf.find(s.x, s.z, t.x, t.z, 5000);
    assert.ok(path, `sem caminho até (${t.x}, ${t.z})`);
  }
  const pf2 = new PathFinder(hub);
  assert.ok(pf2.find(hub.spawns.player.x, hub.spawns.player.z, hub.spawns.npc.x, hub.spawns.npc.z + 1));
});
test('física: corpo não atravessa água/árvores e cai com gravidade', () => {
  const ph = new Physics(mis);
  const river = mis.ground.findIndex((g, i) => g === 4);
  const rz = Math.floor(river / mis.w);
  const b = ph.add(makeBody(5.5, rz + 4.5, 0.3));
  b.mz = -8; // anda para dentro do rio
  for (let i = 0; i < 120; i++) ph.step(1 / 60);
  assert.ok(b.z > rz + 3, 'entrou na água');
  b.y = 2; b.vy = 0;
  for (let i = 0; i < 120; i++) ph.step(1 / 60);
  assert.equal(b.y, 0);
});
test('física: corpo pesado empurra o leve (corpos rígidos)', () => {
  const ph = new Physics(hub);
  const sp = hub.spawns.player;
  const a = ph.add(makeBody(sp.x, sp.z, 0.4, 10)), c = ph.add(makeBody(sp.x + 0.5, sp.z, 0.4, 1));
  ph.step(1 / 60);
  assert.ok(c.x - sp.x > a.x - sp.x + 0.6);
});

// jogo falso para rodar as máquinas de estado
function fakeGame(map) {
  const physics = new Physics(map), path = new PathFinder(map);
  const g = {
    physics, path, mobs: [], tele: [],
    audio: { play() {} }, renderer: { cam: { shake: 0 } },
    fxMark() {}, fxText() {}, fxRing() {}, fxPoof() {},
    addTele(t) { g.tele.push(t); return t; }, removeTele(t) { g.tele = g.tele.filter(x => x !== t); },
    onMobKilled() { g.killed = (g.killed || 0) + 1; }, onBossKilled() { g.bossDead = true; },
    spawnMob(x, z) { const m = new Mob(x, z); g.mobs.push(m); physics.add(m.body); g.summoned = (g.summoned || 0) + 1; return m; },
    aliveMobs() { return g.mobs.filter(m => !m.dead).length; },
    fleePoints() { return mis.spawns.crystals; },
    scene: {},
  };
  return g;
}
test('mob: vê o jogador, persegue, prepara o bote e ataca', () => {
  const g = fakeGame(mis), m0 = mis.spawns.mobs[0];
  g.player = new Player(defaultLook(), m0.x + 3, m0.z); physics(g);
  const m = new Mob(m0.x, m0.z); g.physics.add(m.body);
  const seen = new Set();
  for (let i = 0; i < 600; i++) { m.update(1 / 60, g); g.player.update(1 / 60, g, 0, 0); g.physics.step(1 / 60); seen.add(m.state); }
  for (const s of ['chase', 'windup', 'lunge']) assert.ok(seen.has(s), 'não passou por ' + s);
  assert.ok(g.player.hp < g.player.maxHp, 'o bote não acertou');
  for (const s of seen) assert.ok(MOB_STATES[s]);
});
function physics(g) { g.physics.add(g.player.body); }
test('chefe: telegrafa, golpeia, chama mobs, foge e fica preso', () => {
  const g = fakeGame(mis), bs = mis.spawns.boss;
  g.player = new Player(defaultLook(), bs.x, bs.z + 3); physics(g);
  const B = new Boss(bs.x, bs.z); g.physics.add(B.body); g.scene.boss = B;
  const seen = new Set();
  for (let i = 0; i < 60 * 40; i++) {
    B.update(1 / 60, g); g.player.update(1 / 60, g, 0, 0); g.physics.step(1 / 60); seen.add(B.state);
    if (g.player.hp <= 2) g.player.hp = g.player.maxHp; // não deixa o jogador morrer no teste
    if (g.player.dead) g.player.dead = false;
    if (i === 60 * 10) B.hp = B.maxHp * 0.4; // força a fuga
    for (const m of g.mobs) m.dead = true;
  }
  for (const s of ['intro', 'chase', 'tele', 'flee', 'summon']) assert.ok(seen.has(s), 'não passou por ' + s);
  assert.ok(g.summoned > 0, 'não chamou mobs');
  assert.ok(seen.has('slam') || seen.has('charge') || seen.has('stuck'));
  for (const s of seen) assert.ok(BOSS_STATES[s]);
  // golpe preso: fica vulnerável e leva dano extra
  B.startTele(g, 'stuck', 0, 1); for (let i = 0; i < 200 && B.state !== 'stuck'; i++) B.update(1 / 60, g);
  assert.equal(B.state, 'stuck');
  const hp = B.hp; B.damage(g, 1); assert.equal(hp - B.hp, CFG.logica.stuckDmgMul);
});
test('jogador: 3 toques enchem a barra e soltam o golpe; empurrão cancela a carga', () => {
  const g = fakeGame(mis); g.player = new Player(defaultLook(), 5, 5); physics(g);
  let hits = 0; g.swordHit = () => hits++;
  const p = g.player; p.setDrawn(true);
  p.tapCharge(g); p.tapCharge(g); assert.ok(p.charge > 0.6 && p.swingT < 0);
  p.tapCharge(g); assert.ok(p.swingT >= 0 && p.charge === 0);
  for (let i = 0; i < 30; i++) p.update(1 / 60, g, 0, 0);
  assert.equal(hits, 1);
  p.iframes = 0; p.tapCharge(g); p.hurt(g, 1, 4, 5, CFG.fisica.knockback, 3);
  assert.equal(p.charge, 0); assert.ok(p.stunT > 0);
});
test('arte: SVG do personagem em 8 direções para todas as opções; mob e chefe também', () => {
  for (let d = 0; d < 8; d++) {
    for (const cat in OPTIONS) for (const [id] of OPTIONS[cat]) { const s = charSvg({ ...defaultLook(), [cat]: id }, d, { gear: 'back', arms: true, frame: d % 3 }); assert.ok(s.length > 200 && !s.includes('NaN'), cat + ':' + id); }
    assert.ok(!charSvg(randomLook(), d).includes('NaN'));
    assert.ok(!mobSvg(d, d % 3).includes('NaN')); assert.ok(!bossSvg(d, d % 4).includes('NaN'));
  }
});
test('saves: criar, atualizar tempo e apagar', () => {
  const s = Saves.create('Ana', defaultLook());
  s.playSec = 3725; Saves.update(s);
  assert.equal(Saves.get(s.id).playSec, 3725);
  assert.equal(fmtTime(3725), '1h 02min');
  Saves.remove(s.id); assert.equal(Saves.get(s.id), null);
});

console.log(`\nok: todos os ${n} testes passaram`);
