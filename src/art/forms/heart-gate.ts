import { clamp, cloud, grain, step } from '../grain.ts'
import type { Part } from '../part.ts'
import { egg, melt, put, rod, stuff } from '../shapes.ts'
import { tone } from '../tones.ts'
import { Mason } from './fortress-kit.ts'
import { mix, type P } from './fortress-skin.ts'
import { gold, pipe, sinew } from './heart-flesh.ts'

// 心臓に手の届く所。床を流れる血、骨の門に掛かる膜、両手を当てたまま事切れた者。

// 掌の跡。(u, v) は掌の中心からの位置で、+v が指先。中なら負。
function palm(u: number, v: number, size: number) {
  const p = u / size,
    q = v / size
  let d = Math.hypot(p / 0.9, q) - 0.42
  for (let i = 0; i < 4; i++) {
    const a = (i - 1.5) * 0.2,
      long = [0.86, 1.02, 0.98, 0.76][i]!
    const along = clamp(p * Math.sin(a) + q * Math.cos(a), 0.3, long)
    d = Math.min(d, Math.hypot(p - Math.sin(a) * along, q - Math.cos(a) * along) - 0.1)
  }
  const thumb = clamp(p * 0.8 + q * 0.6, 0.2, 0.78)
  return Math.min(d, Math.hypot(p - 0.8 * thumb, q - 0.6 * thumb) - 0.11) * size
}
type Print = readonly [u: number, v: number, turn: number, size: number, flip: 1 | -1]
const printed = (list: readonly Print[], u: number, v: number) =>
  Math.min(
    ...list.map(([a, b, turn, size, flip]) => {
      const c = Math.cos(turn),
        s = Math.sin(turn),
        p = u - a,
        q = v - b
      return palm((p * c + q * s) * flip, q * c - p * s, size)
    }),
  )

// 床を心臓へ流れる血。原点が流れの中ほどで、+x が心臓の方。lit は鼓動の光が通る瞬間。
const course: P[] = Array.from({ length: 9 }, (_, i) => [
  -1.5 + i * 0.375,
  0.16 * Math.sin(i * 1.3),
  0.02,
])
const feeders = [
  [-1.2, 1, 1.15],
  [-0.4, -1, 0.95],
  [0.3, 1, 0.8],
  [0.8, -1, 1.05],
] as const
export function rill(lit: boolean): Part {
  const m = new Mason(lit ? 401 : 403)
  m.add([-1.75, -1.35, -0.3], [1.75, 1.35, 0.42], (x, y, z) => {
    const [d] = pipe(x, y, z, course, 0.2)
    // 流れの両脇で、床の肉が盛り上がって縁になる。
    const bank = Math.abs(Math.abs(y - 0.16 * Math.sin((x + 1.5) * 3.47)) - 0.33)
    sinew(
      Math.max(Math.hypot(bank, z + 0.03) - 0.15 - 0.03 * Math.sin(x * 5), Math.abs(x) - 1.72),
      x * 1.2,
      y * 2 + z,
      4,
      0.2,
      false,
    )
    const flow = 0.09 * grain(x * 3 - y, y * 6, 2)
    if (d < 0.4) gold(d + (lit ? -0.06 : 0.02), lit ? 0 : 0.075 + flow, 0.1)
    for (const [from, side, long] of feeders) {
      const [e] = pipe(
        x,
        y,
        z,
        [
          [from - 0.55, side * long, -0.06],
          [from - 0.3, side * long * 0.6, 0],
          [from + 0.25, side * 0.1, 0.02],
        ],
        0.03,
        0.085,
      )
      if (e < 0.3) gold(e - (lit ? 0.015 : 0), lit ? 0.01 : 0.09, 0.1)
    }
  })
  return m.part({ moss: 0 })
}

