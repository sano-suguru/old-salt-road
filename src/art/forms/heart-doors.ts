import { clamp, cloud, fract, step } from '../grain.ts'
import type { Part } from '../part.ts'
import { put, stuff } from '../shapes.ts'
import { tone } from '../tones.ts'
import { Mason } from './fortress-kit.ts'
import { mix, type P, TAU } from './fortress-skin.ts'
import { gold, sinew } from './heart-flesh.ts'

// 扉と膜と弁に共通の、道を縁取る筋の輪。内側は幅3 m、高さ3.4 m。y が道の向き。
const rim = (m: Mason, seed: number, deep = 0.42) => {
  m.add([-2.3, -deep - 0.1, -0.6], [2.3, deep + 0.1, 4.2], (x, y, z) => {
    const e = mouth(x, z),
      a = Math.atan2(z - 1.4, x)
    const d = Math.max(
      Math.abs(e - 0.3) - 0.32 - 0.05 * Math.sin(a * 7 + seed),
      Math.abs(y) - deep + 0.35 * Math.abs(e - 0.3) ** 2,
    )
    sinew(d, y * 1.4 + e, a * 1.9 + y * 0.4, seed, 0.34)
    const g = Math.hypot(e + 0.01, Math.abs(y) - deep * 0.55)
    gold(g - 0.055, g, 0.08)
  })
  for (const s of [-1, 1])
    m.block(s * 1.82, 0, 0.64, deep * 2, -0.6, 3.4, { stuff: 'flesh', look: true })
}
// 道の口までの距離。負が内側。
const mouth = (x: number, z: number) =>
  z > 1.2
    ? (Math.hypot(x / 1.5, (z - 1.2) / 2.2) - 1) * mix(1.5, 2.1, clamp((z - 1.2) / 2.3))
    : Math.abs(x) - 1.5

