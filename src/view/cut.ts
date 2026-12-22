import type { Paint } from './paint'
import { hut } from '../game/hut'
import { mapVersion } from '../world/district'
import { propRevision } from '../world/space'
import type { Game, House, Prop } from '../game/model'

export function lowered(p: Paint, b: Prop, home: House | undefined, cut: boolean) {
  if (!cut) return false
  const { x, y } = b,
    vertical = b.w < b.h
  const back = vertical ? p.sin : p.cos
  const near = home ? (vertical ? x - home.x : y - home.y) * back > 0 : true
  // 回り込んだ時は噴出口に面した壁も腰の高さまで退ける。
  const facingVent =
    vertical && ((home?.id === 'C-h2' && x < home.x) || (home?.id === 'C-h0' && x > home.x))
  return near || facingVent
}

// 壁と屋根を退ける範囲は休むときと同じ部屋。移動中も毎フレーム
// 床をたどらず、立ち位置の格子か建築の状態が変わった時だけ調べ直す。
const rooms = new WeakMap<
  Game,
  {
    x: number
    y: number
    floor: number
    revision: number
    version: number
    room: ReturnType<typeof hut>
  }
>()
export function cutHut(g: Game, p: Paint, cut: Set<string>) {
  const player = g.player
  const x = Math.floor(player.x),
    y = Math.floor(player.y),
    floor = player.floor
  const revision = propRevision(g),
    version = mapVersion(g)
  let cache = rooms.get(g)
  if (
    !cache ||
    cache.x !== x ||
    cache.y !== y ||
    cache.floor !== floor ||
    cache.version !== version ||
    cache.revision !== revision
  ) {
    cache = { x, y, floor, version, revision, room: hut(g, { x: x + 0.5, y: y + 0.5, floor }) }
    rooms.set(g, cache)
  }
  if (!cache.room) return
  for (const b of cache.room.edges) {
    if ((b.w < b.h ? (b.x - player.x) * p.sin : (b.y - player.y) * p.cos) > 0) cut.add(b.id)
  }
  for (const roof of cache.room.roofs) cut.add(roof.id)
}
