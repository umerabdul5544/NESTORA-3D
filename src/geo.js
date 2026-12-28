// Small helpers every part of the house is made from. All positions are in metres, and `y` is always the underside
// of a piece, so things can simply be stood on a floor. `m` picks the finish in the shader.
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
export const detail = { k: 1 };                                   // fewer sides on slower machines
const PI = Math.PI, seg = (n) => Math.max(6, Math.round(n * detail.k)), few = (n) => (n < 6 ? Math.max(1, Math.round(n * detail.k)) : seg(n));
// a box with its edges cut off: a third of the triangles of a rounded one, and at a few millimetres nobody can tell
function chamfer(w, h, d, r) {
  const a = [w / 2, h / 2, d / 2], pos = [], nor = [], idx = [], at = {}, S = [-1, 1];
  for (let f = 0; f < 3; f++) for (const s of S) for (const u of S) for (const v of S) { const c = [0, 0, 0], n = [0, 0, 0], g = (f + 1) % 3, k = (f + 2) % 3; c[f] = s * a[f]; c[g] = u * (a[g] - r); c[k] = v * (a[k] - r); n[f] = s; at[f + ':' + (f === 0 ? [s, u, v] : f === 1 ? [v, s, u] : [u, v, s])] = pos.length / 3; pos.push(...c); nor.push(...n); }
  const I = (f, x, y, z) => at[f + ':' + [x, y, z]], quad = (p, q, t, o) => idx.push(p, q, t, p, t, o);
  for (const s of S) { quad(I(0, s, -1, -1), I(0, s, 1, -1), I(0, s, 1, 1), I(0, s, -1, 1)); quad(I(1, -1, s, -1), I(1, 1, s, -1), I(1, 1, s, 1), I(1, -1, s, 1)); quad(I(2, -1, -1, s), I(2, 1, -1, s), I(2, 1, 1, s), I(2, -1, 1, s)); }
  for (const s of S) for (const t of S) { quad(I(0, s, t, -1), I(0, s, t, 1), I(1, s, t, 1), I(1, s, t, -1)); quad(I(0, s, -1, t), I(0, s, 1, t), I(2, s, 1, t), I(2, s, -1, t)); quad(I(1, -1, s, t), I(1, 1, s, t), I(2, 1, s, t), I(2, -1, s, t)); for (const q of S) idx.push(I(0, s, t, q), I(1, s, t, q), I(2, s, t, q)); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setIndex(idx); return face(g);
}
// every corner also knows where it sits on its material, in metres: flat pieces are looked at along their strongest side, wood runs along the longest one
export const WOODS = new Set(); let turnWood = 0;
function lay(g, m) { const P = g.attributes.position.array, N = g.attributes.normal.array, n = P.length / 3, uv = new Float32Array(n * 2); let L = 1, a = 0, b = 0; if (WOODS.has(m)) { g.computeBoundingBox(); const q = g.boundingBox, s = [q.max.x - q.min.x, q.max.y - q.min.y, q.max.z - q.min.z]; L = s[0] > s[1] && s[0] > s[2] ? 0 : s[1] >= s[2] ? 1 : 2; turnWood = (turnWood + .381) % 1; a = turnWood; b = turnWood * 2.7; }
  for (let i = 0; i < n; i++) { const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], p = Math.abs(N[i * 3]), q = Math.abs(N[i * 3 + 1]), r = Math.abs(N[i * 3 + 2]); let u, v, A; if (q >= p && q >= r) { u = x; v = -z; A = L === 0; } else if (p > r) { u = z; v = y; A = L === 2; } else { u = x; v = y; A = L === 0; } uv[i * 2] = (A ? v : u) + a; uv[i * 2 + 1] = (A ? u : v) + b; } return uv; }
