import { pos, type Game, type Pos } from './model'
import { blocked, nearby } from '../world/space'

// 桟橋は北岸にあり、二艘が並べる幅まで接岸できる。
export function landing(g: Game, b: Pos): Pos | undefined {
  const pier = nearby(g, b, 4).find(
    (p) => p.name === '桟橋' && Math.abs(p.x - b.x) <= 3 && b.y - p.y <= 1.5,
  )
  if (!pier) return undefined
  const at = { ...pos(b), y: pier.y }
  return blocked(g, at) ? undefined : at
}
