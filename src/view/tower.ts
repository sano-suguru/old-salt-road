import { isRecord } from '../core/keys.ts'
import { mix } from '../core/math.ts'
import { heartbeat } from '../render/sky.ts'
import { classes, type ClassId } from '../sim/state.ts'
import { tower } from '../world/outlooks.ts'
import { Course, fetchPicture, Picture, type Far } from './vista.ts'

const W = 640,
  H = 360
type Ink = readonly [number, number, number]
// 夜と昼の色の組。
type Pair = readonly [Ink, Ink]
// 楔の、光の当たる縁、面、陰。
const steel: readonly Pair[] = [
  [
    [122, 126, 138],
    [188, 180, 160],
  ],
  [
    [62, 66, 80],
    [92, 92, 94],
  ],
  [
    [34, 37, 49],
    [58, 60, 66],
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
// 楔ごとの傾きと、縦の割れ目の並び。同じ形を並べない。
const habits: Readonly<Record<string, { lean: number; cracks: readonly number[] }>> = {
  fortress: { lean: -0.13, cracks: [6, 7, 8, 11, 12, 15] },
  marsh: { lean: 0.24, cracks: [5, 6, 9, 10, 11, 14, 17] },
  field: { lean: 0.1, cracks: [7, 8, 9, 10, 13, 16, 17] },
}
type Mark = { id: string; x: number; y: number; cover: readonly number[] }
const isMark = (v: unknown): v is Mark =>
  isRecord(v) &&
  typeof v['id'] === 'string' &&
  Number.isFinite(v['x']) &&
  Number.isFinite(v['y']) &&
  Array.isArray(v['cover'])

type Sheets = { land: readonly ImageBitmap[]; front: readonly ImageBitmap[]; fog: ImageBitmap }

// 村の見張り台からの眺め。tools/tower.ts が描いた層の間に、霧と楔と赤い光を挟む。
// 夜と昼は同じ構図なので、朝夕は層ごとに混ぜる。
export class Tower extends Picture {
  private marks: readonly Mark[] = []
  private course = new Course()
  private sheets: Sheets | undefined
  // 0が夜、1が昼。
  private day = 0
  async load(base: string) {
    if (this.sheets) return
    const both = (name: string) =>
      Promise.all(['Night', 'Day'].map((n) => fetchPicture(`${base}packs/${name}-${n}.png`)))
    const [land, front, fog, marks, veins] = await Promise.all([
      both('tower'),
      both('towerFront'),
      fetchPicture(`${base}packs/towerFog.png`),
      fetch(`${base}packs/tower.json`).then((r): Promise<unknown> => r.json()),
      fetch(`${base}packs/tower.bin`).then((r) => r.arrayBuffer()),
    ])
    if (!Array.isArray(marks) || !marks.every(isMark)) throw Error('眺めを読めない')
    this.marks = marks
    this.course.veins = new Uint8Array(veins)
    this.sheets = { land, front, fog }
  }
  places() {
    return this.marks
  }
  draw(far: Far, seconds: number, flash: number, hero: ClassId) {
    const { sheets, pen } = this
    if (!sheets) return
    const { day } = far
    this.day = day
    const beat = far.still ? 0 : heartbeat(seconds) * flash
    // 夜の上に昼を、昼の割合だけ重ねる。
    const both = ([night, noon]: readonly ImageBitmap[], n: number) => {
      if (day < 1) pen.drawImage(night!, 0, n * H, W, H, 0, 0, W, H)
      if (!day) return
      pen.globalAlpha = day
      pen.drawImage(noon!, 0, n * H, W, H, 0, 0, W, H)
      pen.globalAlpha = 1
    }
    const fog = (n: number) => {
      // 画素の途中で止めると霧がにじむので、1画素ずつ送る。
      const x = Math.floor(seconds * tower.fogs[n]!.drift) % W
      for (const [m, k] of [1 - day, day].entries()) {
        if (!k) continue
        pen.globalAlpha = k
        pen.drawImage(sheets.fog, 0, (m * 3 + n) * H, W, H, x, 0, W, H)
        pen.drawImage(sheets.fog, 0, (m * 3 + n) * H, W, H, x - W, 0, W, H)
      }
      pen.globalAlpha = 1
    }
    const mark = (id: string) => this.marks.find((m) => m.id === id)
    both(sheets.land, 0)
    this.birds(pen, seconds)
    const city = mark('city')
    if (far.open && city) this.ember(pen, city.x, city.y, 34, 20, 0.6 + 0.4 * beat)
    fog(0)
    both(sheets.land, 1)
    fog(1)
    both(sheets.land, 2)
    // 手前に隠れる分は cover で切ってあるので、木の層の後に描ける。
    const mine = mark('mine')
    if (mine) this.pit(pen, mine, far.driven.includes('mine'), beat)
    for (const m of this.marks)
      if (habits[m.id]) this.stake(pen, m, far.driven.includes(m.id), beat)
    if (day < 1 && !far.still) this.course.draw(pen, seconds, flash, 0.5 * (1 - day))
    fog(2)
    both(sheets.land, 3)
    both(sheets.front, classes.indexOf(hero))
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
    const tall = done ? Math.round(tower.stake / 2) : tower.stake,
      { lean, cracks } = habits[m.id]!,
      side = Math.sign(tower.moon.x - m.x)
    const metal = steel.map((v) => tint(v, this.day))
    const dot = (x: number, y: number, ink: Ink) => {
      const i = x - m.x + 20
      if (m.y - y >= (m.cover[i] ?? H)) return
      pen.fillStyle = css(ink)
      pen.fillRect(x, m.y - y, 1, 1)
    }
    if (!done) {
      const y = Math.min(m.y, m.cover[20]!)
      this.ember(pen, m.x + Math.round(lean * (m.y - y)), y, 6, 7, 0.35 + 0.65 * beat)
    }
    for (let y = 0; y < tall; y++) {
      const head = y >= tall - 3,
        half = head ? 3 : y > tall * 0.45 ? 2 : 1,
        at = m.x + Math.round((done ? 0 : lean) * y)
      for (let q = -half; q <= half; q++) {
        const edge = q * side === half,
          under = y === tall - 4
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
  private birds(pen: CanvasRenderingContext2D, seconds: number) {
    pen.fillStyle = css(tint(feather, this.day))
    for (let i = 0; i < 5; i++) {
      const f = i * 1.7,
        x = Math.round(196 + ((i * 29) % 74) + 13 * Math.sin(seconds * 0.16 + f)),
        y = Math.round(84 + ((i * 11) % 24) + 4 * Math.cos(seconds * 0.23 + f * 2)),
        wing = Math.round(
          Math.sin(seconds * (5 + (f % 2)) + f * 3) * +(Math.sin(seconds * 0.7 + f) > -0.4),
        )
      pen.fillRect(x, y, 1, 1)
      pen.fillRect(x - 1, y - wing, 1, 1)
      pen.fillRect(x + 1, y - wing, 1, 1)
    }
  }
}
