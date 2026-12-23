import { InvalidLayout } from './alternative'
import { levee } from './inlets'
import { distance, type Land, type Pos, type Prop } from '../game/model'
import { biome, type Biome } from './biome'
import { fromLot } from './frontage'
import { line } from './line'
import { worldRoll } from './random'
import { blocked, nearby } from './space'
import { centre, water } from './terrain'
import { alarmVersion } from './version'

// 地形ごとの目印。名前、占める幅と奥行き、選ばれやすさ。
type Mark = readonly [name: string, w: number, h: number, weight: number]
const marks: Partial<Record<Biome, readonly Mark[]>> = {
  heath: [
    ['倒木', 2.6, 0.5, 5],
    ['積み石', 0.9, 0.8, 3],
    ['置き去りの棺', 1.9, 0.7, 1],
    ['岩', 1.3, 1, 3],
  ],
  wheat: [
    ['案山子', 0.4, 0.4, 2],
    ['腐った麦束', 0.8, 0.8, 5],
  ],
  deadwood: [
    ['縄の下がる木', 0.5, 0.5, 4],
    ['空の巣箱', 0.3, 0.3, 3],
    ['倒木', 2.8, 0.5, 6],
    ['切り株', 0.7, 0.7, 2],
  ],
  stumps: [
    ['切り株', 0.75, 0.75, 16],
    ['倒木', 2.6, 0.5, 3],
    ['縄の下がる木', 0.5, 0.5, 1],
    ['空の巣箱', 0.3, 0.3, 1],
  ],
  candles: [
    ['大蝋燭', 0.9, 0.8, 6],
    ['名を刻んだ石', 0.9, 0.4, 6],
  ],
  battle: [
    ['折れた旗', 0.3, 0.3, 4],
    ['剣の墓標', 0.4, 0.3, 5],
    ['拒馬', 2.2, 0.7, 3],
    ['荷車の残骸', 1.9, 1.3, 2],
    ['杭の列', 3.4, 0.5, 5],
    ['投石機の残骸', 4.4, 2.2, 1.6],
    ['破城槌の残骸', 3.8, 1.6, 1.4],
  ],
  bog: [
    ['沈んだ家', 4.6, 3.4, 2],
    ['沈んだ杭', 0.7, 0.4, 6],
    ['倒木', 2.4, 0.5, 3],
  ],
  crag: [
    ['岩', 1.7, 1.3, 6],
    ['積み石', 0.9, 0.8, 3],
  ],
  slag: [
    ['鉱滓の山', 2.1, 1.5, 6],
    ['冷えた炉', 1.8, 1.8, 0.7],
  ],
}
const spacing: Partial<Record<Biome, number>> = {
  stumps: 5.5,
  candles: 3.2,
  battle: 4.4,
  bog: 10,
  slag: 8,
  crag: 9,
  wheat: 10,
  deadwood: 9,
  heath: 13,
}

// 街道から見える幅だけに置く。離れた空き地まで敷き詰めても、通る人はいない。
// 墓の並ぶ丘と戦場は、一つの升に何度も置き場を試して詰める。
const tries: Partial<Record<Biome, number>> = { candles: 4, battle: 3 }
const reach = 26
const cell = 5.5
const key = (x: number, y: number) => Math.floor(y / 14) * 1000 + Math.floor(x / 14)
export function landmarks(g: Land, seed: number) {
  const roads = g.roads.map((r) => ({ path: line(r.points), wide: r.cart ? 2.6 : 1.7 }))
  const boxes = g.roads.map((r) => {
    const xs = r.points.map((p) => p.x),
      ys = r.points.map((p) => p.y)
    return [
      Math.min(...xs) - reach,
      Math.min(...ys) - reach,
      Math.max(...xs) + reach,
      Math.max(...ys) + reach,
    ] as const
  })
  const cells = new Set<number>()
  for (const { path } of roads)
    for (let m = 0; m < path.length; m += cell * 2) {
      const c = path.station(m).side()
      for (let u = -reach; u <= reach; u += cell)
        for (let v = -reach; v <= reach; v += cell)
          cells.add(Math.floor((c.y + v) / cell) * 1000 + Math.floor((c.x + u) / cell))
    }
  const people = g.actors.flatMap((a) => (a.floor ? [] : [a, a.home]))
  const added: Prop[] = []
  // 近くの目印は、同じ升と隣の升だけを見れば足りる。
  const placed = new Map<number, Prop[]>()
  function crowded(x: number, y: number, r: number) {
    for (const u of [-14, 0, 14])
      for (const v of [-14, 0, 14])
        for (const b of placed.get(key(x + u, y + v)) ?? [])
          if (Math.hypot(b.x - x, b.y - y) < r) return true
    return false
  }
  function settle(id: number, attempt: number) {
    const placeId = 'mark-' + id + (attempt ? '-' + attempt : '')
    const draw = (purpose: string) =>
      worldRoll(seed, { version: alarmVersion, regionId: 'valley', placeId, purpose, index: 0 })
    const x = ((id % 1000) + draw('x')) * cell,
      y = (Math.floor(id / 1000) + draw('y')) * cell
    const ground = biome(x, y),
      choices = marks[ground],
      gap = spacing[ground]
    if (!choices || !gap || crowded(x, y, gap * (0.72 + draw('gap') * 0.7))) return ground
    let left = draw('kind') * choices.reduce((n, m) => n + m[3], 0)
    const [name, w, h] = choices.find((m) => (left -= m[3]) < 0) ?? choices[0]!
    const p = { x, y, floor: 0 },
      half = Math.hypot(w, h) / 2
    if (
      distance(p, g.spawn) < 8 ||
      (Math.abs(y - levee) < 8 && x > 2300) ||
      g.houses.some(
        (d) => Math.abs(d.x - x) < d.w / 2 + 3 + half && Math.abs(d.y - y) < d.h / 2 + 3 + half,
      ) ||
      water(x, y, g.template) ||
      nearby(g, p, half + 5).some(
        (b) =>
          distance(b, p) <
          half + (b.kind === 'tree' ? 1.3 : b.kind === 'alarm' || b.kind === 'sign' ? 2 : 5),
      ) ||
      blocked(g, p, half + 0.5) ||
      roads.some(({ path, wide }, i) => {
        const box = boxes[i]!
        if (x < box[0] || y < box[1] || x > box[2] || y > box[3]) return false
        return path.near(p, wide + half)
      }) ||
      people.some((a) => Math.abs(a.x - x) < half + 4.5 && Math.abs(a.y - y) < half + 4.5)
    )
      return ground
    const turned = draw('turn') < 0.5
    const b: Prop = {
      ...p,
      id: placeId,
      kind: 'mark',
      name,
      w: turned ? h : w,
      h: turned ? w : h,
      hp: 1,
      items: [],
    }
    added.push(b)
    const slot = key(x, y)
    const near = placed.get(slot)
    if (near) near.push(b)
    else placed.set(slot, [b])
    return ground
  }
  for (const id of [...cells].toSorted((a, b) => a - b)) {
    const ground = settle(id, 0)
    for (let i = 1; i < (tries[ground] ?? 1); i++) settle(id, i)
  }
  added.push(flue(g), ...hearts(g, people))
  g.props.push(...added)
}

