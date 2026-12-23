import { lodging } from './shelter'
import design from '../../data/design.json' with { type: 'json' }
import { type Actor, type House, type Land, type Pos, distance, pos } from '../game/model'
import { InvalidLayout } from './alternative'
import { barrier, blocked, cartRadius, inside, nearby } from './space'
import { at } from './terrain'
import { line } from './line'
import { depthOf, fromLot, frontWidth, lotAngle, lotPoint } from './frontage'
import { worldRoll } from './random'
import { gatheringVersion, villageVersion } from './version'

export type Group = { center: Pos; members: Actor[] }
const districtKeys = ['A', 'B', 'C', 'D', 'E', 'F'] as const
// 群れの一人ずつの昼の視野を半径14mの円で包む。門や塀が壊れても重ならない。
function apart(point: Pos, others: Group[]) {
  return others.every((g) =>
    g.members.every(
      (a) =>
        Math.abs(a.x - point.x) > 28 || Math.abs(a.y - point.y) > 28 || distance(point, a) > 28,
    ),
  )
}

export function clusters(g: Land, seed: number, residents: Actor[]) {
  const byId = new Map(g.actors.map((a) => [a.id, a]))
  const result: Group[] = []
  const homes = lodging.map(([, id]) => g.houses.find((h) => h.id === id)!)
  // 荷車が通る幅には死者を立たせない。
  const carts = g.roads.filter((r) => r.cart).map((r) => line(r.points))
  for (const area of districtKeys) {
    const roll = (placeId: string, purpose: string, index = 0) =>
      worldRoll(seed, { version: villageVersion, regionId: area, placeId, purpose, index })
    const dead = (i: number) => byId.get(area + '-dead' + i)!
    const groups: Group[] = []
    const count = design.regions.find((r) => r.id === area)!.undead
    let next = area === 'A' || area === 'D' ? 5 : 0
    if (area === 'D') {
      const site = (name: string) => g.props.find((b) => b.name === name)!
      groups.push(
        { center: site('倒れた荷車'), members: [dead(20), dead(21), dead(22)] },
        { center: site('開いた墓'), members: [dead(2), dead(3)] },
      )
    }
    const streets = g.houses
      .filter(
        (h) =>
          h.id.startsWith(area + '-h') &&
          // 住民が初日から避難したままにならないよう、群れは家の見える範囲の外に置く。
          !homes.some((a) => distance(h, a) < 23) &&
          distance(h, g.spawn) >= 32 &&
          !['教会', '施療棟'].includes(h.name),
      )
      .map((h) => ({
        h,
        weight:
          -Math.log(1 - roll(h.id, 'group')) /
          (h.history === 'raid' ? 12 : h.history === 'moved' ? 2 : 1),
      }))
      .toSorted((a, b) => a.weight - b.weight || (a.h.id < b.h.id ? -1 : a.h.id > b.h.id ? 1 : 0))
    for (const { h } of streets) {
      if (groups.length >= 4 || next >= Math.min(20, count / 2 - 1)) break
      if (groups.length >= 2 && h.history !== 'raid') continue
      const n = Math.min(5, Math.ceil(count / 2) - next)
      const points: Pos[] = []
      for (const [i, offset] of [-3.75, 2.5, -1.8, 4.6, 0.9].entries()) {
        const d = 5.4 + roll(h.id, 'steps', i) * 1.33
        const point = lotPoint(h, offset + roll(h.id, 'scatter', i) * 0.6, d)
        if (
          !apart(point, groups) ||
          carts.some((way) => way.near(point, cartRadius + 0.3)) ||
          inside(g, point) ||
          blocked(g, point, 0.48) ||
          residents.some((a) => Math.abs(a.x - point.x) < 1 && distance(a, point) < 1)
        )
          continue
        points.push(point)
        if (points.length === n) break
      }
      if (points.length < 2) continue
      const members = points.map((p) => {
        const actor = dead(next++)
        Object.assign(actor, p, { home: pos(p) })
        return actor
      })
      groups.push({ center: pos(h), members })
    }
    if (groups.length < 2) throw new InvalidLayout(area + 'の群れの候補不足')
    result.push(...groups)
  }
  return result
}

export function checkClusters(groups: Group[]) {
  for (const [i, group] of groups.entries()) {
    const earlier = groups.slice(0, i)
    for (const a of group.members) {
      const d = distance(a, group.center)
      if (d < 3 || d > 9 || !apart(a, earlier))
        throw new InvalidLayout('群れの初期索敵範囲が重なる ' + a.id)
    }
  }
}

