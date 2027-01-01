import { cloud } from '../art/grain.ts'
import { isRecord } from '../core/keys.ts'
import { clamp } from '../core/math.ts'
import { heartbeat, surge } from '../render/sky.ts'
import type { ClassId } from '../sim/state.ts'
import { spread, type OutlookId } from '../world/outlooks.ts'
import { Tower } from './tower.ts'

const W = 640,
  H = 360
// 手前の丘の上の端。古戦場は岩の肩、花の丘は草の縁。
const crag = (x: number) =>
  306 + 11 * Math.sin(x / 71 + 1) + 5 * Math.sin(x / 23) - 26 * ((x - 330) / 330) ** 2
const brow = (x: number) => 304 + 7 * Math.sin(x / 83) + 3 * Math.sin(x / 19) - 14 * (x / W)
// tools/vista.ts が描いた絵に、動く光を重ねて見せる。
class Picture {
  readonly canvas = document.createElement('canvas')
  pen: CanvasRenderingContext2D
  constructor() {
    this.canvas.width = W
    this.canvas.height = H
    this.pen = this.canvas.getContext('2d', { willReadFrequently: true })!
  }
}
const fetchPicture = async (url: string) => createImageBitmap(await (await fetch(url)).blob())
// タイトルの遠景。tools/isle.ts が描いた、光る前の絵と、光る所。
export const sights = (base: string): Promise<[ImageBitmap, ImageBitmap]> =>
  Promise.all([fetchPicture(`${base}packs/isle.png`), fetchPicture(`${base}packs/isleGlow.png`)])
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
  // 鼓動が止まったか。
  still: boolean
}
// 都から far m離れた血の筋の明るさ。
export const gleam = (far: number, seconds: number, flash: number) =>
  0.2 + (0.4 + 0.6 * flash) * surge(seconds - far / 420, 0.7)
