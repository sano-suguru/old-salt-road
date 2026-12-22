import { clearStains } from '../game/traces'
import { movePins } from '../game/pins'
import type { Game, House, Land, Pos, Prop } from '../game/model'

// 21、21A。地上は0〜6143、地下は階ごとの別配列に相当する負の範囲。
// 区画は参照だけを持ち、所有者・耐久・当たりは常駐する元の物を使う。
export const districtColumns = 96
const size = 32,
  rows = 64
const code = (x: number, y: number, floor: number) => (floor * rows + y) * districtColumns + x
export const district = (p: Pos) => code(Math.floor(p.x / size), Math.floor(p.y / size), p.floor)

function cover(
  floor: number,
  left: number,
  top: number,
  right: number,
  bottom: number,
  visit: (id: number) => void,
) {
  const x0 = Math.max(0, Math.floor(left / size)),
    x1 = Math.min(districtColumns - 1, Math.floor(right / size))
  const y0 = Math.max(0, Math.floor(top / size)),
    y1 = Math.min(rows - 1, Math.floor(bottom / size))
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) visit(code(x, y, floor))
}

type Way = { order: number; points: Pos[]; i: number; cart: boolean }
type Plan = { houses: House[]; ways: Way[] }
type Detail = Plan & { rooms: Map<number, House[]> }
type Atlas = {
  plan: Map<number, Plan>
  loaded: Map<number, Detail>
  order: Map<House, number>
  entrances: Prop[]
  exits: Map<string, Prop>
  coverage?: { player: number; first: number; last: number; portals: string }
  view?: { first: number; last: number; homes: House[] }
}
const maps = new WeakMap<Land, Atlas>()
const leadsTo = (a: Prop, b: Prop) => a.to?.floor === b.floor && a.to.x === b.x && a.to.y === b.y
function corner(p: Pos, r: number) {
  return code(Math.floor((p.x + r) / size), Math.floor((p.y + r) / size), p.floor)
}
function atlas(g: Game) {
  const cached = maps.get(g)
  if (cached && cached.order.size === g.houses.length) return cached
  const plan = new Map<number, Plan>()
  function parcel(id: number) {
    let part = plan.get(id)
    if (!part) {
      part = { houses: [], ways: [] }
      plan.set(id, part)
    }
    return part
  }
  const order = new Map<House, number>()
  for (const h of g.houses) {
    order.set(h, order.size)
    cover(h.floor, h.x - h.w / 2, h.y - h.h / 2, h.x + h.w / 2, h.y + h.h / 2, (id) =>
      parcel(id).houses.push(h),
    )
  }
  let index = 0
  for (const { points, cart } of g.roads) {
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1]!,
        b = points[i]!
      const way = { order: index++, points, i, cart }
      cover(
        a.floor,
        Math.min(a.x, b.x),
        Math.min(a.y, b.y),
        Math.max(a.x, b.x),
        Math.max(a.y, b.y),
        (id) => parcel(id).ways.push(way),
      )
    }
  }
  // 保存世界の対向する踊り場を一度だけIDで結ぶ。生成し直さない。
  const entrances = g.props.filter((b) => b.kind === 'stairs')
  const exits = new Map<string, Prop>()
  for (const a of entrances) {
    const exit = entrances.find((b) => a.floor !== b.floor && leadsTo(a, b) && leadsTo(b, a))
    if (exit) exits.set(a.id, exit)
  }
  const result: Atlas = { plan, loaded: new Map(), order, entrances, exits }
  maps.set(g, result)
  return result
}
export function exitFrom(g: Game, stair: Prop) {
  return atlas(g).exits.get(stair.id)
}

const roomKey = (x: number, y: number) => Math.floor(x / 4) + 1024 * Math.floor(y / 4)
function load(map: Atlas, id: number) {
  const { houses, ways } = map.plan.get(id) ?? { houses: [], ways: [] }
  // 室内判定は区画内の4m格子で絞る。境界をまたぐ家の参照は共用。
  const rooms = new Map<number, House[]>()
  for (const h of houses) {
    for (let x = Math.floor((h.x - h.w / 2) / 4); x <= (h.x + h.w / 2) / 4; x++)
      for (let y = Math.floor((h.y - h.h / 2) / 4); y <= (h.y + h.h / 2) / 4; y++) {
        const key = x + y * 1024
        const room = rooms.get(key)
        if (room) room.push(h)
        else rooms.set(key, [h])
      }
  }
  map.loaded.set(id, { houses, ways, rooms })
}
export function inside(g: Land, p: Pos) {
  // 描画しない間や未準備区画でも、同じ判定を同じ家の順で行う。
  const local = maps.get(g)?.loaded.get(district(p))
  const homes = local ? local.rooms.get(roomKey(p.x, p.y)) : g.houses
  return homes?.find(
    (h) => h.floor === p.floor && Math.abs(h.x - p.x) < h.w / 2 && Math.abs(h.y - p.y) < h.h / 2,
  )
}

