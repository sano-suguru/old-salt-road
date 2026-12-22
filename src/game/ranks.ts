import { cartInPath } from './transport'
import { radius } from './impact'
import { blocked } from '../world/space'
import { human } from './strikes'
import type { Actor, Game, Pos } from './model'

// 半径0.3mの両者と、腕を振る余地を合わせた中心間の距離。
const spacing = 0.8
const margin = 1.9
const index = (x: number, y: number, floor: number) => x + y * 1024 + floor * 1048576

// 移動中の人型だけが使う。同じ固定更新中は最大0.12mしか歩かないので、
// 最初に歩いた時の4m格子の両端を1.9m余分に探せば隣の区画へ出た体にも届く。
export class Ranks {
  private cells?: Map<number, Actor[]>
  private actors: Actor[]
  readonly close: Actor[] = []
  count = 0
  constructor(actors: Actor[]) {
    this.actors = actors
  }
  near(a: Actor) {
    if (this.actors.length < 2) return undefined
    if (!this.cells) {
      const cells = (this.cells = new Map<number, Actor[]>())
      for (const b of this.actors) {
        // 起き上がる前の36 tickも、生きている限り一人分の足場を使う。
        if (!human(b) || b.hp <= 0) continue
        const key = index(Math.floor(b.x / 4), Math.floor(b.y / 4), b.floor)
        const occupants = cells.get(key)
        if (occupants) occupants.push(b)
        else cells.set(key, [b])
      }
    }
    // 各歩ごとに長さを0に戻すと領域が捨てられるため、このtick内だけ上書きする。
    const close = this.close
    let count = 0
    const ax = a.x,
      ay = a.y,
      floor = a.floor
    const right = Math.floor((ax + margin) / 4),
      bottom = Math.floor((ay + margin) / 4)
    const top = Math.floor((ay - margin) / 4)
    for (let x = Math.floor((ax - margin) / 4); x <= right; x++)
      for (let y = top; y <= bottom; y++) {
        const occupants = this.cells.get(index(x, y, floor))
        if (!occupants) continue
        for (const b of occupants)
          if (b !== a && Math.abs(b.x - ax) < margin && Math.abs(b.y - ay) < margin)
            close[count++] = b
      }
    this.count = count
    return count ? this : undefined
  }
}

const square = (a: Pos, b: Pos) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2
// 主人公の歩行と同じ0.55mを保つ。旧記録で既に近ければ離れる一歩は許す。
function leansOnPlayer(g: Game, before: Pos, next: Pos) {
  const p = g.player
  if (p.floor !== next.floor) return false
  const d = square(p, next)
  return d < 0.55 ** 2 && d < square(p, before)
}

function crowded(near: Ranks, before: Pos, next: Pos) {
  let front: Actor | undefined,
    gap = spacing ** 2
  for (let i = 0; i < near.count; i++) {
    const b = near.close[i]!
    const d = square(next, b)
    // 重なったままの旧記録からは、今より離れる方向へ出られる。
    if (d > gap || (d === gap && (!front || front.id < b.id)) || d >= square(before, b)) continue
    gap = d
    front = b
  }
  return front
}

function occupied(near: Ranks, front: Pos, flank: Pos) {
  for (let i = 0; i < near.count; i++) {
    const b = near.close[i]!
    if (b !== front && square(flank, b) < spacing ** 2) return true
  }
  return false
}

// 壁に沿って滑った結果を含め、前列を踏む一歩だけを横へ回す。
// 既に構えた個体を押さず、次の攻撃の向きや時刻も予約しない。
export function separate(g: Game, a: Actor, before: Pos, step: number, ranks: Ranks) {
  const walker = human(a)
  const cart = g.player.ride && !a.z ? cartInPath(g, before, a, radius(a)) : undefined
  if (!walker && !cart) return false
  if (leansOnPlayer(g, before, a)) {
    a.x = before.x
    a.y = before.y
    return true
  }
  // 握った車を盾にしても、横が空いていれば前列と同じように回り込める。
  const near = walker ? ranks.near(a) : undefined
  const front = cart ?? (near && crowded(near, before, a))
  if (!front) return false
  const clearance = cart ? cart.w / 2 + radius(a) : spacing
  const x = front.x - before.x,
    y = front.y - before.y
  const gap = Math.hypot(x, y)
  const dx = Math.cos(a.angle),
    dy = Math.sin(a.angle)
  const cross = x * dy - y * dx
  // 旧記録で既に重なった体は、狭い円を描いて前後が入れ替わらないよう
  // 進路に直角に抜けてから、前列の輪郭に沿って回る。
  const u = gap < clearance ? dx : x / gap,
    v = gap < clearance ? dy : y / gap
  const side = Math.abs(cross) < 1e-8 ? (a.id < front.id ? -1 : 1) : Math.sign(cross)
  a.x = before.x
  a.y = before.y
  // 曲がり角の目印を先頭が占めている間は、目印の両側を往復しない。
  if (!cart && a.combat?.waypoint && square(a.combat.waypoint, front) < spacing ** 2) return true
  for (const turn of [side, -side]) {
    // 横を回り始める前に一人分先の肩口を調べる。両脇が戸枠なら並んで待つ。
    // 既に回り込んだ後は、毎tick左右に足を踏み替えない。
    if (Math.abs(cross) < 0.16) {
      const flank = {
        x: front.x - v * turn * clearance,
        y: front.y + u * turn * clearance,
        floor: a.floor,
      }
      if (
        (near && occupied(near, front, flank)) ||
        blocked(g, flank, radius(a), a.name === '這う死者')
      )
        continue
    } else if (turn !== side) return true
    const point = { x: before.x - v * turn * step, y: before.y + u * turn * step, floor: a.floor }
    if (
      leansOnPlayer(g, before, point) ||
      (near && crowded(near, before, point)) ||
      (g.player.ride && cartInPath(g, before, point, radius(a))) ||
      blocked(g, point, radius(a), a.name === '這う死者')
    )
      continue
    a.x = point.x
    a.y = point.y
    return true
  }
  return true
}
