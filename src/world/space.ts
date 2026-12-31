import { clamp, type Spot } from '../core/math.ts'
import { dry } from './land.ts'
import { deckHeight, inBox, type Box, type Deck, type Door, type Pos, type Site } from './site.ts'
import { soils, ways, type Soil } from './soil.ts'

// 当たり判定、床、見通し、経路。配置に、戸や荷車など今の状態を重ねて答える。
type Moving = { boxes: Box[]; decks?: Deck[] }
type Entry<T> = { order: number; shape: T }
type Cell = { boxes: Entry<Box>[]; decks: Entry<Deck>[] }
type Vault = {
  id: string
  layer: number
  a: { x: number; y: number; z: number }
  b: { x: number; y: number; z: number }
  // 通るための値。塞いであるほど高い。
  cost: () => number
}
// またいで登れる高さと、落ちずに降りられる高さ。
export const climbStep = 0.52
// これより急な斜面は、手をついて登り下りする。
export const bank = 0.65
// これより急な地面は崖で、登れない。島のどこへも、崖を登らずに行ける。
export const cliff = 1.5
export const slowed = (pitch: number) =>
  Math.abs(pitch) < bank ? 1 : clamp(1.4 - Math.abs(pitch) * 0.6, 0.4)
// 足を上げずに越えられる高さ。人より大きな体は、低い家具も跨ぐ。
const stride = (b: Box, r: number) => (r > 0.5 ? climbStep : (b.step ?? climbStep))
const reach = 0.5

