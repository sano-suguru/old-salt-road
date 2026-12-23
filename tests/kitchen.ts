import { preview } from '../src/game/build'
import { swap } from '../src/game/items'
import { pos, uid, type Game } from '../src/game/model'
import { addProp } from '../src/world/space'

// 井戸の東。金槌を持って一歩寄り、床から順に置く。資材集めと建築時間は省く。
export function kitchen(g: Game) {
  const at = { ...pos(g.spawn), x: g.spawn.x + 1.5, y: g.spawn.y + 0.5 }
  const from = pos(g.player)
  Object.assign(g.player, { ...at, x: at.x - 1 })
  swap(g)
  function place(kind: 'floor' | 'post' | 'roof' | 'hearth') {
    const { b, error } = preview(g, kind, at, 0)
    if (error) throw Error(b.name + '　' + error)
    b.id = uid(g)
    addProp(g, b)
    return b
  }
  place('floor')
  const post = place('post')
  const roof = place('roof')
  const oven = place('hearth')
  oven.fuel = g.time + 3600
  // 炉と支柱の両方へ手が届き、崩れる屋根の下からは外れた所。
  swap(g)
  Object.assign(g.player, from)
  return { oven, post, roof }
}
