import { isRecord } from '../core/keys.ts'
import { mix } from '../core/math.ts'
import { heartbeat, surge } from '../render/sky.ts'
import { classes, type ClassId } from '../sim/state.ts'
import { hours, outlooks, type OutlookId } from '../world/outlooks.ts'
import { fetchPicture, Picture } from './picture.ts'

const W = 640,
  H = 360
type Ink = readonly [number, number, number]
// 夜と昼の色の組。
type Pair = readonly [Ink, Ink]
// 楔の、光の当たる縁、面、陰。
const steel: readonly Pair[] = [
  [
    [122, 126, 138],
    [158, 148, 128],
  ],
  [
    [62, 66, 80],
    [72, 73, 82],
  ],
  [
    [34, 37, 49],
    [44, 46, 57],
  ],
]
const frame: Pair = [
    [36, 39, 52],
    [72, 72, 74],
  ],
  feather: Pair = [
    [38, 41, 54],
    [66, 66, 70],
  ]
const tint = ([a, b]: Pair, day: number): Ink => [
  mix(a[0], b[0], day),
  mix(a[1], b[1], day),
  mix(a[2], b[2], day),
]
const css = ([r, g, b]: Ink) => `rgb(${r} ${g} ${b})`
// 大地の筋の、静かな時と、光が通る時。昼の光の中でも赤く見えるように、色を足さずに塗る。
const blood = {
  rest: [
    [112, 26, 26],
    [122, 34, 26],
  ],
  hot: [
    [255, 126, 58],
    [236, 62, 30],
  ],
} as const satisfies Record<string, Pair>
// 楔ごとの傾きと、縦の割れ目の並び。同じ形を並べない。
const habits: Readonly<Record<string, { lean: number; cracks: readonly number[] }>> = {
  fortress: { lean: -0.13, cracks: [7, 8, 9, 10, 14, 15, 16, 20, 21] },
  marsh: { lean: 0.24, cracks: [5, 6, 9, 10, 11, 14, 17] },
  field: { lean: 0.1, cracks: [7, 8, 9, 10, 13, 16, 17] },
}
export type Far = {
  // 0が夜、1が昼。
  day: number
  // 午前か。朝と夕方で、空の色が違う。
  dawn: boolean
  // 打ち直した楔の地域。
  driven: readonly string[]
  // 都の地下が開いたか。
  open: boolean
  // 鼓動が止まったか。
  still: boolean
}
// 都から far m離れた筋の、光の強さ。光は speed m/秒で走る。
export const gleam = (far: number, speed: number, seconds: number, flash: number) =>
  (0.3 + 0.7 * flash) * surge(seconds - far / speed, 0.16)
type Mark = { id: string; x: number; y: number; cover: readonly number[] }
const isMark = (v: unknown): v is Mark =>
  isRecord(v) &&
  typeof v['id'] === 'string' &&
  Number.isFinite(v['x']) &&
  Number.isFinite(v['y']) &&
  Array.isArray(v['cover'])

type Sheets = {
  land: readonly ImageBitmap[]
  front: readonly ImageBitmap[]
  fog: ImageBitmap
  // すぐ脇に立つ楔。上が抜けかけた姿、下が打ち直した姿。
  spike: readonly ImageBitmap[]
}