export const tag = (g, m, region = 0, keep = false) => { const n = g.attributes.position.count; if (!keep || !g.attributes.uv) g.setAttribute('uv', new T.BufferAttribute(lay(g, m), 2)); g.setAttribute('mat', new T.Float32BufferAttribute(new Float32Array(n).fill(m), 1)); g.setAttribute('region', new T.Float32BufferAttribute(new Float32Array(n).fill(region), 1)); return g; };
// round pieces: once around is as long as it really is
const round = (g, a, b, r = 0) => { const U = g.attributes.uv.array, N = g.attributes.normal.array; for (let i = 0; i < U.length; i += 2) { const cap = r && Math.abs(N[i / 2 * 3 + 1]) > .9; U[i] *= cap ? 2 * r : a; U[i + 1] *= cap ? 2 * r : b; } return g; };
export function merge(list) {
  list = list.flat(9).filter(Boolean); let n = 0, k = 0; for (const g of list) { const c = g.attributes.position.count; n += c; k += g.index ? g.index.count : c; }
  const size = { position: 3, normal: 3, uv: 2, mat: 1, region: 1 }, o = {}, idx = new Uint32Array(k), out = new T.BufferGeometry(); for (const q in size) o[q] = new Float32Array(n * size[q]);
  let v = 0, i = 0; for (const g of list) { const c = g.attributes.position.count; for (const q in size) o[q].set(g.attributes[q].array, v * size[q]); if (g.index) { const s = g.index.array; for (let j = 0; j < s.length; j++) idx[i++] = s[j] + v; } else for (let j = 0; j < c; j++) idx[i++] = j + v; v += c; }
  for (const q in size) out.setAttribute(q, new T.BufferAttribute(o[q], size[q])); out.setIndex(new T.BufferAttribute(idx, 1)); return out;
}
export const move = (g, x, y, z) => g.translate(x, y, z), spin = (g, a, x = 0, z = 0) => g.translate(-x, 0, -z).rotateY(a).translate(x, 0, z);
// boxes: bx has sharp edges, rb soft ones
export const bx = (w, h, d, x, y, z, m, region) => tag(new T.BoxGeometry(w, h, d).translate(x, y + h / 2, z), m, region);
export const rb = (w, h, d, x, y, z, m, r = .06, region) => { const lim = Math.min(w, h, d) * .499; r = Math.min(r, lim); return tag((r < .012 ? new T.BoxGeometry(w, h, d) : r <= .045 ? chamfer(w, h, d, r) : new RoundedBoxGeometry(w, h, d, r > .09 && Math.max(w, h, d) > .5 ? Math.max(2, seg(5) - 2) : 2, r)).translate(x, y + h / 2, z), m, region); };
export const cy = (r, h, x, y, z, m, r2 = r, n) => tag(round(new T.CylinderGeometry(r2, r, h, seg(n ?? (r < .03 ? 8 : r < .15 ? 18 : 36))), PI * 2 * Math.max(r, r2), h, Math.max(r, r2)).translate(x, y + h / 2, z), m, 0, true);
// a bar between two points
const UP = new T.Vector3(0, 1, 0), A = new T.Vector3(), B = new T.Vector3(), Q = new T.Quaternion();
export const bar = (a, b, r, m, n = 6, flat = false) => { A.set(...a); B.set(...b); const l = A.distanceTo(B), g = flat ? new T.BoxGeometry(r * 2, l, r * 2) : new T.CylinderGeometry(r, r, l, n); Q.setFromUnitVectors(UP, B.clone().sub(A).normalize()); return tag(g.applyQuaternion(Q).translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), m); };
export const tube = (pts, r, m, n = 24) => tag(round(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(...p))), seg(n), r, r < .02 ? 6 : 10), pts.reduce((a, p, i) => i ? a + Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1], p[2] - pts[i - 1][2]) : 0, 0), PI * 2 * r), m, 0, true);
export const ball = (r, x, y, z, m, sy = 1, n = 22) => tag(round(new T.SphereGeometry(r, seg(n), seg(n * .65)), PI * 2 * r, PI * r * sy).scale(1, sy, 1).translate(x, y, z), m, 0, true);
export const turned = (pts, x, y, z, m, n = 36, a0 = 0, a1 = PI * 2, R = 0) => { const g = new T.LatheGeometry(pts.map((p) => new T.Vector2(...p)), a1 - a0 < 6 ? Math.max(1, Math.round(n * (a1 - a0) / 6.283)) : seg(n), a0, a1 - a0), U = g.attributes.uv.array, k = pts.length, len = [0]; for (let i = 1; i < k; i++) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); const r = R || Math.max(...pts.map((p) => p[0])); for (let i = 0; i < U.length / 2; i++) { U[i * 2] = (a0 + U[i * 2] * (a1 - a0)) * r; U[i * 2 + 1] = len[i % k]; } return tag(g.translate(x, y, z), m, 0, true); };
// flat outlines
export const rrect = (w, h, r, cx = 0, cy2 = 0, Type = T.Shape) => { const s = new Type(), a = w / 2, b = h / 2; r = Math.min(r, a, b); s.moveTo(cx + a, cy2 + b - r); s.absarc(cx + a - r, cy2 + b - r, r, 0, PI / 2, false); s.absarc(cx - a + r, cy2 + b - r, r, PI / 2, PI, false); s.absarc(cx - a + r, cy2 - b + r, r, PI, PI * 1.5, false); s.absarc(cx + a - r, cy2 - b + r, r, PI * 1.5, PI * 2, false); s.closePath(); return s; };
export const cut = (s, w, h, r, x, y) => { s.holes.push(new T.Path(rrect(w, h, r, x, y).getPoints(seg(9)).reverse())); return s; };
export const ext = (s, d, m, bevel = 0) => tag(new T.ExtrudeGeometry(s, { depth: d - bevel * 2, curveSegments: seg(9), bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: bevel > .03 ? 3 : 1 }).translate(0, 0, bevel), m);
// a shape drawn on the ground plan (x to the right, z towards you), given a height
export const plan = (s, y, h, m, bevel = 0) => ext(s, h, m, bevel).rotateX(-PI / 2).translate(0, y, 0);
export const slab = (w, d, r, x, y, z, h, m, bevel = .03) => plan(rrect(w, d, r, x, -z), y, h, m, bevel);
export const pane = (s, m, region = 0) => tag(new T.ShapeGeometry(s, seg(9)), m, region);

