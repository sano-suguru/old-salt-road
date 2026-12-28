import type { Nook } from '../../art/part.ts'
import { rng, type Rng } from '../../core/rng.ts'
import { partOf, type House, type Item, type Post, type Site } from '../site.ts'

// 部屋の家具と持ち物。壁に背を付け、戸口、階段、ほかの家具と重ならない所へ置く。
type Fit = {
  // 置き場の名。空の文字なら、調べられない飾りにする。
  called?: string
  table?: string
  fixed?: readonly string[]
  lock?: string
  lit?: boolean
  // 上に載せる物。
  top?: readonly string[]
  // 読める書き置き。家具の上に紙を置く。
  note?: string
  // 部屋の中央に置く。
  middle?: boolean
  // 床からの高さ。壁に掛ける物に使う。
  up?: number
  turn?: number
  // 建物の中央から測った決まった位置。
  at?: readonly [number, number]
  when?: string
}
export type Fits = readonly (string | readonly [string, Fit])[]
export type Rooms = Readonly<Record<string, Fits>>

// 中を調べられる家具の、名と引く表。
const holds: Readonly<Record<string, readonly [string, string]>> = {
  chest: ['衣装箱', 'chest'],
  wardrobe: ['衣装棚', 'chest'],
  cupboard: ['食器棚', 'kitchen'],
  cupboardOpen: ['食器棚', 'kitchen'],
  shelf: ['棚', 'shelf'],
  barrel: ['樽', 'barrel'],
  crate: ['木箱', 'crate'],
  crateOpen: ['木箱', 'crate'],
  sacks: ['袋の山', 'larder'],
  sack: ['袋', 'kitchen'],
  basket: ['籠', 'kitchen'],
  desk: ['書き物机', 'shelf'],
  herbShelf: ['薬棚', 'physic'],
  weaponRack: ['武器掛け', 'soldier'],
  workbench: ['作業台', 'tools'],
}
const hung = new Set(['painting', 'sconce', 'lanternHook', 'mirror', 'curtain', 'bellSmall'])
const flat = new Set(['rug', 'puddleRug', 'stainA', 'stainB', 'stainC', 'stainD'])
const berths: Readonly<Record<string, string>> = {
  bed: '寝台',
  bedRich: '寝台',
  cot: '寝床',
  straw: '藁の寝床',
}
const berth = (part: string): Partial<Post> => ({
  reach: 1.9,
  data: { high: partOf(part).solids?.[0]?.z1 ?? 0.1 },
})
// 部屋の外や洞穴にじかに置いた寝床でも、眠れるようにする。
export function bunks(s: Site) {
  for (const it of s.items) {
    const name = berths[it.part]
    if (
      name &&
      !s.posts.some(
        (p) => p.use === 'bed' && p.layer === it.layer && Math.hypot(p.x - it.x, p.y - it.y) < 0.1,
      )
    )
      s.post(`${it.id}`, 'bed', name, it, {
        turn: it.turn,
        ...berth(it.part),
        ...(it.when ? { when: it.when } : {}),
      })
  }
}
const posts: Readonly<Record<string, readonly [string, string]>> = {
  hearth: ['hearth', '炉'],
  stove: ['hearth', 'かまど'],
  workbench: ['bench', '作業台'],
  forge: ['forge', '炉'],
  wardrobe: ['hide', '衣装棚'],
}
type Spot = { name: string; o: Fit; x: number; y: number; turn: number }
type Rect = { x: number; y: number; w: number; d: number }
const apart = (a: Rect, b: Rect, gap: number) =>
  Math.abs(a.x - b.x) > (a.w + b.w) / 2 + gap || Math.abs(a.y - b.y) > (a.d + b.d) / 2 + gap

