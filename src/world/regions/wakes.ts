import { least } from '../../core/math.ts'
import type { Pos, Site } from '../site.ts'
import { mouths } from './heart/index.ts'

// 倒れた主人公が目を覚ます所と、その時に向いている向き。街道から土地へ入る口の道端に置く。
type Wake = { x: number; y: number; turn: number }
export const wakes: Readonly<Record<string, readonly Wake[]>> = {
  ferry: [{ x: 128, y: 317.4, turn: 0 }],
  village: [
    { x: 362, y: 261, turn: -0.4 },
    { x: 500, y: 236, turn: 3.1 },
    { x: 409, y: 300, turn: -1.2 },
  ],
  field: [
    { x: 485, y: 479, turn: 1.4 },
    { x: 670, y: 609, turn: 2.8 },
    { x: 538, y: 884, turn: -1.1 },
  ],
  marsh: [
    { x: 700, y: 592, turn: -0.4 },
    { x: 843, y: 534, turn: 2.8 },
  ],
  mine: [
    { x: 945, y: 514, turn: -0.1 },
    { x: 1087, y: 488, turn: 2.9 },
  ],
  city: [
    { x: 899, y: 282, turn: 1 },
    { x: 1056, y: 331, turn: 2.7 },
  ],
  forest: [
    { x: 1283, y: 467, turn: -1.3 },
    { x: 1279, y: 279, turn: 1.3 },
  ],
  fortress: [
    { x: 1164, y: 268, turn: -1.2 },
    { x: 1241, y: 258, turn: -2.2 },
  ],
  flower: [
    { x: 1166, y: 785, turn: 1.9 },
    { x: 1105, y: 834, turn: -0.2 },
  ],
}
// 倒れた土地の口のうち、いちばん近い所。街道で倒れた時は、近くの土地の口になる。
export function wakeOf(s: Site, region: string, from: Pos): Pos & { turn: number } {
  if (region === 'heart') return mouths(s).gate
  const at = least(wakes[region] ?? Object.values(wakes).flat(), (p) =>
    Math.hypot(p.x - from.x, p.y - from.y),
  )!
  return { layer: 0, ...at, z: s.ground(at.x, at.y, 0) }
}
