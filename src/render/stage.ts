import { clamp, least, mix, smooth } from '../core/math.ts'
import { Volumes } from '../body/core/volume.ts'
import { row, rows, tones } from '../art/tones.ts'
import { layerOf } from '../world/pulse.ts'
import { pulses } from '../world/regions/pulses.ts'
import { partOf, type Item, type Site } from '../world/site.ts'
import type { Space } from '../world/space.ts'
import { Air, airStride } from './air.ts'
import { Atlas } from './atlas.ts'
import { Backdrop, bareSide, margin, Paint, type View } from './backdrop.ts'
import { Crowd } from './crowd.ts'
import { blockers, cutLimit, depart, footing, laid, poles, tighten, type Opened } from './cut.ts'
import { Kit, supported, unit, type Program } from './gl.ts'
import type { Box } from '../world/land.ts'
import { Ground } from './ground.ts'
import { rush } from './sky.ts'
import { Quarry } from './quarry.ts'
import {
  around,
  cosB,
  crop,
  H,
  project,
  sinB,
  tilt,
  unproject,
  viewport,
  W,
  type Camera,
  type Patch,
} from './screen.ts'
import * as body from './shaders/body.ts'
import * as brick from './shaders/brick.ts'
import {
  bodyLimit,
  lampLimit,
  mapSide,
  rays,
  screen,
  shading,
  span,
  supplest,
} from './shaders/common.ts'
import { scuffStride, type Scuffs } from './scuffs.ts'
import * as terrain from './shaders/ground.ts'
import * as lighting from './shaders/light.ts'
import * as coast from './shaders/offing.ts'
import * as post from './shaders/post.ts'
import { bodyMask, chartCells, chartMetres, lightAreas, type Sight } from './sight.ts'
import { sheetTall, sheetWide, sprites } from './sprites.ts'

const two = <T>(make: () => T): [T, T] => [make(), make()]
type Triple = readonly [number, number, number]
export type Sky = {
  // 昼の割合。
  day: number
  sun: Triple
  sky: Triple
  fogColor: Triple
  fog: number
  // 夜や地下で、見えない所に残る影の色。
  dim: Triple
  // 水面が神の血である割合。
  blood: number
  // 目が慣れた足元の明るさと、屋内に残る外光の割合。
  night: readonly [number, number, number, number]
  slant: readonly [number, number]
  // 雲の影の流れと濃さ。
  clouds: readonly [number, number]
  // 日差しの帯、明るい所のにじみ、灯りの周りの光。
  haze: Triple
  mist: number
  // 雨に濡れた割合。
  wet: number
}
// 戸、荷車、落とした物など、動くか、いつでも消える部品。
export type Thing = {
  part: string
  x: number
  y: number
  z: number
  turn: number
  // 部品を読み込み終えるまで、代わりに出す物。
  until?: string
  tilt?: number
  roll?: number
  size?: number
  look?: number
  lit?: boolean
  // 火の消えた灯り。
  cold?: boolean
  // 風に揺れるだけの物。
  sways?: boolean
  // 飛んでいる物。主人公の手前を横切っても抜かない。
  flying?: boolean
}
// 床板の隙間へ、下の階から漏れる光。床の部品の位置と向きと大きさ、灯りの x、y、強さ、床までの高さ、光をさえぎる者。
export type Leaks = {
  floor: readonly [number, number, number, number]
  z: number
  lamps: readonly (readonly [number, number, number, number])[]
  shades: readonly (readonly [number, number])[]
}
// 鼓動でうねる床と壁。中心と、1 mごとの持ち上がり（画素）。
export type Throb = { x: number; y: number; z: number; rings: Float32Array }
// 地面の神の血を、心臓から外へ走る光。x と y は心臓の位置。clock は心臓で光が出る時計、
// force は強さで、鼓動が止まった後は負にする。since は大きな鼓動からの秒数、gate はその現れ始めの強さ。
export type Flow = {
  x: number
  y: number
  clock: number
  force: number
  since: number
  gate: number
}
// 世界に貼った、cells 升四方の図。metres ごとに同じ図を繰り返し、カメラの周りだけが正しい。
export type Breeze = { data: Uint8Array; cells: number; metres: number; seconds: number }
// 護送の舟から見る沖。ahead は島を向いているか、row は水平線の行、alive は灯りと鼓動の強さ、
// lantern は舳先の灯りの画面の位置と明るさ、rim は輪郭に当たる月明かり。
type Offing = {
  ahead: boolean
  row: number
  alive: number
  lantern: Triple
  // 鼓動の光の強さ。
  force: number
  rim: number
  // 話す人の画面の位置と、ここから離れた所を暗くする強さ。
  spot?: Triple | undefined
}
export type Shot = {
  camera: Camera
  layer: number
  cut: Opened | undefined
  lit: boolean
  sky: Sky
  hero: { x: number; y: number; z: number; tall: number }
  // 戸や窓から覗いている、壁の向こうの所。体の周りの代わりに、ここを見せる。
  peep?: Shot['hero'] | undefined
  // 間合いに入っている敵と、主人公からの距離。
  rival?: { x: number; y: number; z: number; tall: number; far: number } | undefined
  indoors: boolean
  things: readonly Thing[]
  scuffs?: Scuffs
  bodies: Volumes
  // 影と縁取りを付ける体。先頭が主人公。
  // 主人公に詰め寄っている敵の数。
  pressed: number
  // 大きな敵と体が重なっている度合い。
  loomed: number
  figures: readonly { x: number; y: number; z: number; tall: number }[]
  sight: Sight
  air: Air
  beat: number
  // 床を伝わる打撃の輪。中心、今の半径、明るさ。
  ripple?: readonly [number, number, number, number, number] | undefined
  // 水面を伝う波の、中心、先頭までの距離、高さ。
  heave?: readonly [number, number, number, number] | undefined
  // 水に広がる血の、中心、広がり、冷えた度合い。
  taint?: readonly [number, number, number, number] | undefined
  offing?: Offing
  leaks?: Leaks | undefined
  throb?: Throb | undefined
  flow?: Flow
  // 風と、踏み分けた草。
  breeze?: Breeze | undefined
  // 楔を打ち直して、地中の血が静まった所。東、南、半径。
  quelled?: readonly (readonly [number, number, number])[]
  // 残酷な表現を控えめにする時は0。
  gore: number
  // 攻撃を溜めた敵の輪郭を引く補助。
  aided?: boolean
  mood: readonly [number, number, number, number]
  // 虫の群れに包まれている度合い。
  swarm?: number
  // 花の丘が枯れている。
  wilt?: boolean
  // 軽量設定。日差しの帯と、にじみを省く。
  plain?: boolean
  pulse: readonly [number, number, number, number]
  seconds: number
  // 暗転していて見えない。部品と背景の準備だけを進める。
  hidden?: boolean
}
// 地面を見せない場面。
const calm: Flow = { x: 0, y: 0, clock: 0, force: 1, since: 0, gate: 0 }
export const fits = (gl: WebGL2RenderingContext) => supported(gl)

