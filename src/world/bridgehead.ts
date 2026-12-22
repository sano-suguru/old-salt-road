import { type Land, type Pos, type Prop, distance, pos } from '../game/model'
import { stack } from '../game/catalog'
import { InvalidLayout } from './alternative'
import { path } from './approach'
import { worldRoll } from './random'
import { barrier, blocked, inside, nearby } from './space'
import { at, churchyard } from './terrain'
import { villageVersion } from './version'

// 08B・14。手前の横道は石垣の陰から石橋と南の浅瀬へ。墓地の南は搬入口に続く。
const lane = [at(538, 1510), at(541, 1513), at(552, 1513), at(557, 1511), at(561, 1510)]
const garden = [at(578, 1486), at(580, 1490), at(596, 1490), at(601, 1492)]
const group = [20, 21, 22] as const
const mourners = [2, 3] as const
const id = (i: number) => 'D-dead' + i

// 集落の抽選枠を使う。持ち物と耐久も land と同じ種別から決める。
export function villageRole(i: number) {
  if (i === group[2]) return 3
  if (i === 1 || i === mourners[0] || i === group[0] || i === group[1] || (i >= 23 && i <= 26))
    return 0
  return undefined
}

export function bridgehead(g: Land, seed: number) {
  function choose<T extends { id: string; weight: number }>(placeId: string, options: T[]) {
    const roll = worldRoll(seed, {
      version: villageVersion,
      regionId: 'D',
      placeId,
      purpose: 'group',
      index: 0,
    })
    let draw = roll * options.reduce((n, v) => n + v.weight, 0)
    for (const v of options.toSorted((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))) {
      draw -= v.weight
      if (draw < 0) return v
    }
    throw new InvalidLayout(placeId + 'の配置候補がない')
  }
  function put(
    key: string,
    name: string,
    x: number,
    y: number,
    w: number,
    h: number,
    kind: Prop['kind'] = 'stone',
  ) {
    const p: Prop = {
      id: 'D-' + key,
      name,
      kind,
      ...at(x, y),
      w,
      h,
      hp: kind === 'door' ? 40 : 1,
      items: [],
    }
    g.props.push(p)
    return p
  }
  const dead = g.actors.filter((a) => a.id.startsWith('D-dead'))
  function settle(key: string, point: Pos, angle: number) {
    const a = g.actors.find((v) => v.id === key)
    if (!a) throw new InvalidLayout('石橋村の個体不足 ' + key)
    Object.assign(a, pos(point), { home: pos(point), angle })
    return a
  }
  for (const route of [lane, garden]) g.roads.push({ cart: false, points: route.map(pos) })
  put('toll-west', '橋番の石垣', 544, 1511.36, 2.8, 0.38)
  put('toll-east', '橋番の石垣', 547.6, 1511.36, 1.6, 0.38)
  put('toll-door', '橋番の板戸', 546.1, 1511.36, 1.4, 0.22, 'door').open = false
  const wreck = put('wreck', '倒れた荷車', 553, 1507.6, 3.2, 1.55)
  const guardhouse = g.houses.find((h) => h.id === 'D-h5')!
  const local = {
    ...g,
    props: g.props.filter((p) => !p.floor && p.x >= 540 && p.x < 600 && p.y >= 1478 && p.y <= 1515),
  }
  const watch = choose(
    'west-bank',
    [
      { id: 'bridge', weight: 2, points: [at(549, 1507.7), at(556.5, 1508.8), at(550.3, 1509.3)] },
      {
        id: 'post',
        weight: guardhouse.history === 'raid' ? 5 : 1,
        points: [at(547.5, 1506.6), at(556.2, 1508.35), at(549.6, 1508.8)],
      },
    ].filter((site) => site.points.every((p) => !blocked(local, p, 0.5))),
  )
  for (const [i, point] of watch.points.entries())
    settle(id(group[i]!), point, Math.PI - (i === 0 ? 0.67 : 0.08))

  // 北列の墓標の前で土が掘り返されている。中央の列間は両隣から見通せる。
  put('churchyard-north', '墓地の石塀', 586.5, churchyard.north, 13.4, 0.44)
  for (const x of [churchyard.west, churchyard.east])
    put('churchyard-side-' + x, '墓地の石塀', x, 1483.5, 0.44, 6)
  for (const x of [583, 590])
    put('churchyard-screen-' + x, '墓地の石塀', x, churchyard.south, 5, 0.44)
  const yard = choose(
    'churchyard',
    [
      {
        id: 'east',
        x: 588,
        weight: g.houses.find((h) => h.id === 'D-h8')?.history === 'raid' ? 1 : 3,
      },
      { id: 'west', x: 585, weight: 2 },
    ].filter(
      (site) =>
        local.props.some((p) => p.kind === 'grave' && p.x === site.x && p.y === 1482) &&
        !blocked(local, at(site.x + 1, 1486), 0.5),
    ),
  )
  const pit = local.props.find((p) => p.kind === 'grave' && p.x === yard.x && p.y === 1482)!
  Object.assign(pit, { name: '開いた墓', open: true, w: 1.1, h: 2.15, y: 1482.83 })
  const ghoul = settle('m1', at(yard.x + 1, 1486), -Math.PI / 2)
  const west = settle(id(mourners[0]), at(583.5, 1486.15), -0.8)
  settle(id(mourners[1]), at(591.9, 1486.15), -2.25)
  if (!west.items.length) west.items.push(stack(west.id + '-shroud', 'cloth'))

  // 他の群れの屋外候補が初期索敵圏に入ったときだけ、その通りの裏へ回す。
  const reserved = new Set([...group, ...mourners].map(id))
  for (const a of dead) {
    if (a.floor || reserved.has(a.id) || inside(g, a)) continue
    if (distance(a, wreck) < 14) {
      const y = a.y < 1510 ? 1493 : 1527
      settle(a.id, at(Math.min(552, a.x), y), a.angle)
    } else if (distance(a, ghoul) < 14) settle(a.id, at(a.x, 1470), a.angle)
  }
}

