// Real materials under a real sky. Every surface has a photographed or drawn picture for its colour and one for its relief and polish;
// it is lit by the sun with soft shadows, by the sky, by what it reflects, and indoors by light that was worked out beforehand.
// light on top of light: the colours add up, the fourth channel (which part this is) stays as it was
export const ADD = { blending: 5, blendEquation: 100, blendSrc: 201, blendDst: 201, blendSrcAlpha: 200, blendDstAlpha: 201 };
// the looks are written out one by one: left as a loop, some graphics drivers work through every branch of it
const DISC = [[.96, .12], [-.16, .94], [-.93, -.20], [.20, -.95], [.52, .55], [-.58, .46], [-.45, -.62], [.66, -.52], [.28, .02], [-.10, .34], [-.33, -.12], [.06, -.38]].map((d) => `vec2(${d.map((v) => v.toFixed(2)).join()})`);
const sunLooks = (a, b) => DISC.slice(a, b).map((d) => `s+=textureLod(tSun,vec3(q.xy+R*${d}*uSoft,q.z),0.);`).join(' '), skyLooks = (a, b, wide, out, lift, h, steps) => DISC.slice(a, b).map((d, i) => `o=R*${d}*${wide}+n.xz*wide*${out}; w=p+n*${lift}+vec3(o.x,${h}*${steps[i].toFixed(2)}*(1.+.38*sin(uTurn*4.+${(i * 1.7).toFixed(1)})),o.y); s+=textureLod(tTop,vec3((w.xz-uTop.xy)*uTop.z+.5,(uTop.w-w.y)*uTopD),0.);`).join('\n  ');
export const LIGHT = /* glsl */`
precision highp sampler2DArray; precision highp sampler3D;
uniform vec3 uSunDir,uSunCol,uSky,uBounce; uniform highp sampler2DShadow tSun,tTop; uniform mat4 uSunM; uniform vec4 uTop; uniform float uTopD,uSoft,uBias,uTurn,uLow,uNight,uIn,uExpo,uStudio,uFogK,uFogA,uTime; uniform sampler2D tField; uniform vec4 uField; uniform sampler2DArray tCol,tNor,tEnv,tSky; uniform vec2 uSkyR; uniform vec4 uCar[4]; uniform float uBeam; uniform vec4 uSpot;
float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
// how much of the sun reaches this spot. The four outer looks settle most places; only the edge of a shadow needs all twelve
float sunlit(vec3 p){
  vec3 q=(uSunM*vec4(p,1.)).xyz; if(q.x<.004||q.y<.004||q.x>.996||q.y>.996) return 1.; mat2 R=mat2(cos(uTurn),sin(uTurn),-sin(uTurn),cos(uTurn));
  float s=0.; ${sunLooks(0, 4)} if(s<.01||s>3.99||uLow>.5) return s*.25;
  ${sunLooks(4, 12)} return s/12.;
}
// how much of the sky this spot can see: a look straight up through rings of growing size, from different heights so no edge shows
float open(vec3 p, vec3 n){
  vec2 c=(p.xz-uTop.xy)*uTop.z+.5; if(c.x<.01||c.y<.01||c.x>.99||c.y>.99||p.y>uTop.w-.1) return 1.; mat2 R=mat2(cos(uTurn),sin(uTurn),-sin(uTurn),cos(uTurn)); float s=0., wide=n.y<.4?.7:0.;
  vec2 o; vec3 w; ${skyLooks(0, 4, 'mix(2.3,.9,uIn)', '1.7', '.12', 'mix(1.2,.5,uIn)', [.45, 1, 1.9, 3.2])}
  if(uLow>.5) return s*.25;
  ${skyLooks(4, 8, '.62', '.6', '.10', '.25', [1, 1, 2.6, 5.4])} return s*.125;
}
// all the lanterns of the garden, already added up in one small picture of the ground: how bright, from which side, from what height
vec3 lanterns(vec3 p, vec3 n){ if(uField.w<.01) return vec3(0.); vec4 f=textureLod(tField,(p.xz-uField.xy)*uField.z+.5,0.); float h=f.a-p.y; vec3 l=normalize(vec3(f.y,h*.55+.05,f.z)); return vec3(1.,.50,.20)*f.x*uField.w*max(.22+.78*dot(n,l),0.)/(1.+h*h*.16); }
// the lamps of the four cars, lying on the walk in front of them. uCar: where the nose is, which way it points, how bright
vec3 beams(vec3 p, vec3 n){ vec3 sp=vec3(0.); if(uSpot.w>.01){ float d=length(p.xz-uSpot.xy)/uSpot.z; sp=vec3(1.,.95,.86)*uSpot.w*smoothstep(1.1,.15,d)*max(n.y,.12)*step(p.y,-2.)*.95; } if(uBeam<.01||abs(p.x)>16.||p.z<24.||p.z>112.) return sp; float s=0.; for(int i=0;i<4;i++){ vec4 c=uCar[i]; vec2 f=vec2(sin(c.z),cos(c.z)), d=p.xz-c.xy; float a=dot(d,f); if(a<-.1||a>24.) continue; float b=abs(dot(d,vec2(f.y,-f.x))), w=.42+a*.24, e=(b-.62)/w, h=p.y+3.5; float I=exp(-e*e*1.5)*smoothstep(-.1,1.5,a)*(1.-smoothstep(12.,24.,a))/(1.+a*a*.028)*smoothstep(.45+a*.06,-.05,h); vec3 l=normalize(vec3(c.x-p.x,.70-h+.1,c.y-p.z)); s+=I*c.w*(.30+1.5*max(dot(n,l),0.)); } return sp+vec3(1.,.95,.86)*s*uBeam*2.3; }
const float TAU=6.2831853;
vec3 envOf(vec3 d, float r, float layer, float turn){ return textureLod(tEnv,vec3(atan(d.z,d.x)/TAU+turn,acos(clamp(d.y,-1.,1.))/3.14159265,layer),r*6.).rgb; }
// late sun: the lower the sky, the more gold is in it
vec3 gold(vec3 d){ return mix(vec3(1.),vec3(1.30,.90,.60),(1.-uNight)*exp(-max(d.y,0.)*3.2)*(.62+.38*dot(normalize(d.xz+1e-4),normalize(uSunDir.xz+1e-4)))); }
vec3 around(vec3 d, float r){ return mix(envOf(d,r,0.,uSkyR.x)*gold(d),envOf(d,r,1.,uSkyR.y)*vec3(.105,.108,.13),uNight); }      // the sky as a mirror sees it
vec3 heaven(vec3 d){ float el=asin(clamp(d.y,-1.,1.)), v=(1.5707963-el)/1.6406095, a=atan(d.z,d.x)/TAU; vec3 A=textureLod(tSky,vec3(a+uSkyR.x,v,0.),0.).rgb, B=vec3(0.); if(uNight>.01){ for(int i=0;i<6;i++){ float k=float(i)*1.0472+.4, r=i%2==0?1.:.5; B+=textureLod(tSky,vec3(a+uSkyR.y+cos(k)*.0055*r,v+sin(k)*.017*r,1.),0.).rgb; } B/=6.; } A*=A; B*=B; A=1.2*A/(1.301-A); B=1.2*B/(1.301-B); vec3 g=d*150., i=floor(g), f=fract(g)-.5; float h=hash(i.xy+i.z*17.3), st=step(.982,h)*smoothstep(.20+.10*fract(h*571.),.02,length(f))*(.25+1.5*pow(fract(h*913.),3.))*(.85+.15*sin(uTime*1.7+h*900.))*smoothstep(.05,.35,d.y); return mix(A*gold(d),B*vec3(.085,.09,.12)+mix(vec3(.75,.85,1.),vec3(1.,.88,.72),fract(h*331.))*st,uNight); }
// a line of trees on the horizon, three rows deep, each paler than the one before it
vec3 grove(vec3 c, vec3 d, vec3 m){ float a=atan(d.z,d.x), h=d.y; for(int i=0;i<3;i++){ float k=float(i), t=noise(vec2(a*(16.+k*9.)+k*7.,k))*.6+noise(vec2(a*(52.+k*20.),k+3.))*.28+noise(vec2(a*170.,k+9.))*.12, top=(.012+.052*t*t)*(1.-k*.20)+.012*(2.-k); c=mix(c,mix(m,vec3(.055,.085,.045)*(uSky+uSunCol*.10)*1.6,.32+.24*k),smoothstep(top+.0022,top-.0012,h)); } return c; }
vec3 mist(vec3 d){ return around(normalize(vec3(d.x,.035,d.z)),.42); }
vec3 finish(vec3 c){ c=max(c,0.)*uExpo; c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14); c=clamp(c,0.,1.); return mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c)); }
`;
const PLACE = `int id=int(tags.z+.5); mat4 place=mat4(texelFetch(batchingTexture,ivec2(0,id),0),texelFetch(batchingTexture,ivec2(1,id),0),texelFetch(batchingTexture,ivec2(2,id),0),texelFetch(batchingTexture,ivec2(3,id),0)); float mv=place[0].w; place[0].w=0.; vec4 w=place*vec4(position,1.); gl_Position=projectionMatrix*viewMatrix*w;`;
// pictures are laid so that up is up; scanned pieces bring their own place on a shared picture
const LAY = `int i=int(tags.x+.5); vec4 b=texelFetch(tMat,ivec2(i,1),0), q=texelFetch(tMat,ivec2(i,2),0), e=texelFetch(tMat,ivec2(i,3),0); vU=e.z>.5?vec2(uv.x,-uv.y)*b.y:clamp(uv,.002,.998)*q.z+q.xy;`;
export const vert = /* glsl */`
attribute vec4 tags; uniform highp sampler2D batchingTexture,tMat; uniform vec3 uPaint; invariant gl_Position;      // tags: finish, small number, which part, what may be done to it
varying vec3 vP,vN,vW; varying vec2 vU; flat varying vec4 vA,vB,vC;
void main(){ ${PLACE} vP=position; vW=w.xyz; vN=normalize(mat3(place)*normal); ${LAY}
  vA=texelFetch(tMat,ivec2(i,0),0); if(e.x>.5) vA.rgb*=uPaint; vB=vec4(b.x,b.z,b.w,q.w); vC=vec4(tags.y/255.,tags.w,e.y,e.w+mv*2.); }`;
