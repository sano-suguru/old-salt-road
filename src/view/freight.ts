// 10B節。乗り手と車体に同じ補間位置を使う。保存する座標・向き、荷台の中身は変えない。
import type { Game, Prop } from '../game/model'
import { type Paint, beam, dark, oak, wood, iron, cream, tau } from './paint'
import { mat, noise } from './palette'
type Place = { x: number; y: number }
export type Rider = {
  angle: number
  z: number
  lean: number
  crouch: number
  step?: number
  // 体から見た握りの位置。左右対称なので片方だけ保持。
  u: number
  v: number
  h: number
}

const signs = [-1, 1],
  brass = 0xe1b35b
function frame(p: Paint, x: number, y: number, a: number) {
  const co = Math.cos(a),
    si = Math.sin(a)
  const X = (u: number, v: number) => x + u * co - v * si
  const Y = (u: number, v: number) => y + u * si + v * co
  function box(
    u: number,
    v: number,
    z: number,
    l: number,
    w: number,
    h: number,
    color: number,
    m = 0,
    angle = 0,
  ) {
    p.box(X(u, v), Y(u, v), z, l, w, h, color, m, a + angle)
  }
  function line(
    u: number,
    v: number,
    z: number,
    du: number,
    dv: number,
    dz: number,
    size: number,
    color: number,
  ) {
    p.rod(X(u, v), Y(u, v), z, du * co - dv * si, du * si + dv * co, dz, size, color)
  }
  function foam(u: number, v: number, l: number, w: number, color: number, turn = 0) {
    p.ground(X(u, v), Y(u, v), 0.096, l, w, color, 0, a + turn)
  }
  return { box, line, foam, X, Y }
}
type Frame = ReturnType<typeof frame>
function cargo(f: Frame, b: Prop, z: number) {
  if (!b.items.length) return
  const boat = b.kind === 'boat'
  const woodLoad = b.items.some((q) => ['plank', 'panel', 'log', 'wood'].includes(q.item))
  const center = boat ? 0.725 : 0.1
  if (woodLoad) {
    const planks = boat ? 2 : 3,
      offset = boat ? -0.337 : 0
    for (let j = 0; j < planks; j++)
      f.box(
        boat ? 0.145 : 0,
        (j - (planks - 1) / 2) * 0.126 + offset,
        z,
        boat ? 1.73 : 1.47,
        0.117,
        0.16,
        j % 2 ? oak : wood,
        mat.wood,
      )
    for (const s of signs)
      f.box((boat ? 0.145 : 0) + s * 0.555, offset, z, 0.084, planks * 0.132, 0.182, cream)
  }
  const base = z + (woodLoad && !boat ? 0.172 : 0)
  const n = boat || b.items.length < 2 ? 1 : 2
  for (let i = 0; i < n; i++) {
    const v = n === 1 ? (boat && woodLoad ? 0.12 : 0) : i === 0 ? -0.25 : 0.25
    const h = (b.items.length > 3 ? 0.425 : 0.287) + (boat ? 0 : 0.177)
    f.box(center, v, base, 0.474, 0.421, h, i === 0 ? 0xcead77 : 0xaa5b30, mat.plaster)
    f.box(center, v, base + h, 0.419, 0.338, 0.055, i === 0 ? cream : oak)
    for (const s of signs) f.box(center + s * 0.137, v, base, 0.056, 0.435, h + 0.069, dark)
    f.box(center, v, base + h + 0.065, 0.497, 0.061, 0.039, wood)
  }
}

