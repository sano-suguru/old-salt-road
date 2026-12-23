import { distance, pos, type Land, type Pos, type Prop } from '../game/model'
import { InvalidLayout } from './alternative'
import { path } from './approach'
import { worldRoll } from './random'
import { addProp, blocked, gap, nearby, relocate } from './space'
import { at, water } from './terrain'
import { habitatVersion } from './version'

// 背戸から西へ犬が抜ける。炭窯の手前で人狼の横道、上流の岸で餌場に出会う。
const back = at(466, 460)
const turn = at(459, 460)
const bank = at(444.5, 460)
const shallows = at(444.5, 477)
const ford = at(434, 477)
export const houndTrail = [back, turn, bank, shallows, ford]
const crossing = [at(444.5, 468), at(434, 468), ford]
const bankPath = [bank, at(444.5, 490)]
const retreat = [turn, at(turn.x, 454)]
const houseId = 'A-h2'

type Site = [id: string, x: number, y: number, weight: number]

// 候補の並びと抽選は群れごとに独立。候補外の家を変えず、使える巣の組だけから選ぶ。
export function hunt(g: Land, seed: number) {
  const local = {
    ...g,
    props: g.props.filter(
      (p) => p.floor === 0 && p.x >= 400 && p.x <= 480 && p.y >= 425 && p.y <= 505,
    ),
  }
  const roll = (placeId: string, purpose: string, index = 0) =>
    worldRoll(seed, { version: habitatVersion, regionId: 'A', placeId, purpose, index })
  function choose(place: string, sites: Site[], clearance = 0.6) {
    const candidates = sites
      .filter(([, x, y]) => !blocked(local, at(x, y), clearance))
      .toSorted(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    let score = roll(place, 'site') * candidates.reduce((sum, s) => sum + s[3], 0)
    for (const [id, x, y, weight] of candidates) {
      score -= weight
      if (score < 0) return { id, point: at(x, y) }
    }
    throw new InvalidLayout('ケーラーの森で候補なし ' + place)
  }
  function put(id: string, kind: Prop['kind'], name: string, p: Pos, w = 0.6, h = w, angle = 0) {
    const key = kind === 'tree' ? 'road-A-hunt-' : 'hunt-'
    const b: Prop = { id: key + id, kind, name, ...pos(p), w, h, angle, hp: 1, items: [] }
    addProp(local, b)
    g.props.push(b)
    return b
  }
  const sign = (id: string, name: string, p: Pos, angle = 0) =>
    put(id + '-trace', 'sign', name, p, 0.66, 0.5, angle)
  function settle(actorId: string, p: Pos, angle: number) {
    const a = g.actors.find((v) => v.id === actorId)
    if (!a) throw new InvalidLayout('ケーラーの森の個体不足 ' + actorId)
    Object.assign(a, pos(p), { home: pos(p), angle })
  }
  const inhabitant = (name: string) => g.actors.find((a) => a.name === name)!.id
  const cottage = g.houses.find((h) => h.id === 'A-h1')!
  const kiln = choose(
    'kiln',
    [
      ['bank', 449.5, 457.5, 2],
      ['yard', 454.5, 457.5, cottage.history === 'raid' ? 4 : 1],
    ],
    1.25,
  )
  put('kiln-' + kiln.id, 'stone', '炭窯', kiln.point, 2.4, 2.2)
  for (const trail of [houndTrail, crossing, retreat, [shallows, bankPath[1]!]])
    g.roads.push({ cart: false, points: trail.map(pos) })
  const cottageWall = g.houses.find((h) => h.id === houseId)!
  sign(
    'chain',
    '太い鎖の脇に靴が揃えてある',
    at(cottageWall.x - cottageWall.w / 2 + 0.86, 464.97),
  ).house = houseId
  sign('claws', '革靴の跡が四つ足の跡に変わる', at(465.9, 460.65), Math.PI)
  sign('pack', '二頭分の足跡が川へ続く', at(kiln.point.x, 460.1), Math.PI)
  sign('trail', '濡れた足跡が岸を回る', at(444.6, 466), Math.PI / 2)
  put('weir', 'stone', '魚を追い込む石列', at(440, 479.6), 3.7, 0.7)
  const feeding = choose('feeding', [
    ['bank', 444.45, 475.5, 2],
    ['mill', 444.55, 478.5, 1],
    ['weir', 443.65, 477, 3],
  ])
  sign('bucket-' + feeding.id, '割れた桶と頭を落とした魚', at(445.85, feeding.point.y))
  settle(inhabitant('トロール'), feeding.point, Math.PI)
  settle(inhabitant('人狼'), at(466, 463), -Math.PI / 2)
  const pack = choose('pack', [
    ['ash', kiln.point.x, 460, 2],
    ['den', 463, 460, 1],
    ['fork', 459, 460, kiln.id === 'yard' ? 3 : 1],
  ])
  const dogs = g.actors.filter((a) => a.name === '死んだ猟犬')
  for (const [i, dog] of dogs.entries()) settle(dog.id, at(pack.point.x + i * 1.8, 460), Math.PI)
  // 林の被害は裏庭と炭窯に集中。上流の一体は餌場のすぐ外で足を止めている。
  for (const [index, point] of [
    at(464, 476.5),
    at(468, 476.5),
    at(kiln.point.x - 1.5, 455.5),
    at(kiln.point.x + 1.5, 455.5),
    at(445.3, 469.2),
  ].entries())
    settle(
      'A-dead' + index,
      point,
      index === 4 ? Math.PI / 2 : roll('ash', 'facing', index) * Math.PI * 2,
    )

  const sites: Site[][] = [
    [
      ['east', 461, 454, 1],
      ['track', 459, 454, 3],
    ],
    [
      ['bank', 444.5, 455.5, 2],
      ['slope', 446, 456.5, kiln.id === 'bank' ? 3 : 1],
    ],
    [
      ['north', 420, 451, 2],
      ['pines', 423, 458, 3],
    ],
    [
      ['alders', 421, 485, 3],
      ['south', 417, 482, 1],
    ],
  ]
  const dens = sites.map((candidates, n) => {
    const den = choose('hare' + n, candidates)
    settle('A-hare' + n, den.point, roll('hare' + n, 'facing') * Math.PI * 2)
    sign('den' + n + '-' + den.id, '兎の巣', den.point)
    return den.point
  })
  // 川を渡った先では細い獣道が二手に分かれ、それぞれ茂みへ続く。
  const trails = [
    [at(434, 468), at(428, 466), dens[2]!],
    [ford, at(428, 481), dens[3]!],
  ]
  for (const route of trails) g.roads.push({ cart: false, points: route.map(pos) })
  // 西岸に二つの狩り場を残す。林の芯を巣の周囲に集め、渡河路を塞がない。
  for (let i = 0; i < 150; i++) {
    const n = i % 2
    const anchor = dens[n + 2]!
    const r = 1.3 + Math.sqrt(roll('woods', 'distance', i)) * 13
    const angle = roll('woods', 'angle', i) * Math.PI * 2
    const p = at(anchor.x + Math.cos(angle) * r, anchor.y + Math.sin(angle) * r)
    if (
      p.x > 431.5 ||
      p.y > 486.5 ||
      trails.some((route) => distanceToTrail(p, route) < 1.75) ||
      blocked(local, p, 2.15)
    )
      continue
    put('tree' + i, 'tree', n === 0 || roll('woods', 'species', i) < 0.36 ? '樅' : '楡', p, 0.5)
  }
  for (const [i, point] of [
    at(446.2, 463.5),
    at(446.2, 482),
    at(457.8, 464.3),
    at(458.5, 450),
    at(470.8, 457.7),
    at(446, 451.3),
    at(444.9, 447.4),
    at(446, 443.7),
    at(448.4, 442),
    at(448.3, 454),
    at(455.6, 453.5),
    at(464, 453.6),
    at(462.4, 442.2),
    at(469.2, 442),
    at(471.7, 451.4),
  ].entries())
    if (!blocked(local, point, 0.75)) put('edge' + i, 'tree', i > 4 ? '樅' : '楡', point, 0.5)
}

function distanceToTrail(p: Pos, route = houndTrail) {
  return Math.min(
    ...route.slice(1).map((b, i) => {
      const a = route[i]!,
        dx = b.x - a.x,
        dy = b.y - a.y
      const t = Math.min(
        1,
        Math.max(0, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy)),
      )
      return distance(p, at(a.x + dx * t, a.y + dy * t))
    }),
  )
}

