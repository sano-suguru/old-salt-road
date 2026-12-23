import { preview, type Part } from '../src/game/build'
import { swap, stack } from '../src/game/items'
import { actions } from '../src/game/life'
import { uid, type Game } from '../src/game/model'
import { addProp, blocked } from '../src/world/space'
import { at } from '../src/world/terrain'

// 北の川の西岸に、曲がった岸と木壁に挟まれた通路を作る。
// 最後の木壁以外の材料集めと作業時間は省き、建築の可否は部材ごとに調べる。
export function riverBank(g: Game, layout: 'bend' | 'straight' | 'bridges' = 'bend') {
  const straight = layout !== 'bend'
  const shift = layout === 'bridges' ? 63 : 0
  swap(g)
  function put(part: Part, x: number, y: number, turn = 0) {
    const tile = at(x + 0.5, y + 0.5 + shift)
    if (part !== 'bed') Object.assign(g.player, tile)
    if (blocked(g, g.player)) throw Error('作業位置に立てない')
    const { b, error } = preview(g, part, tile, turn)
    if (error) throw Error(part + ' ' + x + ' ' + y + ' ' + error)
    b.id = uid(g)
    addProp(g, b)
    return b
  }
  const turn = straight ? 1 : 3
  const gap = straight ? 407 : 417
  const x = straight ? 434 : 433
  for (let y = straight ? 391 : 388; y < (straight ? 416 : 419); y++) {
    put('floor', x, y)
    if (y !== gap) put('wall', x, y, turn)
  }
  if (straight) put('floor', 435, 396)
  else
    for (const y of [388, 418]) {
      put('floor', 434, y)
      for (const col of [433, 434]) put('wall', col, y, y === 388 ? 0 : 2)
    }
  Object.assign(g.player, straight ? at(435.5, 397.5 + shift) : at(434.5, 389.5))
  const bed = straight ? put('bed', 435, 396) : put('bed', 433, 389)
  actions(g, bed)
    .find((a) => a.name.includes('帰還先'))!
    .start()
  if (g.player.bed !== bed.id) throw Error(g.notice)
  const site = at(x + 0.5, gap + 0.5 + shift)
  const outside = straight ? site : at(432.5, 417.5)
  Object.assign(g.player, outside)
  addProp(g, {
    ...outside,
    id: uid(g),
    name: '置いた荷',
    kind: 'bag',
    hp: 1,
    w: 0.35,
    h: 0.35,
    items: [stack(uid(g), 'plank', 2), stack(uid(g), 'plank')],
  })
  const idle = { x: 0, y: 0, run: false, push: false, guard: false, attack: false, aim: site }
  return { bed, site, idle, turn }
}
