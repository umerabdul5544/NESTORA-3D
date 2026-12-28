// Puts the palace together. Everything that can travel is a group of its own; main.js decides where the scroll has taken it.
import * as T from 'three';
import { M, FIN } from './finish.js';
import { merge, tag, bx, rb, cy, bar, ball, turned, ext, plan, pane, ring, soft, sweep, frame, archLine, cuspLine, shapeOf, hole, boxShape, reveal, ribbon, sheet, WOODS } from './geo.js';
import * as P from './palace.js'; import * as H from './halls.js'; import * as G from './garden.js'; import { body, wheel, CARS } from './cars.js'; import { hull, rotor, tailRotor } from './heli.js';
const PI = Math.PI; for (const n of ['wood', 'walnut', 'oak']) WOODS.add(M[n]);
export const FOOT = [[-P.X, -P.Z + P.CH], [-P.X, P.Z - P.CH], [-P.X + P.CH, P.Z], [P.X - P.CH, P.Z], [P.X, P.Z - P.CH], [P.X, -P.Z + P.CH], [P.X - P.CH, -P.Z], [-P.X + P.CH, -P.Z]];
const ROOMS = { hall: [-4.9, 4.9, 5.3, 10.6], dome: [-4.9, 4.9, -4.9, 4.9], back: [-4.9, 4.9, -10.6, -5.3] }, LOW = { salon: [-12, -5.3, .2, 10.6], bed: [-12, -5.3, -10.6, -.2], bath: [5.3, 12, -10.6, -.2], mirrors: [5.3, 12, .2, 10.6] };
const mass = (boxes, holes) => { const s = shapeOf(FOOT); for (const [a, b, c, d] of boxes) s.holes.push(shapeOf([[a, -d], [a, -c], [b, -c], [b, -d]], 0, 0, T.Path)); for (const h of holes || []) s.holes.push(h); return s; };

