import { base, capacity as pageDepth, Planes, preparePlanes } from './planes'
import { rays, type Occlusion } from './lighting'
import { localLight, spill } from './spill'
import { limit } from './pixels'
import { Figures, layers as bodyLayers, prepareSlices, sliceShader } from './slices'
import { H, W, present } from './pixels.ts'
import { mat, palette, size } from './palette.ts'
import { projection, sinB } from './projection.ts'

const vertex = `#version 300 es
layout(location=0) in vec3 origin;
layout(location=1) in vec4 info;
uniform vec4 projection;
uniform vec2 offset;
uniform vec2 extent;
uniform vec2 center;
uniform bool depthOnly;
uniform vec4 figures;
uniform float skylight;
flat out float sky;
out vec3 world;
out vec2 texcoord;
flat out float material;
flat out vec2 cell;
out vec3 tint;
out vec3 shadow;
${sliceShader}
void main(){
 uint c=uint(info.y);
 float light=1.;
 world=origin;
 // 乗った舟や危険帯は人物と分け、人物の実際の断面だけで空の反射を受ける。
 float index=float(gl_VertexID);
 sky=spacing>0||(spacing==0&&((index>=figures.x&&index<figures.y)||(index>=figures.z&&index<figures.w)))?skylight:0.;
 if(spacing>0)body(world,c,light);
 if(spacing<0)world=foot.xyz+vec3(pose.xy*(origin.x-.5)+pose.zw*(origin.y-.5),0.);
 vec2 rotated=vec2(dot(world.xy,projection.xy),dot(world.xy,vec2(-projection.y,projection.x)));
 vec2 xy=vec2(rotated.x*projection.z,rotated.y*projection.w-world.z*projection.z*.819152)+offset;
 float near=rotated.y*.819152+world.z*.573576;
 shadow=vec3((world.xy-center-vec2(.8,-.38)*world.z)/96.+.5,1.-(world.z+1.)/32.);
 gl_Position=depthOnly?vec4(shadow*2.-1.,1.):vec4(xy/extent,-near/8192.,1.);
 texcoord=info.zw;
 cell=vec2(0.);
 if(spacing<0){
   cell=vec2(mod(foot.w,${size}.),floor(foot.w/${size}.));
   texcoord=info.zw*origin.xy;
 }
 material=info.x;
 if(info.x==1.||info.x==9.)texcoord=world.xy/8.;

 tint=min(vec3(255.),floor(vec3(c>>16,(c>>8)&255u,c&255u)*light))/255.;
}
`
const common = `#version 300 es
precision highp float;
precision highp sampler2DArray;
in vec2 texcoord;
flat in float material;
flat in vec2 cell;
uniform sampler2DArray tiles;
// 枠の場所を補間に混ぜると、読込順で木口の縁が一画素変わる。
vec4 texel(vec2 uv){
 if(material>=${base}.)return texelFetch(tiles,ivec3(floor(uv*${size}.)+cell,material-${base}.),0);
 return texture(tiles,vec3(fract(uv),material));
}
`
const shadow = common + `void main(){if(texel(texcoord).a<.5)discard;}`
const color = (wet: boolean) =>
  common +
  (wet ? '#define WATER\n' : '') +
  `
in vec3 tint;
flat in float sky;
in vec3 shadow;
in vec3 world;
uniform sampler2D depth;
uniform vec3 ambient;
${localLight}
uniform int lampCount;
uniform vec2 center;
uniform float mist;
uniform float waterTime;
#ifdef WATER
uniform vec4 projection;
uniform float moon;
// 世界の水面にだけ入る鏡像。直交投影で高さを負にした灯りを、水面まで視線に沿って戻す。
// 横方向は波の列ごとにずらす。風が止まったときも水面と同じ毎秒8コマで動く。
vec2 ripples(vec2 point){
 vec2 view=vec2(dot(projection.xy,point),dot(vec2(-projection.y,projection.x),point));
 float row=floor(dot(vec2(-projection.y,projection.x),world.xy)*8.);
 float wave=sin(row*2.72+waterTime*32.)+.47*sin(row*1.1+waterTime*17.);
 return vec2(view.x+.136*wave,view.y);
}
float shard(vec2 q,float depth,float spread){
 float slit=abs(fract(dot(vec2(-projection.y,projection.x),world.xy)*8.)-.5);
 float dist=length(q/vec2(spread,depth));
 if(dist<.72 && slit<.31)return 1.;
 if(dist<1. && slit<.36)return .53;
 if(dist<1.65 && slit<.23)return .24;
 return 0.;
}
vec3 silver(float shade){
 // 葦原の奥は開けた深み。月の下に波頭の欠けた筋を引く。
 vec2 delta=world.xy-vec2(2555.7,1617.5);
 if(moon<=0. || dot(delta,delta)>36. || shade>0.)return vec3(0.);
 vec2 q=ripples(delta);
 float rim=shard(q,1.03,.62);
 float trail=.42*shard(vec2(q.x*1.6,q.y-1.25),2.38,.49);
 return vec3(.71,.84,.88)*moon*max(rim,trail);
}

#endif
uniform vec2 clouds;
uniform bool silhouette;
layout(location=0) out vec4 outputColor;
layout(location=1) out vec4 surface;
void main(){
 surface=vec4(0.);
 float top=1.-step(.0002,abs(dFdy(world.z)));
 if(silhouette){
   if(material!=0.||mod(gl_FragCoord.x+gl_FragCoord.y,2.)<1.)discard;
   outputColor=vec4(1.,.83,.52,1.);
   return;
 }
 if(material==${mat.beastShadow}. && any(greaterThan(abs(texcoord-.5),vec2(.5))))discard;
 vec3 uv=vec3(texcoord,material);
 #ifdef WATER
 uv.x+=waterTime;
 #endif
 float bias=.003;
 if(material==${mat.outcrop}. || material==${mat.grass}.){
  // 急面を上から見た影の1画素は、高さが数十cm違う箇所も覆う。
  // 光に対する面の傾きから半画素ぶんの許容差を求め、岩盤と32角の枝葉の縞を防ぐ。
  vec3 n=cross(dFdx(world),dFdy(world));
  float slope=abs(dot(n,vec3(.8,-.38,1.)));
  vec3 a=abs(n);
  if(material==${mat.outcrop}. || uv.y>=.25)bias=clamp(.0015*(a.x+a.y)/max(.000001,slope),bias,.042);
  if(material==${mat.outcrop}.)uv.xy=(a.z>max(a.x,a.y)?world.xy:vec2(a.x>a.y?world.y:world.x,world.z))/8.;
 }
 // 8 m角の葉に、斜めに広がる草地の斑を重ねる。どちらも世界の1/16 mに固定。
 float turf=0.;
 if(material==${mat.meadow}.){
  vec2 grain=floor(uv.xy*128.);
  vec4 land=texel((floor(mat2(.215,-.097,.121,.149)*grain)+.5)/128.);
  turf=land.a*2.-1.5;
  uv.xy=(grain+floor(vec2(turf*39.,(land.g-.5)*18.))+.5)/128.;
 }
 vec4 tile=texel(uv.xy);
 if(tile.a==0.)discard;
 if(material==${mat.meadow}.){
  tile.rgb+=turf*vec3(.42,.26,.03);
  tile.a=1.;
 }
 vec3 c=tile.rgb*tint;
 if(material==${mat.outcrop}.){
  // 正なら緑青、負なら黄銅。層の厚い場所でも粒の間に母岩が残る。
  float ore=tile.a+abs(texcoord.x)*.31;
  if(ore>1.){
   vec3 pigment=texcoord.x>0.?vec3(.29,.73,.59):vec3(1.,.72,.27);
   c=mix(c,pigment*tile.rgb,ore>1.07?1.:.67);
  }
  tile.a=1.;
 }
 float fog=clamp(distance(center,world.xy)*mist,0.,.7);
 if(material==${mat.wick}.||material==${mat.flame}.||material==${mat.glow}.||material==${mat.smoke}.){
  c=mix(c,vec3(.68,.72,.7)*ambient,fog);
 }else if(material!=${mat.ring}.&&material!=${mat.warning}.){
 float shade=texture(depth,shadow.xy).r+bias<shadow.z?1.:0.;
 vec3 light=ambient*mix(vec3(1.),vec3(.59,.65,.78),shade);
 if(clouds.y>0.){
  vec2 q=world.xy*vec2(.29,.19)-clouds.x*vec2(10.,4.);
  float cloud=smoothstep(-.8,.84,sin(q.x+sin(q.y))+cos(q.y*1.7)+.32*cos(2.2*q.x-q.y));
  light*=1.-vec3(.24,.18,.10)*clouds.y*cloud;
 }
 vec3 glints=vec3(0.);
 #ifdef WATER
 glints=silver(shade);
 for(int i=0;i<lampCount;i++){
  vec3 d=world-lamps[i].xyz;
  vec3 flame=glow(i,d);
  light+=flame;
  if(flame.r>0.){
   vec2 q=ripples(d.xy);
   q.y+=d.z*1.428148;
   glints+=vec3(1.,.63,.19)*min(1.,flame.r*3.8)*shard(q,.81,.253);
  }
 }
 #else
 for(int i=0;i<lampCount;i++)light+=glow(i,world-lamps[i].xyz);
 #endif
 surface=vec4(c*(1.-fog)*tile.a,1.);
 #ifndef WATER
 // 霧を重ねる前に上向きの肩と武器の縁を一段明るくする。灯りのそばでは暖色を残す。
 if(sky>0. && world.z>.12 && material!=${mat.beastShadow}.){
  float rim=sky*(1.-shade*.72)*(1.-smoothstep(.4,1.,light.r));
  glints+=rim*(vec3(.057,.081,.102)+vec3(.171,.238,.274)*top)*(.34+.85*c);
 }
 #endif
 c=c*light+glints+vec3(.028,.042,.059)*shade;
 c=mix(c,vec3(.68,.72,.7)*ambient,fog);
 }
 if(material==${mat.beastShadow}. && tint.r==0.)outputColor=vec4(.021,.024,.043,.54);
 else outputColor=vec4(c,1.)*tile.a;
}
`
const stride = 28
export class Batch {
  datum = 0
  readonly planes?: Planes
  constructor(sectioned = false) {
    if (sectioned) this.planes = new Planes()
  }
  waterFaces?: Batch
  people = new Figures()
  distant = new Figures()
  player = new Figures()
  data = new Float32Array(4096 * stride)
  count = 0
  append(other: Pick<Batch, 'data' | 'count'>) {
    if (!other.count) return
    if ((this.count + other.count) * stride > this.data.length) {
      const a = new Float32Array((this.count + other.count) * stride * 2)
      a.set(this.data)
      this.data = a
    }
    const vertices = other.count * stride
    this.data.set(
      other.data.length === vertices ? other.data : other.data.subarray(0, vertices),
      this.count * stride,
    )
    this.count += other.count
  }
  quad(
    x: number,
    y: number,
    z: number,
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number,
    c: number,
    m = 0,
    u = 1,
    v = 1,
  ) {
    if (m === mat.water && this.waterFaces) {
      this.waterFaces.quad(x, y, z, ax, ay, az, bx, by, bz, c, m, u, v)
      return
    }
    if ((this.count + 1) * stride > this.data.length) {
      const d = new Float32Array(this.data.length * 2)
      d.set(this.data)
      this.data = d
    }
    const a = this.data
    const i = this.count++ * stride
    const top = m === mat.road ? 0.5 - v * 0.5 : 0
    // 4頂点の共通値を一度だけ決める。片側の辺が極端に短い面でも
    // 四隅の和の順序を揃え、隣接する面と同じ画素へ丸める。
    a[i] = x
    a[i + 1] = y
    a[i + 2] = z
    a[i + 7] = x + ax
    a[i + 8] = y + ay
    a[i + 9] = z + az
    a[i + 14] = x + bx
    a[i + 15] = y + by
    a[i + 16] = z + bz
    a[i + 21] = x + ax + bx
    a[i + 22] = y + ay + by
    a[i + 23] = z + az + bz
    a[i + 3] = a[i + 10] = a[i + 17] = a[i + 24] = m
    a[i + 4] = a[i + 11] = a[i + 18] = a[i + 25] = c
    a[i + 5] = a[i + 19] = 0
    a[i + 12] = a[i + 26] = u
    a[i + 6] = a[i + 13] = top
    a[i + 20] = a[i + 27] = v + top
  }
}