export const depthVert = /* glsl */`invariant gl_Position; attribute vec4 tags; uniform highp sampler2D batchingTexture,tMat; varying vec3 vP; varying vec2 vU; flat varying vec4 vD; void main(){ ${PLACE} vP=position; vU=vec2(0.); vD=vec4(0.,tags.w,0.,0.);
#ifdef HOLES
  ${LAY} vD.x=b.x; vD.z=q.w;
#endif
}`;
export const depthFrag = /* glsl */`precision highp float; precision highp sampler2DArray; varying vec3 vP; varying vec2 vU; flat varying vec4 vD; uniform sampler2DArray tCol; uniform float uCut,uPeel;
void main(){
#ifdef SLICE
  if(vD.y>.5&&vP.y>uCut||uPeel>.5&&(vD.y>2.5&&(!gl_FrontFacing||vP.x>-5.52||vP.z>10.38)||vD.y>1.5&&(vP.z>10.28||vP.x>-5.46))) discard;
#endif
#ifdef HOLES
  if(texture(tCol,vec3(vU,vD.x)).a<.46) discard;
#endif
  gl_FragColor=vec4(1.); }`;

export const frag = /* glsl */`
precision highp float; varying vec3 vP,vN,vW; varying vec2 vU; flat varying vec4 vA,vB,vC; uniform float uCut,uPeel,uLit,uAir,uWash,uBakeK; uniform mat4 uReflM; uniform sampler2D tRefl; uniform float uRefl; uniform vec3 uBakeLo,uBakeSize;
${LIGHT}
uniform highp sampler3D tBake,tBakeD;
float lum(vec3 c){ return dot(c,vec3(.25,.6,.15)); }
void main(){ float al=1.-floor(vC.w*.5)/255.;
#ifdef SLICE
  if(vC.y>.5&&vP.y>uCut||uPeel>.5&&(vC.y>2.5&&(!gl_FrontFacing||vP.x>-5.52||vP.z>10.38)||vC.y>1.5&&(vP.z>10.28||vP.x>-5.46))) discard;
#endif
  vec2 dx=dFdx(vU),dy=dFdy(vU); vec3 px=dFdx(vW),py=dFdy(vW); vec4 C=texture(tCol,vec3(vU,vB.x)); vec3 S=texture(tNor,vec3(vU,vB.x)).xyz;      // asked for up here, never inside a branch
  int kind=int(vB.w+.5); vec3 V=cameraPosition-vW; float dist=length(V); V/=dist; vec3 g=normalize(vN); if(!gl_FrontFacing) g=-g; vec3 n=g; float ao=1.; vec3 alb=vA.rgb, glow=vec3(0.); float rough=vA.a, metal=vB.y;
  if(vC.z>.5){ float mk=min((1.-C.a)*2.,1.);
#ifdef HOLES
    mk=0.;
#endif
    alb=mix(alb*C.rgb,C.rgb,mk); rough=clamp(S.z*vA.a,.04,1.);
#ifndef HOLES
    metal=max(metal,(1.-C.a)*2.);
#endif
    vec2 m=(S.xy*2.-1.)*vB.z; vec3 a=cross(py,g), b=cross(g,px), t=a*dx.x+b*dy.x, u=a*dx.y+b*dy.y; float k=inversesqrt(max(max(dot(t,t),dot(u,u)),1e-20)); n=normalize(g+(t*m.x-u*m.y)*k); }
#ifdef HOLES
  float lod=.5*log2(max(dot(dx,dx),dot(dy,dy))*1048576.+1e-6), far=kind==1?smoothstep(2.2,3.4,lod):0.; if(C.a*(1.+max(lod-1.,0.)*(kind==7?.12:.05))<.46&&far<.5) discard; alb*=mix(1.,.25+.75*C.a,far); glow=vec3(1.,.50,.17)*(1.-C.a)*far*vC.x*smoothstep(.1,.8,uLit)*2.6; if(kind==7){ alb*=.75+.5*vC.x; }
#endif
  bool in_=vC.y>1.5&&(abs(vP.x)<12.4&&abs(vP.z)<11.05&&vP.y<9.95||dot(vP.xz,vP.xz)<24.7&&vP.y<16.6); vec3 R=reflect(-V,n); float nv=max(dot(n,V),0.);
  vec3 L0=vec3(0.), D=vec3(0.); float dir=0.; if(in_){ vec3 at=(vP+g*.17-uBakeLo)*uBakeSize; L0=textureLod(tBake,at,0.).rgb*uBakeK*vec3(.90,1.,1.18); vec4 d=textureLod(tBakeD,at,0.); D=d.xyz*2.-1.; dir=d.w; }
  if(kind==2){ vec3 c=alb*(in_||uStudio>.5?vec3(1.5):uSky*.7+vec3(1.,.55,.25)*uLit*1.6)*(.65+.7*noise(vP.xy*3.+vP.z))+.04*around(R,.1)+pow(1.-nv,5.)*.5*around(R,.1); gl_FragColor=vec4(finish(c),al); return; }
  if(kind==3){ float on=vC.x>.001?smoothstep(vC.x*.75,vC.x*.75+.2,uLit):in_?1.:max(uLit,.12); vec3 c=vC.x>.001?mix(uSky*.03,vec3(1.,.50,.17)*(1.35+.5*noise(vP.xy*1.7+vP.z*1.3)),on):mix(vec3(1.,.42,.12)*.62,vec3(1.,.74,.42)*3.4,pow(nv,1.5))*on; gl_FragColor=vec4(finish(c),al); return; }
  if(kind==6){ float f=.85+.15*sin(uTime*9.+vP.x*7.+vP.z*11.); gl_FragColor=vec4(finish(mix(vec3(1.,.52,.13)*3.4,vec3(1.,.24,.03)*1.1,clamp((1.-nv)*1.25,0.,1.))*f),al); return; }
  if(kind==10){ // a modern head lamp: black glass, two bent light guides, a lens in each
    vec2 q=vec2(vU.x,-vU.y); float lamp=0., eye=0.; for(int i=0;i<2;i++){ vec2 e=(q-vec2(.27+.42*float(i),.45))*vec2(1.,.52); e.x-=e.y*.25; vec2 b=abs(e)-vec2(.135,.13); float o=abs(length(max(b,0.))+min(max(b.x,b.y),0.)-.02), w=fwidth(e.x); lamp=max(lamp,smoothstep(.022+w,.010,o)*step(e.y,.075)); eye=max(eye,smoothstep(.075,.03,length(e-vec2(.0,-.01)))); }
    vec3 c=vec3(.012)+around(R,.04)*(.05+.6*pow(1.-nv,4.))+vec3(.95,.98,1.)*(lamp*3.6+eye*2.2*(.3+.7*nv))*uBeam; gl_FragColor=vec4(finish(c),al); return; }
  if(kind==8){ float led=alb.b<alb.r*.5?.35+1.5*smoothstep(.16,.05,abs(vU.y+.62)):1.; vec3 c=alb*alb*(.05+uBeam*3.4*led)*(.35+.65*nv)+around(R,.1)*.10; gl_FragColor=vec4(finish(c),al); return; }
  float still=0.; if(kind==4){ vec2 q=vW.xz*(in_?2.1:.55); float a=noise(q+vec2(uTime*.32,uTime*.21)), b=noise(q*2.3-vec2(uTime*.35,uTime*.1)+a); vec3 ca=vec3(0.); n=normalize(vec3((a-.5)*.05+(b-.5)*.03,1.,(b-.5)*.05-(a-.5)*.02)); if(!in_&&uSpot.w>.01){ vec2 e=vW.xz-uSpot.xy; float l=length(e); n.xz+=e/max(l,.3)*sin(l*5.2-uTime*11.)*exp(-l*.30)*.030*uSpot.w; n=normalize(n); } R=reflect(-V,n); R.y=abs(R.y); nv=max(dot(n,V),0.); float f=.04+.96*pow(1.-nv,5.); vec3 deep=in_?vec3(.010,.13,.135)*(L0*2.0+.05):vec3(.012,.05,.06)*(uSky+uSunCol*.3)*2.; vec3 r;
    if(!in_&&uRefl>.5){ vec4 p=uReflM*vec4(vW,1.); vec2 rq=clamp(p.xy/p.w+n.xz*vec2(.20,.42)*clamp(12./dist,.12,.6),.004,.996), rt=.62/vec2(textureSize(tRefl,0)); r=.25*(textureLod(tRefl,rq+rt,0.).rgb+textureLod(tRefl,rq-rt,0.).rgb+textureLod(tRefl,rq+vec2(rt.x,-rt.y),0.).rgb+textureLod(tRefl,rq+vec2(-rt.x,rt.y),0.).rgb); r=mix(r,r*r*.62+r*.04,uNight); } else r=in_?min(envOf(R,.12,2.,0.),vec3(1.6))*lum(L0)*1.5:around(R,.03);
    if(in_){ float w=pow(1.-abs(a+b-1.),6.); deep+=vec3(.05,.12,.11)*w*(L0+.05); } vec3 c=mix(deep,r,in_?f*.9+.10:clamp(f*1.1+.22,0.,1.)); if(!in_&&uSpot.w>.01) { float d=length(vW.xz-uSpot.xy)/uSpot.z; c+=vec3(.045,.075,.070)*uSpot.w*smoothstep(1.1,.1,d)*(.7+.9*a*b); } gl_FragColor=vec4(finish(c),al); return; }
  float ndl=dot(n,uSunDir), sun=ndl>0.&&dot(g,uSunDir)>0.?sunlit(vW+g*mix(uBias,uBias*.3,ndl))*ndl:0., sky=open(vW,g); vec3 E, spec; float up=n.y*.5+.5; if(in_&&uAir<.5&&uIn<.5) sun=0.;
  vec3 F0=mix(vec3(.04),alb,metal), F=F0+(max(vec3(1.-rough),F0)-F0)*pow(1.-nv,5.), diff=alb*(1.-metal);
  if(in_){ sky=mix(.42,1.,sky); float k=dot(n,D); E=L0*(1.-dir+dir*(.35+3.0*max(k,0.)))*sky; E=max(E,L0*.12)+mix(uBounce,uSky,up)*uAir*.55*sky; vec3 q=envOf(R,rough,2.,.1); float e=.5+dir*.5*dot(R,D); spec=q*(L0*1.9*(.45+e)+uSky*uAir*.25)*sky; }
  else { if(n.y<.5) sky*=mix(.60,1.,smoothstep(-4.4,-2.4,vW.y)); E=mix(uBounce,uSky,up)*mix(.22,1.,sky); spec=around(R,rough)*mix(.25,1.,sky)*mix(vec3(1.),uBounce*1.6,smoothstep(.1,-.3,R.y)*.5); E+=lanterns(vW,n)+beams(vW,n);
    if(uWash>.01&&abs(vP.x)<27.&&abs(vP.z)<25.){ float r2=dot(vP.xz,vP.xz), b=vP.y<0.?-3.2:r2<46.&&vP.y>11.?11.3:0., h=max(vP.y-b,0.); float w=exp(-h*.15)*(1.-.75*abs(n.y))*smoothstep(-4.3,-3.,vP.y)*(.55+.45*noise(vP.xz*.35)); E+=vec3(1.,.58,.26)*w*uWash*1.35; spec+=vec3(1.,.66,.34)*w*uWash*.62*(.6+.4*sky); } }
  if(!in_&&vW.y>-4.16&&abs(vW.x)<8.&&vW.z>24.&&vW.z<98.) spec*=mix(.16,1.,smoothstep(-.10,.14,R.y));      // what a car mirrors below the horizon is dark paving
  if(kind==9){ float az=atan(R.z,R.x); spec+=(vec3(1.,.93,.82)*(exp(-pow((R.y-.60)/.035,2.))*(.5+.5*sin(az*2.+1.))*3.4+exp(-pow((R.y-.74)/.10,2.))*.22)+vec3(1.,.56,.20)*smoothstep(.10,-.75,R.z)*smoothstep(-.02,.05,R.y)*smoothstep(.52,.12,R.y)*pow(.5+.5*sin(az*26.)*sin(R.y*40.),2.)*.75)*(.2+.8*uLit); }      // a line of lamps overhead, and the lit palace mirrored in the paint
  vec3 H=normalize(V+uSunDir); float nh=max(dot(n,H),0.), a2=max(rough*rough,.004), dd=nh*nh*(a2*a2-1.)+1., sp=min(a2*a2/(dd*dd)*.25/max(.1,mix(nv,1.,.5)),24.); vec3 Fs=F0+(1.-F0)*pow(1.-max(dot(V,H),0.),5.);
  vec3 c=diff*(uSunCol*sun+E)+spec*F*mix(1.,.55,rough)+uSunCol*sun*sp*Fs+glow; if(mod(vC.w,2.)>.5) c+=alb*E*pow(1.-nv,2.5)*.9;      // velvet and silk catch light on their edges
#ifdef HOLES
  if(kind==7) c+=alb*uSunCol*max(-dot(n,uSunDir),0.)*.35*sky;      // leaves let some sun through
#endif
  if(uFogK>0.&&!in_&&uStudio<.5){ float f=1.-exp(-pow(max(dist-uFogA,0.)*uFogK,1.4)); c=mix(c,mist(-V),f); }
  gl_FragColor=vec4(finish(c),al);
}`;