// 西の骨の門。骨の抜けた広い口の両端で、骨が外へ大きく反り、裂けた膜が掛かる。
// 原点は心臓の中央で、+x が外。手前の側を広く開け、奥で手を当てている者が見えるようにする。
const posts = [
  { a: -1.12, into: 1 },
  { a: 0.36, into: -1 },
] as const
const veils: readonly (readonly Print[])[] = [
  [
    [2.4, 1.5, 0.25, 0.3, 1],
    [2.86, 1.42, -0.2, 0.28, -1],
    [2.05, 1.02, 0.5, 0.26, 1],
    [2.62, 2.1, 0.1, 0.3, 1],
    [3.02, 0.85, -0.5, 0.25, -1],
  ],
  [
    [2.3, 1.3, -0.2, 0.29, -1],
    [2.78, 1.24, 0.25, 0.3, 1],
    [2.5, 1.95, 0, 0.28, 1],
    [3, 1.8, 0.4, 0.27, -1],
  ],
]
export function gate(): Part {
  const m = new Mason(407)
  for (const [i, { a, into }] of posts.entries()) {
    const c = Math.cos(a),
      n = Math.sin(a),
      // 骨の根元から見た向き。u が外、v が口の中央の方。
      at = (u: number, v: number, z: number): P => [c * u - n * v * into, n * u + c * v * into, z]
    m.bone(
      [at(9, 0, -0.6), at(9.4, -0.2, 1.6), at(10, -0.3, 3.6), at(11.2, 0, 5.6), at(12.6, 0.8, 6.9)],
      0.58,
      0.16,
      { seed: 11 + i },
    )
    const [x0, y0] = at(9, 0, 0)
    m.block(x0, y0, 0.95, 0.95, -0.6, 3, {})
    m.add([x0 - 1.2, y0 - 1.2, -0.4], [x0 + 1.3, y0 + 1.3, 1.4], (x, y, z) => {
      const p = x - x0,
        q = y - y0,
        way = Math.atan2(q, p)
      sinew(
        egg(p, q, z + 0.1, 1, 1, 1 + 0.35 * Math.sin(way * 3 + i)) +
          (cloud(x * 2, y * 2, z * 2) - 0.5) * 0.16,
        z * 1.4,
        way * 0.7,
        i + 5,
        0.2,
      )
    })
    // 膜。骨から口の中へ垂れる。奥の光が透け、掌の跡だけが黒い。
    const prints = veils[i]!,
      corners = [at(8.2, -0.3, 0), at(8.2, 2.3, 0), at(10.8, -0.3, 0), at(10.8, 2.3, 0)],
      span = (k: 0 | 1) => corners.map((q) => q[k])
    m.add(
      [Math.min(...span(0)), Math.min(...span(1)), 0],
      [Math.max(...span(0)), Math.max(...span(1)), 4.3],
      (x, y, z) => {
        const out = c * x + n * y,
          u = 3.45 - (c * y - n * x) * into,
          fold = 0.13 * Math.sin(u * 5 + i) + 0.08 * Math.sin(z * 2.4 + u * 2),
          rib = 3.45 + 0.1 * z,
          hem = 1.35 + 0.35 * cloud(z * 1.6, i * 5, 3) + 0.16 * z,
          foot = 0.12 + 0.55 * cloud(u * 2.2, i * 3 + 1, 5),
          top = 3.9 - 0.25 * (rib - u) ** 2 + 0.2 * cloud(u * 3, i, 7)
        const d =
          Math.max(
            Math.abs(out - 9.15 - z * 0.2 - fold) - 0.035,
            hem - u,
            u - rib,
            foot - z,
            z - top,
          ) * 0.75
        if (d > 0.4) {
          put(d, stuff.skin)
          return
        }
        const hand = printed(prints, u, z),
          net = Math.abs(cloud(u * 1.1 + 4, z * 1.1 + i, 6) - 0.5),
          edge = Math.min(u - hem, z - foot, top - z)
        if (hand < 0) put(d, stuff.tint, tone.gore, 0.1 + 0.1 * grain(u * 9, z * 9, 2), 1)
        else if (net < 0.016) put(d - 0.012, stuff.vein)
        else if (edge < 0.05) put(d - 0.02, stuff.tint, tone.flesh, 0.3, 1)
        // 掌のまわりほど薄く、光がよく透ける。
        else if (hand < 0.1 || cloud(u * 0.9, z * 0.9, 9 + i) > 0.57)
          gold(d, 0.05 + 0.04 * cloud(u * 4, z * 4, 3), 0.1)
        else put(d, stuff.tint, tone.flesh, 0.62 + 0.3 * cloud(u * 1.4, z * 1.4, 4), 1)
      },
    )
  }
  m.glows.push({ x: 7.2, y: -1.5, z: 1.4, kind: 'blood', power: 0.6, reach: 6, flame: 0 })
  return m.part({ moss: 0 })
}

