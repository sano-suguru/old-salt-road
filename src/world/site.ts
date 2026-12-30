import type { ClassId, FolkId } from '../sim/state.ts'
import type { Pack } from '../art/parts/index.ts'
import { packs } from '../art/parts/index.ts'
import type { Climb, Floor, Gap, Glow, Nook, Part, Room, Solid } from '../art/part.ts'
import { look, type Look } from '../art/tones.ts'
import { keysOf } from '../core/keys.ts'
import { clamp } from '../core/math.ts'
import { rng, type Rng } from '../core/rng.ts'
import type { Cave } from './cave.ts'
import type { Survey } from './survey.ts'

// 種から作る不動の配置。保存せず、毎回同じ物を作り直す。
// 位置は層（0は地上、1からは地下の空洞）と x、y、z で表す。階は同じ層の z で区別する。
export type Pos = { layer: number; x: number; y: number; z: number }
// 条件は旗の名で書く。前に ! を付けると否定、& でつなぐと全部を満たす時になる。
export const namesIn = (when: string) => when.split('&').map((w) => w.replace('!', ''))
// 毎 tick 何百回も確かめるので、読み解いた形を覚えておく。
const parsed = new Map<string, { name: string; want: boolean }[]>()
export function meets(when: string, has: (name: string) => boolean) {
  let terms = parsed.get(when)
  if (!terms)
    parsed.set(
      when,
      (terms = when.split('&').map((w) => ({ name: w.replace('!', ''), want: w[0] !== '!' }))),
    )
  for (const t of terms) if (has(t.name) !== t.want) return false
  return true
}
const both = (a?: string, b?: string) => (a && b && a !== b ? `${a}&${b}` : (a ?? b))
export type Item = Pos & {
  id: number
  part: string
  turn: number
  size: number
  look: number
  lit: boolean
  // 切り替わる物の名。その名の状態が有効な間だけ置く。
  when?: string
  // 建物。部屋の切り出しと、内と外の区別に使う。
  house?: House
}
export type House = {
  id: number
  item: Item
  name: string
  region: string
  rooms: Chamber[]
  // 使っていない置き場。
  nooks: (Nook & { taken?: boolean })[]
  doors: Door[]
  // 続けて建てた部品。中へ入ると、一つの建物としてまとめて切る。
  joined?: readonly House[]
}
export type Chamber = Room & { house: House; cx: number; cy: number }
export type Box = {
  layer: number
  x: number
  y: number
  c: number
  s: number
  hw: number
  hd: number
  z0: number
  z1: number
  look: boolean
  open: boolean
  stuff: NonNullable<Solid['stuff']>
  item: number
  when: string | undefined
  // 目は遮るが、体は通す。開きかけの戸に使う。
  ghost?: boolean
  // 跨げる高さ。段と基礎のほかの低い家具は、上に乗れないので避けて歩く。
  step?: number
}
// 重さで抜ける床と橋。split があれば、上の板を外すとひびが見える。
export type Frail = Pos & { id: string; turn: number; r: number; whole: Item; split?: Item }
export type Deck = {
  layer: number
  x: number
  y: number
  c: number
  s: number
  hw: number
  hd: number
  z: number
  rise: number
  stuff: string
  item: number
  when: string | undefined
}
export type Door = Pos & {
  id: string
  kind: 'door' | 'gate' | 'window' | 'hatch'
  // 蝶番から見た閉じた時の向き。外は turn + 90度。
  turn: number
  w: number
  h: number
  part: string
  open: boolean
  lock?: string
  // 内側からだけ開く閂。side は閂のある側（+1が外、-1が内）。
  bar?: 1 | -1
  hard: number
  house?: House
  when?: string
}
export type Store = Pos & {
  id: string
  name: string
  // 引く表の名と、必ず入れる物。
  table?: string
  fixed?: readonly string[]
  lock?: string
  item?: Item
  reach?: number
  when?: string
}
export type Seat = Pos & {
  id: string
  kind: string
  turn: number
  // 昼の暮らし。
  routine?: string
  rounds?: readonly { x: number; y: number }[]
  when?: string
  drops?: readonly string[]
  // 眠る、潜む、死体に紛れるなどの初めの様子。
  mood?: 'asleep' | 'hidden' | 'corpse' | 'fixed' | 'ceiling'
  // 同じ名の者が列を組む。
  band?: string
  look?: string
  // 点灯夫がつながれている灯りの旗。灯りの袋を切り取ると立つ。
  lamp?: string
  // その灯りの位置。
  fed?: { x: number; y: number }
  // 前に別の席で見た死者。同じ姿で、その席からここへ移る。
  same?: string
}
// 主人公が離れている間に変わる所。r より近くにいる間は変えない。
type Shift = Pos & {
  // 変わった後に立つ旗。
  id: string
  region: string
  r: number
  // 地域を初めて訪れてからの日数。who があれば、その住民が村で暮らした日数。
  days?: number
  who?: FolkId
  // 打った楔の本数。
  stakes?: number
  // 内側から板を打たれる窓と戸。
  boards?: readonly string[]
  when?: string
}
// 向いて使う物。炉、井戸、看板、楔など。
export type Post = Pos & {
  id: string
  use: string
  name: string
  turn?: number
  reach?: number
  // 周りのどこからでも触れる大きな物の半径。いる側の表面までで測る。
  girth?: number
  // 手を出せる向き。物から見た方角と、その左右へ開く角度。
  arc?: readonly [number, number]
  text?: string
  data?: Readonly<Record<string, unknown>>
  when?: string
}
export const textOf = (p: Post, key: string) => {
  const v = p.data?.[key]
  return typeof v === 'string' ? v : undefined
}
// 層か高さを移る口。短い暗転を挟む。
export type Passage = {
  id: string
  name: string
  // name が行動の言葉の時に、地図と文で使う場所の名前。
  place?: string
  a: Pos & { turn: number }
  b: Pos & { turn: number }
  lock?: string
  // 鉄で固めてあり、錠前破りの心得がないとこじ開けられない。
  stout?: boolean
  when?: string
  oneWay?: boolean
  // 案内を出す距離。口の奥まで歩いて入れる所は広く取る。
  reach?: number
  // 舟で回る時間。追っている者は、ついて来られない。
  hours?: number
  // 舟を降りてから、着く所まで歩く。
  walks?: boolean
  // このクラスだけが使い方を知っている。ほかのクラスには why を見せる。
  cls?: ClassId
  why?: string
}
type Zone = {
  id: string
  layer: number
  x: number
  y: number
  r: number
  name?: string
  when?: string
  // 遠くの大きな物を見せるために、画面を引く。
  wide?: boolean
}