export const domeVert = `varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position=p.xyww; }`;
// The studio for close looks: one colour with a pool of light in it
const ROOM = /* glsl */`
uniform vec2 uRes; uniform vec3 uBgA,uBgB,uGlA,uGlB; uniform float uWipe;
vec3 backdrop(){ vec2 s=gl_FragCoord.xy/uRes; float ar=uRes.x/uRes.y; vec2 q=(s-vec2(.5,.52))*vec2(ar,1.); vec3 c=mix(mix(uBgA,uBgB,uWipe),mix(uGlA,uGlB,uWipe),exp(-dot(q*vec2(.62,1.),q*vec2(.62,1.))*2.1)*.9); c*=1.-.12*smoothstep(.5,1.4,length(q)); return c; }`;
const GRAIN = `(hash(gl_FragCoord.xy)-.5)*.010`;
export const domeFrag = `precision highp float; ${LIGHT}${ROOM} varying vec3 vD; void main(){ vec3 d=normalize(vD), c=vec3(0.); if(uStudio<.999) { vec3 m=mist(d); c=mix(heaven(d),m,smoothstep(.05,-.01,d.y)); if(d.y<.09) c=mix(m,mix(c,grove(c,d,m),smoothstep(-.10,.05,d.z+.03*sin(d.x*9.))),smoothstep(-.004,.004,d.y)); c=finish(c); } if(uStudio>.001) c=mix(c,backdrop(),uStudio); gl_FragColor=vec4(c+${GRAIN},1.); }`;
export const floorVert = `varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`;
export const floorFrag = /* glsl */`
precision highp float; varying vec3 vW; uniform float uRing,uRingAz,uShade,uLawn,uLit; uniform sampler2D tTown; uniform vec3 uTown; uniform vec3 uInk,uAcc,uLay; ${LIGHT}${ROOM}
float shore(vec2 p){ return p.y+74.+20.*sin(p.x*.006+1.)+9.*sin(p.x*.021)-2.2*sin(p.x*.09+2.); }
// the sea: swell in four sizes that calms down with distance, foam where it meets the sand, lamplight and moon on the water
vec3 sea(vec3 p, vec3 V, float dist, float s){ float t=uTime; vec2 q=p.xz; float a=noise(q*.05+vec2(t*.10,t*.05)), b=noise(q*.17-vec2(t*.16,t*.22)+a), c=noise(q*.55+vec2(t*.5,-t*.3)+b*2.), e=noise(q*1.9-vec2(t*.7,t*.6)); float fine=exp(-dist*.006), mid=exp(-dist*.0011); vec3 n=normalize(vec3((b-.5)*.20*mid+(c-.5)*.30*fine+(e-.5)*.18*fine*fine,1.,(a-.5)*.12*mid+(e-.5)*.18*fine*fine-(c-.5)*.26*fine)); vec3 R=reflect(-V,n); R.y=abs(R.y)+.01; R=normalize(R); float nv=max(dot(n,V),0.), f=.02+.98*pow(1.-nv,5.)*mix(.55,.9,fine); float sh=exp(s*.035);
  vec3 deep=mix(vec3(.004,.022,.034),vec3(.02,.10,.10),sh)*(uSky*1.6+uSunCol*.35); vec3 col=mix(deep,around(R,mix(.30,.08,fine)),f); vec3 H=normalize(V+uSunDir); col+=uSunCol*pow(max(dot(n,H),0.),mix(90.,420.,fine))*mix(1.2,5.,fine);
  float w=sin(s*.42+t*.55+a*5.+b*3.), foam=smoothstep(.80,1.,w)*exp(s*.05)*smoothstep(.25,.7,c)+smoothstep(-3.4+sin(t*.5+a*6.)*1.2,-.2,s)*smoothstep(.2,.6,c*.6+e*.5); return mix(col,vec3(.62,.66,.68)*(uSky*.9+uSunCol*.35),clamp(foam,0.,.85)); }
void main(){ vec3 V=cameraPosition-vW; float dist=length(V); V/=dist; vec3 up=vec3(0.,1.,0.); vec3 g1=texture(tCol,vec3(vW.xz/2.4,uLay.x)).rgb, g2=texture(tCol,vec3(vW.zx/9.7+.3,uLay.x)).rgb, e1=texture(tCol,vec3(vW.xz/3.1,uLay.y)).rgb, e2=texture(tCol,vec3(vW.zx/13.,uLay.y)).rgb; float w=fwidth(length(vW.xz)), n=noise(vW.xz*.11)*.6+noise(vW.xz*.45)*.4;
  float s=sunlit(vW+vec3(0.,.04,0.)), o=open(vW,up); vec3 c=vec3(0.);
  if(uStudio<.999){ vec3 gr=mix(g1,g2,.45); gr=gr*mix(vec3(.52,.62,.30),vec3(.86,.86,.42),n)*.92; vec3 ea=mix(e1,e2,.5)*vec3(1.0,.80,.58)*(.7+.5*n); vec3 a=mix(ea,gr,smoothstep(n*.5,n*.5+.5,uLawn)); vec2 tq=(vW.xz-uTown.xy)*uTown.z; vec3 tw=tq.x>.002&&tq.y>.002&&tq.x<.998&&tq.y<.998?texture(tTown,tq).rgb:vec3(0.); { float far=smoothstep(60.,140.,length(vW.xz)); a*=mix(1.,.70+.55*noise(vW.xz*.021)+.35*(noise(vW.xz*.16)-.5)+.30*(noise(vW.zx*.6)-.5),far); a=mix(a,a*vec3(1.35,1.18,.75),far*smoothstep(.45,.75,noise(vW.xz*.033+7.))*.6); } a=mix(a,ea*1.1,tw.b*.7); if(abs(vW.x)<62.&&vW.z>-62.&&vW.z<122.){ float fs=fwidth(vW.x); a*=1.+.16*mix(smoothstep(-.5,.5,sin(vW.x*.785)*3.),.5,smoothstep(.8,3.,fs))-.06; } float rd=smoothstep(.42,.56,tw.r), wk=smoothstep(.06,.22,tw.r)*(1.-rd), fw=max(fwidth(vW.x),fwidth(vW.z)); a=mix(a,vec3(.16,.145,.125)*(.8+.4*n),wk*.8); a=mix(a,vec3(.040,.039,.041)*(.7+.6*n),rd); if(abs(vW.x)<5.&&vW.z>112.){ float ln=smoothstep(.10+fw,.07,abs(vW.x))*step(.5,fract(vW.z/7.))+smoothstep(.09+fw,.06,abs(abs(vW.x)-4.35)); a=mix(a,vec3(.42,.38,.30),ln*(1.-smoothstep(.25,.9,fw))*.85); } float cs=shore(vW.xz); if(cs<34.) a=mix(a,vec3(.50,.40,.27)*(.85+.3*n)*mix(.42,1.,smoothstep(-1.,7.,cs)),smoothstep(20.+n*10.,8.+n*6.,cs)); vec3 E=mix(uSky,uBounce,.1)*mix(.25,1.,o)+uSunCol*max(uSunDir.y,0.)*s+lanterns(vW,up)+beams(vW,up)+vec3(1.,.56,.22)*tw.g*uLit*2.6; c=a*E; if(cs<0.) c=mix(c,sea(vW,V,dist,cs),smoothstep(0.,-1.2,cs)); if(uFogK>0.){ float f=1.-exp(-pow(max(dist-uFogA,0.)*uFogK*1.15,1.4)); c=mix(c,mist(-V),f); } c=finish(c); }
  if(uStudio>.001){ vec3 b=backdrop(); b*=mix(vec3(1.),vec3(.56,.52,.50),(1.-s)*uShade)*mix(vec3(.55,.52,.50),vec3(1.),o); c=mix(c,b,uStudio); }
  if(uRing>.001){ float d=length(vW.xz)*uLay.z, a=atan(vW.z,vW.x), da=abs(mod(a-uRingAz+3.14159,6.28318)-3.14159), wr=w*uLay.z, hot=smoothstep(.55,.35,da); c=mix(c,uAcc,smoothstep(wr*2.2,wr*.6,abs(d-1.))*uRing*mix(.35,1.,hot)); }
  gl_FragColor=vec4(c+${GRAIN},1.); }`;