// 部品の座標で見た位置。
const local = (it: Item, x: number, y: number) => {
  const c = Math.cos(it.turn),
    q = Math.sin(it.turn),
    dx = x - it.x,
    dy = y - it.y
  return [(dx * c + dy * q) / it.size, (dy * c - dx * q) / it.size] as const
}
// 写す画像の余白。カメラがこれより動いたら描き直す。
const slack = 48
// 揺れる物をひと通り描き直すコマ数。
const turnover = 6
type Slow = { key: string; x: number; y: number; age: number; boxes: Patch[] }
export class Stage {
  readonly canvas: HTMLCanvasElement
  integer = false
  private readonly lights = new Float32Array(4 * Math.max(lampLimit, bodyLimit))
  private kit!: Kit
  private programs!: ReturnType<typeof compile>
  private atlas!: Atlas
  private ground!: Ground
  private crowd!: Crowd
  private paint!: Paint
  backdrop!: Backdrop
  private near!: { albedo: WebGLTexture; bearing: WebGLTexture; depth: WebGLTexture }
  private frames!: {
    moving: WebGLFramebuffer
    slowCast: WebGLFramebuffer
    slowFace: WebGLFramebuffer[]
    surface: WebGLFramebuffer
    scuffed: WebGLFramebuffer
    cluttered: WebGLFramebuffer
    lit: WebGLFramebuffer
    floating: WebGLFramebuffer
    highest: WebGLFramebuffer
    trimmed: WebGLFramebuffer
    far: WebGLFramebuffer
    aura: WebGLFramebuffer
    spare: WebGLFramebuffer
    glow: WebGLFramebuffer
    done: [WebGLFramebuffer, WebGLFramebuffer]
  }
  private pictures!: {
    lit: WebGLTexture
    trimmed: WebGLTexture
    done: [WebGLTexture, WebGLTexture]
    veil: [WebGLTexture, WebGLTexture]
    glow: WebGLTexture
  }
  private airVao!: WebGLVertexArrayObject
  private airBuffer!: WebGLBuffer
  private blank!: WebGLVertexArrayObject
  readonly quarry: Quarry
  // タイトルの遠景。描画先が失われた時に、もう一度送る。
  private isle: readonly [ImageBitmap, ImageBitmap] | undefined
  private site: Site | undefined
  private space: Space | undefined
  private current = 0
  private blend = 0
  private wilt = false
  private swatch?: WebGLTexture
  private breeze?: WebGLTexture | undefined
  private slow: { cast: Slow; face: Slow } = {
    cast: { key: '', x: 0, y: 0, age: 0, boxes: [] },
    face: { key: '', x: 0, y: 0, age: 0, boxes: [] },
  }
  // 揺れる物の絵。片方を重ねる間に、もう片方へ1コマに少しずつ描く。
  private sways!: { albedo: WebGLTexture; bearing: WebGLTexture; depth: WebGLTexture }[]
  private ahead = { side: 1, step: 0, x: 0, y: 0, boxes: [] as Patch[] }
  // 溶かしている前の画面の表示と、中心の画素。
  private left: { v: View; x: number; y: number } | undefined
  private melting = false
  // 前のコマの画面が、同じ場所の絵として残っているか。
  private drawn = false
  private last = 0
  hole = 0
  // 手前の地面も抜くか。
  private dig: number | undefined
  // 抜く所の、主人公からのずれと広さ（m）。
  private window = { x: 0, y: 0, z: 0, r: 1.5 }
  private gap = 0
  private crush = 0
  private loom = 0
  hiding: readonly Item[] = []
  private bloom = 0
  lost = false
  onrestore: () => void = () => {}