// ---- a profile carried along a path. This is how rounded walls, parapets and window frames get soft, seamless corners.
// path: points on the plan with the direction that faces outwards; strips: lines of the profile, o = outwards, y = up
export const ring = (cx, cz, w, d, R, n = 8) => { const out = [], k = few(n); [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]].forEach(([sx, sz, q]) => { for (let i = 0; i <= k; i++) { const a = (q + i / k) * PI / 2; out.push({ x: cx + sx * (w / 2 - R), z: cz + sz * (d / 2 - R), nx: Math.cos(a), nz: Math.sin(a), R }); } }); out.closed = true; return out; };
export const arc = (cx, cz, R, q, n = 8) => { const k = few(n); return Array.from({ length: k + 1 }, (_, i) => { const a = (q + i / k) * PI / 2; return { x: cx, z: cz, nx: Math.cos(a), nz: Math.sin(a), R }; }); };
export const edge = (x, z, nx, nz) => ({ x, z, nx, nz, R: 0 });
export const soft = (o0, o1, y0, y1, r, n = 4) => { const p = [], k = few(n); r = Math.min(r, (o1 - o0) / 2, (y1 - y0) / 2); [[o1 - r, y1 - r, 0], [o0 + r, y1 - r, 1], [o0 + r, y0 + r, 2], [o1 - r, y0 + r, 3]].forEach(([o, y, q]) => { for (let i = 0; i <= k; i++) { const a = (q + i / k) * PI / 2; p.push([o + Math.cos(a) * r, y + Math.sin(a) * r, Math.cos(a), Math.sin(a)]); } }); p.push(p[0]); return [p]; };
export const square = (o0, o1, y0, y1) => [[[o1, y0, 1, 0], [o1, y1, 1, 0]], [[o1, y1, 0, 1], [o0, y1, 0, 1]], [[o0, y1, -1, 0], [o0, y0, -1, 0]], [[o0, y0, 0, -1], [o1, y0, 0, -1]]];
export function sweep(path, strips, m) {
  const pos = [], nor = [], mat = [], idx = [], pts = path.closed ? [...path, path[0]] : path;
  strips.forEach((s, j) => { const v0 = pos.length / 3, w = s.length; for (const p of pts) for (const [o, y, a, b] of s) { pos.push(p.x + p.nx * (p.R + o), y, p.z + p.nz * (p.R + o)); nor.push(p.nx * a, b, p.nz * a); mat.push(Array.isArray(m) ? m[j] ?? m.at(-1) : m); }
    for (let i = 0; i < pts.length - 1; i++) for (let q = 0; q < w - 1; q++) { const e = v0 + i * w + q; idx.push(e, e + 1, e + w, e + 1, e + w + 1, e + w); } });
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setIndex(idx); tag(g, 0); g.attributes.mat.array.set(mat); return face(g);
}
// make sure every triangle looks the way its normal points
export function face(g) { if (!g.index) g.setIndex(Array.from({ length: g.attributes.position.count }, (_, i) => i)); const P = g.attributes.position.array, N = g.attributes.normal.array, I = g.index.array; for (let i = 0; i < I.length; i += 3) { const a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; if (x * (N[a] + N[b] + N[c]) + y * (N[a + 1] + N[b + 1] + N[c + 1]) + z * (N[a + 2] + N[b + 2] + N[c + 2]) < 0) { const t = I[i + 1]; I[i + 1] = I[i + 2]; I[i + 2] = t; } } return g; }
// a soft frame standing upright, facing +z: a ring of `wide` around an opening
export const frame = (w, h, r, wide, z0, z1, m, round = .03) => sweep(ring(0, 0, w, h, r, 8), soft(-.02, wide, z0, z1, round, 3), m).rotateX(PI / 2);

