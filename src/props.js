// The antiques: scanned pieces, unpacked once and then set down wherever a room needs them.
import * as T from 'three';
import { FIN, M } from './finish.js';
export const SET = { list: {}, layers: {}, ready: false };
// the finishes that come with the scans; the page needs only these, the shapes stay in the workshop
export function enlist(man) { man.layers.forEach((n, i) => { SET.layers[n] = i; }); SET.mean = man.mean; SET.cars = man.cars; SET.heli = man.heli; for (const n in man.models) for (const p of man.models[n].parts) if (p.l >= 0) { p.fin = FIN.length; FIN.push([p.m, { layer: p.l, q: p.q || [0, 0, 1], kind: p.cut ? 7 : 0, mean: p.mean }]); } }
export function unpack(man, bin, D) {
  enlist(man);
  for (const name in man.models) { const m = man.models[name], out = []; for (const p of m.parts) {
    const V = new Uint8Array(p.n * 16), I = new Uint8Array(p.i * 4); D.decodeVertexBuffer(V, p.n, 16, new Uint8Array(bin, p.v[0], p.v[1])); D.decodeIndexBuffer(I, p.i, 4, new Uint8Array(bin, p.x[0], p.x[1])); const d = new DataView(V.buffer), pos = new Float32Array(p.n * 3), nor = new Float32Array(p.n * 3), uv = new Float32Array(p.n * 2), k = m.k / 65535;
    for (let i = 0; i < p.n; i++) { const o = i * 16; for (let c = 0; c < 3; c++) { pos[i * 3 + c] = d.getUint16(o + c * 2, true) * k + m.min[c]; nor[i * 3 + c] = d.getInt8(o + 8 + c) / 127; } uv[i * 2] = d.getUint16(o + 12, true) / 65535 * p.uv[2] + p.uv[0]; uv[i * 2 + 1] = d.getUint16(o + 14, true) / 65535 * p.uv[3] + p.uv[1]; }
    out.push({ name: p.m, n: p.n, pos, nor, uv, idx: new Uint32Array(I.buffer), fin: p.fin }); }
    SET.list[name] = { parts: out, size: m.size, min: m.min }; }
  SET.ready = true;
}
// name, where its foot stands, which way it looks, how big. swap: another finish for some of its materials
export function prop(name, x, y, z, a = 0, s = 1, { swap = {}, hang = false, only = null, tilt = 0, sy = s, tint = 0 } = {}) {
  const m = SET.list[name]; if (!m) return []; const cx = m.min[0] + m.size[0] / 2, cz = m.min[2] + m.size[2] / 2, y0 = hang ? m.min[1] + m.size[1] : m.min[1], M4 = new T.Matrix4().makeTranslation(-cx, -y0, -cz).premultiply(new T.Matrix4().makeScale(s, sy, s)); if (tilt) M4.premultiply(new T.Matrix4().makeRotationX(tilt)); M4.premultiply(new T.Matrix4().makeRotationY(a)).premultiply(new T.Matrix4().makeTranslation(x, y, z));
  const lights = /candle/.test(name) ? wicks().map((g) => g.applyMatrix4(M4)) : [];
  return m.parts.filter((p) => !only || only.test(p.name)).map((p) => { const f = Object.keys(swap).find((k) => p.name.includes(k)), id = f ? swap[f] : p.fin; if (id == null) return null; const g = new T.BufferGeometry(), n = p.n; g.setAttribute('position', new T.BufferAttribute(p.pos.slice(), 3)); g.setAttribute('normal', new T.BufferAttribute(p.nor.slice(), 3)); g.setAttribute('uv', new T.BufferAttribute(p.uv.slice(), 2)); g.setAttribute('mat', new T.BufferAttribute(new Float32Array(n).fill(id), 1)); g.setAttribute('region', new T.BufferAttribute(new Float32Array(n).fill(tint), 1)); g.setIndex(new T.BufferAttribute(p.idx.slice(), 1)); return g.applyMatrix4(M4); }).filter(Boolean).concat(lights);
}
// where the wicks are, on each of the three stands of the scan
const TIPS = [[.4, .809, 0], [.311, .731, .148], [.312, .731, -.149], [.486, .73, .149], [.486, .73, -.151], [.227, .723, 0], [.571, .722, 0], [0, .379, 0], [-.106, .364, 0], [.106, .362, 0], [-.4, .348, 0]], H = .042;
const wicks = () => TIPS.map(([x, y, z]) => { const g = new T.LatheGeometry([[0, 0], [.10, .08], [.18, .24], [.16, .42], [.09, .68], [.03, .90], [0, 1]].map(([r, v]) => new T.Vector2(r * H, v * H)), 7).translate(x, y - .001, z), n = g.attributes.position.count; g.setAttribute('mat', new T.BufferAttribute(new Float32Array(n).fill(M.flame), 1)); g.setAttribute('region', new T.BufferAttribute(new Float32Array(n), 1)); return g; });