// 部屋を unit の升に分け、体の幅 body で立つと rects に当たる升に印を付ける。
type Grid = { x: number; y: number; w: number; d: number; unit: number }
const gridOf = (room: Rect, unit: number): Grid => ({
  x: room.x - room.w / 2,
  y: room.y - room.d / 2,
  w: Math.floor(room.w / unit),
  d: Math.floor(room.d / unit),
  unit,
})
function blocked(g: Grid, rects: readonly Rect[], body: number) {
  const out = new Uint8Array(g.w * g.d)
  for (const r of rects) {
    const rx = (r.w + body) / 2,
      ry = (r.d + body) / 2,
      i1 = Math.min(g.w - 1, Math.ceil((r.x + rx - g.x) / g.unit)),
      j0 = Math.max(0, Math.floor((r.y - ry - g.y) / g.unit) - 1),
      j1 = Math.min(g.d - 1, Math.ceil((r.y + ry - g.y) / g.unit))
    for (let i = Math.max(0, Math.floor((r.x - rx - g.x) / g.unit) - 1); i <= i1; i++) {
      if (Math.abs(r.x - (g.x + (i + 0.5) * g.unit)) > rx) continue
      for (let j = j0; j <= j1; j++)
        if (Math.abs(r.y - (g.y + (j + 0.5) * g.unit)) <= ry) out[j * g.w + i] = 1
    }
  }
  return out
}
// 印のない升を start から塗り広げ、つながった升を返す。
function flood(g: Grid, mark: Uint8Array, start: number) {
  const area = [start]
  mark[start] = 1
  const add = (k: number) => {
    if (mark[k] !== 0) return
    mark[k] = 1
    area.push(k)
  }
  for (const k of area) {
    const i = k % g.w
    if (i < g.w - 1) add(k + 1)
    if (i > 0) add(k - 1)
    add(k + g.w)
    add(k - g.w)
  }
  return area
}

