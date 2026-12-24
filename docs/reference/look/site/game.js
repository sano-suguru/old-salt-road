'use strict'
const K = 30,
  W = 1280,
  H = 780,
  S0 = 0.2,
  SE = 0.6428,
  CE = 0.766,
  A = 0.61
const ca = Math.cos(A),
  sa = Math.sin(A)
const st = (a, b, z = 0) => [20.5 + ca * a - sa * b, 17.2 + sa * a + ca * b, z]
const HO = st(-8.6, 6.4),
  HX = 3.8,
  HY = 2.9,
  HH = 2.75
const toHouse = (x, y) => {
  const u = x - HO[0],
    v = y - HO[1]
  return [ca * u + sa * v, -sa * u + ca * v]
}
const fromHouse = (l, m, z = 0) => [HO[0] + ca * l - sa * m, HO[1] + sa * l + ca * m, z]
const canvas = document.getElementById('c'),
  msg = document.getElementById('msg')
const gl = canvas.getContext('webgl2', {
  antialias: false,
  alpha: false,
  powerPreference: 'high-performance',
  preserveDrawingBuffer: true,
})
if (!gl) {
  msg.textContent = 'この見本を動かすには、WebGL2に対応したブラウザが必要です。'
  throw Error('webgl2')
}
const LAY = ['f0', 'l0', 'i0', 'j0'],
  CH = 'andefg'
const SHEET = {
  heroa: [80, 88, 40, 74],
  herob: [80, 88, 40, 74],
  heroc: [80, 88, 40, 74],
  cult: [84, 104, 42, 90],
  dead: [72, 72, 36, 60],
  deadb: [72, 72, 36, 60],
  deadc: [72, 80, 36, 68],
  lank: [116, 116, 58, 92],
  crawl: [72, 56, 36, 40],
  tower: [250, 360, 125, 300],
}
const NAMES = Object.keys(SHEET)
let got = 0
const load = async (n) => {
  const q = await fetch('img/' + n + '.webp')
  if (!q.ok) throw Error(n + ' ' + q.status)
  const i = await createImageBitmap(await q.blob(), {
    colorSpaceConversion: 'none',
    premultiplyAlpha: 'none',
  })
  msg.textContent = `読み込んでいます ${++got} / ${LAY.length * 6 + NAMES.length * 3 + 1}`
  return i
}
const still = matchMedia('(prefers-reduced-motion: reduce)').matches
const sh = (t, s) => {
  const o = gl.createShader(t)
  gl.shaderSource(
    o,
    '#version 300 es\nprecision highp float;precision highp int;precision highp sampler2DArray;\n' +
      s,
  )
  gl.compileShader(o)
  if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(o))
  return o
}
const prog = (v, f) => {
  const p = gl.createProgram()
  gl.attachShader(p, sh(gl.VERTEX_SHADER, v))
  gl.attachShader(p, sh(gl.FRAGMENT_SHADER, f))
  gl.linkProgram(p)
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p))
  const u = {}
  const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS)
  for (let i = 0; i < n; i++) {
    const a = gl.getActiveUniform(p, i).name
    u[a.replace('[0]', '')] = gl.getUniformLocation(p, a)
  }
  return { p, u }
}
const COM = `
const float SE=.6428,CE=.7660,K=30.,H=780.,S0=.2;
float bay(ivec2 p){int x=p.x&3,y=p.y&3;int v=((x^y)&1)*8+(y&1)*4+(((x^y)>>1)&1)*2+((y>>1)&1);return (float(v)+.5)/16.;}
uint hu(uint x){x^=x>>16;x*=2246822519u;x^=x>>13;x*=3266489917u;x^=x>>16;return x;}
float hh(ivec2 p){return float(hu(uint(p.x)*73856093u^hu(uint(p.y)))&0xffffffu)/16777216.;}
float vn(vec2 p){ivec2 i=ivec2(floor(p));vec2 f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hh(i),hh(i+ivec2(1,0)),f.x),mix(hh(i+ivec2(0,1)),hh(i+ivec2(1,1)),f.x),f.y);}
`
const FULL = 'void main(){vec2 p=vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.;gl_Position=vec4(p,0,1);}'
const OUT =
  'layout(location=0)out vec4 oA;layout(location=1)out vec4 oN;layout(location=2)out vec4 oZ;layout(location=3)out vec4 oM;'
const PACK =
  'vec4 pk(vec3 e,vec3 f,vec3 g){ivec4 a=ivec4(vec4(e,f.x)*7.+.5),b=ivec4(vec4(f.yz,g.xy)*7.+.5);return vec4(a*16+b)/255.;}'
