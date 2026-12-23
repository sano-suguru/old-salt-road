import type { Land, Pos } from '../src/game/model'
import { projection } from '../src/view/projection'
import { blocked } from '../src/world/space'

// 画面の右から右回りに並べた、8方向の移動キー。
const compass = [['d'], ['d', 's'], ['s'], ['a', 's'], ['a'], ['a', 'w'], ['w'], ['d', 'w']]

// 地図の上の向き (dx, dy) へ進む方向キー。望む向きに近い順に、角や壁へ当たらないものを選ぶ。
export function heading(g: Land, p: Pos, dx: number, dy: number, angle = 30) {
  const lens = projection(angle, 24)
  const v = lens.project(dx, dy, 0)
  const wish = Math.atan2(v.y, v.x) / (Math.PI / 4)
  const near = Math.round(wish)
  const side = Math.sign(wish - near) || 1
  const free = [near, near + side, near - side].find((n) => {
    const to = lens.unproject(Math.cos((n * Math.PI) / 4), Math.sin((n * Math.PI) / 4), 0)
    const r = Math.hypot(to.x, to.y)
    return [0.15, 0.3].every(
      (d) => !blocked(g, { x: p.x + (to.x / r) * d, y: p.y + (to.y / r) * d, floor: p.floor }),
    )
  })
  return compass[((free ?? near) + 8) % 8]!
}
