import type { Game, House } from '../src/game/model'
import { transfer } from '../src/game/items'
import { at } from '../src/world/terrain'
import { parse } from '../src/save/check'
import { depthOf, lotPoint, streetPoint } from '../src/world/frontage'
import { beside } from './stroll'
import { hands, type Capture } from './hands'

const front = (h: House) => lotPoint(h, 0, depthOf(h) / 2 + 1.1)
const back = (h: House, depth: number) => lotPoint(h, 0, -depthOf(h) / 2 + depth)

// ローデンの町から来た道を南へ。最初の分岐からは戦闘、戸、保存も含め毎tickを進める。
export function visitLanding(game: Game, show?: Capture) {
  const home = (id: string) => game.houses.find((h) => h.id === id)!
  const ferry = home('F-h3'),
    shed = home('F-h4')
  Object.assign(game.player, at(2489, 1570))
  const watch = hands(game)
  watch.to(streetPoint(ferry))
  show?.(game, 'street', 210, 16)
  watch.to(front(ferry))
  watch.act('板戸', '開ける')
  const store = game.props.find(
    (b) => b.house === ferry.id && b.items.some((s) => s.item === 'rope'),
  )!
  watch.to(beside(game, store, game.player))
  watch.act(store.name, '中身を見る')
  const rope = store.items.find((s) => s.item === 'rope')!
  show?.(game, 'shelf', 210, 24)
  transfer(game, rope.id, store)
  watch.to(back(ferry, 1))
  watch.act('裏木戸', '横木を抜く')
  watch.act('裏木戸', '開ける')
  watch.to(back(ferry, -2.5))
  show?.(game, 'outside', 30, 24)
  const g = parse(JSON.stringify(game))
  const { to, act } = hands(g)
  // 隣の舟小屋の表には死者が溜まっている。堤側を通って避ける。
  to(back(shed, -3.5))
  show?.(g, 'yard', 30, 24)
  to(at(2528, 1607))
  show?.(g, 'flags', 30, 12, true)
  to(at(2540, 1613.4))
  const boat = act('川舟', '中身を見る')
  transfer(g, rope.id, boat)
  show?.(g, 'ties', 30, 16)
  return { g, boat, rope, storeId: store.id }
}
