import { cloud } from '../art/grain.ts'
import { isRecord } from '../core/keys.ts'
import type { OutlookId } from '../world/outlooks.ts'

const W = 640,
  H = 360
// 手前の丘の上の端。古戦場は岩の肩、花の丘は草の縁。
const crag = (x: number) =>
  306 + 11 * Math.sin(x / 71 + 1) + 5 * Math.sin(x / 23) - 26 * ((x - 330) / 330) ** 2
const brow = (x: number) => 304 + 7 * Math.sin(x / 83) + 3 * Math.sin(x / 19) - 14 * (x / W)
// tools/vista.ts が描いた絵に、動く光を重ねて見せる。
class Picture {
  readonly canvas = document.createElement('canvas')
  protected pen: CanvasRenderingContext2D
  constructor() {
    this.canvas.width = W
    this.canvas.height = H
    this.pen = this.canvas.getContext('2d', { willReadFrequently: true })!
  }
}
const fetchPicture = async (url: string) => createImageBitmap(await (await fetch(url)).blob())
// タイトルの夜景。鼓動に合わせて地面の下を走る光と、都の灯りを重ねる。
export class Vista extends Picture {
  private image: ImageData
  private base: Uint8ClampedArray | undefined
  private spots = new Uint8Array(0)
  private counts = [0, 0]
  constructor() {
    super()
    this.image = this.pen.createImageData(W, H)
  }
  async load(base: string) {
    const [picture, data] = await Promise.all([
      fetchPicture(`${base}packs/vista.png`),
      fetch(`${base}packs/vista.bin`).then((r) => r.arrayBuffer()),
    ])
    this.pen.drawImage(picture, 0, 0)
    this.base = this.pen.getImageData(0, 0, W, H).data
    const v = new DataView(data)
    this.counts = [v.getUint32(0, true), v.getUint32(4, true)]
    this.spots = new Uint8Array(data, 8)
  }
  get ready() {
    return !!this.base
  }
  // since は、最後の鼓動からの秒。光は心臓から外へ広がる。still は、鼓動が止まって灯りが消えた後。
  draw(seconds: number, since: number, flash: number, still = false) {
    if (!this.base) return
    const { data } = this.image,
      { spots } = this
    data.set(this.base)
    if (still) {
      this.pen.putImageData(this.image, 0, 0)
      return
    }
    const wave = since * 420
    let q = 0
    for (let n = this.counts[0]!; n--; q += 5) {
      const u = wave - spots[q + 3]! * 3.9,
        lead = u > 0 ? Math.exp(-u / 330) * Math.min(1, u / 36) : 0
      const k = (spots[q + 4]! / 200) * (0.2 + (0.4 + 0.6 * flash) * lead)
      const i = (spots[q]! | (spots[q + 1]! << 8) | (spots[q + 2]! << 16)) * 4
      data[i] = data[i]! + 250 * k
      data[i + 1] = data[i + 1]! + 88 * k * k + 26 * k
      data[i + 2] = data[i + 2]! + 26 * k * k
    }
    for (let n = this.counts[1]!; n--; q += 5) {
      const kind = spots[q + 4]! >= 160,
        k = 0.66 + 0.34 * Math.sin(seconds * 1.7 + spots[q + 3]!) * flash
      const i = (spots[q]! | (spots[q + 1]! << 8) | (spots[q + 2]! << 16)) * 4
      const [r, g, b] = kind ? [236, 92, 34] : [250, 184, 92]
      data[i] = Math.max(data[i]!, r * k)
      data[i + 1] = Math.max(data[i + 1]!, g * k)
      data[i + 2] = Math.max(data[i + 2]!, b * k)
      for (let y = -3; y <= 3; y++)
        for (let x = -3; x <= 3; x++) {
          const f = 0.12 / (1 + x * x + y * y),
            j = i + (y * W + x) * 4
          data[j] = data[j]! + r * f * k
          data[j + 1] = data[j + 1]! + g * f * k * 0.8
          data[j + 2] = data[j + 2]! + b * f * k * 0.6
        }
    }
    this.pen.putImageData(this.image, 0, 0)
  }
}
type Mark = { id: string; x: number; y: number; k: number; near: boolean }
const isMark = (v: unknown): v is Mark =>
  isRecord(v) &&
  typeof v['id'] === 'string' &&
  typeof v['near'] === 'boolean' &&
  [v['x'], v['y'], v['k']].every(Number.isFinite)