// ---- round-headed openings
export const archShape = (w, h, cx = 0, cy2 = 0, Type = T.Shape) => { const s = new Type(), a = w / 2, y0 = cy2 - h / 2, yc = cy2 + h / 2 - a; s.moveTo(cx - a, y0); s.lineTo(cx + a, y0); s.lineTo(cx + a, yc); s.absarc(cx, yc, a, 0, PI, false); s.closePath(); return s; };
export const cutArch = (s, w, h, x, y) => { s.holes.push(new T.Path(archShape(w, h, x, y).getPoints(seg(14)).reverse())); return s; };
export const frameArch = (w, h, wide, z0, z1, m, round = .03) => { const path = [], a = w / 2, r = .02; [[1, 1, 0, r, 1], [-1, 1, 1, r, 1], [-1, -1, 2, a, seg(9)], [1, -1, 3, a, seg(9)]].forEach(([sx, sz, q, R, k]) => { for (let i = 0; i <= k; i++) { const t = (q + i / k) * PI / 2; path.push({ x: sx * (a - R), z: sz * (h / 2 - R), nx: Math.cos(t), nz: Math.sin(t), R }); } }); path.closed = true; return sweep(path, soft(-.02, wide, z0, z1, round, 2), m).rotateX(PI / 2); };
// hard facets, for rock and cut stone
export const facet = (g, m, region = 0) => { const q = g.index ? g.toNonIndexed() : g; q.computeVertexNormals(); return tag(q, m, region); };
export const turn = (g, a, x = 0, y = 0, z = 0) => Array.isArray(g) ? g.map((q) => turn(q, a, x, y, z)) : g && g.rotateY(a).translate(x, y, z);

// ---- arches of the palace. arch: a pointed one; cusped: the same with scallops. Both stand on y = 0 around x = 0
const crown = (u) => .80 * Math.sqrt(Math.max(0, 1 - Math.pow(u, 2.3))) + .20 * (1 - u);
export const archLine = (w, h, n = 14, rise = .62) => { const a = w / 2, r = Math.min(h * .9, w * rise), y0 = h - r, p = [[a, 0]]; for (let i = 0; i <= n; i++) { const t = i / n, x = a * Math.cos(t * PI / 2); p.push([x, y0 + r * crown(x / a)]); } for (let i = n - 1; i >= 0; i--) { const t = i / n, x = a * Math.cos(t * PI / 2); p.push([-x, y0 + r * crown(x / a)]); } p.push([-a, 0]); return p; };
export const cuspLine = (w, h, foils = 9, k = 6, rise = .60) => { const base = archLine(w * .90, h * .965, 40, rise * 1.02).slice(1, -1), L = [0]; for (let i = 1; i < base.length; i++) L.push(L[i - 1] + Math.hypot(base[i][0] - base[i - 1][0], base[i][1] - base[i - 1][1])); const T0 = L.at(-1), at = (s) => { let i = 1; while (i < L.length - 1 && L[i] < s) i++; const f = (s - L[i - 1]) / (L[i] - L[i - 1]); return [0, 1].map((c) => base[i - 1][c] + (base[i][c] - base[i - 1][c]) * f); };
  const p = [[w * .45, 0]], cs = Array.from({ length: foils + 1 }, (_, i) => at(T0 * i / foils)); for (let i = 0; i < foils; i++) { const [ax, ay] = cs[i], [bx2, by] = cs[i + 1], mx = (ax + bx2) / 2, my = (ay + by) / 2, dx = bx2 - ax, dy = by - ay, l = Math.hypot(dx, dy), nx = dy / l, ny = -dx / l, top = i === (foils - 1) / 2; for (let j = i ? 1 : 0; j <= k; j++) { const t = j / k * PI, c = Math.cos(t), s = Math.sin(t) * (top ? 1.35 - .25 * Math.abs(c) : 1); p.push([mx - dx / 2 * c + nx * l * .46 * s, my - dy / 2 * c + ny * l * .46 * s]); } } p.push([-w * .45, 0]); return p; };