// 施療院の地下で燃える炉の煙突。煙の出どころは、地上ではこの一本だけが示す。
function flue(g: Land): Prop {
  for (const [x, y] of [
    [620, 1487],
    [618, 1485],
    [622, 1489],
    [616, 1483],
    [624, 1484],
  ] as const) {
    const p = { x, y, floor: 0 }
    if (blocked(g, p, 1.3) || nearby(g, p, 1.6).some((b) => b.kind !== 'tree')) continue
    return { ...p, id: 'D-flue', kind: 'mark', name: '炉の煙突', w: 1.3, h: 1.3, hp: 1, items: [] }
  }
  throw new InvalidLayout('炉の煙突を立てられない')
}

// 地域の中心で、そこに何があったかを示す大きな跡。道と井戸を避けられる最初の位置に置く。
const centrepieces: Record<
  string,
  readonly [name: string, w: number, h: number, spots: number[][]]
> = {
  A: [
    '炭焼きの窯跡',
    2.6,
    2.4,
    [
      [-5, 5.5],
      [-5, 8],
      [-4.6, -4.6],
      [6, 4.5],
    ],
  ],
  B: [
    '吊り籠',
    0.8,
    0.8,
    [
      [-4.8, -3],
      [-2.6, -8.6],
      [-4, -8],
      [6, 2.6],
    ],
  ],
  C: [
    '割れた大釜',
    2.3,
    2.2,
    [
      [-4.6, -5],
      [-4, -7],
      [-5, 5],
      [0, -6],
    ],
  ],
  D: [
    '積まれた棺',
    2.3,
    1.9,
    [
      [1, 5.4],
      [0, 4.6],
      [-12, 8],
      [-13, 6],
      [7, 10],
    ],
  ],
  E: [
    '顔のない像',
    1.3,
    1.3,
    [
      [-6, -3.8],
      [-7, 3.4],
      [-4, -6],
    ],
  ],
  F: [
    '棺にした舟',
    2.8,
    1.1,
    [
      [-7, -3],
      [-9, -3],
      [-12, -4],
      [-9, 3],
      [12, -2],
      [-13, -3],
      [13, -1],
    ],
  ],
}
const ring = Array.from({ length: 96 }, (_, i): [number, number] => {
  const r = 5 + Math.floor(i / 16) * 2,
    a = ((i % 16) * Math.PI) / 8
  return [Math.round(Math.cos(a) * r * 2) / 2, Math.round(Math.sin(a) * r * 2) / 2]
})
function hearts(g: Land, people: readonly Pos[]): Prop[] {
  return Object.entries(centrepieces).flatMap(([area, [name, w, h, spots]]) => {
    const { x, y } = centre(area)
    for (const [u, v] of [...spots, ...ring]) {
      const p = { x: x + u!, y: y + v!, floor: 0 },
        r = Math.max(w, h) / 2
      if (
        blocked(g, p, r + 0.4) ||
        // 立つ場所と帰る場所に重ねると、死者がその中から動けない。
        people.some((a) => distance(a, p) < r + 1.2) ||
        nearby(g, p, r + 1).length > 0 ||
        // 家の戸口から通りまでは空けておく。
        g.houses.some((lot) => {
          const { across, depth } = fromLot(lot, p)
          return Math.abs(across) < r + 0.8 && depth > 0 && depth < (lot.reach ?? 8) + r + 0.5
        }) ||
        g.roads.some((road) => line(road.points).near(p, r + (road.cart ? 1.2 : 0.8)))
      )
        continue
      return [
        { ...p, id: area + '-heart-mark', kind: 'mark' as const, name, w, h, hp: 1, items: [] },
      ]
    }
    return []
  })
}