// 川岸に幅2 mの通行帯を保つ。帯に生えた立木だけを近くの林縁へ戻す。
function riverbank(g: Land) {
  let repairs = 0
  for (let y = 460; y <= 490; y += 0.25) {
    const p = at(bank.x, y)
    if (!blocked(g, p, 1)) continue
    const tree = nearby(g, p, 1).find((v) => v.kind === 'tree' && gap(p, v) < 1)
    const edge = at(446.4, y)
    if (!tree || ++repairs > 3 || blocked(g, edge, 0.9))
      throw new InvalidLayout('上流の川岸に幅2mがない')
    relocate(g, tree, edge)
    g.repairs?.push(tree.id + ' を上流の林縁へ戻した')
    if (blocked(g, p, 1)) throw new InvalidLayout('川岸の補修に失敗')
  }
}
export function checkHunt(g: Land) {
  const doors = g.props.filter((b) => b.kind === 'door' && b.house === houseId)
  const rear = doors.find((b) => b.name === '裏木戸')
  const front = doors.find((b) => b !== rear)
  if (!rear?.hp || !rear.barred || rear.open || !front?.hp || front.barred)
    throw new InvalidLayout('猟師宅の戸と横木が不足')
  const opened = new Map(doors.map((d) => [d, d.open]))
  try {
    rear.open = front.open = true
    path(g, '猟師宅の表と裏', [at(466, 471), back])
  } finally {
    for (const [d, old] of opened) {
      if (old === undefined) delete d.open
      else d.open = old
    }
  }
  riverbank(g)
  path(g, '上流の川岸', bankPath)
  for (const [label, expected] of [
    ['上流の丸木橋', crossing],
    ['猟犬の道', houndTrail],
    ['人狼の横道', retreat],
  ] as const) {
    const found = g.roads.find(
      (r) =>
        !r.cart &&
        r.points.length === expected.length &&
        r.points.every((p, i) => distance(p, expected[i]!) === 0),
    )
    if (!found) throw new InvalidLayout(label + 'がつながっていない')
    path(g, label, found.points)
  }
  if (water(439, 477) !== 'ford' || water(439, 468) !== 'bridge')
    throw new InvalidLayout('浅瀬と橋が独立していない')
  const hares = g.actors.filter((a) => a.id.startsWith('A-hare'))
  const wolf = g.actors.find((a) => a.name === '人狼')
  const troll = g.actors.find((a) => a.name === 'トロール')
  const dogs = g.actors.filter((a) => a.name === '死んだ猟犬')
  if (
    !wolf ||
    distance(wolf, at(466, 463)) > 0.5 ||
    !troll ||
    distance(troll, shallows) > 2 ||
    distance(troll, turn) <= 6
  )
    throw new InvalidLayout('人狼とトロールの出会う順序が不正')
  if (dogs.length !== 2 || dogs.some((a) => distanceToTrail(a) > 0.5))
    throw new InvalidLayout('猟犬が道を外れている')
  if (hares.length !== 4 || hares.filter((a) => distanceToTrail(a.home) > 14).length < 2)
    throw new InvalidLayout('猟犬の道から離れた兎の巣が不足')
  for (const hare of hares) {
    const nest = nearby(g, hare.home, 0.1).find((b) => b.name === '兎の巣')
    if (!nest || blocked(g, hare.home) || distance(hare, nest) > 0.1)
      throw new InvalidLayout('兎の巣が塞がっています')
  }
  path(g, '人狼の狩り場', [retreat[1]!, hares[0]!.home])
  for (const hare of hares.filter((a) => a.home.x < 434)) {
    const trail = g.roads.find((r) => distance(r.points.at(-1)!, hare.home) === 0)
    if (!trail) throw new InvalidLayout('西岸の茂みへ行けない')
    path(g, '西岸の獣道', trail.points)
  }
}
