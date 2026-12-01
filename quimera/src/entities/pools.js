// Pools de objetos de vida curta: projéteis, itens no chão, números de dano e faíscas.
import { Pool } from '../core/pool.js';

export const projectiles = new Pool(() => ({ x: 0, y: 0, px: 0, py: 0, vx: 0, vy: 0, life: 0, dmg: 0 }), 24);
export const pickups = new Pool(() => ({ kind: '', x: 0, y: 0, px: 0, py: 0, z: 0, vz: 0, t: 0, magnet: false }), 32);
export const numbers = new Pool(() => ({ x: 0, y: 0, t: 0, text: '', color: '' }), 24);
export const sparks = new Pool(() => ({ x: 0, y: 0, vx: 0, vy: 0, t: 0, life: 0, color: '' }), 48);

export function clearPools() { projectiles.clear(); pickups.clear(); numbers.clear(); sparks.clear(); }
