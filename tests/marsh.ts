import type { Game } from '../src/game/model'
import { transfer } from '../src/game/items'
import { at } from '../src/world/terrain'
import { parse } from '../src/save/check'
import { hands, type Capture } from './hands'

// 市壁の町から来た道を南へ。最初の分岐からは戦闘、戸、保存も含め毎tickを進める。
export function visitLanding(game: Game, show?: Capture) {
  Object.assign(game.player, at(2489, 1570))
  const watch = hands(game)
  watch.walk(2491, 1576)
  watch.walk(2491, 1587)
  watch.walk(2498, 1587)
  show?.(game, 'street', 210, 16)
  watch.walk(2498, 1590.42)
  watch.act('板戸', '開ける')
  watch.walk(2498, 1593.7)
  watch.walk(2498.58, 1593.7)
  const bag = watch.act('旅袋', '中身を見る')
  const rope = bag.items.find((s) => s.item === 'rope')!
  transfer(game, rope.id, bag)
  watch.walk(2498, 1593.7)
  watch.walk(2498, 1597.5)
  watch.act('裏木戸', '横木を抜く')
  watch.act('裏木戸', '開ける')
  watch.walk(2498, 1601)
  show?.(game, 'outside', 30, 24)
  const g = parse(JSON.stringify(game))
  const { walk, act, defend } = hands(g)
  walk(2493, 1602)
  walk(2491, 1594)
  walk(2491, 1587)
  walk(2512, 1587)
  walk(2512, 1590.45)
  act('板戸', '開ける')
  defend(420)
  walk(2512, 1594)
  defend(360)
  walk(2512, 1597.5)
  act('裏木戸', '横木を抜く')
  act('裏木戸', '開ける')
  walk(2512, 1602)
  show?.(g, 'yard', 30, 24)
  walk(2512, 1607)
  walk(2528, 1607)
  show?.(g, 'flags', 30, 12, true)
  walk(2540, 1607)
  walk(2540, 1613.4)
  const boat = act('川舟', '中身を見る')
  transfer(g, rope.id, boat)
  show?.(g, 'ties', 30, 16)
  return { g, boat, rope }
}