// a piece of the marble wall, layer by layer, and one window
function wallPiece() {
  const w = 3.4, h = 4.0, o = {}, top = archLine(1.9, 3.05), plate = () => boxShape(-w / 2, 0, w / 2, h);
  // the flowers: every petal is a stone of its own
  const f = [], petal = (x, y, a, l, b, m) => { const q = new T.SphereGeometry(1, 10, 6).scale(b, l / 2, .035).translate(0, l / 2, 0).rotateZ(a).translate(x, y, .02); f.push(tag(q, m)); }, bloom = (x, y, s, m, n = 7) => { for (let i = 0; i < n; i++) petal(x, y, i / n * 2 * PI, .30 * s, .085 * s, m); f.push(ball(.07 * s, x, y, .035, M.gold, .9, 12)); }, stem = (pts, r = .016) => { const c = new T.CatmullRomCurve3(pts.map(([x, y]) => new T.Vector3(x, y, .012))); f.push(tag(new T.TubeGeometry(c, 20, r, 6), M.emerald)); };
  stem([[0, .75], [.02, 1.4], [-.02, 2.0], [0, 2.62]], .022); for (const s of [-1, 1]) { stem([[0, .85], [s * .30, 1.05], [s * .52, 1.5], [s * .46, 1.85]]); stem([[0, 1.45], [s * .22, 1.72], [s * .40, 2.18], [s * .30, 2.45]]); bloom(s * .46, 1.92, .95, M.glassR); bloom(s * .30, 2.50, .72, M.indigo); for (const [x, y, a, l] of [[.12, .95, -1.0, .34], [.34, 1.12, -.3, .30], [.50, 1.42, -1.1, .28], [.16, 1.62, -1.2, .26], [.33, 1.95, -.2, .26], [.05, 1.25, -.7, .30], [.04, 2.15, -.7, .26]]) petal(s * x, y, s * a, l, .055, M.emerald); } bloom(0, 2.74, 1.15, M.glassR, 9); bloom(0, 1.36, .8, M.rose); petal(0, .72, .5, .36, .07, M.emerald); petal(0, .72, -.5, .36, .07, M.emerald); f.push(turned([[0, 0], [.16, .02], [.10, .12], [.16, .26], [.20, .34]], 0, .42, .03, M.glassB, 16).scale(1, 1, .5)); f.push(ribbon(top.map(([a, b]) => [a, b + .30]), .15, .02, M.inlay)); o.w_flower = f;
  o.w_marble = [ext(plate(), .12, M.stone).translate(0, 0, -.12), sheet(w, .22, 0, h - .34, .006, M.inlay, w / .88, .25), sheet(w, .22, 0, .08, .006, M.inlay, w / .88, .25), frame(w - .1, h - .1, .01, .07, -.02, .05, M.lotus, .02).translate(0, h / 2, 0)];
  const b = []; for (let r = 0; r < 22; r++) for (let i = -1; i < 9; i++) { let x0 = -w / 2 + i * .42 + (r % 2 ? .21 : 0), x1 = Math.min(w / 2, x0 + .40); x0 = Math.max(-w / 2, x0); if (x1 - x0 < .06) continue; b.push(bx(x1 - x0, .166, .52, (x0 + x1) / 2, r * .1818 + .006, 0, M.brick, (r * 7 + i * 3) % 11 / 11)); } b.push(bx(w - .03, h - .02, .47, 0, 0, 0, M.lime)); o.w_brick = b;
  o.w_lime = [ext(plate(), .07, M.lime).translate(0, 0, -.035)]; o.w_paint = [pane(plate(), M.painted).rotateY(PI).translate(0, 0, -.02), ext(plate(), .03, M.ivory).translate(0, 0, -.015), frame(w - .2, h - .2, .01, .10, -.02, .05, M.gold, .03).rotateY(PI).translate(0, h / 2, -.02), sheet(w - .4, .34, 0, h - .62, .03, M.gilt, 2, .25).rotateY(PI)]; return o;
}
function windowPiece() {
  const o = {}, w = 2.3, h = 3.5, L = cuspLine(w, h, 9, 8), O = [[w / 2 + .42, -.32], [w / 2 + .42, h + .5], [-w / 2 - .42, h + .5], [-w / 2 - .42, -.32]], y = .75, up = (l) => l.map((g) => g.translate(0, y, 0));
  o.g_trim = up([ribbon(L, .17, 0, M.inlay), ribbon([O[0], O[1], O[2], O[3]].map(([a, b]) => [a * .985, b - .04]), -.14, 0, M.inlay), ext(hole(shapeOf(O.map(([a, b]) => [a * .99, b])), L.map(([a, b]) => [a * 1.0, b]), 0, 0), .04, M.lotus).translate(0, 0, -.05)]);
  o.g_frame = up([ext(hole(shapeOf(O), L, 0, 0), .34, M.stone).translate(0, 0, -.17), rb(w + 1.3, .16, .62, 0, -.44, .06, M.lotus, .04), ...[-1, 1].flatMap((s) => [turned([[.13, 0], [.13, .16], [.09, .24], [.12, .34], [.08, .44], [.07, 2.3], [.10, 2.4], [.08, 2.5], [.13, 2.68]], s * (w / 2 + .22), -.28, .20, M.lotus, 14)])]);
  // the lattice, cut from one slab: six-sided stars
  { const g = [], r = .155, dx = r * Math.sqrt(3), dy = r * 1.5, S = shapeOf(L).getPoints(), inside = (x, yy) => { let c = false; for (let i = 0, j = S.length - 1; i < S.length; j = i++) if ((S[i].y > yy) !== (S[j].y > yy) && x < (S[j].x - S[i].x) * (yy - S[i].y) / (S[j].y - S[i].y) + S[i].x) c = !c; return c; }; const b = (p, q, k = .02) => { if (inside(...p) && inside(...q)) { const l = Math.hypot(q[0] - p[0], q[1] - p[1]); g.push(tag(new T.BoxGeometry(l + k * 1.1, k * 2, .07).rotateZ(Math.atan2(q[1] - p[1], q[0] - p[0])).translate((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, 0), M.lotus)); } };
    for (let j = 0; j < 17; j++) for (let i = -6; i <= 6; i++) { const cx = i * dx + (j % 2 ? dx / 2 : 0), cy2 = .05 + j * dy, V = (k, q = r) => [cx + Math.sin(k * PI / 3) * q, cy2 + Math.cos(k * PI / 3) * q]; for (let k = 0; k < 3; k++) b(V(k), V(k + 1)); for (let k = 0; k < 6; k++) b(V(k, r * .98), V(k + .5, r * .42), .012), b(V(k + .5, r * .42), V(k + 1, r * .98), .012); } g.push(ext(hole(shapeOf(L.map(([a, c]) => [a * 1.02, c * 1.008])), L.map(([a, c]) => [a * .93, c * .965 + .06]), 0, 0), .09, M.lotus).translate(0, 0, -.045)); o.g_jali = up(g); }
  { const g = [], C = [M.glassR, M.glassB, M.glassG, M.glassR, M.glassB]; const s = shapeOf(L); g.push(pane(s, M.glassB)); const ap = archLine(w * .62, h * .74, 12); g.push(pane(shapeOf(ap, 0, .2), M.glassR).translate(0, 0, .012), ribbon(ap, .03, .02, M.gold).translate(0, .2, 0)); const a2 = archLine(w * .34, h * .46, 10); g.push(pane(shapeOf(a2, 0, .45), M.glassG).translate(0, 0, .024), ribbon(a2, .03, .032, M.gold).translate(0, .45, 0), ribbon(L, -.06, .03, M.gold)); for (let i = -2; i <= 2; i++) g.push(bx(.02, 2.0, .03, i * .36, .05, .02, M.gold)); void C; o.g_glass = up(g); }
  o.g_inner = up([ext(hole(shapeOf(O), L, 0, 0), .16, M.lotus).translate(0, 0, -.08), ribbon(L.map(([a, b]) => [-a, b]).reverse(), .22, 0, M.gilt).rotateY(PI).translate(0, 0, -.09)]);
  o.g_cloth = up(H.curtains(0, w - .1, h - .15).map((q) => q.rotateY(PI))); return o;
}

export function buildHouse(mats) {
  const root = new T.Group(), P0 = {}, home = {}; for (const n of ['H', 'W', 'Q']) root.add(home[n] = new T.Group());
  // leaves and lattices need holes, which cost the graphics chip more: they are kept apart from everything solid
  const add = (n, list, where = 'H', cut = 0) => { const o = new T.Group(), sets = { solid: [], holes: [] }; for (const g of list.flat(9)) { if (!g || !g.attributes) continue; const k = FIN[g.attributes.mat.array[0]][1].kind; sets[k === 1 || k === 7 ? 'holes' : 'solid'].push(g); } for (const k in sets) if (sets[k].length) { const m = new T.Mesh(merge(sets[k]), mats[k]); m.userData.cut = cut; o.add(m); } home[where].add(o); o.name = n; return P0[n] = o; };
  // under the palace
  add('f_wells', P.wells()); add('f_rubble', P.boulders()); add('f_lime', P.bed(0, .34, M.lime)); add('f_brick', P.bricks()); add('f_floor', P.bed(0, .22, M.slab, -.1));
  add('pl_white', P.plinthWhite()); add('pl_red', P.plinthRed());
  // walls: four corners, four portals, and the windows behind them
  [[1, 1], [-1, 1], [-1, -1], [1, -1]].forEach(([a, b], i) => { const c = P.corner(a, b); add('c' + i, c.wall, 'H', 1); add('cg' + i, c.lit, 'H', 1); }); for (let q = 0; q < 4; q++) { const c = P.portal(q, q === 0); add('p' + q, c.wall, 'H', 1); add('pg' + q, c.lit, 'H', 1); }
  const round = new T.Path(Array.from({ length: 48 }, (_, i) => new T.Vector2(Math.cos(-i / 48 * 2 * PI) * 4.95, Math.sin(-i / 48 * 2 * PI) * 4.95)));
  add('capA', [plan(mass(Object.values(ROOMS)), -.02, .02, M.slab)]); add('capB', [plan(mass([...Object.values(ROOMS), ...Object.values(LOW)]), -.02, .02, M.slab)]);
  add('roof', [plan(mass([], [round]), P.HB - .3, .32, M.slab), sweep(ring(0, 0, 15.4, 15.4, 4.4, 1), [[[0, P.HB, 1, 0], [0, P.HB + .62, 1, 0]], [[0, P.HB + .62, 0, 1], [-1.9, P.HB + .62, 0, 1]]], M.stone)]);
  add('drum', P.drum()); for (let i = 0; i < P.GORES; i++) { add('ga' + i, P.gore(i, 0)); add('gb' + i, P.gore(i, 1)); } add('crown', P.crownTop()); add('finial', P.crownFinial());
  [[1, 1], [-1, 1], [-1, -1], [1, -1]].forEach(([a, b], i) => add('k' + i, P.kiosk(a * 9.4, P.HB + .02, b * 8.0, 1.85, 1.05)));
  P.TOWERS.forEach(([x, z], t) => { for (let k = 0; k < 5; k++) add('t' + t + k, P.tower(k).map((g) => g.translate(x, 0, z))); });
  // rooms
  for (const r of ['hall', 'dome', 'back', 'salon', 'bedroom', 'bath', 'mirrors']) { const o = H[r](); for (const n in o) add(n, [o[n]], 'H', /_all$/.test(n) ? 3 : 2); }
  // garden
  add('gd_water', G.water()); add('gd_paths', G.paths()); add('gd_green', G.green()); add('gd_lights', G.lights()); add('gd_pav', G.pavilions()); add('gd_palm', G.palms()); CARS.forEach((_, i) => { add('car' + i, body(i)); for (let k = 0; k < 4; k++) add('car' + i + 'w' + k, wheel(i)); }); add('heli', hull()); add('helim', rotor()); add('helit', tailRotor()); G.TREES.forEach((_, i) => add('tr' + i, G.row(i)));
  const w = wallPiece(); for (const n in w) add(n, w[n], 'W'); const q = windowPiece(); for (const n in q) add(n, q[n], 'Q');
  return { root, parts: P0, ...home };
}

