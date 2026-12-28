// The helicopter that comes in over the trees while the cars roll up, and then holds still above the middle of the pool.
// Body, main rotor and tail rotor are separate, so both rotors turn. Its lamps are drawn here too.
import * as T from 'three';
import { SET } from './props.js';
import { M } from './finish.js';
import { GY } from './garden.js';
import { ball } from './geo.js';
import { ADD } from './shader.js';
export const ARRIVE = 5.4, LEAVE = 3.4, SPOT = [0, GY + 5.7, 46.5], TURN = .62;
const FIX = { paint: 'carK', trim: 'carG', glass: 'carglass', steel: 'chrome', tip: 'gold', red: 'brakeR' }, LAMP = [0, -.86, 2.05];
const dress = (name, fix) => (SET.list[name]?.parts || []).map((p) => { const g = new T.BufferGeometry(), at = (k, a, n) => g.setAttribute(k, new T.BufferAttribute(a, n)); at('position', p.pos.slice(), 3); at('normal', p.nor.slice(), 3); at('uv', p.uv.slice(), 2); at('mat', new Float32Array(p.n).fill(M[fix[p.name]]), 1); at('region', new Float32Array(p.n), 1); g.setIndex(new T.BufferAttribute(p.idx.slice(), 1)); return g; });
export const hull = () => [...dress('heli', FIX), ball(.13, ...LAMP, M.headl, .7, 18), ball(.07, -.2, 2.76, -8.28, M.tail, 1, 12), ball(.08, 0, -.94, -.3, M.tail, .8, 12)];
export const rotor = () => dress('helim', { ...FIX, steel: 'rimD' }), tailRotor = () => dress('helit', { ...FIX, tip: 'chrome' });