export type Lay = Partial<{
  z: number
  // 地面からの高さ。
  up: number
  turn: number
  size: number
  look: Look
  lit: boolean
  layer: number
  when: string
}>
const index = new Map<string, { part: Part; pack: Pack }>()
for (const pack of keysOf(packs))
  for (const [name, part] of Object.entries(packs[pack])) index.set(name, { part, pack })
export const partOf = (name: string): Part => {
  const p = index.get(name)
  if (!p) throw Error(`部品がありません: ${name}`)
  return p.part
}
export const packOf = (name: string) => index.get(name)!.pack
export const known = (name: string) => index.has(name)

const step = 4
const key = (layer: number, i: number, j: number) => (layer * 1024 + i) * 1024 + j
function into<T>(
  map: Map<number, T[]>,
  layer: number,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  v: T,
) {
  for (let i = Math.floor(x0 / step); i <= Math.floor(x1 / step); i++)
    for (let j = Math.floor(y0 / step); j <= Math.floor(y1 / step); j++) {
      const k = key(layer, i, j),
        l = map.get(k)
      if (l) l.push(v)
      else map.set(k, [v])
    }
}
const none: readonly never[] = []

export class Site {
  readonly seed: number
  readonly survey: Survey
  readonly items: Item[] = []
  readonly houses: House[] = []
  // 場所が足りず、部屋に置けなかった家具。
  readonly unfit: string[] = []
  readonly frail: Frail[] = []
  readonly doors: Door[] = []
  readonly stores: Store[] = []
  readonly seats: Seat[] = []
  readonly posts: Post[] = []
  readonly passages: Passage[] = []
  readonly zones: Zone[] = []
  readonly shifts: Shift[] = []
  readonly glows: (Glow & { layer: number; item: number; when: string | undefined })[] = []
  readonly climbs: (Climb & { layer: number; when: string | undefined })[] = []
  readonly boxes = new Map<number, Box[]>()
  readonly decks: Map<number, Deck[]>
  private byCell = new Map<number, Item[]>()
  private roomCell = new Map<number, Chamber[]>()
  region = ''
  look: Look | undefined
  layer = 0
  // 配置の途中で、置く物すべてに付ける条件。
  private when: string | undefined
  // 旗の状態。遊びの側が差し替える。
  on: (when: string) => boolean = (w) => meets(w, () => false)
  constructor(seed: number, survey: Survey, decks = new Map<number, Deck[]>()) {
    this.decks = decks
    this.seed = seed
    this.survey = survey
  }
  random(purpose: string): Rng {
    return rng(this.seed, `${this.region}/${purpose}`)
  }
  cave(layer = this.layer): Cave | undefined {
    return this.survey.caves[layer - 1]
  }
  // 名のある地下に置く。
  under(id: string, lay: () => void) {
    const n = this.survey.caves.findIndex((c) => c.plan.id === id)
    if (n < 0) throw Error(`地下がありません: ${id}`)
    const { layer } = this
    this.layer = n + 1
    lay()
    this.layer = layer
  }
  // 旗が立っている間だけある物を置く。
  during(when: string, lay: () => void) {
    const { when: old } = this
    this.when = both(old, when)
    lay()
    this.when = old
  }
  // 離れている間に変わる所を決め、変わった後にある物を lay で置く。
  // 変わる前だけある物には、返した旗に ! を付けて使う。
  shift(
    id: string,
    x: number,
    y: number,
    o: Partial<Pick<Shift, 'days' | 'stakes' | 'boards' | 'r' | 'who'>>,
    lay?: () => void,
  ): string {
    const flag = `shift/${this.region}/${id}`
    this.shifts.push({
      ...this.at(x, y),
      r: 56,
      ...o,
      ...this.only(),
      id: flag,
      region: this.region,
    })
    if (lay) this.during(flag, lay)
    return flag
  }
  private only(own?: string) {
    const when = both(this.when, own)
    return when ? { when } : {}
  }
  shown(v: { when?: string | undefined }) {
    return !v.when || this.on(v.when)
  }
  ground(x: number, y: number, layer = this.layer) {
    return layer ? this.survey.caves[layer - 1]!.height(x, y) : this.survey.land.height(x, y)
  }
  at(x: number, y: number, up = 0): Pos {
    return { layer: this.layer, x, y, z: this.ground(x, y) + up }
  }
  put(name: string, x: number, y: number, o: Lay = {}): Item {
    const part = partOf(name),
      layer = o.layer ?? this.layer,
      turn = o.turn ?? 0,
      size = o.size ?? 1,
      when = both(this.when, o.when)
    const z = o.z ?? this.ground(x, y, layer) + (o.up ?? 0)
    const item: Item = {
      id: this.items.length,
      part: name,
      layer,
      x,
      y,
      z,
      turn,
      size,
      look: o.look ? look[o.look] : this.look ? look[this.look] : this.survey.lookAt(x, y),
      lit: o.lit ?? false,
      ...(when ? { when } : {}),
    }
    this.items.push(item)
    const c = Math.cos(turn),
      s = Math.sin(turn)
    const [ax, ay] = part.lo,
      [bx, by] = part.hi
    const box = around(ax, ay, bx, by, x, y, c * size, s * size)
    into(this.byCell, layer, ...box, item)
    for (const b of part.solids ?? none) this.solid(b, item, size)
    for (const f of part.floors ?? none)
      if (f.weak) this.rot(f, item)
      else this.deck(f, item, size)
    for (const g of part.glows ?? none)
      this.glows.push({
        ...g,
        x: x + (g.x * c - g.y * s) * size,
        y: y + (g.x * s + g.y * c) * size,
        z: z + g.z * size,
        layer,
        item: item.id,
        when,
      })
    for (const g of part.climbs ?? none) {
      const cx = x + (g.x * c - g.y * s) * size,
        cy = y + (g.x * s + g.y * c) * size,
        z1 = z + g.z1 * size
      // 岸や床に埋まった分は登らない。上まで埋まった物は、出入口に添えた飾りとして扱う。
      const z0 = Math.max(z + g.z0 * size, this.ground(cx, cy, layer))
      if (z1 - z0 > 0.5)
        this.climbs.push({ x: cx, y: cy, z0, z1, turn: g.turn + turn, layer, when })
    }
    return item
  }
  // 家の床の穴へ、傷んだ板をはめる。割れた板を下に重ね、上を外すとひびが現れる。
  private rot(f: Floor, item: Item) {
    const c = Math.cos(item.turn),
      s = Math.sin(item.turn),
      p = { x: item.x + f.x * c - f.y * s, y: item.y + f.x * s + f.y * c, z: item.z + f.z },
      o = { layer: item.layer, turn: item.turn, size: f.w / 1.6 }
    const whole = this.put('boardsRotten', p.x, p.y, { ...o, z: p.z }),
      split = this.put('boardsSplit', p.x, p.y, { ...o, z: p.z - 0.05 })
    this.frail.push({ id: `rot/${item.id}/${f.weak}`, ...p, ...o, r: f.w / 2, whole, split })
  }
  // 重い物に耐えられない橋。落ちた後の姿を同じ所に置く。
  span(id: string, x: number, y: number, o: Lay = {}) {
    const flag = `span/${this.region}/${id}`,
      whole = this.put('bridgeWood', x, y, { ...o, when: `!${flag}` })
    this.put('bridgeFallen', x, y, { ...o, when: flag })
    this.frail.push({
      id: flag,
      layer: whole.layer,
      x,
      y,
      z: whole.z + 0.4,
      turn: whole.turn,
      r: 3.4,
      whole,
    })
  }
  private solid(b: Solid, item: Item, size = 1) {
    const c = Math.cos(item.turn),
      s = Math.sin(item.turn),
      t = item.turn + (b.turn ?? 0)
    const box: Box = {
      layer: item.layer,
      x: item.x + (b.x * c - b.y * s) * size,
      y: item.y + (b.x * s + b.y * c) * size,
      c: Math.cos(t),
      s: Math.sin(t),
      hw: (b.w / 2) * size,
      hd: (b.d / 2) * size,
      z0: item.z + b.z0 * size,
      z1: item.z + b.z1 * size,
      look: b.look ?? b.z1 - b.z0 > 1.5,
      open: b.open ?? false,
      stuff: b.stuff ?? 'stone',
      item: item.id,
      when: item.when,
      ...(!item.house && b.z0 === 0 && b.z1 >= 0.35 && !partOf(item.part).floors?.length
        ? { step: 0.3 }
        : {}),
    }
    this.wall(box)
    return box
  }
  // 部品を伴わない当たり判定。
  wall(box: Box) {
    const wide = Math.abs(box.c) * box.hw + Math.abs(box.s) * box.hd,
      deep = Math.abs(box.s) * box.hw + Math.abs(box.c) * box.hd
    into(this.boxes, box.layer, box.x - wide, box.y - deep, box.x + wide, box.y + deep, box)
  }
  private deck(f: Floor, item: Item, size = 1) {
    const c = Math.cos(item.turn),
      s = Math.sin(item.turn),
      t = item.turn + (f.turn ?? 0)
    const d: Deck = {
      layer: item.layer,
      x: item.x + (f.x * c - f.y * s) * size,
      y: item.y + (f.x * s + f.y * c) * size,
      c: Math.cos(t),
      s: Math.sin(t),
      hw: (f.w / 2) * size,
      hd: (f.d / 2) * size,
      z: item.z + f.z * size,
      rise: (f.rise ?? 0) * size,
      stuff: f.stuff ?? 'wood',
      item: item.id,
      when: item.when,
    }
    const wide = Math.abs(d.c) * d.hw + Math.abs(d.s) * d.hd,
      deep = Math.abs(d.s) * d.hw + Math.abs(d.c) * d.hd
    into(this.decks, d.layer, d.x - wide, d.y - deep, d.x + wide, d.y + deep, d)
  }
  // 部屋と戸口を持つ部品。戸は穴の種類から決め、doors で個別に変える。
  house(
    name: string,
    called: string,
    x: number,
    y: number,
    o: Lay & {
      doors?: Readonly<Record<number, Partial<Door> | false>>
      leaf?: string
      shutter?: string | false
    } = {},
  ): House {
    const part = partOf(name),
      item = this.put(name, x, y, o)
    const c = Math.cos(item.turn),
      s = Math.sin(item.turn)
    const place = (px: number, py: number) => ({
      x: item.x + px * c - py * s,
      y: item.y + px * s + py * c,
    })
    const house: House = {
      id: item.id,
      item,
      name: called,
      region: this.region,
      rooms: [],
      nooks: [],
      doors: [],
    }
    item.house = house
    for (const r of part.rooms ?? none) {
      const p = place(r.x, r.y)
      const room: Chamber = { ...r, z: item.z + r.z, house, cx: p.x, cy: p.y }
      house.rooms.push(room)
      const w = (Math.abs(c) * r.w + Math.abs(s) * r.d) / 2,
        d = (Math.abs(s) * r.w + Math.abs(c) * r.d) / 2
      into(this.roomCell, item.layer, p.x - w, p.y - d, p.x + w, p.y + d, room)
    }
    for (const n of part.nooks ?? none)
      house.nooks.push({ ...n, ...place(n.x, n.y), z: item.z + n.z, turn: n.turn + item.turn })
    ;(part.gaps ?? none).forEach((g, i) => {
      const own = o.doors?.[i]
      if (own === false) return
      if (g.kind === 'window' && o.shutter === false) return
      const d = this.gap(g, item, `${item.id}.${i}`, o)
      Object.assign(d, own)
      d.house = house
      house.doors.push(d)
    })
    this.houses.push(house)
    return house
  }
  private gap(
    g: Gap,
    item: Item,
    id: string,
    o: { leaf?: string; shutter?: string | false },
  ): Door {
    const c = Math.cos(item.turn),
      s = Math.sin(item.turn),
      out = g.turn + item.turn,
      along = out - Math.PI / 2
    // 原点は蝶番。穴の中央から半幅だけずらす。
    const px = item.x + g.x * c - g.y * s - Math.cos(along) * (g.w / 2),
      py = item.y + g.x * s + g.y * c - Math.sin(along) * (g.w / 2)
    const d: Door = {
      id: `door/${id}`,
      kind: g.kind,
      layer: item.layer,
      x: px,
      y: py,
      z: item.z + g.z,
      turn: along,
      w: g.w,
      h: g.h,
      part:
        g.kind === 'window'
          ? o.shutter || 'shutter'
          : g.kind === 'gate'
            ? 'gate'
            : (o.leaf ?? 'door'),
      open: false,
      hard: g.kind === 'window' ? 30 : g.kind === 'gate' ? 160 : 60,
      ...(item.when ? { when: item.when } : {}),
    }
    this.doors.push(d)
    return d
  }
  // 建物に属さない戸。x と y は中央、out は外の向き。
  door(id: string, x: number, y: number, out: number, o: Partial<Door> = {}): Door {
    const w = o.w ?? 1,
      along = out - Math.PI / 2
    const d: Door = {
      kind: 'door',
      h: 2,
      part: 'door',
      open: false,
      hard: 60,
      ...this.at(x, y),
      ...o,
      ...this.only(o.when),
      id: `door/${this.region}/${id}`,
      w,
      x: x - Math.cos(along) * (w / 2),
      y: y - Math.sin(along) * (w / 2),
      turn: along,
    }
    this.doors.push(d)
    return d
  }
  // 空いている置き場を一つ選び、家具を置く。名前の一致する部屋だけから選ぶ。
  nook(house: House, room: string, use?: string, r?: Rng) {
    const list = house.nooks.filter(
      (n) => !n.taken && (room === '*' || n.room === room) && (n.use ?? '') === (use ?? ''),
    )
    if (!list.length) return undefined
    const n = r ? r.pick(list) : list[0]!
    n.taken = true
    return n
  }
  store(id: string, name: string, p: Pos, o: Partial<Store> = {}): Store {
    const s: Store = {
      id: `store/${this.region}/${id}`,
      name,
      layer: p.layer,
      x: p.x,
      y: p.y,
      z: p.z,
      ...o,
      ...this.only(o.when),
    }
    this.stores.push(s)
    return s
  }
  seat(id: string, kind: string, p: Pos & { turn?: number }, o: Partial<Seat> = {}): Seat {
    const s: Seat = {
      kind,
      layer: p.layer,
      x: p.x,
      y: p.y,
      z: p.z,
      turn: p.turn ?? 0,
      ...o,
      ...this.only(o.when),
      id: `foe/${this.region}/${id}`,
    }
    this.seats.push(s)
    return s
  }
  post(id: string, use: string, name: string, p: Pos, o: Partial<Post> = {}): Post {
    const s: Post = {
      layer: p.layer,
      x: p.x,
      y: p.y,
      z: p.z,
      ...o,
      ...this.only(o.when),
      id: `${use}/${this.region}/${id}`,
      use,
      name,
    }
    this.posts.push(s)
    return s
  }
  pass(
    id: string,
    name: string,
    a: Pos & { turn?: number },
    b: Pos & { turn?: number },
    o: Partial<Passage> = {},
  ) {
    const p: Passage = {
      ...o,
      ...this.only(o.when),
      id: `pass/${this.region}/${id}`,
      name,
      a: { layer: a.layer, x: a.x, y: a.y, z: a.z, turn: a.turn ?? 0 },
      b: { layer: b.layer, x: b.x, y: b.y, z: b.z, turn: b.turn ?? 0 },
    }
    this.passages.push(p)
    return p
  }
  zone(id: string, x: number, y: number, r: number, o: Partial<Zone> = {}) {
    const z: Zone = { layer: this.layer, x, y, r, ...o, ...this.only(o.when), id }
    this.zones.push(z)
    return z
  }

