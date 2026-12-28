import * as T from 'three';
import './style.css';
import { ROOMS, PAINTS, SUN } from './rooms.js';
import { setupPage } from './page.js';
import { glide, rise, toTop } from './glide.js';
import { enlist } from './props.js';
import { LANTERNS } from './palace.js';
import Forge from './forge.js?worker';
import { finishTable } from './finish.js';
import { loader, lightGrid } from './assets.js';
import * as S from './shader.js';
import { makeScreen } from './screen.js';
import { packUp } from './pack.js';
import { makeTown } from './town.js';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const calm = matchMedia('(prefers-reduced-motion: reduce)'), html = document.documentElement, PI = Math.PI, GY = -4.2;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t, ss = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const land = (t) => 1 - Math.pow(1 - clamp(t), 3);             // quick at first, soft at the end

// ---- every chapter has a pose to arrive in and a pose to leave in; scroll plays the distance between them.
// az 90 looks at the front, 0 at the right side. sa/se: where the sun stands. cov: how much ground the shadows cover. stu: the studio for close looks
// dig: the layers of the ground lifted apart · pl: the plinths · wal: how high the walls have grown · rf: the roof · dome: its petals closed · mn: towers and kiosks
// site: the garden · sink: the palace is out of sight below · lids: opened from above · roomy: only the salon · furn: furniture in place
// wall/wallx, win/winx: the two close looks and how far they are taken apart · burst: everything in the air
// inn/tour: how far the camera has stepped inside, and where on the walk through the rooms it is
const base = { az: 62, el: 9, dist: 112, tx: 0, ty: 9.6, tz: 0, sx: 0, up: -.07, fov: 30, tallfit: 1, sa: 152, se: 24, cov: 37, stu: 0, ring: 0, dig: 0, pl: 1, wal: 1, rf: 1, dome: 1, mn: 1, site: 1, sink: 0, lids: 0, roomy: 0, furn: 1, wall: 0, wallx: 0, win: 0, winx: 0, burst: 0, night: .45, lamps: 0, inn: 0, tour: 0, sunny: 0, near: 0, lot: 0 };
const go = (from, to) => [from, { ...from, ...to }];
const RAW = { ...base, site: 0, mn: 0, dome: 0, rf: 0, wal: 0, pl: 0 }, CLOSE = { ...base, sink: 1, site: 0, stu: 1, fov: 20, cov: 6.5, sa: 140, se: 38, tx: 0, tz: .1, sx: .02 }, INDOORS = { ...base, inn: 1, sa: 160, se: 21, cov: 17 }, stop = (n) => go({ ...INDOORS, tour: n - 1 }, { tour: n });
const DARK = { ...base, night: 1, lamps: 1 };
const POSE = {
  hero: go({ ...DARK, az: 90, el: -1.6, dist: 92, ty: 8.6, fov: 41, up: -.02, tallfit: .80 }, { az: 80, el: 2.5, dist: 84, ty: 9.4 }),
  ground: go({ ...RAW, az: 58, el: 15, dist: 58, ty: -.6, dig: .06 }, { dig: 1, az: 44, el: 12, ty: 1.4, dist: 68 }),
  walls: go({ ...RAW, az: 52, el: 17, dist: 88, ty: 2.0 }, { pl: 1, wal: 1, az: 66, el: 11, ty: 4.6, dist: 84 }),
  dome: go({ ...RAW, pl: 1, wal: 1, up: -.11, az: 70, el: 8, dist: 116, ty: 10.5 }, { rf: 1, dome: 1, mn: 1, az: 98, el: 5, dist: 124, ty: 11 }),
  wall: go({ ...CLOSE, wall: 1, az: 66, el: 8, dist: 21, up: -.12, ty: GY + 2.1 }, { wallx: 1, az: 40, el: 10, dist: 25, up: -.12, sa: 118 }),
  window: go({ ...CLOSE, win: 1, az: 68, el: 7, dist: 23, up: -.13, ty: GY + 2.4 }, { winx: 1, az: 47, el: 9, dist: 27, up: -.13, sa: 118 }),
  rooms: go({ ...base, az: 64, el: 30, dist: 116, ty: 7, fov: 26, up: -.12, sa: 140, se: 38 }, { lids: 1, az: 62, el: 50, dist: 92, ty: -1.6 }),
  room: go({ ...base, roomy: 1, site: 0, stu: 1, furn: 0, az: 24, el: 32, dist: 30, tx: -8.6, ty: -2.6, tz: 5.4, up: -.13, fov: 25, cov: 11, sa: 100, se: 55, sx: .02 }, { furn: 1, az: 40, el: 29, dist: 28 }),
  hall: stop(1), chamber: stop(2), salon: stop(3), bed: stop(4), bath: stop(5), sheesh: stop(6),
  terrace: go({ ...INDOORS, tour: 6, cov: 37 }, { tour: 7, lamps: 1 }),
  night: go({ ...base, up: -.10, az: 112, el: 1.5, dist: 104, ty: 9.6, fov: 34, night: 1, lamps: 1, sa: 128, se: 40 }, { az: 84, el: -2.4, dist: 92, ty: 10 }),
  cars: go({ ...DARK, az: 43, el: 7, dist: 8.2, tx: -5.9, ty: GY + .72, tz: 52.4, up: -.13, fov: 38, near: 1, lot: 0 }, { lot: 4, tz: 47 }),
  apart: go({ ...base, up: -.12, az: 52, el: 11, dist: 150, ty: 12, burst: .1 }, { burst: 1, az: 66, el: 13, dist: 196, ty: 16.5, site: .9 }),
  whole: go({ ...DARK, up: -.12, az: 90, el: 3, dist: 152, ty: 10.4, fov: 24 }, { az: 90, sa: 124 }),
  yours: go({ ...DARK, az: 74, el: 7, dist: 122, ty: 8.4, sx: .13, up: 0, ring: 1 }, {}),
};
const VIEW = { wall: POSE.wall, window: POSE.window, room: [{ ...POSE.room[1] }, { ...POSE.room[1], furn: .35 }] }, K = Object.keys(base);
// how much of the full size each chapter can be drawn at when time is short
const EASE = new Map(Object.values(POSE).map((p) => [p, 1])); EASE.set(POSE.wall, 1.15).set(POSE.window, 1.15).set(POSE.rooms, .95);

let renderer; const canvas = $('#stage');
try { renderer = new T.WebGLRenderer({ canvas, antialias: false, depth: false, powerPreference: 'high-performance' }); } catch { html.classList.add('no-gl'); window.__ready = true; }