// 戸の外の一点から見たときに、屋内と通りの全員が一列に重ならないよう
// 土間の続き、軒先、壁の陰へ振り分ける。内側・向かいの戸が騒がしいほど脇へ寄る。
function placements(h: House, busy: number, draw: number): [number, number][] {
  const side = frontWidth(h) / 2 + 1.15
  if (busy >= 2)
    return [
      [1.45, 4.8],
      [-side, 0.65],
      [side, -1.4],
      [-side, -1.75],
      [side, 0.9],
    ]
  if (busy === 1)
    return [
      [-1.35, 4.9],
      [side, 0.6],
      [-side, -0.7],
      [2.5, 6.3],
      [side, -1.8],
    ]
  if (h.history === 'intact')
    return [
      [2.45, 5.65],
      [-side, -1],
      [side, 1.8],
      [-2, 6.5],
      [-side, 1.3],
    ]
  if (h.history === 'moved' || draw < 0.4)
    return [
      [-1.7, 5.8],
      [side, 2.5],
      [3.7, 5.35],
      [1.35, 6.45],
      [-side, 0.4],
    ]
  if (draw < 0.7)
    return [
      [1.4, 4.85],
      [-side, -0.6],
      [-2.15, 5.5],
      [-side, 2.2],
      [3.3, 6.4],
    ]
  return [
    [1.3, 6.4],
    [side, 0.15],
    [-1.9, 4.9],
    [4.5, 5.4],
    [-4.6, 6.3],
  ]
}

// 角に立てても追跡できない袋小路を避ける。家の向きに沿って、通りの中心まで0.5 m刻みで調べる。
export function toRoad(g: Land, h: House, p: Pos, street = h.reach ?? 8) {
  const { across, depth } = fromLot(h, p)
  const n = Math.max(1, Math.ceil(Math.abs(depth - street) * 2))
  for (let i = 0; i <= n; i++)
    if (blocked(g, lotPoint(h, across, depth + ((street - depth) * i) / n), 0.48)) return false
  return true
}

function gatherRoll(seed: number, h: House, purpose: string, index = 0) {
  return worldRoll(seed, {
    version: gatheringVersion,
    regionId: h.id[0]!,
    placeId: h.id,
    purpose,
    index,
  })
}

function arrange(
  g: Land,
  seed: number,
  h: House,
  members: Actor[],
  others: Group[],
  rooms: ReadonlyMap<House, number>,
) {
  const street = h.reach ?? 8,
    half = depthOf(h) / 2
  const door = lotPoint(h, 0, half + 0.7)
  const facing = inside(g, lotPoint(h, 0, street * 2))
  const busy = (house: House) => (house.history === 'raid' ? (rooms.get(house) ?? 0) : 0)
  const count = busy(h) + (facing && !barrier(g, h, facing, 'sight') ? busy(facing) : 0)
  const steps = placements(h, count, gatherRoll(seed, h, 'pattern'))
  // 片側を石垣や設備が塞ぐときは、反対側で空いた位置を軒と路肩から補う。
  const edge = frontWidth(h) / 2 + 1.35
  const extra: [number, number][] = [
    [1.5, 4.95],
    [-edge, 1.3],
    [edge, 1.3],
    [-3.6, 5.5],
    [3.6, 6.2],
    [-1.6, 6.35],
  ]
  const first = gatherRoll(seed, h, 'flank') < 0.5 ? -1 : 1
  // 半径9mに身体の間隔を足しても11m。遠い住人は位置ごとに見直さない。
  const obstacles = g.actors.filter(
    (a) => !a.floor && Math.abs(h.x - a.x) < 11 && Math.abs(h.y - a.y) < 11 && !members.includes(a),
  )
  const carts = g.roads.filter((r) => r.cart).map((r) => line(r.points))
  // 倒れた体が裏へ埋まらないよう、道路から見える軒を先に確保。
  const order = members.toSorted((a, b) => Number(!!b.combat?.prone) - Number(!!a.combat?.prone))
  for (const side of [first, -first]) {
    const spots: Pos[] = []
    const options = side === first ? steps : steps.concat(extra)
    for (const [i, [x, y]] of options.entries()) {
      if (!spots.length && y < half) continue
      const p = lotPoint(
        h,
        side * (x + (gatherRoll(seed, h, 'across', i) - 0.5) * 0.65),
        y + (gatherRoll(seed, h, 'depth', i) - 0.5) * 0.65,
      )
      const radius = distance(p, h)
      if (
        radius > 9 ||
        radius < 3 ||
        carts.some((way) => way.near(p, cartRadius + 0.3)) ||
        !apart(p, others) ||
        inside(g, p) ||
        (!spots.length && barrier(g, door, p, 'sight')) ||
        obstacles.some((a) => distance(a, p) < 1.25) ||
        spots.some((b) => distance(b, p) < 1.25) ||
        nearby(g, p, 0.75).some((b) =>
          ['door', 'stairs', 'bell', 'cart', 'boat', 'facility'].includes(b.kind),
        ) ||
        !toRoad(g, h, p)
      )
        continue
      spots.push(p)
      if (spots.length === members.length) break
    }
    if (spots.length !== members.length) continue
    for (const [j, a] of order.entries()) {
      const p = spots[j]!
      Object.assign(a, p, { home: pos(p) })
      if (a.combat?.prone) continue
      // 屋内の仲間へ向く一体。脇で壁を見つめるだけの個体は、通りの方を向く。
      const { across, depth } = fromLot(h, p)
      if (j === 0 && busy(h)) a.angle = lotAngle(h, -across, half - depth)
      else if (
        Math.abs(depth) < half &&
        barrier(g, p, at(p.x + Math.cos(a.angle) * 2.4, p.y + Math.sin(a.angle) * 2.4), 'sight')
      ) {
        a.angle = lotAngle(h, Math.sign(across) * (1 + gatherRoll(seed, h, 'watch', j) * 4), 7)
      }
    }
    return true
  }
  return false
}