  // ここから下は、置いた物を調べる。
  itemsNear(layer: number, x0: number, y0: number, x1: number, y1: number, out: Set<Item>) {
    for (let i = Math.floor(x0 / step); i <= Math.floor(x1 / step); i++)
      for (let j = Math.floor(y0 / step); j <= Math.floor(y1 / step); j++)
        for (const v of this.byCell.get(key(layer, i, j)) ?? none) out.add(v)
    return out
  }
  boxesAt(layer: number, x: number, y: number): readonly Box[] {
    return this.boxes.get(key(layer, Math.floor(x / step), Math.floor(y / step))) ?? none
  }
  decksAt(layer: number, x: number, y: number): readonly Deck[] {
    return this.decks.get(key(layer, Math.floor(x / step), Math.floor(y / step))) ?? none
  }
  // 階段の上の方では上下の部屋の両方に入るので、頭の出ている上の階を選ぶ。
  room(p: Pos, pad = 0): Chamber | undefined {
    let best: Chamber | undefined
    for (const r of this.roomCell.get(
      key(p.layer, Math.floor(p.x / step), Math.floor(p.y / step)),
    ) ?? none) {
      if (!this.shown(r.house.item)) continue
      if (p.z < r.z - 0.6 || p.z > r.z + r.tall - 0.25) continue
      const { turn } = r.house.item,
        c = Math.cos(turn),
        s = Math.sin(turn),
        dx = p.x - r.cx,
        dy = p.y - r.cy
      if (Math.abs(dx * c + dy * s) < r.w / 2 + pad && Math.abs(dy * c - dx * s) < r.d / 2 + pad)
        if (!best || r.z > best.z) best = r
    }
    return best
  }
}
// 回した矩形を囲む範囲。
export function around(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  x: number,
  y: number,
  c: number,
  s: number,
): [number, number, number, number] {
  const cx = (ax + bx) / 2,
    cy = (ay + by) / 2,
    hw = (bx - ax) / 2,
    hd = (by - ay) / 2
  const ox = x + cx * c - cy * s,
    oy = y + cx * s + cy * c,
    w = Math.abs(c) * hw + Math.abs(s) * hd,
    d = Math.abs(s) * hw + Math.abs(c) * hd
  return [ox - w, oy - d, ox + w, oy + d]
}
export const inBox = (
  b: { x: number; y: number; c: number; s: number; hw: number; hd: number },
  x: number,
  y: number,
  pad = 0,
) => {
  const dx = x - b.x,
    dy = y - b.y
  return Math.abs(dx * b.c + dy * b.s) <= b.hw + pad && Math.abs(dy * b.c - dx * b.s) <= b.hd + pad
}
export const deckHeight = (d: Deck, x: number, y: number) =>
  d.rise ? d.z + d.rise * clamp(((x - d.x) * d.c + (y - d.y) * d.s) / (2 * d.hw), -0.5, 0.5) : d.z
// 主人公が現れる所。
export const landing = (site: Site, use = 'start'): Pos & { turn: number } => {
  const p = site.posts.find((v) => v.use === use)!
  return { layer: p.layer, x: p.x, y: p.y, z: p.z, turn: p.turn ?? 0 }
}
