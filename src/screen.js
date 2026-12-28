// The scene is drawn into a picture of its own, a little smaller than the screen if the computer is short of time, and every frame a
// fraction of a dot aside. Here those pictures are put back together at the full size of the screen: each new one adds detail to what
// is already known, moved along with the camera. So edges are smooth, fine patterns stay sharp, and only part of the dots are worked out anew.
import * as T from 'three';

const vert = `varying vec2 vU; void main(){ vU=uv; gl_Position=vec4(position.xy,0.,1.); }`;
// the past, read through a smooth curve so it does not get softer every time it is moved
const CURVE = `vec3 past(sampler2D t, vec2 p, vec2 px){ vec2 s=p/px-.5, f=fract(s), o=(floor(s)+.5)*px, w0=f*(-.5+f*(1.-.5*f)), w1=1.+f*f*(-2.5+1.5*f), w2=f*(.5+f*(2.-1.5*f)), w3=f*f*(-.5+.5*f), w12=w1+w2, o0=o-px, o3=o+2.*px, o12=o+px*w2/w12;
  vec3 q=textureLod(t,vec2(o12.x,o0.y),0.).rgb*w12.x*w0.y+textureLod(t,vec2(o0.x,o12.y),0.).rgb*w0.x*w12.y+textureLod(t,o12,0.).rgb*w12.x*w12.y+textureLod(t,vec2(o3.x,o12.y),0.).rgb*w3.x*w12.y+textureLod(t,vec2(o12.x,o3.y),0.).rgb*w12.x*w3.y; return max(q/(w12.x*w0.y+w0.x*w12.y+w12.x*w12.y+w3.x*w12.y+w12.x*w3.y),0.); }`;
const joinFrag = /* glsl */`
precision highp float; precision highp int; varying vec2 vU; uniform sampler2D tIn,tPast; uniform highp sampler2D tDepth; uniform vec2 uSize,uPx,uJit; uniform mat4 uBack; uniform highp sampler2D tWays; uniform float uKeep,uTight;
${CURVE}
void main(){
  vec2 S=vU*uSize-uJit; ivec2 c=ivec2(floor(S)), hi=ivec2(uSize)-1; vec3 sum=vec3(0.), m1=vec3(0.), m2=vec3(0.), lo=vec3(9.), up=vec3(-9.); float W=0., best=0.;
  for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ ivec2 q=clamp(c+ivec2(i,j),ivec2(0),hi); vec4 t=texelFetch(tIn,q,0); vec2 d=vec2(c+ivec2(i,j))+.5-S; float w=exp(-dot(d,d)*uTight); sum+=t.rgb*w; W+=w; m1+=t.rgb; m2+=t.rgb*t.rgb; lo=min(lo,t.rgb); up=max(up,t.rgb); best=max(best,w); }
  vec3 now=clamp(sum/W,lo,up); if(uKeep<.001){ gl_FragColor=vec4(now,1.); return; }
  // the nearest thing around this dot decides how it moved, so the outline travels with the object
  ivec2 at=clamp(c,ivec2(0),hi); float z=texelFetch(tDepth,at,0).r; for(int i=0;i<4;i++){ ivec2 q=clamp(c+ivec2(i==0?1:i==1?-1:0,i==2?1:i==3?-1:0),ivec2(0),hi); float d=texelFetch(tDepth,q,0).r; if(d<z){ z=d; at=q; } }
  int id=int((1.-texelFetch(tIn,at,0).a)*255.+.5); mat4 back=uBack; if(id>0) back=mat4(texelFetch(tWays,ivec2(0,id),0),texelFetch(tWays,ivec2(1,id),0),texelFetch(tWays,ivec2(2,id),0),texelFetch(tWays,ivec2(3,id),0));
  vec4 b=back*vec4(vU*2.-1.,z*2.-1.,1.); vec2 p=b.xy/b.w*.5+.5; if(b.w<=0.||any(lessThan(p,vec2(0.)))||any(greaterThan(p,vec2(1.)))){ gl_FragColor=vec4(now,1.); return; }
  vec3 old=past(tPast,p,uPx); float run=length((p-vU)/uPx); vec3 mid=m1/9., dev=sqrt(max(m2/9.-mid*mid,0.)); float wide=mix(1.6,1.0,min(run*.25,1.)); old=clamp(old,max(lo-.004,mid-dev*wide),min(up+.004,mid+dev*wide));
  float a=(1.-uKeep)*(.35+1.3*best); a=max(a,min(run*.004,.06)); gl_FragColor=vec4(mix(old,now,clamp(a,0.,1.)),1.);
}`;
// the picture in between: the last one, turned to where the camera stands now. Every dot looks up how far away it was and so where it came from
// first, for every dot of the last picture: how far it has moved since, and how far away it is now
const driftFrag = /* glsl */`
precision highp float; precision highp int; uniform sampler2D tIn; uniform highp sampler2D tDepth,tWays; uniform vec2 uSize,uJit;
void main(){ ivec2 c=ivec2(gl_FragCoord.xy); vec2 p=(gl_FragCoord.xy+uJit)/uSize; int id=int((1.-texelFetch(tIn,c,0).a)*255.+.5); mat4 m=mat4(texelFetch(tWays,ivec2(0,id),0),texelFetch(tWays,ivec2(1,id),0),texelFetch(tWays,ivec2(2,id),0),texelFetch(tWays,ivec2(3,id),0));
  vec4 q=m*vec4(p*2.-1.,texelFetch(tDepth,c,0).r*2.-1.,1.); gl_FragColor=q.w<=0.?vec4(0.,0.,3e4,1.):vec4(q.xy/q.w*.5+.5-p,min(q.w,3e4),1.); }`;