async function start() {
  // only a really small computer counts as weak. A good one that saves its battery for a moment is not weak, and must not get coarser pictures for it
  const weak = (navigator.deviceMemory || 8) <= 2 || (navigator.hardwareConcurrency || 8) <= 2; 
  // small means a phone; a laptop with a low window is not one
  const small = innerWidth < 700 || Math.min(innerWidth, innerHeight) < 700 && matchMedia('(pointer: coarse)').matches;
  let dpr = Math.min(devicePixelRatio || 1, small ? 1.75 : 2); if (!small && !weak && dpr < 1.25) dpr = 1.25; const least = Math.min(1, (weak ? .7 : .82) / dpr), lite = weak || small;
  renderer.debug.checkShaderErrors = /^(localhost|127)/.test(location.hostname) && /[?&]check/.test(location.search); renderer.setPixelRatio(dpr); renderer.outputColorSpace = T.LinearSRGBColorSpace; renderer.autoClear = true; renderer.setClearColor(0, 0);   // the shaders finish their own colour
  const bar = $('.load i'), progress = (v) => { if (bar) bar.style.transform = `scaleX(${v})`; }, store = loader(renderer, (v) => progress(v * .8));
  const [man, bin] = await Promise.all([store.parts.man, store.parts.house]), forged = new Promise((ok, no) => { const w = new Forge(); w.onerror = (e) => no(e.message); w.onmessage = ({ data }) => { w.terminate(); data.error ? no(data.error) : ok(data); }; w.postMessage(bin, [bin]); }); enlist(man); const firstPics = store.first(lite); await new Promise((r) => setTimeout(r));
  const [{ walk }, { WATER, POOLZ, PW2, TREES }, { CARS, DRIVE, SETTLE, drive }, { ARRIVE, LEAVE, SPOT, hover, lampMesh }] = await Promise.all([import('./halls.js'), import('./garden.js'), import('./cars.js'), import('./heli.js')]);
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(20, 1, 1, 900), val = (value) => ({ value }), vec = () => val(new T.Vector3());
  // two small pictures of the scene that only hold depth: one seen from the sun, one from straight above
  const depthMap = (n) => { const d = new T.DepthTexture(n, n, T.UnsignedIntType); d.compareFunction = T.LessEqualCompare; d.minFilter = d.magFilter = T.LinearFilter; return new T.WebGLRenderTarget(n, n, { depthTexture: d, minFilter: T.NearestFilter, magFilter: T.NearestFilter }); };
  const sunMap = depthMap(weak ? 1024 : 1792), topMap = depthMap(weak ? 320 : 448), mirror = new T.WebGLRenderTarget(4, 4, { minFilter: T.LinearFilter, magFilter: T.LinearFilter, generateMipmaps: false });
  const U = { uSunDir: val(new T.Vector3(0, 1, 0)), uSunCol: vec(), uSky: vec(), uBounce: vec(), tSun: val(sunMap.depthTexture), tTop: val(topMap.depthTexture), uSunM: val(new T.Matrix4()), uTop: val(new T.Vector4(0, 0, .03, 0)), uTopD: val(1 / 40), uSoft: val(.004), uBias: val(.1), uTurn: val(0), uLow: val(0), uNight: val(0), uLit: val(0), uShade: val(1), tTown: val(null), uTown: vec(), uPaint: val(new T.Vector3(...PAINTS[0].rgb)),
    tField: val(null), uField: val(new T.Vector4(0, 45, 1 / 130, 0)), uIn: val(0), uTime: val(0), uStudio: val(0), uExpo: val(1), uFogK: val(.0040), uFogA: val(40), uLift: val(0), uHalo: val(0), uCut: val(99), uPeel: val(0), uAir: val(0), uWash: val(0), uBakeK: val(1), uBakeLo: vec(), uBakeSize: vec(), tBake: val(null), tBakeD: val(null), tMat: val(null), tCol: val(store.tCol), tNor: val(store.tNor), tEnv: val(store.tEnv), tSky: val(store.tSky), uSkyR: val(new T.Vector2()),
    uCar: val(CARS.map(() => new T.Vector4())), uBeam: val(0), uHeli: val(new T.Matrix4()), uSpot: val(new T.Vector4(0, 46, 3, 0)), tRefl: val(mirror.texture), uReflM: val(new T.Matrix4()), uRefl: val(0), uLawn: val(0), uLay: val(new T.Vector3(man.layers.indexOf('grass'), man.layers.indexOf('gravel'), 1 / 36)),
    uRes: val(new T.Vector2(1, 1)), uBgA: vec(), uBgB: vec(), uGlA: vec(), uGlB: vec(), uWipe: val(0), uRing: val(0), uRingAz: val(0), uAcc: val(new T.Vector3(.93, .74, .38)), uInk: val(new T.Vector3(.1, .11, .13)) };
  const shade = (kind, defines, o = {}) => { const m = new T.ShaderMaterial({ vertexShader: S.vert, fragmentShader: S.frag, uniforms: U, side: T.DoubleSide, blending: T.NoBlending, defines, ...o }); m.userData.kind = kind; return m; }, only = (defines, o = {}) => new T.ShaderMaterial({ vertexShader: S.depthVert, fragmentShader: S.depthFrag, uniforms: U, side: T.DoubleSide, colorWrite: false, defines, ...o });
  const solid = shade('s', {}), holes = shade('h', { HOLES: 1 }), solidX = shade('s', { SLICE: 1 }), holesX = shade('h', { HOLES: 1, SLICE: 1 }), off = { polygonOffset: true, polygonOffsetFactor: 1.5, polygonOffsetUnits: 3 };
  const { frame: plan, list } = await forged, P = {}, H = new T.Group(), W = new T.Group(), Q = new T.Group(), house = { root: new T.Group(), parts: P, H, W, Q }; house.root.add(H, W, Q); for (const [n, w] of plan) { const g = P[n] = new T.Group(); g.name = n; house[w].add(g); } scene.add(house.root);
  const packs = packUp(house.root, list, P, { s: solid, h: holes }), dark = new T.Scene(), ahead = []; U.tMat.value = finishTable(T, man.layers, man.mean);
  // each buffer in all its dresses: whole or sliced, for the eye, for the shadows, and depth alone (first only the depth, then the colour: so every dot is worked out once)
  const dress = packs.list.map((p) => { const h = p.material === holes, D = h ? { HOLES: 1 } : {}, d = [only(D, off), only({ ...D, SLICE: 1 }, off)], a = [only(D), only({ ...D, SLICE: 1 })], s = p.twin(d[0]), q = p.twin(a[0]); dark.add(s); q.renderOrder = -5; q.visible = false; scene.add(q); ahead.push(q); return { p, s, q, m: h ? [holes, holesX] : [solid, solidX], d, a }; });
  let sliced = 0; const slice = (on) => { if (on === sliced) return; sliced = on; for (const g of dress) { g.p.material = g.m[on]; g.s.material = g.d[on]; g.q.material = g.a[on]; } };
  dark.matrixWorldAutoUpdate = scene.matrixWorldAutoUpdate = false; window.__tris = packs.list.reduce((a, p) => a + p.geometry.index.count / 3, 0);
  const dome = new T.Mesh(new T.SphereGeometry(1, 16, 10), new T.ShaderMaterial({ vertexShader: S.domeVert, fragmentShader: S.domeFrag, uniforms: U, side: T.BackSide, depthWrite: false })); dome.frustumCulled = false; dome.renderOrder = 3;
  // the ground, with a gap where the pool lies
  const gs = new T.Shape([[-6000, -6000], [6000, -6000], [6000, 6000], [-6000, 6000]].map((p) => new T.Vector2(...p))); gs.holes.push(new T.Path([[-PW2, -POOLZ[1]], [-PW2, -POOLZ[0]], [PW2, -POOLZ[0]], [PW2, -POOLZ[1]]].map((p) => new T.Vector2(...p)))); const floorMat = new T.ShaderMaterial({ vertexShader: S.floorVert, fragmentShader: S.floorFrag, uniforms: U, side: T.DoubleSide }), floor = new T.Mesh(new T.ShapeGeometry(gs).rotateX(-PI / 2).translate(0, GY - .04, 0), floorMat), plug = new T.Mesh(new T.PlaneGeometry(PW2 * 2 + .1, POOLZ[1] - POOLZ[0] + .1).rotateX(-PI / 2).translate(0, GY - .05, (POOLZ[0] + POOLZ[1]) / 2), floorMat); floor.renderOrder = plug.renderOrder = 2; const town = makeTown(U, lite); scene.add(dome, floor, plug, town.root);
  const grid = lightGrid(await store.parts.bake); U.tBake.value = grid.A; U.tBakeD.value = grid.B; U.uBakeLo.value.copy(grid.lo); U.uBakeSize.value.copy(grid.size); if (!grid.on) U.uBakeK.value = 1;
  // a soft bloom for every lantern, and one small picture that holds the light they throw together on the ground and the walls
  { const p = [], o = [], ix = []; LANTERNS.forEach(([x, y, z, s], i) => { for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { p.push(x, y, z); o.push(a, b, s); } const v = i * 4; ix.push(v, v + 1, v + 2, v, v + 2, v + 3); }); const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('off', new T.Float32BufferAttribute(o, 3)); g.setIndex(ix); const m = new T.Mesh(g, new T.ShaderMaterial({ vertexShader: S.haloVert, fragmentShader: S.haloFrag, uniforms: U, transparent: true, depthWrite: false, ...S.ADD })); m.frustumCulled = false; m.renderOrder = 9; scene.add(m); var halo = m; }
  // the lamps of the cars: a star for each, and a shaft of light in front
  { const at = [], o = [], ix = [], add = (a, l) => { const v = at.length / 4; for (const q of l) { at.push(...a); o.push(...q); } ix.push(v, v + 1, v + 2, v, v + 2, v + 3); }; CARS.forEach((c, i) => { for (const s of [-1, 1]) { add([s * c.front[0], c.front[1], 0, 2], [[-1, 0, i], [1, 0, i], [1, 1, i], [-1, 1, i]]); for (const [p, k] of [[c.front, 0], [c.back, 1]]) add([s * p[0], p[1], c.front[2] - p[2], k], [[-1, -1, i], [1, -1, i], [1, 1, i], [-1, 1, i]]); } }); const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(new Float32Array(at.length / 4 * 3), 3)); g.setAttribute('at', new T.Float32BufferAttribute(at, 4)); g.setAttribute('off', new T.Float32BufferAttribute(o, 3)); g.setIndex(ix); const m = new T.Mesh(g, new T.ShaderMaterial({ vertexShader: S.glowVert, fragmentShader: S.glowFrag, uniforms: U, transparent: true, depthWrite: false, side: T.DoubleSide, ...S.ADD })); m.frustumCulled = false; m.renderOrder = 9; scene.add(m); var glow = m; }
  const beacon = lampMesh(U); scene.add(beacon);
  { const n = 192, d = new Uint16Array(n * n * 4), h = T.DataUtils.toHalfFloat, [cx, cz, k] = U.uField.value; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = ((i + .5) / n - .5) / k + cx, z = ((j + .5) / n - .5) / k + cz; let q = 0, ax = 0, az = 0, y = 0; for (const [lx, ly, lz, s] of LANTERNS) { const dx = lx - x, dz = lz - z, dd = dx * dx + dz * dz; if (dd > 160) continue; const e = s * 2.6 / (.9 + dd * .32) * (1 - dd / 160), l = Math.sqrt(dd + .6); q += e; ax += e * dx / l; az += e * dz / l; y += e * ly; } const w = Math.max(q, 1e-4), e = (j * n + i) * 4; d[e] = h(q); d[e + 1] = h(ax / w); d[e + 2] = h(az / w); d[e + 3] = h(y / w); } const t = new T.DataTexture(d, n, n, T.RGBAFormat, T.HalfFloatType); t.minFilter = t.magFilter = T.LinearFilter; t.needsUpdate = true; U.tField.value = t; }

  // ---- which piece goes where
  const names = Object.keys(P), pick = (re) => names.filter((n) => re.test(n)), OUTER = pick(/^(c|cg|p|pg)\d$/), PANES = pick(/^(cg|pg)\d$/), GA = pick(/^ga/), GB = pick(/^gb/), KI = pick(/^k\d$/), TW = pick(/^t\d\d$/), INNER = pick(/^([hosbmr]_|w_(all|ceil|arch|deco)$)/), SHELL = pick(/^[hosbwmr]_all$/), TREE = pick(/^tr\d/), GARDEN = ['gd_paths', 'gd_green', 'gd_lights', 'gd_pav', 'gd_palm'], WHEELS = CARS.map((_, i) => [0, 1, 2, 3].map((k) => P['car' + i + 'w' + k]));
  // the cars wait out of sight while you are inside, and set off when you come out to the pool. at: seconds since then
  const go4 = { at: 99, was: -1, get on() { return go4.at > 0 && go4.at < DRIVE + SETTLE; } }, SEEN4x = CARS.map(() => new T.Vector4());
  // the helicopter comes with the cars, stays while they are looked at, and climbs away afterwards. at, out: seconds since it came, since it left
  const air = { at: 0, out: 0, get on() { return air.at > 0; } }, wing = (name, dt) => { const want = name === 'cars' && cur.near > .42; if (calm.matches) { air.at = cur.near > .5 ? ARRIVE : 0; air.out = 0; } else if (air.out > 0) { air.out += dt; if (air.out > LEAVE) air.at = air.out = 0; } else if (want) air.at = Math.min(ARRIVE, air.at + dt); else if (air.at > 0) air.out = dt; if (window.__car != null) { air.at = Math.min(ARRIVE, window.__car); air.out = 0; } };
  const traffic = (name, dt) => { wing(name, dt); if (calm.matches) go4.at = 99; else if (cur.inn > .5) go4.at = 0; else if (!/terrace|night|cars/.test(name)) go4.at = go4.at > 0 ? go4.at + dt : 99; else if (go4.at > 0 || name === 'cars' && cur.near > .42) go4.at = Math.min(99, go4.at + dt); if (window.__car != null) go4.at = window.__car; };
  const FURN = ['s_rug', 's_sofa', 's_love', 's_chair', 's_table', 's_deco', 's_ceil'], STACK = { f_wells: 0, f_rubble: 1.9, f_lime: 3.7, f_brick: 5.1, f_floor: 6.9 };
  const CORN = [[1, 1], [-1, 1], [-1, -1], [1, -1]], FACE = [[0, 1], [1, 0], [0, -1], [-1, 0]], TOW = [[-1, 1], [1, 1], [-1, -1], [1, -1]];
  const WALLX = { w_flower: 2.4, w_marble: 1.35, w_brick: 0, w_lime: -1.15, w_paint: -2.0 }, WINX = { g_jali: 3.1, g_trim: 1.5, g_frame: .55, g_glass: -.7, g_inner: -1.5, g_cloth: -2.5 }, WINZ = { g_trim: .20, g_frame: 0, g_jali: -.02, g_glass: -.12, g_inner: -.24, g_cloth: -.34 };
  // where on the walk each room can be seen
  const SEEN = { h: [0, 2.4], o: [.4, 4.95], r: [.6, 2.6], s: [1.55, 3.95], b: [2.9, 4.6], w: [4.1, 5.85], m: [4.9, 6.75] };
  const set = (n, x, y, z, on = true) => { const g = P[n]; g.visible = on; if (on) g.position.set(x, y, z); }, tilt = (g, px, py, pz, ax, ay, az, a) => { g.quaternion.setFromAxisAngle(V0.set(ax, ay, az), a); V1.set(px, py, pz).applyQuaternion(g.quaternion); g.position.set(px - V1.x, py - V1.y, pz - V1.z); }, V0 = new T.Vector3(), V1 = new T.Vector3();
  function pose(v, t) {
    const live = calm.matches ? 0 : 1, bob = (a, k) => Math.sin(t * .6 + a) * .10 * live * Math.min(1, k), L = v.lids, B = ss(0, 1, v.burst), R = v.roomy, inside = v.inn > .985 && v.tour > .72 && v.tour < 6.36, grow = ss(.40, 1, v.wal);
    H.visible = v.sink < .995; const gone = ss(0, 1, v.sink); H.position.y = -gone * 46 + R * (GY + .02); U.uLift.value = H.position.y; W.visible = v.wall > .004; Q.visible = v.win > .004;
    // the height up to which walls stand: they grow with it, and from above the palace is opened with it
    const cut = grow < .999 ? mix(-.25, 17.6, ss(0, 1, grow)) : L > .001 ? mix(18, 4.25, ss(.18, .95, L)) : 99, low = cut < 50; U.uCut.value = low ? cut : 99; U.uPeel.value = R > .5 ? 1 : 0; U.uAir.value = Math.max(ss(.2, .8, L), 1 - ss(.2, .9, v.rf), R); slice(low || R > .5 ? 1 : 0);
    if (H.visible) {
      const shellOut = R > .001 ? ss(0, .8, R) : 0, up = ss(0, .75, L), hide = R > .9, D = v.dig;
      // the ground opens
      for (const n in STACK) set(n, 0, STACK[n] * ss(0, 1, D) - (n === 'f_rubble' ? 1.2 * (1 - ss(.02, .2, D)) : 0) + (D > .01 ? bob(STACK[n] * 2, D) : 0) - (n === 'f_floor' && v.pl > .5 ? 0 : 0), 0, !hide && (n === 'f_floor' ? D > .002 || v.pl < .999 || L > .001 || B > .001 || v.rf < .99 : D > .002 || v.pl < .98));
      set('pl_red', 0, -(1 - land(v.pl * 2.2)) * 2.6 - shellOut * 9, 0, v.pl > .002 && !hide); set('pl_white', 0, -(1 - land(v.pl * 1.7 - .45)) * 4.4 - shellOut * 9, 0, v.pl > .2 && !hide);
      // walls
      const w = grow > .002 && !hide && !inside; OUTER.forEach((n) => { const i = +n.at(-1), c = n[0] === 'c', [a, b] = c ? CORN[i] : FACE[i]; set(n, a * B * (c ? 11 : 15), B > 0 ? bob(i * 2 + (c ? 1 : 0), B) : -shellOut * 18, b * B * (c ? 10 : 15), w); }); if (v.inn > .02 && v.inn < .99 || v.inn > .5) for (const n of PANES) P[n].visible = false; if (v.night < .02) for (const n of PANES) P[n].visible = P[n].visible && L < .002;
      set('capA', 0, cut, 0, low && w && cut > 5.45 && cut < 10.95 && R < .01); set('capB', 0, cut, 0, low && w && cut <= 5.45 && cut > 0 && R < .01);
      // roof, drum, petals of the dome, kiosks, towers
      const fly = up * 46, gR = land(v.rf * 1.9), gD = land(v.rf * 1.9 - .85), roofOn = !hide && !inside && L < .97; set('roof', 0, (1 - gR) * 30 + fly + B * 9, 0, roofOn && v.rf > .004); set('drum', 0, (1 - gD) * 24 + fly * 1.05 + B * 14, 0, roofOn && gD > .004);
      const petal = (list, a, w0, pivot, y0) => list.forEach((n, i) => { const e = clamp((v.dome - a - i / 12 * .16) / w0), k = 1 - land(e), g = P[n], an = (i + .5) / 12 * 2 * PI, s = Math.sin(an), c = Math.cos(an); g.visible = roofOn && e > .003; if (!g.visible) return; if (k > .0005) tilt(g, s * pivot, y0, c * pivot, c, 0, -s, k * 1.25); else { g.quaternion.identity(); g.position.set(0, 0, 0); } g.position.x += s * k * 5; g.position.z += c * k * 5; g.position.y += k * 7 + fly * 1.1 + B * 19; });
      petal(GA, .0, .34, 5.86, 15); petal(GB, .34, .34, 5.46, 21); { const c = land((v.dome - .78) / .14), f = land((v.dome - .84) / .16); set('crown', 0, (1 - c) * 12 + fly * 1.12 + B * 22, 0, roofOn && c > .01); set('finial', 0, (1 - f) * 20 + fly * 1.14 + B * 25, 0, roofOn && f > .01); }
      KI.forEach((n, i) => { const e = land((v.mn - .45 - i * .06) / .34), [a, b] = CORN[i]; set(n, a * B * 9, (1 - e) * 22 + fly * 1.05 + B * 12 + (B > 0 ? bob(i, B) : 0), b * B * 8, roofOn && e > .004); });
      TW.forEach((n) => { const i = +n[1], k = +n[2], e = land((v.mn - k * .13 - i * .03) / .24), [a, b] = TOW[i]; set(n, a * B * 10, (1 - e) * (14 + k * 3) + fly * .9 + B * k * 2.4 - shellOut * 30, b * B * 8, e > .004 && !hide && !inside && L < .97); });
      // rooms: only where somebody could look in
      const peek = L > .002 || R > .002 || B > .002 || v.inn > .01, bare = grow < .999 || v.rf < .6; for (const n of INNER) { const s = n[0] === 's', q = SEEN[n[0]]; let on = peek || (bare && SHELL.includes(n) && grow > .002); if (v.inn > .985) on = v.tour > q[0] && v.tour < q[1]; if (R > .001 && !s) on = on && R < .9; if (/_ceil$|^o_dome$/.test(n) && (low && cut < 8.6 || R > .02)) on = false; if (B > .002 && /_deco$/.test(n)) on = false; set(n, 0, (/_ceil$|^o_dome$/.test(n) ? B * 5 : 0) - (s ? 0 : shellOut * 18), 0, on); }
      if (v.furn < .999 && R > .01) FURN.forEach((n, i) => { const e = clamp((v.furn * 1.06 - i * .11) / .34), g = P[n]; g.visible = g.visible && e > .002; g.position.y += (1 - land(e)) * 6; });
      // the garden
      const s = v.site * (1 - gone), deep = inside; GARDEN.forEach((n, i) => { const e = land((s * 1.5 - i * .12) / 1.1); set(n, 0, -(1 - e) * 2.4, 0, e > .01 && !deep && !hide); }); set('gd_water', 0, 0, 0, s > .97 && !deep); { const on = s > .97 && !deep && !hide && B < .5 && go4.at > 0; CARS.forEach((_, i) => { const g = P['car' + i], close4 = on; g.visible = close4; for (const w of WHEELS[i]) w.visible = close4; }); const up4 = on && air.on; for (const n of ['heli', 'helim', 'helit']) P[n].visible = up4; beacon.visible = up4 && U.uLit.value > .02; if (up4) { hover(air.at, air.out, t, live, P.heli, P.helim, P.helit, U.uSpot.value); P.heli.updateMatrix(); U.uHeli.value.copy(P.heli.matrix); U.uSpot.value.w *= Math.min(1, U.uLit.value); } else U.uSpot.value.w = 0; glow.visible = on && v.night > .5 && U.uLit.value > .02; U.uBeam.value = on ? ss(.5, .9, v.night) * Math.min(1, U.uLit.value) : 0; if (on && go4.was !== go4.at) { go4.was = go4.at > DRIVE + SETTLE ? 99 : go4.at; if (go4.at > DRIVE + SETTLE) go4.at = 99; CARS.forEach((_, i) => { drive(i, go4.at, P['car' + i], WHEELS[i], SEEN4x[i]); U.uCar.value[i].copy(SEEN4x[i]); }); } } town.root.visible = !deep && R < .01 && v.stu < .5; if (town.root.visible) town.near(cam.position); plug.visible = !P.gd_water.visible && !(P.gd_paths.visible && s > .6); TREE.forEach((n, i) => { const e = land((s * 1.7 - .3 - i * .018) / 1.0), g = P[n], [x, z] = TREES[i], k = Math.max(.001, e); g.visible = e > .01 && !deep; g.scale.setScalar(k); g.position.set(x * (1 - k), GY * (1 - k), z * (1 - k)); });
    }
    if (W.visible) { W.position.y = GY - (1 - v.wall) * 5.2; const e = ss(0, 1, v.wallx); for (const n in WALLX) P[n].position.set(0, bob(WALLX[n], e) * .4, (WALLX[n]) * e + (n === 'w_flower' ? .26 : n === 'w_marble' ? .40 : n === 'w_brick' ? 0 : n === 'w_lime' ? -.30 : -.36) * (1 - e) + (n === 'w_flower' ? .16 * (1 - e) : 0)); }
    if (Q.visible) { Q.position.y = GY - (1 - v.win) * 5.6; const e = ss(0, 1, v.winx); for (const n in WINX) P[n].position.set(0, bob(WINX[n], e) * .35, (WINZ[n] || 0) + WINX[n] * e); }
    U.uLawn.value = v.site; U.uStudio.value = v.stu;
  }
  // ---- evening: once the night has come, the windows light up one after the other, at their own pace
  const N = { at: 99, busy: false };
  function evening(v, dt) { const on = v.night > .5; if (v.night < .47 && v.lamps < .02) N.at = 0; else if (on || v.lamps > .3) N.at += dt; if (calm.matches) N.at = 99; N.busy = (on || v.lamps > .3) && N.at < 4.4; const lit = clamp(N.at / 4) * Math.max(ss(.47, .9, v.night), v.lamps * .8); U.uLit.value = lit * 1.05; U.uNight.value = v.night; U.uWash.value = lit * v.night; const lan = lit * ss(.6, 1, v.site) * (1 - v.sink); U.uField.value.w = lan; U.uHalo.value = lan; }
  // ---- light: put the sun in its place and take the two depth pictures
  const sunCam = new T.OrthographicCamera(-1, 1, 1, -1, 1, 240), topCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 40), HALF0 = Object.assign(sunCam.userData, { tall: sunMap.height, fine: 1.5 }) && Object.assign(topCam.userData, { tall: topMap.height, fine: 1.8 }), HALF = new T.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1), C0 = new T.Vector3(), C1 = new T.Vector3();
  let lightSig = 0, held2 = 0, later = null, turns = 0; function light(v, full, force = false) {
    // while things move the work takes turns: the pool's mirror picture on even frames; on odd ones the shadows, the sun twice for every view from above. No single frame has to carry it all
    if (!force) { if (!(beats2 & 1)) { owed = packs.stirred() || owed; return; } if (later && ++turns > 2) { const q = later; later = null; turns = 0; owed = packs.stirred() || owed; q(); return; } } else later = null;
    // the shadows only have to be drawn again when a part moves. If just the sun is wandering, every other frame is enough; and a slow computer always takes every other one
    const stirred = packs.stirred(); if (!force && !owed && !held2 && (level > 0 || !stirred) && Math.abs(v.cov - covWas) < .25) { held2 = 1; owed = stirred; return; } held2 = 0; covWas = v.cov;
    const a = v.sa * PI / 180, e = v.se * PI / 180, d = U.uSunDir.value.set(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)), c = v.cov, close = v.stu > .5; U.uSkyR.value.set(.613 - v.sa / 360, .600 - v.sa / 360); const into = v.inn; C0.set(close ? v.tx * .8 : 0, close ? GY + 2 : 6, close ? v.tz * .8 : v.inn > .5 ? 0 : 2);
    sunCam.position.copy(C0).addScaledVector(d, 110); sunCam.lookAt(C0); sunCam.left = sunCam.bottom = -c; sunCam.right = sunCam.top = c; sunCam.updateProjectionMatrix(); sunCam.updateMatrixWorld(); U.uSunM.value.multiplyMatrices(HALF, sunCam.projectionMatrix).multiply(sunCam.matrixWorldInverse); U.uSoft.value = (c > 14 ? .15 : .05) / (2 * c); U.uBias.value = c > 14 ? .16 : .06;
    // nothing moved and the sun stands still: the picture from last time is still right
    const now = a * 91.7 + e * 47.3 + c * 13.1 + C0.x * 7.7 + C0.y * 3.3 + C0.z * 5.9 + U.uCut.value * 1.7, stir = stirred || owed || now !== lightSig; owed = false; lightSig = now; const wasP = U.uPeel.value; if (!stir && !force) full = false; else { U.uPeel.value = 0; renderer.setRenderTarget(sunMap); renderer.render(dark, sunCam); }
    // inside, the view from above starts just under the ceiling of the room you are in: that is what draws the soft shade below furniture
    const indoors = into > .5 && v.tour < 6.4, t = v.tour, roof = indoors ? (t < 2.4 ? 5.4 : t < 5.2 ? 3.9 : 3.0) : close ? GY + 6.2 : v.lids > .3 ? 4.6 : 34; if (roof !== roofWas) { roofWas = roof; full = force = true; }
    if (full) { const down = () => { const was = U.uPeel.value; U.uPeel.value = 0; const w = c * 1.12, C0 = C1; topCam.position.set(C0.x, roof, C0.z); topCam.up.set(0, 0, -1); topCam.lookAt(C0.x, -50, C0.z); topCam.left = topCam.bottom = -w; topCam.right = topCam.top = w; topCam.updateProjectionMatrix(); topCam.updateMatrixWorld(); U.uTop.value.set(C0.x, C0.z, .5 / w, roof); renderer.setRenderTarget(topMap); renderer.render(dark, topCam); renderer.setRenderTarget(null); U.uPeel.value = was; }; C1.copy(C0); if (force || !stir) down(); else later = down; } renderer.setRenderTarget(null); U.uPeel.value = wasP;
  }
  let roofWas = 0, covWas = -1, owed = false;
  // ---- the pool: the palace once more, seen from under the water, at a fraction of the size
  let wetSee = true, fresh = false; const rq = new T.Vector4(), low = new T.PerspectiveCamera(), rp = new T.Vector3(), hidden = [floor, plug]; const HIDE = ['gd_paths', 'gd_green', 'gd_water', 'pl_red', 'gd_lights'];
  function reflect(look, turn = true) { const on = P.gd_water.visible && H.visible && cam.position.y > WATER; U.uRefl.value = on ? 1 : 0; if (!on) { fresh = false; return; } if (!turn && fresh) return; fresh = true; const w = Math.max(64, Math.round(screen.size.x * (rest ? .9 : level > 0 ? .40 : .60))), h = Math.max(64, Math.round(screen.size.y * (rest ? .9 : level > 0 ? .40 : .60))); if (mirror.width !== w || mirror.height !== h) mirror.setSize(w, h);
    low.position.set(cam.position.x, 2 * WATER - cam.position.y, cam.position.z); low.up.set(0, -1, 0); rp.set(look.x, 2 * WATER - look.y, look.z); low.lookAt(rp); low.projectionMatrix.copy(cam.projectionMatrix); low.projectionMatrixInverse.copy(cam.projectionMatrixInverse); low.updateMatrixWorld(); low.userData.tall = h; low.userData.fine = 1.1; U.uReflM.value.multiplyMatrices(HALF, low.projectionMatrix).multiply(low.matrixWorldInverse);
    const was = HIDE.map((n) => P[n].visible), fl = [floor.visible, plug.visible, halo.visible]; const gw = glow.visible; glow.visible = false; HIDE.forEach((n) => { P[n].visible = false; }); floor.visible = plug.visible = halo.visible = false; const tv = town.root.visible; town.root.visible = false; const lw = U.uLow.value; U.uLow.value = 1; U.uRefl.value = 0; const tx = U.tRefl.value; U.tRefl.value = null; // only where the water is in sight: its four corners, cut at the plane of the eye
    { const e = U.uReflM.value, c4 = [[-PW2, POOLZ[0]], [PW2, POOLZ[0]], [PW2, POOLZ[1]], [-PW2, POOLZ[1]]].map(([x, z]) => rq.set(x, WATER, z, 1).applyMatrix4(e).toArray()); let x0 = 1, x1 = 0, y0 = 1, y1 = 0; const see = ([x, y, , q]) => { x0 = Math.min(x0, x / q); x1 = Math.max(x1, x / q); y0 = Math.min(y0, y / q); y1 = Math.max(y1, y / q); }; c4.forEach((a, i) => { const b = c4[(i + 1) % 4], n = .3; if (a[3] > n) see(a); if (a[3] > n !== b[3] > n) { const t = (n - a[3]) / (b[3] - a[3]); see(a.map((v, j) => v + (b[j] - v) * t)); } }); x0 = Math.floor(clamp(x0 - .08) * w); x1 = Math.ceil(clamp(x1 + .08) * w); y0 = Math.floor(clamp(y0 - .12) * h); y1 = Math.ceil(clamp(y1 + .12) * h); mirror.scissorTest = true; mirror.scissor.set(x0, y0, Math.max(0, x1 - x0), Math.max(0, y1 - y0)); wetSee = x1 > x0 && y1 > y0; }
    renderer.setRenderTarget(mirror); U.uRes.value.set(w, h); if (wetSee) renderer.render(scene, low); renderer.setRenderTarget(null); U.tRefl.value = tx; U.uRefl.value = 1; U.uLow.value = lw; HIDE.forEach((n, i) => { P[n].visible = was[i]; }); [floor.visible, plug.visible, halo.visible] = fl; glow.visible = gw; town.root.visible = tv; }

  // ---- scroll -> pose
  const beats = $$('[data-pose]'), cur = { ...base }, goal = { ...base }; let centres = [], storyEnd = 1e9, chapter = 0, held = 0, ease1 = 1;
  const measure = () => { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); cam.aspect = w / h; storyEnd = $('.sheet').getBoundingClientRect().top + scrollY + 40; centres = beats.map((b) => { const r = b.getBoundingClientRect(), top = r.top + scrollY; return { a: top, b: top + r.height - h, pose: POSE[b.dataset.pose], el: b, p: 0 }; }); };
  const user = { az: 0, apart: 0, view: 'house', sunny: false }, pointer = { x: 0, y: 0 }; let px = 0, py = 0;
  function target() {
    const y = scrollY, n = centres.length; let i = 0; while (i < n - 1 && y > (centres[i].b + centres[i + 1].a) / 2) i++;
    for (const q of centres) q.p = clamp((y - q.a) / Math.max(1, q.b - q.a));
    let A = centres[i], B = A, t = 0; if (y > A.b && i < n - 1) { B = centres[i + 1]; t = (y - A.b) / (B.a - A.b); } else if (y < A.a && i > 0) { B = A; A = centres[i - 1]; t = (y - A.b) / (B.a - A.b); }
    held = clamp(t); ease1 = mix(EASE.get(A.pose), EASE.get(B.pose), ss(0, .45, held)); t = calm.matches ? (t < .5 ? 0 : 1) : ss(0, 1, t); const e = calm.matches ? 1 : ss(.02, .92, A.p), f = calm.matches ? 1 : 0;
    for (const k of K) goal[k] = A === B ? mix(A.pose[0][k], A.pose[1][k], e) : mix(calm.matches ? A.pose[1][k] : mix(A.pose[0][k], A.pose[1][k], e), mix(B.pose[0][k], B.pose[1][k], f), t);
    const has = (q) => (A.pose === q ? 1 - (A === B ? 0 : t) : 0) + (B.pose === q && A !== B ? t : 0), w = has(POSE.yours), h = has(POSE.hero);
    if (w > 0) { const V = VIEW[user.view], q = user.apart;
      if (V) for (const k of K) goal[k] = mix(goal[k], k === 'sx' ? .15 : k === 'up' ? 0 : k === 'ring' ? 0 : k === 'dist' ? mix(V[0][k], V[1][k], q) * 1.12 : mix(V[0][k], V[1][k], q), w);
      else { const u = q * w; goal.burst = Math.max(goal.burst, ss(.05, 1, u)); goal.dist = mix(goal.dist, 214, ss(0, .8, u)); goal.ty = mix(goal.ty, 15, u); goal.el = mix(goal.el, 15, u); goal.ring *= 1 - ss(.05, .4, u); } }
    if (user.sunny) { const k = Math.max(w, h, 0); goal.night *= 1 - k; goal.lamps *= 1 - k; goal.sunny = k; }
    goal.az += user.az * Math.max(w, h); chapter = i + (B === A ? 0 : A === centres[i] ? t : t - 1); return i;
  }
  const STOPS = [...CARS.map((c) => ({ tx: c.x, ty: GY + .72, tz: c.z, az: c.x < 0 ? 43 : 137, dist: 8.2, el: 7 })), { tx: SPOT[0], ty: SPOT[1] + .1, tz: SPOT[2] - 1, az: 62, dist: 17.5, el: -5 }];
  const plateEl = $('#car-name'); let plated = -1; const plate = (n) => { if (n === plated || !plateEl) return; plated = n; plateEl.classList.toggle('in', n >= 0); if (n >= 0) { plateEl.textContent = CARS[n]?.name || 'Bell 429'; rise(plateEl, { y: 18, time: .7 }); } };
  let c = 0; const rooms = beats.map((b) => ROOMS[b.dataset.room]);
  const lerp3 = (u, a, b, f) => u.set(mix(a[0], b[0], f), mix(a[1], b[1], f), mix(a[2], b[2], f)); let tone = '';
  function paintRooms(k) {
    c += (chapter - c) * k; if (Math.abs(chapter - c) < .0004) c = chapter; const a = clamp(Math.floor(c), 0, rooms.length - 1), b = Math.min(a + 1, rooms.length - 1), f = c - a, A = rooms[a], B = rooms[b];
    U.uWipe.value = f; U.uBgA.value.fromArray(A.bg); U.uBgB.value.fromArray(B.bg); U.uGlA.value.fromArray(A.glow); U.uGlB.value.fromArray(B.glow);
    lerp3(U.uSky.value, A.sky, B.sky, f); lerp3(U.uSunCol.value, A.sun, B.sun, f); lerp3(U.uBounce.value, A.bounce, B.bounce, f); U.uShade.value = mix(A.shade, B.shade, f); U.uExpo.value = mix(A.expo, B.expo, f);
    const n = cur.sunny; if (n > .001) { for (const [q, m] of [[U.uSky, SUN.sky], [U.uSunCol, SUN.sun], [U.uBounce, SUN.bounce]]) q.value.lerp(V0.fromArray(m), n); U.uExpo.value = mix(U.uExpo.value, SUN.expo, n); }
    const now = (f > .5 ? B : A).tone; if (now !== tone) html.dataset.tone = tone = now;
  }
  const paintGoal = new T.Vector3(...PAINTS[0].rgb); document.addEventListener('paint', (e) => paintGoal.fromArray(e.detail.rgb));
  const credit = $('.credit'), sweep = () => { if (!calm.matches && credit.animate) credit.animate([{ transform: 'translateX(-100%)' }, { transform: 'translateX(300vw)' }], { duration: 3200, easing: 'cubic-bezier(.45, 0, .3, 1)', pseudoElement: '::after' }); };
  const links = $$('.links a[data-to]'), glide = $('.links .glide'); let active = -1, live = -1;
  function nav(i) {
    const id = beats[i].dataset.nav || beats[i].id, l = links.findIndex((a) => a.dataset.to === id); if (l !== active) { active = l; links.forEach((a, j) => j === l ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')); const a = links[l]; if (a && glide) glide.style.transform = `translateX(${a.offsetLeft}px) scaleX(${a.offsetWidth / 100})`; if (glide) glide.style.opacity = a ? 1 : 0; }
    const y = scrollY, h = innerHeight, q = centres[i], on = y > q.a - h * .22 && y < q.b + h * .16 || i === centres.length - 1 && y > q.a - h * .22 ? i : -1; if (on !== live) { live = on; if (on >= 0) sweep(); beats.forEach((b, j) => b.classList.toggle('on', j === on)); }
  }

  // ---- labels in two tidy columns, each tied to its moving part by a line
  const v3 = new T.Vector3(), dims = $$('[data-dim]').map((el) => ({ el, a: el.dataset.a.split(',').map(Number), b: el.dataset.b.split(',').map(Number) })), dimBox = $('.dims'), put2 = (el, k, v) => { if (el['_' + k] !== v) { el['_' + k] = v; el.style[k] = v; } };
  const groups = $$('.tags[data-g]').map((el) => ({ el, key: el.dataset.g, w: +el.dataset.w, items: $$('b', el).map((b) => ({ ox: -1e5, oy: 0, oz: 0, ow: 0, b, line: $('i', b), part: P[b.dataset.tag] || H, at: b.dataset.at.split(',').map(Number), side: b.dataset.side === 'l' ? -1 : 1, small: 'm' in b.dataset })) }));
  const proj = (x, y, z, g) => { v3.set(x, y, z); if (g) g.localToWorld(v3); v3.project(cam); return [(v3.x * .5 + .5) * innerWidth, (-v3.y * .5 + .5) * innerHeight]; };
  const shows = { ground: (v) => ss(.7, .97, v.dig), dome: (v) => ss(.93, 1, v.mn) * ss(.93, 1, v.dome) * (v.stu < .02 && v.burst < .02 && v.inn < .02 ? 1 : 0), wall: (v) => ss(.7, .97, v.wallx) * ss(.8, 1, v.wall), window: (v) => ss(.7, .97, v.winx) * ss(.8, 1, v.win), rooms: (v) => ss(.8, .98, v.lids), room: (v) => ss(.85, .99, v.furn) * ss(.85, 1, v.roomy), all: (v) => ss(.8, .98, v.burst), ...Object.fromEntries(['t1', 't2', 't3', 't4', 't5', 't6'].map((k, i) => [k, (v) => ss(.97, 1, v.inn) * (1 - ss(.03, .10, Math.abs(v.tour - i - 1)))])) };
  function pins(v) {
    const W = innerWidth, H = innerHeight, tall = W < H * .95, u = Math.min(W, H * 1.7), cx = W * (.5 + (tall ? 0 : v.sx)), here = beats[clamp(Math.round(c), 0, beats.length - 1)].dataset.pose;
    for (const g of groups) { const a = g.key === 'dome' && here !== 'dome' ? 0 : shows[g.key](v); put2(g.el, 'opacity', a.toFixed(2)); put2(g.el, 'display', a > .01 ? 'block' : 'none'); if (a <= .01) continue;
      const col = tall ? W * .5 - 14 : u * g.w * (v.sx > .05 ? (g.key === 'all' ? .64 : .74) : 1), list = g.items.filter((q) => { const show = !tall || q.small; put2(q.b, 'display', show ? '' : 'none'); return show; });
      for (const q of list) [q.x, q.y] = proj(...q.at, q.part);
      for (const side of [-1, 1]) { const L = list.filter((q) => q.side === side).sort((m, n) => m.y - n.y), hi = tall ? 150 : H * .27; let low = tall ? H * .62 : H * .80, prev = -1e9; const gap = Math.max(26, Math.min(40, (low - hi) / Math.max(1, L.length - 1))); for (const q of L) { q.ly = Math.max(q.y, prev + gap, hi); prev = q.ly; } for (const q of [...L].reverse()) { q.ly = Math.min(q.ly, low); low = q.ly - gap; }
        for (const q of L) { const lx = cx + side * col, ly = q.ly, dx = q.x - lx, dy = q.y - ly; if (Math.abs(lx - q.ox) + Math.abs(ly - q.oy) + Math.abs(q.x - q.oz) + Math.abs(q.y - q.ow) < .5) continue; q.ox = lx; q.oy = ly; q.oz = q.x; q.ow = q.y;      // repainting a label for less than half a dot is work nobody sees
          q.b.style.transform = `translate(${lx}px,${ly}px)`; q.line.style.width = Math.hypot(dx, dy) + 'px'; q.line.style.transform = `rotate(${Math.atan2(dy, dx)}rad)`; } } }
    const ld = here === 'whole' ? 1 - ss(.5, 6, Math.abs(v.az - 90) + Math.abs(v.dist - 152) * .3) : 0; put2(dimBox, 'opacity', ld.toFixed(2));
    if (ld > .01) for (const d of dims) { const [x0, y0] = proj(...d.a, house.H), [x1, y1] = proj(...d.b, house.H); d.el.style.transform = `translate(${x0}px,${y0}px) rotate(${Math.atan2(y1 - y0, x1 - x0)}rad)`; d.el.style.width = Math.hypot(x1 - x0, y1 - y0) + 'px'; }
  }
  // style writes stay on the smallest element that needs them, and only when the value moved
  const mark = $('.mark'), ringBox = $('.ring-ui'), wrote = {}, put = (n, el, v) => { if (el && wrote[n] !== v) el.style.setProperty(n, wrote[n] = v); };
  const turners = $$('.turn'); function ringUi(v) { const a = v.ring; put('--ring', ringBox, a.toFixed(2)); if (a < .02) return; const tall = innerWidth < innerHeight * .95; turners.forEach((el) => { const an = (v.az + px * 3 + (el.dataset.d === '-1' ? 1 : -1) * (tall ? 20 : 11)) * PI / 180, [x, y] = proj(Math.cos(an) * 36, GY, Math.sin(an) * 36); el.style.transform = `translate(${x}px,${Math.min(y, tall ? innerHeight * .415 : innerHeight - 66)}px) translate(-50%,-50%)`; }); }

  // the size of the picture follows the speed of this computer. The graphics chip reports how long it was busy; when frames start to slip
  // the picture gets a touch smaller, and it grows back as soon as there is room. The page's own text is never affected
  const screen = makeScreen(renderer); const native = dpr, gl = renderer.getContext(), clock = gl.getExtension('EXT_disjoint_timer_query_webgl2'); let k0 = 1, sig = 0, quiet = 0, idle = false, odd = 0, rest = 0, level = weak ? 1 : 0;
  const size = (v) => { k0 = clamp(v, least, 1.28); }, now0 = () => clamp(k0 * ease1, least, 1);
  let cap = 1.28, capAt = 0, ask = null, asking = false, nth = 0, chip = 0, ema = 16, hard = 0, since = 0;
  let kind = 0; const took = [0, 0], askChip = (k) => { if (!clock || ask || ++nth % 3) return; kind = k; ask = gl.createQuery(); gl.beginQuery(clock.TIME_ELAPSED_EXT, ask); asking = true; }, doneChip = () => { if (asking) { gl.endQuery(clock.TIME_ELAPSED_EXT); asking = false; } };
  const readChip = () => { if (!ask || asking || !gl.getQueryParameter(ask, gl.QUERY_RESULT_AVAILABLE)) return; const ms = gl.getQueryParameter(ask, gl.QUERY_RESULT) / 1e6; gl.deleteQuery(ask); ask = null; if (ms > .2 && ms < 200) { took[kind] = took[kind] ? took[kind] + (ms - took[kind]) * .35 : ms; chip = half && took[1] ? (took[0] + took[1]) / 2 : took[0]; } window.__chip = chip; window.__took = took; window.__half = half; };
  function tune(now, moving) {
    if (now - since < 200) return; const slips = ema > 18.4, busy = slips && (!clock || chip > 10);      // the chip clocks itself down when it has little to do, so only frames that really come late count
    if (slips && !busy) { if (++hard > 5 && level < 2) { hard = 0; level++; } return; }      // the processor is what is short of time: less work, same sharpness
    if (busy && !half && now0() * native < 1.12) { since = now; half = true; chip = took[0] / 2 + 2; ema = 16; return; }      // rather every other picture than a coarse one
    if (half && now0() > .99 && took[0] < 9.5 && now - since > 3000) { since = now; half = false; }
    if (busy) { since = now; if (now0() > least + .005) { const f = clock ? clamp(Math.sqrt(10 / chip), chip > 17 ? .70 : .84, .95) : .92; cap = k0 * .97; capAt = now; size(k0 * f); chip *= f; took[0] *= f; ema = Math.min(ema, 18); } else if (++hard > 8 && level < 2) { hard = 0; level++; } }
    else { if (now - capAt > 4000 || clock && chip < 8.5 && now - capAt > 900) cap = 1.28;      // a size that was too much a moment ago is not tried again straight away
      if (k0 * 1.05 < cap && now0() < 1 && moving > .004 && ema < 17.4 && now - since > 260 && (clock ? chip < 13 : now - since > 3000)) { since = now; const f = clock ? clamp(Math.sqrt(11.5 / chip), 1.03, 1.10) : 1.05; size(k0 * f); chip *= f; took[0] *= f; } }
  }
  // the opening film: down from the clouds over the lamps of the town, past the last roofs, to the gate of the palace
  const FLY = 9500, SKY = [[250, 470, 830], [150, 330, 610], [20, 165, 372], [-46, 52, 196]], EYE = [[70, 0, 470], [30, 0, 300], [4, 2, 110], [0, 8, 10]], curve = (l, end, u, out) => { const p = [...l, end], n = p.length - 1, x = Math.min(u, .9999) * n, i = Math.floor(x), t = x - i, at = (k) => p[Math.max(0, Math.min(n, k))], a = at(i - 1), b = at(i), c2 = at(i + 1), d = at(i + 2); return out.set(...[0, 1, 2].map((k) => .5 * (2 * b[k] + (c2[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c2[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c2[k] + d[k]) * t * t * t))); };
  const look = new T.Vector3(), v4 = new T.Vector3(); let half = false, turned2 = false, beats2 = 0, still4 = false, rested = true, last = performance.now(), born = last, frames = 0, shown = false, hid = false, sharp = 0, shownDeep = scrollY > innerHeight * .5;
  // standing still: eight pictures a hair's breadth apart are averaged into one with perfectly smooth edges and shadows, then the chip rests
  let shift = [0, 0]; const HAIR = [[0, 0], [.25, -.375], [-.375, .125], [.125, .375], [-.125, -.25], [.375, .25], [-.25, .4375], [.4375, -.125]];
  function refine() { if (rest < 8) { const W = innerWidth, H = innerHeight, [x, y] = HAIR[rest]; cam.setViewOffset(W, H, shift[0] + x / native, shift[1] + y / native, W, H); U.uTurn.value = rest * .39; U.uLow.value = 0; screen.begin(1); if (!rest) reflect(look); screen.begin(1); U.uRes.value.copy(screen.size); renderer.render(scene, cam); screen.gather(rest); cam.setViewOffset(W, H, ...shift, W, H); U.uTurn.value = 0; } else screen.showGathered(); rest++; }
  function frame(now) {
    requestAnimationFrame(frame); const covered = scrollY > storyEnd; if (covered !== hid) html.classList.toggle('covered', hid = covered); if (document.hidden || covered) { last = now; return; } if (idle && (level > 0 || weak) && (odd ^= 1)) return;      // only the slow floating is left: half the frames look the same and keep the computer cool
    const dt = Math.min(.05, (now - last) / 1000), raw = now - last; last = now; const t = now / 1000;
    readChip(); if (++frames > 20 && raw < 120 && !idle) ema += (raw - ema) * .1;
    if (now - born < FLY && scrollY > 90) born -= dt * 7000; const it = calm.matches || shownDeep ? 1 : window.__it ?? clamp((now - born) / FLY), i = target(), k = calm.matches ? 1 : 1 - Math.exp(-dt * (glide ? 7.5 : 5.2)); let moving = 0; for (const n of K) { const d = goal[n] - cur[n]; moving += Math.abs(d) * (n === 'dist' || n === 'az' || n === 'sa' ? .3 : 1); cur[n] += d * k; }
    const o = 1 - it, vis = { ...cur }; px += (pointer.x - px) * k * .5; py += (pointer.y - py) * k * .5; nav(i); traffic(beats[i].dataset.pose, dt); paintRooms(k); U.uPaint.value.lerp(paintGoal, k); evening(cur, dt);
    // nothing on the way anywhere: keep the last picture and let the graphics chip rest. Water keeps moving
    const afloat = cur.burst + cur.dig + cur.wallx * cur.wall + cur.winx * cur.win, wet = (cur.site > .97 && cur.sink < .1 && cur.inn < .02 && cur.burst < .3 && cur.lids < .1) || (cur.inn > .98 && (cur.tour > 4.3 && cur.tour < 5.4 || cur.tour > 6.6)) ? 1 : 0, now2 = afloat > .003 || it < 1 || N.busy || go4.on || air.on && !calm.matches || (wet && !calm.matches && level < 2 && !weak) ? 0 : Math.round(moving * 300) + Math.round(px * 400) * 1.3 + Math.round(py * 400) * 1.7 + Math.round(c * 1500) * 2.1 + Math.round(U.uPaint.value.distanceTo(paintGoal) * 500) * 4.1 + Math.round(cur.az * 50) * 5.3 + innerWidth * 7 + innerHeight * 11 + dpr + sharp;
    quiet = moving < .02 && it >= 1 ? quiet + dt : 0; const still = still4 = now2 && now2 === sig; sig = now2; if (frames > 30) tune(now, it < 1 ? 1 : moving);
    if (still) { window.__ready = true; if (rest > 8) return; if (rest === 0 && quiet < .25) return; if (rest === 0) light(cur, true); refine(); rested = true; return; } rest = 0;
    if (o > .0005) vis.ring *= ss(.8, 1, it);
    // from car to car: a halt at each one, and a wide look down the walk while they roll in
    if (vis.near > .001) { const q = clamp(vis.lot, 0, 4), a = Math.min(3, Math.floor(q)), f = ss(.26, .74, q - a), A = STOPS[a], B = STOPS[a + 1], w = vis.near, far4 = go4.at < 90 ? 1 - ss(.50, 1.3, go4.at / DRIVE) : 0, to = (k, wide, more = 0) => mix(vis[k], mix(mix(A[k], B[k], f) + more, wide, far4), w); vis.tx = to('tx', 0); vis.ty = to('ty', GY + 4.1); vis.tz = to('tz', 46); vis.az = to('az', 85); vis.dist = to('dist', 24, 1.6 * Math.sin(f * PI)); vis.el = to('el', 5.5); plate(w > .6 && live === i ? Math.round(q) : -1); } else plate(-1);
    html.classList.toggle('flying', it < .72); if (it > .72 && !shown) { shown = true; html.classList.add('lit'); }
    const tall = innerWidth < innerHeight * .95, az = (vis.az + px * 2.4) * PI / 180, el = (vis.el + py * .8) * PI / 180, fit = tall ? clamp(1.10 / cam.aspect, 1, 2.4) * vis.tallfit : clamp(1.76 / cam.aspect, 1, 1.6), tele = Math.tan(vis.fov * PI / 360), far2 = tall && vis.fov > 32 ? Math.max(tele, .66) : tele, D = vis.dist * fit * tele / far2;
    idle = quiet > .4 && !N.busy && !go4.on && (afloat > .003 || wet) && Math.abs(pointer.x - px) + Math.abs(pointer.y - py) < .02;
    U.uTime.value = t % 1000; const W2 = innerWidth, H2 = innerHeight; cam.position.set(vis.tx + Math.cos(az) * Math.cos(el) * D, Math.max(GY + .9, vis.ty + Math.sin(el) * D), vis.tz + Math.sin(az) * Math.cos(el) * D); look.set(vis.tx, vis.ty, vis.tz); cam.near = Math.max(.6, Math.min(D - 90, D * .35, 5)); cam.far = D + 900; let fov = Math.atan(far2) * 360 / PI, w = 0;
    // stepping in: the camera leaves its circle around the palace and follows the walk
    if (vis.inn > .001) { w = 1 - Math.pow(1 - vis.inn, 2.6); const q = walk(vis.tour), wide = clamp(2 * Math.atan(Math.tan(.70) / cam.aspect) * 180 / PI, 46, 78); if (px || py) { const f = Math.atan2(q[5] - q[2], q[3] - q[0]) + px * .07, l = Math.hypot(q[5] - q[2], q[3] - q[0]); q[3] = q[0] + Math.cos(f) * l; q[5] = q[2] + Math.sin(f) * l; q[4] -= py * .10; } v4.set(q[0], q[1], q[2]); cam.position.lerp(v4, w); v4.set(q[3], q[4], q[5]); look.lerp(v4, w); fov = mix(fov, wide, w); cam.near = .07 + (1 - w) * 7; cam.far = 900; }
    if (o > .0005) { const u = it * it * (3 - 2 * it) * .55 + it * .45, e = 1 - Math.pow(1 - u, 1.35); v4.copy(cam.position); curve(SKY, v4.toArray(), e, cam.position); v4.copy(look); curve(EYE, v4.toArray(), Math.min(1, e * 1.06), look); fov = mix(fov, 50, ss(0, .5, o)); cam.near = mix(cam.near, 8, ss(0, .3, o)); }
    cam.far = 7000; for (const q of ahead) q.visible = w > .5 || vis.lids > .3 || R1(vis); U.uFogA.value = mix(mix(Math.max(110, D * .86), 40, w), 1150, ss(0, .6, o)); U.uIn.value = w * (vis.tour > 6.4 ? 0 : 1); cam.fov = fov; cam.lookAt(look); if (tall) shift = [0, H2 * mix(.05 + vis.up + 1.35 * vis.sx * (vis.sx > .05 ? 1 : 0), .02, w)]; else shift = [-vis.sx * W2 * (1 - w), H2 * vis.up * (1 - w)]; cam.setViewOffset(W2, H2, ...shift, W2, H2); cam.updateMatrixWorld();
    // a tired chip draws the whole scene for every other picture only; the one in between is the last one, turned along with the camera
    screen.from(cam); const between = half && !turned2 && !rested && screen.can && Math.max(screen.moved(look), screen.moved(v4.copy(look).lerp(cam.position, .6))) < innerWidth * native * .02 && packs.leap(cam.position) * cam.projectionMatrix.elements[5] * innerHeight * native * .25 < 7; window.__turned = turned2 = between;
    if (!between) pose(vis, t);
    if (between) { if (!idle) askChip(1); screen.turn(packs.ways, packs.movers, .5); doneChip(); pins(vis); ringUi(vis); return; } beats2++;
    U.uLow.value = level > 0 && !idle ? 1 : 0; U.uRing.value = vis.ring; U.uRingAz.value = az; halo.visible = U.uHalo.value > .02;
    house.root.updateMatrixWorld(true); packs.sync(); if (!idle) askChip(0); light(vis, true, rested); rested = false;
    if (level < 1 || frames % 2) pins(vis); ringUi(vis); const kk = now0(); window.__dpr = +(native * kk).toFixed(2); screen.begin(kk); if (it < .45) U.uRefl.value = 0; else reflect(look, !(beats2 & 1)); screen.begin(kk); U.uRes.value.copy(screen.size); cam.userData.tall = screen.size.y; screen.from(cam); { const [x, y] = screen.aside(); cam.setViewOffset(W2, H2, shift[0] + x * W2 / screen.size.x, shift[1] + y * H2 / screen.size.y, W2, H2); renderer.render(scene, cam); cam.setViewOffset(W2, H2, ...shift, W2, H2); } screen.show(packs.ways, packs.movers); doneChip();
    put('--apart', mark, (Math.round(Math.max(vis.burst, vis.lids * .7, vis.sink * .6) * 40) / 40).toFixed(3));
    if (frames > 3 && it === 1 && moving < .3) window.__ready = true; if (frames > 12 && !lite && !sharp) { sharp = 1; store.sharp(() => still4).then(() => { sharp = 2; window.__sharp = true; }).catch(() => {}); }
  }
  const R1 = (v) => v.roomy > .3;
  $$('[data-fly]').forEach((b) => b.addEventListener('click', () => { toTop(); if (calm.matches) return; shownDeep = false; Object.assign(cur, POSE.hero[0]); born = performance.now(); last = born; }));
  // ---- turn it, open it, look closer, switch the lights on
  const apart = $('#apart'), out = $('#apart-out'); let drag = null; const spinTo = (a) => { user.az = a; };
  const say = () => { const v = +apart.value; out.textContent = !v ? 'Whole' : v === 100 ? 'Fully apart' : v + '% apart'; }; apart.addEventListener('input', () => { user.apart = apart.value / 100; say(); });
  const moods = $$('input[data-mood]'); moods.forEach((m) => m.addEventListener('change', () => { user.sunny = m.checked; moods.forEach((q) => { q.checked = m.checked; }); }));
  $$('input[name=view]').forEach((r) => r.addEventListener('change', () => { user.view = r.value; spinTo(0); const to = /house|room/.test(r.value) ? 0 : 100; apart.value = to; user.apart = to / 100; say(); }));
  for (const pad of $$('.pad')) { pad.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, az: user.az }; pad.setPointerCapture(e.pointerId); }); pad.addEventListener('pointermove', (e) => { if (drag) spinTo(drag.az - (e.clientX - drag.x) * .32); }); for (const n of ['pointerup', 'pointercancel']) pad.addEventListener(n, () => { drag = null; }); }
  turners.forEach((b) => b.addEventListener('click', () => spinTo(user.az + 45 * b.dataset.d)));
  if (matchMedia('(pointer: fine)').matches && !calm.matches) addEventListener('pointermove', (e) => { pointer.x = e.clientX / innerWidth * 2 - 1; pointer.y = e.clientY / innerHeight * 2 - 1; }, { passive: true });
  addEventListener('resize', () => { measure(); active = -2; sig = 0; }); measure(); document.fonts?.ready.then(() => { active = -2; measure(); });
  target(); Object.assign(cur, goal); c = chapter; canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); html.classList.add('no-gl'); });
  // compile, send every part to the graphics card and time the real scene, so nothing stutters the first time it is reached
  await firstPics; progress(.86); const sync = () => { const one = new Uint8Array(4); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, one); }; paintRooms(1); cam.position.set(50, 12, 90); cam.lookAt(0, 8, 0); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  const time = (v, times = 1) => { pose(v, 0); house.root.updateMatrixWorld(true); packs.sync(); let ms = 1e9; for (let i = 0; i < times; i++) { sync(); const a = performance.now(); light(v, true, true); screen.begin(1); U.uRes.value.copy(screen.size); renderer.render(scene, cam); sync(); ms = Math.min(ms, performance.now() - a); } screen.show(packs.ways, 0); return ms; };
  const all = { ...base, wall: 1, win: 1, dig: .1 }; const ready = []; for (const l of [1, 0]) { pose({ ...all, lids: l * .5 }, 0); house.root.updateMatrixWorld(true); packs.sync(); halo.visible = true; ahead.forEach((q) => { q.visible = true; }); if (l) ready.push(...screen.warm()); ready.push(renderer.compileAsync(scene, cam), renderer.compileAsync(dark, sunCam)); progress(l ? .88 : .90); }
  let part = 0; for (const q of ready) q.then(() => progress(.90 + .02 * ++part), () => {}); await Promise.race([Promise.all(ready), new Promise((r) => setTimeout(r, 15000))]).catch(() => {}); const breath = () => new Promise((r) => setTimeout(r));
  time({ ...all, lids: .5 }); await breath(); time({ ...INDOORS, inn: .5, tour: 3 }); await breath(); time(all); await breath(); { const ms = Math.max(time(POSE.hero[0], 2) * 1.2, time(POSE.apart[1], 2) * .9); window.__ms = ms; half = ms > 17; { const room = half ? 27 : 17; size(ms > room ? Math.sqrt(room / ms) : 1); } if (ms > 40) level = Math.max(level, 1); screen.gather(0); } progress(1);
  // draw the choice panel and the labels once, all but invisible, while loading: its first real appearance is then cheap
  const warm = document.createElement('form'), copy = $('.panel').cloneNode(true); warm.className = 'warm'; warm.inert = true; warm.setAttribute('aria-hidden', 'true'); copy.querySelectorAll('[id]').forEach((e) => e.removeAttribute('id')); warm.append(copy); for (const g of $$('.tags')) { const q = g.cloneNode(true); q.style.cssText = 'opacity:1;display:block'; [...q.children].forEach((b, i) => { b.style.transform = `translate(${120 + i * 60}px,${120 + i * 34}px)`; const l = $('i', b); l.style.width = '190px'; l.style.transform = `rotate(${.2 + i * .13}rad)`; }); warm.append(q); } document.body.append(warm);
  await new Promise((r) => { setTimeout(r, 400); requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r))); }); warm.remove();
  if (window.__probe) window.__probe({ T, U, P, cam, scene, renderer, pose, cur, goal, base, POSE });
  requestAnimationFrame((n) => { last = born = n; html.classList.add('gl'); dispatchEvent(new Event('resize')); frame(n); });
}
setupPage({ PAINTS });
if (renderer) start().catch((e) => { console.error(e); html.classList.add('no-gl'); window.__ready = true; });
// while the site is being worked on at this computer, an open tab notices a newer build and refreshes itself; a published site never does this
if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) { const mine = [...document.scripts].map((q) => q.src).find((q) => /main/.test(q))?.split('/').pop(), look = () => { if (!document.hidden && mine) fetch(location.pathname, { cache: 'no-store' }).then((q) => q.ok ? q.text() : mine).then((h) => { if (!h.includes(mine)) location.reload(); }).catch(() => {}); }; addEventListener('focus', look); document.addEventListener('visibilitychange', look); setInterval(look, 15000); }
