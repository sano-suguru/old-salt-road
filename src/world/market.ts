import { scenes } from './trades'
import {
  distance,
  pos,
  type Land,
  type Pos,
  type Actor,
  type House,
  type Prop,
} from '../game/model'
import { at, centre } from './terrain'
import { addProp, blocked, inside, nearby, barrier } from './space'
import { toRoad, type Group } from './clusters'
import { line } from './line'
import { depthOf, fromLot, frontWidth, lotAngle, lotPoint, sideways, streetPoint } from './frontage'
import { lodging } from './shelter'
import { worldRoll } from './random'
import { yardVersion } from './version'
import { InvalidLayout, recordMove } from './alternative'

// 集落の街区とは別に、死者の仕事場とそこで途切れた作業を選ぶ。
const trades: Record<string, string[]> = {
  B: ['兵舎', '塔', '作業場', '門楼'],
  C: ['工房', '炉屋'],
  D: ['納屋', '粉屋', '詰所'],
  E: ['店', '倉庫', '門楼'],
  F: ['舟小屋', '渡守小屋'],
}
function trade(h: House) {
  switch (h.name) {
    case '兵舎':
    case '塔':
    case '門楼':
    case '詰所':
      return 'drill'
    case '工房':
    case '炉屋':
      return 'ore'
    case '粉屋':
    case '納屋':
      return 'grain'
    case '舟小屋':
    case '渡守小屋':
      return 'nets'
    case '店':
      return h.tavern ? 'cargo' : 'cloth'
    default:
      return 'cargo'
  }
}
type Yard = {
  h: House
  field: boolean
  center: Pos
  mark: Prop
  want: string
  // 家の正面を基準にした、この作業場の枠。空き地では中心だけがずれる。
  lot: House
  spots: Pos[]
  rank: number
}
const control = (g: Land, p: Pos) =>
  nearby(g, p, 0.8).some((b) =>
    ['door', 'stairs', 'bell', 'cart', 'boat', 'facility', 'sign'].includes(b.kind),
  )
