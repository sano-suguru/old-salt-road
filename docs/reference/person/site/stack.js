'use strict'
// 断面を下から順に積み、各画素をその断面の色と向きで照らす
const cv = document.getElementById('c'),
  gl = cv.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true })
const RAMP = {
  skin: '2a1626 5e3548 a2686c dca18e f5d0b8 ffeddc'.split(' '),
  white: '3a3044 7a6c7e c4bcc4 e6e2e2 f8f6f2 ffffff'.split(' '),
  iris: '141c30 28425e 4a7c9a 7cb4c6 b4e0e4 ecffff'.split(' '),
  black: '0a0610 0e0914 130c1a 1a1222 231a2c 2e2438'.split(' '),
  ink: '05060c 0b0e19 151b2c 25304a 41516e 7387a4'.split(' '),
  hide: '07060b 110f18 201d2a 383342 5e5768 9a92a2'.split(' '),
  madder: '12050f 2a0a1a 540f24 8a1828 bc3032 e26a4a'.split(' '),
  lining: '14121c 28242f 453f4a 6b626a 948a8c bcb4b0'.split(' '),
  linen: '1c1826 403a4c 7c747e bab0a8 e8dece fffaec'.split(' '),
  boot: '0a070c 191219 2e2229 4a3839 755a50 a98a72'.split(' '),
  brass2: '160c12 38201c 70481e b0802c e6bc58 fff3bc'.split(' '),
  cord: '1a050f 440b1a 84121f c02624 e8503a ff9a68'.split(' '),
  nail: '090b14 171c2c 303a50 59677f 97a6b8 e8f0f6'.split(' '),
  hair: '171a2b 353c58 66728f 9fabc2 d3dce8 fafdff'.split(' '),
  cap: '12141f 262b40 4a5470 7885a0 aab6c8 dde5ee'.split(' '),
  brow: '14121c 221f2c 343040 4b4658 6a6476 8e8898'.split(' '),
  wood: '0c080f 21151a 412a20 6a472e 98704a c9a470'.split(' '),
  mark: '240c18 541c2a 8a3a40 b45a54 d28274 ecb09c'.split(' '),
}
const vs = `#version 300 es
in vec2 a;void main(){gl_Position=vec4(a,0,1);}`
const fs = `#version 300 es
precision highp float;precision highp int;precision highp sampler3D;precision highp usampler3D;
uniform usampler3D V;uniform sampler2D ramp;uniform vec3 size,org;uniform vec2 res;uniform float vox,ppm,rot,flat_,t;uniform vec2 mid;uniform ivec4 kind;out vec4 o;
uvec4 at(ivec3 c){return any(lessThan(c,ivec3(0)))||any(greaterThanEqual(c,ivec3(size)))?uvec4(0):texelFetch(V,c,0);}
vec3 oct(vec2 e){vec3 n=vec3(e,1.-abs(e.x)-abs(e.y));if(n.z<0.)n.xy=(1.-abs(n.yx))*vec2(n.x>=0.?1.:-1.,n.y>=0.?1.:-1.);return normalize(n);}
float bay(ivec2 p){int x=p.x&3,y=p.y&3;int m[16]=int[16](0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5);return(float(m[y*4+x])+.5)/16.-.5;}
const float SE=.6428,CE=.766;
bool hit(ivec2 px,out ivec3 c){
 vec2 s=(vec2(px)+.5-mid)/ppm;float ca=cos(rot),sa=sin(rot);
 float rr=length(size.xy)*.5*vox+.02;vec2 mc=org.xy+size.xy*vox*.5;float y0=sa*mc.x+ca*mc.y;int a=min(int(size.z)*3-1,int(ceil(((s.y-(y0-rr)*SE)/CE-org.z)/vox*3.))),e=max(0,int(floor(((s.y-(y0+rr)*SE)/CE-org.z)/vox*3.)));if(abs(s.x-(ca*mc.x-sa*mc.y))>rr)return false;
 for(int j=a;j>=e;j--){int k=j/3; // 上の断面から順に見る
  float z=org.z+(float(j)+.5)*vox/3.;vec2 v=vec2(s.x,(s.y-z*CE)/SE);v=vec2(ca*v.x+sa*v.y,-sa*v.x+ca*v.y);
  c=ivec3(ivec2(floor((v-org.xy)/vox)),k);if(at(c).r>0u)return true;}
 return false;}
float shade(ivec3 c,vec3 L,vec3 N,bool skin){float q=1./(vox*96.);vec3 p=vec3(c)+.5+N*(1.2+3.*q)+L*(1.+1.5*q+(skin?.05/vox:0.));int h=0;for(int i=0;i<48;i++){if(at(ivec3(floor(p))).r>0u&&++h>(vox<.015?2:0))return 0.;p+=L*1.25;}return 1.;}
void main(){ivec2 px=ivec2(gl_FragCoord.xy);ivec3 c;
 if(!hit(px,c)){ivec3 q;bool e=false;if(flat_<.5){vec2 s=(vec2(px)-mid)/ppm;vec2 g=s/vec2(1.,SE);float r=length(g)+max(0.,-g.y)*1.1;
   vec3 b=mix(vec3(.105,.075,.07),vec3(.035,.03,.04),clamp(r/1.25+bay(px)*.25,0.,1.));float ca=cos(rot),sa=sin(rot);vec2 v=vec2(ca*g.x+sa*g.y,-sa*g.x+ca*g.y);
   vec3 L=normalize(vec3(mat2(ca,-sa,sa,ca)*vec2(-.75,-.6),.62));vec3 p=vec3((v-org.xy)/vox,.5);for(int i=0;i<110;i++){p+=L*1.6;if(at(ivec3(floor(p))).r>0u){b*=.34;break;}}
   o=vec4(b,1);}else o=vec4(.62,.58,.52,1);return;}
 if(flat_>.5){o=vec4(.03,.025,.035,1);return;}
 uvec4 d=at(c);vec4 e=vec4(d)/255.;float ao=float(texelFetch(V,c+ivec3(0,0,int(size.z)),0).r)/255.;
 vec3 n=oct((vec2(d.ba)-128.)/127.);float ca=cos(rot),sa=sin(rot);mat2 M=mat2(ca,-sa,sa,ca);mat2 I=mat2(ca,sa,-sa,ca);vec3 w=vec3(I*n.xy,n.z);
 vec3 view=normalize(vec3(0,-CE,SE));
 bool skin=int(d.r)>=kind.x&&int(d.r)<=kind.x+2,metal=int(d.r)==kind.y||int(d.r)==kind.z,hair=int(d.r)==kind.w;
 // 薄い布は表裏が混ざるので、見えている側へ向きをそろえる
 if(dot(w,view)<0.){w=-w;n=-n;}
 // 面の向きを粗くそろえ、光と影を面で切り替える。肌は切り替えを1回だけにする
 if(!skin)w=normalize(mix(w,normalize(floor(w*2.6+.5)/2.6+1e-3),.5));
 vec3 K=normalize(vec3(-.8,-.45,.62));
 float k=max(0.,dot(w,K))*shade(c,normalize(vec3(M*K.xy,K.z)),n,skin),tone=(float(d.g)-128.)/100.,l;
 float lit=smoothstep(.26,.36,k),hi=smoothstep(.7,.82,k);
 if(skin)l=2.+lit*1.35+smoothstep(.8,.86,k)*.75+(ao-.7)*1.6+tone;
 else{float sp=metal?pow(max(0.,dot(w,normalize(K+view))),14.):0.;l=.7+lit*1.85+hi*(metal?.5:1.1)+(ao-.5)*(.9+lit*.5)+tone*(.75+lit*.5)+sp*2.2;}
 vec3 col=texelFetch(ramp,ivec2(int(floor(clamp(l,0.,5.)+.5)),int(d.r)-1),0).rgb;
 // 背景へ抜ける右の縁だけに、弱い冷たい光を入れる
 ivec3 q;float dc=dot(vec3(c),vec3(M*vec2(0,-CE),SE));bool small=vox>.015,rim=false;
 if(!hit(px+ivec2(1,0),q)&&w.x>-.1&&!skin){rim=true;col=mix(col,vec3(.42,.54,.72),lit>.5?.12:small?.4:.5);}
 else if(!skin&&hit(px+ivec2(0,1),q)&&dot(vec3(q),vec3(M*vec2(0,-CE),SE))-dc>.05/vox)col*=.6;
 int r=int(d.r);o=vec4(col,rim||r>1&&r<5||r>15&&r!=17?.6:r>=kind.w-9&&r<kind.w-3?.75:.85);}`
