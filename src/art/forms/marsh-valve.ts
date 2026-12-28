import { hit, type Form } from '../bake.ts'
import { cloud, fract, grain, step } from '../grain.ts'
import { wrap, type Part } from '../part.ts'
import { put, stuff } from '../shapes.ts'
import { special, tone } from '../tones.ts'
import { lashing, limb, rags, sag, type Joint } from './limb.ts'
import { join } from './relics.ts'
import { sinew } from './sinew.ts'
import type { P } from './village-kit.ts'

// 沼の水門の弁。骨の輪に張った三枚の膜が真ん中で合わさって水を止め、綱で引くと縁へ畳まれる。
// 輪は水の上へ仰向けに倒し、道からも小屋からも面が見える。-y が水を溜める側、+y に人の通る板がある。
const TAU = Math.PI * 2
export const face = -0.42
const ring = { a: 2.1, b: 2.35 } as const
// 輪の中心と、仰向けの角度。
const mid = { y: -2, z: 2.5, tip: 0.72 } as const
const C = Math.cos(mid.tip),
  S = Math.sin(mid.tip)
// 輪の面の座標から。u は横、w は面に沿って上、n は面から見る側へ。
const to = (u: number, w: number, n = 0): P => [u, mid.y + n * C - w * S, mid.z + n * S + w * C]
// 三枚の合わせ目の向き。上から垂れる一枚と、左右の二枚。
const seams = [0.62, Math.PI - 0.62, -Math.PI / 2] as const
const polar = (u: number, w: number) => {
  const p = u / ring.a,
    q = w / ring.b
  return { r: Math.hypot(p, q), a: Math.atan2(q, p) }
}
const apart = (a: number, b: number) => Math.abs(((a - b + Math.PI * 5) % TAU) - Math.PI)
const onRing = (a: number, out = 0): P =>
  to(Math.cos(a) * (ring.a + out), Math.sin(a) * (ring.b + out))
// 綱を掛ける横の骨。
const bar = { y: -0.62, z: 5.3 } as const
// 弁を張る骨の輪と、道の上へ張り出して綱を受ける二本の骨。
export const hoop: Form = join(
  limb({
    path: Array.from({ length: 17 }, (_, i): Joint => {
      const p = onRing((i / 16) * TAU - Math.PI / 2, 0.14)
      return [...p, 0.2 + 0.03 * Math.sin(i * 2.1)]
    }),
    seed: 5,
    bands: [3.4, 7.4, 11.2],
    mud: 0,
  }),
  ...[-1, 1].map((s) =>
    limb({
      path: [
        [s * 2.3, -0.8, -2.5, 0.32],
        [s * 2.42, -1.2, 0.4, 0.29],
        [s * 2.5, -1.5, 2.5, 0.25],
        [s * 2.2, -1.1, 4.5, 0.2],
        [s * 1.7, 0.2, 5.75, 0.16],
        [s * 1.35, 1.5, 5.6, 0.05],
      ],
      seed: 7 + s,
      bands: [3.7, 6.2],
      mud: 0.9,
    }),
  ),
  limb({
    path: [
      [-2.35, bar.y, bar.z - 0.16, 0.16],
      [0, bar.y, bar.z, 0.12],
      [2.35, bar.y, bar.z - 0.14, 0.17],
    ],
    seed: 12,
    bands: [1.2, 3.5],
    mud: 0,
  }),
  ...[-1, 1].flatMap((s) => [
    lashing([s * 1.98, bar.y, bar.z - 0.12], 0.26, 0.24),
    // 輪を柱の骨へ縛った所。
    lashing([s * 2.36, -1.76, 2.5], 0.46, 0.2, [0, -S, C]),
  ]),
)
// 三枚の膜。open が 1 で縁へ畳まれ、beat で水に押されてふくらむ。
const leaves =
  (open: number, beat: number): Form =>
  (x, py, pz) => {
    const e = py - mid.y,
      f = pz - mid.z,
      y = e * C + f * S,
      z = f * C - e * S
    if (Math.abs(y) > 1.6 || Math.abs(x) > 3 || Math.abs(z) > 3.2) return
    const { r, a } = polar(x, z)
    if (r > 1.5) return
    let gap = 9,
      leaf = 0
    for (const [i, t] of seams.entries()) {
      // 合わせ目は、中心へ寄るほどねじれる。
      const q = apart(a, t + 0.5 * (1 - r) + 0.12 * Math.sin(r * 9 + i))
      if (q >= gap) continue
      gap = q
      leaf = i
    }
    const side = gap * r,
      // 縁から中心へ寄る襞。合わせ目に近いほど細かく寄る。
      crease = Math.sin(a * 19 + 3.2 * cloud(x * 0.9, z * 0.9, leaf + 2) + r * 2),
      // 畳まれた膜は、縁の近くに襞になって残る。
      keep = open ? 0.6 + 0.09 * Math.sin(a * 3 + 1) - 0.07 * beat + 0.035 * Math.sin(a * 17) : 0,
      pleat = open ? 0.13 * Math.sin(a * 21 + leaf) * step(keep, 1, r) : 0,
      swell = (1 - r * r) * step(0, 0.55, side) * (0.34 + 0.22 * beat),
      lip = step(0.2, 0.02, side) * step(1, 0.75, r),
      at = open
        ? pleat - 0.2 * step(1, keep, r)
        : swell + 0.2 * lip + 0.045 * crease * step(1, 0.6, r),
      wide = open ? 0.14 + 0.12 * step(keep + 0.18, keep, r) : 0.1 + 0.08 * lip,
      scale = ring.a
    // 開いた口の奥。
    if (open)
      put(
        Math.max(Math.abs(y + 0.62) - 0.07, (r - 0.96) * scale),
        stuff.tint,
        tone.gore,
        0.04 + 0.08 * cloud(x * 2, z * 2, 4),
        1,
      )
    const d = Math.max(
      Math.abs(y - at) - wide,
      (r - 1.02) * scale,
      open ? (keep - r) * scale * 1.3 : -1,
    )
    if (d >= hit.d) return
    const thin = cloud(x * 1.1, z * 1.1, 6),
      fold = grain(a * 9, r * 2, leaf + 4),
      wet = step(-1.2, -2.1, z + 0.6 * (thin - 0.5)),
      // 縁から枝分かれして、中心へ細くなる血管。
      branch = Math.abs(fract(a * 1.6 + 0.9 * cloud(x * 1.2, z * 1.2, 3) + r * 0.5) - 0.5),
      vein = branch < 0.05 * r * r + 0.006 && r > 0.35 && fold > 0.22,
      mouth = !open && side < 0.05 && r < 0.93,
      lit = !open && thin > 0.6 && r < 0.86 && lip < 0.3,
      deep = open ? pleat * 5 : crease,
      // 血の寄った所は、襞をまたいで大きくまだらになる。
      flush = cloud(x * 0.8 + 3, z * 0.8, 9) + 0.12 * (fold - 0.5) + 0.12 * step(0.5, 0.1, r)
    put(
      d * 0.8,
      stuff.tint,
      mouth
        ? tone.gore
        : // 薄い所は、鼓動の頂で中の血が透ける。
          lit && beat > 0.4 && thin > 0.64 && fold > 0.4
          ? special.ember
          : vein
            ? tone.gore
            : wet > 0.7 && fold > 0.5
              ? tone.moss
              : r > 0.94 || lip > 0.5 || flush > 0.62
                ? tone.clay
                : lit
                  ? tone.wax
                  : tone.pallor,
      mouth
        ? 0.08
        : vein
          ? 0.34 + 0.2 * fold
          : (lip > 0.5 || flush > 0.62 ? 0.3 : lit ? 0.34 : 0.4) +
            0.18 * fold +
            0.09 * deep -
            0.2 * wet -
            0.1 * step(0.9, 1, r),
      1,
    )
  }
