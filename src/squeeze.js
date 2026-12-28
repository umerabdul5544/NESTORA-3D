// Repacks a picture on the graphics card itself into the card's own compact form (BC3: a quarter of the memory).
// The card then reads far less for every dot it draws, which is what lets the sharp pictures run as fast as the light ones.
const VERT = `#version 300 es
void main(){ gl_Position=vec4(vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.,0.,1.); }`;
const FRAG = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D; uniform sampler2D t; uniform int lod; out uvec4 o;
uint pack(vec3 c){ uvec3 q=uvec3(clamp(c,0.,1.)*vec3(31.,63.,31.)+.5); return (q.r<<11)|(q.g<<5)|q.b; }
vec3 back(uint v){ return vec3(float(v>>11),float((v>>5)&63u),float(v&31u))/vec3(31.,63.,31.); }
void main(){ ivec2 b=ivec2(gl_FragCoord.xy)*4, m=textureSize(t,lod)-1; vec4 p[16]; vec3 mean=vec3(0.); float a0=0.,a1=1.;
  for(int i=0;i<16;i++){ p[i]=texelFetch(t,min(b+ivec2(i&3,i>>2),m),lod); mean+=p[i].rgb; a0=max(a0,p[i].a); a1=min(a1,p[i].a); } mean/=16.;
  mat3 C=mat3(0.); for(int i=0;i<16;i++){ vec3 d=p[i].rgb-mean; C+=outerProduct(d,d); } vec3 x=vec3(.55,.70,.45); if(dot(C*x,C*x)<1e-12) x=vec3(C[0][0],C[1][1],C[2][2])+vec3(1e-4,2e-4,1e-4); for(int i=0;i<5;i++){ x=C*x; x/=max(max(abs(x.r),max(abs(x.g),abs(x.b))),1e-9); } x=dot(x,x)>1e-9?normalize(x):vec3(.577);
  float hi=-9.,lo=9.; for(int i=0;i<16;i++){ float d=dot(p[i].rgb-mean,x); hi=max(hi,d); lo=min(lo,d); } float s=(hi-lo)/22.; uint c0=pack(mean+x*(hi-s)), c1=pack(mean+x*(lo+s)); vec3 e0=back(c0), e=back(c1)-e0; float l=max(dot(e,e),1e-9); uint w=0u;
  for(int i=0;i<16;i++){ int k=int(clamp(dot(p[i].rgb-e0,e)/l,0.,1.)*3.+.5); w|=(k==0?0u:k==3?1u:uint(k+1))<<(2*i); }
  uint A=uint(a0*255.+.5), B=uint(a1*255.+.5), w0=A|(B<<8), w1=0u; if(A>B) for(int i=0;i<16;i++){ int k=int(clamp((a0-p[i].a)/(a0-a1),0.,1.)*7.+.5); uint q=k==0?0u:k==7?1u:uint(k+1); int at=i*3; if(at<16){ w0|=q<<(16+at); if(at==15) w1|=q>>1; } else w1|=q<<(at-16); }
  o=uvec4(w0,w1,c0|(c1<<16),w); }`;
export function squeezer(gl) {
  const x = gl.getExtension('WEBGL_compressed_texture_s3tc_srgb'); if (!x) return null; const format = x.COMPRESSED_SRGB_ALPHA_S3TC_DXT5_EXT;
  const sh = (t, s) => { const q = gl.createShader(t); gl.shaderSource(q, s); gl.compileShader(q); return q; }, pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(pr); let uT, uL;
  const vao = gl.createVertexArray(), fb = gl.createFramebuffer(), pbo = gl.createBuffer(); let src = null, out = null, was = 0;
  return { format,
    // asked only when the first picture is due: by then the card has long finished preparing, and nobody waits
    ok() { if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return false; uT = gl.getUniformLocation(pr, 't'); uL = gl.getUniformLocation(pr, 'lod'); return true; },
    // pic: a square picture; to: the stack it goes into, on this shelf, with all its smaller steps. It goes in strip by strip, one strip a picture on the screen, so nobody notices the work
    async put(pic, size, to, layer, pour, beat) {
      if (was !== size) { was = size; if (src) { gl.deleteTexture(src); gl.deleteTexture(out); } src = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, src); gl.texStorage2D(gl.TEXTURE_2D, Math.log2(size) + 1, gl.RGBA8, size, size); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST_MIPMAP_NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST); out = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, out); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32UI, size / 4, size / 4); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pbo); gl.bufferData(gl.PIXEL_PACK_BUFFER, size * size, gl.STREAM_COPY); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); }
      await pour(pic, size, (y, h) => { gl.bindTexture(gl.TEXTURE_2D, src); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, y, size, h, gl.RGBA, gl.UNSIGNED_BYTE, pic); }); gl.bindTexture(gl.TEXTURE_2D, src); gl.generateMipmap(gl.TEXTURE_2D); await beat();
      const ready = () => { for (const c of [gl.BLEND, gl.DEPTH_TEST, gl.CULL_FACE, gl.SCISSOR_TEST, gl.STENCIL_TEST]) gl.disable(c); gl.colorMask(true, true, true, true); gl.useProgram(pr); gl.uniform1i(uT, 0); gl.bindVertexArray(vao); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, out, 0); };
      const some = (l, w, n, y, h) => { gl.bindTexture(gl.TEXTURE_2D, src); gl.uniform1i(uL, l); gl.viewport(0, 0, n, n); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, y, n, h); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pbo); gl.readPixels(0, y, n, h, gl.RGBA_INTEGER, gl.UNSIGNED_INT, 0); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, pbo); gl.bindTexture(gl.TEXTURE_2D_ARRAY, to); gl.compressedTexSubImage3D(gl.TEXTURE_2D_ARRAY, l, 0, y * 4, layer, w, Math.min(w, h * 4), 1, format, n * h * 16, 0); gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, null); };
      const n0 = size >> 2, bit = n0 >> 2; for (let y = 0; y < n0; y += bit) { ready(); some(0, size, n0, y, bit); await beat(); }
      ready(); for (let l = 1, w = size >> 1; w >= 1; l++, w >>= 1) { const n = Math.max(1, w >> 2); some(l, w, n, 0, n); } await beat();
    },
    end() { for (const t of [src, out]) if (t) gl.deleteTexture(t); gl.deleteBuffer(pbo); gl.deleteFramebuffer(fb); gl.deleteVertexArray(vao); gl.deleteProgram(pr); } };
}