// 背景。階と、手前を切った版を画素ごとに選ぶ
const bgP = prog(
  FULL,
  COM +
    OUT +
    PACK +
    `
uniform sampler2DArray T;uniform ivec2 cam;uniform int size_y;uniform vec3 hero;uniform float rev;uniform vec4 lay;uniform float dimOut;
void main(){ivec2 s=ivec2(gl_FragCoord.x,size_y-1-int(gl_FragCoord.y)),w=s+cam;w=clamp(w,ivec2(0),ivec2(1279,779));float b=bay(w);
int L=0;ivec2 q=w-ivec2(100,180);if(q.x>=0&&q.y>=0&&q.x<380&&q.y<360){L=b<lay.w?int(lay.y):int(lay.x);}
vec4 d=texelFetch(T,ivec3(w,L*6+2),0);if(L>1){vec4 d0=texelFetch(T,ivec3(w,2),0);if(texelFetch(T,ivec3(w,L*6+5),0).b<.5&&abs(d.r-d0.r)<.003&&abs((d.r-d0.r)*65280.+(d.g-d0.g)*255.)<300.){L=0;d=d0;}}
if(L==0&&rev>0.&&lay.y<.5){float su=(H-float(w.y)-.5)/K+S0;float zr=(su-hero.y*SE)/CE;float z=(d.r*65280.+d.g*255.)/65535.*32.-2.;vec2 c=vec2(hero.x*K,H-(hero.y*SE+(hero.z+.8)*CE-S0)*K);float r=length((vec2(w)-c)*vec2(1.,.82));if(z>zr+.45&&r<rev*(.88+.16*b)){L=1;d=texelFetch(T,ivec3(w,8),0);}}
vec3 a=texelFetch(T,ivec3(w,L*6),0).rgb,n=texelFetch(T,ivec3(w,L*6+1),0).rgb,e=texelFetch(T,ivec3(w,L*6+3),0).rgb,f=texelFetch(T,ivec3(w,L*6+4),0).rgb,g=texelFetch(T,ivec3(w,L*6+5),0).rgb;
float z=(d.r*65280.+d.g*255.)/65535.*32.-2.;if(g.b<.5)a*=1.-dimOut*.42;
oA=vec4(a,d.b);oN=vec4(n,0.);oZ=vec4(d.rg,0,1);oM=pk(e,f,g);gl_FragDepth=1.-(z+2.)/34.;}`,
)
const spP = prog(
  COM +
    PACK +
    `
uniform sampler2DArray T;uniform ivec2 cam;uniform vec2 size;uniform vec4 cell;uniform vec4 org;uniform vec3 pos;uniform int lv;flat out vec4 mk;out vec2 uv;out vec2 wp;
void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1);vec2 f=floor(vec2(pos.x*K,H-(pos.y*SE+pos.z*CE-S0)*K)+.5);vec2 s=f-org.xy+q*cell.zw;uv=cell.xy+q*cell.zw;vec2 v=(s-vec2(cam))/size*2.-1.;gl_Position=vec4(v.x,-v.y,0,1);
ivec2 w=clamp(ivec2(f)+ivec2(0,-1),ivec2(0),ivec2(1279,779));vec3 e=vec3(0),ff=vec3(0),g=vec3(0);for(int i=0;i<5;i++){ivec2 o=clamp(w+ivec2((i-2)*4,(i&1)*3),ivec2(0),ivec2(1279,779));e+=texelFetch(T,ivec3(o,lv*6+3),0).rgb;ff+=texelFetch(T,ivec3(o,lv*6+4),0).rgb;g+=texelFetch(T,ivec3(o,lv*6+5),0).rgb;}mk=vec4(1);mk=pk(e/5.,ff/5.,vec3(g.xy/5.,0));wp=f;}`,
  COM +
    OUT +
    `uniform sampler2D SA,SN,SD;uniform vec3 pos;uniform vec2 fade;uniform vec3 tint;flat in vec4 mk;in vec2 uv;in vec2 wp;
void main(){ivec2 p=ivec2(uv);vec4 d=texelFetch(SD,p,0);if(d.b<.01)discard;if(fade.x<1.&&bay(p)+.35*vn(vec2(p)*.2)>fade.x*1.35)discard;float z=(d.r*65280.+d.g*255.)/65535.*32.-2.+pos.z;if(d.b>.5&&fade.y<.5)d.b=.1;
vec4 a=texelFetch(SA,p,0),n=texelFetch(SN,p,0);oA=vec4(mix(a.rgb,tint,step(.001,dot(tint,tint))*.7),d.b);oN=vec4(n.rgb,1.);float e=clamp((z+2.)/32.,0.,1.)*65535.;oZ=vec4(floor(e/256.)/255.,mod(e,256.)/255.,0,1);oM=mk;gl_FragDepth=1.-(z+2.)/34.;}`,
)
// 光。段階に分けた明るさへ丸め、網点でつなぐ
const ltP = prog(
  FULL,
  COM +
    `
uniform sampler2D GA,GN,GZ,GM,GR;uniform ivec2 cam;uniform int size_y;uniform vec3 LP[10],LC[10];uniform float LR[10];uniform vec3 sunC,ambC;uniform vec4 ch[10];uniform int nch;uniform float time,beat,fog,rain,expo;uniform int lvl;uniform vec3 hero;out vec4 o;
float blockd(vec2 p){vec4 g=texture(GR,p/vec2(44.,42.));return ((lvl==0?g.r:g.g)-.5)*4.;}
float body(vec3 P,vec3 L,bool dir){vec2 d=dir?L.xy:L.xy-P.xy;float dz=dir?L.z:L.z-P.z;float dd=dot(d,d);float s=1.;for(int i=0;i<nch;i++){vec4 c=ch[i];vec2 v=c.xy-P.xy;float t=dot(v,d)/max(dd,1e-4);if(t<.0||(!dir&&t>.93))continue;float q=length(v-d*t);float r=.17+.03*c.w;float zz=P.z+dz*t-c.z;if(q<r&&zz<c.w&&length(v)>.16)s=min(s,smoothstep(r*.7,r,q)*.8+.12);}return s;}
void main(){ivec2 s=ivec2(gl_FragCoord.xy);vec4 a=texelFetch(GA,s,0),n4=texelFetch(GN,s,0),zz=texelFetch(GZ,s,0);ivec2 w=ivec2(s.x,size_y-1-s.y)+cam;ivec4 m=ivec4(texelFetch(GM,s,0)*255.+.5);vec4 m1=vec4(m/16)/7.,m2=vec4(m%16)/7.;
float z=(zz.r*65280.+zz.g*255.)/65535.*32.-2.;float su=(H-float(w.y)-.5)/K+S0;vec3 P=vec3((float(w.x)+.5)/K,(su-z*CE)/SE,z);vec2 nv=n4.xy*2.-1.;float nz=sqrt(max(0.,1.-dot(nv,nv)));vec3 N=vec3(nv.x,nv.y*SE-nz*CE,nv.y*CE+nz*SE);float ao=n4.z;bool ch1=n4.w>.5;
float em=a.a>.5?(a.a*255.-128.)/80.:0.,wet=a.a>.5?0.:a.a*2.1;wet=min(1.,wet*(.7+.6*rain));
vec3 C=ambC*(.55+.45*N.z)*pow(ao,1.3);vec3 V=vec3(0,-CE,SE);
vec3 sd=normalize(vec3(-.62,-.30,.72));float sv=m1.x*(ch1?1.:body(P,sd,true));C+=max(dot(N,sd),0.)*sv*sunC;C+=pow(max(dot(N,normalize(sd+V)),0.),18.)*wet*sv*sunC*.5;
if(ch1)C+=pow(1.-nz,2.5)*sunC*.5*max(0.,nv.y*.6+.6)+(ambC+sunC*.18)*.26*(distance(P.xy,hero.xy)<.75?1.:.35);
for(int i=0;i<10;i++){vec3 D=LP[i]-P;float l=length(D);if(l>LR[i])continue;D/=l;float v=i==0?m1.y:i==1?m1.z:i==2?m1.w:i==3?m2.x:i==4?m2.y:i==5?m2.z:i==6?m2.w:1.;
 if(i==7){vec2 d=LP[7].xy-P.xy;float L=length(d);d/=max(L,1e-3);float t=.24;if(!ch1)t+=.12;float k=1.;for(int j=0;j<16;j++){if(t>L-.1)break;float q=blockd(P.xy+N.xy*.12+d*t);if(q<.02){k=0.;break;}k=min(k,6.*q/t+.25);t+=max(q,.10);}v=z>LP[7].z+1.2?mix(k,1.,.25):k;}
 if(v<.02)continue;if(!(ch1&&i==7))v*=ch1?1.:body(P,LP[i],false);float q=pow(1.-l/LR[i],1.6);if(ch1&&i>7&&P.z>4.)q*=.32;float df=max(dot(N,D),0.);if(ch1)df=df*.8+.2;C+=df*q*v*LC[i];C+=pow(max(dot(N,normalize(D+V)),0.),22.)*wet*q*v*LC[i]*1.3;}
float I=max(C.r,max(C.g,C.b));float b=bay(w)-.5;float q=floor(sqrt(I)*9.+.5+b*.55)/9.;q*=q;vec3 c=a.rgb*C/max(I,1e-4)*q*expo;
if(em>0.){bool bl=a.r>a.g*3.2&&!ch1;float wv=bl?.5+3.*exp(-pow(fract(time*.19-length(P.xy-vec2(23.,24.))*.045)*7.-1.,2.)):1.;if(bl)wv*=mix(1.,.12,smoothstep(.55,.95,sunC.r));c+=a.rgb*em*1.55*wv;}
{vec2 g=vec2(LP[1].x*K,H-(LP[1].y*SE+1.22*CE-S0)*K);vec2 r=vec2(w)-g;float up=-r.y;if(abs(r.x)<14.&&up>-3.&&up<34.){float nn=vn(vec2(r.x*.22+sin(time*3.+up*.2)*.7,-up*.17-0.+time*-0.)+vec2(0.,time*5.5))*.65+vn(vec2(r.x*.5,up*-.4+time*9.))*.35;float sh=nn*1.55-abs(r.x)*(.045+.0035*max(up,0.))-max(up,0.)*.034;if(sh>.30)c=mix(vec3(.95,.30,.10),mix(vec3(1.25,.62,.18),vec3(1.5,1.15,.55),step(.62,sh)),step(.44,sh));else if(up>8.&&hh(ivec2(int(r.x)+90,int(up+time*-26.)))>.985)c+=vec3(1.,.45,.12)*.8;}}
// 地を這う霧と、灯りのにじみ
float f1=vn(P.xy*.42+vec2(time*.10,time*.04))*.6+vn(P.xy*1.1-vec2(time*.13,0.))*.4;float mist=fog*smoothstep(.42,.85,f1)*smoothstep(2.4,0.,z)*.55;mist=floor(mist*8.+bay(w))/8.;c=mix(c,(ambC*1.5+sunC*.22)*.62+C*.10,mist);
for(int i=0;i<10;i++){vec2 g=vec2(LP[i].x*K,H-(LP[i].y*SE+LP[i].z*CE-S0)*K);float l=length(vec2(w)-g)/(LR[i]*K*.42);if(l<1.&&!(i==3&&lvl==1)){float g1=pow(1.-l,2.2)*(i>7?.16:.34);g1=floor(g1*16.+bay(w))/16.;c+=LC[i]*g1*.33*(1.+rain*.3);}}
if(rain>0.){for(int k=0;k<2;k++){float sp=k==0?330.:250.;vec2 r=vec2(w)+vec2(0.,0.);r.x+=r.y*.12;int cx=int(floor(r.x));float ph=hh(ivec2(cx,k+7));if(ph>.93-.0*float(k)){float yy=r.y-time*sp-ph*9000.;float le=k==0?9.:6.;float cyc=mod(yy,150.+ph*90.);if(cyc>1.&&cyc<le+1.)c+=(ambC*1.2+sunC*.4)*.28*rain;}}
 float t=floor(time*9.);if(z<.25&&N.z>.7&&hh(ivec2(w)/2+ivec2(int(t)*37,int(t)*91))>.9988)c+=(ambC+sunC*.5)*.5*rain;}
o=vec4(c,1);}`,
)
const poP = prog(
  FULL,
  COM +
    `uniform sampler2D C;uniform vec2 size;uniform float hurt,beat,vig;out vec4 o;
void main(){ivec2 s=ivec2(gl_FragCoord.xy);vec3 c=texelFetch(C,s,0).rgb;vec2 v=(gl_FragCoord.xy/size-.5)*vec2(1.05,1.);float d=dot(v,v);c*=1.-vig*smoothstep(.10,.56,d+(bay(s)-.5)*.03)*(1.+beat*.35);c=c/(1.+.16*c);c+=vec3(.35,.02,.05)*hurt*smoothstep(.08,.4,d);c=pow(clamp(c,0.,1.),vec3(.88));c=floor(c*48.+.5)/48.;o=vec4(c,1);}`,
)
const tex = (u, i, lin) => {
  const t = gl.createTexture()
  gl.activeTexture(gl.TEXTURE0 + u)
  gl.bindTexture(gl.TEXTURE_2D, t)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, i)
  for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER])
    gl.texParameteri(gl.TEXTURE_2D, k, lin ? gl.LINEAR : gl.NEAREST)
  for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
    gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE)
  return t
}
let grid, gridTex, arr
const sheets = {}
let RW = 640,
  RH = 360,
  fbo,
  fbo2,
  G = [],
  lit
