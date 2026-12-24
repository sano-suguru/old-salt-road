'use strict'
// 断面を下から順に積み、各画素をその断面の色と向きで照らす
const cv = document.getElementById('c'),
  gl = cv.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true })
const RAMP = {
  skin: '1a1020 45263a 8c5450 c98e78 eabf9f fde6c8'.split(' '),
  white: '2a2230 5a4c58 9c9296 d6cfca f0ebe0 ffffff'.split(' '),
  iris: '0b0c14 1c2b3c 3f6a80 7fb0b8 b8dcd8 e8fff8'.split(' '),
  black: '050409 07060c 0b0911 120f18 1a1622 241e2c'.split(' '),
  ink: '05060b 0b0e17 141a28 232d40 3d4c64 6d8098'.split(' '),
  quilt: '06060b 0e0f18 191c2a 2b3144 48526a 7c8aa0'.split(' '),
  madder: '0d0510 220a1a 451025 74182a a82f33 d2603f'.split(' '),
  linen: '16131e 332f40 685f66 a5988a d8caab f8efd2'.split(' '),
  boot: '08060b 140e16 261c22 41302f 6b5040 a07c5c'.split(' '),
  glove: '08070d 13101a 251d28 40313a 66504c 967c66'.split(' '),
  rope: '120d14 2b1c22 553a2c 8a6440 bd955c e6c78a'.split(' '),
  brass2: '140b12 321a1c 6b401c ab7429 e2b252 fff0b4'.split(' '),
  cord: '17050f 3a0a18 74101f b01f22 dc4530 f98c58'.split(' '),
  nail: '080910 141826 2a3144 4c5668 8794a2 dce4e6'.split(' '),
  hair: '11111c 262838 4c5064 868a98 c6c6c4 f8f4e4'.split(' '),
  brow: '0f0d17 191621 262230 3a3442 544c58 746c74'.split(' '),
  wood: '0c080f 1f1418 402719 6b452a 9a6e42 cfa468'.split(' '),
  mark: '1e0a16 4a1a28 82303a b6564e d88468 f0b090'.split(' '),
}
const vs = `#version 300 es
in vec2 a;void main(){gl_Position=vec4(a,0,1);}`
const fs = `#version 300 es
precision highp float;precision highp int;precision highp sampler3D;precision highp usampler3D;
uniform usampler3D V;uniform sampler2D ramp;uniform vec3 size,org;uniform vec2 res;uniform float vox,ppm,rot,flat_,t;uniform vec2 mid;out vec4 o;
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
float shade(ivec3 c,vec3 L,vec3 N){float q=1./(vox*96.);vec3 p=vec3(c)+.5+N*(1.+2.2*q)+L*(1.+1.5*q);float s=1.;for(int i=0;i<44;i++){if(at(ivec3(floor(p))).r>0u){s=0.;break;}p+=L*1.35;}return s;}
void main(){ivec2 px=ivec2(gl_FragCoord.xy);ivec3 c;
 if(!hit(px,c)){ivec3 q;bool e=false;if(flat_<.5){vec2 s=(vec2(px)-mid)/ppm;vec2 g=s/vec2(1.,SE);float r=length(g)+max(0.,-g.y)*1.1;
   vec3 b=mix(vec3(.105,.075,.07),vec3(.035,.03,.04),clamp(r/1.25+bay(px)*.25,0.,1.));float ca=cos(rot),sa=sin(rot);vec2 v=vec2(ca*g.x+sa*g.y,-sa*g.x+ca*g.y);
   vec3 L=normalize(vec3(mat2(ca,-sa,sa,ca)*vec2(-.75,-.6),.62));vec3 p=vec3((v-org.xy)/vox,.5);for(int i=0;i<110;i++){p+=L*1.6;if(at(ivec3(floor(p))).r>0u){b*=.34;break;}}
   o=vec4(b,1);}else o=vec4(.62,.58,.52,1);return;}
 if(flat_>.5){o=vec4(.03,.025,.035,1);return;}
 uvec4 d=at(c);vec4 e=vec4(d)/255.;float ao=float(texelFetch(V,c+ivec3(0,0,int(size.z)),0).r)/255.;
 vec3 n=oct((vec2(d.ba)-128.)/127.);float ca=cos(rot),sa=sin(rot);mat2 M=mat2(ca,-sa,sa,ca);mat2 I=mat2(ca,sa,-sa,ca);vec3 w=vec3(I*n.xy,n.z);
 vec3 view=normalize(vec3(0,-CE,SE));
 // 面の向きを粗くそろえ、光と影を面で切り替える
 w=normalize(mix(w,normalize(floor(w*2.6+.5)/2.6+1e-3),.55));
 vec3 K=normalize(vec3(-.8,-.45,.62));
 float k=max(0.,dot(w,K))*shade(c,normalize(vec3(M*K.xy,K.z)),n);
 bool metal=d.r==12u||d.r==14u;float sp=metal?pow(max(0.,dot(w,normalize(K+view))),14.):0.;
 float tone=(float(d.g)-128.)/100.;
 float lit=smoothstep(.2,.42,k),hi=smoothstep(.66,.86,k);
 float l=.55+lit*1.9+hi*1.15+(ao-.5)*(.9+lit*.5)+tone*(.75+lit*.5)+sp*2.2;if(d.r==1u)l+=.55*(1.-lit);l=clamp(l+bay(px)*.08,0.,5.);
 vec3 col=texelFetch(ramp,ivec2(int(floor(l+.5)),int(d.r)-1),0).rgb;
 // 右奥からの冷たい光は縁だけに細く入れる
 ivec3 q;float dc=dot(vec3(c)*vec3(1),vec3(M*vec2(0,-CE),SE)),edge=0.;
 bool small=vox>.015;for(int i=0;i<(small?1:2);i++){ivec2 s=i==0?ivec2(1,0):ivec2(1,1);bool e=hit(px+s,q);if(!e||dc-dot(vec3(q),vec3(M*vec2(0,-CE),SE))>(d.r==1u?.2:.07)/vox)edge=1.;}
 if(edge>0.&&w.x>-.15)col=mix(col,vec3(.52,.68,.86),small?(lit>.5?0.:.5):lit>.5?.2:.72)*(d.r==1u?1.:.92);
 else if(hit(px+ivec2(0,1),q)&&dot(vec3(q),vec3(M*vec2(0,-CE),SE))-dc>.05/vox)col*=.55;
 o=vec4(col,1);}`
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
const pg = gl.createProgram()
gl.attachShader(pg, mk(gl.VERTEX_SHADER, vs))
gl.attachShader(pg, mk(gl.FRAGMENT_SHADER, fs))
gl.linkProgram(pg)
gl.useProgram(pg)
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
  gl.drawArrays(gl.TRIANGLES, 0, 3)
}
window.S = { load, draw }
const q = (n) => document.getElementById(n)
// 表示ごとの高さ、幅の上限、1mあたりの画素数、足元の位置
const VIEW = {
  big: [360, 420, 144, 0.19],
  face: [250, 300, 300, -1.28],
  game: [150, 260, 48, 0.2],
  dark: [150, 260, 48, 0.2],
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
      [H, side, ppm, cy] = VIEW[mode],
      z = Math.max(1, Math.floor((h * devicePixelRatio) / H)),
      W = Math.min(side, Math.ceil((w * devicePixelRatio) / z)),
      s = z / devicePixelRatio
    draw(W, H, mode === 'big' ? Math.min(ppm, W * 0.62) : ppm, rot, mode === 'dark' ? 1 : 0, cy)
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