function yard(
  g: Land,
  seed: number,
  h: House,
  lot: House,
  placeId: string,
  roads: ReturnType<typeof line>[],
  crowd: Actor[],
  local: Actor[],
): Yard | undefined {
  const regionId = h.id[0]!
  const center = pos(lot)
  const field = lot !== h
  const roll = (purpose: string, index = 0) =>
    worldRoll(seed, { version: yardVersion, regionId, placeId, purpose, index })
  const edge = frontWidth(h) / 2 + 1.25
  const job = trade(h)
  // 的を挟んで向かい合う稽古場と、同じ側に積み込む荷場では足取りが違う。
  const sites: [number, number][] = !field
    ? [
        [1.35, 5.65],
        [-edge, -0.3],
        [-1.7, 5.2],
        [edge, 1.6],
        [-edge, 2.35],
        [edge, -1],
        [3.9, 6.15],
        [-3.7, 5.6],
        [-0.95, 6.32],
      ]
    : job === 'drill'
      ? [
          [3.45, 0.55],
          [-3.45, -0.85],
          [3.65, -2.25],
          [-3.2, 2.1],
          [1.22, 4.5],
          [-4.74, -3.3],
          [4.85, 3.4],
          [-1.32, 3.25],
        ]
      : job === 'cargo' || job === 'grain'
        ? [
            [-1.85, 3.55],
            [-3.68, 2.16],
            [-3.85, -0.17],
            [1.65, -3.65],
            [3.65, -1.45],
            [4.27, 1.55],
            [1.75, 2.96],
            [-1.55, -3.5],
          ]
        : [
            [-3.3, 1.25],
            [2.65, 2.7],
            [3.5, -1.4],
            [-0.75, 4.24],
            [-2.7, -2.4],
            [0.74, -3.88],
            [4.91, 0.6],
            [-4.52, 3.6],
          ]
  const side = roll('wall') < 0.5 ? -1 : 1
  const p = field ? center : lotPoint(h, side * (frontWidth(h) / 2 - 1.15), depthOf(h) / 2 + 1)
  const turned = sideways(h)
  const busy = (q: Pos, r: number) => roads.some((way) => way.near(q, r))
  if (
    blocked(g, p, field ? 1.25 : 0.48) ||
    inside(g, p) ||
    busy(p, 9) ||
    control(g, p) ||
    local.some((a) => distance(p, a) < 1)
  )
    return undefined
  const mark: Prop = {
    ...p,
    id: 'yard-' + job + '-' + placeId + '-trace',
    name: scenes[job].name,
    kind: 'sign',
    hp: 1,
    w: turned ? (field ? 1.55 : 0.65) : field ? 2.4 : 1.22,
    h: turned ? (field ? 2.4 : 1.22) : field ? 1.55 : 0.65,
    house: h.id,
    angle: lotAngle(lot, 0, 1),
    items: [],
  }
  const outer = regionId === 'E' && distance(center, centre(regionId)) > 45
  const spots: Pos[] = []
  for (const [i, [dx, dy]] of sites.entries()) {
    const q = lotPoint(
      lot,
      side * (dx + 0.52 * (roll('along', i) - 0.5)),
      dy + 0.52 * (roll('across', i) - 0.5),
    )
    // 生成時に幹線の両軸を昼の視野へ入れない。入口から通りまでは正面を空ける。
    if (
      busy(q, 11) ||
      distance(q, p) < 1.15 ||
      distance(q, center) > 9 ||
      distance(q, center) < 3 ||
      local.some((a) => distance(a, q) < 1.25) ||
      spots.some((v) => distance(v, q) < 1.4) ||
      crowd.some((a) => distance(a, q) <= 28) ||
      inside(g, q) ||
      control(g, q) ||
      !toRoad(g, lot, q)
    )
      continue
    spots.push(q)
    if (spots.length === (outer ? 2 : 5)) break
  }
  if (spots.length < 2) return undefined
  const weight =
    (outer ? 0.15 : h.name === '兵舎' || h.name === '店' ? 2 : 1) * (h.history === 'intact' ? 1 : 2)
  return {
    h,
    field,
    mark,
    spots,
    center,
    lot,
    want: scenes[job].want,
    rank: -Math.log(1 - roll('trade')) / weight,
  }
}
function choose(g: Land, options: Yard[], total: number) {
  const picked: Yard[] = []
  let left = total
  for (const site of options.toSorted(
    (a, b) =>
      b.spots.length - a.spots.length ||
      a.rank - b.rank ||
      (a.mark.id < b.mark.id ? -1 : a.mark.id > b.mark.id ? 1 : 0),
  )) {
    if (left < 2) break
    if (picked.some((s) => s.h === site.h)) continue
    const open = site.spots.filter(
      (p) => !picked.some((s) => s.spots.some((q) => distance(p, q) <= 28)),
    )
    if (open.length < 2) continue
    const road = streetPoint(site.lot)
    const head = open.findIndex((a) => !barrier(g, a, road, 'sight'))
    if (head < 0 || !toRoad(g, site.lot, site.mark)) continue
    if (head) open.unshift(open.splice(head, 1)[0]!)

    const spots = open.slice(0, left)
    picked.push({ ...site, spots })
    left -= spots.length
  }
  return picked
}
function assign(g: Land, sites: Yard[], pool: Actor[], facilities: Group[]) {
  const groups = sites.map((s) => ({ center: pos(s.center), members: [] as Actor[] }))
  // まず各施設に一人。稽古場では元衛兵、選鉱場では這う死者を優先。
  for (let n = 0; n < 5; n++)
    for (const [i, site] of sites.entries()) {
      const p = site.spots[n]
      if (!p) continue
      const town = centre(site.h.id[0]!)
      const cost = (a: Actor) =>
        distance(a, p) +
        (n === 0 && a.name !== site.want ? 500 : 0) +
        (site.h.id.startsWith('E') && distance(a, town) <= 45 ? 225 : 0)
      const a = pool.reduce((best, v) => (cost(v) < cost(best) ? v : best))
      pool.splice(pool.indexOf(a), 1)
      const { across, depth } = fromLot(site.lot, p)
      // 一人か二人が道を向き、残りは用具か作業仲間の方を向く。
      const angle = (site.field ? n !== 1 && n !== 4 : n === 0 && depth > 4)
        ? Math.atan2(site.mark.y - p.y, site.mark.x - p.x)
        : lotAngle(site.lot, across * 0.87, 6)
      Object.assign(a, p, { home: pos(p), angle })
      groups[i]!.members.push(a)
    }
  facilities.push(...groups)
  for (const site of sites) addProp(g, site.mark)
}
// 予備の個体は元の足場を優先。群れと重なった場合や室内に入り込んだ場合だけ近くへ。
function restore(g: Land, a: Actor) {
  const free = (p: Pos) =>
    !inside(g, p) &&
    !blocked(g, p, 0.4) &&
    !control(g, p) &&
    distance(p, g.spawn) >= 20 &&
    !g.actors.some(
      (b) => !b.floor && a !== b && Math.abs(p.x - b.x) < 1.25 && distance(p, b) < 1.25,
    )
  if (free(a)) return
  for (let i = 1; i <= 240; i++) {
    const r = Math.sqrt(i) * 0.65
    const q = at(a.x + r * Math.cos(i * 2.4), a.y + r * Math.sin(i * 2.4))
    if (!free(q)) continue
    recordMove(g, '道端', a, q)
    Object.assign(a, q, { home: pos(q) })
    return
  }
  throw new InvalidLayout('予備の道端がない ' + a.id)
}
// 集落の井戸に、水をくむ順番を待つ死者を並べる。道を歩くだけでは気づかれない所へ列を伸ばす。
function queues(g: Land, seed: number, idle: Actor[], crowd: Actor[], facilities: Group[]) {
  const placed: Actor[] = []
  const roads = g.roads.filter((r) => r.cart).map((r) => line(r.points))
  const settled = g.actors.filter((a) => !a.floor && !idle.includes(a) && a.name !== '兎')
  for (const id of ['A', 'B', 'C', 'D', 'E', 'F']) {
    const pool = idle.filter((a) => a.id.startsWith(id + '-') && !a.combat?.prone)
    // 手の空いた死者で足りなければ、三人を残して作業場から移す。
    const sites = facilities.filter((q) => q.members[0]!.id.startsWith(id + '-'))
    const extra = sites.flatMap((q) => q.members.slice(3)).slice(0, Math.max(0, 4 - pool.length))
    pool.push(...extra)
    const busy = [...crowd, ...sites.flatMap((q) => q.members)].filter((a) => !pool.includes(a))
    const wells = g.props.filter(
      (b) => b.kind === 'well' && b.id.startsWith(id + '-') && distance(b, g.spawn) > 24,
    )
    for (const well of wells) {
      if (pool.length < 3) break
      const roll = (purpose: string, index = 0) =>
        worldRoll(seed, {
          version: yardVersion,
          regionId: id,
          placeId: well.id,
          purpose,
          index,
        })
      const first = Math.floor(roll('queue-way') * 16)
      let best: Pos[] = []
      for (let i = 0; i < 16 && best.length < 4; i++) {
        const way = ((first + i) * Math.PI) / 8
        const row: Pos[] = []
        for (let j = 0; j < 4; j++) {
          // 列は少しずつ曲がり、間も揃わない。
          const bend = way + (roll('queue-bend') - 0.5) * 0.09 * j
          const far = 1.75 + j * 1.45 + roll('queue-gap', j) * 0.2
          const p = at(well.x + Math.cos(bend) * far, well.y + Math.sin(bend) * far)
          if (
            blocked(g, p, 0.45) ||
            inside(g, p) ||
            control(g, p) ||
            barrier(g, p, well, 'look') ||
            roads.some((r) => r.near(p, 4.5)) ||
            busy.some((a) => distance(a, p) <= 18) ||
            settled.some(
              (a) => !pool.includes(a) && distance(a, p) < (a.id.includes('-dead') ? 1.4 : 14),
            )
          )
            break
          row.push(p)
        }
        if (row.length > best.length) best = row
      }
      if (best.length < 3) continue
      for (const p of best.slice(0, pool.length)) {
        const a = pool.reduce((near, v) => (distance(v, p) < distance(near, p) ? v : near))
        pool.splice(pool.indexOf(a), 1)
        Object.assign(a, p, {
          home: pos(p),
          angle: Math.atan2(well.y - p.y, well.x - p.x),
          habit: 'queue',
        })
        placed.push(a)
        for (const q of sites) q.members = q.members.filter((v) => v !== a)
      }
      break
    }
  }
  return placed
}
export function yards(g: Land, seed: number, streets: Actor[], groups: Group[]) {
  const facilities: Group[] = []
  const assigned = new Set(groups.flatMap((q) => q.members))
  const available = streets.filter((a) => !assigned.has(a))
  const protectedActors = g.actors.filter(
    (a) => !a.floor && !a.id.includes('-dead') && a.name !== '兎',
  )
  for (const [id, names] of Object.entries(trades)) {
    const pool = available.filter((a) => a.id.startsWith(id + '-') && !a.combat?.prone)
    if (pool.length < 2) continue
    const moving = new Set(pool)
    const town = centre(id)
    const avoid = g.actors.filter(
      (a) =>
        !a.floor && !moving.has(a) && Math.abs(a.x - town.x) < 115 && Math.abs(a.y - town.y) < 115,
    )
    const crowd = [...assigned].filter((a) => a.id.startsWith(id + '-'))
    const sites: Yard[] = []
    const ways = g.roads.map((r) => line(r.points))
    const roads = ways.filter((_, i) => g.roads[i]!.cart)
    for (const h of g.houses) {
      if (
        !h.id.startsWith(id + '-') ||
        !names.includes(h.name) ||
        distance(h, g.spawn) < 32 ||
        lodging.some(([, key]) => h.id === key) ||
        protectedActors.some((a) => distance(h, a) < 23)
      )
        continue
      const step = frontWidth(h) / 2 + 9.5
      // 家の前庭と、両隣と裏の空き地。空き地は表の通りか、裏の通りへ出られる所だけ。
      const anchors: [string, House][] = [[h.id, h]]
      for (const [key, across, depth] of [
        ['west', -step, 0],
        ['east', step, 0],
        ['back', 0, -depthOf(h) / 2 - 10],
      ] as const) {
        const spot = lotPoint(h, across, depth)
        const lot: House = { ...h, ...spot, w: 7, h: 7 }
        let reach = 0
        for (let d = 4; d <= 12 && !reach; d += 0.5)
          if (ways.some((way) => way.near(lotPoint(lot, 0, d), 0.5))) reach = d
        if (reach) anchors.push([h.id + '-' + key, { ...lot, reach }])
      }
      for (const [placeId, lot] of anchors) {
        if (
          lot !== h &&
          (distance(lot, town) > 98 ||
            distance(lot, g.spawn) < 32 ||
            protectedActors.some((a) => distance(lot, a) < 23) ||
            g.houses.some(
              (other) =>
                Math.abs(other.x - lot.x) < other.w / 2 + 5.5 &&
                Math.abs(other.y - lot.y) < other.h / 2 + 5.5,
            ))
        )
          continue
        const options = yard(
          g,
          seed,
          h,
          lot,
          placeId,
          roads,
          crowd.filter((a) => distance(lot, a) <= 37),
          avoid.filter((a) => Math.abs(a.x - lot.x) < 11 && Math.abs(a.y - lot.y) < 11),
        )
        if (options) sites.push(options)
      }
    }
    assign(g, choose(g, sites, pool.length), pool, facilities)
  }
  const working = new Set(facilities.flatMap((q) => q.members))
  const idle = available.filter((a) => !working.has(a))
  const moved = new Set([...working, ...queues(g, seed, idle, [...assigned], facilities)])
  for (const a of available) if (!moved.has(a) && (!a.combat?.prone || inside(g, a))) restore(g, a)
  return facilities
}