function resize() {
  const dpr = devicePixelRatio || 1,
    dw = Math.round(innerWidth * dpr),
    dh = Math.round(innerHeight * dpr),
    s = Math.max(1, Math.round(Math.min(dw / 640, dh / 360) + (dw < dh ? 0.9 : 0)))
  RW = Math.min(W, Math.ceil(dw / s))
  RH = Math.min(H, Math.ceil(dh / s))
  canvas.width = RW
  canvas.height = RH
  canvas.style.width = (RW * s) / dpr + 'px'
  canvas.style.height = (RH * s) / dpr + 'px'
  const mk = (f) => {
    const t = gl.createTexture()
    gl.activeTexture(gl.TEXTURE9)
    gl.bindTexture(gl.TEXTURE_2D, t)
    gl.texStorage2D(gl.TEXTURE_2D, 1, f, RW, RH)
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER])
      gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST)
    return t
  }
  G.forEach((t) => gl.deleteTexture(t))
  if (lit) gl.deleteTexture(lit)
  fbo ??= gl.createFramebuffer()
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo)
  G = [0, 1, 2, 3].map((i) => {
    const t = mk(gl.RGBA8)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0)
    return t
  })
  gl.drawBuffers([0, 1, 2, 3].map((i) => gl.COLOR_ATTACHMENT0 + i))
  const r = gl.createRenderbuffer()
  gl.bindRenderbuffer(gl.RENDERBUFFER, r)
  gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, RW, RH)
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, r)
  fbo2 ??= gl.createFramebuffer()
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo2)
  const hf = gl.getExtension('EXT_color_buffer_float')
  lit = mk(hf ? gl.RGBA16F : gl.RGBA8)
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, lit, 0)
}
// 動き
const hero = { x: 0, y: 0, z: 0, fl: 0, d: 7, t: 0, mv: 0, sw: -1, hurt: 0, rev: 0 }
;[hero.x, hero.y] = st(-6.8, 0.8)
const cam = { x: 0, y: 0, on: false },
  view = { from: 0, to: 0, k: 1 }
