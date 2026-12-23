import { sleepingTorch } from './bedding'
import type { Game } from './model'

// 主人公の前と右が正。副手の握りと芯の高さを、描画と消火に使う。
export const torchGrip = { u: 0.23, v: -0.34, tip: 1.45 }

export function torchPoint(g: Game) {
  const post = sleepingTorch(g)
  if (post) return post
  const p = g.player,
    c = Math.cos(p.angle),
    s = Math.sin(p.angle)
  const { u, v, tip } = torchGrip
  return {
    x: p.x + u * c - v * s,
    y: p.y + u * s + v * c,
    floor: p.floor,
    z: 0.075 + tip * (p.crouch ? 0.78 : 1),
  }
}
