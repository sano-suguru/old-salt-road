import { construct, type Part } from '../src/game/build'
import { stack, swap, work } from '../src/game/items'
import { pos, uid, type Game } from '../src/game/model'
import { step } from '../src/game/simulation'
import { addProp } from '../src/world/space'

// アルブルック村の井戸の東に一枚屋根の寝床を作る。資材集めだけを省く。
export function leanTo(g: Game) {
  const from = { ...pos(g.spawn), x: g.spawn.x + 0.5, y: g.spawn.y + 0.5 }
  const at = { ...from, x: from.x + 1 }
  const idle = { x: 0, y: 0, aim: at, push: false, run: false, attack: false, guard: false }
  Object.assign(g.player, from)
  swap(g)
  function put(part: Part, item?: string, count = 1) {
    if (item)
      addProp(g, {
        ...from,
        id: uid(g),
        kind: 'bag',
        name: '置いた荷',
        hp: 1,
        w: 0.35,
        h: 0.35,
        items: [stack(uid(g), item, count)],
      })
    construct(g, part, at, 0)
    const left = work(g)?.left
    if (!left) throw Error(part + ' ' + g.notice)
    for (let i = 0; i < left; i++) step(g, idle)
    const piece = g.props.at(-1)!
    if (piece.kind !== part) throw Error(part + ' ' + g.notice)
    return piece
  }
  put('floor', 'plank', 2)
  const post = put('post', 'log', 1)
  const roof = put('roof', 'plank', 2)
  g.player.items.push(stack(uid(g), 'cloth', 4), stack(uid(g), 'straw', 2))
  const bed = put('bed')
  swap(g)
  return { idle, bed, roof, post, at, from }
}