// 二〜三群で止まった地域では、満員の近い二群から一人ずつ分ける。
// 宿や怪物の近く、集落中央の東西の街道には増やさない。橋詰と墓地、伏せた体は動かさない。
function split(g: Land, seed: number, groups: Group[], rooms: ReadonlyMap<House, number>) {
  const reserved = g.actors.filter((a) => !a.id.includes('-dead'))
  for (const regionId of districtKeys) {
    const local = groups.filter((q) => q.members[0]!.id.startsWith(regionId + '-'))
    if (local.length >= 4) continue
    const donors = local.filter((q) => q.members.length === 5)
    if (donors.length < 2) continue
    const roads = g.roads.filter((r) => r.cart).map((r) => line(r.points))
    const candidates = g.houses
      .filter(
        (h) =>
          h.id.startsWith(regionId + '-h') &&
          (h.history === 'raid' || (h.history === 'moved' && rooms.has(h))) &&
          !roads.some((r) => r.near(h, 8.5)) &&
          distance(g.spawn, h) >= 32 &&
          !lodging.some(([, id]) => id === h.id) &&
          !reserved.some((a) => distance(h, a) < 23) &&
          !local.some((q) => distance(q.center, h) < 28),
      )
      .map((h) => ({
        h,
        weight: -Math.log(1 - gatherRoll(seed, h, 'trail')) / (h.history === 'raid' ? 3 : 1),
      }))
      .toSorted((a, b) => a.weight - b.weight || (a.h.id < b.h.id ? -1 : a.h.id > b.h.id ? 1 : 0))
    for (const { h } of candidates) {
      const members = donors
        .toSorted((a, b) => distance(a.center, h) - distance(b.center, h))
        .slice(0, 2)
        .map((q) => q.members.findLast((a) => !a.combat?.prone)!)
      if (!arrange(g, seed, h, members, groups, rooms)) continue
      for (const q of donors) q.members = q.members.filter((a) => !members.includes(a))
      groups.push({ center: pos(h), members })
      break
    }
  }
}

// 元の群れ・家の中・崖・通行人・倒れた姿勢が確定した後に、屋外だけを変える。
// 両側とも塞がれていれば、群れ全体を検査済みの正面位置に残す。
export function gather(g: Land, seed: number, groups: Group[]) {
  const rooms = new Map<House, number>()
  for (const a of g.actors)
    if (!a.floor && a.id.includes('-dead')) {
      const h = inside(g, a)
      if (h) rooms.set(h, (rooms.get(h) ?? 0) + 1)
    }
  const original = groups.slice()
  split(g, seed, groups, rooms)
  for (const group of original) {
    const h = inside(g, group.center)
    if (h)
      arrange(
        g,
        seed,
        h,
        group.members,
        groups.filter((q) => q !== group),
        rooms,
      )
  }
}