class Furnisher {
  private s: Site
  private r: Rng
  private house: House
  private id: string
  // 建物の座標で、置いた家具が占める所。
  private taken: (Rect & { z: number })[] = []
  private count = new Map<string, number>()
  constructor(s: Site, id: string, house: House) {
    this.s = s
    this.id = id
    this.house = house
    this.r = rng(s.seed, `${s.region}/inside/${id}`)
    // 傷んだ床には何も載せない。
    for (const f of partOf(house.item.part).floors ?? [])
      if (f.weak) this.taken.push({ x: f.x, y: f.y, w: f.w, d: f.d, z: f.z })
  }
  private world(x: number, y: number) {
    const { item } = this.house,
      c = Math.cos(item.turn),
      n = Math.sin(item.turn)
    return { x: item.x + x * c - y * n, y: item.y + x * n + y * c }
  }
  private local(x: number, y: number) {
    const { item } = this.house,
      c = Math.cos(item.turn),
      n = Math.sin(item.turn),
      dx = x - item.x,
      dy = y - item.y
    return { x: dx * c + dy * n, y: dy * c - dx * n }
  }
  rooms(plan: Rooms) {
    for (const [room, fits] of Object.entries(plan)) this.fill(room, fits)
    return this
  }
  fill(room: string, fits: Fits) {
    // 同じ名の部屋は「客室#2」のように順番で指す。
    const [kind, nth] = room.split('#'),
      spec = this.house.rooms.filter((v) => v.name === kind)[+(nth ?? 1) - 1]
    if (!spec) throw Error(`部屋がありません: ${this.id} ${room}`)
    // 並べ方を何度か試し、いちばん多く置けたものを使う。
    const was = this.taken
    let best: { spots: Spot[]; left: string[]; taken: typeof was; bad: number } | undefined
    for (let k = 0; k < 60 && best?.bad !== 0; k++) {
      this.taken = [...was]
      const spots: Spot[] = [],
        left: string[] = []
      for (const f of fits) {
        const [name, o] = typeof f === 'string' ? ([f, {}] as const) : f
        const spot = this.fit(spec, name, o, k >= 30)
        if (spot) spots.push(spot)
        else left.push(`${this.id}/${room}/${name}`)
      }
      // 戸口と階段と家具の前を行き来できない並べ方は、置けない物があるのと同じに扱う。
      const bad = left.length + this.cramped(spec, was.length) * 3
      if (!best || bad < best.bad) best = { spots, left, taken: this.taken, bad }
    }
    this.taken = best!.taken
    this.s.unfit.push(...best!.left)
    for (const p of best!.spots) {
      const w = this.world(p.x, p.y)
      this.set(spec, p.name, p.o, w.x, w.y, p.turn)
    }
    return this
  }
  private fit(
    room: House['rooms'][number],
    name: string,
    o: Fit,
    loose: boolean,
  ): Spot | undefined {
    const part = partOf(name),
      wide = part.hi[0] - part.lo[0],
      deep = part.hi[1] - part.lo[1],
      back = part.lo[1],
      base = room.z - this.house.item.z
    const lay = (x: number, y: number, turn: number): Spot => ({ name, o, x, y, turn })
    if (o.at) {
      const turn = o.turn ?? 0,
        across = Math.abs(Math.cos(turn)) > 0.5
      if (part.solids?.length && !hung.has(name))
        this.taken.push({
          x: o.at[0],
          y: o.at[1],
          w: (across ? wide : deep) - 0.1,
          d: (across ? deep : wide) - 0.1,
          z: base,
        })
      return lay(o.at[0], o.at[1], turn)
    }
    if (o.middle || flat.has(name)) {
      const x = room.x + (o.middle ? 0 : (this.r() - 0.5) * room.w * 0.4),
        y = room.y + (o.middle ? 0 : (this.r() - 0.5) * room.d * 0.4)
      const turned = room.d > room.w && wide > deep
      if (flat.has(name)) return lay(x, y, turned ? Math.PI / 2 : 0)
      const w = turned ? deep : wide,
        d = turned ? wide : deep
      for (const [dx, dy] of [
        [0, 0],
        [0.4, 0],
        [-0.4, 0],
        [0, 0.4],
        [0, -0.4],
        [0.7, 0.4],
        [-0.7, -0.4],
      ] as const) {
        const box = { x: x + dx, y: y + dy, w: w - 0.2, d: d - 0.2 }
        if (!this.clear(room, box, base, 0.55)) continue
        this.taken.push({ ...box, z: base })
        return lay(box.x, box.y, (o.turn ?? 0) + (turned ? Math.PI / 2 : 0))
      }
      return this.along(room, name, base, lay)
    }
    if (name === 'hearth') {
      const n = this.house.nooks.find((v) => v.use === 'hearth' && Math.abs(v.z - room.z) < 0.5)
      if (n) {
        const p = this.local(n.x, n.y)
        return lay(p.x, p.y, this.quarter(n) - Math.PI / 2)
      }
    }
    // 壁際の置き場を順に試す。奥行きの分だけ壁から離す。
    // 決まった置き場では通り道が残らない部屋では、loose で壁沿いのほかの空きも使う。
    const list = this.r.shuffle(
      loose && !hung.has(name)
        ? []
        : this.house.nooks.filter((n) => !n.use && n.room === room.name),
    )
    for (const side of name.startsWith('bed') || name === 'cot' || name === 'straw' ? [0, 1] : [0])
      for (const n of list) {
        const p = this.local(n.x, n.y),
          face = this.quarter(n),
          reach = (side ? wide / 2 : -back) + 0.05 - 0.42
        const turn = face - Math.PI / 2 + (side ? Math.PI / 2 : 0)
        const across = Math.abs(Math.cos(turn)) > 0.5
        const box = {
          x: p.x + Math.cos(face) * (reach + (side ? 0 : (deep / 2 + back) * 1)),
          y: p.y + Math.sin(face) * (reach + (side ? 0 : (deep / 2 + back) * 1)),
          w: (across ? wide : deep) - 0.08,
          d: (across ? deep : wide) - 0.08,
        }
        const high = hung.has(name)
        if (!high && !this.clear(room, box, base, 0.04)) continue
        if (!high) this.taken.push({ ...box, z: base })
        return lay(p.x + Math.cos(face) * reach, p.y + Math.sin(face) * reach, turn)
      }
    return this.along(room, name, base, lay)
  }
  // 決まった置き場が埋まっている時は、壁沿いの空きを探す。
  private along(
    room: House['rooms'][number],
    name: string,
    base: number,
    lay: (x: number, y: number, turn: number) => Spot,
  ) {
    if (hung.has(name)) return undefined
    const part = partOf(name),
      wide = part.hi[0] - part.lo[0],
      deep = part.hi[1] - part.lo[1],
      mid = (part.hi[1] + part.lo[1]) / 2
    const spots: { x: number; y: number; face: number }[] = []
    // face は部屋の中への向き。
    for (const inset of [0.03, 0.2])
      for (const face of this.r.shuffle([0, 1, 2, 3].map((k) => (k * Math.PI) / 2))) {
        const c = Math.round(Math.cos(face)),
          n = Math.round(Math.sin(face)),
          long = (c ? room.d : room.w) - wide,
          off = (c ? room.w : room.d) / 2 - deep / 2 - inset
        for (let k = 0; k <= Math.floor(long / 0.15); k++) {
          const t = -long / 2 + k * 0.15
          spots.push({
            x: room.x - c * off + (c ? 0 : t),
            y: room.y - n * off + (c ? t : 0),
            face,
          })
        }
      }
    for (const p of spots) {
      const across = Math.abs(Math.sin(p.face)) > 0.5
      const box = {
        x: p.x,
        y: p.y,
        w: (across ? wide : deep) - 0.06,
        d: (across ? deep : wide) - 0.06,
      }
      if (!this.clear(room, box, base, 0.03) || !this.roomy(room, box, base)) continue
      this.taken.push({ ...box, z: base })
      return lay(p.x - Math.cos(p.face) * mid, p.y - Math.sin(p.face) * mid, p.face - Math.PI / 2)
    }
    return undefined
  }
  // 置いた後も、部屋の戸口と家具の前を行き来できるか。
  private roomy(room: House['rooms'][number], b: Rect, base: number) {
    const g = gridOf(room, 0.15),
      shut = [...this.taken.filter((t) => Math.abs(t.z - base) < 1), b],
      mark = blocked(g, shut, 0.6)
    for (let k = 0; k < mark.length; k++) {
      const x = g.x + ((k % g.w) + 0.5) * g.unit,
        y = g.y + (Math.floor(k / g.w) + 0.5) * g.unit
      if (Math.abs(x - room.x) >= room.w / 2 - 0.25 || Math.abs(y - room.y) >= room.d / 2 - 0.25)
        mark[k] = 1
    }
    const start = mark.indexOf(0)
    let total = 0
    for (const m of mark) if (!m) total++
    if (start < 0 || total * g.unit * g.unit < 0.35) return false
    const reached = flood(g, mark, start).length
    // 角に残る小さな隙間は数えない。
    return total - reached < 8
  }
  // 部屋でいちばん広い空きから、届かない戸口、階段、家具の数。
  private cramped(room: House['rooms'][number], from: number) {
    const g = gridOf(room, 0.12),
      base = room.z - this.house.item.z,
      part = partOf(this.house.item.part),
      shut: Rect[] = [
        ...this.taken.filter((t) => Math.abs(t.z - base) < 1),
        ...(part.solids ?? []).filter((v) => v.z0 < base + 1.2 && v.z1 > base + 0.3 && !v.turn),
      ]
    const inner = (x: number, y: number) =>
      Math.abs(x - room.x) < room.w / 2 + 0.3 && Math.abs(y - room.y) < room.d / 2 + 0.3
    // 階段の口。下の階では、頭のつかえる低い所をくぐらずに、口の前へ出られるかを見る。
    const mouths: Rect[] = []
    for (const f of part.floors ?? []) {
      const rise = f.rise ?? 0,
        half = Math.abs(rise) / 2
      if (half < 0.5) continue
      const up = Math.abs(f.z + half - base) < 0.6
      if (!up && Math.abs(f.z - half - base) > 0.6) continue
      const c = Math.cos(f.turn ?? 0) * Math.sign(rise),
        n = Math.sin(f.turn ?? 0) * Math.sign(rise),
        out = (up ? 1 : -1) * (f.w / 2 + 0.35),
        // 口に近い一段目は、横からも踏み込める。
        head = Math.min(f.w, (f.w * 1.7) / (half * 2)),
        long = up ? f.w - 0.8 : head - 0.4,
        mid = up ? 0 : (long - f.w) / 2 + 0.4
      if (!inner(f.x + c * out, f.y + n * out)) continue
      mouths.push({ x: f.x + c * out, y: f.y + n * out, w: 0.3, d: 0.3 })
      const across = Math.abs(c) > 0.5
      shut.push({
        x: f.x + c * mid,
        y: f.y + n * mid,
        w: across ? long : f.d,
        d: across ? f.d : long,
      })
    }
    const mark = blocked(g, shut, 0.58)
    let main: number[] = []
    for (let k = 0; k < mark.length; k++) {
      if (mark[k]) continue
      const area = flood(g, mark, k)
      if (area.length > main.length) main = area
    }
    const near = (b: Rect, gap: number) =>
      main.some(
        (k) =>
          Math.abs(b.x - (g.x + ((k % g.w) + 0.5) * g.unit)) <= b.w / 2 + gap &&
          Math.abs(b.y - (g.y + (Math.floor(k / g.w) + 0.5) * g.unit)) <= b.d / 2 + gap,
      )
    let bad = 0
    for (const m of mouths) if (!near(m, 0.3)) bad++
    for (const v of [...(part.gaps ?? []), ...(part.ways ?? [])])
      if (v.kind !== 'window' && Math.abs(v.z - base) < 0.6 && inner(v.x, v.y))
        if (!near({ x: v.x, y: v.y, w: 0.3, d: 0.3 }, 0.5)) bad++
    for (const c of part.climbs ?? [])
      if (inner(c.x, c.y) && (Math.abs(c.z0 - base) < 0.6 || Math.abs(c.z1 - base) < 0.6))
        if (!near({ x: c.x, y: c.y, w: 0.3, d: 0.3 }, 0.7)) bad++
    for (const t of this.taken.slice(from)) if (!near(t, 0.55)) bad++
    return bad
  }
  // 建物から見た向き。
  private quarter = (n: Nook) => n.turn - this.house.item.turn
  // 部屋に収まり、戸口と階段と家具の間に人の通る幅が残るか。
  private clear(room: House['rooms'][number], b: Rect, base: number, gap: number) {
    if (
      Math.abs(b.x - room.x) + b.w / 2 > room.w / 2 + 0.05 ||
      Math.abs(b.y - room.y) + b.d / 2 > room.d / 2 + 0.05
    )
      return false
    for (const t of this.taken) if (Math.abs(t.z - base) < 1 && !apart(t, b, gap)) return false
    const part = partOf(this.house.item.part)
    if (!this.floored(b, base)) return false
    for (const g of [...(part.gaps ?? []), ...(part.ways ?? [])]) {
      if (g.kind === 'window' || Math.abs(g.z - base) > 0.6) continue
      const along = Math.abs(Math.sin(g.turn)) > 0.5
      const way = {
        x: g.x,
        y: g.y,
        w: along ? g.w + 0.1 : 2,
        d: along ? 2 : g.w + 0.1,
      }
      if (!apart(way, b, 0)) return false
    }
    for (const f of part.floors ?? []) {
      // 傾いた床は階段と分け、家具を置けるようにする。
      if (!f.rise || Math.abs(f.rise) < 1) continue
      const low = f.z - Math.abs(f.rise) / 2,
        high = f.z + Math.abs(f.rise) / 2
      if (base < low - 0.7 || base > high + 0.7) continue
      const across = Math.abs(Math.cos(f.turn ?? 0)) > 0.5
      if (
        !apart(
          {
            x: f.x,
            y: f.y,
            w: (across ? f.w : f.d) + (across ? 1.8 : 0.1),
            d: (across ? f.d : f.w) + (across ? 0.1 : 1.8),
          },
          b,
          0,
        )
      )
        return false
    }
    for (const c of part.climbs ?? [])
      if (!apart({ x: c.x, y: c.y, w: 1.3, d: 1.3 }, b, 0)) return false
    for (const v of part.solids ?? [])
      if (
        v.z0 < base + 1.2 &&
        v.z1 > base + 0.3 &&
        !v.turn &&
        !apart({ x: v.x, y: v.y, w: v.w, d: v.d }, b, -0.08)
      )
        return false
    return true
  }
  // 崩れて床のない所に掛からないか。四隅と中央の下を調べる。
  private floored(b: Rect, base: number) {
    const level = (partOf(this.house.item.part).floors ?? []).filter(
      (f) => !f.rise && Math.abs(f.z - base) < 0.3,
    )
    if (!level.length) return true
    return [
      [0, 0],
      [-0.4, -0.4],
      [0.4, -0.4],
      [-0.4, 0.4],
      [0.4, 0.4],
    ].every(([u, v]) =>
      level.some((f) => {
        const c = Math.cos(f.turn ?? 0),
          n = Math.sin(f.turn ?? 0),
          dx = b.x + b.w * u! - f.x,
          dy = b.y + b.d * v! - f.y
        return (
          Math.abs(dx * c + dy * n) <= f.w / 2 + 0.05 && Math.abs(dy * c - dx * n) <= f.d / 2 + 0.05
        )
      }),
    )
  }
  private set(
    room: House['rooms'][number],
    name: string,
    o: Fit,
    x: number,
    y: number,
    turn: number,
  ): Item {
    const { s } = this,
      n = (this.count.get(`${room.name}/${name}`) ?? 0) + 1,
      key = `${this.id}/${room.name}/${name}${n > 1 ? n : ''}`
    this.count.set(`${room.name}/${name}`, n)
    const up =
      o.up ??
      (name === 'painting' || name === 'mirror'
        ? partOf(name).hi[2] < 1.3
          ? 1.1
          : 0
        : flat.has(name)
          ? 0.02
          : 0)
    const item = s.put(name, x, y, {
      z: room.z + up,
      turn: turn + this.house.item.turn,
      layer: this.house.item.layer,
      lit: o.lit ?? false,
      ...(o.when ? { when: o.when } : {}),
    })
    const p = { layer: item.layer, x, y, z: room.z }
    const own = holds[name],
      when = o.when ? { when: o.when } : {}
    if (o.called !== '' && (own || o.table || o.fixed))
      s.store(key, o.called ?? own?.[0] ?? '入れ物', p, {
        ...((o.table ?? own?.[1]) ? { table: (o.table ?? own?.[1])! } : {}),
        ...(o.fixed ? { fixed: o.fixed } : {}),
        ...(o.lock ? { lock: o.lock } : {}),
        item,
      })
    const use = berths[name] ? (['bed', berths[name]] as const) : posts[name]
    if (use)
      s.post(key, use[0], use[1], p, {
        turn: item.turn,
        ...(use[0] === 'bed' ? berth(name) : {}),
        ...when,
      })
    const tops = partOf(name).nooks?.filter((v) => v.use === 'top') ?? []
    // 書見台のように紙を載せる所のない物は、開いてある本を読む。
    if (o.note) s.post(`${key}/note`, 'note', '書き置き', p, { data: { note: o.note }, ...when })
    const c = Math.cos(item.turn),
      q = Math.sin(item.turn)
    ;[...(o.note ? ['note'] : []), ...(o.top ?? [])].slice(0, tops.length).forEach((thing, i) => {
      const t = tops[i]!
      const tx = x + t.x * c - t.y * q,
        ty = y + t.x * q + t.y * c
      s.put(thing, tx, ty, {
        z: item.z + t.z,
        turn: this.r() * 6.28,
        layer: item.layer,
        lit: thing.startsWith('candle') && !!o.lit,
        ...when,
      })
    })
    return item
  }
}
export const furnish = (s: Site, id: string, house: House, plan: Rooms) =>
  new Furnisher(s, id, house).rooms(plan)
