// Four cars that come down the walk beside the pool after dark, lights on, and park. Body and wheels are separate, so the wheels turn.
import * as T from 'three';
import { SET } from './props.js';
import { M } from './finish.js';
import { GY } from './garden.js';
const Y = GY + .035;
// model, where it parks and which way it then looks, where it comes from, paint, rims, and where its lamps sit (across, up, forward)
export const CARS = [
  { n: 'scl', x: -5.9, z: 52.4, a: .26, from: 25, paint: 'carK', rim: 'chrome', name: 'Mercedes-Benz S-Class', front: [.68, .70, 2.36], back: [.68, .86, -2.42] },
  { n: 'm8', x: 5.9, z: 52.4, a: -.26, from: 25, paint: 'carR', rim: 'rimD', name: 'BMW M8', front: [.70, .70, 2.16], back: [.60, .88, -2.20] },
  { n: 'e36', x: 5.9, z: 70.6, a: -.26, from: 36, paint: 'carW', rim: 'gold', name: 'BMW M3 E36', front: [.47, .565, 2.02], back: [.55, .73, -2.08] },
  { n: 'sls', x: -5.9, z: 70.6, a: .26, from: 36, paint: 'carG', rim: 'chrome', name: 'Mercedes-Benz SLS AMG', front: [.78, .63, 1.98], back: [.62, .80, -2.02] },
];
const FIX = { gloss: 'carB', dark: 'cabin', chrome: 'chrome', tail: 'tail', headl: 'headl', headx: 'headx', glass: 'carglass', badge: 'steel', tyre: 'tyre', disc: 'steel', plate: 'cabin', mirror: 'mirror', steel: 'steel', cabin: 'cabin', brake: 'brakeR', signal: 'signal' };
const dress = (name, c) => (SET.list[name]?.parts || []).map((p) => { const f = M[p.name === 'paint' ? c.paint : p.name === 'rim' ? c.rim : FIX[p.name]], g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p.pos.slice(), 3)); g.setAttribute('normal', new T.BufferAttribute(p.nor.slice(), 3)); g.setAttribute('uv', new T.BufferAttribute(p.uv.slice(), 2)); g.setAttribute('mat', new T.BufferAttribute(new Float32Array(p.n).fill(f), 1)); g.setAttribute('region', new T.BufferAttribute(new Float32Array(p.n), 1)); g.setIndex(new T.BufferAttribute(p.idx.slice(), 1)); return g; });
export const body = (i) => dress(CARS[i].n, CARS[i]), wheel = (i) => dress(CARS[i].n + 'w', CARS[i]);

// ---- driving: t is the time since they set off, in seconds
export const DRIVE = 4.8, SETTLE = 1.6;
const path = CARS.map((c) => { const s = Math.sign(c.x), p = [[s * 6.5, c.from], [s * 6.6, c.z - 12], [c.x - Math.sin(c.a) * 5, c.z - Math.cos(c.a) * 5], [c.x, c.z]], at = (u) => { const v = 1 - u, k = [v * v * v, 3 * v * v * u, 3 * v * u * u, u * u * u]; return [0, 1].map((j) => p.reduce((q, w, i) => q + w[j] * k[i], 0)); }; const l = [0]; let a = at(0); for (let i = 1; i <= 60; i++) { const b = at(i / 60); l.push(l[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1])); a = b; } return { at, l, len: l[60] }; });
const find = (q, d) => { let i = 1; while (i < 60 && q.l[i] < d) i++; return (i - 1 + (d - q.l[i - 1]) / (q.l[i] - q.l[i - 1] || 1)) / 60; };
const qa = new T.Quaternion(), qb = new T.Quaternion(), UP = new T.Vector3(0, 1, 0), X = new T.Vector3(1, 0, 0), v = new T.Vector3();
// puts car i and its four wheels where they are at time t; info gets its nose, its direction and how bright its lamps are
export function drive(i, t, group, wheels, info) {
  const c = CARS[i], q = path[i], u = Math.min(1, Math.max(0, t / DRIVE)), e = 1 - (1 - u) * (1 - u), d = q.len * e, s = find(q, d), [x, z] = q.at(s), h = .004, [x0, z0] = q.at(Math.max(0, s - h)), [x1, z1] = q.at(Math.min(1, s + h)), a = Math.atan2(x1 - x0, z1 - z0);
  const s2 = find(q, Math.min(q.len, d + 1.4)), [x2, z2] = q.at(Math.max(0, s2 - h)), [x3, z3] = q.at(Math.min(1, s2 + h)), steer = u < 1 ? Math.max(-.5, Math.min(.5, (Math.atan2(x3 - x2, z3 - z2) - a) * 1.9)) * Math.min(1, (1 - u) * 7) : 0;
  // braking lets the nose dip; once it stands, the body rocks back and settles
  const rest = Math.max(0, t - DRIVE), dip = u < 1 ? .011 * Math.min(1, u * 5) : .011 * Math.exp(-rest * 4.2) * Math.cos(rest * 8.5); group.position.set(x, Y, z); group.quaternion.setFromAxisAngle(UP, a); qa.copy(group.quaternion); group.quaternion.multiply(qb.setFromAxisAngle(X, dip));
  const set = SET.cars[c.n], roll = d / set.r; set.hubs.forEach((p, k) => { const w = wheels[k], left = k % 2; v.set(p[0], p[1], p[2]).applyQuaternion(qa); w.position.set(x + v.x, Y + v.y, z + v.z); w.quaternion.copy(qa); if (k < 2) w.quaternion.multiply(qb.setFromAxisAngle(UP, steer)); w.quaternion.multiply(qb.setFromAxisAngle(X, roll)); if (left) w.quaternion.multiply(qb.setFromAxisAngle(UP, Math.PI)); });
  // a short greeting with the lamps when it has parked
  const hi = rest > .25 && rest < 1.15 ? 1 - .8 * Math.max(0, Math.sin((rest - .25) / .9 * Math.PI * 4 - Math.PI / 2)) : 1, f = c.front; info.set(x + Math.sin(a) * f[2], z + Math.cos(a) * f[2], a, hi * Math.min(1, u * 12 + .0));
}
