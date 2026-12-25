import type { Form, Growth } from '../bake.ts'
import { cloud } from '../grain.ts'
import {
  type Climb,
  type Floor,
  type Gap,
  type Glow,
  type Nook,
  type Part,
  type Room,
  type Solid,
  wrap,
} from '../part.ts'
import {
  lose,
  type Bond,
  type P,
  type Rect,
  type Shape,
  type Shape3,
  type Stuff,
} from './fortress-skin.ts'

export type Hole = {
  u: number
  z: number
  w: number
  h: number
  top?: 'flat' | 'arch'
  fit?: 'slit' | 'dim' | 'lit' | 'lead' | 'bars' | 'board'
  // 戸や窓を後から付ける穴。
  gap?: Gap['kind']
  with?: string
  // 外が v の負の側になる戸。
  flip?: boolean
  frame?: boolean
  // 内側からの深さ。負なら外側から測る。通り抜けない窪みにする。
  deep?: number
}
export type Wall = Partial<Bond> & {
  a: readonly [number, number]
  b: readonly [number, number]
  z0?: number
  z1: number
  t?: number
  holes?: readonly Hole[]
  // 裾の広がり。始まる高さと、1 m下がるごとの幅。
  batter?: readonly [number, number]
  // 上端の高さ。崩れた壁に使う。
  crown?: (u: number) => number
  // この式が負の所だけを残す。
  clip?: Shape3
  skin?: 'ashlar' | 'plaster' | 'plank'
  stuff?: Stuff
  ghost?: boolean
}
export const gapInto = (h: Hole) => !h.deep && (h.gap !== undefined || h.fit === undefined)

// 上の階の戸口は、壁の厚みの分だけ床が要る。
export const sill = (h: Hole) => h.z > 0.4 && h.h > 1.8 && h.w > 0.9
export type Flight = {
  // 下り口の中央と、登る向き（0が +x、1が +y、2が -x、3が -y）。
  x: number
  y: number
  turn: 0 | 1 | 2 | 3
  run: number
  wide?: number
  z0: number
  z1: number
  wood?: boolean
  seed?: number
  // 段の下を埋める深さ。省くと床まで。
  base?: number
}
export const quarter = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
] as const
export type Piece = { lo: P; hi: P; shape: Shape }

const inside = (
  f: { x: number; y: number; w: number; d: number; turn?: number },
  x: number,
  y: number,
  pad: number,
) => {
  const c = Math.cos(f.turn ?? 0),
    s = Math.sin(f.turn ?? 0),
    dx = x - f.x,
    dy = y - f.y
  return Math.abs(dx * c + dy * s) < f.w / 2 + pad && Math.abs(dy * c - dx * s) < f.d / 2 + pad
}

const some = <T>(v: T[]) => (v.length ? v : undefined)

export class Frame {
  pieces: Piece[] = []
  solids: Solid[] = []
  floors: Floor[] = []
  rooms: Room[] = []
  gaps: Gap[] = []
  nooks: Nook[] = []
  glows: Glow[] = []
  climbs: Climb[] = []
  flights: Flight[] = []
  ruin: (readonly [number, number, number, number])[] = []
  seed: number
  // これより下は刻まない。橋のように下が見える物だけ深くする。
  deep = -0.62
  constructor(seed: number) {
    this.seed = seed
  }
  add(lo: P, hi: P, shape: Shape) {
    this.pieces.push({ lo, hi, shape })
    return this
  }
  solid(s: Solid) {
    if (
      !this.ruin.some(
        ([a, b, c, r]) => Math.hypot(s.x - a, s.y - b, Math.max(s.z0 - c, c - s.z1, 0)) < r,
      )
    )
      this.solids.push(s)
    return this
  }
  // 中心と全幅で書く当たり判定。
  block(
    x: number,
    y: number,
    w: number,
    d: number,
    z0: number,
    z1: number,
    o: Partial<Solid> = {},
  ) {
    return this.solid({ x, y, w, d, z0, z1, ...o })
  }
  floor(f: Floor) {
    this.floors.push(f)
    return this
  }