// the soft bloom around every lantern after dark. off: corner of the sprite, and which kind of light
// the lamps of the cars themselves: a bright star that swells when it looks at you, red ones behind, and a faint shaft of light in the air
export const glowVert = `attribute vec4 at; attribute vec3 off; uniform vec4 uCar[4]; uniform float uBeam; varying vec2 vU; varying vec4 vC; varying float vK; void main(){ vec4 c=uCar[int(off.z+.5)]; vec2 f=vec2(sin(c.z),cos(c.z)); vec3 F=vec3(f.x,0.,f.y), P=vec3(c.x+f.y*at.x-f.x*at.z,-4.165+at.y,c.y-f.x*at.x-f.y*at.z), V=normalize(cameraPosition-P); vU=off.xy; vK=at.w; float I=c.w*uBeam, d=length(cameraPosition-P);
  if(at.w>1.5){ float t=off.y; vec3 s=normalize(cross(F,V)); P+=F*t*7.5-vec3(0.,t*.42,0.)+s*off.x*mix(.10,1.25,t); float k=abs(dot(F,V)); vC=vec4(vec3(1.,.95,.86)*I*.30*(1.-k*k*.7),1.); gl_Position=projectionMatrix*viewMatrix*vec4(P,1.); return; }
  float k=max(dot(V,F)*(at.w>.5?-1.:1.),0.); vC=at.w>.5?vec4(vec3(1.,.06,.03)*I*k*.55,1.):vec4(vec3(1.,.96,.88)*I*(.12+.88*pow(k,3.)),1.); vec4 p=viewMatrix*vec4(P,1.); float r=(at.w>.5?.42:.55+1.15*pow(k,4.))*max(1.,pow(d/26.,.45)); vC.rgb*=min(1.,mix(1.,40./d,.6)); p.xy+=off.xy*r; p.z+=.35; gl_Position=projectionMatrix*p; }`;
