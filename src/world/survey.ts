import { checkShelters } from './shelter'
import { InvalidLayout } from './alternative'
import design from '../../data/design.json' with { type: 'json' }
import { distance, region, type Land, type Pos, type Prop } from '../game/model'
import { at } from './terrain'
import { depthOf, fromLot, lotPoint } from './frontage'
import { cartRadius, barrier, blocked, nearby, gap, inside } from './space'

/** 操作できる床への歩行距離。0.5 m 格子上で斜めの両脇も通れる場合だけ結ぶ。 */
export function walkDistances(
  g: Land,
  from: Pos,
  goals: Pos[],
  radius: number,
  finish?: (p: Pos, metres: number) => boolean,
) {
  const n = Math.ceil(radius * 2),
    stride = 2 * n + 1,
    mid = n * stride + n
  const cost = new Float64Array(stride * stride).fill(Infinity)
  const open = [mid],
    visits = new Uint8Array(cost.length),
    floor = new Int8Array(cost.length)
  const point = (i: number) =>
    at(from.x + ((i % stride) - n) / 2, from.y + (Math.floor(i / stride) - n) / 2, from.floor)
  function free(i: number) {
    if (!floor[i]) floor[i] = blocked(g, point(i)) ? -1 : 1
    return floor[i] === 1
  }
  cost[mid] = 0
  const targets = goals.map((p) =>
    p.floor === from.floor
      ? mid + Math.round((p.y - from.y) * 2) * stride + Math.round((p.x - from.x) * 2)
      : -1,
  )
  let remaining = goals.length,
    done = !finish
  while (open.length && (remaining > 0 || !done)) {
    let best = 0
    for (let i = 1; i < open.length; i++) if (cost[open[i]!]! < cost[open[best]!]!) best = i
    const u = open[best]!
    open[best] = open[open.length - 1]!
    open.pop()
    visits[u] = 2
    if (targets.includes(u)) remaining--
    if (!done && finish) done = finish(point(u), cost[u]!)
    const x = u % stride,
      y = Math.floor(u / stride)
    for (let dx = -1; dx <= 1; dx++) {
      if (x + dx < 0 || x + dx >= stride) continue
      for (let dy = -1; dy <= 1; dy++) {
        if (y + dy < 0 || y + dy >= stride) continue
        const v = u + dx + dy * stride
        const d = cost[u]! + (dx && dy ? Math.SQRT1_2 : 0.5)
        if (visits[v] === 2 || d >= cost[v]! || d > radius || !free(v)) continue
        if (dx && dy && (!free(u + dx) || !free(u + dy * stride))) continue
        cost[v] = d
        if (!visits[v]) open.push(v)
        visits[v] = 1
      }
    }
  }
  return targets.map((i, k) =>
    distance(from, goals[k]!) > radius ? Infinity : (cost[i] ?? Infinity),
  )
}

// 生成中の地図で開けられる戸だけを一時的に開け、実際の衝突判定で調べる。
function withOpenDoors<T>(doors: Prop[], run: () => T) {
  const old = doors.map((p) => p.open)
  try {
    for (const p of doors) p.open = true
    return run()
  } finally {
    for (const [i, p] of doors.entries()) {
      const b = old[i]
      if (b === undefined) delete p.open
      else p.open = b
    }
  }
}

// 井戸と同じ探索で歩行距離の短い順に、素手で採れる位置を確定する。
// 採集物の中心は幹の中のこともあるため、操作範囲の格子から遮蔽を調べる。
type Source = { prop: Prop; stand: Pos; metres: number }
type Crop = 'branch' | 'rock' | 'apple'
function harvests(g: Land, props: Prop[]) {
  const found: Partial<Record<Crop, Source>> = {}
  const sources = props.filter(
    (b): b is Prop & { kind: Crop } =>
      b.hp > 0 &&
      !b.ready &&
      b.name !== '流木' &&
      (b.kind === 'branch' || b.kind === 'rock' || b.kind === 'apple'),
  )
  function visit(p: Pos, metres: number) {
    for (const b of sources) {
      if (
        Math.abs(p.x - b.x) > 1.5 + b.w / 2 ||
        Math.abs(p.y - b.y) > 1.5 + b.h / 2 ||
        found[b.kind] ||
        gap(p, b) > 1.5
      )
        continue
      const wall = barrier(g, p, b, 'sight')
      if (!wall || wall === b) found[b.kind] = { prop: b, stand: p, metres }
    }
    return !!(found.branch && found.rock && found.apple)
  }
  function get(key: Crop) {
    const source = found[key]
    if (!source) throw new InvalidLayout('採集できない ' + key)
    return source
  }
  return { visit, get }
}

