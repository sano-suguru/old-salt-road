import type { Pos } from './site.ts'
import { dry } from './land.ts'
import { climbStep, type Path, type Space } from './space.ts'

// 0.5 m の升の経路。戸と壊せる物は通れる代わりに遠回りより高い値を付ける。
export const unit = 0.5
type Node = {
  i: number
  j: number
  z: number
  g: number
  f: number
  from: Node | undefined
  x: number
  y: number
  // 升の中央からずれているか。
  off: boolean
  // 同じ位置へ先に着く、より安い経路が見つかった時のキャッシュの世代。
  superseded: number
}
export type Want = {
  // 体の太さと背の高さ。
  r: number
  tall: number
  // 梯子を登れるか、深い水へ入れるか、落ちられる高さ。
  climb?: boolean
  swim?: boolean
  // 深い水では、水面からこの深さに浮いて進む。
  float?: number
  drop?: number
  // 窓を越えられるか。
  vault?: boolean
  // 戸や板を壊して進む時の値。省くと通れない。
  break?: number
  // 避けたい所。灯りの中や、危ない床。
  cost?: (x: number, y: number, z: number) => number
  // 探す広さ（升の数）。
  most?: number
  // この距離まで近づけばよい。
  within?: number
}
// x と y は体を置ける位置。狭い戸口では、升の中央から少しずらす。
type Cell = {
  key: number
  next: Cell | undefined
  free: 0 | 1 | 2
  z: number
  x: number
  y: number
  off: boolean
  water: number
  sheer?: boolean
}
const shifts = [
  [0.16, 0],
  [-0.16, 0],
  [0, 0.16],
  [0, -0.16],
  [0.14, 0.14],
  [-0.14, 0.14],
  [0.14, -0.14],
  [-0.14, -0.14],
  // 斜めに置いた建物の狭い階段は、升の縁の近くを通る。
  [0.24, 0],
  [-0.24, 0],
  [0, 0.24],
  [0, -0.24],
] as const
// 升と高さを1つの数にまとめる。文字列より引くのが速い。
const id = (i: number, j: number, z: number) => (i * 4096 + j) * 1024 + Math.round(z / 0.4) + 256
export class Router {
  private space: Space
  private cache = new Map<number, Cell>()
  private cacheSize = 0
  private version = -1
  private generation = 0
  // 調べた升の数。1 tick に求める経路の量を、呼ぶ側で限るのに使う。
  spent = 0
  constructor(space: Space) {
    this.space = space
  }
  private stale() {
    return this.space.version !== this.version || this.cacheSize > 60000
  }
  // 升の足場と、体が入るか。2は壊せば通れる所。
  private cell(layer: number, i: number, j: number, from: number, w: Want): Cell {
    const { space } = this
    if (this.stale()) {
      this.generation++
      this.version = space.version
      this.cache.clear()
      this.cacheSize = 0
    }
    // 覚え書きが呼ぶ順番に左右されないように、高さを丸めてから調べる。
    const level = Math.round(from * 12),
      z = level / 12
    const k =
      (((layer * 4096 + i) * 4096 + j) * 2048 + level + 512) * 16 +
      Math.round((w.float ?? 0) * 3) * 2 +
      (w.r > 0.5 ? 1 : 0)
    // 升の位置を小さい整数で引き、高さや体格の異なる候補は元のキー全体で区別する。
    const column = Math.floor(k / (2048 * 16)),
      head = this.cache.get(column)
    for (let c = head; c; c = c.next) if (c.key === k) return c
    const x = (i + 0.5) * unit,
      y = (j + 0.5) * unit
    const water = space.water(layer, x, y)
    const surface = w.float === undefined || water === dry ? dry : water - w.float,
      h = Math.max(surface, space.stand(layer, x, y, z))
    const r = w.r > 0.5 ? w.r * 0.8 : 0.22
    const c: Cell = {
      key: k,
      next: head,
      free: space.passage(layer, x, y, h, r, w.tall),
      z: h,
      x,
      y,
      off: false,
      water,
    }
    if (!c.free)
      for (const [dx, dy] of shifts) {
        const q = Math.max(surface, space.stand(layer, x + dx, y + dy, z))
        c.free = space.passage(layer, x + dx, y + dy, q, r, w.tall)
        if (!c.free) continue
        Object.assign(c, { z: q, x: x + dx, y: y + dy, off: true })
        break
      }
    this.cache.set(column, c)
    this.cacheSize++
    return c
  }
  private sheer(c: Cell) {
    return (c.sheer ??= this.space.sheer({ layer: 0, x: c.x, y: c.y, z: c.z }))
  }
  find(a: Pos, b: Pos, w: Want): Path[] | undefined {
    if (a.layer !== b.layer) return undefined
    const { space } = this,
      most = w.most ?? 5000,
      within = w.within ?? 0.6,
      surface = w.float === undefined ? dry : space.water(a.layer, a.x, a.y)
    const start: Node = {
      i: Math.floor(a.x / unit),
      j: Math.floor(a.y / unit),
      z: surface === dry ? a.z : Math.max(a.z, surface - w.float!),
      g: 0,
      f: 0,
      from: undefined,
      x: a.x,
      y: a.y,
      // 物に触れている時は、離れる向きを選べるように確かめない。
      off: space.free(a.layer, a.x, a.y, a.z, w.r > 0.5 ? w.r * 0.8 : 0.22, w.tall),
      superseded: -1,
    }
    const seen = new Map<number, Node>(),
      heap: Node[] = [start]
    const left = (i: number, j: number, z: number) => {
      const dx = Math.abs((i + 0.5) * unit - b.x),
        dy = Math.abs((j + 0.5) * unit - b.y)
      return Math.max(dx, dy) + 0.41 * Math.min(dx, dy) + Math.abs(z - b.z) * 0.9
    }
    start.f = left(start.i, start.j, start.z)
    const origin = id(start.i, start.j, start.z)
    seen.set(0, start)
    let best = start,
      bestLeft = start.f,
      count = 0
    const climbs = w.climb
      ? space.site.climbs.filter(
          (c) =>
            c.layer === a.layer &&
            Math.abs(c.x - (a.x + b.x) / 2) < 30 + Math.abs(a.x - b.x) / 2 &&
            Math.abs(c.y - (a.y + b.y) / 2) < 30 + Math.abs(a.y - b.y) / 2,
        )
      : []
    const vaults = w.vault
      ? space.vaults.flatMap((v) =>
          v.layer === a.layer &&
          Math.hypot(v.a.x - b.x, v.a.y - b.y) < 24 &&
          (w.break !== undefined || v.cost() < 6)
            ? [
                { p: v.a, q: v.b, v },
                { p: v.b, q: v.a, v },
              ]
            : [],
        )
      : []
    while (heap.length && count++ < most) {
      const n = pop(heap)
      const l = left(n.i, n.j, n.z)
      if (l < bestLeft) {
        bestLeft = l
        best = n
      }
      if (
        l <= within + Math.abs(n.z - b.z) * 0.9 &&
        Math.abs(n.z - b.z) < (w.float === undefined ? 1 : 2.6)
      ) {
        best = n
        break
      }
      const visit = (i: number, j: number, from: number, cost: number, jump = false) => {
        let c = this.cell(a.layer, i, j, from, w),
          base = n.z
        // 急な階段では、途中の段を踏んでから次の升へ上がる。
        if (!jump && !(c.free === 1 && Math.abs(c.z - n.z) < 0.08)) {
          const half = space.stand(a.layer, (n.x + c.x) / 2, (n.y + c.y) / 2, n.z)
          if (half > n.z + 0.08) {
            const up = this.cell(a.layer, i, j, half, w)
            if (up.free && up.z >= half - 0.1) {
              c = up
              base = half
            }
          }
        }
        if (!c.free) return false
        if (c.free === 2 && w.break === undefined) return false
        if (!jump && (n.off || c.off) && !this.between(a.layer, n, c, w)) return false
        const rise = c.z - n.z
        if (!jump && (c.z - base > climbStep || rise < -(w.drop ?? 0.7))) return false
        if (!jump && rise > 0.12 && !a.layer && this.sheer(c)) return false
        const x = (i + 0.5) * unit,
          y = (j + 0.5) * unit
        const deep = c.water - c.z
        if (deep > 1.1 && !w.swim) return false
        let g =
          n.g +
          cost +
          (c.free === 2 ? w.break! : 0) +
          Math.max(0, deep) * 0.7 +
          Math.max(0, -rise - 0.7) * 2
        // 足がようやく届く段は、横から乗ろうとして踏み外しやすい。ほかに道がある時は避ける。
        if (!jump && c.z - base > climbStep - 0.08) g += 3
        if (w.cost) g += w.cost(x, y, c.z)
        const k = id(i, j, c.z) - origin
        const old = seen.get(k)
        if (old && old.g <= g) return true
        const node: Node = {
          i,
          j,
          x: c.x,
          y: c.y,
          z: c.z,
          off: c.off,
          g,
          // 目的地へ近い方を少し優先し、調べる升を減らす。
          f: g + left(i, j, c.z) * 1.25,
          from: n,
          superseded: -1,
        }
        // 丸めたキーが同じでも、段や障害物を避けた位置が違えば両方を調べる。
        // 同点は取り出す順が決まらないので、必ず先に出る経路だけを使う。
        if (
          old &&
          node.f < old.f &&
          old.i === i &&
          old.j === j &&
          old.x === c.x &&
          old.y === c.y &&
          old.z === c.z &&
          old.off === c.off
        )
          old.superseded = this.generation
        seen.set(k, node)
        add(heap, node)
        return true
      }
      // 古い候補も探索上限には数える。地形の再計算や追加費用がある時は省かない。
      if (n.superseded !== this.generation || w.cost || this.stale()) {
        const e = visit(n.i + 1, n.j, n.z, unit),
          o = visit(n.i - 1, n.j, n.z, unit),
          s = visit(n.i, n.j + 1, n.z, unit),
          u = visit(n.i, n.j - 1, n.z, unit)
        if (e && s) visit(n.i + 1, n.j + 1, n.z, unit * Math.SQRT2)
        if (e && u) visit(n.i + 1, n.j - 1, n.z, unit * Math.SQRT2)
        if (o && s) visit(n.i - 1, n.j + 1, n.z, unit * Math.SQRT2)
        if (o && u) visit(n.i - 1, n.j - 1, n.z, unit * Math.SQRT2)
      }
      const x = (n.i + 0.5) * unit,
        y = (n.j + 0.5) * unit
      for (const c of climbs) {
        if (Math.abs(c.x - x) > 1.1 || Math.hypot(c.x - x, c.y - y) > 1.1) continue
        const up = Math.abs(n.z - c.z0) < 0.8,
          down = Math.abs(n.z - c.z1) < 0.8
        if (!up && !down) continue
        const to = up ? 0.75 : -0.7,
          tz = up ? c.z1 : c.z0
        visit(
          Math.floor((c.x + Math.cos(c.turn) * to) / unit),
          Math.floor((c.y + Math.sin(c.turn) * to) / unit),
          tz + 0.1,
          4,
          true,
        )
      }
      for (const { p, q, v } of vaults)
        if (
          Math.abs(p.x - x) < 0.6 &&
          Math.abs(p.z - n.z) < 0.8 &&
          Math.hypot(p.x - x, p.y - y) < 0.6
        )
          visit(Math.floor(q.x / unit), Math.floor(q.y / unit), q.z + 0.2, v.cost(), true)
    }
    this.spent += count
    if (best === start) return undefined
    // 届かない時は、いちばん近づける所まで行く。
    const path: Path[] = []
    for (let n: Node | undefined = best; n?.from; n = n.from) path.push({ x: n.x, y: n.y, z: n.z })
    path.reverse()
    return this.straighten(a, path, w)
  }
  // 中央からずらした点どうしは離れるので、間の薄い柵を越えないかを確かめる。
  private between(layer: number, a: Path, b: Path, w: Want) {
    const { space } = this,
      r = w.r > 0.5 ? w.r * 0.8 : 0.22,
      n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 0.2)
    for (let i = 1; i < n; i++) {
      const x = a.x + ((b.x - a.x) * i) / n,
        y = a.y + ((b.y - a.y) * i) / n,
        z = space.stand(layer, x, y, Math.max(a.z, b.z))
      const free = space.passage(layer, x, y, z, r, w.tall)
      if (!free || (free === 2 && w.break === undefined)) return false
    }
    return true
  }
  // 見通せる区間の角を省く。
  private straighten(a: Pos, path: Path[], w: Want) {
    const out: Path[] = []
    let from: Path = a
    for (let i = 0; i < path.length;) {
      let k = Math.min(path.length - 1, i + 14)
      while (k > i && !this.clear(a.layer, from, path[k]!, w)) k--
      out.push(path[k]!)
      from = path[k]!
      i = k + 1
    }
    return out
  }
  clear(layer: number, a: Path, b: Path, w: Want) {
    const n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 0.3)
    let { z } = a,
      i0 = Math.floor(a.x / unit),
      j0 = Math.floor(a.y / unit)
    const drop = w.drop ?? 0.7
    const open = (i: number, j: number) => {
      const c = this.cell(layer, i, j, z, w)
      // 上りは、体の位置が少しずれても段に足が届く高さだけを通す。
      return c.free === 1 && !c.off && c.z >= z - drop && c.z <= z + climbStep - 0.12
        ? c
        : undefined
    }
    for (let k = 1; k <= n; k++) {
      const x = a.x + ((b.x - a.x) * k) / n,
        y = a.y + ((b.y - a.y) * k) / n,
        i = Math.floor(x / unit),
        j = Math.floor(y / unit)
      const c = open(i, j)
      if (!c) return false
      // 斜めに隣の升へ移る時は、角の両側も空いていることを確かめる。
      if (i !== i0 && j !== j0 && !(open(i, j0) && open(i0, j))) return false
      if (w.cost && w.cost(x, y, c.z) > 0.2) return false
      ;({ z } = c)
      i0 = i
      j0 = j
    }
    return Math.abs(z - b.z) < 0.6
  }
}
function add(h: Node[], n: Node) {
  let i = h.length
  h.push(n)
  while (i) {
    const p = (i - 1) >> 1
    if (h[p]!.f <= n.f) break
    h[i] = h[p]!
    i = p
  }
  h[i] = n
}
function pop(h: Node[]) {
  const top = h[0]!,
    last = h.pop()!
  if (h.length) {
    let i = 0
    for (;;) {
      let c = 2 * i + 1
      if (c >= h.length) break
      if (c + 1 < h.length && h[c + 1]!.f < h[c]!.f) c++
      if (h[c]!.f >= last.f) break
      h[i] = h[c]!
      i = c
    }
    h[i] = last
  }
  return top
}