export const margin = 72
export function pipeline(gl: WebGL2RenderingContext) {
  function program(fragment: string, sourceVertex = vertex) {
    const p = gl.createProgram()
    for (const [type, source] of [
      [gl.VERTEX_SHADER, sourceVertex],
      [gl.FRAGMENT_SHADER, fragment],
    ] as const) {
      const s = gl.createShader(type)!
      gl.shaderSource(s, source)
      gl.compileShader(s)
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS))
        throw new Error(gl.getShaderInfoLog(s) ?? '描画の準備に失敗しました')
      gl.attachShader(p, s)
      gl.deleteShader(s)
    }
    gl.linkProgram(p)
    if (!gl.getProgramParameter(p, gl.LINK_STATUS))
      throw new Error(gl.getProgramInfoLog(p) ?? '描画の初期化に失敗しました')
    return p
  }
  const sun = program(shadow),
    lit = program(color(false)),
    pool = program(color(true))
  function setupTexture(target: number) {
    const texture = gl.createTexture()
    gl.bindTexture(target, texture)
    gl.texParameteri(target, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
    gl.texParameteri(target, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
    gl.texParameteri(target, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(target, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    return texture
  }
  const layers = pageDepth(gl.getParameter(gl.MAX_ARRAY_TEXTURE_LAYERS))
  if (
    layers < Math.max(base + 1, bodyLayers) ||
    gl.getParameter(gl.MAX_TEXTURE_SIZE) < Math.max(size, 1024)
  )
    throw new Error('画像の上限を超えました')
  const tiles = palette()
  function page(depth = layers - base) {
    const array = setupTexture(gl.TEXTURE_2D_ARRAY)
    gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, gl.RGBA8, size, size, depth)
    return array
  }
  gl.activeTexture(gl.TEXTURE0)
  const first = page(layers)
  gl.texSubImage3D(
    gl.TEXTURE_2D_ARRAY,
    0,
    0,
    0,
    0,
    size,
    size,
    base,
    gl.RGBA,
    gl.UNSIGNED_BYTE,
    tiles,
  )
  const shadows = gl.createFramebuffer(),
    frame = gl.createFramebuffer()
  gl.bindFramebuffer(gl.FRAMEBUFFER, shadows)
  gl.activeTexture(gl.TEXTURE1)
  setupTexture(gl.TEXTURE_2D)
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    gl.DEPTH_COMPONENT24,
    1024,
    1024,
    0,
    gl.DEPTH_COMPONENT,
    gl.UNSIGNED_INT,
    null,
  )
  gl.framebufferTexture2D(
    gl.FRAMEBUFFER,
    gl.DEPTH_ATTACHMENT,
    gl.TEXTURE_2D,
    gl.getParameter(gl.TEXTURE_BINDING_2D),
    0,
  )
  gl.drawBuffers([gl.NONE])
  gl.readBuffer(gl.NONE)
  function check() {
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE)
      throw new Error('描画先が不完全です')
  }
  check()
  const scenery = gl.createFramebuffer()
  for (const [target, extra] of [
    [frame, 0],
    [scenery, margin * 2],
  ] as const) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, target)
    for (const [attachment, format] of [
      [gl.COLOR_ATTACHMENT0, gl.RGBA8],
      [gl.DEPTH_ATTACHMENT, gl.DEPTH_COMPONENT24],
    ] as const) {
      if (target === scenery && attachment === gl.DEPTH_ATTACHMENT) {
        // 深度と、局所光を掛ける前の素材色を保存する。日陰と雲を含む環境光は従来の色面に焼く。
        for (const [unit, slot, storage] of [
          [gl.TEXTURE4, gl.DEPTH_ATTACHMENT, gl.DEPTH_COMPONENT24],
          [gl.TEXTURE5, gl.COLOR_ATTACHMENT1, gl.RGBA8],
        ] as const) {
          gl.activeTexture(unit)
          setupTexture(gl.TEXTURE_2D)
          gl.texStorage2D(gl.TEXTURE_2D, 1, storage, W + extra, H + extra)
          gl.framebufferTexture2D(
            gl.FRAMEBUFFER,
            slot,
            gl.TEXTURE_2D,
            gl.getParameter(gl.TEXTURE_BINDING_2D),
            0,
          )
        }
        gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1])
        continue
      }
      const r = gl.createRenderbuffer()
      gl.bindRenderbuffer(gl.RENDERBUFFER, r)
      gl.renderbufferStorage(gl.RENDERBUFFER, format, W + extra, H + extra)
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, attachment, gl.RENDERBUFFER, r)
    }
    check()
  }
  const buf = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, buf)
  const vao = gl.createVertexArray()
  gl.bindVertexArray(vao)
  for (let i = 0; i < 2; i++) {
    gl.enableVertexAttribArray(i)
    gl.vertexAttribPointer(i, i === 1 ? 4 : 3, gl.FLOAT, false, 7 * 4, i * 12)
  }
  // 地形・建具と手持ち品は面を一括転送する。
  const elements = gl.createBuffer()
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, elements)
  let capacity = 0
  gl.disable(gl.DITHER)
  gl.enable(gl.DEPTH_TEST)
  gl.depthFunc(gl.LEQUAL)
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
  function bind(shader: WebGLProgram) {
    const location = (key: string) => gl.getUniformLocation(shader, key)
    gl.useProgram(shader)
    gl.uniform1i(location('reach'), 3)
    gl.uniform1i(location('depth'), 1)
    gl.uniform1i(location('profiles'), 2)
    return {
      matrix: location('projection'),
      offset: location('offset'),
      extent: location('extent'),
      center: location('center'),
      lamps: location('lamps'),
      lampCount: location('lampCount'),
      ambient: location('ambient'),
      mist: location('mist'),
      water: location('waterTime'),
      moon: location('moon'),
      clouds: location('clouds'),
      figures: location('figures'),
      skylight: location('skylight'),
      silhouette: location('silhouette'),
    }
  }
  const sunCenter = gl.getUniformLocation(sun, 'center')
  const illuminate = spill(gl, program)
  const wet = bind(pool),
    dry = bind(lit)
  const { extent, center, lampCount, silhouette } = dry
  const slices = prepareSlices(gl, lit)
  const planes = preparePlanes(gl, sun, lit, tiles, first, page, layers)
  function mesh() {
    gl.bindVertexArray(vao)
    gl.bindBuffer(gl.ARRAY_BUFFER, buf)
  }
  mesh()
  gl.useProgram(sun)
  gl.uniform1i(gl.getUniformLocation(sun, 'depthOnly'), 1)
  let oldX = 0,
    oldY = 0,
    cx = 0,
    cy = 0
  const redisplay = () => present(gl, frame)
  function draw(
    batch: Batch,
    opaque: number,
    camera: { x: number; y: number; k: number; angle: number },
    light: number[],
    fog: number,
    lights: Float32Array,
    t: number,
    background?: Batch,
    heroStart = 0,
    heroEnd = 0,
    wind = 0,
    bank = 0,
    mask?: Occlusion,
    moonlight = 0,
    wetStart = 0,
    wetEnd = 0,
    sky?: { start: number; end: number; strength: number },
    outline = true,
  ) {
    const { x, y, k, angle } = camera
    const p = projection(angle, k),
      delta = p.project(x, y, batch.datum),
      axis = p.project(1, 0, 0),
      side = p.project(0, 1, 0)
    const dx = Math.round(delta.x),
      dy = Math.round(delta.y)
    function upload(source: Batch) {
      if (source.count > capacity) {
        capacity = source.data.length / stride
        const order = new Uint32Array(capacity * 6)
        for (let i = 0; i < capacity; i++) {
          const v = i * 4
          order.set([v, v + 1, v + 2, v + 2, v + 1, v + 3], i * 6)
        }
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, order, gl.STATIC_DRAW)
      }
      gl.bufferData(gl.ARRAY_BUFFER, source.data, gl.STREAM_DRAW, 0, source.count * stride)
    }
    let count = 0
    while (count < limit.normal.lights && lights[count * 4 + 3]! !== 0) count++
    if (mask?.dirty) {
      gl.activeTexture(gl.TEXTURE3)
      gl.texSubImage2D(
        gl.TEXTURE_2D,
        0,
        0,
        0,
        rays * 4,
        count,
        gl.RED,
        gl.UNSIGNED_BYTE,
        mask.reach,
      )
    }
    // 反射の計算を人物・草木に含めない。揺れと予兆は同一の時刻を使う。
    const surge = wind * wind * (3 - 2 * wind)
    function uniforms(shader: WebGLProgram, u: typeof dry) {
      gl.useProgram(shader)
      gl.uniform4f(u.matrix, axis.x / k, side.x / k, k, k * sinB)
      gl.uniform2f(u.offset, -dx, -dy)
      gl.uniform3fv(u.ambient, light)
      gl.uniform4fv(u.lamps, lights)
      gl.uniform1f(u.mist, fog)
      gl.uniform1f(u.water, Math.floor(t * 8 + 128 * surge) / 128)
      gl.uniform2f(u.clouds, bank, Math.sin(bank * Math.PI) ** 2)
    }
    uniforms(lit, dry)
    if (background) {
      oldX = dx
      oldY = dy
      cx = Math.round(x / 3) * 3
      cy = Math.round(y / 3) * 3
      upload(background)
      gl.bindFramebuffer(gl.FRAMEBUFFER, shadows)
      gl.useProgram(sun)
      gl.uniform2f(sunCenter, cx, cy)
      gl.viewport(0, 0, 1024, 1024)
      gl.clear(gl.DEPTH_BUFFER_BIT)
      gl.drawElements(gl.TRIANGLES, background.count * 6, gl.UNSIGNED_INT, 0)
      planes(sun, background.planes)
      mesh()
      gl.bindFramebuffer(gl.FRAMEBUFFER, scenery)
      gl.viewport(0, 0, W + margin * 2, H + margin * 2)
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
      gl.useProgram(lit)
      gl.uniform1f(dry.skylight, 0)
      gl.uniform1i(lampCount, 0)
      gl.uniform2f(center, cx, cy)
      gl.uniform2f(extent, W / 2 + margin, -H / 2 - margin)
      gl.drawElements(gl.TRIANGLES, background.count * 6, gl.UNSIGNED_INT, 0)
      planes(lit, background.planes)
      mesh()
    }
    const sx = margin + dx - oldX,
      sy = margin + oldY - dy
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, scenery)
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, frame)
    gl.blitFramebuffer(
      sx,
      sy,
      sx + W,
      sy + H,
      0,
      0,
      W,
      H,
      gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT,
      gl.NEAREST,
    )
    gl.viewport(0, 0, W, H)
    if (count) {
      illuminate(count, lights, axis.x / k, side.x / k, k, dx, dy, sx, sy)
      gl.useProgram(lit)
    }
    gl.uniform1i(lampCount, count)
    gl.uniform2f(extent, W / 2, -H / 2)
    if (sky) gl.uniform4f(dry.figures, sky.start * 4, sky.end * 4, heroStart * 4, heroEnd * 4)
    gl.uniform1f(dry.skylight, sky?.strength ?? 0)
    upload(batch)
    // 自分の背面を誤って着色しないよう、背景と他者の深度だけを先に用意。
    if (heroEnd > heroStart) {
      if (wetEnd > wetStart) {
        uniforms(pool, wet)
        gl.uniform1f(wet.moon, moonlight)
        gl.uniform2f(wet.center, cx, cy)
        gl.uniform2f(wet.extent, W / 2, -H / 2)
        gl.uniform1i(wet.lampCount, count)
        gl.drawElements(gl.TRIANGLES, (wetEnd - wetStart) * 6, gl.UNSIGNED_INT, wetStart * 24)
        gl.useProgram(lit)
      }
      if (wetStart) gl.drawElements(gl.TRIANGLES, wetStart * 6, gl.UNSIGNED_INT, 0)
      gl.drawElements(gl.TRIANGLES, (heroStart - wetEnd) * 6, gl.UNSIGNED_INT, wetEnd * 24)
      planes(lit, batch.planes, 0, batch.planes?.held)
      slices(batch.people, 1)
      slices(batch.distant, 2)
      mesh()
      if (outline) {
        gl.depthMask(false)
        gl.depthFunc(gl.GREATER)
        gl.uniform1i(silhouette, 1)
        gl.drawElements(gl.TRIANGLES, (heroEnd - heroStart) * 6, gl.UNSIGNED_INT, heroStart * 6 * 4)
        slices(batch.player, 1)
        mesh()
        gl.uniform1i(silhouette, 0)
        gl.depthFunc(gl.LEQUAL)
        gl.depthMask(true)
      }
    }
    gl.drawElements(gl.TRIANGLES, (opaque - heroStart) * 6, gl.UNSIGNED_INT, heroStart * 6 * 4)
    planes(lit, batch.planes, heroEnd > heroStart ? batch.planes?.held : 0)
    slices(batch.player, 1)
    mesh()
    if (batch.count > opaque) {
      gl.enable(gl.BLEND)
      gl.depthMask(false)
      gl.drawElements(gl.TRIANGLES, (batch.count - opaque) * 6, gl.UNSIGNED_INT, opaque * 6 * 4)
      gl.depthMask(true)
      gl.disable(gl.BLEND)
    }
    redisplay()
  }
  return Object.assign(draw, { redisplay })
}