function cart(b: Prop, f: Frame, a: number, ridden: boolean): Rider | undefined {
  const { box, line } = f
  const axle = 0.439,
    deck = 0.512
  box(0, 0, axle - 0.055, 0.152, 1.47, 0.118, iron)
  for (let j = -3; j <= 3; j++)
    box(j * 0.186, 0, deck, 0.178, 1.049, 0.082, j % 2 ? wood : oak, mat.wood)
  for (const s of signs) {
    box(-0.757, s * 0.332, 0.808, 0.626, 0.102, 0.106, wood)
    box(-0.915, s * 0.332, 0.816, 0.257, 0.119, 0.123, oak)
    line(-0.931, s * 0.332, 0.83, 0.504, 0, -0.344, 0.106, beam)
    for (const t of signs) {
      box(t * 0.566, s * 0.502, 0.414, 0.099, 0.119, 0.741, beam, mat.wood)
      box(t * 0.566, s * 0.502, 1.112, 0.12, 0.142, 0.059, iron)
    }
    for (const z of [0.617, 0.861]) {
      box(0, s * 0.547, z, 1.285, 0.077, 0.167, wood, mat.wood)
      box(s * 0.633, 0, z, 0.072, 1.037, 0.167, oak, mat.wood)
    }
    if (s === -1 && (!b.stage || b.hp <= 0)) continue
    // 車軸の進んだ距離を角度に変える。停止時はその場に留まり、後退時は逆回転する。
    const v = s * 0.663,
      r = 0.417,
      angle = -(b.x * Math.cos(a) + b.y * Math.sin(a)) / r
    for (let j = 0; j < 16; j++) {
      const q = angle + (tau * j) / 16
      const u = Math.cos(q) * r,
        z = Math.sin(q) * r
      const du = Math.cos(q + tau / 16) * r - u,
        dz = Math.sin(q + tau / 16) * r - z
      line(u, v, z + axle, du, 0, dz, 0.116, iron)
      line(u * 0.943, v + s * 0.038, z * 0.943 + axle, du * 0.943, 0, dz * 0.943, 0.067, oak)
      if (j % 2 === 0) line(0, v, axle, u, 0, z, 0.071, oak)
    }
    box(0, v, axle - 0.096, 0.213, 0.254, 0.192, oak)
    box(0, v * 1.191, axle - 0.058, 0.113, 0.038, 0.116, iron)
  }
  cargo(f, b, deck + 0.083)
  return ridden
    ? { z: 0, angle: a, crouch: 1, lean: 0.141, u: 0.36, v: 0.332, h: 0.803 }
    : undefined
}

function wake(p: Paint, f: Frame, slow: boolean) {
  const along = (Math.floor(p.seconds * 15) / 15) * (slow ? 0.75 : 3)
  for (const s of signs) {
    for (let j = 0; j < 14; j++) {
      const t = (along / 3 + j / 14) % 1
      const q = noise(j, s)
      f.foam(
        1.176 - t * 3.217,
        s * (0.315 + (slow ? 0.57 : 1.04) * t + q * 0.194),
        0.283 - q * 0.084,
        0.084 + t * 0.038,
        t < 0.49 ? 0xcdeedc : t < 0.75 ? 0xa7d8dd : 0x8fbbd0,
        -s * 0.234,
      )
    }
    for (let j = 0; j < 6; j++) {
      const t = (along * 0.58 + j / 6) % 1
      f.foam(
        -1.167 - t * 1.71,
        s * (0.11 + t * 0.282 + noise(s, j) * 0.187),
        0.29,
        0.089,
        j % 2 ? 0xcde3e7 : 0x8dc1c6,
      )
    }
  }
}

