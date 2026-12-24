'use strict'
// 断面を下から順に積み、各画素をその断面の色と向きで照らす
const cv = document.getElementById('c'),
  gl = cv.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true })
const RAMP = {
  skin: ['1c1016', '3d2226', '6e4540', 'a3705c', 'cf9f82', 'ecd0b0'],
  white: ['20181c', '4a3c3e', '8a7a74', 'b8aa9c', 'd8cebe', 'f0e8d8'],
  iris: ['0c0c10', '1c2024', '3a4444', '64706a', '94a294', 'c8d2c0'],
  black: ['050406', '08070a', '0c0a0e', '121014', '1a161a', '241e22'],
  linen: ['15121a', '2f2a33', '544a4b', '837565', 'b3a285', 'd9cba8'],
  rope: ['140e10', '2c1e1a', '4e3827', '76583a', 'a07f52', 'c8a874'],
  chain: ['0b0b10', '1e1f27', '383a42', '5c5c60', '8d8980', 'c6bda8'],
  iron: ['0a0a0f', '1b1b23', '32323b', '54525a', '847d7a', 'c4b8a6'],
  cord: ['1c050a', '40080e', '720f12', 'a81c18', 'd13a26', 'ec6a42'],
  wrap: ['16121a', '302830', '554846', '81705f', 'ab9778', 'd0be98'],
  veil: ['14131b', '2b2a35', '4c4a52', '78736f', 'a7a08f', 'd2c9b0'],
  hair: ['1a1820', '35323c', '5e5a60', '918b86', 'c2bba9', 'ebe4cf'],
  brow: ['1a1418', '241c20', '382c2c', '54443e', '6e5c50', '8c7864'],
  wood: ['0e0a0e', '1f1517', '38261f', '573d2b', '7c5b3d', 'a68357'],
  leather: ['0b090d', '191418', '2c2221', '47352c', '69503d', '927255'],
  bone: ['1a1518', '3a2f2d', '675643', '98835f', 'c4af85', 'e8d9b0'],
  rag: ['131017', '29222a', '463b3c', '6b5b50', '937f68', 'b8a486'],
  cloth: ['08080d', '14131b', '23212a', '37333c', '534c51', '776d6b'],
  red: ['16060b', '300a10', '551015', '82191a', 'ab3022', 'd05a38'],
  brass: ['140e0c', '2e2014', '573d1f', '8a642d', 'ba9044', 'e6c878'],
  strap: ['100b0d', '241719', '422820', '683f2a', '8f5f3c', 'b98a5a'],
  blood: ['14050a', '270810', '430c12', '641416', '862420', 'a84434'],
  mark: ['1c0c12', '3c1218', '661e20', '8e3430', 'b2574a', 'd08a72'],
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
 float rr=length(size.xy)*.5*vox+.02;vec2 mc=org.xy+size.xy*vox*.5;float y0=sa*mc.x+ca*mc.y;int a=min(int(size.z)*3-1,int(ceil((s.y-(y0-rr)*SE)/CE/vox*3.))),e=max(0,int(floor((s.y-(y0+rr)*SE)/CE/vox*3.)));if(abs(s.x-(ca*mc.x-sa*mc.y))>rr)return false;
 for(int j=a;j>=e;j--){int k=j/3; // 上の断面から順に見る
  float z=(float(j)+.5)*vox/3.;vec2 v=vec2(s.x,(s.y-z*CE)/SE);v=vec2(ca*v.x+sa*v.y,-sa*v.x+ca*v.y);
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
 vec3 K=normalize(vec3(-.75,-.6,.62)),R=normalize(vec3(.8,.62,.3));
 float k=max(0.,dot(w,K))*shade(c,normalize(vec3(M*K.xy,K.z)),n),r=pow(max(0.,dot(w,R)),1.3)*shade(c,normalize(vec3(M*R.xy,R.z)),n);
 float met=(d.r==7u||d.r==8u)?1.:0.;vec3 hv=normalize(K+view);float sp=met*pow(max(0.,dot(w,hv)),18.)*.5;
 float tone=(float(d.g)-128.)/100.;
 float l=.95+k*2.9+ao*1.15+tone*1.15+sp*2.*step(.01,k)-1.*(1.-ao);l=clamp(l+bay(px)*.34,0.,5.);
 vec3 col=texelFetch(ramp,ivec2(int(floor(l+.5)),int(d.r)-1),0).rgb;
 col=mix(col,col*vec3(1.09,1.,.88),clamp(k,0.,1.));col=mix(col*vec3(.86,.93,1.12),col,clamp(k*1.6,0.,1.));
 float rm=step(.42+bay(px)*.2,r*ao*1.25);col=mix(col,texelFetch(ramp,ivec2(min(5,int(l)+1),int(d.r)-1),0).rgb*vec3(1.05,.42,.32)+vec3(.13,.012,.008),rm*.8);
 // 奥行きが切れる縁だけ締める
 ivec3 q;if(hit(px+ivec2(0,1),q)){if(dot(vec3(q-c),vec3(M*vec2(0,1),0))>9.)col*=.62;}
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
  gl.uniform3f(U('org'), J.x, J.y, 0)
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
      far = mode !== 'big',
      H = far ? 150 : 360,
      z = Math.max(1, Math.floor((h * devicePixelRatio) / H)),
      W = Math.min(far ? 260 : 420, Math.ceil((w * devicePixelRatio) / z)),
      s = z / devicePixelRatio
    draw(W, H, far ? 48 : Math.min(144, W * 0.62), rot, mode === 'dark' ? 1 : 0, far ? 0.2 : 0.19)
    cv.style.width = W * s + 'px'
    cv.style.height = H * s + 'px'
    document.body.style.background = mode === 'dark' ? '#9e9485' : '#09080a'
  }
  const setSpin = (v) => {
    spin = v
    turn.setAttribute('aria-pressed', v)
  }
  const set = async (m) => {
    const k = m === 'big' ? '1' : '1g'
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