const fs2 = `#version 300 es
precision highp float;uniform sampler2D im;out vec4 o;
void main(){ivec2 p=ivec2(gl_FragCoord.xy);vec4 c=texelFetch(im,p,0);
 if(c.a>.7&&c.a<.9){vec4 n[8];int k=0,same=0;for(int y=-1;y<2;y++)for(int x=-1;x<2;x++)if(x!=0||y!=0){n[k]=texelFetch(im,p+ivec2(x,y),0);if(distance(n[k].rgb,c.rgb)<.02)same++;k++;}
  if(same<(c.a<.8?4:2)){int best=0;vec3 b=c.rgb;for(int i=0;i<8;i++){if(n[i].a>.9)continue;int m=0;for(int j=0;j<8;j++)if(distance(n[i].rgb,n[j].rgb)<.02)m++;if(m>best){best=m;b=n[i].rgb;}}if(best>2)c.rgb=b;}}
 o=vec4(c.rgb,1);}`
const mk = (t, s) => {
  const x = gl.createShader(t)
  gl.shaderSource(x, s)
  gl.compileShader(x)
  if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(x))
  return x
}
if (!gl)
  document.getElementById('msg').textContent =
    'この見本を動かすには、WebGL2に対応したブラウザが必要です。'
const link = (f) => {
  const p = gl.createProgram()
  gl.attachShader(p, mk(gl.VERTEX_SHADER, vs))
  gl.attachShader(p, mk(gl.FRAGMENT_SHADER, f))
  gl.bindAttribLocation(p, 0, 'a')
  gl.linkProgram(p)
  return p
}
const pg = link(fs),
  clean = link(fs2),
  mid = gl.createTexture(),
  fb = gl.createFramebuffer()
gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
gl.enableVertexAttribArray(0)
gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
const U = (n) => gl.getUniformLocation(pg, n)
const px = async (n) => {
  const b = await createImageBitmap(await (await fetch(n)).blob(), {
    colorSpaceConversion: 'none',
    premultiplyAlpha: 'none',
  })
  const c = new OffscreenCanvas(b.width, b.height),
    x = c.getContext('2d', { willReadFrequently: true })
  x.drawImage(b, 0, 0)
  return [x.getImageData(0, 0, b.width, b.height).data, b.width]
}
let J
let old = []
async function load(k) {
  J = await (await fetch(`s${k}.json`)).json()
  const [[a, w], [b]] = await Promise.all([px(`s${k}a.webp`), px(`s${k}b.webp`)])
  const D = new Uint8Array(J.w * J.h * J.z * 8),
    half = J.w * J.h * J.z * 4
  for (let z = 0; z < J.z; z++)
    for (let y = 0; y < J.h; y++)
      for (let x = 0; x < J.w; x++) {
        const s = ((((z / J.cols) | 0) * J.h + y) * w + (z % J.cols) * J.w + x) * 4,
          d = ((z * J.h + y) * J.w + x) * 4
        if (!a[s]) continue
        D[d] = a[s]
        D[d + 1] = a[s + 1]
        D[d + 2] = a[s + 2]
        D[d + 3] = b[s + 1]
        D[half + d] = b[s]
      }
  old.forEach((t) => gl.deleteTexture(t))
  old = [gl.createTexture(), gl.createTexture()]
  gl.activeTexture(gl.TEXTURE0)
  gl.bindTexture(gl.TEXTURE_3D, old[0])
  gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
  gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
  gl.texImage3D(
    gl.TEXTURE_3D,
    0,
    gl.RGBA8UI,
    J.w,
    J.h,
    J.z * 2,
    0,
    gl.RGBA_INTEGER,
    gl.UNSIGNED_BYTE,
    D,
  )
  const r = new Uint8Array(J.ser.length * 24)
  J.ser.forEach((n, i) =>
    RAMP[n].forEach((h, j) => {
      for (let q = 0; q < 3; q++) r[(i * 6 + j) * 4 + q] = parseInt(h.slice(q * 2, q * 2 + 2), 16)
      r[(i * 6 + j) * 4 + 3] = 255
    }),
  )
  gl.activeTexture(gl.TEXTURE1)
  gl.bindTexture(gl.TEXTURE_2D, old[1])
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 6, J.ser.length, 0, gl.RGBA, gl.UNSIGNED_BYTE, r)
}
function draw(w, h, ppm, rot, black = 0, cy = 0.5) {
  cv.width = w
  cv.height = h
  gl.viewport(0, 0, w, h)
  gl.useProgram(pg)
  gl.activeTexture(gl.TEXTURE2)
  gl.bindTexture(gl.TEXTURE_2D, mid)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb)
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, mid, 0)
  gl.uniform1i(U('V'), 0)
  gl.uniform1i(U('ramp'), 1)
  gl.uniform3f(U('size'), J.w, J.h, J.z)
  gl.uniform3f(U('org'), J.x, J.y, J.z0)
  gl.uniform2f(U('res'), w, h)
  gl.uniform2f(U('mid'), (w / 2) | 0, (cy * h) | 0)
  gl.uniform1f(U('vox'), J.v)
  gl.uniform1f(U('ppm'), ppm)
  gl.uniform1f(U('rot'), rot)
  gl.uniform1f(U('flat_'), black)
  gl.uniform4i(U('kind'), ...['skin', 'brass2', 'nail', 'hair'].map((n) => J.ser.indexOf(n) + 1))
  gl.drawArrays(gl.TRIANGLES, 0, 3)
  gl.bindFramebuffer(gl.FRAMEBUFFER, null)
  gl.useProgram(clean)
  gl.uniform1i(gl.getUniformLocation(clean, 'im'), 2)
  gl.drawArrays(gl.TRIANGLES, 0, 3)
}
window.S = { load, draw }
const q = (n) => document.getElementById(n)
// 表示ごとの高さ、幅の下限と上限、1mあたりの画素数、足元の位置
const VIEW = {
  big: [380, 264, 440, 144, 0.155],
  face: [268, 210, 300, 300, -1.24],
  game: [160, 108, 260, 48, 0.19],
  dark: [160, 108, 260, 48, 0.19],
}
async function boot() {
  if (!q('bar')) {
    await load(1)
    return
  }
  const buttons = [...q('bar').querySelectorAll('[data-m]')],
    turn = q('spin')
  let mode = 'big',
    rot = 0,
    drag = null,
    spin = !matchMedia('(prefers-reduced-motion: reduce)').matches,
    last = 0,
    cur = ''
  const paint = () => {
    const w = innerWidth,
      h = innerHeight,
      [H, least, side, ppm, cy] = VIEW[mode],
      z = Math.max(
        1,
        Math.floor(Math.min((h * devicePixelRatio) / H, (w * devicePixelRatio) / least)),
      ),
      W = Math.min(side, Math.ceil((w * devicePixelRatio) / z)),
      s = z / devicePixelRatio
    draw(W, H, ppm, rot, mode === 'dark' ? 1 : 0, cy)
    cv.style.width = W * s + 'px'
    cv.style.height = H * s + 'px'
    document.body.style.background = mode === 'dark' ? '#9e9485' : '#09080a'
  }
  const setSpin = (v) => {
    spin = v
    turn.setAttribute('aria-pressed', v)
  }
  const set = async (m) => {
    const k = { big: '1', face: '1f' }[m] ?? '1g'
    if (cur !== k) {
      cur = k
      await load(k)
    }
    mode = m
    for (const b of buttons) b.setAttribute('aria-pressed', b.dataset.m === m)
    paint()
  }
  for (const b of buttons) b.addEventListener('click', () => set(b.dataset.m))
  turn.addEventListener('click', () => setSpin(!spin))
  setSpin(spin)
  cv.addEventListener('pointerdown', (e) => {
    drag = [e.clientX, rot]
    setSpin(false)
    cv.setPointerCapture(e.pointerId)
  })
  cv.addEventListener('pointermove', (e) => {
    if (!drag) return
    rot = drag[1] + (e.clientX - drag[0]) * 0.012
    paint()
  })
  for (const n of ['pointerup', 'pointercancel']) cv.addEventListener(n, () => (drag = null))
  addEventListener('keydown', (e) => {
    const d = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0
    if (!d) return
    setSpin(false)
    rot += (d * Math.PI) / 16
    paint()
  })
  addEventListener('resize', paint)
  await set('big')
  q('msg').hidden = true
  const tick = (t) => {
    if (spin && t - last > 66) {
      rot += 0.045
      last = t
      paint()
    }
    requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
  window.V = { set }
}
window.ok = boot().catch((e) => {
  if (q('msg')) q('msg').textContent = '表示できませんでした。別のブラウザで開いてください。'
  console.log(e.message)
})
