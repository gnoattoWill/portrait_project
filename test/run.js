// Testes rápidos do modelo do mundo (node test/run.js)
import assert from 'node:assert';
import { createDefaultWorld, applyOp, portalRoomOps, normalizeWorld, makeId } from '../shared/world.js';

const w = createDefaultWorld(42);
assert.ok(w.rooms.main && Object.keys(w.rooms).length === 7 && w.rooms.testroom?.kind === 'test', 'mundo padrão: cabana, quiosque, 3 níveis de caverna e sala de testes');
const obj = { id: makeId('o'), t: 'house_red', x: 23, z: 27 };
const ops = portalRoomOps(w, 'main', obj, { name: 'Teste', w: 6, h: 5 });
for (const op of ops) assert.ok(applyOp(w, op), op.type);
const room = ops[0].room;
assert.equal(w.rooms.main.objects[obj.id].link.room, room.id);
assert.ok(Object.values(w.rooms[room.id].objects).some(o => o.t === 'exitmat' && o.link.room === 'main'));
assert.ok(!applyOp(w, { type: 'place', room: 'main', obj: { id: 'x', t: 'tree', x: 24, z: 26 } }), 'célula ocupada');
assert.ok(applyOp(w, { type: 'roomUpdate', id: room.id, patch: { w: 12, h: 9 } }));
assert.equal(w.rooms[room.id].ground.length, 12 * 9);
assert.ok(applyOp(w, { type: 'roomDelete', id: room.id }));
assert.ok(!w.rooms.main.objects[obj.id].link, 'link removido');
const re = normalizeWorld(JSON.parse(JSON.stringify(w)));
assert.deepEqual(Object.keys(re.rooms), Object.keys(w.rooms));
console.log('ok: todos os testes passaram');