export type Far = {
  // 0が夜、1が昼。
  day: number
  // 打ち直した楔の地域。
  driven: readonly string[]
  // 都の地下が開いたか。
  open: boolean
}
// 高い所からの眺め。抜けた楔は血の色に光り、打ち直した楔は暗く立つ。
export class Outlook extends Picture {
  readonly id: OutlookId
  marks: readonly Mark[] = []
  private day: ImageBitmap | undefined
  private night: ImageBitmap | undefined
  constructor(id: OutlookId) {
    super()
    this.id = id
  }
  async load(base: string) {
    if (this.day) return
    const [day, night, marks] = await Promise.all([
      fetchPicture(`${base}packs/outlook-${this.id}-Day.png`),
      fetchPicture(`${base}packs/outlook-${this.id}-Night.png`),
      fetch(`${base}packs/outlook.json`).then((r): Promise<unknown> => r.json()),
    ])
    const mine = isRecord(marks) ? marks[this.id] : undefined
    if (!Array.isArray(mine) || !mine.every(isMark)) throw Error('眺めを読めない')
    this.day = day
    this.night = night
    this.marks = mine
  }
  // beat は鼓動の強さ（0〜1）。
  draw(far: Far, beat: number, flash: number) {
    const { pen, day, night } = this
    if (!day || !night) return
    pen.globalAlpha = 1
    pen.drawImage(night, 0, 0)
    pen.globalAlpha = far.day
    pen.drawImage(day, 0, 0)
    pen.globalAlpha = 1
    const dim = 0.4 + 0.6 * far.day
    for (const m of this.marks) {
      if (m.id === 'city') {
        if (far.open) this.glow(m.x, m.y - 6, 46, 0.5 + 0.5 * beat * flash)
        continue
      }
      const done = far.driven.includes(m.id)
      if (m.near) {
        this.mast(m.x, done, dim, beat * flash)
        continue
      }
      // 遠さに合わせた高さ。打ち込むと、半分まで沈む。
      const tall = Math.round((done ? 26 : 52) * m.k ** 0.5),
        wide = Math.max(2, Math.round(6 * m.k ** 0.5))
      if (!done) this.glow(m.x, m.y - tall * 0.55, tall * 1.5, 0.55 + 0.45 * beat * flash)
      for (let y = 0; y < tall; y++) {
        const w = Math.max(1, Math.round(wide * (0.55 + 0.45 * (y / tall)))),
          lean = Math.round((done ? 0 : 0.12) * y)
        pen.fillStyle = `rgb(${30 + 40 * dim} ${28 + 36 * dim} ${40 + 34 * dim})`
        pen.fillRect(m.x - (w >> 1) + lean, m.y - y, w, 1)
        if (w > 1 && !done && (y * 7 + m.x) % 5 < 3) {
          pen.fillStyle = `rgb(255 ${110 + 50 * beat} 48)`
          pen.fillRect(m.x + lean, m.y - y, 1, 1)
        }
      }
      // 頭の横木。
      pen.fillStyle = `rgb(${22 + 40 * dim} ${20 + 36 * dim} ${32 + 34 * dim})`
      pen.fillRect(m.x - wide + Math.round((done ? 0 : 0.12) * tall), m.y - tall, wide * 2, 2)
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
    if (this.id === 'field') this.battlefield(dim)
    else if (this.id === 'flower') this.meadow(dim)
    else this.rail(dim)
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
  // 丘の上の、足元に立つ楔。打ち直すと頭まで沈む。
  private mast(x: number, done: boolean, dim: number, beat: number) {
    const { pen } = this,
      top = done ? 214 : 26,
      foot = 300
    if (!done) this.glow(x + 8, 190, 150, 0.5 + 0.4 * beat)
    for (let y = top; y < foot; y++) {
      const u = (y - top) / (foot - top),
        half = Math.round(17 - 5 * u),
        at = Math.round(x + (done ? 0 : (1 - u) * 26))
      for (let q = -half; q <= half; q++) {
        // 木目と、右から当たる空の明かり。
        const grainy = ((q * 29 + (y >> 4) * 7 + ((y >> 2) & 3)) % 9) / 9,
          v = (0.5 + 0.5 * ((q + half) / (2 * half)) ** 2 + 0.22 * grainy) * dim,
          vein = !done && (q * 13 + (y >> 1) * 5 + ((y * q) >> 5)) % 23 === 0
        pen.fillStyle = vein
          ? `rgb(255 ${92 + 60 * beat} 40)`
          : `rgb(${74 * v} ${62 * v} ${60 * v})`
        pen.fillRect(at + q, y, 1, 1)
      }
      // 鉄の帯。
      if ((y - top) % 62 > 54) {
        pen.fillStyle = `rgb(${50 * dim} ${50 * dim} ${58 * dim})`
        pen.fillRect(at - half - 2, y, half * 2 + 5, 1)
      }
    }
    pen.fillStyle = `rgb(${84 * dim} ${80 * dim} ${88 * dim})`
    pen.fillRect(x + (done ? 0 : 26) - 24, top - 5, 49, 9)
  }
  // 古戦場の丘。白い岩の肩に、折れた槍と破れた赤旗が残る。
  private battlefield(dim: number) {
    const { pen } = this
    const wood = `rgb(${58 * dim} ${46 * dim} ${40 * dim})`,
      iron = `rgb(${120 * dim} ${122 * dim} ${134 * dim})`
    for (const [x, lean, long] of [
      [36, -14, 104],
      [62, 10, 88],
      [246, 22, 66],
      [452, -18, 74],
      [476, 8, 96],
    ] as const) {
      this.pole(x, 320, x + lean, 320 - long, 2, wood)
      this.pole(x + lean, 320 - long, x + lean * 1.12, 320 - long * 1.12, 3, iron)
    }
    // 旗竿と、裂けて垂れた布。
    this.pole(566, 330, 578, 74, 5, wood)
    for (let q = 0; q < 118; q++) {
      const long = 74 + 26 * Math.sin(q / 9) - q * 0.34 + (q % 7) * 5,
        sag = q * 0.16 + 5 * Math.sin(q / 17)
      for (let y = 0; y < long; y++) {
        if (Math.hypot(q - 62, (y - 40) * 0.7) < 9 || Math.hypot(q - 95, y - 22) < 5) continue
        const v = (0.55 + 0.45 * Math.sin(q / 6 + y / 40)) * dim
        pen.fillStyle = `rgb(${34 + 112 * v} ${10 + 20 * v} ${14 + 22 * v})`
        pen.fillRect(574 - q, Math.round(84 + y + sag), 1, 1)
      }
    }
    this.bank(
      crag,
      (x, down) => {
        // 割れた岩の塊ごとに明るさを変え、隙間に踏まれた草を残す。
        const slab = cloud(x / 34, down / 15, 3),
          rough = cloud(x / 5, down / 3, 8),
          v = (down < 2 ? 1.5 : 1.02 - down * 0.007) * (0.7 + 0.5 * Math.round(rough * 4) * 0.25)
        if (cloud(x / 24 + 40, down / 11, 5) > 0.56) return [56 * v, 60 * v, 42 * v]
        const crack = Math.abs(slab - 0.5) < 0.018 ? 0.45 : 1,
          k = v * crack * (0.72 + 0.14 * Math.floor(slab * 5))
        return [112 * k, 106 * k, 106 * k]
      },
      dim,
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
  // 手前の、見張り台の手すりと柱。
  private rail(dim: number) {
    const { pen } = this
    const plank = (
      x0: number,
      x1: number,
      top: (x: number) => number,
      thick: number,
      hue: number,
    ) => {
      for (let x = x0; x < x1; x++) {
        const y = Math.round(top(x))
        for (let q = 0; q < thick; q++) {
          const grainy = ((x * 13 + q * 57 + ((x >> 4) ^ q) * 31) % 11) / 11,
            v = (q < 2 ? 1.7 : 0.8 + 0.35 * grainy) * dim * hue
          pen.fillStyle = `rgb(${36 * v} ${29 * v} ${27 * v})`
          pen.fillRect(x, y + q, 1, 1)
        }
      }
    }
    for (const x of [92, 214, 338, 470, 596]) plank(x, x + 9, () => 318 + ((x * 7) % 5), 42, 0.8)
    plank(0, W, (x) => 306 + x * 0.012 + Math.sin(x / 90) * 1.4, 14, 1)
    plank(20, 38, () => 0, H, 1.05)
  }
}
