import type { Space } from '../world/space.ts'

export type Rungs = { layer: number; x: number; y: number; z1: number; turn: number }
// 梯子を登り切って降り立つ所。正面、左右、後ろの順に、近くから探す。
// 立てる床がない梯子は、立て掛けてあるだけの物で、登っても行き先がない。
export function summit(space: Space, c: Rungs) {
  for (const side of [0, 0.5, -0.5, 1, -1, 2])
    for (const far of [0.55, 0.85, 1.15]) {
      const a = c.turn + (side * Math.PI) / 2,
        x = c.x + Math.cos(a) * far,
        y = c.y + Math.sin(a) * far
      const z = space.stand(c.layer, x, y, c.z1 + 0.35)
      if (Math.abs(z - c.z1) < 0.7 && space.free(c.layer, x, y, z, 0.27, 1.7)) return { x, y, z }
    }
  return undefined
}