export const shapeOf = (pts, x = 0, y = 0, Type = T.Shape) => { const s = new Type(); pts.forEach(([a, b], i) => (i ? s.lineTo(x + a, y + b) : s.moveTo(x + a, y + b))); s.closePath(); return s; };
export const hole = (s, pts, x, y) => { s.holes.push(shapeOf([...pts].reverse(), x, y, T.Path)); return s; };
export const boxShape = (x0, y0, x1, y1) => shapeOf([[x0, y0], [x1, y0], [x1, y1], [x0, y1]]);
// the inside of an opening: the outline pulled back into the wall. Faces inwards
export function reveal(pts, z0, z1, x, y, m) { const pos = [], nor = [], uv = [], idx = []; let l = 0; for (let i = 0; i < pts.length - 1; i++) { const [ax, ay] = pts[i], [bx2, by] = pts[i + 1], dx = bx2 - ax, dy = by - ay, d = Math.hypot(dx, dy) || 1e-6, n = [-dy / d, dx / d, 0], e = pos.length / 3; for (const [px, py, u] of [[ax, ay, l], [bx2, by, l + d]]) for (const z of [z0, z1]) { pos.push(x + px, y + py, z); nor.push(...n); uv.push(z, u); } l += d; idx.push(e, e + 1, e + 2, e + 1, e + 3, e + 2); } return raw(pos, nor, uv, idx, m); }
export function raw(pos, nor, uv, idx, m, region = 0) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return tag(face(g), m, region, true); }
// a printed border that follows a line. It grows to the left of the direction of travel; the pattern keeps its proportions
export function ribbon(pts, w, z, m, closed = false) { const n = pts.length, pos = [], nor = [], uv = [], idx = [], N = []; const dir = (i, j) => { const x = pts[j][0] - pts[i][0], y = pts[j][1] - pts[i][1], l = Math.hypot(x, y) || 1e-6; return [x / l, y / l]; }; for (let i = 0; i < n; i++) { const a = i || closed ? dir((i - 1 + n) % n, i) : dir(i, i + 1), b = i < n - 1 || closed ? dir(i, (i + 1) % n) : a, x = -(a[1] + b[1]), y = a[0] + b[0], l = Math.hypot(x, y) || 1, c = Math.max(.35, (-a[1] * x + a[0] * y) / l); N.push([x / l / c, y / l / c]); }
  let u = 0; const m2 = closed ? n + 1 : n; for (let i = 0; i < m2; i++) { const k = i % n, [x, y] = pts[k]; if (i) { const q = pts[(i - 1) % n]; u += Math.hypot(x - q[0], y - q[1]); } pos.push(x, y, z, x + N[k][0] * w, y + N[k][1] * w, z); nor.push(0, 0, 1, 0, 0, 1); uv.push(u / w / 4, 0, u / w / 4, .25); if (i) { const e = i * 2; idx.push(e - 2, e, e - 1, e - 1, e, e + 1); } } return raw(pos, nor, uv, idx, m); }
export const boxLine = (x0, y0, x1, y1) => [[x0, y0], [x0, y1], [x1, y1], [x1, y0]];
// one picture stretched over a flat piece, nu by nv times
export const sheet = (w, h, x, y, z, m, nu = 1, nv = 1, u0 = 0, v0 = 0) => raw([x - w / 2, y, z, x + w / 2, y, z, x + w / 2, y + h, z, x - w / 2, y + h, z], [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], [u0, v0, u0 + nu, v0, u0 + nu, v0 + nv, u0, v0 + nv], [0, 1, 2, 0, 2, 3], m);
export const lying = (g) => g.rotateX(-PI / 2);