// 高い所からの眺め。tools/outlook.ts が描いた層の間に、霧と楔と赤い光を挟む。
// どの時刻も同じ構図なので、夜、朝か夕方、昼の順に層ごとに混ぜる。
export class Outlook extends Picture {
  private readonly id: OutlookId
  private readonly view: (typeof outlooks)[OutlookId]
  private marks: readonly Mark[] = []
  private veins = new Uint8Array(0)
  // すぐ脇の楔の割れ目。
  private cracks = new Uint8Array(0)
  private stream = new Picture()
  private light = new ImageData(W, H)
  private sheets: Sheets | undefined
  // 0が夜、0.5が朝か夕方、1が昼。
  private day = 0
  private mixed: readonly { n: number; k: number }[] = []
  constructor(id: OutlookId) {
    super()
    this.id = id
    this.view = outlooks[id]
  }
  async load(base: string) {
    if (this.sheets) return
    const at = `${base}packs/outlook-${this.id}`,
      near = this.id === 'field',
      all = (name: string) => Promise.all(hours.map((n) => fetchPicture(`${at}${name}-${n}.png`))),
      bytes = async (name: string) =>
        new Uint8Array(await (await fetch(`${at}${name}.bin`)).arrayBuffer())
    const [land, front, fog, marks, veins, spike, cracks] = await Promise.all([
      all(''),
      all('Front'),
      fetchPicture(`${at}Fog.png`),
      fetch(`${at}.json`).then((r): Promise<unknown> => r.json()),
      bytes(''),
      near ? all('Spike') : [],
      near ? bytes('Spike') : this.cracks,
    ])
    if (!Array.isArray(marks) || !marks.every(isMark)) throw Error('眺めを読めない')
    Object.assign(this, { marks, veins, cracks })
    this.sheets = { land, front, fog, spike }
  }
  places() {
    return this.marks
  }
  draw(far: Far, seconds: number, flash: number, hero: ClassId) {
    const { sheets, pen, view } = this
    if (!sheets) return
    const { day } = far
    this.day = day
    const beat = far.still ? 0 : heartbeat(seconds) * flash
    // 下から順に重ねる時刻と濃さ。朝夕を挟むので、月は暗くなってから見える。
    const between = far.dawn ? 1 : 3
    this.mixed =
      day < 0.5
        ? [
            { n: 0, k: 1 },
            { n: between, k: day * 2 },
          ]
        : [
            { n: between, k: 1 },
            { n: 2, k: day * 2 - 1 },
          ]
    const layer = (pages: readonly ImageBitmap[], row: number) => {
      for (const { n, k } of this.mixed) {
        pen.globalAlpha = k
        pen.drawImage(pages[n]!, 0, row * H, W, H, 0, 0, W, H)
      }
      pen.globalAlpha = 1
    }
    const fog = (n: number) => {
      // 画素の途中で止めると霧がにじむので、1画素ずつ送る。
      const x = Math.floor(seconds * view.fogs[n]!.drift) % W
      for (const [i, { n: m, k }] of this.mixed.entries()) {
        pen.globalAlpha = i ? k : 1 - this.mixed[1]!.k
        pen.drawImage(sheets.fog, 0, (m * 3 + n) * H, W, H, x, 0, W, H)
        pen.drawImage(sheets.fog, 0, (m * 3 + n) * H, W, H, x - W, 0, W, H)
      }
      pen.globalAlpha = 1
    }
    const mark = (id: string) => this.marks.find((m) => m.id === id)
    layer(sheets.land, 0)
    const city = mark('city')
    if (city) this.birds(pen, city, seconds)
    if (far.open && city) this.ember(pen, city.x, city.y, 48, 27, 0.6 + 0.4 * beat)
    fog(0)
    layer(sheets.land, 1)
    fog(1)
    layer(sheets.land, 2)
    // 手前に隠れる分は cover で切ってあるので、木の層の後に描ける。
    const mine = mark('mine')
    if (mine) this.pit(pen, mine, far.driven.includes('mine'), beat)
    for (const m of this.marks)
      if (habits[m.id] && m.id !== this.id) this.stake(pen, m, far.driven.includes(m.id), beat)
    fog(2)
    layer(sheets.land, 3)
    const sunk = far.driven.includes(this.id)
    if (!far.still) this.course(this.veins, seconds, flash, 0.32)
    if (sheets.spike.length) layer(sheets.spike, +sunk)
    if (!sunk && !far.still) this.course(this.cracks, seconds, flash, 0.75)
    layer(sheets.front, classes.indexOf(hero))
  }
  // 大地を走る神の血。鼓動のたびに、都から村の塔まで、先の鋭い光が駆ける。calm は、光の来ない間の濃さ。
  private course(veins: Uint8Array, seconds: number, flash: number, calm: number) {
    const { light, stream, day, view } = this,
      { data } = light,
      rest = tint(blood.rest, day),
      hot = tint(blood.hot, day),
      // 都からの遠さごとの、光の強さ。
      lead = Float32Array.from({ length: 256 }, (_, a) =>
        gleam(a * view.blood.step, view.blood.speed, seconds, flash),
      )
    data.fill(0)
    const dot = (i: number, k: number, alpha: number) => {
      if (data[i + 3]! >= alpha * 255) return
      data[i] = mix(rest[0], hot[0], k)
      data[i + 1] = mix(rest[1], hot[1], k)
      data[i + 2] = mix(rest[2], hot[2], k)
      data[i + 3] = alpha * 255
    }
    for (let q = 0; q < veins.length; q += 5) {
      const k = veins[q + 4]! / 200,
        pulse = lead[veins[q + 3]!]!,
        i = (veins[q]! | (veins[q + 1]! << 8) | (veins[q + 2]! << 16)) * 4
      dot(i, pulse, k * mix(calm, 1, pulse))
      // 光が通る間だけ、両脇の土も照らす。
      const spill = k * pulse * 0.34
      if (spill > 0.08) for (const o of [-4, 4, -W * 4, W * 4]) dot(i + o, 0.35, spill)
    }
    stream.pen.putImageData(light, 0, 0)
    this.pen.drawImage(stream.canvas, 0, 0)
  }
  // 竪穴の上の櫓。都の手前に立つ別の場所だと分かるように、影を濃くする。
  private pit(pen: CanvasRenderingContext2D, m: Mark, done: boolean, beat: number) {
    const y = Math.min(m.y, m.cover[20]!) + 3
    if (!done) this.ember(pen, m.x, y, 10, 13, 0.5 + 0.5 * beat)
    pen.fillStyle = css(tint(frame, this.day))
    // 開いた2本の脚、横木、頂の滑車。
    for (let j = 0; j < 13; j++) {
      const open = Math.round(5 - j * 0.3)
      pen.fillRect(m.x - open, y - j, 1, 1)
      pen.fillRect(m.x + open, y - j, 1, 1)
      if (j === 6) pen.fillRect(m.x - open, y - j, open * 2 + 1, 1)
    }
    pen.fillRect(m.x - 3, y - 13, 7, 1)
    pen.fillRect(m.x - 1, y - 15, 3, 2)
    if (done) return
    pen.fillStyle = `rgb(${206 + 40 * beat} ${74 + 62 * beat} ${38 + 20 * beat})`
    pen.fillRect(m.x - 2, y - 1, 5, 2)
    pen.fillRect(m.x - 1, y - 2, 3, 1)
  }
  // 抜けかけた楔は傾いて、割れ目の奥だけが赤い。打ち直すと半分まで沈み、まっすぐ暗く立つ。
  private stake(pen: CanvasRenderingContext2D, m: Mark, done: boolean, beat: number) {
    const { view } = this,
      tall = done ? Math.round(view.stake / 2) : view.stake,
      { lean, cracks } = habits[m.id]!,
      side = Math.sign(view.moon.x - m.x)
    const metal = steel.map((v) => tint(v, this.day))
    const dot = (x: number, y: number, ink: Ink) => {
      const i = x - m.x + 20
      if (m.y - y >= (m.cover[i] ?? H)) return
      pen.fillStyle = css(ink)
      pen.fillRect(x, m.y - y, 1, 1)
    }
    if (!done) {
      const y = Math.min(m.y, m.cover[20]!)
      this.ember(pen, m.x + Math.round(lean * (m.y - y)), y, 8, 9, 0.35 + 0.65 * beat)
    }
    for (let y = 0; y < tall; y++) {
      const head = y >= tall - 4,
        half = head ? 4 : y > tall * 0.38 ? 3 : y > tall * 0.12 ? 2 : 1,
        at = m.x + Math.round((done ? 0 : lean) * y)
      for (let q = -half; q <= half; q++) {
        const edge = q * side === half,
          under = y === tall - 5
        dot(at + q, y, metal[edge ? 0 : under || q * side < 0 ? 2 : 1]!)
      }
      if (!done && cracks.includes(y))
        dot(at + ((y >> 1) & 1 ? 0 : -side), y, [
          Math.round(188 + 62 * beat),
          Math.round(52 + 76 * beat),
          Math.round(32 + 22 * beat),
        ])
    }
  }
  // 地面から立ち上り、霧に映る赤い光。3段に分け、境は網点で崩す。
  private ember(
    pen: CanvasRenderingContext2D,
    x: number,
    y: number,
    wide: number,
    tall: number,
    k: number,
  ) {
    for (let j = 1 - tall; j <= 0; j++)
      for (let i = -wide; i <= wide; i++) {
        const near = 1 - Math.hypot(i / wide, j / tall) + ((x + i + y + j) & 1 ? 0.08 : -0.08)
        if (near <= 0) continue
        pen.fillStyle = `rgb(168 50 34 / ${(Math.ceil(near * 3) * 0.19 * k).toFixed(3)})`
        pen.fillRect(x + i, y + j, 1, 1)
      }
  }
  // アーチの間を回る鳥。大きさの手掛かりになる。
  private birds(pen: CanvasRenderingContext2D, city: Mark, seconds: number) {
    pen.fillStyle = css(tint(feather, this.day))
    for (let i = 0; i < 5; i++) {
      const f = i * 1.7,
        x = Math.round(city.x - 43 + ((i * 29) % 104) + 13 * Math.sin(seconds * 0.16 + f)),
        y = Math.round(city.y - 87 + ((i * 11) % 30) + 4 * Math.cos(seconds * 0.23 + f * 2)),
        wing = Math.round(
          Math.sin(seconds * (5 + (f % 2)) + f * 3) * +(Math.sin(seconds * 0.7 + f) > -0.4),
        )
      pen.fillRect(x, y, 1, 1)
      pen.fillRect(x - 1, y - wing, 1, 1)
      pen.fillRect(x + 1, y - wing, 1, 1)
    }
  }
}