  room(name: string, r: Rect, z: number, tall: number, nooks = true) {
    this.rooms.push({
      name,
      x: (r.x0 + r.x1) / 2,
      y: (r.y0 + r.y1) / 2,
      w: r.x1 - r.x0,
      d: r.y1 - r.y0,
      z,
      tall,
    })
    if (nooks) this.furnish.push([name, r, z])
    return this
  }
  protected furnish: [string, Rect, number][] = []
  // 壁際に置き場を並べる。戸口、階段、柱、床のない所を避ける。
  protected settle() {
    for (const [name, r, z] of this.furnish) {
      const w = r.x1 - r.x0,
        d = r.y1 - r.y0
      const free = (x: number, y: number, pad: number) =>
        !this.gaps.some(
          (g) =>
            g.kind !== 'window' && Math.abs(g.z - z) < 0.6 && Math.hypot(g.x - x, g.y - y) < 1.35,
        ) &&
        !this.solids.some((s) => s.z0 < z + 1 && s.z1 > z + 0.2 && inside(s, x, y, pad)) &&
        !this.floors.some(
          (f) => f.rise && Math.abs(f.z - z) < Math.abs(f.rise) / 2 + 0.3 && inside(f, x, y, 0.75),
        ) &&
        (
          [
            [-1, -1],
            [1, -1],
            [-1, 1],
            [1, 1],
          ] as const
        ).every(([a, b]) =>
          this.floors.some(
            (f) => !f.rise && Math.abs(f.z - z) < 0.2 && inside(f, x + a * 0.3, y + b * 0.3, 0),
          ),
        )
      const line = (n: number, at: (k: number) => [number, number], turn: number) => {
        const count = Math.max(1, Math.floor(n / 1.3))
        for (let k = 0; k < count; k++) {
          const [x, y] = at((k + 0.5) / count)
          if (free(x, y, 0.3)) this.nooks.push({ x, y, z, turn, room: name })
        }
      }
      line(w, (k) => [r.x0 + w * k, r.y0 + 0.45], Math.PI / 2)
      line(w, (k) => [r.x0 + w * k, r.y1 - 0.45], -Math.PI / 2)
      line(d - 1.4, (k) => [r.x0 + 0.45, r.y0 + 0.7 + (d - 1.4) * k], 0)
      line(d - 1.4, (k) => [r.x1 - 0.45, r.y0 + 0.7 + (d - 1.4) * k], Math.PI)
      const x = (r.x0 + r.x1) / 2,
        y = (r.y0 + r.y1) / 2
      if (w > 2.6 && d > 2.6 && free(x, y, 0.8))
        this.nooks.push({ x, y, z, turn: 0, room: name, use: 'middle' })
    }
  }
  protected form(): { form: Form; lo: P; hi: P } {
    const { pieces, ruin, seed } = this,
      pad = 0.64
    const low = ([0, 1, 2] as const).map((q) => Math.min(...pieces.map((p) => p.lo[q]))),
      high = ([0, 1, 2] as const).map((q) => Math.max(...pieces.map((p) => p.hi[q])))
    low[2] = Math.max(low[2]!, this.deep)
    // 1 m の升ごとに、近くの物だけを調べる。
    const ox = Math.floor(low[0]! - 1),
      oy = Math.floor(low[1]! - 1),
      oz = Math.floor(low[2] - 1),
      nx = Math.ceil(high[0]! + 1) - ox,
      ny = Math.ceil(high[1]! + 1) - oy,
      nz = Math.ceil(high[2]! + 1) - oz
    const cells: Shape[][] = Array.from({ length: nx * ny * nz }, () => [])
    for (const p of pieces)
      for (
        let k = Math.max(0, Math.floor(p.lo[2] - pad) - oz);
        k <= Math.min(nz - 1, Math.floor(p.hi[2] + pad) - oz);
        k++
      )
        for (
          let j = Math.max(0, Math.floor(p.lo[1] - pad) - oy);
          j <= Math.min(ny - 1, Math.floor(p.hi[1] + pad) - oy);
          j++
        )
          for (
            let i = Math.max(0, Math.floor(p.lo[0] - pad) - ox);
            i <= Math.min(nx - 1, Math.floor(p.hi[0] + pad) - ox);
            i++
          )
            cells[i + (j + k * ny) * nx]!.push(p.shape)
    return {
      lo: [low[0]!, low[1]!, low[2]],
      hi: [high[0]!, high[1]!, high[2]!],
      form: wrap((x, y, z) => {
        const i = Math.floor(x) - ox,
          j = Math.floor(y) - oy,
          k = Math.floor(z) - oz
        if (i < 0 || j < 0 || k < 0 || i >= nx || j >= ny || k >= nz) return
        const list = cells[i + (j + k * ny) * nx]!
        if (!list.length) return
        let lost = 1e9
        for (const [a, b, c, r] of ruin) {
          const d = Math.hypot(x - a, y - b, z - c) - r
          if (d < 1.2)
            lost = Math.min(lost, d - (cloud(x * 1.6 + seed, y * 1.6, z * 1.6) - 0.5) * 1.5)
        }
        lose(lost)
        for (const f of list) f(x, y, z)
      }),
    }
  }
  part(growth: Growth = {}, rest: Partial<Part> = {}): Part {
    this.settle()
    const { form, lo, hi } = this.form()
    // 部屋の中には苔を生やさない。
    const shelter = (x: number, y: number, z: number) =>
      this.rooms.some(
        (r) =>
          Math.abs(x - r.x) < r.w / 2 + 0.12 &&
          Math.abs(y - r.y) < r.d / 2 + 0.12 &&
          z > r.z - 0.1 &&
          z < r.z + r.tall,
      )
    const own = {
      solids: some(this.solids),
      floors: some(this.floors),
      rooms: some(this.rooms),
      gaps: some(this.gaps),
      nooks: some(this.nooks),
      glows: some(this.glows),
      climbs: some(this.climbs),
    }
    return {
      lo,
      hi,
      form,
      slack: 0.12,
      ...(Object.fromEntries(Object.entries(own).filter(([, v]) => v)) as Partial<Part>),
      ...rest,
      growth: { moss: 0.3, seed: this.seed, ...(this.rooms.length ? { shelter } : {}), ...growth },
    }
  }
}
