// Makes public/palace/mahal.bin: the whole palace, built, cut into pieces and packed small, so the page only has to unfold it.
// Run "npm run lighter" after ANY change to the shapes in src/ (house, palace, halls, garden, cars, heli, props, geo, finish): the page shows the packed copy.
// Every part is cut into pieces a few metres wide, and each piece gets lighter copies of itself: the same surface with fewer
// triangles, never further from the original than the distance noted next to it. The page then draws what is near in full and what is far
// away only as finely as the screen can show.
import fs from 'node:fs'; import { gzipSync } from 'node:zlib';
import * as T from 'three';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { MeshoptSimplifier as M } from 'meshoptimizer/simplifier';
import { MeshoptEncoder as E } from 'meshoptimizer/encoder';

const STEPS = [.005, .016, .05, .15], MOST = 2200, WIDE = 2.4;
// a good order for the graphics chip: corners used shortly after one another
const tidy = (l) => { const c = l.slice(), [map, n] = E.reorderMesh(c, true, false), back = new Uint32Array(n); for (let i = 0; i < map.length; i++) if (map[i] !== 0xffffffff) back[map[i]] = i; for (let i = 0; i < c.length; i++) c[i] = back[c[i]]; return c; };

function work({ kind, pos, nor, uvs, idx, tag, items }) {
  const shelf = [], rows = [], parts = items.map((q) => [q.start, q.count, q.v0, q.nv]); 
  parts.forEach(([start, count, v0, n], id) => {
    if (!count) return; const P = pos.slice(v0 * 3, (v0 + n) * 3), I = new Uint32Array(count); for (let i = 0; i < count; i++) I[i] = idx[start + i] - v0;
    const A = new Float32Array(n * 5); for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) A[i * 5 + k] = nor[(v0 + i) * 4 + k] / 32767; A[i * 5 + 3] = uvs[(v0 + i) * 2]; A[i * 5 + 4] = uvs[(v0 + i) * 2 + 1]; }
    // cut in half along the longest side until a piece is small enough
    const tris = count / 3, mid = new Float32Array(count); for (let t = 0; t < tris; t++) for (let k = 0; k < 3; k++) mid[t * 3 + k] = (P[I[t * 3] * 3 + k] + P[I[t * 3 + 1] * 3 + k] + P[I[t * 3 + 2] * 3 + k]) / 3;
    const cells = [], cut = (l) => { const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const t of l) for (let k = 0; k < 3; k++) { const v = mid[t * 3 + k]; if (v < lo[k]) lo[k] = v; if (v > hi[k]) hi[k] = v; } const s = hi.map((v, k) => v - lo[k]), a = s.indexOf(Math.max(...s)); if (l.length < 500 || l.length <= MOST && s[a] < WIDE * 2.5 || s[a] < WIDE) { cells.push(l); return; } const m = (lo[a] + hi[a]) / 2, p = l.filter((t) => mid[t * 3 + a] < m), q = l.filter((t) => mid[t * 3 + a] >= m); if (!p.length || !q.length) { cells.push(l); return; } cut(p); cut(q); };
    cut(Uint32Array.from({ length: tris }, (_, t) => t));
    // corners shared by two pieces stay where they are, so no gap can open between a fine piece and a light one
    const same = M.generatePositionRemap(P, 3), owner = new Int32Array(n).fill(-1), lock = new Uint8Array(n); if (cells.length > 1) { cells.forEach((l, c) => { for (const t of l) for (let k = 0; k < 3; k++) { const v = same[I[t * 3 + k]]; if (owner[v] < 0) owner[v] = c; else if (owner[v] !== c) owner[v] = 1e6; } }); for (let i = 0; i < n; i++) lock[i] = owner[same[i]] === 1e6 ? 1 : 0; }
    // the line where two materials meet stays a line
    const mat = new Int32Array(n).fill(-1), meet = new Uint8Array(n); for (let i = 0; i < n; i++) { const m = tag[(v0 + i) * 4], s = same[i]; if (mat[s] < 0) mat[s] = m; else if (mat[s] !== m) meet[s] = 1; } for (let i = 0; i < n; i++) if (meet[same[i]]) lock[i] |= 2;
    for (const l of cells) {
      const L = new Uint32Array(l.length * 3); let j = 0; for (const t of l) { L[j++] = I[t * 3]; L[j++] = I[t * 3 + 1]; L[j++] = I[t * 3 + 2]; }
      const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const v of L) for (let k = 0; k < 3; k++) { const x = P[v * 3 + k]; if (x < lo[k]) lo[k] = x; if (x > hi[k]) hi[k] = x; } const c = lo.map((v, k) => (v + hi[k]) / 2); let r = 0; for (const v of L) r = Math.max(r, Math.hypot(P[v * 3] - c[0], P[v * 3 + 1] - c[1], P[v * 3 + 2] - c[2]));
      const row = [id, ...c, r * 1.01, 0], levels = [[tidy(L), 0, 0]]; let now = L;
      // leaves and lattices are many thin things that only count together: thinned out they would vanish, so they stay whole
      const thin = kind === 'h' || /^(gd_palm|gd_green|tr\d)/.test(items[id].name); if (L.length > 90 && !thin) for (const e of STEPS) { const [q] = M.simplifyWithAttributes(now, P, 3, A, 5, [.05, .05, .05, .03, .03], lock, 0, e, ['ErrorAbsolute', 'Sparse', ...(e > .01 ? ['Permissive'] : [])]); if (q.length < now.length * .72) { now = q; levels.push([q.length ? tidy(q) : q, e, STEPS.indexOf(e) + 1]); if (!q.length) break; } }
      row[5] = levels.length; for (let i = 0; i < 6; i++) { const q = levels[i]; if (!q) { row.push(0, 0, 1e9); continue; } shelf.push({ row, i, l: q[0], step: q[2] }); row.push(0, q[0].length, q[1]); } rows.push(row);
    }
  });
  // all pieces of one fineness lie side by side, so neighbours that are drawn equally fine go to the graphics chip as one
  shelf.sort((a, b) => a.step - b.step); const all = new Uint32Array(shelf.reduce((a, q) => a + q.l.length, 0)); let o = 0; for (const { row, i, l } of shelf) { all.set(l, o); row[6 + i * 3] = o; o += l.length; }
  // the numbers above count from the first corner of each part
  for (const w of rows) for (let i = 0; i < w[5]; i++) { const s = w[6 + i * 3], c = w[7 + i * 3], v = parts[w[0]][2]; for (let k = s; k < s + c; k++) all[k] += v; }
  return { idx: all, rows: new Float64Array(rows.flat()) };
}