const turnFrag = /* glsl */`
precision highp float; precision highp int; varying vec2 vU; uniform sampler2D tPast; uniform highp sampler2D tDrift; uniform vec2 uSize,uPx,uJit; uniform float uCrisp;
${CURVE}
// where the dot that was at p stands now; z: how far away it is
vec2 now(vec2 p, out float z){ vec3 d=texelFetch(tDrift,clamp(ivec2(floor(p*uSize-uJit)),ivec2(0),ivec2(uSize)-1),0).xyz; z=d.z; return p+d.xy; }
float sq(vec2 v){ v/=uPx; return dot(v,v); }
void main(){
  float z,z0,z1; vec2 own=vU-now(vU,z), v0=own, v1=own, p; z0=z1=z; float odd=0.; for(int i=0;i<8;i++){ float r=(i<4?7.:22.); vec2 q=clamp(vU+vec2((i&1)==0?r:-r,(i&2)==0?r:-r)*(i<4?vec2(1.):((i&1)==((i>>1)&1)?vec2(1.,0.):vec2(0.,1.)))*uPx,vec2(0.),vec2(1.)), v=q-now(q,z); if(z<z0){ z0=z; v0=v; } if(z>z1){ z1=z; v1=v; } odd=max(odd,sq(v-own)); }
  // everything around here moves alike: nearly every dot of the screen
  if(odd<.5){ p=vU+own; p+=vU-now(p,z); }
  else {
    // at the outline of something that moves: the nearest, the farthest and the one that was here before are asked, and the nearest that really lands here wins
    p=clamp(vU+v1,vec2(0.),vec2(1.)); float best=9e4; for(int k=0;k<3;k++){ vec2 q=clamp(vU+(k==0?own:k==1?v0:v1),vec2(0.),vec2(1.)), e; for(int i=0;i<3;i++){ e=vU-now(q,z); if(i<2) q=clamp(q+e,vec2(0.),vec2(1.)); } if(sq(e)<1.6&&z<best){ best=z; p=q+e; } }
    // nobody: something has just moved away from here. What lay behind it was not seen, so the nearest bit of background next to it is taken
    if(best>8e4){ float far=0.; for(int i=0;i<16;i++){ float a=float(i)*2.399963, r=8.+float(i)*float(i)*.42; vec2 q=clamp(vU+vec2(cos(a),sin(a))*r*uPx,vec2(0.),vec2(1.)), w=now(q,z); if(z>far*1.02){ far=z; p=clamp(q+q-w,vec2(0.),vec2(1.)); } } }
    // right beside something nearer that moves differently the colours are mixed with it: step aside
    vec2 at=p-now(p,z), away=vec2(0.); float z2; for(int i=0;i<4;i++){ vec2 d=vec2((i&1)==0?1.:-1.,(i&2)==0?1.:-1.)*1.5/uSize, q=p+d, w=q-now(q,z2); if(z2<z*.998&&sq(w-at)>.4) away-=d; } p+=away*1.2;
  }
  vec3 c=past(tPast,p,uPx), n=textureLod(tPast,p+vec2(0.,uPx.y),0.).rgb, s=textureLod(tPast,p-vec2(0.,uPx.y),0.).rgb, e=textureLod(tPast,p+vec2(uPx.x,0.),0.).rgb, w=textureLod(tPast,p-vec2(uPx.x,0.),0.).rgb, lo=min(c,min(min(n,s),min(e,w))), up=max(c,max(max(n,s),max(e,w)));
  gl_FragColor=vec4(clamp(c+(c-(n+s+e+w)*.25)*uCrisp,lo,up),1.); }`;
