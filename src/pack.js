// Every part of the house stays its own object, free to move, hide and come apart. But handing a hundred objects to the
// graphics chip one by one is what a slow processor spends most of its time on, so all parts that share a finish are
// poured into one buffer here and drawn with a single call. Each corner knows the number of its part, and looks up
// where that part is this frame in a small table.
import * as T from 'three';

class Pack extends T.Mesh {
  constructor(geometry, material, data) { super(geometry, material); this.data = data; this.isBatchedMesh = true; this.colorTexture = this._colorsTexture = this._multiDrawInstances = this._indirectTexture = null; this.frustumCulled = this.matrixAutoUpdate = false; }
  get _multiDrawStarts() { return this.data.starts; } get _multiDrawCounts() { return this.data.counts; } get _multiDrawCount() { return this.data.n; } get _matricesTexture() { return this.data.table; }
  get far() { return this.data.far; }
  onBeforeRender(renderer, scene, camera) { this.data.choose(renderer.info.render.frame, camera); }
  twin(material) { return new Pack(this.geometry, material, this.data); }      // the same parts in another finish
}

const shown = (o) => { while (o) { if (!o.visible) return false; o = o.parent; } return true; }, V = new T.Vector3(), M = new T.Matrix4(), W = new T.Matrix4(), F = new T.Frustum(), S = new T.Sphere();

// corners that sit in the same place, face the same way and have the same finish are one corner: far fewer to work out
function weld(g) {
  const P = g.attributes.position.array, N = g.attributes.normal.array, A = g.attributes.mat.array, B = g.attributes.region.array, U = g.attributes.uv.array, n = P.length / 3, size = 1 << Math.ceil(Math.log2(n * 2 + 2)), slot = new Int32Array(size).fill(-1), same = new Int32Array(n), q = (v, k) => Math.round(v * k) | 0;
  for (let i = 0; i < n; i++) { const x = q(P[i * 3], 5e3), y = q(P[i * 3 + 1], 5e3), z = q(P[i * 3 + 2], 5e3), a = q(N[i * 3], 90), b = q(N[i * 3 + 1], 90), c = q(N[i * 3 + 2], 90), u = q(U[i * 2], 1e3), w = q(U[i * 2 + 1], 1e3); let h = (Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791) ^ Math.imul(a, 2654435) ^ Math.imul(b, 961748927) ^ Math.imul(c, 5915587) ^ Math.imul(u, 15485863) ^ Math.imul(w, 32452843) ^ A[i]) & (size - 1);
    for (;;) { const j = slot[h]; if (j < 0) { slot[h] = i; same[i] = i; break; } if (q(P[j * 3], 5e3) === x && q(P[j * 3 + 1], 5e3) === y && q(P[j * 3 + 2], 5e3) === z && q(N[j * 3], 90) === a && q(N[j * 3 + 1], 90) === b && q(N[j * 3 + 2], 90) === c && A[j] === A[i] && B[j] === B[i] && q(U[j * 2], 1e3) === u && q(U[j * 2 + 1], 1e3) === w) { same[i] = j; break; } h = (h + 1) & (size - 1); } }
  return same;
}

const place = (p) => { if (p.bits) for (const b of p.bits) { V.copy(b.c).applyMatrix4(p.o.matrixWorld); b.x = V.x; b.y = V.y; b.z = V.z; b.r = b.r0; } };

