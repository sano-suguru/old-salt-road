import { distance, pos, type Land, type Pos, type Prop } from '../game/model'
import { at } from './terrain'
import { InvalidLayout } from './alternative'
import { barrier, blocked, nearby } from './space'
import { path } from './approach'

// 13。幹線と境界は共通。詰所の裏から橋、南の納屋から浅瀬、堰で途切れる東岸の三案。
const plans = [
  {
    name: '河岸道',
    field: at(551.8, 1496.5),
    route: [at(516.5, 1510), at(516.5, 1493), at(555.25, 1493), at(555.25, 1509), at(561, 1510)],
  },
  {
    name: '畑道',
    field: at(523, 1523.5),
    route: [
      at(515.65, 1510),
      at(515.65, 1527),
      at(532, 1527),
      at(553, 1527),
      at(553, 1540),
      at(561, 1540),
    ],
  },
  { name: '水車小屋の堰', field: at(573, 1523.5), route: [at(568, 1510), at(568, 1518.8)] },
]
export function lanes(g: Land) {
  const plan = plans[g.template!]!
  function place(key: string, name: string, kind: Prop['kind'], p: Pos, w: number, h: number) {
    g.props.push({ ...pos(p), kind, id: 'D-lane-' + key, name, w, h, hp: 1, items: [] })
  }
  for (let j = 0; j < 6; j++) {
    const p = at(plan.field.x + (j % 3), plan.field.y + Math.floor(j / 3))
    place('field' + j, '畑', 'field', p, 1, 1)
  }
  if (g.template === 0) {
    place('bank', '畑の石垣', 'stone', at(553, 1499), 3.2, 0.4)
    place('note', '種にする穂は井戸の南の畦に六株残した', 'sign', at(553, 1498.36), 0.8, 0.6)
    place('elm', '楡', 'tree', at(552.4, 1503), 0.42, 0.42)
  } else if (g.template === 1) {
    place('border', '畑の石垣', 'stone', at(526.1, 1523.7), 0.4, 3.1)
    for (let j = 0; j < 3; j++) place('straw' + j, '藁束', 'straw', at(528 + j, 1529.6), 0.8, 0.8)
  } else {
    // 堰の両端は水面と粉屋の外壁に接する。荷車道と南の浅瀬への帰路は塞がない。
    const mill = g.houses.find((h) => h.id === 'D-h6')!
    const edge = mill.x - mill.w / 2
    place('weir', '水車小屋の堰', 'stone', at((565 + edge) / 2, 1520), edge - 565, 0.65)
  }
  g.roads.push({ cart: false, points: plan.route.map(pos) })
}

export function checkLanes(g: Land) {
  const plan = plans[g.template!]!
  const route = g.roads.find(
    (r) =>
      !r.cart &&
      r.points.length === plan.route.length &&
      r.points.every((p, i) => !distance(p, plan.route[i]!)),
  )
  if (!route) throw new InvalidLayout('村の道がない ' + plan.name)
  path(g, plan.name, route.points)
  if (nearby(g, plan.field, 3).filter((b) => b.kind === 'field' && b.hp).length !== 6)
    throw new InvalidLayout('村の畑がない')
  if (g.template === 0 && barrier(g, at(555.25, 1493), at(555.25, 1510)))
    throw new InvalidLayout('詰所裏の河岸道が通れない')
  if (
    g.template === 1 &&
    g.houses.filter((h) => h.name === '納屋' && distance(h, at(527, 1525)) < 14).length < 3
  )
    throw new InvalidLayout('畑道沿いの納屋不足')
  if (
    g.template === 2 &&
    (!blocked(g, at(568, 1520)) ||
      barrier(g, at(568, 1518), at(568, 1525))?.name !== '水車小屋の堰')
  )
    throw new InvalidLayout('粉屋の堰がない')
}