// 描画・活動・進路の和に外周を一列足す。衝突の4m格子は破棄しない。
export function prepare(g: Game, eye: Pos, reach: number) {
  const map = atlas(g)
  // 64 mは区画幅の2倍。足元・視界端の区画と階段の先読みが不変なら、
  // 弾や突進のないフレームで全区画の和を取り直さない。
  const player = district(g.player),
    first = corner(eye, -reach),
    last = corner(eye, reach)
  const old = map.coverage
  const landings: Prop[] = []
  let portals = ''
  for (const a of map.entrances) {
    if (a.floor !== g.player.floor || (g.player.x - a.x) ** 2 + (g.player.y - a.y) ** 2 > 64)
      continue
    const goal = map.exits.get(a.id)
    if (goal) {
      portals += ',' + district(goal)
      landings.push(goal)
    }
  }
  if (!g.shots.length && !g.actors.some((a) => a.combat?.dash && a.hp > 0)) {
    if (
      old &&
      old.player === player &&
      old.first === first &&
      old.last === last &&
      old.portals === portals
    )
      return map.loaded
    map.coverage = { player, first, last, portals }
  } else delete map.coverage
  const needed = new Set<number>()
  const add = (id: number) => needed.add(id)
  function ahead(p: Pos, dx: number, dy: number, r: number) {
    const pad = r + size
    cover(
      p.floor,
      p.x + Math.min(0, dx) - pad,
      p.y + Math.min(0, dy) - pad,
      p.x + Math.max(0, dx) + pad,
      p.y + Math.max(0, dy) + pad,
      add,
    )
  }
  ahead(eye, 0, 0, reach)
  ahead(g.player, 0, 0, 64)
  for (const goal of landings) ahead(goal, 0, 0, 0)
  for (const s of g.shots) ahead(s, s.dx * s.range, s.dy * s.range, 0)
  for (const a of g.actors) {
    const d = a.combat?.dash
    if (d && a.hp > 0) ahead(a, d * Math.cos(a.angle), d * Math.sin(a.angle), 1)
  }
  for (const id of map.loaded.keys()) if (!needed.has(id)) map.loaded.delete(id)
  for (const id of needed) if (!map.loaded.has(id)) load(map, id)
  return map.loaded
}

export function buildings(g: Game, p: Pos, r: number) {
  const map = atlas(g),
    first = corner(p, -r),
    last = corner(p, r)
  if (!map.view || map.view.first !== first || map.view.last !== last) {
    const found = new Set<House>()
    cover(p.floor, p.x - r, p.y - r, p.x + r, p.y + r, (id) => {
      const part = map.loaded.get(id) ?? map.plan.get(id)
      if (part) for (const h of part.houses) found.add(h)
    })
    map.view = {
      first,
      last,
      homes: [...found].toSorted((a, b) => map.order.get(a)! - map.order.get(b)!),
    }
  }
  return map.view.homes.filter((h) => Math.hypot(h.x - p.x, h.y - p.y) < r)
}
export function roads(g: Game, x: number, y: number, r: number) {
  const map = atlas(g),
    found = new Set<Way>()
  cover(0, x - r, y - r, x + r, y + r, (id) => {
    const part = map.loaded.get(id) ?? map.plan.get(id)
    if (part) for (const way of part.ways) found.add(way)
  })
  return [...found].toSorted((a, b) => a.order - b.order)
}

// 経路・視線・登攀点の版は保存不要。破損した部材の全区画を同じ操作で更新する。
const versions = new WeakMap<Game, { revision: number; areas: Map<number, number> }>()
export function mapVersion(g: Game, p?: Pos) {
  const map = versions.get(g)
  return (p ? map?.areas.get(district(p)) : map?.revision) ?? 0
}
export function changed(g: Game, b: Prop) {
  clearStains(g, b)
  movePins(g, b)
  let map = versions.get(g)
  if (!map) {
    map = { revision: 0, areas: new Map() }
    versions.set(g, map)
  }
  const next = ++map.revision
  cover(b.floor, b.x - b.w / 2, b.y - b.h / 2, b.x + b.w / 2, b.y + b.h / 2, (id) => {
    map.areas.set(id, next)
  })
  for (const a of g.actors) {
    const c = a.combat
    if (!c || a.floor !== b.floor) continue
    // 視線検査の待ち順は保ち、遮蔽が変わった近くの候補だけ先頭から確認する。
    if (
      c.lookAfter !== undefined &&
      Math.hypot(
        Math.max(0, Math.abs(a.x - b.x) - b.w / 2),
        Math.max(0, Math.abs(a.y - b.y) - b.h / 2),
      ) <= 16
    )
      delete c.lookAfter
    if (!c.waypoint && c.replan === undefined) continue
    const p = c.waypoint ?? a,
      t = a.target ?? a.home
    // 最も大きな地上個体の胴が隣の区画をかすめる場合も含める。
    cover(
      a.floor,
      Math.min(a.x, p.x, t.x) - 0.8,
      Math.min(a.y, p.y, t.y) - 0.8,
      Math.max(a.x, p.x, t.x) + 0.8,
      Math.max(a.y, p.y, t.y) + 0.8,
      (id) => {
        if (map.areas.get(id) !== next) return
        delete c.waypoint
        delete c.replan
      },
    )
  }
}
