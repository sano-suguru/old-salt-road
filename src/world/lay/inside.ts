import type { Nook } from '../../art/part.ts'
import { rng, type Rng } from '../../core/rng.ts'
import { partOf, type House, type Item, type Site } from '../site.ts'

// 部屋の家具と持ち物。壁に背を付け、戸口、階段、ほかの家具と重ならない所へ置く。
export type Fit = {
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
  chest: ['長持ち', 'chest'],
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
const posts: Readonly<Record<string, readonly [string, string]>> = {
  bed: ['bed', '寝台'],
  bedRich: ['bed', '寝台'],
  cot: ['bed', '寝床'],
  straw: ['bed', '藁の寝床'],
  hearth: ['hearth', '炉'],
  stove: ['hearth', 'かまど'],
  workbench: ['bench', '作業台'],
  forge: ['forge', '炉'],
  wardrobe: ['hide', '衣装棚'],
}
type Rect = { x: number; y: number; w: number; d: number }
const apart = (a: Rect, b: Rect, gap: number) =>
  Math.abs(a.x - b.x) > (a.w + b.w) / 2 + gap || Math.abs(a.y - b.y) > (a.d + b.d) / 2 + gap

export class Furnisher {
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
    const spec = this.house.rooms.find((v) => v.name === room)
    if (!spec) throw Error(`部屋がありません: ${this.id} ${room}`)
    for (const f of fits) {
      const [name, o] = typeof f === 'string' ? ([f, {}] as const) : f
      this.fit(spec, name, o)
    }
    return this
  }
  private fit(room: House['rooms'][number], name: string, o: Fit) {
    const part = partOf(name),
      wide = part.hi[0] - part.lo[0],
      deep = part.hi[1] - part.lo[1],
      back = part.lo[1],
      base = room.z - this.house.item.z
    const lay = (x: number, y: number, turn: number) => {
      const spot = this.world(x, y)
      return this.set(room, name, o, spot.x, spot.y, turn)
    }
    if (o.at) return lay(o.at[0], o.at[1], o.turn ?? 0)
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
      return undefined
    }
    if (name === 'hearth') {
      const n = this.house.nooks.find((v) => v.use === 'hearth' && Math.abs(v.z - room.z) < 0.5)
      if (n) {
        const p = this.local(n.x, n.y)
        return lay(p.x, p.y, this.quarter(n) - Math.PI / 2)
      }
    }
    // 壁際の置き場を順に試す。奥行きの分だけ壁から離す。
    const list = this.r.shuffle(this.house.nooks.filter((n) => !n.use && n.room === room.name))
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
    return undefined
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
    for (const g of part.gaps ?? []) {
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
      if (!f.rise) continue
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
    const use = posts[name]
    if (use) s.post(key, use[0], use[1], p, { turn: item.turn, ...when })
    const tops = partOf(name).nooks?.filter((v) => v.use === 'top') ?? []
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
      if (thing === 'note' && o.note)
        s.post(`${key}/note`, 'note', '書き置き', p, { data: { note: o.note }, ...when })
    })
    return item
  }
}
export const furnish = (s: Site, id: string, house: House, plan: Rooms) =>
  new Furnisher(s, id, house).rooms(plan)
