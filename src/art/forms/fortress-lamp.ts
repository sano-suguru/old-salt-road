import type { Form } from '../bake.ts'
import { clamp, cloud, fract, step } from '../grain.ts'
import { wrap, type Part } from '../part.ts'
import { put, stuff } from '../shapes.ts'
import { special, tone } from '../tones.ts'
import { knotted } from './cloth.ts'
import { lashing, limb, rags, sag, type Joint } from './limb.ts'
import { curve, join } from './relics.ts'
import { sinew } from './sinew.ts'
import { upheave } from './upheave.ts'
import { duct, sac } from './veins.ts'
import type { P } from './village-kit.ts'

// 眼の広間の上に立つ、船のための灯り。壁の外から上がる四本の骨が、眼の真上の灯りを支える。
// 原点と向きは広間の壁と同じで、+x が口の側。
export const lampAt = [-7.5, 0] as const
const D = Math.PI / 180
// 壁の外の足元の向きと距離。神経の道の裂け目と、骨の門を避ける。
const feet = [
  [126, 13.4],
  [161, 13.3],
  [197, 13.3],
  [246, 13.1],
] as const
const rise = [
  [0, -0.7, 0.66],
  [0.01, 1, 0.58],
  [0.05, 4, 0.47],
  [0.2, 7.6, 0.4],
  [0.52, 10.4, 0.34],
  [0.86, 12.5, 0.3],
  [1, 14.4, 0.24],
  [0.95, 16.2, 0.15],
  [1.12, 17.6, 0.04],
] as const
const leg = (i: number): Joint[] => {
  const [a, r] = feet[i]!,
    x = Math.cos(a * D) * r,
    y = Math.sin(a * D) * r,
    l = Math.hypot(x - lampAt[0], y),
    e = [lampAt[0] + ((x - lampAt[0]) / l) * 1.75, (y / l) * 1.75] as const
  return rise.map(([t, z, w]): Joint => [x + (e[0] - x) * t, y + (e[1] - y) * t, z, w])
}
const legs = feet.map((_, i) => leg(i))
// 高さ z での骨の位置。
const on = (i: number, z: number): P => {
  const l = legs[i]!,
    k = Math.max(
      1,
      l.findIndex((p) => p[2] >= z),
    ),
    a = l[k - 1]!,
    b = l[k]!,
    t = clamp((z - a[2]) / (b[2] - a[2]))
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, z]
}
// 灯りを受ける骨の輪。彫った淡い金の縁がある。
const ring: Form = (x, y, z) => {
  const u = x - lampAt[0],
    h = z - 12.72
  if (Math.abs(h) > 1.2) return
  const l = Math.hypot(u, y),
    a = Math.atan2(y, u),
    edge = Math.abs(h) > 0.1
  put(
    Math.hypot(l - 1.62, h * 0.8) - 0.17 - 0.02 * Math.sin(a * 18),
    stuff.tint,
    edge ? tone.wax : tone.bone,
    edge ? 0.42 : 0.6 + 0.16 * Math.sin(a * 18),
    1,
  )
}
export const eyeTower: Part = (() => {
  const lines = [
    sag(on(0, 9.4), on(1, 8.6), 0.6),
    sag(on(2, 8.8), on(3, 9.6), 0.8),
    sag(on(1, 10.6), on(2, 10.6), 0.3),
  ]
  return {
    lo: [-15, -13.6, -0.5],
    hi: [-3.4, 12, 17.9],
    form: wrap(
      join(
        ...legs.map((path, i) => limb({ path, seed: i * 3 + 2, bands: [2.6, 15.4], mud: 0.9 })),
        ring,
        ...legs.map((_, i) => lashing(on(i, 12.72), 0.27, 0.2)),
        // 眼の後ろから灯りへ上がる太い管。
        duct({
          path: curve(
            [
              [-9.3, 0.5, -0.3],
              [-9, 0.4, 1.6],
              [-8.2, -0.3, 4.6],
              [-8.3, 0.3, 8],
              [-7.6, 0, 11],
              [-7.5, 0, 13],
            ],
            4,
          ),
          r: 0.42,
          end: 0.22,
          seed: 4,
          rings: [2.4, 6.4, 10.4],
        }),
        ...lines.map((p, i) => sinew(p, 0.06, i + 2)),
        ...lines.map((p, i) => rags(p, 1.1, i + 5, 1)),
        ...[0, 3].map((i): Form => {
          const p = on(i, 1.9)
          return (x, y, z) => knotted(x - p[0], y - p[1], z - 1.9, 0.45, 0.8, i + 2, i > 0)
        }),
        ...feet.map(([a, r], i) =>
          upheave({
            x: Math.cos(a * D) * r,
            y: Math.sin(a * D) * r,
            rx: 0.55,
            ry: 0.55,
            reach: 0.8,
            high: 0.36,
            seed: i + 2,
            paved: true,
          }),
        ),
      ),
    ),
    growth: { moss: 0.12, seed: 4 },
    slack: 0.14,
    solids: [
      ...legs.map((l) => ({
        x: l[1]![0],
        y: l[1]![1],
        w: 1,
        d: 1,
        z0: 0,
        z1: 6,
        look: false,
        stuff: 'flesh' as const,
      })),
      { x: -9.1, y: 0.4, w: 0.7, d: 0.7, z0: 0, z1: 5, look: false, stuff: 'flesh' as const },
    ],
  }
})()
// 眼と同じ向きを向いた灯り。薄い骨の瞼が、鼓動のたびに開く。open が 0 で閉じる。原点は下端。
const lampR = 1.45
export const eyeLamp = (open: number, live = true): Part => ({
  lo: [-1.7, -1.7, -0.1],
  hi: [1.9, 1.7, 3.1],
  form: wrap((x, y, up) => {
    const z = up - lampR,
      l = Math.hypot(x, y, z)
    if (l > 2.4) {
      put(l - 1.6, stuff.wax)
      return
    }
    // 中の球。前を向いた虹彩の筋が明るく、瞳は暗い。
    const off = Math.hypot(y, z),
      iris = x > 0 ? off : 9,
      a = Math.atan2(z, y),
      ray = fract((a / Math.PI) * 11 + 0.3 * cloud(y * 3, z * 3, 4)),
      ball = l - 1.06 + (iris < 0.24 ? 0.05 : 0)
    if (live)
      put(
        ball,
        stuff.tint,
        iris < 0.2
          ? special.cut
          : iris < 0.62
            ? ray > 0.6
              ? special.fire
              : special.spark
            : iris < 0.7
              ? special.blaze
              : cloud(x * 3, y * 3, z * 3) > 0.56
                ? special.spark
                : special.flare,
        0,
        1,
      )
    else put(ball, stuff.tint, tone.pallor, 0.24 + 0.2 * cloud(x * 3, y * 3, z * 3), 1)
    // 上下の瞼。骨を紙ほどに薄く削ってあり、内の光で縁が透ける。
    const lift = 0.14 + 0.78 * open,
      gap =
        Math.abs(z) -
        lift * Math.sqrt(Math.max(0, 1 - (y / 1.3) ** 2)) * step(-0.2, 0.5, x) +
        0.04 * Math.sin(y * 9),
      rib = fract((Math.atan2(y, x + 0.4) / Math.PI) * 9 + 0.5),
      thin = step(0.3, 0, gap),
      glow = live && thin > 0.3 + 0.5 * cloud(y * 4, z * 4, 2) && rib > 0.16
    put(
      Math.max(Math.abs(l - 1.24 - 0.03 * Math.cos(rib * 6.28)) - 0.06, -gap) * 0.9,
      stuff.tint,
      glow ? special.blaze : rib < 0.16 ? tone.wax : tone.bone,
      glow ? 0 : 0.5 + 0.2 * thin + 0.14 * cloud(y * 2, z * 2, 5) - (rib < 0.16 ? 0.12 : 0),
      1,
    )
  }),
  growth: { moss: 0 },
  slack: 0.1,
})
// 灯りの下へ滴る血を受ける薄い袋。灯りの光はここから出す。原点は袋の下端。
export const eyeDrip: Part = {
  lo: [-0.5, -0.5, -0.1],
  hi: [0.5, 0.5, 1.2],
  form: wrap(
    join(
      (x, y, z) => sac(x, y, z - 0.42, 0.34, true, 6),
      sinew(
        [
          [0, 0, 0.72],
          [0.03, 0, 1.15],
        ],
        0.06,
        3,
      ),
    ),
  ),
  growth: { moss: 0 },
  slack: 0.1,
  glows: [{ x: 1.7, y: 0, z: 1.6, kind: 'blood', power: 1.5, reach: 19, flame: 0 }],
}
// 灯りの輪から眼の瞼へ下りる綱。縮むと瞼が上がる。原点は眼の足元で、+x が見る側。
export const eyePull = (pull: number): Part => ({
  lo: [-3.6, -2, 4.3],
  hi: [1.8, 2, 12.9],
  form: wrap(
    join(
      ...[-1, 1].flatMap((s) => {
        const path = sag(
          [-2.1, s * 1.35, 12.6],
          [0.7, s * 0.95, 4.9 + 0.25 * pull],
          0.7 - 0.6 * pull,
        )
        return [
          sinew(path, 0.09 - 0.02 * pull, 3 + s),
          rags(path.slice(1, 7), 1.5, 6 + s, 0.8),
          lashing([-2.1, s * 1.35, 12.6], 0.14, 0.12, [0, 1, 0]),
        ]
      }),
    ),
  ),
  growth: { moss: 0, shelter: () => true },
  slack: 0.12,
})