  constructor(canvas: HTMLCanvasElement, base: string) {
    this.canvas = canvas
    this.quarry = new Quarry(base)
    const gl = canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      depth: false,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false,
    })
    if (!gl || !supported(gl)) throw Error('この端末では画面を描けません')
    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault()
      this.lost = true
    })
    canvas.addEventListener('webglcontextrestored', () => {
      this.build(gl)
      this.lost = false
      if (this.site && this.space) this.world(this.site, this.space)
      this.onrestore()
    })
    this.build(gl)
  }
  private build(gl: WebGL2RenderingContext) {
    const kit = (this.kit = new Kit(gl))
    this.slow.cast.key = this.slow.face.key = ''
    gl.disable(gl.DITHER)
    gl.enable(gl.DEPTH_TEST)
    gl.depthFunc(gl.LEQUAL)
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    this.breeze = undefined
    this.programs = compile(kit)
    const cube = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, cube)
    gl.bufferData(
      gl.ARRAY_BUFFER,
      // 外向きが表になる12枚の三角形。
      new Float32Array(
        [
          0, 2, 6, 0, 6, 4, 1, 5, 7, 1, 7, 3, 0, 4, 5, 0, 5, 1, 2, 3, 7, 2, 7, 6, 0, 1, 3, 0, 3, 2,
          4, 6, 7, 4, 7, 5,
        ].flatMap((v) => [v & 1, (v >> 1) & 1, v >> 2]),
      ),
      gl.STATIC_DRAW,
    )
    this.swatch = kit.plane('swatch', gl.RGBA8, 256, rows)
    this.wilt = false
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 256, rows, gl.RGBA, gl.UNSIGNED_BYTE, tones())
    kit.plane('sprites', gl.RGBA8, sheetWide, sheetTall)
    gl.texSubImage2D(
      gl.TEXTURE_2D,
      0,
      0,
      0,
      sheetWide,
      sheetTall,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      sprites(),
    )
    kit.plane('reach', gl.R32F, rays * 4, lampLimit + 2)
    kit.plane('memory', gl.RG8, chartCells, chartCells, true)
    this.atlas = new Atlas(kit, this.quarry, cube)
    this.ground = new Ground(kit, this.quarry)
    this.crowd = new Crowd(kit, cube)
    this.paint = new Paint(kit, this.programs, this.atlas, this.ground)
    this.backdrop = new Backdrop(kit, this.paint)
    this.ground.onplot = (x, y, z0, z1) => this.backdrop.relay(x, y, 8, z0, z1)
    // 結び付いたまま残るのは最後に作った方なので、moving を後に作る。
    const slowCast = kit.target([], kit.plane('moving', gl.DEPTH_COMPONENT24, mapSide, mapSide)),
      moving = kit.target([], kit.plane('moving', gl.DEPTH_COMPONENT24, mapSide, mapSide))
    const w = W + slack * 2,
      h = H + slack * 2
    this.sways = two(() => ({
      albedo: kit.plane('albedo', gl.RGBA8, w, h),
      bearing: kit.plane('bearing', gl.RGBA8, w, h),
      depth: kit.plane('depth', gl.DEPTH_COMPONENT24, w, h),
    }))
    const slowFace = this.sways.map((t) => kit.target([t.albedo, t.bearing], t.depth))
    this.near = {
      albedo: kit.plane('albedo', gl.RGBA8, W, H),
      bearing: kit.plane('bearing', gl.RGBA8, W, H),
      depth: kit.plane('depth', gl.DEPTH24_STENCIL8, W, H),
    }
    const surface = kit.target([this.near.albedo, this.near.bearing], this.near.depth, true)
    const lit = kit.plane('picture', gl.RGB10_A2, W, H),
      trimmed = kit.plane('picture', gl.RGB10_A2, W, H)
    const done = two(() => kit.plane('previous', gl.RGBA8, W, H))
    const veil = two(() => kit.plane('aura', gl.RGB10_A2, W / 4, H / 4, true)),
      // 画面の全画素で補間して読むので、読むのが速い形式にする。
      glow = kit.plane('aura', gl.RGBA8, W / 2, H / 2, true)
    this.pictures = { lit, trimmed, done, veil, glow }
    this.frames = {
      moving,
      slowCast,
      slowFace,
      surface,
      scuffed: kit.target([this.near.albedo]),
      cluttered: kit.target([kit.plane('cluttered', gl.RGBA8, 1, 1)]),
      lit: kit.target([lit]),
      floating: kit.target([lit]),
      highest: kit.target([kit.plane('highest', gl.R32UI, W, Math.ceil(H / post.rows))]),
      trimmed: kit.target([trimmed]),
      aura: kit.target([veil[0]]),
      spare: kit.target([veil[1]]),
      glow: kit.target([glow]),
      done: [kit.target([done[0]]), kit.target([done[1]])],
      far: kit.target([kit.plane('far', gl.RGB10_A2, W, H)]),
    }
    if (this.isle) this.view(this.isle)
    this.blank = gl.createVertexArray()
    this.airVao = gl.createVertexArray()
    this.airBuffer = gl.createBuffer()
    gl.bindVertexArray(this.airVao)
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([0, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1, 1]),
      gl.STATIC_DRAW,
    )
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
    gl.bindBuffer(gl.ARRAY_BUFFER, this.airBuffer)
    for (let i = 0; i < 4; i++) {
      gl.enableVertexAttribArray(i + 1)
      gl.vertexAttribPointer(i + 1, 4, gl.FLOAT, false, airStride * 4, i * 16)
      gl.vertexAttribDivisor(i + 1, 1)
    }
  }
  view(pictures: readonly [ImageBitmap, ImageBitmap]) {
    const { gl } = this.kit
    this.isle = pictures
    for (const [i, slot] of (['isle', 'isleGlow'] as const).entries()) {
      const it = pictures[i]!
      this.kit.plane(slot, gl.RGBA8, it.width, it.height)
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, it)
    }
  }
  // この世界を描いているか。
  holds(site: Site) {
    return this.site === site
  }
  world(site: Site, space: Space) {
    if (site !== this.site) this.quarry.world(site)
    this.site = site
    this.space = space
    this.paint.site = site
    this.paint.alive = (it) => !space.gone.has(it.id) && (!it.when || space.on(it.when))
    this.paint.reset()
    this.ground.world(site.survey)
    this.backdrop.redo()
  }
  // 状態が変わって現れた、または消えた物の周りを描き直す。
  mend(item: Item) {
    this.backdrop.mend(item, true)
  }
  // 火が消えている物を伝え、変わった物だけを塗り直す。
  chill(cold: ReadonlySet<number>, turned: readonly Item[]) {
    this.paint.cold = (it) => cold.has(it.id)
    for (const it of turned) this.backdrop.recolor(it)
  }
  // 水位や家が変わった後に、その辺りの地面を計算し直す。
  redo(touches: (layer: number, box: Box) => boolean) {
    this.ground.refresh(touches)
  }
  // 画面に入る物が揃ったか。読み込み中と暗転の終わりを決める。
  // 画面の隅は、中央から18 mほど離れている。
  ready(x: number, y: number) {
    if (this.lost || this.backdrop.view?.layer !== this.layer) return false
    const missing = this.ground.progress(x, y, 19).left
    let parts = 0
    for (const it of this.paint.items())
      if (
        Math.hypot(it.x - x, it.y - y) < 30 &&
        this.paint.alive(it) &&
        this.quarry.has(it.part) &&
        this.atlas.waiting(it.part)
      )
        parts++
    // 動く施設の部品は、鼓動で入れ替わる形もすべて揃える。
    for (const name of this.moving(this.layer, x, y)) if (this.lacks(name)) parts++
    return !missing && !parts && !this.lacking && !this.backdrop.busy
  }
  private *moving(layer: number, x: number, y: number) {
    if (!this.site) return
    for (const p of pulses)
      if (Math.hypot(p.x - x, p.y - y) < 30 && layerOf(this.site, p) === layer) yield* p.parts
  }
  // 頼んでもまだ届いていない部品か。
  private lacks(name: string) {
    return !this.atlas.want(name) && this.quarry.has(name) && this.atlas.waiting(name)
  }
  private layer = 0
  // 戸のように毎コマ置く物のうち、まだ形が届いていない数。
  private lacking = 0
  progress(x: number, y: number) {
    let all = 0,
      left = 0
    for (const it of this.paint.items()) {
      if (Math.hypot(it.x - x, it.y - y) > 30 || !this.paint.alive(it)) continue
      all++
      if (this.atlas.waiting(it.part)) left++
    }
    const ground = this.ground.progress(x, y, 19)
    return { left: left + ground.left, all: all + ground.all }
  }
  preparePart(name: string) {
    this.atlas.want(name)
  }
  // 別の場所へ移る前に、行き先の地面と部品を頼んでおく。
  prepare(x: number, y: number, layer: number, urgent = false) {
    this.ground.foresee(layer, x, y, 19, urgent)
    if (!this.site) return
    // 戸は開閉するので、下の固定物の一覧には入っていない。
    for (const d of this.site.doors)
      if (d.layer === layer && Math.hypot(d.x - x, d.y - y) < 21 && this.site.shown(d))
        this.atlas.want(d.part)
    for (const it of this.site.itemsNear(layer, x - 30, y - 30, x + 30, y + 30, new Set()))
      this.atlas.want(it.part)
    for (const name of this.moving(layer, x, y)) this.atlas.want(name)
  }
  get detail() {
    return { atlas: this.atlas.full, plots: this.ground.waiting, parts: this.atlas.busy }
  }
  private bindNear() {
    this.kit.bind('albedo', this.near.albedo)
    this.kit.bind('bearing', this.near.bearing)
    this.kit.bind('depth', this.near.depth)
  }
  private full() {
    const { gl } = this.kit
    gl.bindVertexArray(this.blank)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }
  private patches(p: Program, sight: Sight, camera: Camera, figures: Shot['figures']) {
    const { gl } = this.kit,
      visible = bodyMask(camera, sight, figures),
      areas = lightAreas(camera, sight).toSorted((a, b) => a.mask - b.mask)
    if (areas.length > 1) gl.enable(gl.SCISSOR_TEST)
    const slots: number[] = []
    let sent = -1,
      last = -1
    // 同じ組み合わせの区画を続けて描けば、灯りを送り直さずに済む。
    for (const area of areas) {
      const { x, y, w, h, mask } = area
      const bits = visible(area)
      if (bits !== last) {
        last = bits
        let n = 0
        for (let i = 0; i < bodyLimit; i++) {
          if (!(bits & (1 << i))) continue
          const f = figures[i]!
          this.lights[n++] = f.x
          this.lights[n++] = f.y
          this.lights[n++] = f.z
          this.lights[n++] = f.tall
        }
        gl.uniform1i(p.at('bodyCount'), n / 4)
        if (n) gl.uniform4fv(p.at('bodies'), this.lights, 0, n)
      }
      if (mask !== sent) {
        sent = mask
        slots.length = 0
        for (let i = 0; i < sight.count; i++) if (mask & (1 << i)) slots.push(i)
        gl.uniform1i(p.at('lampCount'), slots.length)
        if (mask)
          for (const k of ['lamps', 'hues', 'cones', 'storeys'] as const) {
            const size = k === 'storeys' ? 3 : 4
            let n = 0
            for (const i of slots)
              for (let j = 0; j < size; j++) this.lights[n++] = sight[k][i * size + j]!
            if (size === 3) gl.uniform3fv(p.at(k), this.lights, 0, n)
            else gl.uniform4fv(p.at(k), this.lights, 0, n)
          }
      }
      if (areas.length > 1) gl.scissor(x, y, w, h)
      this.full()
    }
    if (areas.length > 1) gl.disable(gl.SCISSOR_TEST)
  }
  private things(
    p: ReturnType<typeof compile>['brick'],
    list: readonly Thing[],
    dir: Triple,
    color: boolean,
    lit: boolean,
  ) {
    const { gl } = this.kit
    gl.useProgram(p.p)
    gl.enable(gl.CULL_FACE)
    for (const t of list) {
      const m = this.atlas.want(t.part) ?? (t.until && this.atlas.want(t.until))
      if (!m) continue
      const v = (t.size ?? 1) / 24,
        c = Math.cos(t.turn),
        s = Math.sin(t.turn),
        a = t.tilt ?? 0,
        b = t.roll ?? 0,
        ca = Math.cos(a),
        sa = Math.sin(a),
        cb = Math.cos(b),
        sb = Math.sin(b)
      // 向き、前後の傾き（y軸まわり）、左右の傾き（x軸まわり）の順。
      const x = [c * ca, s * ca, -sa],
        y = [c * sa * sb - s * cb, s * sa * sb + c * cb, ca * sb],
        z = [c * sa * cb + s * sb, s * sa * cb - c * sb, ca * cb]
      gl.uniformMatrix3fv(
        p.at('axes'),
        false,
        [...x, ...y, ...z].map((n) => n * v),
      )
      const [ox, oy, oz] = m.origin,
        q = t.size ?? 1
      gl.uniform3f(
        p.at('root'),
        t.x + (ox * x[0]! + oy * y[0]! + oz * z[0]!) * q,
        t.y + (ox * x[1]! + oy * y[1]! + oz * z[1]!) * q,
        t.z + (ox * x[2]! + oy * y[2]! + oz * z[2]!) * q,
      )
      const dot = (n: number[]) => (dir[0] * n[0]! + dir[1] * n[1]! + dir[2] * n[2]!) / v
      gl.uniform3f(p.at('ray'), dot(x), dot(y), dot(z))
      if (color)
        gl.uniform1i(
          p.at('row'),
          row(
            t.look ?? this.site!.survey.lookAt(t.x, t.y),
            t.cold ? 'cold' : t.lit && lit ? 'night' : 'day',
          ),
        )
      gl.bindVertexArray(m.vao)
      gl.bindBuffer(gl.ARRAY_BUFFER, m.buffer)
      for (let i = 0; i < 3; i++)
        gl.vertexAttribPointer(i + 1, 3, gl.UNSIGNED_SHORT, false, 18, i * 6)
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, m.count)
    }
    gl.disable(gl.CULL_FACE)
  }
  // 描き置いた画像を写す時に、草木や布の画素を風下へずらす。
  private sway({ breeze: b, camera, hero }: Shot, p: Program) {
    const { gl } = this.kit
    gl.uniform1i(p.at('windy'), b ? 1 : 0)
    if (!b) return
    if (!this.breeze) {
      this.breeze = this.kit.plane('breeze', gl.RGBA8, b.cells, b.cells, true)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT)
    }
    this.kit.bind('breeze', this.breeze)
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, b.cells, b.cells, gl.RGBA, gl.UNSIGNED_BYTE, b.data)
    const down = Math.sin(camera.tilt ?? tilt),
      ca = Math.cos(camera.angle),
      sa = Math.sin(camera.angle),
      far = supplest * camera.k,
      right = 1 / (camera.k * b.metres),
      up = right / down,
      // 景色は画素に丸めて写す。端数のある隅から求めると、歩くたびに揺れの模様が草木とずれてちらつく。
      at = Backdrop.origin(camera),
      from = project(camera, 0, 0, 0),
      corner = (z: number) => {
        const c = unproject(camera, at.x + from.x - W / 2, at.y + from.y + H / 2, z)
        return [c.x / b.metres, c.y / b.metres] as const
      }
    gl.uniform2f(p.at('rooted'), ...corner(hero.z))
    // 細かな震えは高さの違いでも模様がずれるので、主人公の高さによらない位置で決める。
    gl.uniform2f(p.at('quiver'), ...corner(0))
    gl.uniformMatrix2fv(p.at('across'), false, [ca * right, -sa * right, -sa * up, -ca * up])
    gl.uniformMatrix2fv(p.at('pushed'), false, [
      ca * far,
      -sa * down * far,
      -sa * far,
      -ca * down * far,
    ])
    gl.uniform1f(p.at('seconds'), b.seconds)
  }
  // 風に揺れる物は1秒に2画素ほどしか動かないので、影も姿も数コマに一度だけ描き、間のコマはカメラが動いた分だけずらして写す。描き直す時に true を返す。
  private due(slow: Slow, key: string, x: number, y: number, long: number) {
    slow.age++
    if (
      key === slow.key &&
      slow.age < long &&
      Math.max(Math.abs(x - slow.x), Math.abs(y - slow.y)) <= slack
    )
      return false
    Object.assign(slow, { key, x, y, age: 0 })
    return true
  }
  // 物を囲む球の半径。
  private girth(t: Thing) {
    const m = this.atlas.models.get(t.part)
    if (!m) return Infinity
    const far = (k: number) => Math.max(Math.abs(m.lo[k]!), Math.abs(m.hi[k]!))
    return Math.hypot(far(0), far(1), far(2)) * (t.size ?? 1)
  }
  // 物を囲む球が、画面に掛かるか。
  private onScreen(t: Thing, camera: Camera, spare: number) {
    const r = this.girth(t) * camera.k + spare,
      p = project(camera, t.x, t.y, t.z)
    return Math.abs(p.x) < W / 2 + r && Math.abs(p.y) < H / 2 + r
  }
  private named(list: readonly Thing[]) {
    return list.map((t) => `${t.part}${this.atlas.want(t.part) ? '' : '?'}`).join()
  }
  private swayShadow(s: Shot, list: readonly Thing[], mx: number, my: number, scale: number) {
    // 揺れても影は1画素ほどしか動かない。
    const { gl } = this.kit,
      { cast } = this.slow,
      [a, b] = s.sky.slant
    if (this.due(cast, `${a.toFixed(3)}/${b.toFixed(3)}/${this.named(list)}`, mx, my, 60)) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.frames.slowCast)
      gl.clear(gl.DEPTH_BUFFER_BIT)
      this.things(this.programs.brickShadow, list, [-a, -b, -1], false, s.lit)
      cast.boxes = list.map((t) =>
        around(
          (t.x - a * t.z) * scale - mx + mapSide / 2,
          (t.y - b * t.z) * scale - my + mapSide / 2,
          this.girth(t) * scale * Math.hypot(1, a, b),
        ),
      )
    }
    const dx = mx - cast.x,
      dy = my - cast.y
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.frames.slowCast)
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.frames.moving)
    const seen = [
      Math.max(0, dx),
      Math.max(0, dy),
      Math.min(mapSide, mapSide + dx),
      Math.min(mapSide, mapSide + dy),
    ] as const
    for (const [x0, y0, x1, y1] of crop(cast.boxes, seen))
      gl.blitFramebuffer(
        ...([x0, y0, x1, y1] as const),
        ...([x0 - dx, y0 - dy, x1 - dx, y1 - dy] as const),
        gl.DEPTH_BUFFER_BIT,
        gl.NEAREST,
      )
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.frames.moving)
  }
  private swayFace(
    s: Shot,
    camera: Camera,
    list: readonly Thing[],
    v: View,
    at: { x: number; y: number },
    heading: Triple,
    hole: Triple,
    front: readonly [number, number, number, number],
  ) {
    const { gl } = this.kit,
      { paint, programs } = this,
      { face } = this.slow,
      { thing, overlay } = programs,
      w = W + slack * 2,
      h = H + slack * 2
    // 描き始めた時の位置に合わせて描き足すので、途中でカメラが動いてもずれない。
    const add = (
      side: number,
      to: { x: number; y: number },
      some: readonly Thing[],
      fresh: boolean,
    ) => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.frames.slowFace[side]!)
      gl.viewport(w / 2 - span, h / 2 - span, 2 * span, 2 * span)
      if (fresh) gl.clear(gl.DEPTH_BUFFER_BIT)
      paint.aim(thing, v, -to.x, -to.y)
      gl.uniform3f(thing.at('hole'), 0, 0, 0)
      this.things(thing, some, heading, true, s.lit)
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.frames.surface)
      return some.map((t) => {
        const p = project(camera, t.x, t.y, t.z)
        return around(
          p.x + w / 2 + at.x - to.x,
          h / 2 - p.y - (at.y - to.y),
          this.girth(t) * camera.k,
        )
      })
    }
    const { ahead } = this
    if (this.due(face, `${v.key}/${s.lit}/${this.named(list)}`, at.x, at.y, Infinity)) {
      face.boxes = add(1 - ahead.side, at, list, true)
      ahead.step = 0
    } else {
      const { step } = ahead,
        cut = (n: number) => Math.floor((n * list.length) / turnover)
      if (!step) Object.assign(ahead, { x: at.x, y: at.y, boxes: [] })
      ahead.boxes.push(...add(ahead.side, ahead, list.slice(cut(step), cut(step + 1)), !step))
      if (++ahead.step === turnover) {
        Object.assign(face, { x: ahead.x, y: ahead.y, boxes: ahead.boxes })
        Object.assign(ahead, { side: 1 - ahead.side, step: 0 })
      }
    }
    paint.aim(thing, v, -at.x, -at.y)
    const shown = this.sways[1 - ahead.side]!
    gl.viewport(0, 0, W, H)
    this.kit.bind('albedo', shown.albedo)
    this.kit.bind('bearing', shown.bearing)
    this.kit.bind('depth', shown.depth)
    paint.aim(overlay, v, -at.x, -at.y)
    gl.uniform2f(overlay.at('extent'), W, H)
    const left = slack + at.x - face.x,
      low = slack - (at.y - face.y)
    gl.uniform2i(overlay.at('origin'), left, low)
    gl.uniform3f(overlay.at('hole'), ...hole)
    gl.uniform4f(overlay.at('ahead'), ...front)
    gl.enable(gl.SCISSOR_TEST)
    for (const [x0, y0, x1, y1] of crop(face.boxes, [left, low, left + W, low + H])) {
      gl.scissor(x0 - left, y0 - low, x1 - x0, y1 - y0)
      this.full()
    }
    gl.disable(gl.SCISSOR_TEST)
    gl.viewport(W / 2 - span, H / 2 - span, 2 * span, 2 * span)
  }
  // 主人公か、間合いに入った敵を隠している物。目へ向かう線が、手前の物の塊を通るかで調べる。
  private hiders(s: Shot) {
    if (!s.hero.tall) return []
    const { cut } = s,
      who = s.rival ? [s.hero, s.rival] : [s.hero]
    // 部屋の中では、切った壁と天井より内側にある物だけを調べる。
    const reach = who.map((h) =>
      cut ? depart(cut.cut, { ...h, z: h.z + h.tall / 2 }, s.camera.angle) : 60,
    )
    // 街灯や柱のような細い物は、巨体の芯に重なっても、巨体を隠しはしない。
    const ca = Math.cos(s.camera.angle),
      sa = Math.sin(s.camera.angle)
    const beside = (h: Shot['hero'], k: number) => {
      const { x, y, z, tall } = h
      return { x: x + k * tall * ca, y: y - k * tall * sa, z, tall }
    }
    const parts = who.map((h) => (h.tall > 2.4 ? [beside(h, -0.2), h, beside(h, 0.2)] : [h]))
    return [...this.paint.items()].filter(
      (it) =>
        parts.some((l, i) => l.every((h) => this.hides(it, h, s.camera, 0.4, reach[i]))) &&
        this.paint.alive(it),
    )
  }
  // 堀の底や坂の下で、手前の地面が体の半分より上を隠しているか。
  // 手前の土手に隠れている時の、最も近い土手の方角。その面に沿って切れば、土の断面が画面に残らない。
  private sunk(s: Shot, camera: Camera) {
    if (s.cut || s.layer || !s.hero.tall) return undefined
    const { x, y, z, tall } = s.hero,
      { land } = this.site!.survey,
      // 足首を掴むような低い敵が付いている間は、足元まで見せる。
      seen = s.rival && s.rival.far < 1.2 ? Math.min(tall * 0.45, s.rival.tall) : tall * 0.45
    const wall = (angle: number, rise: number) => {
      for (let d = 0.4; d < 7; d += 0.4)
        if (land.peek(x + Math.sin(angle) * d, y + Math.cos(angle) * d).h > z + rise * d + seen)
          return d
      return Infinity
    }
    if (wall(camera.angle, sinB / cosB) === Infinity) return undefined
    const turns = [0, -1, 1, -2, 2, -3, 3, -4, 4].map((n) => camera.angle + (n * Math.PI) / 12)
    return least(turns, (a) => wall(a, 0))
  }
  // near は、その者のどれだけ手前から調べるか。
  private hides(it: Thing, hero: Shot['hero'], camera: Camera, near: number, far = 60) {
    const size = it.size ?? 1,
      m = this.atlas.models.get(it.part)
    // 腰より低い物には隠れない。水の中にいる時は、桟橋の床にも隠れる。
    if (!m || it.z + m.hi[2] * size < hero.z + 1.3) return false
    const sa = Math.sin(camera.angle),
      ca = Math.cos(camera.angle),
      px = hero.x - it.x,
      py = hero.y - it.y,
      wide = (k: number) => Math.max(Math.abs(m.lo[k]!), Math.abs(m.hi[k]!)) * size
    // 真上から見て、目へ向かう線から離れている物は、細かく調べるまでもない。
    if (Math.abs(px * ca - py * sa) > wide(0) + wide(1)) return false
    const c = Math.cos(it.turn),
      q = Math.sin(it.turn),
      x = px * c + py * q,
      y = py * c - px * q,
      z = hero.z - it.z
    const d = [cosB * (sa * c + ca * q), cosB * (ca * c - sa * q), sinB]
    const pierced = (rise: number, lo: ArrayLike<number>, hi: ArrayLike<number>, i: number) => {
      let t0 = near,
        t1 = far
      const o = [x, y, z + rise]
      for (let k = 0; k < 3 && t0 < t1; k++) {
        const a = lo[i + k]! * size,
          b = hi[i + k]! * size
        if (Math.abs(d[k]!) < 1e-6) {
          if (o[k]! < a || o[k]! > b) return false
          continue
        }
        const u = (a - o[k]!) / d[k]!,
          v = (b - o[k]!) / d[k]!
        t0 = Math.max(t0, Math.min(u, v))
        t1 = Math.min(t1, Math.max(u, v))
      }
      return t0 < t1
    }
    const { bounds } = m,
      ends = bounds.subarray(3)
    const covers = (rise: number, above: number) => {
      if (!pierced(rise, m.lo, m.hi, 0)) return false
      for (let i = 0; i < bounds.length; i += 6)
        if (it.z + ends[i + 2]! * size >= above && pierced(rise, bounds, ends, i)) return true
      return false
    }
    // 足元だけに重なる低い所は抜かない。家に付いた石段や台も、家の高さではなく、その所の高さで分ける。
    return covers(hero.tall * 0.8, hero.z + 1.3) || covers(hero.tall * 0.25, hero.z + hero.tall)
  }
  // 隠している物と、その中の家具を抜く。主人公を載せる床や道具の足元は残し、手前だけを切る。
  private omit(list: readonly Item[], hero: Shot['hero'], camera: Camera) {
    const bears = (it: Item) => {
      if (list.includes(it) && footing(it)) return true
      const [x, y] = local(it, hero.x, hero.y),
        z = (hero.z - it.z) / it.size,
        m = this.atlas.models.get(it.part),
        { floors, rooms } = partOf(it.part)
      // 石段や軒の下にいて、体の下半分が隠れていない時も、家は後ろにある。
      // 岩のように上がれない物は、必ず丸ごと外す。残すと、切り株の断面が黒い穴に見える。
      const within =
        !!m &&
        (floors ?? rooms) !== undefined &&
        x > m.lo[0] - 0.1 &&
        x < m.hi[0] + 0.1 &&
        y > m.lo[1] - 0.1 &&
        y < m.hi[1] + 0.1 &&
        (z > 0.15 || !this.hides(it, { ...hero, tall: hero.tall * 0.3 }, camera, 0.05))
      return (
        within ||
        floors?.some((f) => {
          // 坂は、その高さに足がある時だけ載っていると見なす。崩れた岩の裏の地面に立つ者は載っていない。
          if (f.rise) {
            const c = Math.cos(f.turn ?? 0),
              q = Math.sin(f.turn ?? 0),
              u = (x - f.x) * c + (y - f.y) * q,
              v = (y - f.y) * c - (x - f.x) * q
            return (
              Math.abs(u) < f.w / 2 + 0.3 &&
              Math.abs(v) < f.d / 2 + 0.3 &&
              Math.abs(f.z + f.rise * clamp(u / f.w, -0.5, 0.5) - z) < 0.4
            )
          }
          return Math.abs(f.z - z) < 0.3 && Math.hypot(f.x - x, f.y - y) < Math.hypot(f.w, f.d) / 2
        })
      )
    }
    const gone = list.filter((it) => !bears(it))
    const skip = (it: Item) =>
      gone.length > 0 &&
      !bears(it) &&
      gone.some((g) => {
        if (g === it) return true
        const m = this.atlas.models.get(g.part)
        if (!m || it.z < g.z - 0.5 || laid(it, g)) return false
        const [x, y] = local(g, it.x, it.y)
        return x > m.lo[0] + 0.3 && x < m.hi[0] - 0.3 && y > m.lo[1] + 0.3 && y < m.hi[1] - 0.3
      })
    return { skip, key: gone.map((it) => it.id).join() }
  }

  draw(s: Shot) {
    if (this.lost || !this.site) return
    const { kit, programs, paint, backdrop } = this,
      { gl } = kit
    const dt = Math.min(0.1, Math.max(0, s.seconds - this.last))
    this.last = s.seconds
    this.atlas.clock++
    if (this.layer !== s.layer) {
      this.layer = s.layer
      this.atlas.changeLayer()
      for (const t of s.things) this.atlas.want(t.part)
    }
    paint.gather(s.camera.x, s.camera.y, s.layer)
    // 1コマに送る量は経った時間に合わせる。
    this.atlas.feed(s.hidden ? 900 : Math.max(60, dt * 9000))
    this.ground.update(s.layer, s.camera.x, s.camera.y, s.hidden ? 64 : 2)
    if (this.atlas.fresh.length) {
      const names = new Set(this.atlas.fresh)
      this.atlas.fresh.length = 0
      for (const it of paint.items()) if (names.has(it.part) && paint.alive(it)) backdrop.mend(it)
    }
    const want: View = {
      key: `${s.camera.k}/${s.camera.angle.toFixed(3)}/${(s.camera.tilt ?? tilt).toFixed(3)}/${s.layer}/${s.lit ? 1 : 0}/${s.wilt ? 1 : 0}/${s.cut?.key ?? ''}`,
      k: s.camera.k,
      angle: s.camera.angle,
      tilt: s.camera.tilt ?? tilt,
      layer: s.layer,
      lit: s.lit,
      cut: s.cut?.cut,
    }
    if (this.swatch && !!s.wilt !== this.wilt) {
      this.wilt = !!s.wilt
      kit.bind('swatch', this.swatch)
      gl.texSubImage2D(
        gl.TEXTURE_2D,
        0,
        0,
        0,
        256,
        rows,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        tones(this.wilt),
      )
    }
    // 最初の背景は地面を揃えてから描き、区画が届くたびに影まで描き直すのを避ける。
    const pending =
      s.hidden &&
      backdrop.view?.layer !== s.layer &&
      this.ground.progress(s.camera.x, s.camera.y, 19).left > 0
    const swapped = !pending && backdrop.update(want, s.camera, s.sky.slant, s.seconds)
    // 暗い間は画面を描かない。残っているのは移る前の場所の絵なので、明けた時に重ねない。
    this.lacking = s.hidden ? s.things.filter((t) => this.lacks(t.part)).length : 0
    if (s.hidden) {
      this.blend = 0
      this.drawn = false
      return
    }
    this.blend = swapped && this.drawn ? 1 : Math.max(0, this.blend - dt / 0.3)
    this.drawn = true
    const v = backdrop.view!
    const camera = { ...s.camera, k: v.k, angle: v.angle, tilt: v.tilt },
      at = Backdrop.origin(camera)
    const sa = Math.sin(v.angle),
      ca = Math.cos(v.angle)
    const heading = [-sa * Math.cos(v.tilt), -ca * Math.cos(v.tilt), -Math.sin(v.tilt)] as const
    const ox = -at.x,
      oy = -at.y

    // 隠れている間だけ、体の周りの手前の物を抜く。
    const hero = s.peep ?? s.hero,
      room = s.peep ? undefined : s.cut,
      rival = s.peep ? undefined : s.rival,
      spot = { ...s, camera, hero, rival, cut: room }
    const hiders = this.hiders(spot),
      sunk = this.sunk(spot, camera),
      hidden = sunk !== undefined || hiders.length > 0
    if (hidden) {
      this.hiding = room || sunk !== undefined ? hiders : blockers(hiders)
      this.dig = sunk
    }
    this.hole += ((hidden ? 1 : 0) - this.hole) * (1 - Math.exp(-dt * 9))
    // 開いた戸のように動く物は、背景とは別に抜く。
    const leaf = hero.tall > 0 && s.things.some((t) => this.hides(t, hero, camera, 0.05))
    this.crush += (Math.min(1, s.pressed * 0.6) - this.crush) * (1 - Math.exp(-dt * 9))
    this.loom += (s.loomed - this.loom) * (1 - Math.exp(-dt * 9))
    this.gap += ((leaf || hidden ? 1 : 0) - this.gap) * (1 - Math.exp(-dt * 9))
    // 敵が間合いに入ったら、二人が入る広さまで抜く。
    const w = this.window,
      ease = 1 - Math.exp(-dt * 7)
    w.x += ((rival ? (rival.x - hero.x) / 2 : 0) - w.x) * ease
    w.y += ((rival ? (rival.y - hero.y) / 2 : 0) - w.y) * ease
    w.z += ((rival ? (rival.z - hero.z) / 2 : 0) - w.z) * ease
    // 縁は網点で1.19倍まで広がり、縦はさらに 1/0.86 倍になる。裏の絵の範囲に収める。
    w.r += (Math.min((bareSide / 2 - 14) / 1.4 / v.k, rival ? 1.4 + rival.far / 2 : 2) - w.r) * ease
    const spotX = hero.x + w.x,
      spotY = hero.y + w.y
    const hx = Math.round((spotX * ca - spotY * sa) * v.k),
      hy = Math.round(
        ((spotX * sa + spotY * ca) * sinB - (hero.z + w.z + hero.tall * 0.5) * cosB) * v.k,
      )
    const outside = this.hole > 0.03 && !room && this.dig === undefined
    const gear = outside && this.hiding.length > 0 && this.hiding.every(footing)
    if (this.hole > 0.03) {
      // 主人公のすぐ手前の面から奥だけを残す。壁に背を付けて立っても、壁の内側が残らないようにする。
      const way = this.dig ?? v.angle,
        px = Math.sin(way),
        py = Math.cos(way),
        { front, low } = cutLimit(outside ? this.hiding : [], hero, rival, px, py)
      const plane = [-px, -py, -(front + 0.12)] as const
      // 部屋の中では、切る面を主人公のすぐ手前まで寄せる。床と奥の壁は残る。
      const inner = room && {
        ...room.cut,
        nearA: tighten(room.cut.nearA, hero, rival),
        nearB: tighten(room.cut.nearB, hero, rival),
        farA: room.back[0],
        farB: room.back[1],
        // 上の階へ出る階段の途中では、足元より高い所に、いる部屋の床がある。
        low: Math.max(hero.z + 0.55, room.cut.low - 0.4),
      }
      const omit = inner ? undefined : this.omit(this.hiding, hero, camera)
      // 覗いている戸の上に載る、上の階の家具は残さない。
      const above = s.peep && s.cut ? s.cut.cut.ceil - 0.2 : Infinity
      backdrop.uncover(
        hx,
        hy,
        inner ?? {
          mode: 2,
          nearA: plane,
          nearB: plane,
          farA: plane,
          farB: plane,
          faceA: plane,
          faceB: plane,
          low,
          ceil: hero.z + 0.1,
          // 物に隠れただけの時は、足元の地面や低い入口まで消さない。
          ...(this.dig === undefined && { only: (it: Item) => this.hiding.includes(it) }),
        },
        `${this.dig?.toFixed(2) ?? ''}${low.toFixed(1)}/${inner ? `${inner.nearA[2]}/${inner.nearB[2]}` : front.toFixed(0)}/${this.hiding.map((it) => it.id).join()}/${omit?.key}/${above}`,
        (it) => it.z > above || !!omit?.skip(it),
        // 鼓動で画素をずらす時と、敵まで透かす時は裏の絵を全体まで使う。
        !!s.throb || !!rival || w.r > 2,
      )
    }

    const slant = s.sky.slant,
      scale = mapSide / 24
    const sways = s.things.filter((t) => t.sways),
      quick = s.things.filter((t) => !t.sways)
    const mx = Math.round((s.camera.x - slant[0] * s.camera.z) * scale),
      my = Math.round((s.camera.y - slant[1] * s.camera.z) * scale)
    gl.viewport(0, 0, mapSide, mapSide)
    const cast = [programs.bodyShadow, programs.brickShadow]
    for (const p of cast) {
      gl.useProgram(p.p)
      gl.uniform1i(p.at('stage'), 1)
      gl.uniform2f(p.at('slant'), slant[0], slant[1])
      gl.uniform3f(p.at('mapping'), mx, my, scale)
    }
    if (s.layer) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.frames.moving)
      gl.clear(gl.DEPTH_BUFFER_BIT)
    } else {
      gl.uniform1i(programs.brickShadow.at('cutting'), 0)
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.frames.moving)
      gl.clear(gl.DEPTH_BUFFER_BIT)
      if (sways.length) this.swayShadow(s, sways, mx, my, scale)
      this.things(programs.brickShadow, quick, [-slant[0], -slant[1], -1], false, s.lit)
      gl.useProgram(programs.bodyShadow.p)
      this.crowd.draw(s.bodies)
    }

    gl.bindFramebuffer(gl.FRAMEBUFFER, this.frames.surface)
    gl.viewport(0, 0, W, H)
    backdrop.bind()
    const { copy } = programs
    gl.useProgram(copy.p)
    gl.uniform2i(copy.at('origin'), margin + at.x - backdrop.at.x, margin - (at.y - backdrop.at.y))
    const cx = hx - at.x + W / 2,
      cy = H / 2 - (hy - at.y)
    // 細い柱だけなら、顔と胴に重なる所を網点で透かし、上の灯りや柱の形を残す。
    const pole = outside && poles(this.hiding)
    // 道具の輪郭まで抜かない。敵が離れた直後は、中心が主人公へ戻るまで余裕を持たせる。
    const radius =
      (pole || gear) && !rival
        ? Math.min(w.r, (pole ? 0.48 : 0.62) * hero.tall + Math.hypot(w.x, w.y, w.z))
        : w.r
    gl.uniform1f(copy.at('keep'), pole ? 0.25 : 0)
    gl.uniform3f(copy.at('hole'), cx, cy, this.hole > 0.03 ? this.hole * radius * v.k : 0)
    if (s.throb) {
      const { x, y, z, rings } = s.throb
      gl.uniform3f(
        copy.at('pit'),
        (x * ca - y * sa) * v.k - at.x + W / 2,
        H / 2 - (((x * sa + y * ca) * sinB - z * cosB) * v.k - at.y),
        v.k,
      )
      gl.uniform1fv(copy.at('rings'), rings)
    } else gl.uniform3f(copy.at('pit'), 0, 0, 0)
    const bare = backdrop.bareAt
    if (bare)
      gl.uniform2i(
        copy.at('bareFrom'),
        bare.x - at.x + W / 2 - bareSide / 2,
        H / 2 - (bare.y - at.y) - bareSide / 2,
      )
    this.sway(s, copy)
    paint.screen()
    this.scuff(s, v, ox, oy)
    gl.viewport(W / 2 - span, H / 2 - span, 2 * span, 2 * span)
    const figure = programs.body,
      thing = programs.thing
    paint.aim(thing, v, ox, oy)
    paint.cut(thing, v.cut)
    const hole = [cx, cy, this.gap > 0.03 ? this.gap * w.r * v.k : 0] as const,
      ahead = [sa, ca, hero.x * sa + hero.y * ca + 0.05, hero.z + 0.25] as const
    gl.uniform4f(thing.at('front'), ...ahead)
    backdrop.light(thing, s.layer)
    const near = sways.filter((t) => this.onScreen(t, camera, slack * 2))
    if (near.length) this.swayFace(s, camera, near, v, at, heading, hole, ahead)
    gl.useProgram(thing.p)
    gl.uniform3f(thing.at('hole'), ...hole)
    const shown = quick.filter((t) => !this.atlas.want(t.part) || this.onScreen(t, camera, 8)),
      flying = shown.filter((t) => t.flying)
    this.things(
      thing,
      shown.filter((t) => !t.flying),
      heading,
      true,
      s.lit,
    )
    if (flying.length) {
      gl.useProgram(thing.p)
      gl.uniform3f(thing.at('hole'), 0, 0, 0)
      this.things(thing, flying, heading, true, s.lit)
    }
    paint.aim(figure, v, ox, oy)
    backdrop.light(figure, s.layer)
    gl.uniform1f(figure.at('mild'), s.gore)
    // 主人公に詰め寄る者は、手前に立っても主人公の姿を隠さない。
    const { front, close, count } = s.bodies
    gl.enable(gl.STENCIL_TEST)
    gl.clearStencil(0)
    gl.clear(gl.STENCIL_BUFFER_BIT)
    gl.stencilOp(gl.KEEP, gl.KEEP, gl.REPLACE)
    gl.stencilFunc(gl.ALWAYS, 1, 1)
    gl.uniform1f(figure.at('mine'), 1)
    this.crowd.draw(s.bodies, 0, front)
    gl.uniform1f(figure.at('mine'), 0)
    gl.stencilOp(gl.KEEP, gl.KEEP, gl.KEEP)
    gl.stencilFunc(gl.NOTEQUAL, 1, 1)
    this.crowd.draw(s.bodies, front, close)
    gl.disable(gl.STENCIL_TEST)
    this.crowd.draw(s.bodies, close, count)

    gl.disable(gl.DEPTH_TEST)
    gl.viewport(0, 0, W, H)
    this.bindNear()
    const mid = project(camera, s.hero.x, s.hero.y, s.hero.z + s.hero.tall / 2),
      subject = [W / 2 + mid.x, H / 2 - mid.y, camera.k] as const
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.frames.cluttered)
    gl.useProgram(programs.clutter.p)
    gl.uniform3f(programs.clutter.at('sunColor'), ...s.sky.sun)
    gl.uniform1f(programs.clutter.at('day'), s.sky.day)
    gl.uniform3f(programs.clutter.at('subject'), ...subject)
    gl.uniform1f(programs.clutter.at('ease'), 1 - Math.exp(-dt * 3))
    gl.viewport(0, 0, 1, 1)
    gl.enable(gl.BLEND)
    this.full()
    gl.disable(gl.BLEND)
    gl.viewport(0, 0, W, H)
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.frames.lit)
    const light = programs[lighting.modeFor(s)]
    paint.aim(light, v, ox, oy)
    paint.cut(light, v.cut)
    gl.uniform2f(light.at('extent'), W, H)
    this.observe(light, s, true)
    gl.uniform2f(light.at('slant'), slant[0], slant[1])
    gl.uniform3f(light.at('moveAt'), mx, my, scale)
    gl.uniform3f(light.at('sunColor'), ...s.sky.sun)
    gl.uniform3f(light.at('skyColor'), ...s.sky.sky)
    gl.uniform1f(light.at('day'), s.sky.day)
    gl.uniform3f(light.at('fogColor'), ...s.sky.fogColor)
    gl.uniform4f(light.at('night'), ...s.sky.night)
    gl.uniform3f(light.at('dim'), ...s.sky.dim)
    gl.uniform1i(light.at('cave'), v.layer ? 1 : 0)
    gl.uniform1f(light.at('aided'), s.aided ? 1 : 0)
    gl.uniform2f(light.at('pressed'), this.crush, Math.max(this.crush, this.loom))
    gl.uniform3f(light.at('subject'), ...subject)
    gl.uniform1f(light.at('fog'), s.sky.fog)
    gl.uniform2f(light.at('clouds'), ...s.sky.clouds)
    gl.uniform3f(light.at('mist'), s.sky.mist, s.beat, s.seconds)
    const { x: fx, y: fy, clock, force, since, gate } = s.flow ?? calm
    gl.uniform4f(light.at('flow'), fx, fy, clock, force)
    gl.uniform2f(light.at('gush'), since, gate)
    gl.uniform1f(light.at('rainy'), s.sky.wet)
    if (light === programs.light) {
      gl.uniform1f(light.at('blood'), s.sky.blood)
      const [wx, wy, wz, wr, wide] = s.ripple ?? [0, 0, 0, 0, 0]
      gl.uniform4f(light.at('ripple'), wx, wy, wz, wr)
      gl.uniform1f(light.at('rippling'), wide)
      gl.uniform4f(light.at('heave'), ...(s.heave ?? ([0, 0, 0, 0] as const)))
      gl.uniform4f(light.at('taint'), ...(s.taint ?? ([0, 0, 0, 0] as const)))
    }
    const quiet = new Float32Array(12)
    s.quelled?.forEach((q, i) => quiet.set(q, i * 3))
    gl.uniform3fv(light.at('quelled'), quiet)
    const { leaks } = s
    gl.uniform2i(light.at('leaking'), leaks?.lamps.length ?? 0, leaks?.shades.length ?? 0)
    if (leaks) {
      const [x, y, turn, size] = leaks.floor
      gl.uniform4f(light.at('boards'), -Math.sin(turn), Math.cos(turn), size, leaks.z)
      gl.uniform2f(light.at('boardsAt'), x, y)
      gl.uniform4fv(light.at('leaks'), leaks.lamps.flat())
      if (leaks.shades.length) gl.uniform2fv(light.at('shades'), leaks.shades.flat())
    }
    this.patches(light, s.sight, camera, s.figures)

    if (s.air.count) {
      const p = programs.air
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.frames.floating)
      paint.aim(p, v, ox, oy)
      gl.uniform2f(p.at('extent'), W, H)
      this.observe(p, s)
      gl.uniform3f(p.at('skyColor'), ...s.sky.sky)
      gl.uniform3f(p.at('night'), s.sky.night[0], s.sky.night[1], s.sky.night[2])
      gl.uniform1f(p.at('beat'), s.beat)
      gl.enable(gl.BLEND)
      // 置いた画素の不透明度を減らして印にする。1画素の点が、次のちらつき取りで消されないようにする。
      gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE_MINUS_SRC_ALPHA)
      gl.bindVertexArray(this.airVao)
      gl.bindBuffer(gl.ARRAY_BUFFER, this.airBuffer)
      gl.bufferData(gl.ARRAY_BUFFER, s.air.data, gl.STREAM_DRAW, 0, s.air.count * airStride)
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, s.air.count)
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
      gl.disable(gl.BLEND)
    }
    const { gather, blur, widen, finish } = programs
    const { offing } = s,
      trim = offing ? programs.trimSea : programs.trim
    if (offing) {
      const p = programs.offing
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.frames.far)
      gl.useProgram(p.p)
      gl.uniform1f(p.at('ahead'), offing.ahead ? 1 : 0)
      gl.uniform1f(p.at('row'), offing.row)
      gl.uniform1f(p.at('alive'), offing.alive)
      gl.uniform3f(p.at('lantern'), ...offing.lantern)
      gl.uniform1f(p.at('beat'), s.beat)
      gl.uniform1f(p.at('seconds'), s.seconds % 3600)
      gl.uniform2f(p.at('flow'), s.seconds % rush.long, offing.force)
      this.full()
    } else {
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.frames.highest)
      gl.viewport(0, 0, W, Math.ceil(H / post.rows))
      paint.aim(programs.highest, v, ox, oy)
      this.full()
      gl.viewport(0, 0, W, H)
    }
    kit.bind('picture', this.pictures.lit)
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.frames.trimmed)
    paint.aim(trim, v, ox, oy)
    if (offing) {
      gl.uniform2f(trim.at('offing'), s.seconds % 3600, offing.rim)
      gl.uniform3f(trim.at('spot'), ...(offing.spot ?? ([0, 0, 0] as const)))
      gl.uniform3f(trim.at('lantern'), ...offing.lantern)
    }
    this.full()
    gl.viewport(0, 0, W / 4, H / 4)
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.frames.aura)
    paint.aim(gather, v, ox, oy)
    gl.uniform2f(gather.at('extent'), W, H)
    backdrop.light(gather, s.layer)
    this.observe(gather, s)
    gl.uniform3f(gather.at('sunColor'), ...s.sky.sun)
    gl.uniform3f(
      gather.at('haze'),
      s.layer || s.indoors || s.plain ? 0 : s.sky.haze[0],
      s.sky.haze[1],
      s.sky.haze[2],
    )
    this.full()
    gl.useProgram(blur.p)
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.frames.spare)
    kit.bind('aura', this.pictures.veil[0])
    gl.uniform2i(blur.at('way'), 1, 0)
    this.full()
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.frames.aura)
    kit.bind('aura', this.pictures.veil[1])
    gl.uniform2i(blur.at('way'), 0, 1)
    this.full()
    kit.bind('aura', this.pictures.veil[0])
    gl.viewport(0, 0, W / 2, H / 2)
    gl.useProgram(widen.p)
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.frames.glow)
    this.full()
    gl.viewport(0, 0, W, H)
    kit.bind('aura', this.pictures.glow)

    // 表示を切り替える間は、切り替える前の画面を残して溶かす。
    if (this.blend === 0 || !this.melting) this.current = 1 - this.current
    this.melting = this.blend > 0
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.frames.done[this.current]!)
    kit.bind('picture', this.pictures.trimmed)
    kit.bind('previous', this.pictures.done[1 - this.current]!)
    gl.useProgram(finish.p)
    gl.uniform4f(finish.at('mood'), ...s.mood)
    gl.uniform4f(finish.at('pulse'), ...s.pulse)
    const { old, here, gone } = this.dolly(v, at)
    gl.uniform1f(finish.at('blend'), old)
    gl.uniform3f(finish.at('here'), ...here)
    gl.uniform3f(finish.at('gone'), ...gone)
    const own = project({ ...s.camera, ...v }, s.hero.x, s.hero.y, s.hero.z + s.hero.tall / 2)
    gl.uniform3f(finish.at('self'), W / 2 + own.x, H / 2 - own.y, 1.5 * v.k)
    gl.uniform1f(finish.at('swarm'), s.swarm ?? 0)
    gl.uniform2i(finish.at('origin'), at.x, -at.y)
    this.full()
    gl.enable(gl.DEPTH_TEST)
    this.bloom = s.plain ? 0 : s.mood[0]
    this.present()
  }
  // 前後の絵を、途中の拡大率と中心にそろえる。
  private dolly(v: View, at: { x: number; y: number }) {
    const old = smooth(0, 1, this.blend),
      { left } = this
    if (!this.blend) this.left = { v, x: at.x, y: at.y }
    if (!this.blend || !left || left.v.angle !== v.angle || left.v.tilt !== v.tilt)
      return { old, here: [0, 0, 1] as const, gone: [0, 0, 1] as const }
    const { k } = left.v,
      wide = k * (v.k / k) ** (1 - old)
    const mx = mix(at.x / v.k, left.x / k, old),
      my = mix(at.y / v.k, left.y / k, old)
    return {
      old,
      here: [mx * v.k - at.x, at.y - my * v.k, v.k / wide] as const,
      gone: [mx * k - left.x, left.y - my * k, k / wide] as const,
    }
  }
  // 地面の画素だけに重ねるので、物と体を描く前に塗る。
  private scuff(s: Shot, v: View, ox: number, oy: number) {
    const { gl } = this.kit,
      { scuffs } = s,
      p = this.programs.scuff
    this.send(s.sight)
    if (!scuffs?.count) return
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.frames.scuffed)
    this.bindNear()
    this.paint.aim(p, v, ox, oy)
    gl.uniform2f(p.at('extent'), W, H)
    this.observe(p, s)
    gl.disable(gl.DEPTH_TEST)
    gl.enable(gl.BLEND)
    // 日影の度合いは透明度に入っているので残す。
    gl.colorMask(true, true, true, false)
    gl.bindVertexArray(this.airVao)
    gl.bindBuffer(gl.ARRAY_BUFFER, this.airBuffer)
    gl.bufferData(gl.ARRAY_BUFFER, scuffs.data, gl.STREAM_DRAW, 0, scuffs.count * scuffStride)
    gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, scuffs.count)
    gl.colorMask(true, true, true, true)
    gl.disable(gl.BLEND)
    gl.enable(gl.DEPTH_TEST)
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.frames.surface)
  }
  private send(sight: Sight) {
    const { gl } = this.kit
    gl.activeTexture(gl.TEXTURE0 + unit.reach)
    for (const i of sight.changed)
      gl.texSubImage2D(
        gl.TEXTURE_2D,
        0,
        0,
        i,
        rays * 4,
        1,
        gl.RED,
        gl.FLOAT,
        sight.reach,
        i * rays * 4,
      )
    sight.changed.clear()
    if (!sight.fresh) return
    sight.fresh = false
    gl.activeTexture(gl.TEXTURE0 + unit.memory)
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1)
    gl.texSubImage2D(
      gl.TEXTURE_2D,
      0,
      0,
      0,
      chartCells,
      chartCells,
      gl.RG,
      gl.UNSIGNED_BYTE,
      sight.memory,
    )
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4)
  }
  private observe(p: Program, s: Shot, byArea = false) {
    const { gl } = this.kit,
      { sight } = s
    gl.uniform4f(p.at('eye'), sight.x, sight.y, sight.z, s.indoors ? 0 : 1)
    const edge = 0.6 + 0.22 * clamp((sight.range - 9) / 7),
      // 屋外は境を広く取り、遠くまで少しずつ薄れさせる。
      airy = s.indoors || s.layer ? 0 : 0.7 + 0.3 * clamp(s.sky.day * 3),
      far = sight.range * (1 + 0.5 * airy)
    gl.uniform4f(
      p.at('gaze'),
      Math.cos(sight.facing),
      Math.sin(sight.facing),
      edge + (0.4 - edge) * airy,
      far,
    )
    gl.uniform4f(p.at('chart'), sight.origin.x, sight.origin.y, chartMetres, 0)
    // 面を照らす時だけ、区画に合わせて patches で灯りを渡す。
    if (byArea) return
    gl.uniform4fv(p.at('lamps'), sight.lamps)
    gl.uniform4fv(p.at('hues'), sight.hues)
    gl.uniform3fv(p.at('storeys'), sight.storeys)
    gl.uniform4fv(p.at('cones'), sight.cones)
    gl.uniform1i(p.at('lampCount'), sight.count)
  }
  // 仕上がった絵を画面に写し、にじみを重ねる。
  present() {
    const { gl } = this.kit,
      { canvas } = this
    const width = gl.drawingBufferWidth,
      height = gl.drawingBufferHeight,
      v = viewport(width, height, this.integer)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.viewport(0, 0, canvas.width, canvas.height)
    gl.clearColor(0, 0, 0, 1)
    gl.clear(gl.COLOR_BUFFER_BIT)
    if (!v) return undefined
    const p = this.programs.show
    this.kit.bind('picture', this.pictures.done[this.current]!)
    gl.viewport(v.x, v.glY, v.w, v.h)
    gl.useProgram(p.p)
    gl.uniform4f(p.at('view'), v.x, v.glY, v.w, v.h)
    gl.uniform1f(p.at('mood'), this.bloom)
    gl.disable(gl.DEPTH_TEST)
    this.full()
    gl.enable(gl.DEPTH_TEST)
    return v
  }
}
function compile(kit: Kit) {
  const make = (name: string, v: string, f: string) => kit.program(name, v, f)
  return {
    brick: make('brick', brick.brickVertex, brick.brickColor(false)),
    thing: make('thing', brick.brickVertex, brick.brickColor(true)),
    brickShadow: make('brickShadow', brick.brickVertex, brick.brickShadow),
    ground: make('ground', terrain.groundVertex, terrain.groundColor),
    groundShadow: make('groundShadow', terrain.groundVertex, terrain.groundShadow),
    body: make('body', body.bodyVertex, body.bodyColor),
    bodyShadow: make('bodyShadow', body.bodyVertex, body.bodyShadow),
    shade: make('shade', screen, lighting.shade(shading)),
    shift: make('shift', screen, post.shift),
    overlay: make('overlay', screen, post.overlay),
    shiftOne: make('shiftOne', screen, post.shiftOne),
    shiftDepth: make('shiftDepth', screen, post.shiftDepth),
    copy: make('copy', screen, post.copy),
    clutter: make('clutter', screen, lighting.clutter),
    light: make('light', screen, lighting.light('light')),
    dry: make('dry', screen, lighting.light('dry')),
    points: make('points', screen, lighting.light('points')),
    rain: make('rain', screen, lighting.light('rain')),
    air: make('air', post.spriteVertex, post.spriteColor),
    scuff: make('scuff', post.scuffVertex, post.scuffColor),
    highest: make('highest', screen, post.highest),
    trim: make('trim', screen, post.trim(false)),
    trimSea: make('trimSea', screen, post.trim(true)),
    offing: make('offing', screen, coast.offing),
    gather: make('gather', screen, post.gather),
    blur: make('blur', screen, post.blur),
    widen: make('widen', screen, post.widen),
    show: make('show', screen, post.show),
    finish: make('finish', screen, post.finish),
  }
}
