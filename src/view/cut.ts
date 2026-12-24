import type { Paint } from './paint'
import { hut } from '../game/hut'
import { ajar } from '../game/hinges'
import { inside, mapVersion } from '../world/district'
import { gap, nearby, propRevision } from '../world/space'
import type { Game, House, Pos, Prop } from '../game/model'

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

// 覗いている開口、または正面に立っている開いた戸口。中へ向かう向きと、目を寄せる位置を返す。
export type Opening = Pos & { id: string; angle: number; room: House | undefined }
export function opening(g: Game): Opening | undefined {
  const p = g.player
  if (p.hp <= 0) return undefined
  for (const b of nearby(g, p, 1.2)) {
    const peeking = p.peek === b.id
    const passage = b.kind === 'door' && (b.hp <= 0 || ajar(g, b) > 0) && gap(p, b) < 0.9
    if (!peeking && !passage) continue
    const across = b.w >= b.h
    const side = Math.sign(across ? p.y - b.y : p.x - b.x) || 1
    const u = across ? 0 : -side,
      v = across ? -side : 0
    if (!peeking && Math.cos(p.angle) * u + Math.sin(p.angle) * v < 0.4) continue
    const beyond = { x: b.x + u * 0.9, y: b.y + v * 0.9, floor: b.floor }
    const room = inside(g, beyond)
    // 戸板は蝶番の側に残る。目は戸先の隙間へ寄せる。
    const slit = b.kind === 'door' && b.hp > 0 && !b.open ? (1 - ajar(g, b)) / 2 : 0
    const back = Math.min(b.w, b.h) / 2
    return {
      id: b.id,
      floor: b.floor,
      x: b.x + (across ? b.w * slit : -u * back),
      y: b.y + (across ? -v * back : b.h * slit),
      angle: Math.atan2(v, u),
      room: room && room.id !== inside(g, p)?.id ? room : undefined,
    }
  }
  return undefined
}
// 屋内の距離まで寄る場所。通りすがりに切り替わらないよう、開いた戸口の前では寄らない。
export const closeUp = (g: Game) =>
  g.player.floor < 0 || !!inside(g, g.player) || (!!g.player.peek && !!opening(g)?.room)
