import type { Actor, Game } from '../game/model'
import { knightScale } from './arms'
import { breastplate, bounces } from './clatter'
import { cosB, sinB } from './projection'
import { mat } from './palette'
import { type Paint, iron, oak, tone } from './paint'

const brass = 0xb68c58
const hollow = 0x0e0d14
const rim = 0x898693
const black = 0x383744
type Box = (x: number, y: number, z: number, w: number, d: number, h: number, dye: number) => void

// 頬当て、真鍮の留め、煤がついた鉢。底は首が抜けたときだけ見える。
export function visor(box: Box) {
  box(0.081, 0, 1.375, 0.506, 0.497, 0.416, black)
  box(0.115, 0, 1.388, 0.491, 0.531, 0.055, brass)
  box(0.11, 0, 1.591, 0.527, 0.517, 0.052, brass)
  box(0.314, 0, 1.488, 0.077, 0.522, 0.098, hollow)
  box(0.35, 0, 1.426, 0.056, 0.068, 0.2, rim)
  box(0.068, 0, 1.778, 0.44, 0.453, 0.066, 0x555461)
  box(0.068, 0, 1.836, 0.377, 0.083, 0.041, rim)
  box(0.081, 0, 1.356, 0.518, 0.52, 0.04, rim)
  box(0.081, 0, 1.335, 0.418, 0.409, 0.028, hollow)
}

type Vector = [number, number, number]

// 兜と胸甲をそれぞれの左右軸で倒す。箱の上面も底面も、手前に向く方だけ描く。
function tilt(p: Paint, x: number, y: number, z: number, yaw: number, pitch: number): Box {
  const a = Math.cos(yaw),
    b = Math.sin(yaw),
    c = Math.cos(pitch),
    s = Math.sin(pitch)
  const u: Vector = [a * c, b * c, -s]
  const v: Vector = [-b, a, 0]
  const w: Vector = [a * s, b * s, c]
  return (i, j, k, width, depth, height, dye) => {
    const cx = x + u[0] * i + v[0] * j + w[0] * (k + height / 2)
    const cy = y + u[1] * i + v[1] * j + w[1] * (k + height / 2)
    const cz = z + u[2] * i + w[2] * (k + height / 2)
    function side(n: Vector, d: number, t: Vector, r: number, f: Vector, h: number) {
      const sign = (p.sin * n[0] + p.cos * n[1]) * cosB + n[2] * sinB > 0 ? 1 : -1
      const level = 0.77 + sign * (-0.17 * n[0] + 0.08 * n[1] + 0.36 * n[2])
      p.quad(
        cx + (sign * n[0] * d - t[0] * r - f[0] * h) / 2,
        cy + (sign * n[1] * d - t[1] * r - f[1] * h) / 2,
        cz + (sign * n[2] * d - t[2] * r - f[2] * h) / 2,
        t[0] * r,
        t[1] * r,
        t[2] * r,
        f[0] * h,
        f[1] * h,
        f[2] * h,
        tone(dye, level),
      )
    }
    side(u, width, v, depth, w, height)
    side(v, depth, u, width, w, height)
    side(w, height, u, width, v, depth)
  }
}

export function tumble(t: number) {
  const [hit, second, third] = bounces
  const flight = Math.min(1, t / hit)
  const slide = Math.max(0, Math.min(1, (t - hit) / 0.88))
  const run = 0.733 * slide * (2 - slide)
  const pitch = -1.021 * flight ** 2 - run / 0.327
  // 接地中は端が接点になる。跳ね返りでは二度目の滞空時間を半分に。
  const edge = 0.31 * (Math.abs(Math.cos(pitch)) + Math.abs(Math.sin(pitch)))
  const bounce = (from: number, to: number) => Math.max(0, (t - from) * (to - t) * 4.9)
  const z = 0.075 + edge + 1.69 * (1 - flight ** 2) + bounce(hit, second) + bounce(second, third)
  return { z, pitch, back: flight * 1.076 + run, side: 0.118 * flight + run * 0.152 }
}

