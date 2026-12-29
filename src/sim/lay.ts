import { lieTurn } from '../core/lie.ts'
import { clamp, wrap } from '../core/math.ts'
import type { Game } from './game.ts'

type Body = { layer: number; x: number; y: number; z: number; facing: number; fell?: number }
const long = 0.95,
  wide = 0.5
// 倒れた体が横たわる向き。
export const lieOf = ({ facing, fell }: Body) =>
  facing + (fell === undefined ? 0 : lieTurn(wrap(fell - facing)))
type Spot = Pick<Body, 'layer' | 'x' | 'y' | 'z'>
// 真ん中から、壁に当たるまでの長さ。
export function room(g: Game, b: Spot, way: number, most: number) {
  const c = Math.cos(way),
    s = Math.sin(way)
  for (let t = 0; t < most; t += 0.1) {
    const next = Math.min(most, t + 0.1)
    if (!g.space.free(b.layer, b.x + c * next, b.y + s * next, b.z + 0.1, 0.06, 0.3)) return t
  }
  return most
}
// 両側へ広がる物の端が壁に掛かる時は、反対側へずらす。狭い所では、壁と壁の真ん中にする。
export function apart(g: Game, b: Spot, way: number, most: number, step: number) {
  const ahead = room(g, b, way, most),
    behind = room(g, b, way + Math.PI, most)
  if (ahead === most && behind === most) return
  const want = ahead < most && behind < most ? (ahead - behind) / 2 : ahead - behind,
    by = clamp(want, -step, step),
    x = b.x + Math.cos(way) * by,
    y = b.y + Math.sin(way) * by
  // 段や縁から落とさない。
  const z = g.space.stand(b.layer, x, y, b.z, 0.4)
  if (Math.abs(z - b.z) > 0.12) return
  b.x = x
  b.y = y
  b.z = z
}
// 倒れる間に、頭と足と腕が壁を突き抜けない所へ体をずらす。
export function lay(g: Game, b: Body, step: number) {
  const lie = lieOf(b)
  apart(g, b, lie, long, step)
  apart(g, b, lie + Math.PI / 2, wide, step)
}
