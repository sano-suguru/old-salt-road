import type { Game, Prop } from '../src/game/model'
import { distance } from '../src/game/model'
import { step } from '../src/game/simulation'
import { swap, transfer, work } from '../src/game/items'
import { at } from '../src/world/terrain'
import { blocked } from '../src/world/space'
import { choices, reach } from '../src/ui/interact'

// 種518の工兵。井戸脇の家と橋までの移動を省き、現地の板と穀物で水車を使う。
export function grind(g: Game, record: (name: string, b: Prop) => void) {
  const p = g.player
  function stand(x: number, y: number) {
    Object.assign(p, at(x, y))
    if (blocked(g, p)) throw Error('足場 ' + [x, y])
  }
  const act = (name: string, title: string) => {
    const objects = reach(g)
    const b = objects.find((t) => t.name === name)
    if (!b || !('kind' in b)) throw Error('手が届かない ' + name + ' ' + objects.map((t) => t.id))
    const options = choices(g, b, () => {})
    const action = options.find((a) => a.name.includes(title))
    if (!action) throw Error(title + ' ' + options.map((a) => a.name))
    action.start()
    return b
  }
  stand(510.4, 1503.7)
  const chest = act('木箱', '中身を見る')
  transfer(g, chest.items.find((s) => s.item === 'grain')!.id, chest, 2)
  swap(g)
  stand(569.64, 1514.92)
  const mill = g.props.find((b) => b.name === '水車')!
  const input = { x: 0, y: 0, aim: mill, run: false, attack: false, guard: false, push: false }
  function advance(n: number) {
    for (let i = 0; i < n; i++) {
      const foe = mill.ready && g.actors.find((a) => a.hp > 0 && distance(a, p) <= 1.38)
      step(g, foe ? { ...input, aim: foe, attack: p.stamina >= 16 } : input)
    }
    if (!p.hp)
      throw Error(
        '作業中に死亡 ' +
          JSON.stringify(
            g.actors.filter((a) => distance(a, p) < 4).map((a) => [a.name, a.hp, a.x, a.y]),
          ),
      )
  }
  const wall = act('木壁', '外す')
  advance(work(g)?.left ?? 0)
  if (wall.hp) throw Error(wall.id + ' ' + g.notice)
  record('broken', mill)
  act('水車', '水車を直す')
  advance(240)
  if (!mill.stage) throw Error('補修失敗 ' + g.notice)
  swap(g)
  record('idle', mill)
  act('水車', '穀物')
  if (!mill.ready) throw Error('投入失敗 ' + g.notice)
  record('feed', mill)
  advance(9)
  record('flow', mill)
  advance(366)
  record('half', mill)
  advance(374)
  record('last', mill)
  advance(1)
  record('done', mill)
  act('水車', '取り出す')
  record('ground', mill)
  const bag = g.props.at(-1)!
  if (bag.kind !== 'bag' || bag.items[0]?.item !== 'flour') throw Error(g.notice)
  transfer(g, bag.items[0].id, bag)
  record('taken', mill)
}
