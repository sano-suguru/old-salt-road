import { cloud } from '../art/grain.ts'
import { isRecord } from '../core/keys.ts'
import { clamp } from '../core/math.ts'
import { heartbeat, surge } from '../render/sky.ts'
import { spread } from '../world/outlooks.ts'

const W = 640,
  H = 360
// 手前の、草の丘の上の端。
const brow = (x: number) => 304 + 7 * Math.sin(x / 83) + 3 * Math.sin(x / 19) - 14 * (x / W)
// 絵に、動く光を重ねて見せる。
export class Picture {
  readonly canvas = document.createElement('canvas')
  pen: CanvasRenderingContext2D
  constructor() {
    this.canvas.width = W
    this.canvas.height = H
    this.pen = this.canvas.getContext('2d', { willReadFrequently: true })!
  }
}
export const fetchPicture = async (url: string) =>
  createImageBitmap(await (await fetch(url)).blob())
// タイトルの遠景。tools/isle.ts が描いた、光る前の絵と、光る所。
export const sights = (base: string): Promise<[ImageBitmap, ImageBitmap]> =>
  Promise.all([fetchPicture(`${base}packs/isle.png`), fetchPicture(`${base}packs/isleGlow.png`)])
type Mark = { id: string; x: number; y: number; k: number }
const isMark = (v: unknown): v is Mark =>
  isRecord(v) && typeof v['id'] === 'string' && [v['x'], v['y'], v['k']].every(Number.isFinite)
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
// 都から far m離れた血の筋の明るさ。
export const gleam = (far: number, seconds: number, flash: number) =>
  0.2 + (0.4 + 0.6 * flash) * surge(seconds - far / 420, 0.7)