export function checkBridgehead(g: Land) {
  const arch = at(561, 1510)
  const props = nearby(g, arch, 25)
  const wreck = props.find((p) => p.id === 'D-wreck')
  const gate = props.find((p) => p.id === 'D-toll-door')
  if (
    !wreck?.hp ||
    wreck.kind !== 'stone' ||
    distance(wreck, arch) > 9 ||
    !gate?.hp ||
    gate.kind !== 'door' ||
    gate.open ||
    gate.barred
  )
    throw new InvalidLayout('橋詰の残骸か板戸がない')
  const actor = (key: string) => {
    const a = g.actors.find((v) => v.id === key)
    if (!a?.hp || a.floor !== 0 || blocked(g, a) || distance(a, a.home) > 0)
      throw new InvalidLayout('地上の個体を置けない ' + key)
    return a
  }
  for (const [i, n] of group.entries()) {
    const a = actor(id(n)),
      d = distance(a, wreck)
    if (d < 3 || d > 9 || a.name !== (i === 2 ? '元衛兵' : '歩く死者'))
      throw new InvalidLayout('橋詰の死者が群れを離れた')
    path(g, '橋詰の死者', [a, at(a.x, 1510)])
  }
  const branch = g.roads.find((r) => !r.cart && !distance(r.points[0]!, lane[0]!))
  if (
    !branch ||
    distance(branch.points.at(-1)!, arch) ||
    !barrier(g, at(544, 1510), at(544, 1513), 'sight')
  )
    throw new InvalidLayout('荷車の手前の横道か石垣がない')
  path(g, '橋詰の横道', branch.points)
  path(g, '横道から浅瀬', [at(552, 1513), at(553, 1516), at(553, 1540)])
  const ghoul = actor('m1')
  const yard = nearby(g, at(587, 1485), 10)
  const pit = yard.find((p) => p.kind === 'grave' && p.open)
  if (
    !pit?.hp ||
    ghoul.name !== '食屍鬼' ||
    distance(pit, ghoul) > 4 ||
    !blocked(g, pit) ||
    !barrier(g, at(583, 1487), at(583, 1490), 'sight')
  )
    throw new InvalidLayout('開いた墓か墓地の塀がない')
  for (const n of mourners) {
    const a = actor(id(n))
    if (
      !['歩く死者', '走る死者', '元衛兵', '這う死者'].includes(a.name) ||
      distance(ghoul, a) > 12 ||
      distance(a, pit) > 9 ||
      distance(a, pit) < 3 ||
      barrier(g, ghoul, a, 'sight')
    )
      throw new InvalidLayout('隣の墓が見えない')
    path(g, '墓標の間', [ghoul, a])
  }
  path(g, '墓地の南', garden)
  path(g, '塀の切れ目', [at(586.5, 1490), at(586.5, 1486), ghoul])
}