const folk = [
  { n: 'dead', p: st(1.6, 0.8), hp: 3 },
  { n: 'deadb', p: st(7.2, 2.2), hp: 4 },
  { n: 'deadc', p: st(9.0, -0.6), hp: 3 },
  { n: 'deadc', p: st(-14.6, 1.2), hp: 3 },
  { n: 'crawl', p: st(3.2, -2.4), hp: 2 },
  { n: 'lank', p: st(17.5, -0.6), hp: 6 },
  { n: 'cult', p: st(8.6, 0.6), hp: 4 },
  { n: 'cult', p: st(10.2, -1.4), hp: 4 },
  { n: 'cult', p: st(-13, 0.4), hp: 4 },
  ...Array.from({ length: 26 }, (_, i) => ({
    n: ['dead', 'deadb', 'deadc'][(i * 7 + (i >> 2)) % 3],
    p: st(
      -1.5 + (i % 9) * 1.75 + Math.sin(i * 5) * 0.5,
      -1.4 + Math.floor(i / 9) * 1.5 + Math.cos(i * 3) * 0.4,
    ),
    hp: 3,
    mob: true,
  })),
].map((f, i) =>
  Object.assign(f, {
    x: f.p[0],
    y: f.p[1],
    hx: f.p[0],
    hy: f.p[1],
    z: 0,
    d: 5,
    t: (i * 0.37) % 1,
    hit: 0,
    atk: -1,
    fade: 1,
    kx: 0,
    ky: 0,
    wait: i,
  }),
)
const tower = { n: 'tower', x: 0, y: 0, z: 0, t: 0, s: 0, foot: 0, d: 0 }
const keys = new Set()
let mob = 0,
  who = 1,
  drag = null,
  tod = 2,
  time = 0,
  shake = 0