export class Space {
  readonly site: Site
  // 壊されてなくなった物。
  readonly gone = new Set<number>()
  private moving = new Map<string, { order: number; keys: Set<number>; boxes: Box[] }>()
  private nextOrder = 0
  // 2 m の升から、動く物の当たり判定を引く。
  private cells = new Map<number, Cell>()
  // 地形や戸が変わるたびに増える番号。経路の覚え書きを捨てる目印。
  version = 0
  // 窓など、乗り越えて通る口。a と b は両側の足元。
  readonly vaults: Vault[] = []
  constructor(site: Site) {
    this.site = site
  }
  on(when: string) {
    return this.site.on(when)
  }
  alive(b: { item: number; when: string | undefined }) {
    return !this.gone.has(b.item) && (!b.when || this.on(b.when))
  }
  set(id: string, m: Moving | undefined) {
    const old = this.moving.get(id)
    if (old)
      for (const k of old.keys) {
        const cell = this.cells.get(k)!
        cell.boxes = cell.boxes.filter((b) => b.order !== old.order)
        cell.decks = cell.decks.filter((d) => d.order !== old.order)
        if (!cell.boxes.length && !cell.decks.length) this.cells.delete(k)
      }
    if (!m) {
      this.moving.delete(id)
      return
    }
    // 押し出す順と同じ高さの床の優先順は、更新後も最初に置いた順に保つ。
    const order = old?.order ?? this.nextOrder++,
      keys = new Set<number>()
    this.moving.set(id, { order, keys, boxes: m.boxes })
    const add = <T extends Box | Deck>(v: T, list: (cell: Cell) => Entry<T>[]) => {
      const w = Math.abs(v.c) * v.hw + Math.abs(v.s) * v.hd + reach,
        d = Math.abs(v.s) * v.hw + Math.abs(v.c) * v.hd + reach,
        entry = { order, shape: v }
      for (let i = Math.floor((v.x - w) / 2); i <= Math.floor((v.x + w) / 2); i++)
        for (let j = Math.floor((v.y - d) / 2); j <= Math.floor((v.y + d) / 2); j++) {
          const k = (v.layer * 1024 + i) * 1024 + j
          keys.add(k)
          let cell = this.cells.get(k)
          if (!cell) this.cells.set(k, (cell = { boxes: [], decks: [] }))
          const entries = list(cell)
          let at = entries.length
          while (at && entries[at - 1]!.order > order) at--
          entries.splice(at, 0, entry)
        }
    }
    for (const b of m.boxes) add(b, (c) => c.boxes)
    for (const d of m.decks ?? []) add(d, (c) => c.decks)
  }
  has(id: string) {
    return this.moving.has(id)
  }
  private near(layer: number, x: number, y: number) {
    return this.cells.get((layer * 1024 + Math.floor(x / 2)) * 1024 + Math.floor(y / 2))
  }
  ground(layer: number, x: number, y: number) {
    return this.site.ground(x, y, layer)
  }
  water(layer: number, x: number, y: number) {
    const { survey } = this.site
    return layer
      ? survey.caves[layer - 1]!.water(x, y, survey.land.levels)
      : survey.land.water(x, y)
  }
  // z から届くいちばん高い足場。
  stand(layer: number, x: number, y: number, z: number, step = climbStep): number {
    let best = this.ground(layer, x, y)
    const take = (d: Deck) => {
      if (!inBox(d, x, y, 0.02) || !this.alive(d)) return
      const h = deckHeight(d, x, y)
      if (h <= z + step && h > best) best = h
    }
    for (const d of this.site.decksAt(layer, x, y)) take(d)
    for (const d of this.near(layer, x, y)?.decks ?? []) take(d.shape)
    return best
  }
  // 足場の床。地面に立つ時は undefined。
  deck(layer: number, x: number, y: number, z: number): Deck | undefined {
    let best = this.ground(layer, x, y) + 0.05,
      pick: Deck | undefined
    const take = (d: Deck) => {
      if (!inBox(d, x, y, 0.02) || !this.alive(d)) return
      const h = deckHeight(d, x, y)
      if (h <= z + 0.3 && h > best) {
        best = h
        pick = d
      }
    }
    for (const d of this.site.decksAt(layer, x, y)) take(d)
    for (const d of this.near(layer, x, y)?.decks ?? []) take(d.shape)
    return pick
  }
  soil(layer: number, x: number, y: number): Soil {
    const { survey } = this.site
    return soils[layer ? survey.caves[layer - 1]!.soil(x, y) : survey.land.soil(x, y)]!
  }
  // 進む向きへ1 m進むと、地面が何 m 上がるか。床板の上では0とする。
  pitch(p: Pos, way: number): number {
    const c = Math.cos(way) * 0.25,
      s = Math.sin(way) * 0.25
    if (this.deck(p.layer, p.x, p.y, p.z)) return 0
    const rise = (k: number) => this.ground(p.layer, p.x + c * k, p.y + s * k)
    return (rise(1) - rise(-1)) * 2
  }
  // 地上の崖か。水に浸かる岸は、泳いで上がれるように除く。
  sheer(p: Pos): boolean {
    if (p.layer || this.water(0, p.x, p.y) - p.z > 0.25) return false
    return Math.hypot(this.pitch(p, 0), this.pitch(p, Math.PI / 2)) > cliff
  }
  // 足元の材。床板と地面で足音と速さを分ける。
  footing(p: Pos): { stuff: string; going: number; noise: number; cover: number; mark: number } {
    const d = this.deck(p.layer, p.x, p.y, p.z)
    if (d)
      return {
        stuff: d.stuff,
        going: 1.05,
        noise: d.stuff === 'wood' ? 1.2 : 1.1,
        cover: 0,
        mark: 0,
      }
    return ways[this.soil(p.layer, p.x, p.y)]
  }
  // 円柱を壁から押し出す。押されたかと、触れた箱を返す。
  readonly touched: Box[] = []
  push(
    p: { layer: number; x: number; y: number; z: number },
    r: number,
    tall: number,
    skip?: (b: Box) => boolean,
  ) {
    this.touched.length = 0
    let hit = false,
      moved = false
    const solve = (b: Box) => {
      if (b.ghost || b.z0 > p.z + tall || b.z1 < p.z + stride(b, r)) return
      const dx = p.x - b.x,
        dy = p.y - b.y,
        u = dx * b.c + dy * b.s,
        v = dy * b.c - dx * b.s
      if (Math.abs(u) >= b.hw + r || Math.abs(v) >= b.hd + r) return
      if (!this.alive(b) || skip?.(b)) return
      const nu = clamp(u, -b.hw, b.hw),
        nv = clamp(v, -b.hd, b.hd)
      let pu = u - nu,
        pv = v - nv
      const d = Math.hypot(pu, pv)
      if (d >= r) return
      if (d > 1e-6) {
        const k = (r - d) / d
        pu *= k
        pv *= k
      } else {
        // 中に入ってしまった時は、いちばん近い面から出す。
        const gu = b.hw + r - Math.abs(u),
          gv = b.hd + r - Math.abs(v)
        pu = gu < gv ? (u < 0 ? -gu : gu) : 0
        pv = gu < gv ? 0 : v < 0 ? -gv : gv
      }
      p.x += pu * b.c - pv * b.s
      p.y += pu * b.s + pv * b.c
      moved = hit = true
      if (!this.touched.includes(b)) this.touched.push(b)
    }
    for (let pass = 0; pass < 3; pass++) {
      moved = false
      for (let ox = -1; ox <= 1; ox += 2)
        for (let oy = -1; oy <= 1; oy += 2) {
          const qx = p.x + ox * r,
            qy = p.y + oy * r
          // 動く物の升（2 m）は固定物の升（4 m）を四分割している。
          if (ox > 0 && Math.floor(qx / 2) === Math.floor((p.x - r) / 2)) continue
          if (oy > 0 && Math.floor(qy / 2) === Math.floor((p.y - r) / 2)) continue
          // 押されて位置が変わるまでは、同じ升の壁を調べ直さなくてよい。
          if (
            moved ||
            skip ||
            ((ox < 0 || Math.floor(qx / 4) !== Math.floor((p.x - r) / 4)) &&
              (oy < 0 || Math.floor(qy / 4) !== Math.floor((p.y - r) / 4)))
          )
            for (const b of this.site.boxesAt(p.layer, qx, qy)) solve(b)
          const cell = this.near(p.layer, qx, qy)
          if (cell) for (const b of cell.boxes) solve(b.shape)
        }
      if (p.layer) {
        const cave = this.site.cave(p.layer)!
        const d = cave.open(p.x, p.y) + r + 0.12
        if (d > 0) {
          const e = 0.15,
            gx = cave.open(p.x + e, p.y) - cave.open(p.x - e, p.y),
            gy = cave.open(p.x, p.y + e) - cave.open(p.x, p.y - e),
            n = Math.hypot(gx, gy) || 1
          p.x -= (gx / n) * d
          p.y -= (gy / n) * d
          moved = hit = true
        }
      }
      if (!moved) break
    }
    return hit
  }
  // 空いているか。置く、降りる、現れる場所の確認に使う。
  free(layer: number, x: number, y: number, z: number, r: number, tall = 1.7) {
    return this.passage(layer, x, y, z, r, tall) === 1
  }
  // 0 は通れない、1 は空き、2 は戸や板を壊せば通れる。四隅が同じ升なら一度だけ調べる。
  passage(layer: number, x: number, y: number, z: number, r: number, tall = 1.7): 0 | 1 | 2 {
    if (layer && this.site.cave(layer)!.open(x, y) > -r - 0.1) return 0
    const bad = (b: Box) =>
      !b.ghost && b.z0 <= z + tall && b.z1 >= z + stride(b, r) && inBox(b, x, y, r) && this.alive(b)
    const x0 = x - r,
      x1 = x + r,
      y0 = y - r,
      y1 = y + r
    const across = Math.floor(x0 / 4) !== Math.floor(x1 / 4),
      down = Math.floor(y0 / 4) !== Math.floor(y1 / 4)
    if (
      this.site.boxesAt(layer, x0, y0).some(bad) ||
      (across && this.site.boxesAt(layer, x1, y0).some(bad)) ||
      (down && this.site.boxesAt(layer, x0, y1).some(bad)) ||
      (across && down && this.site.boxesAt(layer, x1, y1).some(bad))
    )
      return 0
    if (!this.moving.size) return 1
    let result: 1 | 2 = 1
    const nx = Math.floor(x0 / 2) === Math.floor(x1 / 2) ? 1 : 2,
      ny = Math.floor(y0 / 2) === Math.floor(y1 / 2) ? 1 : 2
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++) {
        const cell = this.near(layer, i ? x1 : x0, j ? y1 : y0)
        if (!cell) continue
        for (const { shape: b } of cell.boxes) {
          if (!bad(b)) continue
          // 壊せる物の奥に壊せない物があるかもしれない。
          if (b.item === -1) return 0
          result = 2
        }
      }
    return result
  }
  // 線分が最初に当たる所までの割合。1なら何にも当たらない。
  // sight は目で見る時、fly は矢や投げた物の時に使う。
  ray(
    layer: number,
    a: { x: number; y: number; z: number },
    b: { x: number; y: number; z: number },
    kind: 'sight' | 'fly' = 'sight',
    found?: { box?: Box },
  ): number {
    const dx = b.x - a.x,
      dy = b.y - a.y,
      dz = b.z - a.z,
      long = Math.hypot(dx, dy)
    let best = 1,
      t0 = 0,
      t1 = 1
    const seen = new Set<Box>()
    // 各軸で箱の内側にある区間を重ねる。箱ごとに三軸分の配列を作らない。
    const clip = (p: number, d: number, lo: number, hi: number) => {
      if (Math.abs(d) < 1e-9) return !(p < lo || p > hi)
      const q = (lo - p) / d,
        w = (hi - p) / d
      t0 = Math.max(t0, Math.min(q, w))
      t1 = Math.min(t1, Math.max(q, w))
      return !(t0 > t1)
    }
    const test = (o: Box) => {
      if (kind === 'sight' ? !o.look || o.open : o.open) return
      if (seen.has(o)) return
      seen.add(o)
      const px = a.x - o.x,
        py = a.y - o.y,
        u = px * o.c + py * o.s,
        v = py * o.c - px * o.s,
        du = dx * o.c + dy * o.s,
        dv = dy * o.c - dx * o.s
      t0 = 0
      t1 = best
      if (!clip(u, du, -o.hw, o.hw) || !clip(v, dv, -o.hd, o.hd) || !clip(a.z, dz, o.z0, o.z1))
        return
      if (t0 < best && this.alive(o)) {
        best = t0
        if (found) found.box = o
      }
    }
    // 同じ升の中では、静止物（4 m）と動く物（2 m）をそれぞれ一度だけ調べる。
    const n = Math.max(1, Math.ceil(long / 1))
    let fixedX = NaN,
      fixedY = NaN,
      lastX = NaN,
      lastY = NaN
    for (let i = 0; i <= n && i / n <= best + 1.5 / n; i++) {
      const x = a.x + (dx * i) / n,
        y = a.y + (dy * i) / n,
        sx = Math.floor(x / 4),
        sy = Math.floor(y / 4),
        ix = Math.floor(x / 2),
        iy = Math.floor(y / 2)
      if (sx !== fixedX || sy !== fixedY) {
        for (const o of this.site.boxesAt(layer, x, y)) test(o)
        fixedX = sx
        fixedY = sy
      }
      if (ix === lastX && iy === lastY) continue
      for (const o of this.near(layer, x, y)?.boxes ?? []) test(o.shape)
      lastX = ix
      lastY = iy
    }
    // 地形と岩壁。床や天井は、見下ろす時に足元の板が遮る。
    const cave = layer ? this.site.cave(layer)! : undefined
    const steps = Math.ceil((long * best) / 0.9)
    for (let i = 1; i < steps; i++) {
      const t = (i / steps) * best,
        x = a.x + dx * t,
        y = a.y + dy * t,
        z = a.z + dz * t
      if (cave ? cave.open(x, y) > 0.1 : this.site.survey.land.height(x, y) > z) {
        if (found) delete found.box
        return t
      }
    }
    // 床板の面をまたぐ所で止める。
    const cross = (d: Deck) => {
      const k = d.rise / (2 * d.hw),
        over = (x: number, y: number, z: number) =>
          z - d.z - k * ((x - d.x) * d.c + (y - d.y) * d.s),
        p = over(a.x, a.y, a.z),
        q = over(b.x, b.y, b.z)
      if (p * q >= 0 || Math.abs(p) < 0.005) return
      const t = p / (p - q)
      if (t >= best || !inBox(d, a.x + dx * t, a.y + dy * t) || !this.alive(d)) return
      best = t
      if (found) delete found.box
    }
    lastX = lastY = NaN
    for (let i = 0, to = best; i <= n && i / n <= to + 1 / n; i++) {
      const x = a.x + (dx * i) / n,
        y = a.y + (dy * i) / n,
        ix = Math.floor(x / 2),
        iy = Math.floor(y / 2)
      if (ix === lastX && iy === lastY) continue
      lastX = ix
      lastY = iy
      for (const d of this.site.decksAt(layer, x, y)) cross(d)
      for (const d of this.near(layer, x, y)?.decks ?? []) cross(d.shape)
    }
    return best
  }
  // a が、b の載っている床の下にいるか。
  beneath(a: Pos, b: Pos) {
    if (b.z < a.z + 0.5) return false
    return this.site.decksAt(a.layer, a.x, a.y).some((d) => {
      if (d.rise || !inBox(d, a.x, a.y) || !this.alive(d)) return false
      return d.z > a.z + 0.5 && d.z < b.z + 0.3
    })
  }
  // 手が届くか。壁や閉じた窓の向こうにある物には届かない。物そのものの囲みは数えない。
  touch(a: Pos, b: Pos) {
    if (this.beneath(a, b)) return false
    if (Math.hypot(a.x - b.x, a.y - b.y) < 0.5) return true
    const found: { box?: Box } = {},
      to = { x: b.x, y: b.y, z: Math.max(b.z, a.z) + 1.1 }
    if (this.ray(a.layer, { x: a.x, y: a.y, z: a.z + 1.3 }, to, 'fly', found) >= 0.97) return true
    const o = found.box
    // 井戸の屋根を支える柱のように細い物は、腕を回して避けられる。
    if (!o || Math.max(o.hw, o.hd) < 0.2) return true
    const dx = b.x - o.x,
      dy = b.y - o.y
    return (
      Math.abs(dx * o.c + dy * o.s) < o.hw + 0.02 && Math.abs(dy * o.c - dx * o.s) < o.hd + 0.02
    )
  }
  // 円に掛かる当たり判定を集める。
  within(layer: number, x: number, y: number, r: number, out: Box[], accept?: (b: Box) => boolean) {
    out.length = 0
    const seen = new Set<Box>()
    const take = (b: Box) => {
      // 遠くの戸や、高さの違う物を重複確認の表に入れない。
      if ((accept && !accept(b)) || !inBox(b, x, y, r) || seen.has(b)) return
      seen.add(b)
      if (this.alive(b)) out.push(b)
    }
    for (let i = Math.floor((x - r) / 4); i <= Math.floor((x + r) / 4); i++)
      for (let j = Math.floor((y - r) / 4); j <= Math.floor((y + r) / 4); j++)
        for (const b of this.site.boxesAt(layer, i * 4 + 2, j * 4 + 2)) take(b)
    for (const m of this.moving.values()) for (const b of m.boxes) if (b.layer === layer) take(b)
    return out
  }
  depth(p: Pos) {
    const w = this.water(p.layer, p.x, p.y)
    return w === dry ? 0 : Math.max(0, w - p.z)
  }
}
export type Path = Spot & { z: number }
export { type Door }