export function bowLight(g: Game) {
  const hour = (g.time / 3600) % 24
  return hour < 6.5 || hour >= 18.5 || g.weather === '霧'
}
function skiff(
  p: Paint,
  g: Game,
  b: Prop,
  f: Frame,
  a: number,
  ridden: boolean,
): Rider | undefined {
  const { box, line } = f
  const moving = ridden && g.player.moving
  const bob = Math.sin(p.seconds * 3.7) * 0.024
  const deck = 0.275 + bob
  box(0, 0, 0.043, 1.821, 0.812, deck - 0.043, beam, mat.wood)
  for (let j = -4; j <= 4; j++)
    box(j * 0.206, 0, deck, 0.198, 0.799, 0.052, j % 2 ? wood : oak, mat.wood)
  for (const s of signs) {
    // 縁の高さは乗員の靴まで。舳先と艫だけを反らせる。
    box(0, s * 0.414, 0.123, 1.837, 0.108, deck + 0.004, wood, mat.wood)
    box(0, s * 0.414, deck + 0.104, 1.873, 0.124, 0.071, oak)
    for (const t of signs) {
      box(t * 0.824, s * 0.415, 0.167, 0.074, 0.119, 0.357, iron)
      box(t * 1.121, s * 0.265, 0.125, 0.598, 0.108, 0.377, wood, mat.wood, -s * t * 0.553)
      line(t * 0.84, s * 0.435, deck + 0.185, t * 0.554, -s * 0.316, 0.126, 0.107, oak)
    }
    for (let i = 0; i < 3; i++)
      box(
        s * (0.949 + 0.154 * i),
        0,
        0.089,
        0.171,
        0.731 - i * 0.192,
        deck + 0.096 + 0.042 * i,
        beam,
        mat.wood,
      )
    box(s * 1.382, 0, 0.207, 0.116, 0.225, deck + 0.227, oak)
    box(s * 1.382, 0, deck + 0.365, 0.136, 0.24, 0.076, iron)
    box(s * 0.515, 0, deck + 0.145, 0.174, 0.824, 0.067, oak)
    if (!ridden) line(-1.011, s * 0.301, deck + 0.251, 1.835, 0, 0.017, 0.068, cream)
  }
  if (!b.stage || !b.hp) {
    box(-0.54, 0, deck + 0.075, 0.384, 0.338, 0.028, iron)
    if (b.stage) box(-0.516, 0, deck + 0.103, 0.323, 0.291, 0.01, 0x7bb2b5, mat.water)
    else
      for (const s of signs)
        box(-0.534, s * 0.073, deck + 0.106, 0.314, 0.063, 0.024, dark, 0, s * 0.36)
  }
  cargo(f, b, deck + 0.216)
  if (!ridden) return undefined
  if (bowLight(g)) {
    // 舳先に油灯を下げ、夜の雨でも乗員の両手と船縁を見失わないようにする。
    box(1.214, 0, deck + 0.177, 0.076, 0.081, 0.657, iron)
    box(1.214, 0, deck + 0.739, 0.241, 0.231, 0.078, beam)
    box(1.214, 0, deck + 0.815, 0.171, 0.177, 0.238, 0xffde72)
    box(1.214, 0, deck + 1.036, 0.231, 0.244, 0.077, brass)
    p.lamp(f.X(1.214, 0), f.Y(1.214, 0), deck + 0.943, 0.964, true)
  }
  if (moving) wake(p, f, !b.hp)
  // 艫向き。両手・櫂受け・櫂先を一直線にして一往復を一秒に収める。
  const phase = p.seconds * tau
  const pull = moving ? Math.cos(phase) : 0
  const dip = moving ? Math.sin(phase) : -1
  const lock = deck + 0.54
  const u = 0.226 + 0.165 * pull,
    v = 0.151,
    height = lock + 0.211 + dip * 0.064
  for (const s of signs) {
    const du = u - 0.226,
      dv = s * (0.438 - v),
      dz = lock - height
    box(-0.226, s * 0.438, deck + 0.159, 0.117, 0.101, 0.389, beam)
    box(-0.226, s * 0.438, lock - 0.062, 0.144, 0.127, 0.123, brass)
    line(-u, v * s, height, du * 3, dv * 3, dz * 3, 0.077, oak)
    line(
      -u + du * 2.9,
      v * s + dv * 2.9,
      height + dz * 2.9,
      du * 1.06,
      dv * 1.06,
      dz * 1.06,
      0.202,
      0xd6a86b,
    )
    if (moving && dip > 0.35) {
      for (let j = 0; j < 4; j++)
        f.foam(-u + du * 3.93 - 0.161 * j, s * (1.237 + 0.073 * (j % 2)), 0.13, 0.075, 0xe2f1d8)
    }
  }
  return {
    angle: a + Math.PI,
    z: deck - 0.023,
    crouch: 0.878,
    lean: 0.035 + 0.13 * pull,
    step: 0.51,
    u,
    v,
    h: (height - deck - 0.052) / 0.878,
  }
}
export function freight(p: Paint, g: Game, b: Prop, driver?: Place) {
  const a = b.angle ?? 0
  const x = driver ? driver.x + b.x - g.player.x : b.x
  const y = driver ? driver.y + b.y - g.player.y : b.y
  const f = frame(p, x, y, a)
  return b.kind === 'boat' ? skiff(p, g, b, f, a, !!driver) : cart(b, f, a, !!driver)
}