const at = (x, y, fl) => {
  const u = x * 10 - 0.5,
    v = y * 10 - 0.5,
    i = Math.floor(u),
    j = Math.floor(v),
    a = u - i,
    b = v - j
  if (i < 6 || j < 8 || i > 420 || j > 372) return -1
  const g = (p, q) => (grid[((j + q) * 440 + i + p) * 4 + fl] / 255 - 0.5) * 4
  return (g(0, 0) * (1 - a) + g(1, 0) * a) * (1 - b) + (g(0, 1) * (1 - a) + g(1, 1) * a) * b
}
const free = (x, y, fl, r = 0.24) => at(x, y, fl) > r
const stair = (x, y) => {
  const [l, m] = toHouse(x, y)
  return Math.abs(m - (HY - 0.75)) < 0.5 && l > -1 && l < 2.98
    ? HH * Math.min(1, Math.max(0, (2.9 - l) / 3.7))
    : -1
}
const within = (x, y) => {
  const [l, m] = toHouse(x, y)
  return Math.abs(l) < HX && Math.abs(m + (hero.fl ? 0.2 : 0)) < HY + (hero.fl ? 0.2 : 0)
}
function step(o, dx, dy) {
  const try1 = (x, y) => {
    const a = stair(o.x, o.y),
      b = stair(x, y)
    if (o === hero && ((a >= 0 && hero.on) || b >= 0)) {
      const z = b >= 0 ? b : o.z
      if (b >= 0 && Math.abs(z - o.z) < 0.55) return true
      if (b < 0) {
        if (o.z < 0.45) return free(x, y, 0)
        if (o.z > HH - 0.35) return free(x, y, 1, 0.1)
        return false
      }
      return false
    }
    const v = at(x, y, o.fl || 0)
    return v > (o === hero ? 0.24 : 0.2) || (v > 0 && v > at(o.x, o.y, o.fl || 0) + 0.0004)
  }
  const mv = (x, y) => {
    o.x = x
    o.y = y
    if (o === hero) {
      const b = stair(x, y)
      if (b >= 0 && (hero.on || Math.abs(b - o.z) < 0.55)) {
        hero.on = true
        o.z = b
      } else {
        if (hero.on) hero.fl = o.z > HH * 0.5 ? 1 : 0
        hero.on = false
        o.z = hero.fl ? HH : within(x, y) ? 0.12 : 0
      }
    }
  }
  if (try1(o.x + dx, o.y + dy)) mv(o.x + dx, o.y + dy)
  else if (try1(o.x + dx, o.y)) mv(o.x + dx, o.y)
  else if (try1(o.x, o.y + dy)) mv(o.x, o.y + dy)
  else return false
  return true
}
const dirOf = (x, y) => (Math.round(Math.atan2(y, x) / (Math.PI / 4)) + 8) % 8
function swing() {
  if (hero.sw < 0) {
    hero.sw = 0
    hero.done = false
    startAudio(false)
  }
}
const held = (...a) => a.some((q) => keys.has(q))
const pixels = (i) => {
  const c = new OffscreenCanvas(i.width, i.height).getContext('2d', { willReadFrequently: true })
  c.drawImage(i, 0, 0)
  return c.getImageData(0, 0, i.width, i.height).data
}
function update(dt) {
  time += dt
  let ix = 0,
    iy = 0
  if (held('KeyD', 'ArrowRight')) ix++
  if (held('KeyA', 'ArrowLeft')) ix--
  if (held('KeyW', 'ArrowUp')) iy++
  if (held('KeyS', 'ArrowDown')) iy--
  if (drag && drag.go) {
    ix = drag.x
    iy = drag.y
  }
  const l = Math.hypot(ix, iy)
  hero.mv = 0
  if (hero.sw >= 0) {
    const p = hero.sw
    hero.sw += dt * 1.55
    if (p < 0.5 && hero.sw >= 0.5) {
      shake = Math.max(shake, 0.5)
      thud(0.5, 90)
      const a = (hero.d * Math.PI) / 4
      const tx = hero.x + Math.cos(a) * 0.85,
        ty = hero.y + Math.sin(a) * 0.85
      for (const f of folk)
        if (f.hp > 0 && !(f.mob && !mob) && !hero.fl && Math.hypot(f.x - tx, f.y - ty) < 1.0) {
          f.hp--
          f.hit = 0.16
          f.kx = Math.cos(a) * 3.4
          f.ky = Math.sin(a) * 3.4
          f.wait = 0.8
          shake = 1
        }
    }
    if (hero.sw >= 1) hero.sw = -1
  } else if (l > 0.2) {
    const v = (2.35 * dt) / Math.max(1, l)
    const ox = hero.x,
      oy = hero.y
    hero.d = dirOf(ix, iy)
    step(hero, ix * v, iy * v * 1.08)
    const m = Math.hypot(hero.x - ox, hero.y - oy)
    const p = hero.t
    hero.mv = m > 0.002 ? 1 : 0
    hero.t += m * 0.62
    if (Math.floor(p * 2) !== Math.floor(hero.t * 2)) thud(0.1, 170)
  }
  hero.idle = (hero.idle || 0) + dt * 0.35
  hero.hurt = Math.max(0, hero.hurt - dt * 1.4)
  for (const f of folk) {
    if (f.mob && !mob) continue
    f.hit = Math.max(0, f.hit - dt)
    if (f.hp <= 0) {
      f.fade -= dt * 0.8
      if (f.fade < -6) {
        f.hp = 3
        f.fade = 1
        f.x = f.hx
        f.y = f.hy
      }
      continue
    }
    if (Math.hypot(f.kx, f.ky) > 0.1) {
      step(f, f.kx * dt, f.ky * dt)
      f.kx *= Math.exp(-7 * dt)
      f.ky *= Math.exp(-7 * dt)
    }
    f.wait -= dt
    const dx = hero.x - f.x,
      dy = hero.y - f.y,
      D = Math.hypot(dx, dy)
    if (f.wait > 0) continue
    if (f.atk >= 0) {
      const p = f.atk
      f.atk += dt * 1.3
      if (p < 0.5 && f.atk >= 0.5 && D < 1.15 && !hero.fl && !hero.on) {
        hero.hurt = 1
        shake = Math.max(shake, 0.6)
      }
      if (f.atk >= 1) {
        f.atk = -1
        f.wait = 0.7 + Math.random()
      }
      continue
    }
    let gx = f.gx ?? 0,
      gy = f.gy ?? 0
    const near =
      D < (f.n === 'lank' ? 9 : f.n === 'cult' ? 4 : 5.2) && !hero.fl && !within(hero.x, hero.y)
    if (near) {
      gx = dx / D
      gy = dy / D
    } else if (!f.turn || (f.turn -= dt) <= 0) {
      f.turn = 3 + Math.random() * 4
      const a = Math.atan2(f.hy - f.y, f.hx - f.x) + (Math.random() - 0.5) * 3
      f.gx = gx = Math.cos(a)
      f.gy = gy = Math.sin(a)
      if (Math.random() < 0.4) f.wait = 1 + Math.random() * 3
    }
    for (const o of folk)
      if (o !== f && o.hp > 0 && !(o.mob && !mob)) {
        const X = f.x - o.x,
          Y = f.y - o.y,
          L = Math.hypot(X, Y)
        if (L < 0.55 && L > 0.001) step(f, (X / L) * dt * 0.5, (Y / L) * dt * 0.5)
      }
    if (D < 0.8 && f.n.startsWith('dead') && near) {
      f.atk = 0
      continue
    }
    if (D < 0.75 && near) {
      if (f.n !== 'lank' && hero.hurt <= 0) hero.hurt = 1
      continue
    }
    // 足を引く間だけ止まる。這う死者は手をついた時に進む
    const u = f.t % 1
    const v = f.n.startsWith('dead')
      ? (u < 0.3 ? 1.5 : u < 0.45 ? 0.12 : 0.62) * (near ? 1.05 : 0.6)
      : f.n === 'crawl'
        ? (0.25 + 1.5 * Math.pow(Math.abs(Math.sin(f.t * Math.PI * 2)), 2)) * (near ? 1.2 : 0.5)
        : f.n === 'cult'
          ? near
            ? 0.95
            : 0.5
          : 0.85 * (0.4 + Math.abs(Math.sin(f.t * 6.283)))
    f.d = dirOf(gx, gy)
    if (!step(f, gx * v * dt, gy * v * dt)) f.turn = 0
    f.t +=
      dt *
      (f.n.startsWith('dead') ? (near ? 0.62 : 0.38) : f.n === 'crawl' ? (near ? 1.0 : 0.45) : 0.46)
  }
  // 歩く鐘楼。家並みの向こうを行き来する
  tower.s = (tower.s + dt * 0.95) % 116
  const q = tower.s < 58 ? tower.s : 116 - tower.s
  const tp = st(20 - q, 0.9)
  tower.x = tp[0]
  tower.y = tp[1]
  tower.d = tower.s < 58 ? 0 : 1
  const pf = Math.floor(tower.t * 2)
  tower.t += dt * 0.26
  if (Math.floor(tower.t * 2) !== pf) {
    const D = Math.hypot(tower.x - hero.x, tower.y - hero.y)
    shake = Math.max(shake, 1.1 * Math.max(0, 1 - D / 24))
    thud(0.75 * Math.max(0.15, 1 - D / 26), 42)
  }
  shake = Math.max(0, shake - dt * 2.6)
  const ins = hero.on || within(hero.x, hero.y)
  const want = ins ? (hero.z > HH * 0.55 ? 3 : 2) : 0
  if (want !== view.to && view.k >= 1) {
    view.from = view.to
    view.to = want
    view.k = 0
  }
  view.k = Math.min(1, view.k + dt * 4)
  // 手前の建物に隠れた時だけ透かす
  let hid = false
  if (!ins) {
    const px = Math.round(hero.x * K),
      su = (hero.y * SE + (hero.z + 1) * CE - S0) * K,
      py = Math.round(H - su)
    let c = 0
    for (const [a, b] of [
      [0, 0],
      [-7, 6],
      [7, 6],
      [0, 18],
      [0, -14],
    ]) {
      const i = (py + b) * W + px + a
      if (i >= 0 && i < W * H && zf[i] > hero.z + 1 - b / K / CE + 0.5) c++
    }
    hid = c >= 2
  }
  hero.rev += ((hid ? 58 : 0) - hero.rev) * Math.min(1, dt * 7)
  if (!hid && hero.rev < 2) hero.rev = 0
  const la = (hero.d * Math.PI) / 4,
    cx = hero.x * K + Math.cos(la) * 26 - RW / 2,
    cy =
      H -
      (hero.y * SE + (hero.z + 0.8) * CE - S0) * K -
      Math.sin(la) * 20 -
      RH / 2 -
      (cam.lift =
        (cam.lift || 0) +
        ((!ins && Math.hypot(tower.x - hero.x, tower.y - hero.y) < 11
          ? Math.min(118, RH * 0.33)
          : 0) -
          (cam.lift || 0)) *
          Math.min(1, dt * 1.6))
  const e = cam.on ? 1 - Math.exp(-3.2 * dt) : 1
  cam.x += (cx - cam.x) * e
  cam.y += (cy - cam.y) * e
  cam.on = true
}
let zf
const TOD = [
  {
    sun: [0.98, 0.95, 0.83],
    amb: [0.4, 0.44, 0.47],
    l: 0.55,
    fog: 0.5,
    rain: 0,
    ex: 1.12,
    vig: 0.55,
  },
  {
    sun: [1.3, 0.56, 0.3],
    amb: [0.25, 0.2, 0.29],
    l: 0.9,
    fog: 0.75,
    rain: 0,
    ex: 1.1,
    vig: 0.8,
  },
  {
    sun: [0.5, 0.64, 0.79],
    amb: [0.165, 0.2, 0.265],
    l: 1.12,
    fog: 0.8,
    rain: 1,
    ex: 1.25,
    vig: 1,
  },
]
const cur = structuredClone(TOD[2])
function draw(dt) {
  const T = TOD[tod],
    q = Math.min(1, dt * 3)
  for (const k in T)
    if (Array.isArray(T[k])) T[k].forEach((v, i) => (cur[k][i] += (v - cur[k][i]) * q))
    else cur[k] += (T[k] - cur[k]) * q
  if (still) shake = 0
  const sx = shake * Math.sin(time * 61) * 2.2,
    sy = shake * Math.cos(time * 53) * 2.2
  const cx = Math.round(Math.min(W - RW, Math.max(0, cam.x + sx))),
    cy = Math.round(Math.min(H - RH, Math.max(0, cam.y + sy)))
  gl.viewport(0, 0, RW, RH)
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo)
  gl.enable(gl.DEPTH_TEST)
  gl.depthFunc(gl.ALWAYS)
  gl.activeTexture(gl.TEXTURE0)
  gl.bindTexture(gl.TEXTURE_2D_ARRAY, arr)
  let p = bgP
  gl.useProgram(p.p)
  gl.uniform1i(p.u.T, 0)
  gl.uniform2i(p.u.cam, cx, cy)
  gl.uniform1i(p.u.size_y, RH)
  gl.uniform3f(p.u.hero, hero.x, hero.y, hero.z)
  gl.uniform1f(p.u.rev, hero.rev)
  gl.uniform4f(p.u.lay, view.from, view.to, 0, view.k)
  gl.uniform1f(p.u.dimOut, view.to ? view.k : 0)
  gl.drawArrays(gl.TRIANGLES, 0, 3)
  gl.depthFunc(gl.LESS)
  p = spP
  gl.useProgram(p.p)
  gl.uniform1i(p.u.T, 0)
  gl.uniform2i(p.u.cam, cx, cy)
  gl.uniform2f(p.u.size, RW, RH)
  gl.uniform1i(p.u.SA, 1)
  gl.uniform1i(p.u.SN, 2)
  gl.uniform1i(p.u.SD, 3)
  const spr = (n, x, y, z, d, f, lv, fade = 1, hit = 0) => {
    const s = SHEET[n]
    sheets[n].forEach((t, i) => {
      gl.activeTexture(gl.TEXTURE1 + i)
      gl.bindTexture(gl.TEXTURE_2D, t)
    })
    gl.uniform4f(p.u.cell, f * s[0], d * s[1], s[0], s[1])
    gl.uniform4f(p.u.org, s[2], s[3], 0, 0)
    gl.uniform3f(p.u.pos, x, y, z)
    gl.uniform1i(p.u.lv, lv)
    gl.uniform2f(p.u.fade, fade, 1)
    gl.uniform3f(p.u.tint, hit ? 1 : 0, hit ? 0.9 : 0, hit ? 0.8 : 0)
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
  }
  const lv = view.to
  spr(
    'hero' + 'abc'[who],
    hero.x,
    hero.y,
    hero.z,
    hero.d,
    hero.sw >= 0
      ? 12 + Math.min(7, Math.floor(hero.sw * 8))
      : hero.mv
        ? 4 + (Math.floor(hero.t * 8) % 8)
        : Math.floor(hero.idle * 4) % 4,
    lv,
  )
  for (const f of folk) {
    if (f.fade <= 0 || (f.mob && !mob)) continue
    const F = f.n.startsWith('dead')
      ? f.atk >= 0
        ? 12 + Math.min(5, Math.floor(f.atk * 6))
        : Math.floor((f.t % 1) * 12)
      : f.n === 'crawl'
        ? Math.floor((f.t % 1) * 10)
        : Math.floor((f.t % 1) * 12)
    spr(f.n, f.x, f.y, 0, f.d, F, lv, f.fade, f.hit > 0)
  }
  spr('tower', tower.x, tower.y, 0, tower.d, Math.floor((tower.t % 1) * 12), 0)
  gl.disable(gl.DEPTH_TEST)
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo2)
  p = ltP
  gl.useProgram(p.p)
  G.forEach((t, i) => {
    gl.activeTexture(gl.TEXTURE4 + i)
    gl.bindTexture(gl.TEXTURE_2D, t)
  })
  gl.activeTexture(gl.TEXTURE8)
  gl.bindTexture(gl.TEXTURE_2D, gridTex)
  ;['GA', 'GN', 'GZ', 'GM', 'GR'].forEach((n, i) => gl.uniform1i(p.u[n], 4 + i))
  const bt = (time * 0.95) % 5,
    beat = Math.exp(-Math.pow((bt - 0.15) * 7, 2)) + 0.6 * Math.exp(-Math.pow((bt - 0.5) * 7, 2))
  if (bt < (draw.pb ?? 9)) thump()
  draw.pb = bt
  const fl = (i) =>
    (1 + 0.1 * Math.sin(time * 9 + i * 7) + 0.08 * Math.sin(time * 23 + i * 3)) *
    (1 - beat * 0.35) *
    cur.l
  const lamp = fromLamp(),
    a = (hero.d * Math.PI) / 4
  const Ls = [
    [[...lamp], [1, 0.55, 0.2], 2.3 * fl(0), 7.5],
    [st(16, 3, 1.6), [1, 0.48, 0.16], 2.6 * fl(1), 8],
    [[...addv(st(11.9, 4.9, 1.1), sa * 1.1, -ca * 1.1)], [1, 0.52, 0.2], 2.0 * fl(2), 6.2],
    [fromHouse(-1.3, -0.6, 1.45), [1, 0.6, 0.27], 1.7 * fl(3), 5.5],
    [fromHouse(-2.7, -2.2, 3.9), [1, 0.6, 0.27], 1.7 * fl(4), 5.5],
    [st(5.4, -3.3, 1), [1, 0.16, 0.1], (0.7 + beat * 2.2) * (0.5 + cur.l * 0.5), 6.5],
    [st(9, 7, 3.2), [1, 0.3, 0.16], 1.0 * cur.l, 6],
    [
      [
        hero.x + Math.cos(a) * 0.3 - Math.sin(a) * 0.2,
        hero.y + Math.sin(a) * 0.3 + Math.cos(a) * 0.2,
        hero.z + 0.95,
      ],
      [1, 0.66, 0.34],
      (hero.sw >= 0 ? 1.0 : 1.6) * fl(7),
      5.4,
    ],
    [[tower.x, tower.y, 6.6], [0.8, 0.86, 0.42], (1.5 + beat * 1.6) * cur.l, 8.5],
    [[tower.x, tower.y, 4.6], [0.7, 0.72, 0.42], 0.6 * cur.l, 7],
  ]
  gl.uniform3fv(
    p.u.LP,
    Ls.flatMap((l) => l[0]),
  )
  gl.uniform3fv(
    p.u.LC,
    Ls.flatMap((l) => l[1].map((v) => v * l[2])),
  )
  gl.uniform1fv(
    p.u.LR,
    Ls.map((l) => l[3]),
  )
  const cs = [
    [hero.x, hero.y, hero.z, 1.7],
    ...folk
      .filter((f) => f.fade > 0.5 && !(f.mob && !mob))
      .toSorted(
        (f, g) => Math.hypot(f.x - hero.x, f.y - hero.y) - Math.hypot(g.x - hero.x, g.y - hero.y),
      )
      .slice(0, 9)
      .map((f) => [f.x, f.y, 0, f.n === 'crawl' ? 0.4 : f.n === 'lank' ? 2.0 : 1.55]),
  ]
  gl.uniform4fv(p.u.ch, [...cs.flat(), ...Array(40 - cs.length * 4).fill(0)])
  gl.uniform1i(p.u.nch, cs.length)
  gl.uniform2i(p.u.cam, cx, cy)
  gl.uniform1i(p.u.size_y, RH)
  gl.uniform3fv(p.u.sunC, cur.sun)
  gl.uniform3fv(p.u.ambC, cur.amb)
  gl.uniform1f(p.u.time, time)
  gl.uniform1f(p.u.beat, beat)
  gl.uniform1f(p.u.fog, cur.fog * (view.to ? 0.35 : 1))
  gl.uniform1f(p.u.rain, cur.rain * (view.to ? 0 : 1))
  gl.uniform1f(p.u.expo, cur.ex)
  gl.uniform1i(p.u.lvl, hero.z > HH * 0.55 ? 1 : 0)
  gl.uniform3f(p.u.hero, hero.x, hero.y, hero.z)
  gl.drawArrays(gl.TRIANGLES, 0, 3)
  gl.bindFramebuffer(gl.FRAMEBUFFER, null)
  p = poP
  gl.useProgram(p.p)
  gl.activeTexture(gl.TEXTURE9)
  gl.bindTexture(gl.TEXTURE_2D, lit)
  gl.uniform1i(p.u.C, 9)
  gl.uniform2f(p.u.size, RW, RH)
  gl.uniform1f(p.u.hurt, hero.hurt)
  gl.uniform1f(p.u.beat, beat)
  gl.uniform1f(p.u.vig, cur.vig)
  gl.drawArrays(gl.TRIANGLES, 0, 3)
}
const addv = (v, x, y) => [v[0] + x, v[1] + y, v[2]]
const fromLamp = () => {
  const b = st(-6.1, 2.95)
  return [b[0] + sa * 0.9, b[1] - ca * 0.9, 2.55]
}
// 音。押した時だけ鳴らす
let ac, master
function startAudio(on) {
  if (!on || ac) return
  ac = new AudioContext()
  master = ac.createGain()
  master.gain.value = 0.55
  master.connect(ac.destination)
  const b = ac.createBuffer(1, ac.sampleRate * 3, ac.sampleRate),
    d = b.getChannelData(0)
  let l = 0
  for (let i = 0; i < d.length; i++) {
    l = l * 0.93 + (Math.random() * 2 - 1) * 0.07
    d[i] = l * 2.2 + (Math.random() < 0.0009 ? 0.25 : 0)
  }
  const s = ac.createBufferSource()
  s.buffer = b
  s.loop = true
  const g = ac.createGain()
  g.gain.value = 0.1
  startAudio.rain = g
  const f = ac.createBiquadFilter()
  f.type = 'highpass'
  f.frequency.value = 500
  s.connect(f).connect(g).connect(master)
  s.start()
}
function thud(v, f) {
  if (!ac || ac.state !== 'running' || v < 0.03) return
  const t = ac.currentTime,
    o = ac.createOscillator(),
    g = ac.createGain()
  o.frequency.setValueAtTime(f, t)
  o.frequency.exponentialRampToValueAtTime(f * 0.4, t + 0.18)
  g.gain.setValueAtTime(v, t)
  g.gain.exponentialRampToValueAtTime(0.001, t + (f < 60 ? 0.7 : 0.2))
  o.connect(g).connect(master)
  o.start(t)
  o.stop(t + 0.8)
}
function thump() {
  thud(0.5, 58)
  setTimeout(() => thud(0.35, 50), 370)
}
const GAME = new Set([
  'KeyW',
  'KeyA',
  'KeyS',
  'KeyD',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'Space',
])
addEventListener('keydown', (e) => {
  if (e.target.tagName === 'BUTTON' && e.code === 'Space') return
  if (GAME.has(e.code)) {
    e.preventDefault()
    if (e.code === 'Space') swing()
    else keys.add(e.code)
  }
})
addEventListener('keyup', (e) => keys.delete(e.code))
addEventListener('blur', () => {
  keys.clear()
  drag = null
})
canvas.addEventListener('pointerdown', (e) => {
  canvas.focus({ preventScroll: true })
  try {
    canvas.setPointerCapture(e.pointerId)
  } catch {}
  drag = { ox: e.clientX, oy: e.clientY, x: 0, y: 0, go: false }
})
canvas.addEventListener('pointermove', (e) => {
  if (!drag) return
  const x = e.clientX - drag.ox,
    y = drag.oy - e.clientY,
    l = Math.hypot(x, y)
  if (l > 14) {
    drag.go = true
    drag.x = x / l
    drag.y = y / l
  }
})
for (const n of ['pointerup', 'pointercancel'])
  canvas.addEventListener(n, () => {
    if (drag && !drag.go && n === 'pointerup') swing()
    drag = null
  })
