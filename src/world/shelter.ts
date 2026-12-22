// 11A。各家の食器棚・武器架側の窓の前に、外からも話せる奥の小部屋を仕切る。
import { type Land, type Prop, pos, distance } from '../game/model'
import { at, shoals } from './terrain'
import { barrier, blocked } from './space'
import { InvalidLayout } from './alternative'
import { stack } from '../game/catalog'

export const lodging = [
  ['A-resident', 'A-h1', '山の炉は朝の八時に水車が回り、夕方四時に止まる'],
  ['E-resident', 'E-h0', '南の荷揚げ場から坂へ、空の荷車を二人で押した跡がある'],
  ['F-resident', 'F-h0', '舟を出す前に水を叩くと、浅瀬に縄が浮く'],
] as const

export function shelters(g: Land) {
  // 再出発でも種火を作れるよう各地に一つ。町では運河沿いの倉庫を使う。
  for (const id of ['A-h0', 'B-h0', 'C-h0', 'D-h0', 'E-h2', 'F-h0']) {
    const oven = g.props.find((b) => b.kind === 'hearth' && b.house === id)
    if (!oven) throw new InvalidLayout('炉がない ' + id)
    oven.items.push(stack(oven.id + '-flint', 'flint'))
  }
  g.props.push({
    ...at(shoals[1]!.x, 1608.25),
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
  }
}

// 窓の両側・作業場・中央の折り返しを、住民と同じ半径で確認する。
export function checkShelters(g: Land) {
  for (const [id, house] of lodging) {
    const room = g.houses.find((h) => h.id === house)!
    const owner = g.actors.find((a) => a.id === id)!
    const side = Math.sign(owner.home.x - room.x)
    const window = at(room.x + (side * room.w) / 2, room.y)
    const outside = at(window.x + side * 0.6, window.y)
    const fail = () => {
      throw new InvalidLayout('住民の戸口か窓が塞がっている ' + id)
    }
    if (
      !owner.work ||
      distance(owner, owner.work) > 0 ||
      distance(owner.home, outside) >= 1.5 ||
      blocked(g, outside) ||
      barrier(g, outside, owner.home, 'sight') ||
      barrier(g, outside, owner.home)?.kind !== 'window' ||
      !g.props.some((b) => b.id === id + '-door' && b.barred && b.hp > 0)
    )
      fail()
    for (const end of [owner.home, owner.work!]) {
      for (let k = 0; k <= 24; k++)
        if (
          blocked(g, at(room.x + ((end.x - room.x) * k) / 24, room.y + ((end.y - room.y) * k) / 24))
        )
          fail()
    }
  }
}