await Promise.all([M.ready, E.ready, MeshoptDecoder.ready]); M.useExperimentalFeatures = true;
const dir = new URL('../public/palace/', import.meta.url), { unpack } = await import('../src/props.js'), man = JSON.parse(fs.readFileSync(new URL('set.json', dir))), bin = fs.readFileSync(new URL('models.bin', import.meta.url)); unpack(man, bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.length), MeshoptDecoder);
const { buildHouse } = await import('../src/house.js'), { pour } = await import('../src/pack.js'), mat = (kind) => ({ userData: { kind } }), house = buildHouse({ solid: mat('s'), holes: mat('h') }), head = { frame: Object.entries(house.parts).map(([n, g]) => [n, g.parent === house.H ? 'H' : g.parent === house.W ? 'W' : 'Q']), packs: [] }, blobs = [], tidyNum = (v) => +v.toFixed(5);
for (const q of pour(house.root)) {
  const { idx, rows } = work(q), map = new Int32Array(q.pos.length / 3).fill(-1), used = []; for (let i = 0; i < idx.length; i++) { const v = idx[i]; if (map[v] < 0) { map[v] = used.length; used.push(v); } idx[i] = map[v]; }      // corners in the order they are drawn
  const owner = new Int32Array(map.length); q.items.forEach((t, id) => owner.fill(id, t.v0, t.v0 + t.nv)); const n = used.length, items = q.items.map((t) => ({ name: t.name, start: t.start, count: t.count, ball: t.ball.map(tidyNum), v0: 0, nv: 0, cut: q.tag[t.v0 * 4 + 3], lo: [1e9, 1e9, 1e9, 1e9, 1e9], hi: [-1e9, -1e9, -1e9, -1e9, -1e9] })), five = (v) => [q.pos[v * 3], q.pos[v * 3 + 1], q.pos[v * 3 + 2], q.uvs[v * 2], q.uvs[v * 2 + 1]];
  used.forEach((v, i) => { const t = items[owner[v]]; if (!t.nv++) t.v0 = i; else if (t.v0 + t.nv - 1 !== i) throw new Error('corners of ' + t.name + ' are scattered'); five(v).forEach((x, k) => { t.lo[k] = Math.min(t.lo[k], x); t.hi[k] = Math.max(t.hi[k], x); }); });
  for (const t of items) { t.size = t.hi.map((h, k) => Math.max(k < 3 ? .0004 * 65535 : .0008 * 65535, h - t.lo[k]));      // a grid of 0.4 mm is finer than anything the screen can show
    delete t.hi; if (!t.nv) t.lo = [0, 0, 0, 0, 0]; }
  const a = new Uint16Array(n * 8), nor = new Float32Array(n * 4); used.forEach((v, i) => { const t = items[owner[v]]; five(v).forEach((x, k) => { a[i * 8 + k] = Math.round((x - t.lo[k]) / t.size[k] * 65535); }); a[i * 8 + 5] = q.tag[v * 4]; a[i * 8 + 6] = q.tag[v * 4 + 1]; for (let k = 0; k < 3; k++) nor[i * 4 + k] = q.nor[v * 4 + k] / 32767; });
  const list = [E.encodeVertexBuffer(new Uint8Array(a.buffer), n, 16), E.encodeVertexBuffer(E.encodeFilterOct(nor, n, 8, 10), n, 8), E.encodeIndexBuffer(new Uint8Array(idx.buffer), idx.length, 4), new Uint8Array(Float32Array.from(rows).buffer)];
  head.packs.push({ kind: q.kind, n, m: idx.length, size: list.map((b) => b.length), items }); blobs.push(...list); console.log(q.kind, n, 'corners', items.length, 'parts', rows.length / 24, 'pieces', list.map((b) => (b.length / 1e6).toFixed(2)).join(' '));
}
const h = Buffer.from(JSON.stringify(head)), pad = (4 - (h.length + 4) % 4) % 4, size = Buffer.alloc(4); size.writeUInt32LE(h.length + pad); fs.writeFileSync(new URL('mahal.bin', dir), gzipSync(Buffer.concat([size, h, Buffer.alloc(pad, 32), ...blobs.flatMap((b) => [b, Buffer.alloc((4 - b.length % 4) % 4)])]), { level: 9 })); console.log('mahal.bin', (fs.statSync(new URL('mahal.bin', dir)).size / 1e6).toFixed(2), 'MB');