document.getElementById('tod').addEventListener('click', (e) => {
  const b = e.target.closest('button')
  if (!b) return
  tod = +b.dataset.t
  for (const q of b.parentNode.children) q.setAttribute('aria-pressed', q === b)
  if (startAudio.rain) startAudio.rain.gain.value = tod === 2 ? 0.1 : 0
})
const goto = (g) => {
  const p =
    g === 0
      ? st(-6.8, 0.8)
      : g === 3
        ? st(12.1, -0.2)
        : fromHouse(g === 1 ? 0.6 : 0.2, g === 1 ? -1.6 : -0.6)
  hero.x = p[0]
  hero.y = p[1]
  hero.on = false
  hero.fl = g === 2 ? 1 : 0
  if (g === 3) hero.d = 2
  hero.z = g === 2 ? HH : g === 1 ? 0.12 : 0
  cam.on = false
  canvas.focus({ preventScroll: true })
}
document.getElementById('mob').addEventListener('click', (e) => {
  const b = e.target.closest('button')
  if (!b) return
  mob = +b.dataset.m
  for (const q of b.parentNode.children) q.setAttribute('aria-pressed', q === b)
  canvas.focus({ preventScroll: true })
})
const pick = document.getElementById('pick')
const choose = (on) => {
  pick.hidden = !on
  if (on) pick.querySelector(`[data-w="${who}"]`).focus()
  else canvas.focus({ preventScroll: true })
}
pick.addEventListener('click', (e) => {
  const b = e.target.closest('button')
  if (!b) return
  who = +b.dataset.w
  choose(false)
})
pick.addEventListener('keydown', (e) => {
  e.stopPropagation()
  if (e.key === 'Escape') choose(false)
  const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? 2 : 0
  if (d) pick.querySelector(`[data-w="${(+(e.target.dataset?.w ?? who) + d) % 3}"]`).focus()
})
document.getElementById('who').addEventListener('click', () => choose(true))
document.getElementById('go').addEventListener('click', (e) => {
  const b = e.target.closest('button')
  if (b) goto(+b.dataset.g)
})
document.getElementById('snd').addEventListener('click', (e) => {
  const on = e.target.getAttribute('aria-pressed') !== 'true'
  e.target.setAttribute('aria-pressed', on)
  if (on) {
    startAudio(true)
    ac.resume()
    if (startAudio.rain) startAudio.rain.gain.value = tod === 2 ? 0.1 : 0
  } else ac?.suspend()
})
;(async () => {
  const L = await Promise.all(LAY.flatMap((l) => CH.split('').map((c) => load(l + c))))
  const g = await load('grid')
  const S = await Promise.all(NAMES.flatMap((n) => ['a', 'n', 'd'].map((c) => load(n + '_' + c))))
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false)
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE)
  arr = gl.createTexture()
  gl.activeTexture(gl.TEXTURE0)
  gl.bindTexture(gl.TEXTURE_2D_ARRAY, arr)
  gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, gl.RGBA8, W, H, 24)
  for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER])
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, k, gl.NEAREST)
  for (let l = 0; l < 4; l++)
    for (let c = 0; c < 6; c++) {
      const i = L[l * 6 + c]
      if (l > 1) {
        gl.texSubImage3D(
          gl.TEXTURE_2D_ARRAY,
          0,
          0,
          0,
          l * 6 + c,
          W,
          H,
          1,
          gl.RGBA,
          gl.UNSIGNED_BYTE,
          L[c],
        )
        gl.texSubImage3D(
          gl.TEXTURE_2D_ARRAY,
          0,
          100,
          180,
          l * 6 + c,
          380,
          360,
          1,
          gl.RGBA,
          gl.UNSIGNED_BYTE,
          i,
        )
      } else
        gl.texSubImage3D(
          gl.TEXTURE_2D_ARRAY,
          0,
          0,
          0,
          l * 6 + c,
          W,
          H,
          1,
          gl.RGBA,
          gl.UNSIGNED_BYTE,
          i,
        )
    }
  grid = pixels(g)
  const d = pixels(L[2])
  zf = new Float32Array(W * H)
  for (let i = 0; i < W * H; i++) zf[i] = ((d[i * 4] * 256 + d[i * 4 + 1]) / 65535) * 32 - 2
  gridTex = tex(8, g, true)
  NAMES.forEach((n, i) => (sheets[n] = [0, 1, 2].map((k) => tex(1 + k, S[i * 3 + k]))))
  resize()
  addEventListener('resize', resize)
  msg.remove()
  choose(true)
  let last = performance.now()
  window.st0 = st
  window.look = {
    hero,
    folk,
    tower,
    cam,
    goto,
    swing,
    keys,
    free,
    stair,
    who: (w) => {
      who = w
      choose(false)
    },
    mob: (m) => {
      mob = m
    },
    set: (t) => {
      tod = t
      Object.assign(cur, structuredClone(TOD[t]))
    },
    tick: (s) => {
      for (let i = 0; i < s * 60; i++) update(1 / 60)
    },
    draw: () => draw(1),
    pause: false,
  }
  const loop = (n) => {
    const dt = Math.min(0.05, (n - last) / 1000)
    last = n
    if (!look.pause) {
      update(dt)
      draw(dt)
    }
    requestAnimationFrame(loop)
  }
  requestAnimationFrame(loop)
})().catch((e) => {
  msg.textContent = '読み込めませんでした。' + e.message
  console.error(e)
})