// ---- flying: t seconds since it came into sight, out: seconds since it left again, now: the clock the rotors follow
const V = (a) => new T.Vector3(...a), IN = [V([-96, 44, -16]), V([-52, 25, 6]), V([-17, 6.5, 33]), V(SPOT)], OUT = [V(SPOT), V([9, 7, 58]), V([42, 22, 74]), V([120, 60, 66])];
const bez = (p, u, o) => { const v = 1 - u; return o.set(0, 0, 0).addScaledVector(p[0], v * v * v).addScaledVector(p[1], 3 * v * v * u).addScaledVector(p[2], 3 * v * u * u).addScaledVector(p[3], u * u * u); }, ss = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const A = new T.Vector3(), B = new T.Vector3(), UP = new T.Vector3(0, 1, 0), X = new T.Vector3(1, 0, 0), Z = new T.Vector3(0, 0, 1), q = new T.Quaternion(), D = new T.Vector3();
export function hover(t, out, now, live, body, main, tail, spot) {
  const go = out > 0, u = Math.min(1, go ? out / LEAVE : t / ARRIVE), e = go ? u * u : 1 - Math.pow(1 - u, 2.3), p = go ? OUT : IN; bez(p, e, body.position); bez(p, Math.min(1, e + .01), A); bez(p, Math.max(0, e - .01), B); A.sub(B);
  let way = Math.atan2(A.x, A.z); const set = go ? 1 - ss(0, .45, u) : ss(.62, 1, u); way += (TURN - way) * set; const calm = live * (go ? 1 - u : ss(.7, 1, u));
  // leaning forward to go, leaning back to stop, and never quite still in the air
  const lean = go ? .26 * ss(0, .35, u) : .20 * (1 - ss(.25, .62, u)) - .20 * ss(.45, .72, u) * (1 - ss(.80, 1, u)), bank = go ? -.22 * ss(.05, .3, u) * (1 - ss(.6, 1, u)) : -.16 * ss(.2, .5, u) * (1 - ss(.7, .98, u));
  body.position.x += Math.sin(now * .53) * .13 * calm; body.position.y += Math.sin(now * .91) * .12 * calm; body.position.z += Math.sin(now * .41 + 1) * .11 * calm;
  body.quaternion.setFromAxisAngle(UP, way + Math.sin(now * .37) * .025 * calm).multiply(q.setFromAxisAngle(X, lean + Math.sin(now * .7) * .010 * calm)).multiply(q.setFromAxisAngle(Z, bank + Math.sin(now * .83 + 2) * .013 * calm));
  const [hx, hy, hz] = SET.heli.hub, r = SET.heli.tail; main.position.set(hx, hy, hz).applyQuaternion(body.quaternion).add(body.position); main.quaternion.copy(body.quaternion).multiply(q.setFromAxisAngle(UP, live ? now * 13.4 : .5)); tail.position.set(...r).applyQuaternion(body.quaternion).add(body.position); tail.quaternion.copy(body.quaternion).multiply(q.setFromAxisAngle(X, live ? now * 23 : .4));
  // the search light: where it meets the water, how wide, how bright
  A.set(...LAMP).applyQuaternion(body.quaternion).add(body.position); D.set(0, -.94, .34).applyQuaternion(body.quaternion); const l = Math.max(0, (A.y - GY) / Math.max(.2, -D.y)); spot.set(A.x + D.x * l, A.z + D.z * l, .9 + l * .30, ss(30, 9, l));
}
// lamps: place on the body, colour, size, and how it blinks (0 steady, 1 beacon, 2 strobe, 3 the search light, 4 its shaft)
const LAMPS = [[LAMP, [1, .96, .88], 1.0, 3], [LAMP, [1, .96, .88], 1, 4], [[1.59, .73, -5.89], [1, .10, .06], .34, 0], [[-1.59, .73, -5.89], [.10, 1, .35], .34, 0], [[-.2, 2.80, -8.28], [1, .07, .04], .85, 1], [[0, -1.0, -.3], [1, .07, .04], .85, 1], [[1.59, .73, -6.05], [.9, .95, 1], .8, 2], [[-1.59, .73, -6.05], [.9, .95, 1], .8, 2]];
export function lampMesh(U) {
  const at = [], col = [], off = [], ix = []; LAMPS.forEach(([p, c, s, k], i) => { for (const [a, b] of k === 4 ? [[-1, 0], [1, 0], [1, 1], [-1, 1]] : [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { at.push(...p, k); col.push(...c); off.push(a, b, s); } const v = i * 4; ix.push(v, v + 1, v + 2, v, v + 2, v + 3); });
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(new Float32Array(LAMPS.length * 12), 3)); g.setAttribute('at', new T.Float32BufferAttribute(at, 4)); g.setAttribute('col', new T.Float32BufferAttribute(col, 3)); g.setAttribute('off', new T.Float32BufferAttribute(off, 3)); g.setIndex(ix);
  const m = new T.Mesh(g, new T.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, side: T.DoubleSide, ...ADD,
    vertexShader: `attribute vec4 at; attribute vec3 col,off; uniform mat4 uHeli; uniform vec4 uSpot; uniform float uTime,uLit; varying vec2 vU; varying vec3 vC; varying float vK;
void main(){ vec3 P=(uHeli*vec4(at.xyz,1.)).xyz, E=cameraPosition-P; float d=length(E), k=at.w; vU=off.xy; vK=k; vec3 V=E/d;
  if(k>3.5){ vec3 G=vec3(uSpot.x,${(GY).toFixed(2)},uSpot.y), F=G-P, s=normalize(cross(F,V)); P+=F*off.y+s*off.x*mix(.09,uSpot.z*.92,off.y); vC=col*uLit*uSpot.w*.20; gl_Position=projectionMatrix*viewMatrix*vec4(P,1.); return; }
  float b=1.; if(k>.5&&k<1.5) b=.04+pow(max(0.,sin(uTime*3.4+at.y)),10.); else if(k>1.5&&k<2.5){ float t=fract(uTime*.72); b=smoothstep(.03,.0,abs(t-.05))+smoothstep(.03,.0,abs(t-.16)); } else if(k>2.5){ vec3 F=normalize((uHeli*vec4(0.,-.94,.34,0.)).xyz); b=.30+.9*pow(max(dot(F,V),0.),3.); }
  vC=col*b*uLit; float r=off.z*max(1.,pow(d/30.,.55))*(.55+.45*min(b,1.)); vec4 p=viewMatrix*vec4(P,1.); p.xy+=off.xy*r; p.z+=.25; gl_Position=projectionMatrix*p; }`,
    fragmentShader: `precision highp float; varying vec2 vU; varying vec3 vC; varying float vK; void main(){ float g; if(vK>3.5) g=pow(1.-vU.y*.82,1.6)*smoothstep(0.,.03,vU.y)*smoothstep(1.,.86,vU.y)*exp(-vU.x*vU.x*3.2)*smoothstep(1.,.75,abs(vU.x)); else { float d=length(vU), m=max(0.,1.-d); g=pow(m,3.)*.5+exp(-d*d*90.)*1.5; } gl_FragColor=vec4(vC*g,1.); }` }));
  m.frustumCulled = false; m.renderOrder = 9; m.visible = false; return m;
}
