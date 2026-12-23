// 各家の食器棚・武器架側の窓の前に、外からも話せる奥の小部屋を仕切る。
import { type Land, type Pos, type Prop, pos, distance } from '../game/model'
import { boyId, husbandId, motherId } from '../game/folk'
import { at, shoals } from './terrain'
import { barrier, blocked } from './space'
import { InvalidLayout } from './alternative'
import { stack } from '../game/catalog'

export const lodging = [
  ['D-resident', 'D-h2', '傷は夕方までに見せること。夜は窓から'],
  ['A-resident', 'A-h1', '山の炉は朝の八時に水車が回り、夕方四時に止まる'],
  ['E-resident', 'E-h0', '南の荷揚げ場から坂へ、空の荷車を二人で押した跡がある'],
  ['F-resident', 'F-h0', '舟を出す前に水を叩くと、浅瀬に縄が浮く'],
] as const

export function inner(g: Land, id: string, house: string) {
  const room = g.houses.find((h) => h.id === house)
  const door = g.props.find((b) => b.id === id + '-door')
  if (!room || !door) return undefined
  const side = Math.sign(door.x - room.x)
  return { home: at(room.x + (side * room.w) / 2 - side * 0.72, room.y), side }
}
// 家具の間で、体を横にできる場所。
function clearing(g: Land, x: number, y: number, away?: Pos) {
  const spots = [-1, 0, 1].flatMap((v) => [-1.4, -0.7, 0, 0.7, 1.4].map((u) => at(x + u, y + v)))
  return spots.find((p) => !blocked(g, p, 0.45) && (!away || distance(p, away) > 1.2))
}
function villagers(g: Land) {
  const barn = g.houses.find((h) => h.id === 'D-h1')!
  const bed = clearing(g, barn.x, barn.y - 0.6)
  const straw = bed && clearing(g, barn.x, barn.y + 0.8, bed)
  // 昼は広場の端で、死者と同じように立っている。納屋までまっすぐ帰れる所を選ぶ。
  const open = (p: Pos) =>
    Array.from({ length: 42 }, (_, i) => at(p.x + ((barn.x - p.x) * i) / 41, p.y)).every(
      (v) => !blocked(g, v, 0.36),
    )
  const queue = [1512.5, 1512, 1513, 1511.5]
    .flatMap((y) => [505.5, 506.5, 504.5, 507.5, 513].map((x) => at(x, y)))
    .find(open)
  if (!bed || !straw || !queue) throw new InvalidLayout('ティルの居場所がない')
  g.actors.push(
    {
      id: boyId,
      name: 'ティル',
      hp: 40,
      ...queue,
      home: straw,
      work: queue,
      angle: Math.PI,
      items: [],
    },
    // 前の晩に息を引き取った。灯がなければ、二日目の夜に起き上がる。
    {
      id: motherId,
      name: '歩く死者',
      was: 'ティルの母',
      hp: 0,
      ...bed,
      home: pos(bed),
      angle: 0,
      items: [],
      diedAt: 27 * 3600,
    },
  )
}
export function shelters(g: Land) {
  // 再出発でも種火を作れるよう各地に一つ。町では運河沿いの倉庫を使う。
  for (const id of ['A-h0', 'B-h0', 'C-h0', 'D-h0', 'E-h2', 'F-h0']) {
    const oven = g.props.find((b) => b.kind === 'hearth' && b.house === id)
    if (!oven) throw new InvalidLayout('炉がない ' + id)
    oven.items.push(stack(oven.id + '-flint', 'flint'))
  }
  g.props.push({
    ...at(shoals[1].x, 1608.25),
    id: 'F-water-note',
    name: '棒で水を叩け。縄が浮いたら岸へ戻れ',
    kind: 'sign',
    w: 0.4,
    h: 0.34,
    hp: 60,
    items: [],
  })
  for (const [id, house, note] of lodging) {
    const room = g.houses.find((h) => h.id === house)!
    const shelf = g.props.find((b) => b.house === house && b.kind === 'shelf')!
    const side = Math.sign(shelf.x - room.x)
    const wallX = room.x + (side * room.w) / 2
    const owner = g.actors.find((a) => a.id === id)!
    owner.work = pos(owner)
    owner.home = at(wallX - side * 0.72, room.y)
    function add(
      kind: Prop['kind'],
      name: string,
      suffix: string,
      x: number,
      y: number,
      w: number,
      h: number,
    ) {
      const b: Prop = {
        id: id + '-' + suffix,
        kind,
        name,
        house,
        ...at(x, y),
        w,
        h,
        hp: kind === 'door' ? 40 : 60,
        items: [],
      }
      g.props.push(b)
      return b
    }
    const door = add('door', '内室の戸', 'door', wallX - side * 1.8, room.y, 0.16, 1.68)
    door.barred = true
    door.open = false
    for (const s of [-1, 1])
      for (const i of [0, 1])
        add(
          'wall',
          '内室の仕切り',
          s + '-' + i,
          wallX - side * (0.45 + 0.9 * i),
          room.y + s * 0.84,
          0.9,
          0.16,
        )
    add('sign', note, 'note', owner.x + 0.96, owner.y, 0.4, 0.34)
    if (id !== 'E-resident') continue
    // ベルタは奥の部屋に夫をつなぎ、自分は手前で寝る。
    g.actors.push({
      id: husbandId,
      name: '歩く死者',
      was: 'ベルタの夫',
      risen: true,
      hp: 45,
      ...owner.home,
      home: pos(owner.home),
      bound: 0.75,
      angle: side > 0 ? Math.PI : 0,
      items: [],
    })
    const rest = [1.4, 1, 0.6, 0]
      .map((d) => at(room.x - side * d, room.y))
      .find((p) => !blocked(g, p))
    if (!rest) throw new InvalidLayout('ベルタの寝床がない')
    owner.home = rest
  }
  villagers(g)
}

// 窓の両側・作業場・中央の折り返しを、住民と同じ半径で確認する。
export function checkShelters(g: Land) {
  for (const [id, house] of lodging) {
    const room = g.houses.find((h) => h.id === house)!
    const owner = g.actors.find((a) => a.id === id)!
    const den = inner(g, id, house)!
    const { side } = den
    const window = at(room.x + (side * room.w) / 2, room.y)
    const outside = at(window.x + side * 0.6, window.y)
    const fail = () => {
      throw new InvalidLayout('住民の戸口か窓が塞がっている ' + id)
    }
    if (
      !owner.work ||
      distance(owner, owner.work) > 0 ||
      distance(den.home, outside) >= 1.5 ||
      blocked(g, outside) ||
      barrier(g, outside, den.home, 'sight') ||
      barrier(g, outside, den.home)?.kind !== 'window' ||
      !g.props.some((b) => b.id === id + '-door' && b.barred && b.hp > 0)
    )
      fail()
    for (const end of [owner.home, den.home, owner.work!]) {
      for (let k = 0; k <= 24; k++)
        if (
          blocked(g, at(room.x + ((end.x - room.x) * k) / 24, room.y + ((end.y - room.y) * k) / 24))
        )
          fail()
    }
  }
}
