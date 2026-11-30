// Testes rápidos do modelo do mundo (node test/run.js)
import assert from 'node:assert';
import { createDefaultWorld, applyOp, portalRoomOps, normalizeWorld, makeId, MISSIONS, missionStart, saveableWorld, folderUnlocked } from '../shared/world.js';

const w = createDefaultWorld(42);
assert.ok(w.rooms.main && Object.keys(w.rooms).length === 1 && !w.rooms.testroom, 'mundo padrão: só a ilha principal (missões são geradas na hora)');
assert.ok(!Object.values(w.rooms.main.npcs).some(n => n.hostile), 'hub sem hostis');
assert.deepEqual(['vendor', 'smith', 'quest'].map(r => Object.values(w.rooms.main.npcs).some(n => n.role === r)), [true, true, true], 'NPCs do hub');
assert.ok(Object.values(w.rooms.main.objects).some(o => o.t === 'weaponrack'), 'arsenal na casa do jogador');
for (const m of MISSIONS) { const r = missionStart(w, m); assert.ok(r && r.temp && r.quads.length === 16, 'ilha gerada: ' + m.id); assert.ok(!m.boss || Object.values(r.npcs).some(n => n.boss && n.mission === m.id), 'chefe ' + m.id); }
assert.ok(Object.values(w.rooms.isl_amazon.objects).filter(o => o.t === 'herbplant').length >= 8, 'ervas na selva');
assert.ok(Object.keys(saveableWorld(w).rooms).length === 1, 'ilhas não vão para o save');
assert.ok(folderUnlocked('I', {}) && !folderUnlocked('II', { caatinga: 1, amazon: 1, cerrado: 1 }) && folderUnlocked('II', { caatinga: 1, amazon: 1, cerrado: 1, calangos: 1 }), 'pastas abrem com 4 missões');
for (const k of Object.keys(w.rooms)) if (k.startsWith('isl_')) delete w.rooms[k];
// save antigo (versão 1) ganha o hub
const old = JSON.parse(JSON.stringify(w)); old.version = 1; delete old.rooms.isl_crabs; delete old.rooms.isl_reef;
for (const r of Object.values(old.rooms)) for (const n of Object.values(r.npcs)) { delete n.role; delete n.mission; }
old.version = 1; old.rooms.main.npcs.x = { id: 'x', name: 'Mau', hostile: true, x: 5, z: 5 };
const mig = normalizeWorld(old);
assert.ok(!mig.rooms.main.npcs.x, 'migração do hub');
const obj = { id: makeId('o'), t: 'house_red', x: 3, z: 3 };
const ops = portalRoomOps(w, 'main', obj, { name: 'Teste', w: 6, h: 5 });
for (const op of ops) assert.ok(applyOp(w, op), op.type);
const room = ops[0].room;
assert.equal(w.rooms.main.objects[obj.id].link.room, room.id);
assert.ok(Object.values(w.rooms[room.id].objects).some(o => o.t === 'exitmat' && o.link.room === 'main'));
assert.ok(!applyOp(w, { type: 'place', room: 'main', obj: { id: 'x', t: 'tree', x: 4, z: 3 } }), 'célula ocupada');
assert.ok(applyOp(w, { type: 'roomUpdate', id: room.id, patch: { w: 12, h: 9 } }));
assert.equal(w.rooms[room.id].ground.length, 12 * 9);
assert.ok(applyOp(w, { type: 'roomDelete', id: room.id }));
assert.ok(!w.rooms.main.objects[obj.id].link, 'link removido');
const re = normalizeWorld(JSON.parse(JSON.stringify(w)));
assert.deepEqual(Object.keys(re.rooms), Object.keys(w.rooms));
assert.ok(w.rooms.main.w === 38 && Object.values(w.rooms.main.npcs).every(n => n.role), 'hub compacto só com NPCs novos');
for (const r of Object.values(w.rooms)) for (const e of Object.values(r.objects)) if (e.link?.room === 'main') assert.ok(e.link.x < 38 && e.link.z < 34, 'volta para dentro do hub');
// save da 0.42 (mundo v11, camadas vazias removidas) ganha o quadrado de treino sem erro
const v11 = JSON.parse(JSON.stringify(w)); v11.version = 11; delete v11.rooms.main.training;
for (const k of ['ramp', 'plat', 'wm', 'pm']) delete v11.rooms.main[k];
const m11 = normalizeWorld(v11);
assert.ok(m11.rooms.main.training, 'quadrado de treino em save antigo');
console.log('ok: todos os testes passaram');