// 骨の扉。指のような肋骨が左右から噛み合う。open は両側へ開いて折り畳んだ姿。
export function boneDoor(open: boolean): Part {
  const m = new Mason(223)
  rim(m, 3, 0.3)
  // 枠を抱える二本の牙。頂で互い違いに重なる。
  for (const s of [-1, 1])
    m.bone(
      [
        [s * 2.05, 0.12, -0.5],
        [s * 2.2, 0.2, 1.2],
        [s * 1.75, 0.22, 2.9],
        [s * 0.7, 0.2 + s * 0.1, 4],
        [-s * 0.5, 0.2 + s * 0.18, 4.3],
      ],
      0.34,
      0.09,
      { seed: s + 7, knob: 0.12 },
    )
  for (const s of [-1, 1])
    for (let i = 0; i < 7; i++) {
      const z = 0.28 + i * 0.44,
        r = 0.15 - i * 0.004,
        reach = Math.sqrt(Math.max(0.05, 1 - (Math.max(0, z - 1.2) / 2.3) ** 2)) * 1.5,
        off = s > 0 ? 0.1 : -0.12
      const path: P[] = open
        ? [
            [s * (reach + 0.12), 0, z + off],
            [s * (reach - 0.12), 0.55, z + off + 0.05],
            [s * (reach - 0.02), 1.15, z + off - 0.04],
            [s * (reach + 0.16), 1.6, z + off - 0.16],
          ]
        : [
            [s * (reach + 0.1), 0, z + off],
            [s * reach * 0.55, 0.26, z + off + 0.08],
            [s * reach * 0.05, 0.3, z + off + 0.02],
            [-s * reach * 0.42, 0.16, z + off - 0.08],
          ]
      m.bone(path, r, r * 0.42, { seed: i + s * 3 })
    }
  if (open) {
    for (const s of [-1, 1]) m.block(s * 1.62, 0.8, 0.4, 1.7, -0.2, 3, { look: false, open: true })
  } else {
    m.add([-1.6, -0.3, 0], [1.6, 0.1, 3.5], (x, y, z) =>
      film(
        Math.max(mouth(x, z) - 0.02, Math.abs(y + 0.1 + 0.08 * Math.sin(x * 2 + z)) - 0.05),
        x,
        z,
        4,
      ),
    )
    m.block(0, 0.05, 3.1, 0.5, -0.6, 3.4, { look: true })
  }
  m.glows.push({ x: 0, y: open ? 0 : -0.3, z: 2.2, kind: 'blood', power: 0.45, reach: 4, flame: 0 })
  return m.part({ moss: 0 })
}
// 薄い膜。奥の金の血が透け、枝分かれした管が走る。
function film(d: number, u: number, v: number, seed: number) {
  if (d > 0.4) {
    put(d, stuff.skin)
    return
  }
  const net = Math.abs(cloud(u * 0.75 + seed, v * 0.75, seed) - 0.5),
    small = Math.abs(cloud(u * 1.7 + 5, v * 1.7 + seed, seed + 2) - 0.5),
    thin = cloud(u * 0.5 + 3, v * 0.5, seed + 4)
  if (net < 0.018) gold(d - 0.03, net * 4, 0.09)
  else if (net < 0.034 || small < 0.014) put(d - 0.012, stuff.vein)
  // 薄い所ほど、向こうの光が透けて明るい。
  else
    put(
      d,
      stuff.tint,
      thin > 0.55 ? tone.bone : tone.flesh,
      thin > 0.55 ? 0.34 + (thin - 0.55) * 2 : 0.46 + thin * 0.7,
      1,
    )
}
export function membrane(torn: boolean): Part {
  const m = new Mason(229)
  rim(m, torn ? 6 : 5, 0.34)
  // 膜を引く筋。
  const pulls = Array.from({ length: 11 }, (_, i) => (i / 10) * Math.PI)
  m.add([-1.65, -0.45, 0], [1.65, 0.6, 3.5], (x, y, z) => {
    const e = mouth(x, z),
      a = Math.atan2(z - 1.3, x),
      r = Math.hypot(x, z - 1.3)
    if (!torn) {
      const sag = 0.24 * clamp(-e) * (1 + 0.3 * Math.sin(x * 3 + z * 2))
      film(Math.max(e - 0.02, Math.abs(y - sag) - 0.05), x, z, 9)
    } else {
      // 裂けた縁は手前へ垂れ、中央を通れる。
      const lip = -e - 0.24 - 0.34 * cloud(a * 1.7, 4, 2) - 0.25 * Math.max(0, z - 1.8),
        fold = 0.5 * clamp(-e) ** 1.4
      film(Math.max(e - 0.02, lip, Math.abs(y - fold) - 0.045), x, z, 9)
      for (const [px, long] of [
        [-0.75, 1.1],
        [0.2, 0.7],
        [0.85, 1.3],
      ] as const) {
        const t = 3.05 - Math.abs(px) * 0.4 - z
        film(
          Math.max(
            Math.abs(x - px - 0.08 * Math.sin(z * 4 + px)) - 0.17 * (1 - t / long),
            -t,
            t - long,
            Math.abs(y - 0.24 - 0.05 * Math.sin(z * 5)) - 0.035,
          ),
          x,
          z,
          7,
        )
      }
    }
    for (const p of pulls) {
      const du = Math.abs(Math.sin(a - p)) * r
      if (Math.cos(a - p) > 0 && du < 0.4)
        sinew(
          Math.max(Math.hypot(du, y - 0.03) - 0.02 - 0.09 * clamp(1 + e * 1.6), e, -e - 0.5),
          r,
          du,
          3,
          0.1,
        )
    }
  })
  if (!torn) m.block(0, 0, 3.1, 0.16, -0.6, 3.3, { stuff: 'soft', look: true })
  m.glows.push({
    x: 0,
    y: 0.3,
    z: 1.8,
    kind: 'blood',
    power: torn ? 0.35 : 0.6,
    reach: 4,
    flame: 0,
  })
  return m.part({ moss: 0 })
}
// 肉の弁。三枚の厚いひだが道を塞ぐ。open はひだが縁へ縮んだ姿。
export function valve(open: boolean): Part {
  const m = new Mason(233)
  rim(m, 8, 0.6)
  m.add([-1.7, -0.5, -0.1], [1.7, 1.05, 3.6], (x, y, z) => {
    const e = mouth(x, z)
    if (e > 0.4) return
    const h = z - 1.75,
      a = Math.atan2(h, x) + 0.52,
      r = Math.hypot(x, h),
      k = Math.floor((a / TAU) * 3 + 3) % 3,
      f = fract((a / TAU) * 3 + 3) - 0.5,
      seam = (0.5 - Math.abs(f)) * r * 2.1
    if (open) {
      // 縁に寄った三つの厚い塊。
      const tuck = 0.24 + 0.3 * Math.cos(f * Math.PI) ** 2
      sinew(
        Math.max(e - 0.1, -e - tuck, Math.abs(y - 0.12) - 0.46 + 0.5 * clamp(-e)),
        r * 1.2,
        a * 1.6 + y,
        k + 2,
        0.24,
      )
      return
    }
    const dome = 0.08 + 0.55 * step(0, 0.8, seam) * clamp(1.25 - r * 0.4) + 0.14 * clamp(1 - r),
      lip = step(0.5, 0.16, seam),
      thick = 0.16 + dome * 0.42 + 0.1 * lip
    // ひだは合わせ目から縁へ向かって広がる。
    sinew(
      Math.max(e - 0.05, Math.abs(y - dome * 0.5) - thick, 0.075 - seam) * 0.8,
      r,
      lip > 0.6 ? seam * 0.8 : f * 5.2 + k * 3,
      k + 2,
      0.3,
      lip > 0.6,
    )
    // 合わせ目から金の血が漏れる。
    gold(Math.max(e, Math.abs(y - dome * 0.5) - thick + 0.05, seam - 0.09), seam, 0.12)
    const run = Math.hypot(x - 0.06 * Math.sin(z * 5), y - 0.42) - 0.05
    if (z < 1.6 && z > 0.05) gold(Math.max(run - 0.02, z - 1.6), 0.02)
  })
  if (!open) m.block(0, 0.1, 3.1, 0.9, -0.6, 3.4, { stuff: 'flesh', look: true })
  m.glows.push({ x: 0, y: 0.7, z: 1.8, kind: 'blood', power: 0.5, reach: 4, flame: 0 })
  return m.part({ moss: 0 })
}