// 高い所からの眺め。抜けた楔は血の色に光り、打ち直した楔は暗く立つ。
export class Outlook extends Picture {
  readonly id: OutlookId
  private marks: readonly Mark[] = []
  // 村の夜だけは、見張り台からの絵に替える。
  private tower: Tower | undefined
  private day: ImageBitmap | undefined
  private night: ImageBitmap | undefined
  constructor(id: OutlookId) {
    super()
    this.id = id
    if (id === 'village') this.tower = new Tower()
  }
  async load(base: string) {
    if (this.day) return
    const [day, night, marks, veins] = await Promise.all([
      fetchPicture(`${base}packs/outlook-${this.id}-Day.png`),
      fetchPicture(`${base}packs/outlook-${this.id}-Night.png`),
      fetch(`${base}packs/outlook.json`).then((r): Promise<unknown> => r.json()),
      fetch(`${base}packs/outlook-${this.id}.bin`).then((r) => r.arrayBuffer()),
      this.tower?.load(base),
    ])
    const mine = isRecord(marks) ? marks[this.id] : undefined
    if (!Array.isArray(mine) || !mine.every(isMark)) throw Error('眺めを読めない')
    this.day = day
    this.night = night
    this.marks = mine
    this.veins = new Uint8Array(veins)
  }
  // その明るさの絵で、楔と都が立つ位置。
  places(day: number): readonly { id: string; x: number; y: number; near?: boolean }[] {
    return this.nightly(day)?.marks ?? this.marks
  }
  private nightly(day: number) {
    return day < 0.5 ? this.tower : undefined
  }
  draw(far: Far, seconds: number, flash: number, hero: ClassId) {
    const { pen, day, night } = this
    if (!day || !night) return
    pen.globalAlpha = 1
    const tower = this.nightly(far.day)
    if (tower) {
      tower.draw(pen, far, seconds, flash, hero, () => {
        if (!far.still) this.course(tower.veins, seconds, flash, 0.5)
      })
      return
    }
    pen.drawImage(night, 0, 0)
    pen.globalAlpha = far.day
    pen.drawImage(day, 0, 0)
    pen.globalAlpha = 1
    if (far.day < 1 && !far.still) this.course(this.veins, seconds, flash, 1 - far.day)
    const beat = far.still ? 0 : heartbeat(seconds),
      dim = 0.4 + 0.6 * far.day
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
  // 大地を走る神の血。鼓動のたびに、都から外へ光が伝わる。1つ5バイトで、位置、都からの遠さ、明るさ。
  private veins = new Uint8Array(0)
  private stream = new Picture()
  private light: ImageData | undefined
  private course(veins: Uint8Array, seconds: number, flash: number, dark: number) {
    const { stream } = this,
      light = (this.light ??= new ImageData(W, H)),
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
    this.pen.globalCompositeOperation = 'lighter'
    this.pen.drawImage(stream.canvas, 0, 0)
    this.pen.globalCompositeOperation = 'source-over'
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
  // 丘の上の、足元に立つ楔。打ち直すと頭まで沈む。割れ目の奥だけが、鼓動に合わせて光る。
  private mast(x: number, done: boolean, dim: number, beat: number) {
    const { pen } = this,
      top = done ? 214 : 26,
      foot = 306,
      { shade } = this.trunk
    if (!done) this.glow(x + 8, 190, 150, 0.5 + 0.4 * beat)
    for (let y = top - 9; y < foot; y++) {
      const down = y - top,
        head = down < 4,
        band = !head && down % 62 > 53,
        half = Math.round(head ? 23 - (down < -7 || down > 1 ? 2 : 0) : 17 - 0.017 * down + +band),
        at = Math.round(x + (done ? 0 : 26 * (1 - down / 274)))
      for (let q = -half; q <= half; q++) {
        const v = q / (half + 0.5),
          round = 0.24 + 0.9 * Math.max(0, 0.62 * v + 0.6 * Math.sqrt(1 - v * v)),
          [grain, crack] = shade(q + 24, down + 9)
        if (head || band) {
          const k = (head && down < -7 ? 1.5 : round) * (0.6 + 0.6 * grain) * dim
          pen.fillStyle = `rgb(${104 * k} ${98 * k} ${98 * k})`
        } else if (!done && crack > 0.55) {
          const k = (0.55 + 0.45 * beat) * (0.45 + 0.55 * crack)
          pen.fillStyle = `rgb(${255 * k} ${124 * k * crack} ${44 * k})`
        } else {
          const k = round * (0.5 + 0.8 * grain) * (1 - 0.7 * crack) * dim
          pen.fillStyle = `rgb(${108 * k} ${92 * k} ${82 * k})`
        }
        pen.fillRect(at + q, y, 1, 1)
      }
    }
  }
  // 楔の木目と割れ目。形が動かないので、一度だけ計算する。
  private trunk = (() => {
    const cells: (readonly [number, number])[] = []
    return {
      shade: (q: number, y: number): readonly [number, number] =>
        (cells[y * 48 + q] ??= [
          cloud(q / 2.6, y / 21, 12),
          clamp(1 - Math.abs(cloud(q / 9, y / 38, 21) - 0.5) / 0.03) *
            clamp((cloud(q / 14, y / 26, 33) - 0.42) * 9),
        ]),
    }
  })()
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
    // 旗竿と、裂けて垂れた布。雨と泥で、赤は錆の色まで沈んでいる。
    this.pole(566, 330, 578, 74, 5, wood)
    for (let q = 0; q < 118; q++) {
      const torn = cloud(q / 5, 3, 14),
        long = 92 - q * 0.3 + 74 * (torn - 0.5) + 16 * (cloud(q / 1.6, 9, 14) - 0.5),
        sag = 15 * Math.sin((q / 118) * Math.PI) + q * 0.1
      for (let y = 0; y < long; y++) {
        const hole = cloud(q / 13 + 6, y / 17, 18) + 0.16 * (cloud(q / 2, y / 3, 19) - 0.5)
        if (hole > 0.7 || (q > 108 && torn > 0.5)) continue
        // 竿から斜めに落ちるひだ。
        const fold = cloud((q + y * 0.42) / 11, y / 90, 23),
          lit = (0.28 + 0.95 * clamp((fold - 0.28) * 2)) * (0.82 + 0.36 * cloud(q, y, 25)),
          mud = clamp((y / long - 0.45) * 1.5 + cloud(q / 17, y / 12, 27) - 0.5),
          v = lit * (hole > 0.665 ? 0.55 : 1) * dim
        pen.fillStyle = `rgb(${(106 - 34 * mud) * v} ${(38 + 16 * mud) * v} ${(34 + 10 * mud) * v})`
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
  // 手前の、見張り台の手すりと柱。皮を剥いだ丸太を、縄で縛ってある。
  private rail(dim: number) {
    const { pen } = this
    // 端から端まで u、丸太の太さの向き v（-1〜1）で塗る。
    const log = (x0: number, y0: number, x1: number, y1: number, half: number, seed: number) => {
      const long = Math.hypot(x1 - x0, y1 - y0),
        ax = (x1 - x0) / long,
        ay = (y1 - y0) / long
      for (let y = Math.floor(Math.min(y0, y1) - half - 3); y <= Math.max(y0, y1) + half + 3; y++)
        for (
          let x = Math.floor(Math.min(x0, x1) - half - 3);
          x <= Math.max(x0, x1) + half + 3;
          x++
        ) {
          const u = (x - x0) * ax + (y - y0) * ay
          if (u < 0 || u > long) continue
          const swell = half * (0.9 + 0.22 * cloud(u / 46, seed, 5)),
            v = ((y - y0) * ax - (x - x0) * ay + (cloud(u / 60, seed + 9, 3) - 0.5) * 5) / swell
          if (Math.abs(v) > 1) continue
          // 空からの明かりは、上と右の面に当たる。
          const nx = -ay * v,
            ny = ax * v,
            nz = Math.sqrt(1 - v * v),
            lit = Math.max(0, -0.72 * ny + 0.42 * nx + 0.34 * nz),
            grain = cloud(u / 17, v * 5 + seed, 6),
            split = Math.abs(cloud(u / 34, v * 2.4 + seed, 2) - 0.5) < 0.022 ? 0.42 : 1,
            k = (0.2 + 1.05 * lit) * (0.55 + 0.8 * grain) * split * dim
          pen.fillStyle = `rgb(${112 * k} ${98 * k} ${86 * k})`
          pen.fillRect(x, y, 1, 1)
        }
    }
    // 縄の巻き目。
    const rope = (cx: number, cy: number, wide: number, high: number) => {
      for (let y = -high; y <= high; y++)
        for (let x = -wide; x <= wide; x++) {
          const turn = (((y * 1 + x * 0.35) % 4) + 4) % 4,
            round = Math.sqrt(Math.max(0, 1 - (x / (wide + 1)) ** 2)),
            k =
              (turn < 1 ? 0.35 : 0.75 + 0.25 * cloud(x / 3, y / 2, 4)) * (0.35 + 0.8 * round) * dim
          if (Math.abs(x) === wide && turn < 1) continue
          pen.fillStyle = `rgb(${138 * k} ${118 * k} ${88 * k})`
          pen.fillRect(cx + x, cy + y, 1, 1)
        }
    }
    for (const [x, lean] of [
      [118, 3],
      [246, -2],
      [388, 4],
      [522, -3],
    ] as const)
      log(x + lean, 312, x, 362, 5, x)
    log(-6, 318, 646, 311, 9, 40)
    log(34, -4, 28, 364, 13, 71)
    rope(30, 316, 14, 9)
    for (const x of [120, 245, 391, 520]) rope(x, 315 - ((x - 30) >> 6), 5, 9)
  }
}
