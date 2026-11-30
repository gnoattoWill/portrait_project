// Testes rápidos do modelo do mundo (node test/run.js)
import assert from 'node:assert';
import { createDefaultWorld, applyOp, portalRoomOps, normalizeWorld, makeId } from '../shared/world.js';

const w = createDefaultWorld(42);
assert.ok(w.rooms.main && Object.keys(w.rooms).length === 20 && !w.rooms.testroom, 'mundo padrão: cabana, quiosque, 3 níveis de caverna e 7 ilhas com 2 zonas');
assert.ok(!Object.values(w.rooms.main.npcs).some(n => n.hostile), 'hub sem hostis');
assert.deepEqual(['vendor', 'smith', 'quest'].map(r => Object.values(w.rooms.main.npcs).some(n => n.role === r)), [true, true, true], 'NPCs do hub');
assert.ok(Object.values(Object.values(w.rooms).find(r => r.name === 'Cabana').objects).some(o => o.t === 'weaponrack'), 'arsenal na cabana');
assert.ok(Object.values(w.rooms.isl_herbs.objects).filter(o => o.t === 'herbplant').length >= 8, 'ervas no bosque');
for (const m of ['crabs', 'reef', 'cave']) assert.ok(Object.values(w.rooms).some(r => Object.values(r.npcs).some(n => n.mission === m && n.boss)), 'chefe da missão ' + m);
// save antigo (versão 1) ganha o hub
const old = JSON.parse(JSON.stringify(w)); old.version = 1; delete old.rooms.isl_crabs; delete old.rooms.isl_reef;
for (const r of Object.values(old.rooms)) for (const n of Object.values(r.npcs)) { delete n.role; delete n.mission; }
old.version = 1; old.rooms.main.npcs.x = { id: 'x', name: 'Mau', hostile: true, x: 5, z: 5 };
const mig = normalizeWorld(old);
assert.ok(mig.rooms.isl_crabs && mig.rooms.isl_reef && !mig.rooms.main.npcs.x, 'migração do hub');
const obj = { id: makeId('o'), t: 'house_red', x: 12, z: 26 };
const ops = portalRoomOps(w, 'main', obj, { name: 'Teste', w: 6, h: 5 });
for (const op of ops) assert.ok(applyOp(w, op), op.type);
const room = ops[0].room;
assert.equal(w.rooms.main.objects[obj.id].link.room, room.id);
assert.ok(Object.values(w.rooms[room.id].objects).some(o => o.t === 'exitmat' && o.link.room === 'main'));
assert.ok(!applyOp(w, { type: 'place', room: 'main', obj: { id: 'x', t: 'tree', x: 13, z: 26 } }), 'célula ocupada');
assert.ok(applyOp(w, { type: 'roomUpdate', id: room.id, patch: { w: 12, h: 9 } }));
assert.equal(w.rooms[room.id].ground.length, 12 * 9);
assert.ok(applyOp(w, { type: 'roomDelete', id: room.id }));
assert.ok(!w.rooms.main.objects[obj.id].link, 'link removido');
const re = normalizeWorld(JSON.parse(JSON.stringify(w)));
assert.deepEqual(Object.keys(re.rooms), Object.keys(w.rooms));
assert.ok(w.rooms.main.w === 60 && Object.values(w.rooms.main.npcs).every(n => n.role), 'hub compacto só com NPCs novos');
for (const r of Object.values(w.rooms)) for (const e of Object.values(r.objects)) if (e.link?.room === 'main') assert.ok(e.link.x < 60 && e.link.z < 54, 'volta para dentro do hub');
console.log('ok: todos os testes passaram');