// 心臓の脇で膝をつき、両腕を伸ばしたまま骨になった者。原点は膝の下で、+x が心臓の方。
// 左右で腕の高さと首の傾きを変える。pale は、煤けていない衣。
export function devout(m: Mason, y0: number, seed: number, hood: boolean, pale = false) {
  const cloak = pale ? tone.linen : tone.earth,
    light = pale ? 0.16 : 0
  const tip = (seed % 2 ? 1 : -1) * 0.1,
    neck: P = [0.16, y0 + tip * 0.4, 1.06],
    hip: P = [-0.3, y0, 0.42],
    chest: P = [0.02, y0, 0.84]
  m.add([-0.95, y0 - 0.55, -0.05], [1.35, y0 + 0.55, 1.6], (x, y, z) => {
    const v = y - y0
    // 膝を折った脚。
    for (const s of [-1, 1]) {
      const w = s * 0.13
      put(rod(x, v, z, [hip[0], w, 0.38], [0.12, w * 1.5, 0.12], 0.055, 0.045), stuff.bone, z, seed)
      put(
        rod(x, v, z, [0.12, w * 1.5, 0.1], [-0.5, w * 1.3, 0.06], 0.045, 0.03),
        stuff.bone,
        z,
        seed,
      )
      // 腕。肩から心臓へ伸び、手の先は肉に沈んでいる。
      const high = 0.98 + s * tip,
        elbow: P = [0.42, s * 0.24, high - 0.16],
        hand: P = [0.92, s * 0.17, high + 0.1]
      put(rod(x, v, z, [0.1, s * 0.2, 0.98], elbow, 0.045, 0.034), stuff.bone, z, seed)
      put(rod(x, v, z, elbow, hand, 0.036, 0.026), stuff.bone, z, seed)
      for (let i = 0; i < 4; i++)
        put(
          rod(
            x,
            v,
            z,
            hand,
            [1.16, s * 0.17 + (i - 1.5) * 0.065, high + 0.2 - Math.abs(i - 1.5) * 0.03],
            0.018,
          ),
          stuff.bone,
          z,
          seed,
        )
    }
    // 背骨と肋骨。
    put(rod(x, v, z, hip, chest, 0.05), stuff.bone, z, seed)
    put(rod(x, v, z, chest, neck, 0.045, 0.035), stuff.bone, z, seed)
    const cage = egg(x - 0.03, v, z - 0.82, 0.17, 0.2, 0.24)
    if (Math.sin(z * 62 + x * 9) > -0.1)
      put(Math.max(Math.abs(cage) - 0.02, 0.02 - Math.abs(v)), stuff.bone, z, seed)
    // 額を付けるように垂れた頭。
    const hx = x - 0.34,
      hy = v - tip,
      hz = z - 1.17
    const skull = melt(
        egg(hx, hy, hz, 0.15, 0.115, 0.13),
        egg(hx - 0.09, hy, hz + 0.09, 0.08, 0.07, 0.08),
        0.06,
      ),
      eye = Math.min(...[-1, 1].map((s) => Math.hypot(hx - 0.13, hy - s * 0.05, hz + 0.01))) - 0.035
    put(Math.max(skull, -eye), stuff.bone, z, seed)
    // 背から裾へ張り付いた、腐った衣。
    const k = clamp((z - 0.02) / 1.05),
      mid = mix(-0.42, 0.0, k ** 0.8),
      a = Math.atan2(v, x - mid),
      wide = mix(0.5, 0.2, k ** 0.7) + 0.035 * Math.sin(a * 7 + z * 3),
      l = Math.hypot(x - mid, v * 1.05)
    const cloth = Math.max(
      Math.abs(l - wide) - 0.028,
      z - 1.08,
      0.04 + 0.2 * cloud(a * 2, 1, seed) - z,
      // 前は開き、腕と肋骨が見える。
      Math.cos(a) * l - 0.1 - 0.06 * cloud(z * 5, 2, seed),
    )
    const hole = cloud(a * 2.4, z * 3.2, seed + 3)
    if (hole < 0.7)
      put(
        cloth * 0.8,
        stuff.tint,
        cloak,
        light + 0.05 + 0.2 * step(0.3, 0.7, grain(a * 6, z * 2, seed)),
        1,
      )
    // 頭巾は後ろへ残り、額だけがのぞく。
    if (hood)
      put(
        Math.max(Math.abs(egg(hx + 0.05, hy, hz - 0.01, 0.2, 0.165, 0.19)) - 0.022, hx - 0.04),
        stuff.tint,
        cloak,
        light + 0.08 + 0.18 * grain(hy * 14, hz * 9, seed),
        1,
      )
  })
}
// 心臓の西の面。皮が薄く、奥の光が透ける。触れた手の跡が残り、左右に二人が手を当てたまま死んでいる。
// 二人の間は、もう一人分だけ空いている。原点は心臓の中央で、-x が西。
const touched: readonly Print[] = [
  [-0.32, 1.32, 0.3, 0.27, 1],
  [0.3, 1.3, -0.3, 0.27, -1],
  [-0.66, 0.92, 0.6, 0.22, 1],
  [0.7, 0.95, -0.5, 0.23, -1],
  [0.02, 1.82, 0.05, 0.24, 1],
  [-0.62, 1.78, 0.2, 0.22, -1],
  [0.62, 1.74, -0.15, 0.23, 1],
]
export function hold(bright: 0 | 1 | 2): Part {
  const m = new Mason(409)
  m.add([-4.8, -2.2, 0.05], [-1.15, 2.2, 4], (x, y, z) => {
    // 上へ細る膨らみ。縁は縦の筋に分かれて、まわりの肉へ溶け込む。
    const h = (z - 1.45) / (z > 1.45 ? 2.35 : 1.5),
      side = y / 1.75,
      rim = Math.hypot(side, h),
      fold = 0.11 * Math.sin(y * 7.5 + z * 0.8 * Math.sign(y)) * step(0.45, 1, rim),
      bulge = 1.5 + 0.05 * bright + fold,
      d = (Math.hypot((x + 2.9) / bulge, side, h) - 1) * 1.1
    if (d > 0.4) {
      put(d, stuff.flesh)
      return
    }
    const hand = printed(touched, y, z),
      net = Math.abs(cloud(y * 1.3 + 2, z * 0.8, 8) - 0.5),
      // 明かりは掌の跡のある中ほどだけに透け、鼓動で外へ広がる。
      thin = 0.5 + 0.15 * bright - Math.hypot(y / 1.5, (z - 1.25) / 1.4) * 0.62,
      patch = thin + (cloud(y * 1.7, z * 1.7, 5) - 0.5) * 0.7
    if (hand < 0) put(d + 0.03, stuff.tint, tone.gore, 0.12, 1)
    else if (net < 0.016) put(d - 0.012, stuff.vein)
    else if (rim < 0.8 && patch > 0.24) gold(d, 0.09 - bright * 0.04, 0.1)
    else if (rim < 0.8 && patch > 0.08)
      put(d, stuff.tint, tone.flesh, 0.45 + bright * 0.14 + 0.2 * cloud(y * 2, z * 2, 4), 1)
    else sinew(d, z * 0.9, y * 2.2, 13, 0.34, false)
  })
  return m.part({ moss: 0 })
}
export function mourners(): Part {
  const m = new Mason(411)
  devout(m, -1.12, 3, true)
  devout(m, 1.16, 6, false)
  for (const y of [-1.12, 1.16])
    m.block(-0.15, y, 0.8, 0.5, -0.4, 1.1, { stuff: 'stone', look: false })
  // 膜の張った心臓の面。
  m.block(1.7, 0, 1.5, 2.6, -0.6, 2.6, { stuff: 'flesh', look: false })
  return m.part({ moss: 0 })
}