export const glowFrag = `precision highp float; varying vec2 vU; varying vec4 vC; varying float vK; void main(){ float g; if(vK>1.5) g=pow(1.-vU.y,2.2)*smoothstep(0.,.04,vU.y)*exp(-vU.x*vU.x*4.)*smoothstep(1.,.7,abs(vU.x)); else { float d=length(vU), m=max(0.,1.-d); g=pow(m,3.)*.42+exp(-d*d*130.)*1.3; if(vK<.5) g+=exp(-abs(vU.y)*46.)*pow(max(0.,1.-abs(vU.x)),3.)*.38; } gl_FragColor=vec4(vC.rgb*g,1.); }`;
export const haloVert = `attribute vec3 off; varying vec2 vU; varying float vS; uniform float uLift; void main(){ vU=off.xy; vS=off.z; vec4 p=viewMatrix*vec4(position.x,position.y+uLift,position.z,1.); p.xy+=off.xy*1.5; p.z+=.45; gl_Position=projectionMatrix*p; }`;
export const haloFrag = `precision highp float; varying vec2 vU; varying float vS; uniform float uHalo; void main(){ float d=length(vU), g=pow(max(0.,1.-d),3.2)*.55; gl_FragColor=vec4(vec3(1.,.50,.16)*g*uHalo,1.); }`;
