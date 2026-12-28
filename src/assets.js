// Brings in everything that is not code: pictures of stone, wood and cloth, the skies, the reflections and the light worked out beforehand.
// First a light set, so the palace stands quickly; the sharp set follows quietly once everything runs.
import * as T from 'three';
import { squeezer } from './squeeze.js';
const BASE = 'palace/', get = async (u, kind = 'arrayBuffer') => { const r = await fetch(BASE + u); if (!r.ok) throw new Error(u + ' ' + r.status); return r[kind](); };
const opt = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }, small = (b, w, h) => (w ? createImageBitmap(b, { ...opt, resizeWidth: w, resizeHeight: h, resizeQuality: 'high' }) : createImageBitmap(b, opt));
async function unzip(buf) { const h = new Uint8Array(buf, 0, 2); if (h[0] !== 31 || h[1] !== 139) return buf; return new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); }
export function loader(renderer, tick = () => {}) {
  const gl = renderer.getContext(), aniso = gl.getExtension('EXT_texture_filter_anisotropic'); let done = 0;
  const parts = {}, step = (n) => (v) => { done += n; tick(done); return v; };
  parts.man = get('set.json', 'json').then(step(.05)); parts.house = get('mahal.bin').then(unzip).then(step(.2)); parts.lo = get('lo.bin').then(step(.3)); parts.env = get('env.bin').then(step(.1)); parts.bake = get('light.bin').then(unzip).then(step(.2)).catch(() => null); parts.sky = Promise.all(['day.webp', 'night.webp'].map((n) => get(n, 'blob'))).then(step(.15));
  const quiet = () => { for (const [k, v] of [[gl.UNPACK_FLIP_Y_WEBGL, false], [gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false], [gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE], [gl.UNPACK_ALIGNMENT, 4]]) gl.pixelStorei(k, v); };
  // our own texture behind a three.js name
  const own = (t, tex) => { const p = renderer.properties.get(t); if (p.__webglTexture && p.__webglTexture !== tex) gl.deleteTexture(p.__webglTexture); p.__webglTexture = tex; p.__webglInit = true; p.__version = t.version; renderer.state.reset(); renderer.state.unbindTexture(); return t; };
  const make = (w, h, d, fmt, levels, max = 4) => { const x = gl.createTexture(); renderer.state.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, x); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, levels, fmt, w, h, d); const s = (k, v) => gl.texParameteri(gl.TEXTURE_2D_ARRAY, k, v); s(gl.TEXTURE_MIN_FILTER, levels > 1 ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); s(gl.TEXTURE_MAG_FILTER, gl.LINEAR); s(gl.TEXTURE_WRAP_S, gl.REPEAT); s(gl.TEXTURE_WRAP_T, gl.REPEAT); if (aniso && max > 1) gl.texParameterf(gl.TEXTURE_2D_ARRAY, aniso.TEXTURE_MAX_ANISOTROPY_EXT, max); return x; };
  let press = null; const tCol = new T.DataArrayTexture(null, 4, 4, 1), tNor = new T.DataArrayTexture(null, 4, 4, 1), tEnv = new T.DataArrayTexture(null, 4, 4, 1), tSky = new T.DataArrayTexture(null, 4, 4, 1);
  // pours one set of pictures into two stacks; rest: how long to pause between pictures so nothing stutters
  async function stack(buf, off, size, from = null, calm = () => false) {
    // one small piece of work for every picture on the screen; as fast as it goes while nothing moves
    const beat = async () => { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.bindVertexArray(null); gl.disable(gl.SCISSOR_TEST); gl.pixelStorei(gl.UNPACK_SKIP_ROWS, 0); renderer.resetState(); await new Promise((r) => (calm() ? setTimeout(r, 6) : requestAnimationFrame(() => setTimeout(r)))); quiet(); renderer.state.activeTexture(gl.TEXTURE0); };
    const pour = async (pic, s, put, h = 128) => { for (let y = 0; y < s; y += h) { gl.pixelStorei(gl.UNPACK_SKIP_ROWS, y); put(y, h); await beat(); } };
    const n = (off.length - 1) / 2, lv = Math.log2(size) + 1, sq = from && press, a = make(size, size, n, sq ? sq.format : gl.SRGB8_ALPHA8, lv, 4), b = make(size / 2, size / 2, n, gl.RGBA8, lv - 1, 4); renderer.state.reset();
    const read = (i) => small(new Blob([new Uint8Array(buf, off[i], off[i + 1] - off[i])], { type: 'image/webp' }));
    if (!from) await Promise.all(Array.from({ length: n * 2 }, async (_, i) => { const pic = await read(i), s = i % 2 ? size / 2 : size; quiet(); renderer.state.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, i % 2 ? b : a); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i >> 1, s, s, 1, gl.RGBA, gl.UNSIGNED_BYTE, pic); pic.close(); renderer.state.reset(); }));
    else { const fa = gl.createFramebuffer(), fb = gl.createFramebuffer(); for (let i = 0; i < n * 2; i++) { const pic = await read(i), to = i % 2 ? b : a, src = from[i % 2], top = i % 2 ? size / 2 : size; quiet(); renderer.state.activeTexture(gl.TEXTURE0);
        if (sq && !(i % 2)) await sq.put(pic, size, a, i >> 1, pour, beat);
        else { await pour(pic, top, (y, h) => { gl.bindTexture(gl.TEXTURE_2D_ARRAY, to); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, y, i >> 1, top, h, 1, gl.RGBA, gl.UNSIGNED_BYTE, pic); });
          // the smaller steps of every picture are already on the graphics card, in the light set: they are copied over
          gl.disable(gl.SCISSOR_TEST); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fa); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, fb); for (let l = 1, w = top / 2; w >= 1; l++, w /= 2) { gl.framebufferTextureLayer(gl.READ_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, src, l - 1, i >> 1); gl.framebufferTextureLayer(gl.DRAW_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, to, l, i >> 1); gl.blitFramebuffer(0, 0, w, w, 0, 0, w, w, gl.COLOR_BUFFER_BIT, gl.NEAREST); } await beat(); }
        pic.close(); } gl.deleteFramebuffer(fa); gl.deleteFramebuffer(fb); if (sq) sq.end(); renderer.resetState(); return [a, b]; }
    renderer.state.activeTexture(gl.TEXTURE0); for (const x of [a, b]) { gl.bindTexture(gl.TEXTURE_2D_ARRAY, x); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); } renderer.state.reset(); return [a, b];
  }
  return {
    parts, tCol, tNor, tEnv, tSky,
    async first(lite) {
      if (!lite) { press = squeezer(gl); renderer.resetState(); }
      const [man, lo, env, sky] = await Promise.all([parts.man, parts.lo, parts.env, parts.sky]); const [a, b] = await stack(lo, man.lo, 512); own(tCol, a); own(tNor, b);
      // reflections: four places, seven steps from sharp to blurred
      quiet(); const e = make(256, 128, 4, gl.RGB9_E5, 7, 1); let o = 0; for (let l = 0; l < 7; l++) { const w = 256 >> l, h = 128 >> l; gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, l, 0, 0, 0, w, h, 4, gl.RGB, gl.UNSIGNED_INT_5_9_9_9_REV, new Uint32Array(env, o, w * h * 4)); o += w * h * 16; } gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); own(tEnv, e);
      const W = lite ? 2048 : 4096, H = lite ? 536 : 1072, pics = await Promise.all(sky.map((q) => small(q, W, H))); quiet(); const s = make(W, H, 2, gl.RGBA8, 1, 1); pics.forEach((p, i) => { gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, W, H, 1, gl.RGBA, gl.UNSIGNED_BYTE, p); p.close(); }); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); own(tSky, s); step(.0)(); return man;
    },
    async sharp(calm) { const man = await parts.man, buf = await get('hi.bin'); if (press && !press.ok()) press = null; const [a, b] = await stack(buf, man.hi, 1024, [tCol, tNor].map((t) => renderer.properties.get(t).__webglTexture), calm); own(tCol, a); own(tNor, b); },
  };
}
// the light in the rooms: a grid of small lamps' worth of answers, worked out once on a computer that had time
export function lightGrid(buf) {
  const none = !buf, h = none ? new Float32Array([0, 0, 0, 1, 1, 1, 1, 1]) : new Float32Array(buf, 0, 8), nx = none ? 1 : h[4], ny = none ? 1 : h[5], nz = none ? 1 : h[6], n = nx * ny * nz, a = none ? new Uint32Array(1) : new Uint32Array(buf, 32, n), b = none ? new Uint8Array([128, 128, 128, 0]) : new Uint8Array(buf, 32 + n * 4, n * 4);
  const A = new T.Data3DTexture(a, nx, ny, nz), B = new T.Data3DTexture(b, nx, ny, nz); A.format = T.RGBFormat; A.type = T.UnsignedInt5999Type; A.internalFormat = 'RGB9_E5'; B.format = T.RGBAFormat; for (const t of [A, B]) { t.minFilter = t.magFilter = T.LinearFilter; t.unpackAlignment = 4; t.needsUpdate = true; } return { A, B, lo: new T.Vector3(h[0], h[1], h[2]), size: new T.Vector3(1 / (nx * h[3]), 1 / (ny * h[3]), 1 / (nz * h[3])), on: none ? 0 : 1 };
}
