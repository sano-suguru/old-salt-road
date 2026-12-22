import type { Prop } from '../game/model'
import { patchStrength } from '../world/masonry'
import { noise } from './palette'
import { type Paint, tone } from './paint'

// 詰め石は積み目を一段ずつずらす。打つたびに割れが両側に伸び、欠けた石を足元に残す。
export function patch(p: Paint, b: Prop, low: boolean) {
  const { x, y, w, hp } = b
  const missing = patchStrength - hp
  for (let j = 0; j < missing * 2; j++) {
    const u = noise(x, j) - 0.5,
      v = noise(y, j) - 0.5
    p.box(
      x + u,
      y + v,
      0.045,
      0.09 + 0.18 * noise(j, 3),
      0.129,
      0.105,
      j % 2 ? 0x888983 : 0xc7c3af,
      0,
      j,
    )
  }
  if (!hp) {
    p.ground(x, y, 0.085, w, 0.38, 0x746553)
    for (const side of [-1, 1]) {
      p.box(x + side * (w / 2 - 0.05), y, 0.08, 0.21, 0.41, 0.24, 0x9d9988)
      p.box(x + side * (w / 2 + 0.035), y, 0.32, 0.14, 0.36, 0.13, 0xc8c1a9)
    }
    return
  }
  const height = low ? 0.42 : 2.54
  p.box(x, y, 0, w, 0.247, height, 0x54585e)
  const rows = low ? 1 : 7
  const split = [0.14, 0.03, -0.19, -0.065, 0.11, -0.08, -0.16, 0.03]
  for (let j = 0; j < rows; j++) {
    const z = (j * height) / rows,
      u = split[j]!,
      v = split[j + 1]!
    for (const side of [-1, 1]) {
      const width = w / 2 - u * side
      const edge = (side * w) / 2
      const notch = j === 3 || (missing >= 2 && j === 2) || (missing === 3 && j === 4)
      const gap = 0.041 + (notch ? missing * 0.055 : 0)
      p.box(
        x + (u + edge + gap * side) / 2,
        y,
        z + 0.025,
        width - gap - 0.018,
        0.286 + noise(j, side) * 0.026,
        height / rows - 0.041,
        tone(0xc2c7c5, 0.78 + 0.26 * noise(j + 5, side)),
      )
      p.rod(
        x + u,
        y + side * 0.163,
        z,
        v - u,
        0,
        height / rows + 0.032,
        0.058 + 0.017 * missing,
        0x363533,
      )
      if (!low && (j === 3 || (j === 1 && missing > 1) || (j === 5 && missing > 0)))
        p.rod(x + u, y + side * 0.165, z, 0.39 * (j === 3 ? -1 : 1), 0, 0.21, 0.064, 0x46423f)
    }
  }
  for (const side of [-1, 1])
    p.box(x + side * (w / 2 - 0.026), y, 0, 0.069, 0.341, height, 0xcfd0c9)
}