// 膜の縁から、上の骨へ引く綱。
const cords = (open: number, beat: number): Form =>
  join(
    ...[-1.35, -0.45, 0.45, 1.35].flatMap((x, i) => {
      const a = Math.PI / 2 - x * 0.62,
        q = open ? 0.66 : 0.16 + 0.12 * (i % 3),
        foot = to(
          Math.cos(a) * ring.a * q,
          Math.sin(a) * ring.b * q,
          open ? 0.1 : 0.36 + 0.16 * beat,
        ),
        head: P = [x, bar.y - 0.04, bar.z],
        line = sag(foot, head, open ? 0 : 0.3 - 0.28 * beat, 5)
      return [sinew(line, 0.06, i + 3), lashing([x, bar.y, bar.z - 0.02], 0.16, 0.1, [1, 0, 0])]
    }),
  )
// 土手の下をくぐる口。閉じている間は、厚い襞が塞ぐ。
const plug: Form = (x, y, z) => {
  if (z > 1.8 || Math.abs(x) > 2 || Math.abs(y - face) > 1) return
  const fold = Math.sin(x * 6 + 0.8 * Math.sin(z * 1.3))
  put(
    Math.max(Math.abs(y - face - 0.09 * fold) - 0.16, Math.abs(x) - 1.3, z - 1.05) * 0.8,
    stuff.tint,
    fold < -0.7 ? tone.gore : z < -1.2 ? tone.moss : tone.pallor,
    0.3 + 0.16 * fold + 0.16 * cloud(x * 2, z * 1.2, 3),
    1,
  )
}
const valve = (open: number, beat: number): Part => ({
  lo: [-2.5, -4.2, -2.5],
  hi: [2.5, 0.3, 5.7],
  form: wrap(join(leaves(open, beat), cords(open, beat), ...(open ? [] : [plug]))),
  growth: { moss: 0.1, seed: 4 },
  slack: 0.16,
})
export const valves = {
  sluiceShut0: valve(0, 0),
  sluiceShut1: valve(0, 0.5),
  sluiceShut2: valve(0, 1),
  sluiceDrawn0: valve(1, 0),
  sluiceDrawn1: valve(1, 0.5),
  sluiceDrawn2: valve(1, 1),
}
// 小屋の巻き上げ機から弁の上の骨へ渡る綱。原点は水門と同じ。
export const sluiceArm: P = [7.6, 7.65, 6.48]
const line = (pull: number): Part => {
  const a: P = [2.05, -0.45, 5.35],
    path = sag(a, sluiceArm, 1.3 - 0.95 * pull, 10)
  return {
    lo: [1.2, -0.5, 2],
    hi: [8, 8, 7],
    form: wrap(join(sinew(path, 0.085, 4), rags(path, 0.95, 3, 0.75))),
    growth: { moss: 0, shelter: () => true },
    slack: 0.15,
  }
}
export const lines = {
  sluiceLine0: line(0),
  sluiceLine1: line(0.35),
  sluiceLine2: line(0.7),
  sluiceLine3: line(1),
}