// first half, done beforehand by tools/lighter.mjs: plain lists of numbers for every group of parts that share a finish
function melt(items, first) {
  let nv = 0, ni = 0; const lists = items.map((o) => { const g = o.geometry, total = g.attributes.position.count, twin = weld(g), map = new Int32Array(total).fill(-1), used = [], old = g.index?.array, len = old ? old.length : total, src = new Uint32Array(len); for (let i = 0; i < len; i++) { const v = src[i] = twin[old ? old[i] : i]; if (map[v] < 0) { map[v] = used.length; used.push(v); } } nv += used.length; ni += len; return { g, map, used, src, len }; });
  const pos = new Float32Array(nv * 3), nor = new Int16Array(nv * 4), tag = new Uint16Array(nv * 4), uvs = new Float32Array(nv * 2), idx = new Uint32Array(ni); let v = 0, i = 0;
  const parts = lists.map(({ g, map, used, src, len }, id) => { const P = g.attributes.position.array, N = g.attributes.normal.array, mat = g.attributes.mat?.array, reg = g.attributes.region?.array, U = g.attributes.uv.array, part = items[id].userData.cut || 0, v0 = v, i0 = i;
    for (const q of used) { pos[v * 3] = P[q * 3]; pos[v * 3 + 1] = P[q * 3 + 1]; pos[v * 3 + 2] = P[q * 3 + 2]; const x = N[q * 3], y = N[q * 3 + 1], z = N[q * 3 + 2], l = 32767 / (Math.hypot(x, y, z) || 1); nor[v * 4] = x * l; nor[v * 4 + 1] = y * l; nor[v * 4 + 2] = z * l; tag[v * 4] = mat ? mat[q] : 0; tag[v * 4 + 1] = reg ? Math.round(reg[q] * 255) : 0; tag[v * 4 + 2] = first + id; tag[v * 4 + 3] = part; uvs[v * 2] = U[q * 2]; uvs[v * 2 + 1] = U[q * 2 + 1]; v++; }
    for (let k = 0; k < len; k++) idx[i++] = map[src ? src[k] : k] + v0; g.computeBoundingSphere(); const b = g.boundingSphere; return { name: items[id].parent.name, v0, nv: v - v0, start: i0, count: len, ball: [b.center.x, b.center.y, b.center.z, b.radius] }; });
  return { pos, nor, tag, uvs, idx, items: parts };
}
// second half, on the page: one buffer for the graphics chip out of those numbers
function build({ pos, nor, tag, uvs, idx, rows, items }, P, glass, shelf) {
  const parts = items.map((q) => ({ o: P[q.name], air: /^heli/.test(q.name), start: q.start, count: q.count, bits: null, ball: new T.Sphere(new T.Vector3(...q.ball), q.ball[3]), x: 0, y: 0, z: 0, r: 0, d: 0, on: false }));
  const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(pos, 3)); geo.setAttribute('normal', new T.BufferAttribute(nor, 4, true)); geo.setAttribute('tags', new T.BufferAttribute(tag, 4)); geo.setAttribute('uv', new T.BufferAttribute(uvs, 2)); geo.setIndex(new T.BufferAttribute(idx, 1)); geo.boundingSphere = new T.Sphere(new T.Vector3(), 50);
  const { cells, table, first } = shelf, seen = []; let stamp = -1; shelf.first += items.length;
  const data = { table, starts: new Int32Array(items.length), counts: new Int32Array(items.length), n: 0, far: 0,
    // once a frame, when everything has moved
    sync() { for (let k = 0; k < parts.length; k++) { const p = parts[k]; const on = shown(p.o); if (on !== p.on) { p.on = on; if (!p.air) shelf.stir = true; } if (!on) continue; const was = p.seen; p.seen = shelf.beat; const e = p.o.matrixWorld.elements, at = (first + k) * 16; let same = true; for (let j = 0; j < 16 && same; j++) if (j !== 3 && cells[at + j] !== Math.fround(e[j])) same = false; if (same) { if (cells[at + 3]) { cells[at + 3] = 0; shelf.moved = true; } continue; } // what moves on its own gets a number, and next to it how to get from where it is now to where it was
      let k2 = 0; if (was === shelf.beat - 1 && shelf.n < 120) { k2 = ++shelf.n; const m = shelf.ways[k2] ||= new T.Matrix4(); cells[at + 3] = 0; m.fromArray(cells, at).multiply(W.copy(p.o.matrixWorld).invert()); } for (let j = 0; j < 16; j++) cells[at + j] = e[j]; cells[at + 3] = k2; shelf.moved = true; if (!p.air) shelf.stir = true; V.copy(p.ball.center).applyMatrix4(p.o.matrixWorld); p.x = V.x; p.y = V.y; p.z = V.z; p.r = p.ball.radius * 1.02; if (k2) (shelf.who ||= [])[k2] = p; place(p); } },
    // once a picture: which parts can be seen from here, nearest first, so hidden surfaces are skipped before they cost anything
    choose(frame, camera) { if (frame === stamp) return; stamp = frame; F.setFromProjectionMatrix(M.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); const c = camera.matrixWorld.elements, wide = camera.isPerspectiveCamera, dot = (camera.userData.fine || .7) * 2 / (camera.projectionMatrix.elements[5] * (camera.userData.tall || 900)); seen.length = 0;      // dot: how large a mistake may be, a metre away, before it covers a noticeable part of one dot
      for (const p of parts) { if (!p.on || p.air && !wide || !shown(p.o)) continue; S.center.set(p.x, p.y, p.z); S.radius = p.r; if (!F.intersectsSphere(S)) continue; p.d = Math.hypot(p.x - c[12], p.y - c[13], p.z - c[14]);
        if (!p.bits) { seen.push(p); continue; } const inside = p.r < 1.5;
        for (const b of p.bits) { if (!inside) { S.center.set(b.x, b.y, b.z); S.radius = b.r; if (!F.intersectsSphere(S)) continue; } b.d = Math.hypot(b.x - c[12], b.y - c[13], b.z - c[14]); const may = wide ? Math.max(0, b.d - b.r) * dot : dot; let q = b.l[0]; for (let k = 1; k < b.l.length && b.l[k].e <= may; k++) q = b.l[k]; if (!q.count) continue; b.start = q.start; b.count = q.count; seen.push(b); } }
      seen.sort(glass ? (a, b) => b.d - a.d : (a, b) => a.start - b.start); let n = 0, end = -1; for (const p of seen) { if (p.start === end) data.counts[n - 1] += p.count; else { data.starts[n] = p.start * 4; data.counts[n++] = p.count; } end = p.start + p.count; } data.n = n; data.far = seen.length ? seen[0].d : 99; } };
  if (rows) { for (let i = 0; i < rows.length; i += 24) { const l = []; for (let k = 0; k < rows[i + 5]; k++) l.push({ start: rows[i + 6 + k * 3], count: rows[i + 7 + k * 3], e: rows[i + 8 + k * 3] }); (parts[rows[i]].bits ||= []).push({ c: new T.Vector3(rows[i + 1], rows[i + 2], rows[i + 3]), r0: rows[i + 4], l, x: 0, y: 0, z: 0, r: 0, d: 0, start: 0, count: 0 }); } data.starts = new Int32Array(rows.length / 24); data.counts = new Int32Array(rows.length / 24); }
  return { geo, data };
}