export function survey(g: Land) {
  if (g.houses.length !== 144 || blocked(g, g.spawn))
    throw new InvalidLayout('開始地点か建物数が不正')
  const first = g.houses.find((h) => h.id === 'D-h0')!
  const radius = 16
  const essentials = nearby(g, g.spawn, radius + 1.5)
  const crops = harvests(g, essentials)
  const well = essentials.find((p) => p.kind === 'well' && p.hp > 0)
  const door = essentials.find(
    (p) => p.house === first.id && p.kind === 'door' && p.hp > 0 && !p.barred && !p.keyId,
  )
  const shelf = essentials.find((p) => p.house === first.id && p.kind === 'shelf' && p.hp > 0)
  const bedding = essentials.find((p) => p.house === first.id && p.kind === 'bed' && p.hp > 0)
  if (
    !bedding ||
    !well ||
    !door ||
    !shelf ||
    !['bread', 'clean', 'cloth', 'knife'].every((item) => shelf.items.some((s) => s.item === item))
  )
    throw new InvalidLayout('初動の井戸、家、物資が不足')
  const pump = at(well.x + 1.5, well.y)
  const kitchen = at(shelf.x, shelf.y + 1)
  // 戸の内側から棚と寝具に届き、実際に立てる0.5m格子を測る。
  const bedside = at(Math.round((bedding.x - 1) * 2) / 2, Math.round(bedding.y * 2) / 2)
  const [water = Infinity, food = Infinity, bed = Infinity] = withOpenDoors([door], () =>
    walkDistances(g, g.spawn, [pump, kitchen, bedside], radius, crops.visit),
  )
  if (
    water > 90 ||
    food > 120 ||
    bed > 150 ||
    gap(pump, well) > 1.5 ||
    gap(kitchen, shelf) > 1.5 ||
    gap(bedside, bedding) > 1.5 ||
    inside(g, bedside) !== first ||
    barrier(g, pump, well, 'sight') ||
    barrier(g, kitchen, shelf, 'sight') ||
    barrier(g, bedside, bedding, 'sight')
  )
    throw new InvalidLayout('村の初動経路が塞がっています')
  const stairs = g.props.filter((p) => p.kind === 'stairs')
  if (stairs.length !== 24 || stairs.some((p) => !p.to || blocked(g, p.to)))
    throw new InvalidLayout('地下の踊り場が塞がっています')
  const shelves = g.props.filter((p) => (p.kind === 'shelf' || p.kind === 'crate') && p.floor === 0)
  for (const w of design.weapons)
    if (!shelves.some((p) => region(p) === w.source[0] && p.items.some((s) => s.item === w.id)))
      throw new InvalidLayout(w.name + 'の入手先が不足')
  return {
    water,
    food,
    bed,
    cloth: food,
    weapon: food,
    pump,
    kitchen,
    harvest: { branch: crops.get('branch'), rock: crops.get('rock'), apple: crops.get('apple') },
    wellId: well.id,
    shelfId: shelf.id,
    bedside,
    bedId: bedding.id,
  }
}

export function checkPassages(g: Land) {
  const doors = g.props.filter((p) => p.kind === 'door')
  return withOpenDoors(doors, () => {
    checkShelters(g)
    // 町の小路から戸の中心を横切り、家具を避けて部屋の中央に達する。
    for (const h of g.houses) {
      const front = doors.find((p) => p.house === h.id && !p.barred)
      if (!front) throw new InvalidLayout('入口がない ' + h.id)
      const half = depthOf(h) / 2
      for (let i = 0; i <= (h.reach ?? 8) * 2; i++) {
        const p = lotPoint(h, 0, i / 2)
        if (blocked(g, p)) throw new InvalidLayout('戸口を通れない ' + h.id + ' ' + p.x + ',' + p.y)
      }
      // 検査時には戸が全て開いている。家具が土間を塞ぐと
      // 表から入れても棚を調べられないので、中央を奥まで通してから左右を調べる。
      if (h.name === '教会' || h.name === '施療棟') continue
      const yard = doors.some((b) => b.house === h.id && b.name === '裏木戸')
      const end = yard ? half + 1.5 : half - 0.5
      for (let i = 1; i <= end * 2; i++) {
        if (blocked(g, lotPoint(h, 0, -i / 2)))
          throw new InvalidLayout('室内の奥に通れない ' + h.id)
      }
      if (h.name === '農家') {
        // 裏木戸を出た先の通路から、薪置きの長辺の前へ半歩ずつ寄れること。
        const pile = nearby(g, h, 6).find((b) => b.id === h.id + '-fuel')
        if (!pile || !yard) throw new InvalidLayout('裏庭に薪置きがない ' + h.id)
        const goal = fromLot(h, pile).across
        let spot = lotPoint(h, 0, -end)
        for (let across = 0; across > goal;) {
          across -= 0.5
          spot = lotPoint(h, across, -end)
          if (blocked(g, spot)) throw new InvalidLayout('薪置きへ寄れない ' + h.id)
        }
        if (gap(spot, pile) > 1.5 || barrier(g, spot, pile, 'sight'))
          throw new InvalidLayout('薪置きに手が届かない ' + h.id)
      }
      for (const b of nearby(g, h, 5)) {
        if (
          b.house !== h.id ||
          (b.kind !== 'shelf' && b.kind !== 'crate' && b.kind !== 'hearth' && b.kind !== 'bed')
        )
          continue
        const { across, depth } = fromLot(h, b)
        const spot = lotPoint(h, Math.sign(across) * 0.5, depth)
        if (blocked(g, spot) || gap(spot, b) > 1.5 || barrier(g, spot, b, 'sight'))
          throw new InvalidLayout('家具に手が届かない ' + b.id)
      }
    }
    const lengths = g.roads.slice(0, 7).map((road, k) => {
      let total = 0
      for (let i = 1; i < road.points.length; i++) {
        const a = road.points[i - 1]!,
          b = road.points[i]!,
          d = distance(a, b)
        total += d
        for (let j = 0; j < d; j += 0.5) {
          const p = at(a.x + ((b.x - a.x) * j) / d, a.y + ((b.y - a.y) * j) / d)
          if (blocked(g, p, road.cart ? cartRadius : 0.3))
            throw new InvalidLayout('街道を通れない ' + k + ' ' + p.x + ',' + p.y)
        }
      }
      if (Math.abs(total / design.roads[k]!.targetM - 1) > 0.1)
        throw new InvalidLayout('街道の実長が設計範囲外')
      return total
    })
    return lengths
  })
}
