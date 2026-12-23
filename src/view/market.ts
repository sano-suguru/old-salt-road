import { centre } from '../world/terrain'
import { region, type Prop } from '../game/model'
import { type Paint, beam, cream, dark, iron, oak, wood, tone } from './paint'
import { mat, noise } from './palette'

// 荷を持って通り抜けられる低い仕事跡。軒下は通路の奥行きに合わせる。
export function yardTrace(p: Paint, b: Prop) {
  const { x, y } = b
  const job = b.id.split('-')[1]
  const size = b.w / 2
  const turn = (noise(x, y) - 0.5) * 0.58
  const c = Math.cos(turn),
    s = Math.sin(turn)
  function piece(
    u: number,
    v: number,
    z: number,
    w: number,
    d: number,
    h: number,
    color: number,
    angle = 0,
    material = 0,
  ) {
    p.box(
      x + (c * u - s * v) * size,
      y + (s * u + c * v) * size,
      0.047 + z * size,
      w * size,
      d * size,
      h * size,
      color,
      material,
      turn + angle,
    )
  }
  // 踏まれて枯れた草と通りに続く仕事の跡。荒れた縁は作業ごとに異なる。
  if (b.w > 2) {
    const ground = job === 'ore' ? 0x776241 : job === 'grain' ? 0xa68846 : 0x8b733c
    for (let i = 0; i < 16; i++) {
      const r = noise(x, i) - 0.5
      p.ground(
        x + (noise(i, y) - 0.5) * 3.86,
        y + r * 3.45,
        0.006 + i * 0.00055,
        1.58 + noise(i, y + 1),
        0.48 + noise(x + 2, i) * 0.85,
        tone(ground, 1 + r * 0.28),
        mat.leaf,
        turn + r * 1.25,
      )
    }
    const street = b.angle ?? Math.PI / 2,
      ahead = Math.cos(street),
      aside = Math.sin(street)
    for (let i = 0; i < 11; i++) {
      const run = 1.6 + i * 0.51,
        sway = 0.32 * Math.sin(i * 0.41 + turn) + (i % 2 === 0 ? 0.2 : -0.2)
      const u = x + ahead * run + aside * sway,
        v = y + aside * run + ahead * sway
      p.ground(u, v, 0.031, 0.14, 0.28, i % 2 === 0 ? 0x604329 : 0x86603a, 0, turn)
      if (i < 5)
        p.ground(u + 0.3, v, 0.028, 0.11, 0.058, job === 'grain' ? 0xccac4d : 0x855236, 0, i)
    }
  }
  for (let i = 0; i < 10; i++) {
    const u = noise(x, i) - 0.5,
      v = noise(i, y) - 0.5
    p.ground(
      x + u * size * 2.28,
      y + v * size * 1.35,
      0.021,
      0.32 * size,
      0.14 * size,
      i % 3 ? 0x695032 : 0x98805b,
      0,
      turn + u,
    )
  }
  if (job === 'drill') {
    for (let i = -2; i < 3; i++) {
      const span = 1.15 - 0.11 * i * i
      piece(-0.19 + i * 0.23, 0, 0, 0.224, span, 0.08, i === 0 ? beam : wood, 0, mat.wood)
      piece(-0.19 + i * 0.23, 0, 0.08, 0.221, span * 0.77, 0.014, 0xb69056)
      if (Math.abs(i) < 2)
        piece(-0.19 + i * 0.23, 0, 0.095, 0.223, 0.61 - Math.abs(i) * 0.25, 0.012, 0x842919)
    }
    for (const cut of [-1, 1])
      piece(-0.165, cut * 0.121, 0.109, 0.63, 0.048, 0.012, dark, cut * 0.32)
    piece(0.59, 0.06, 0, 0.65, 0.12, 0.06, dark, 0.31)
    piece(0.45, 0.41, 0, 0.37, 0.12, 0.06, beam, 0.68)
  } else if (job === 'nets') {
    for (const sign of [-1, 1]) {
      for (let i = -4; i <= 4; i++) {
        if (i === 2 && sign > 0) continue
        piece(i * 0.17, sign * 0.06, 0.006, 0.036, 0.74, 0.025, 0x62735a, sign * 0.6)
      }
      piece(0, sign * 0.415, 0, 1.62, 0.061, 0.044, cream)
    }
    for (let i = -2; i <= 2; i++)
      piece(i * 0.39, i === 1 ? 0.61 : -0.4, 0.026, 0.17, 0.13, 0.101, 0xbc5c31, i * 0.28)
  } else if (job === 'cloth') {
    const dye = noise(y, x) < 0.5 ? 0x245953 : 0x7a293e
    piece(-0.22, 0, 0, 1.37, 0.78, 0.035, dye)
    for (const side of [-1, 1]) piece(-0.22, side * 0.315, 0.037, 1.37, 0.057, 0.016, 0xbb9756)
    for (let i = -1; i <= 1; i++)
      piece(0.36 + i * 0.13, 0, 0.042, 0.14, 0.87, i ? 0.11 : 0.172, tone(dye, 1.33 - i * 0.23))
    for (let i = 0; i < 9; i++) {
      piece(
        -0.68 + noise(i, y) * 0.5,
        0.32 - noise(x, i) * 0.36,
        0.046,
        0.13,
        0.073,
        0.012,
        0x553421,
        i * 0.72,
      )
      if (i % 2 === 0)
        piece(
          -0.92 - noise(i, y) * 0.13,
          (i - 4) * 0.071,
          0.021,
          0.23,
          0.055,
          0.021,
          tone(dye, 0.68),
          0.099 * (i - 4),
        )
    }
    piece(0.78, 0.14, 0, 0.24, 0.72, 0.176, 0x9f5a21, -0.36)
  } else if (job === 'grain') {
    piece(0, 0, 0, 1.77, 0.94, 0.031, 0x987044)
    for (let i = -4; i <= 4; i++) piece(i * 0.19, 0, 0.032, 0.058, 0.95, 0.011, 0xd9b779)
    for (let j = 0; j < 18; j++)
      piece(noise(j, y) * 1.34 - 0.68, noise(x, j) - 0.5, 0.044, 0.118, 0.046, 0.043, 0xf0c967, j)
    piece(-0.42, 0, 0.087, 0.92, 0.095, 0.075, wood, -0.46)
    piece(0.39, 0.2, 0.087, 0.68, 0.095, 0.075, beam, 0.53)
  } else {
    for (const t of [-1, 1]) {
      piece(t * 0.67, 0, 0, 0.11, 0.94, 0.13, wood)
      piece(0, t * 0.415, 0, 1.23, 0.11, 0.13, oak)
    }
    if (job === 'ore') {
      for (let j = 0; j < 16; j++)
        piece(
          noise(j, y) - 0.5,
          0.59 * (noise(x, j) - 0.5),
          0,
          0.142,
          0.122,
          0.052 + noise(j, 5) * 0.137,
          j % 3 ? iron : 0xcd7233,
          j,
        )
    } else {
      piece(-0.12, 0, 0, 0.061, 0.76, 0.053, cream, 0.19)
      piece(0.375, -0.132, 0.056, 0.3, 0.23, 0.035, cream, -0.51)
      piece(0.43, -0.128, 0.092, 0.075, 0.081, 0.02, 0x882e20)
      piece(0.78, 0.16, 0, 0.71, 0.096, 0.078, beam, 0.56)
    }
  }
}