export function pour(root) {
  const groups = new Map(); root.traverse((o) => { const k = o.isMesh && o.material.userData.kind; if (!k) return; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(o); });
  let first = 0; return [...groups].map(([kind, items]) => { const q = { kind, ...melt(items, first) }; first += items.length; return q; });
}
// the palace as tools/lighter.mjs packed it: every corner lies on a fine grid inside the box of its part
export function unfold(buf, D) {
  const n = new DataView(buf).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))); let o = 4 + n, first = 0;
  const list = head.packs.map(({ kind, n, m, size, items }) => { const [a, b, c, d] = size.map((k) => { const q = new Uint8Array(buf, o, k); o += Math.ceil(k / 4) * 4; return q; }), raw = new Uint16Array(n * 8), nor = new Int16Array(n * 4), idx = new Uint32Array(m), pos = new Float32Array(n * 3), uvs = new Float32Array(n * 2), tag = new Uint16Array(n * 4);
    D.decodeVertexBuffer(new Uint8Array(raw.buffer), n, 16, a); D.decodeVertexBuffer(new Uint8Array(nor.buffer), n, 8, b, 'OCTAHEDRAL'); D.decodeIndexBuffer(new Uint8Array(idx.buffer), m, 4, c); const rows = new Float32Array(d.slice().buffer);
    items.forEach((t, id) => { const [x, y, z, u, v] = t.lo, [X, Y, Z, W, H] = t.size.map((q) => q / 65535); for (let i = t.v0, e = i + t.nv; i < e; i++) { const r = i * 8; pos[i * 3] = x + raw[r] * X; pos[i * 3 + 1] = y + raw[r + 1] * Y; pos[i * 3 + 2] = z + raw[r + 2] * Z; uvs[i * 2] = u + raw[r + 3] * W; uvs[i * 2 + 1] = v + raw[r + 4] * H; const g = i * 4; tag[g] = raw[r + 5]; tag[g + 1] = raw[r + 6]; tag[g + 2] = first + id; tag[g + 3] = t.cut; } });
    first += items.length; return { kind, items, pos, nor, tag, uvs, idx, rows }; });
  return { frame: head.frame, list };
}
export function packUp(root, list, P, mats) {
  let total = 0; for (const q of list) total += q.items.length; const cells = new Float32Array(total * 16), packs = [], shelf = { cells, first: 0, beat: 0, n: 0, ways: [], moved: true, stir: true, table: new T.DataTexture(cells, 4, total, T.RGBAFormat, T.FloatType) };      // one table for the whole house, sent once a frame and only if something moved
  for (const q of list) { const { geo, data } = build(q, P, mats[q.kind].transparent, shelf); packs.push(new Pack(geo, mats[q.kind], data)); }
  root.add(...packs); return { list: packs, ways: shelf.ways, get movers() { return shelf.n; },
    // the longest way any moving part went since the last picture, as a share of its distance
    leap(eye) { let far = 0; for (let k = 1; k <= shelf.n; k++) { const p = shelf.who[k]; V.set(p.x, p.y, p.z); const d = Math.max(1, V.distanceTo(eye)); V.applyMatrix4(shelf.ways[k]); far = Math.max(far, Math.hypot(V.x - p.x, V.y - p.y, V.z - p.z) / d); } return far; }, stirred() { const s = shelf.stir; shelf.stir = false; return s; }, sync() { shelf.beat++; shelf.n = 0; for (const p of packs) p.data.sync(); if (shelf.moved) { shelf.moved = false; shelf.table.needsUpdate = true; } } };
}