// 大地を走る神の血。鼓動のたびに、都から外へ光が伝わる。1つ5バイトで、位置、都からの遠さ、明るさ。
class Course {
  veins = new Uint8Array(0)
  private stream = new Picture()
  private light = new ImageData(W, H)
  draw(pen: CanvasRenderingContext2D, seconds: number, flash: number, dark: number) {
    const { stream, light, veins } = this,
      { data } = light,
      // 遠さごとの明るさ。
      lead = Float32Array.from({ length: 256 }, (_, a) => gleam(a * spread, seconds, flash))
    data.fill(0)
    for (let q = 0; q < veins.length; q += 5) {
      const k = (veins[q + 4]! / 200) * lead[veins[q + 3]!]! * dark,
        i = (veins[q]! | (veins[q + 1]! << 8) | (veins[q + 2]! << 16)) * 4
      data[i] = data[i]! + 250 * k
      data[i + 1] = data[i + 1]! + 52 * k * k + 22 * k
      data[i + 2] = data[i + 2]! + 14 * k * k + 6 * k
      data[i + 3] = 255
    }
    stream.pen.putImageData(light, 0, 0)
    pen.globalCompositeOperation = 'lighter'
    pen.drawImage(stream.canvas, 0, 0)
    pen.globalCompositeOperation = 'source-over'
  }
}
// 花の丘からの眺め。抜けた楔は血の色に光り、打ち直した楔は暗く立つ。
export class Meadow extends Picture {
  private marks: readonly Mark[] = []
  private course = new Course()
  private day: ImageBitmap | undefined
  private night: ImageBitmap | undefined
  async load(base: string) {
    if (this.day) return
    const [day, night, marks, veins] = await Promise.all([
      fetchPicture(`${base}packs/outlook-flower-Day.png`),
      fetchPicture(`${base}packs/outlook-flower-Night.png`),
      fetch(`${base}packs/outlook-flower.json`).then((r): Promise<unknown> => r.json()),
      fetch(`${base}packs/outlook-flower.bin`).then((r) => r.arrayBuffer()),
    ])
    if (!Array.isArray(marks) || !marks.every(isMark)) throw Error('眺めを読めない')
    this.day = day
    this.night = night
    this.marks = marks
    this.course.veins = new Uint8Array(veins)
  }
  places() {
    return this.marks
  }
  draw(far: Far, seconds: number, flash: number) {
    const { pen, day, night } = this
    if (!day || !night) return
    pen.globalAlpha = 1
    pen.drawImage(night, 0, 0)
    pen.globalAlpha = far.day
    pen.drawImage(day, 0, 0)
    pen.globalAlpha = 1
    if (far.day < 1 && !far.still) this.course.draw(pen, seconds, flash, 1 - far.day)
    const beat = far.still ? 0 : heartbeat(seconds),
      dim = 0.4 + 0.6 * far.day
    for (const m of this.marks) {
      if (m.id === 'city') {
        if (far.open) this.glow(m.x, m.y - 6, 46, 0.5 + 0.5 * beat * flash)
        continue
      }
      const done = far.driven.includes(m.id)
      // 遠さに合わせた高さ。打ち込むと、半分まで沈む。
      const tall = Math.round((done ? 30 : 60) * m.k ** 0.5),
        wide = Math.max(2, 5 * m.k ** 0.5)
      if (!done) this.glow(m.x, m.y - tall * 0.55, tall * 1.5, 0.55 + 0.45 * beat * flash)
      for (let y = 0; y <= tall; y++) {
        // 太い頭と、下へ細る胴。右から光が当たり、足元は霧にかすむ。
        const head = y > tall - 3,
          half = head ? wide * 1.25 : wide * (0.42 + 0.4 * (y / tall)),
          lean = (done ? 0 : 0.14) * y,
          mist = 0.62 - 0.4 * (y / tall)
        for (let q = -Math.round(half); q <= Math.round(half); q++) {
          const lit = 0.34 + 0.5 * clamp((q + half) / (2 * half + 0.01)) ** 2,
            band = !head && (y + 4) % 11 < 2 ? 0.7 : 1,
            v = (lit * band * (head ? 1.15 : 1) * (1 - mist) + mist * 0.92) * dim,
            vein = !done && !head && (q * 13 + (y >> 1) * 5 + ((y * q) >> 2)) % 7 === 0
          pen.fillStyle = vein
            ? `rgb(${220 + 35 * beat} ${70 + 60 * beat} 40)`
            : `rgb(${140 * v} ${134 * v} ${136 * v})`
          pen.fillRect(Math.round(m.x + lean) + q, m.y - y, 1, 1)
        }
      }
    }
    pen.drawImage(this.foreground(Math.round(dim * 50) / 50), 0, 0)
  }
  private glow(x: number, y: number, r: number, k: number) {
    const { pen } = this
    const g = pen.createRadialGradient(x, y, 1, x, y, r)
    g.addColorStop(0, `rgb(255 132 54 / ${0.62 * k})`)
    g.addColorStop(0.3, `rgb(236 74 34 / ${0.26 * k})`)
    g.addColorStop(1, 'rgb(190 40 26 / 0)')
    pen.globalCompositeOperation = 'lighter'
    pen.fillStyle = g
    pen.fillRect(x - r, y - r, r * 2, r * 2)
    pen.globalCompositeOperation = 'source-over'
  }
  // 手前の景色は動かないので、明るさが変わった時だけ描き直す。
  private front = { canvas: document.createElement('canvas'), dim: -1 }
  private foreground(dim: number) {
    const { front, pen } = this
    if (front.dim === dim) return front.canvas
    front.dim = dim
    front.canvas.width = W
    front.canvas.height = H
    this.pen = front.canvas.getContext('2d')!
    this.meadow(dim)
    this.pen = pen
    return front.canvas
  }
  // 横に並ぶ点を、下の端まで塗る。top は上の端、hue は色。
  private bank(
    top: (x: number) => number,
    hue: (x: number, down: number) => readonly [number, number, number],
    dim: number,
  ) {
    const { pen } = this
    for (let x = 0; x < W; x++) {
      const y0 = Math.round(top(x))
      for (let y = y0; y < H; y++) {
        const [r, g, b] = hue(x, y - y0)
        pen.fillStyle = `rgb(${r * dim} ${g * dim} ${b * dim})`
        pen.fillRect(x, y, 1, 1)
      }
    }
  }
  // 斜めの細い棒。
  private pole(x0: number, y0: number, x1: number, y1: number, wide: number, css: string) {
    const { pen } = this,
      n = Math.ceil(Math.hypot(x1 - x0, y1 - y0))
    pen.fillStyle = css
    for (let i = 0; i <= n; i++)
      pen.fillRect(
        Math.round(x0 + ((x1 - x0) * i) / n),
        Math.round(y0 + ((y1 - y0) * i) / n),
        wide,
        1,
      )
  }
  // 花の丘。白い花の咲く縁と、樺の幹の間から見る。
  private meadow(dim: number) {
    const { pen } = this
    for (const [x, wide, lean] of [
      [24, 20, 10],
      [604, 26, -14],
    ] as const)
      for (let y = 0; y < 330; y++) {
        const at = Math.round(x + lean * (1 - y / 330))
        for (let q = 0; q < wide; q++) {
          // 樺の皮。横に裂けた黒い目が、まばらに入る。
          const mark = cloud(q / 9 + x, y / 2.4, 4) > 0.66 || cloud(q / 26, y / 13, 6) > 0.7,
            v = (0.5 + 0.5 * Math.sin(((q + 1) / (wide + 1)) * 2.6)) * dim
          pen.fillStyle = mark
            ? `rgb(${44 * dim} ${40 * dim} ${44 * dim})`
            : `rgb(${164 * v} ${158 * v} ${156 * v})`
          pen.fillRect(at + q, y, 1, 1)
        }
      }
    this.bank(
      brow,
      (x, down) => {
        const v = (down < 2 ? 1.4 : 1 - down * 0.006) * (0.6 + 0.8 * cloud(x / 2, down / 7, 2)),
          dry = cloud(x / 40, down / 16, 7)
        return [(40 + 34 * dry) * v, 62 * v, 42 * v]
      },
      dim,
    )
    // 草の葉と花。手前ほど大きい。
    for (let i = 0; i < 260; i++) {
      const u = (i * 0.618) % 1,
        x = Math.round(((i * 0.7549) % 1) * W),
        y = Math.round(brow(x) + u * 58),
        big = 1 + Math.round(u * 2),
        long = 5 + Math.round(u * 13)
      this.pole(x, y, x + ((i % 5) - 2), y - long, 1, `rgb(${50 * dim} ${70 * dim} ${46 * dim})`)
      if (i % 5 > 2) continue
      const v = (0.8 + 0.2 * ((i * 7) % 5) * 0.25) * dim
      pen.fillStyle =
        i % 11 ? `rgb(${224 * v} ${216 * v} ${204 * v})` : `rgb(${196 * v} ${86 * v} ${76 * v})`
      const cx = x + ((i % 5) - 2)
      pen.fillRect(cx - big, y - long, big * 2 + 1, big)
      pen.fillRect(cx - (big >> 1), y - long - big, big + 1, big * 2 + 1)
    }
  }
}