const frag = /* glsl */`
precision highp float; varying vec2 vU; uniform sampler2D tIn; uniform vec2 uPx; uniform float uMix,uCrisp;
void main(){ vec3 c=textureLod(tIn,vU,0.).rgb; if(uMix<1.){ gl_FragColor=vec4(c,uMix); return; }
  // a touch of crispness on the way to the page, never brighter or darker than what stands next to it, so no halos
  if(uCrisp>0.){ vec3 n=textureLod(tIn,vU+vec2(0.,uPx.y),0.).rgb, s=textureLod(tIn,vU-vec2(0.,uPx.y),0.).rgb, e=textureLod(tIn,vU+vec2(uPx.x,0.),0.).rgb, w=textureLod(tIn,vU-vec2(uPx.x,0.),0.).rgb, lo=min(c,min(min(n,s),min(e,w))), hi=max(c,max(max(n,s),max(e,w))); c=clamp(c+(c-(n+s+e+w)*.25)*uCrisp,lo,hi); }
  gl_FragColor=vec4(c,1.); }`;
// where in its dot each picture looks: sixteen places that fill it evenly
const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; }, SPOTS = Array.from({ length: 16 }, (_, i) => [halton(i + 1, 2) - .5, halton(i + 1, 3) - .5]);

export function makeScreen(renderer) {
  const make = (o) => new T.WebGLRenderTarget(4, 4, { minFilter: T.LinearFilter, magFilter: T.LinearFilter, generateMipmaps: false, depthBuffer: false, ...o }), depth = new T.DepthTexture(4, 4, T.UnsignedIntType); depth.minFilter = depth.magFilter = T.NearestFilter;
  const view = make({ depthBuffer: true, depthTexture: depth }), two = [0, 1].map(() => make({ type: T.UnsignedInt2101010RevType })), sumUp = make({ type: T.HalfFloatType }), full = new T.Vector2(), size = new T.Vector2(1, 1), cam = new T.Camera(), scene = new T.Scene(), v2 = () => ({ value: new T.Vector2() });
  const mat = (fragmentShader, uniforms, o) => new T.ShaderMaterial({ vertexShader: vert, fragmentShader, uniforms, depthTest: false, depthWrite: false, ...o });
  const J = { tIn: { value: null }, tPast: { value: null }, tDepth: { value: depth }, uSize: v2(), uPx: v2(), uJit: v2(), uBack: { value: new T.Matrix4() }, uKeep: { value: 0 }, tWays: { value: null }, uTight: { value: 2 } }, u = { tIn: { value: null }, uPx: v2(), uMix: { value: 1 }, uCrisp: { value: 0 } };
  const K = { tIn: J.tIn, tPast: { value: null }, tDepth: J.tDepth, tWays: { value: null }, uSize: J.uSize, uPx: J.uPx, uJit: J.uJit, uCrisp: { value: .42 }, tDrift: { value: null } }, turned = mat(turnFrag, K, { blending: T.NoBlending }), drift = mat(driftFrag, K, { blending: T.NoBlending }), moves = make({ type: T.HalfFloatType, minFilter: T.NearestFilter, magFilter: T.NearestFilter }), join = mat(joinFrag, J, { blending: T.NoBlending }), lay = mat(frag, u, { transparent: true }), quad = new T.Mesh(new T.PlaneGeometry(2, 2), lay); quad.frustumCulled = false; scene.add(quad);
  const draw = (m, to) => { quad.material = m; const a = renderer.autoClear; renderer.autoClear = false; renderer.setRenderTarget(to); renderer.render(scene, cam); renderer.setRenderTarget(null); renderer.autoClear = a; };
  const pass = (from, to, mix, crisp) => { u.tIn.value = from.texture; u.uPx.value.set(1 / from.width, 1 / from.height); u.uMix.value = mix; u.uCrisp.value = crisp; draw(lay, to); };
  const cells = new Float32Array(4 * 4 * 128), ways = new T.DataTexture(cells, 4, 128, T.RGBAFormat, T.FloatType), N = new T.Matrix4(); J.tWays.value = ways; const cells2 = new Float32Array(4 * 4 * 128), ways2 = new T.DataTexture(cells2, 4, 128, T.RGBAFormat, T.FloatType), HALF = new T.Matrix4(), V4 = new T.Vector4(); K.tWays.value = ways2;
  let turn = 0, step = 0, known = false; const now = new T.Matrix4(), before = new T.Matrix4(), M = new T.Matrix4();
  return {
    view, size, two,
    warm() { return [join, lay, turned, drift].map((m) => { quad.material = m; return renderer.compileAsync(scene, cam); }); },
    // k: how much of the full size to draw at, 0..1
    begin(k) { renderer.getDrawingBufferSize(full); if (view.width !== full.x || view.height !== full.y) { view.setSize(full.x, full.y); for (const t of two) t.setSize(full.x, full.y); known = false; } size.set(Math.max(1, Math.round(full.x * k)), Math.max(1, Math.round(full.y * k))); view.viewport.set(0, 0, size.x, size.y); view.scissor.set(0, 0, size.x, size.y); renderer.setRenderTarget(view); },
    // how far aside this picture is taken, in its own dots
    aside() { return SPOTS[step = (step + 1) % 16]; },
    // where the camera stands, before it is moved aside
    from(c) { now.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse); },
    forget() { known = false; },
    show(list, n) { const [x, y] = SPOTS[step], k = size.x / full.x, a = two[turn], b = two[turn ^= 1]; J.tIn.value = view.texture; J.tPast.value = a.texture; J.uSize.value.copy(size); J.uPx.value.set(1 / full.x, 1 / full.y); J.uJit.value.set(x, -y); M.copy(now).invert(); J.uBack.value.copy(before).multiply(M); if (n) { for (let i = 1; i <= n; i++) N.copy(before).multiply(list[i]).multiply(M).toArray(cells, i * 16); ways.needsUpdate = true; } J.uKeep.value = known ? .90 : 0; J.uTight.value = 1.9 + 1.3 * k; draw(join, b); before.copy(now); known = true; pass(b, null, 1, .42); },
    // between two real pictures; on: how far things have moved on by themselves, as a part of their last step
    get can() { return known; },
    // how far the view has turned since the last real picture, in dots of the screen, at the distance of p
    moved(p) { const a = V4.set(p.x, p.y, p.z, 1).applyMatrix4(before), x = a.x / a.w, y = a.y / a.w, b = V4.set(p.x, p.y, p.z, 1).applyMatrix4(now); return Math.hypot((b.x / b.w - x) * full.x, (b.y / b.w - y) * full.y) / 2; },
    turn(list, n, on) { M.copy(before).invert(); N.copy(now).multiply(M).toArray(cells2, 0); for (let i = 1; i <= n; i++) { HALF.copy(list[i]).invert(); const e = HALF.elements, big = e[0] + e[5] + e[10] < 2.98; for (let k = 0; k < 16; k++) e[k] = (k % 5 ? 0 : 1) + (big ? 0 : on * (e[k] - (k % 5 ? 0 : 1))); N.copy(now).multiply(HALF).multiply(M).toArray(cells2, i * 16); } ways2.needsUpdate = true; K.tPast.value = two[turn].texture; K.tDrift.value = moves.texture; if (moves.width !== full.x || moves.height !== full.y) moves.setSize(full.x, full.y); moves.viewport.set(0, 0, size.x, size.y); draw(drift, moves); draw(turned, null); },
    // standing still: the same picture several times, each a fraction of a pixel aside, averaged
    gather(n) { if (sumUp.width !== full.x || sumUp.height !== full.y) sumUp.setSize(full.x, full.y); pass(view, sumUp, n ? 1 / (n + 1) : .99999, 0); },
    showGathered() { pass(sumUp, null, 1, .42); },
  };
}