export function fallen(p: Paint, g: Game, a: Actor, x: number, y: number) {
  // 死亡を記録した tick の終わりには世界時計が0.8秒進んでいる。
  const ticks = a.diedAt === undefined ? 60 : Math.round((g.time - a.diedAt) / 0.8) - 1
  const t = Math.max(0, ticks) / 30
  const angle = a.angle
  const c = Math.cos(angle),
    s = Math.sin(angle)
  const fall = Math.min(1, t / breastplate)
  const drop = fall * fall
  const hx = x + c * 0.081 * knightScale,
    hy = y + s * 0.081 * knightScale
  const head = tumble(t)
  const mx = hx - c * head.back - s * head.side
  const my = hy - s * head.back + c * head.side
  const shell = tilt(p, mx, my, head.z, angle, head.pitch)
  visor((u, v, w, r, d, h, color) =>
    shell(
      (u - 0.081) * knightScale,
      v * knightScale,
      (w - 1.6) * knightScale,
      r * knightScale,
      d * knightScale,
      h * knightScale,
      color,
    ),
  )
  p.ground(mx, my, 0.082, 0.92, 0.76, 0x4e453d, mat.leaf, angle)
  p.ground(x, y, 0.081, 1.41 + fall, 1.1, 0x57473d, mat.leaf, angle)
  const chest = tilt(
    p,
    x - c * 0.164 * fall,
    y - s * 0.164 * fall,
    1.388 - 0.998 * drop,
    angle,
    -1.38 * drop,
  )
  chest(0, 0, -0.469, 0.531, 0.637, 0.814, black)
  chest(0.21, 0, -0.264, 0.242, 0.717, 0.528, 0x494853)
  chest(0.335, 0, -0.229, 0.061, 0.093, 0.535, rim)
  chest(0, 0, -0.337, 0.585, 0.696, 0.097, 0x996135)
  chest(0, 0, 0.335, 0.629, 0.701, 0.065, brass)
  chest(0, 0, 0.399, 0.469, 0.546, 0.021, hollow)
  for (const sign of [-1, 1]) {
    const j = sign * (0.22 + 0.102 * fall)
    const i = 0.12 + (0.71 + 0.078 * sign) * fall
    const boot = tilt(
      p,
      x + c * i - s * j,
      y + s * i + c * j,
      0.54 - drop * 0.286,
      angle + j * 0.64,
      -fall * 1.51,
    )
    boot(0, 0, -0.351, 0.309, 0.266, 0.68, black)
    boot(0.081, 0, -0.406, 0.433, 0.297, 0.22, iron)
    boot(0, 0, 0.188, 0.334, 0.304, 0.07, rim)
    const u = 0.04 - fall * (0.24 + sign * 0.1)
    const v = sign * (0.421 + fall * 0.263)
    const hand = tilt(
      p,
      x + c * u - s * v,
      y + s * u + c * v,
      1.608 - drop * 1.29,
      angle + sign * 0.466 * fall,
      -1.351 * fall,
    )
    hand(0, 0, -0.142, 0.538, 0.387, 0.311, 0x4f4a56)
    hand(0, 0, -0.146, 0.549, 0.399, 0.076, brass)
    hand(0, 0, -0.674, 0.259, 0.239, 0.42, iron)
    hand(0, 0, -0.762, 0.261, 0.287, 0.211, rim)
  }
  // 取り出した斧をもう一本、床に描き残さない。
  if (a.items.some((item) => item.item === 'poleaxe')) {
    const lower = Math.min(1, t / 0.51)
    const u = 0.291 + 0.584 * lower,
      v = 0.381 - 0.856 * lower
    const axe = tilt(
      p,
      x + c * u - s * v,
      y + s * u + c * v,
      1.163 - 0.972 * lower ** 2,
      angle - 0.362 - 1.428 * lower,
      -0.62 * (1 - lower),
    )
    axe(0.697, 0, -0.067, 2.006, 0.137, 0.138, oak)
    axe(1.598, 0, -0.11, 0.304, 0.244, 0.216, iron)
    axe(1.598, 0.254, -0.084, 0.222, 0.373, 0.169, rim)
    axe(1.598, 0.441, -0.066, 0.443, 0.117, 0.128, 0xefe3c3)
    axe(1.828, 0, -0.049, 0.255, 0.086, 0.098, 0xb5bbc4)
  }
}
