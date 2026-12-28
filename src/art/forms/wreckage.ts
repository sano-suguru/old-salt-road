import type { Form } from '../bake.ts'
import { chance, clamp, grain } from '../grain.ts'
import { box, put, stuff } from '../shapes.ts'
import { splinters } from './breakage.ts'
import { bars, type Bar } from './relics.ts'

// 壊された樽、箱、家具、柵の残り。元の物が何だったか、形で分かるようにする。
const over =
  (...forms: Form[]): Form =>
  (x, y, z) => {
    for (const f of forms) f(x, y, z)
  }
// 倒れた輪。面の傾きは lean で決め、一か所が切れて開く。
const hoop = (cx: number, cy: number, r: number, lean: number, cut: number): Form => {
  return (x, y, z) => {
    const dx = x - cx,
      dy = y - cy,
      l = Math.hypot(dx, dy),
      a = Math.atan2(dy, dx) - cut,
      open = Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < 0.32 ? 0.1 : -1
    const up = z - 0.05 - Math.max(0, dx + r) * lean
    put(Math.max(Math.abs(l - r) - 0.03, Math.abs(up) - 0.036, open), stuff.iron, l, z, 0.4)
  }
}
// 樽の側板。外へ花びらのように倒れ、反りが残る。
const stave = (turn: number, far: number, lift: number, id: number): Form => {
  const c = Math.cos(turn),
    s = Math.sin(turn)
  return (x, y, z) => {
    const u = x * c + y * s - far,
      v = y * c - x * s,
      bow = 0.05 + lift * clamp(0.5 - u, 0, 1) + 0.05 * (0.2 - u * u),
      jag = u > 0.3 ? 0.07 * grain(v * 34, id * 3, 5) : 0
    put(
      box(u, v, z - bow, 0.42 - jag, 0.085 - 0.05 * u * u, 0.04),
      stuff.plank,
      u,
      v,
      chance(id, 1, 9),
    )
  }
}
// 底の側だけが立って残った樽。側板は一枚ずつ違う高さで折れる。
const stub: Form = (x, y, z) => {
  const l = Math.hypot(x, y),
    a = Math.atan2(y, x),
    n = Math.floor(a * 2.2),
    r = 0.33 + 0.07 * Math.cos((z - 0.5) * 2.8),
    tall =
      0.2 +
      0.36 * chance(n, 4, 3) -
      0.12 * Math.abs(a * 2.2 - n - 0.5) -
      (a > 0.2 && a < 1.7 ? 0.16 : 0)
  put(
    Math.max(l - r, z - tall, -Math.max(l - r + 0.07, 0.07 - z)),
    stuff.plank,
    z,
    a * 0.35,
    chance(n, 1, 1),
  )
  put(Math.max(Math.abs(l - r) - 0.032, Math.abs(z - 0.15) - 0.034), stuff.iron)
}
export const staves = over(
  stub,
  stave(0.75, 0.66, 0.03, 1),
  stave(2.5, 0.62, 0.02, 2),
  stave(5.35, 0.6, 0.1, 4),
  hoop(0.28, -0.42, 0.33, 0.1, 0.6),
  splinters(0, 12),
)
const plank = (a: Bar['a'], b: Bar['b'], w = 0.1, h = 0.028, kind: number = stuff.plank): Bar => ({
  a,
  b,
  w,
  h,
  stuff: kind,
})
// 箱の角だけが立って残り、打ち抜かれた板が周りに散る。
export const slats = over(
  bars([
    { a: [-0.42, 0.34, 0], b: [-0.4, 0.33, 0.58], w: 0.055, h: 0.055 },
    { a: [0.38, 0.38, 0], b: [0.43, 0.35, 0.32], w: 0.055, h: 0.055 },
    { a: [-0.42, -0.36, 0], b: [-0.43, -0.38, 0.22], w: 0.055, h: 0.055 },
    plank([-0.44, 0.4, 0.12], [0.4, 0.42, 0.12], 0.04, 0.1),
    plank([-0.44, 0.4, 0.36], [0.1, 0.42, 0.33], 0.04, 0.1),
    plank([-0.46, 0.38, 0.12], [-0.47, -0.4, 0.1], 0.04, 0.1),
    plank([-0.24, -0.5, 0.05], [0.5, -0.32, 0.05], 0.1, 0.04),
    plank([-0.06, 0.06, 0.05], [0.68, 0.14, 0.05], 0.1, 0.04),
    plank([-0.3, 0.12, 0.05], [0.12, -0.2, 0.32], 0.1, 0.04),
  ]),
  splinters(0, 21),
)
// 天板が割れて片側が落ち、脚が残る。
export const legs = over(
  (x, y, z) => {
    const side = x < 0.04 ? -1 : 1,
      seam = 0.05 * (grain(y * 22, 1, 6) - 0.5) + 0.04 * Math.sin(y * 13),
      up = side < 0 ? 0.36 + (x + 0.35) * 0.62 : 0.06 + (x - 0.1) * 0.1,
      q = z - up,
      id = Math.floor((y + 0.4) / 0.2)
    put(
      Math.max(
        box(x - side * 0.36, y + (side > 0 ? 0.1 : 0), q, 0.34, 0.38, 0.032),
        side < 0 ? x + 0.02 + seam : 0.06 + seam - x,
      ),
      stuff.plank,
      x,
      y,
      chance(id, 2, 8),
    )
  },
  bars([
    { a: [-0.56, -0.28, 0], b: [-0.55, -0.28, 0.2], w: 0.045, h: 0.045 },
    { a: [-0.58, 0.28, 0], b: [-0.56, 0.28, 0.2], w: 0.045, h: 0.045 },
    { a: [-0.1, -0.3, 0], b: [-0.08, -0.29, 0.5], w: 0.045, h: 0.045 },
    { a: [-0.12, 0.31, 0], b: [-0.08, 0.29, 0.5], w: 0.045, h: 0.045 },
    { a: [0.2, 0.44, 0.05], b: [0.7, 0.36, 0.06], w: 0.045, h: 0.045 },
    { a: [0.56, -0.56, 0.05], b: [0.3, -0.12, 0.13], w: 0.045, h: 0.045 },
  ]),
  splinters(1, 33),
)
// 折れた杭が根元だけ立ち、横木が手前と奥へ倒れる。
export const rails = over(
  bars([
    { a: [-1.2, 0, 0], b: [-1.16, 0.03, 0.62], w: 0.07, h: 0.07 },
    { a: [0.02, 0.02, 0], b: [0.1, -0.04, 0.26], w: 0.066, h: 0.066 },
    { a: [1.18, 0, 0], b: [1.1, -0.06, 0.5], w: 0.07, h: 0.07 },
    plank([-1.18, 0.06, 0.48], [-0.26, 0.24, 0.05], 0.034, 0.066),
    plank([-0.5, -0.34, 0.05], [0.72, -0.16, 0.06], 0.034, 0.066),
    plank([1.16, 0.04, 0.36], [0.4, 0.36, 0.05], 0.034, 0.066),
    { a: [0.1, 0.1, 0.07], b: [0.42, 0.5, 0.06], w: 0.06, h: 0.06 },
  ]),
  splinters(0, 41),
)
