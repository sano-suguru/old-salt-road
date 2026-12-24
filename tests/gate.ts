import { distance, type Actor, type Game } from '../src/game/model'
import type { Controls } from '../src/game/simulation'
import { blocked } from '../src/world/space'
import { at } from '../src/world/terrain'

// 砦内の遠征と空の兜の撮影で同じ攻撃・退避を使う。
// 振り上げたら届かない所まで走って離れ、振り終えた隙にだけ踏み込んで打つ。
export function challenge(g: Game, knight: Actor): Controls {
  const p = g.player
  const d = distance(p, knight)
  const facing = Math.atan2(knight.y - p.y, knight.x - p.x)
  const open = (knight.cooldown ?? 0) > 8 || !!knight.stun
  const hold = { x: 0, y: 0, attack: false, guard: false, push: false, run: false, aim: knight }
  // 息が切れたら持ち場の外まで下がり、整ってから戻る。
  const spent = p.stamina < (d > 3.6 ? 85 : 24)
  if (knight.windup || (!open && d < 2) || spent) {
    const free = (a: number) =>
      [0.4, 0.9, 1.5, 2.2, 3].findIndex((r) =>
        blocked(g, at(p.x + r * Math.cos(a), p.y + r * Math.sin(a), p.floor)),
      )
    const ways = Array.from({ length: 24 }, (_, i) => {
      const a = (i * Math.PI) / 12
      const n = free(a)
      return { a, value: (n < 0 ? 5 : n) - 2.4 * Math.cos(a - facing) }
    })
    const way = ways.reduce((a, b) => (b.value > a.value ? b : a))
    if (d > (spent ? 5.5 : 3)) return hold
    return { ...hold, x: Math.cos(way.a), y: Math.sin(way.a), run: !!knight.windup }
  }
  // 構えていない間は、間合いのすぐ内側で振り上げを誘う。
  const near = d < (open ? 1.3 : 2.1)
  return {
    ...hold,
    x: near ? 0 : Math.cos(facing),
    y: near ? 0 : Math.sin(facing),
    run: open && d > 1.5,
    attack: open && d < 1.5,
  }
}
