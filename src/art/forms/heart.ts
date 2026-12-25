import { chance, clamp, cloud, fract, grain, step } from '../grain.ts'
import type { Part } from '../part.ts'
import { box, egg, face, facet, put, rod, slab, stuff, tube } from '../shapes.ts'
import { tone } from '../tones.ts'
import { lay, Mason, mix, TAU, type P } from './fortress-kit.ts'
import { crust } from './rocks.ts'

const bump = (v: number) => Math.sqrt(Math.max(0, 1 - 3.8 * v * v))
// 筋の束。along は筋の向き、across は束の並ぶ向き。脂の膜と黒ずみは大きな塊で付ける。
export function sinew(d: number, along: number, across: number, seed: number, wide = 0.42) {
  if (d > 0.35) {
    put(d, stuff.flesh)
    return
  }
  const n = Math.floor(across / wide),
    f = across / wide - n - 0.5,
    id = chance(n, seed, 5),
    film = cloud(along * 0.34 + seed, across * 0.4, seed),
    line = grain(along * 1.1, across * 9, id * 9)
  const t = film > 0.63 ? tone.bone : film < 0.36 ? tone.gore : tone.flesh
  crust(
    (d - wide * 0.2 * bump(f)) * 0.85,
    stuff.tint,
    t,
    (film > 0.63 ? 0.3 : film < 0.36 ? 0.5 : 0.24) +
      0.3 * step(0.25, 0.75, line) +
      (id - 0.5) * 0.12 -
      (Math.abs(f) > 0.44 ? 0.14 : 0),
    1,
  )
}
// 金色の血の通う細い管。near は管の中心からの距離、中央ほど明るい。
export const gold = (d: number, near = 0, wide = 0.1) =>
  put(d, stuff.amber, 0, 0, 0.95 - clamp(near / wide) * 0.6)
// 曲がった管。通る点の間を滑らかにつないだ物を渡す。
export function pipe(x: number, y: number, z: number, path: readonly P[], r: number, end = r) {
  let d = 1e9,
    run = 0
  const n = path.length - 1
  for (let i = 0; i < n; i++) {
    const e = rod(x, y, z, path[i]!, path[i + 1]!, mix(r, end, i / n), mix(r, end, (i + 1) / n))
    if (e < d) {
      d = e
      run = i
    }
  }
  return [d, run / n] as const
}
const tubeAt = (
  m: Mason,
  path: readonly P[],
  r: number,
  end: number,
  kind: 'vein' | 'gold',
  seed: number,
) => {
  const e = Math.max(r, end) + 0.1,
    at = (q: 0 | 1 | 2) => path.map((p) => p[q])
  return m.add(
    [Math.min(...at(0)) - e, Math.min(...at(1)) - e, Math.min(...at(2)) - e],
    [Math.max(...at(0)) + e, Math.max(...at(1)) + e, Math.max(...at(2)) + e],
    (x, y, z) => {
      const [d, k] = pipe(x, y, z, path, r, end)
      if (d > 0.6) return
      if (kind === 'gold') gold(d, 0.4 * grain(x * 3, y * 3, z * 3), 0.5)
      else
        sinew(
          d + 0.05,
          k * 6 + z * 0.6 + x * 0.3,
          Math.atan2(y - path[0]![1], x - path[0]![0]) * r * 1.4 + z * 0.2,
          seed,
          Math.max(0.16, r * 0.6),
        )
    },
  )
}

// 血管の道の枠。内側は幅3 m、高さ3.4 m。y の向きに2.4 mごとに連ねると、壁と金の管がつながる。
export function veinArch(): Part {
  const m = new Mason(201),
    long = 2.4
  m.add([-2.3, -1.2, -0.6], [2.3, 1.2, 4.15], (x, y, z) => {
    const w = (y / long) * TAU,
      up = Math.max(0, z - 1.2)
    const inner =
      z > 1.2
        ? (Math.hypot(x / 1.5, up / 2.2) - 1) * mix(1.5, 2.2, clamp(up / 2.4))
        : Math.abs(x) - 1.5 + 0.05 * Math.sin(w + z * 4)
    if (inner < -0.5 || inner > 1.2) return
    const a = Math.atan2(up, x)
    // 道を締める太い筋の輪と、斜めに渡る細い筋。
    const belt = y - 0.22 * Math.sin(a * 2 + 0.6),
      strand = y - 0.75 + 0.5 * Math.cos(a) * (x > 0 ? 1 : 0.7)
    const thick = 0.46 + 0.1 * Math.sin(a * 5 + 1)
    const ring = Math.max(
      Math.abs(inner - thick / 2) - thick / 2,
      Math.abs(belt) - 0.36 + 0.08 * Math.sin(a * 3),
    )
    const wall = Math.max(
      Math.abs(inner - 0.24) - 0.26,
      z - 1.45 - 0.2 * Math.sin(w + (x > 0 ? 1 : 3)) - 0.12 * Math.sin(w * 2 + x),
    )
    const end = Math.abs(y) - long / 2
    sinew(Math.max(ring, end), belt * 1.2 + a, a * 1.9 + belt * 0.2, 3, 0.36)
    sinew(
      Math.max(wall, end),
      Math.sin(w) * 0.4 + a,
      z + 0.13 * Math.sin(w + 1),
      x > 0 ? 4 : 5,
      0.34,
    )
    sinew(
      Math.max(Math.hypot(strand, inner - 0.2) - 0.13 - 0.03 * Math.sin(a * 6), end),
      a * 2,
      strand,
      8,
      0.2,
    )
    // 壁を走る金の管。
    for (const [h, r, p] of [
      [0.85, 0.085, 0.6],
      [0.4, 0.05, 2.4],
    ] as const) {
      const e = Math.hypot(z - h - 0.13 * Math.sin(w + p + (x > 0 ? 0 : 1.7)), inner + 0.03)
      gold(Math.max(e - r, end), e, r * 1.4)
    }
    // 輪の内側を回る管。
    const e = Math.hypot(belt - 0.05, inner + 0.02)
    if (z > 0.8) gold(Math.max(e - 0.06, end), e, 0.09)
  })
  for (const s of [-1, 1]) m.block(s * 1.8, 0, 0.6, long, -0.6, 1.7, { stuff: 'flesh', look: true })
  m.glows.push({ x: 0, y: 0, z: 2.9, kind: 'blood', power: 0.5, reach: 5, flame: 0 })
  return m.part({ moss: 0 })
}
// 骨の回廊の一片。x の向きに長さ4 m。柱の間は幅1.5 mで通り抜けられる。
export function arcade(): Part {
  const m = new Mason(207)
  for (const x of [-1, 1]) {
    m.bone(
      [
        [x, 0, 0.1],
        [x + 0.03, 0.02, 1.1],
        [x - 0.02, 0, 2.15],
      ],
      0.23,
      0.19,
      { seed: x + 4, knob: 0.33 },
    ).block(x, 0, 0.5, 0.5, -0.6, 3.2)
    m.add([x - 0.5, -0.5, -0.6], [x + 0.5, 0.5, 0.2], (px, y, z) => {
      const l = Math.hypot(px - x, y)
      lay(
        Math.max(l - 0.44, z - 0.12) + 0.03 * Math.sin(Math.atan2(y, px - x) * 7),
        stuff.bone,
        l,
        1,
      )
    })
    // 隣の柱へ伸びる肋骨。
    for (const s of [-1, 1])
      m.bone(
        [
          [x, 0, 2.15],
          [x + s * 0.3, 0.02, 2.65],
          [x + s * 0.72, 0, 3],
          [x + s * 1, 0, 3.12],
        ],
        0.17,
        0.11,
        { seed: x * 2 + s },
      )
  }
  // 上に背骨を一列に寝かせる。
  m.add([-2, -0.6, 2.95], [2, 0.6, 4.15], (x, y, z) => {
    const k = fract(x / 0.5) - 0.5,
      n = Math.floor(x / 0.5) & 7,
      id = chance(n, 2, 9),
      u = k * 0.5,
      h = z - 3.38 - 0.03 * Math.sin((x * TAU) / 4)
    const end = Math.abs(x) - 2
    lay(Math.max(Math.hypot(y, h) - 0.25 + 1.5 * u * u, Math.abs(u) - 0.21, end), stuff.bone, x, 1)
    lay(
      Math.max(rod(u, y, h, [0, 0, 0.1], [0.1, 0, 0.42 + 0.22 * id], 0.1, 0.045), end),
      stuff.bone,
      h,
      1,
    )
    lay(
      Math.max(rod(u, Math.abs(y), h, [0, 0.1, 0], [0.05, 0.48, 0.14], 0.085, 0.05), end),
      stuff.bone,
      y,
      1,
    )
    if (Math.abs(u) > 0.18) gold(Math.max(Math.hypot(y, h) - 0.17, end), 0.03)
  })
  return m.part({ moss: 0 })
}
// 肋骨の橋。長さ6 m（y の向き）、幅2.2 m。両端の歩ける面は z=0.1、中央は0.55。下から見える。
export function ribBridge(): Part {
  const m = new Mason(211)
  m.deep = -1.7
  const rise = (y: number) => 0.1 + 0.45 * (1 - (y / 3) ** 2)
  m.add([-1.75, -3.05, -1.7], [1.75, 3.05, 1.75], (x, y, z) => {
    const a = Math.abs(x),
      top = rise(clamp(y, -3, 3)),
      n = clamp(Math.floor(y / 0.4), -8, 7),
      id = chance(n, 3, 2),
      u = y - (n + 0.5) * 0.4
    const h = z - rise((n + 0.5) * 0.4)
    // 足元の肋骨。端は上へ反って手すりになる。
    const curl = a < 1.05 ? 0 : (a - 1.05) ** 2 * 1.6,
      gone = n === 3 && x > 0.45 ? 0.3 : 0
    lay(
      Math.max(slab(u, 0, h + 0.09 - curl, 0.175, 1, 0.09, 0.07), a - 1.18 - 0.1 * id + gone),
      stuff.bone,
      x,
      1,
    )
    if (n & 1) {
      const s = Math.sign(x) || 1,
        tall = 0.95 + 0.3 * id
      lay(
        rod(x, u, h, [s * 1.12, 0, 0], [s * 1.46, 0.03, tall * 0.5], 0.09, 0.075),
        stuff.bone,
        z,
        1,
      )
      lay(
        rod(x, u, h, [s * 1.46, 0.03, tall * 0.5], [s * 1.3, 0, tall], 0.075, 0.035),
        stuff.bone,
        z,
        1,
      )
    }
    // 真下を通る背骨と、垂れた筋。
    const spine = Math.hypot(x, z - top + 0.42) - 0.2 - 0.06 * Math.cos((u / 0.4) * TAU)
    lay(Math.max(spine, Math.abs(y) - 3), stuff.bone, y, 1)
    const cx = x - 0.5 * Math.sin(y * 1.3)
    sinew(Math.max(Math.hypot(cx, z - top + 0.62) - 0.1, Math.abs(y) - 3), y, cx, 4, 0.12)
    const m2 = Math.round(y / 1.1),
      drop = 0.5 + 0.7 * chance(m2, 1, 4),
      v = y - m2 * 1.1
    if (Math.abs(m2) < 3)
      sinew(
        rod(
          x,
          v,
          z - top,
          [0.3 * Math.sin(m2 * 2), 0, -0.5],
          [0.3 * Math.sin(m2 * 2) + 0.05, 0.03, -0.5 - drop],
          0.08,
          0.025,
        ),
        z,
        x,
        6,
        0.1,
      )
    const g = Math.hypot(a - 0.16, z - top + 0.3)
    gold(Math.max(g - 0.05, Math.abs(y) - 3), g, 0.07)
  })
  for (const s of [-1, 1]) {
    m.floor({
      x: 0,
      y: s * 2.2,
      w: 1.6,
      d: 2.3,
      z: 0.29,
      rise: s > 0 ? -0.34 : 0.34,
      turn: Math.PI / 2,
      stuff: 'stone',
    })
    m.block(s * 1.34, 0, 0.16, 6, 0, 1.3, { look: false, open: true })
  }
  m.floor({ x: 0, y: 0, w: 2.3, d: 2.8, z: 0.5, stuff: 'stone' })
  return m.part({ moss: 0 })
}
// 骨の階段。y=1.6 の床から y=-1.6 の z=2.4 へ登る。幅2 m。
export function boneStairs(): Part {
  const m = new Mason(217),
    steps = 12,
    run = 3.2
  m.add([-1.35, -1.6, -0.6], [1.35, 1.65, 2.42], (x, y, z) => {
    const k = (1.6 - y) / run,
      n = clamp(Math.floor(k * steps), 0, steps - 1),
      id = chance(n, 2, 7),
      u = y - (1.6 - ((n + 0.5) * run) / steps),
      up = ((n + 1) / steps) * 2.4,
      h = z - up,
      a = Math.abs(x)
    // 踏み面は長い骨を二本ずつ束ね、端の節を外に見せる。
    const half = 1 + 0.12 * id,
      knob = step(half - 0.26, half - 0.05, a) * 0.045
    lay(
      Math.max(slab(x, u, h + 0.09, half, 0.15 + knob, 0.09 + knob * 0.5, 0.075), h),
      stuff.bone,
      x,
      1,
    )
    // 段の下は、肉に埋まった骨の壁。
    const side = Math.max(a - 0.92, -k * run, (k - 1) * run, h + 0.12)
    sinew(side, z + x * 0.3, y * 0.8 + z * 0.5, 6, 0.36)
    const g = Math.hypot(a - 0.93, z - k * 2.4 * 0.62 - 0.12)
    gold(Math.max(g - 0.05, k - 0.97, 0.03 - k), g, 0.08)
  })
  m.floor({ x: 0, y: 0, w: run, d: 2, z: 1.2, rise: 2.4, turn: -Math.PI / 2, stuff: 'stone' })
  for (let i = 1; i < 6; i++)
    m.block(0, 1.6 - ((i + 0.5) * run) / 6, 2, run / 6, -0.6, i * 0.4, { look: false })
  return m.part({ moss: 0 })
}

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
  rim(m, 3)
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
  const net = Math.abs(cloud(u * 0.62 + seed, v * 0.62, seed) - 0.5),
    thin = cloud(u * 0.45 + 3, v * 0.45, seed + 4),
    fine = grain(u * 3.2, v * 0.9, seed)
  if (net < 0.016) gold(d - 0.035, net * 5, 0.09)
  else
    put(
      d,
      stuff.tint,
      thin > 0.58 ? tone.bone : tone.flesh,
      (thin > 0.58 ? 0.44 : 0.5) + 0.2 * step(0.3, 0.7, fine) - 0.26 * step(0.05, 0.018, net),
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
    const dome = 0.1 + 0.5 * step(0, 0.7, seam) * clamp(1.2 - r * 0.42) + 0.12 * clamp(1 - r)
    const d = Math.max(
      e - 0.05,
      Math.abs(y - dome * 0.5) - 0.16 - dome * 0.42 - 0.06 * Math.sin(r * 7),
      0.03 - seam,
    )
    sinew(d * 0.8, f * r * 3, r * 1.1 + k * 3, k + 2, 0.27)
    // 合わせ目から金の血が漏れる。
    gold(Math.max(e, Math.abs(y - 0.1) - 0.14, seam - 0.05), seam, 0.08)
  })
  if (!open) m.block(0, 0.1, 3.1, 0.9, -0.6, 3.4, { stuff: 'flesh', look: true })
  m.glows.push({ x: 0, y: 0.7, z: 1.8, kind: 'blood', power: 0.5, reach: 4, flame: 0 })
  return m.part({ moss: 0 })
}
// 番人の座。+y を向く。背もたれは肋骨の広がった背骨で、金の管が座へ集まる。
export function wardenSeat(): Part {
  const m = new Mason(239)
  m.add([-1.7, -1.5, -0.6], [1.7, 1.9, 0.5], (x, y, z) => {
    const l = Math.hypot(x, y * 0.92),
      n = l > 1.32 ? 0 : 1,
      a = Math.atan2(y, x)
    const d = Math.max(l - (n ? 1.28 : 1.58) - 0.05 * Math.sin(a * 9), z - (n ? 0.36 : 0.18))
    lay(d + (Math.abs(fract((a / TAU) * 11) - 0.5) > 0.47 ? 0.03 : 0), stuff.bone, a, 1)
  })
  m.add([-1.3, -1, 0.2], [1.3, 0.95, 1.5], (x, y, z) => {
    const a = Math.abs(x)
    // 骨盤を伏せた座面。
    let d = Math.max(
      egg(x, y - 0.05, z - 0.78, 0.78, 0.66, 0.34),
      -egg(x, y - 0.12, z - 1.12, 0.6, 0.55, 0.34),
    )
    d = Math.min(d, egg(a - 0.72, y + 0.28, z - 1.02, 0.22, 0.46, 0.42))
    d = Math.min(d, rod(a, y, z, [0.5, 0.3, 0.75], [0.6, 0.45, 0.2], 0.16, 0.2))
    d = Math.min(d, rod(a, y, z, [0.4, -0.4, 0.75], [0.5, -0.55, 0.2], 0.18, 0.2))
    lay(d, stuff.bone, z, 1)
    // 肘掛けの先は、握った手の骨。
    lay(rod(a, y, z, [0.84, -0.35, 1.18], [0.82, 0.55, 1.16], 0.085, 0.075), stuff.bone, y, 1)
    for (let i = 0; i < 4; i++)
      lay(
        rod(a, y, z, [0.72 + i * 0.065, 0.55, 1.2], [0.72 + i * 0.07, 0.74, 1.04], 0.04, 0.026),
        stuff.bone,
        y,
        1,
      )
  })
  const spine: P[] = [
    [0, -0.55, 0.6],
    [0, -0.78, 1.4],
    [0, -0.82, 2.2],
    [0, -0.66, 3],
    [0, -0.36, 3.6],
  ]
  m.add([-0.5, -1.45, 0.4], [0.5, 0, 3.9], (x, y, z) => {
    const [d, k] = pipe(x, y, z, spine, 0.17, 0.1),
      f = fract(k * 4 + ((z * 3.2) % 1))
    const n = Math.floor(z / 0.24),
      u = z - (n + 0.5) * 0.24
    lay(d + 0.05 * Math.abs(u) * 8 * 0.4, stuff.bone, z, 1)
    const cy =
      z < 1.4
        ? mix(-0.55, -0.78, (z - 0.6) / 0.8)
        : z < 2.2
          ? -0.8
          : mix(-0.82, -0.36, (z - 2.2) / 1.4)
    lay(
      rod(x, y - cy, u, [0, -0.1, 0], [0, -0.42 + z * 0.05, -0.08], 0.06, 0.03),
      stuff.bone,
      z,
      f > 2 ? 0 : 1,
    )
  })
  // 後光のように広がる肋骨。
  for (const s of [-1, 1])
    for (let i = 0; i < 6; i++) {
      const z = 1.45 + i * 0.36,
        wide = 1.15 + 0.35 * Math.sin((i / 5) * Math.PI) - (s > 0 && i === 3 ? 0.65 : 0),
        y = i < 4 ? -0.8 : -0.62 + (i - 4) * 0.16
      m.bone(
        [
          [0, y, z],
          [s * wide * 0.55, y - 0.14, z + 0.22],
          [s * wide, y + 0.12, z + 0.3 + i * 0.05],
          [s * wide * 1.05, y + 0.5, z + 0.12 + i * 0.06],
        ],
        0.085,
        0.04,
        { seed: i * 2 + s },
      )
    }
  for (const [i, p] of (
    [
      [
        [-1.6, 0.7, 0],
        [-1.1, 0.5, 0.42],
        [-0.55, 0.35, 0.62],
        [-0.2, 0.1, 0.9],
      ],
      [
        [1.5, 1, 0],
        [0.95, 0.75, 0.42],
        [0.5, 0.4, 0.6],
        [0.15, 0.1, 0.9],
      ],
      [
        [0.5, -1.4, 0],
        [0.3, -1.1, 0.5],
        [0.12, -0.95, 1.6],
        [0.06, -0.84, 2.6],
      ],
    ] as P[][]
  ).entries())
    tubeAt(m, p, 0.075, 0.045, i === 1 ? 'vein' : 'gold', i)
  m.block(0, -0.1, 1.9, 1.5, -0.6, 1.15, { look: false }).block(0, -0.75, 1.2, 0.5, 1.1, 3.6, {
    look: false,
  })
  m.block(0, 0, 2.5, 2.3, -0.6, 0.36)
  m.nooks.push({ x: 0, y: 0.15, z: 0.9, turn: Math.PI / 2, room: 'seat', use: 'seat' })
  m.glows.push({ x: 0, y: 0.2, z: 1.2, kind: 'blood', power: 0.7, reach: 5, flame: 0 })
  return m.part({ moss: 0 })
}
// エルゼが最後にいた跡。寝床、消えた手提げ灯、書き置き、使わなかった大槌。亡骸はない。
export function camp(): Part {
  const m = new Mason(241)
  m.add([-1.5, -1.2, -0.05], [1.5, 1.2, 0.75], (x, y, z) => {
    // 敷いた外套。端が折れ、人の寝ていた所だけへこむ。
    const p = x * 0.96 + y * 0.28 + 0.35,
      q = y * 0.96 - x * 0.28 - 0.25,
      wave = 0.035 * Math.sin(p * 5 + q * 3) + 0.03 * Math.sin(q * 9)
    const dent = 0.05 * step(0.45, 0.1, Math.hypot(p * 0.55, q))
    lay(
      Math.max(
        slab(p, q, z - 0.07 - wave + dent, 0.95 + 0.04 * Math.sin(q * 11), 0.44, 0.055, 0.04),
      ),
      stuff.dye,
      tone.slate,
      0.55 + wave * 3,
      0.2,
    )
    lay(slab(p + 0.75, q + 0.02, z - 0.2, 0.17, 0.32, 0.09, 0.08), stuff.dye, tone.linen, 0.6, 0.2)
    // 畳まれずに残った毛布。
    lay(
      slab(p - 0.62, q - 0.12, z - 0.17 + 0.05 * Math.sin(p * 13), 0.3, 0.36, 0.07, 0.06),
      stuff.dye,
      tone.linen,
      0.36,
      0.3,
    )
    // 倒れた手提げ灯。
    const lx = x - 0.75,
      ly = y - 0.55,
      lz = z - 0.13
    const r = Math.hypot(ly, lz)
    lay(Math.max(r - 0.085, Math.abs(lx) - 0.12), stuff.glass, lx, ly, 3)
    lay(Math.max(r - 0.12, Math.abs(Math.abs(lx) - 0.14) - 0.025), stuff.iron, 0, 0, 0.7)
    lay(
      Math.max(
        Math.abs(r - 0.1) - 0.018,
        Math.abs(fract((Math.atan2(lz, ly) / TAU) * 4) - 0.5) * r * 1.5 - 0.02,
        Math.abs(lx) - 0.14,
      ),
      stuff.iron,
      0,
      0,
      0.5,
    )
    // 開いた手帳と、重しを置いた紙。
    for (const [cx, cy, t] of [
      [0.3, -0.55, 0.4],
      [0.68, -0.35, 1.3],
      [0.62, -0.82, 2.5],
      [1.05, -0.6, 0.1],
    ] as const) {
      const c = Math.cos(t),
        s = Math.sin(t),
        u = (x - cx) * c + (y - cy) * s,
        v = (y - cy) * c - (x - cx) * s
      const ink =
        Math.abs(fract(v / 0.075) - 0.5) < 0.17 && Math.abs(u) < 0.1 + 0.03 * Math.sin(v * 60)
      lay(
        box(u, v, z - 0.045, 0.15, 0.2, 0.024),
        stuff.dye,
        ink ? tone.timber : tone.linen,
        ink ? 0.4 : 0.86,
        0.05,
      )
    }
    lay(slab(x - 0.3, y + 0.55, z - 0.085, 0.24, 0.18, 0.03, 0.02), stuff.dye, tone.cloth, 0.4, 0.2)
    lay(
      slab(x - 0.3, y + 0.55, z - 0.12, 0.2, 0.15, 0.03, 0.02) +
        (Math.abs(x - 0.3) < 0.015 ? 0.03 : 0),
      stuff.dye,
      tone.linen,
      0.9,
      0.08,
    )
    // 岩に立てた燃えさし。日を数えるように並べた。
    for (let i = 0; i < 6; i++) {
      const cx = -1.25 + i * 0.2,
        cy = -0.75 + 0.05 * Math.sin(i * 2),
        h = 0.05 + 0.05 * chance(i, 1, 3)
      lay(tube(x - cx, y - cy, z - h, 0.042, h), stuff.wax)
      lay(tube(x - cx, y - cy, z - 0.02, 0.075, 0.02), stuff.wax)
      lay(tube(x - cx, y - cy, z - h * 2 - 0.02, 0.012, 0.03), stuff.dark)
    }
    // 大槌。柄に赤い布を巻いてある。
    const a: P = [-1.05, 0.95, 0.1],
      b: P = [0.35, 1.02, 0.12]
    lay(rod(x, y, z, a, b, 0.036), stuff.wood, x, y, 0.7)
    lay(
      rod(x, y, z, [-0.5, 0.977, 0.105], [-0.2, 0.99, 0.11], 0.05) +
        (fract(x / 0.07) < 0.25 ? 0.015 : 0),
      stuff.dye,
      tone.cloth,
      0.6,
      0.2,
    )
    lay(slab(x - 0.42, y - 1.02, z - 0.13, 0.12, 0.2, 0.12, 0.03), stuff.iron, 0, 0, 0.8)
    // 革の鞄。
    lay(slab(x - 1.05, y - 0.05, z - 0.17, 0.2, 0.15, 0.17, 0.07), stuff.dye, tone.timber, 0.5, 0.2)
    lay(
      Math.max(slab(x - 1.05, y - 0.08, z - 0.24, 0.21, 0.16, 0.11, 0.06), -0.2),
      stuff.dye,
      tone.timber,
      0.66,
      0.2,
    )
    lay(
      Math.hypot(Math.hypot(x - 1.05, (z - 0.3) * 0.7) - 0.24, y + 0.05) - 0.02,
      stuff.dye,
      tone.timber,
      0.36,
      0.1,
    )
  })
  return m.part({ moss: 0 })
}
// 天井を貫いて下りた楔の先。先端は z=1.6、上は z=8.6 で天井に埋まる。
export function stakeRoot(): Part {
  const m = new Mason(251)
  m.add([-1.9, -1.9, 1.4], [1.9, 1.9, 8.6], (x, y, z) => {
    const h = z - 1.6,
      lean = h * 0.03,
      p = x - lean,
      w = h < 3.2 ? 0.04 + h * 0.27 : 0.9 + (h - 3.2) * 0.03,
      a = Math.abs(p),
      b = Math.abs(y)
    const e = Math.max(a, b) - w,
      side = a > b ? 2 : 7,
      u = a > b ? y : p
    if (e > 1.1) return
    if (e < 0.5) {
      const chip = facet(p, y, z, 0.8, 5),
        id = face.id,
        edge = face.edge
      const core = Math.max(e + 0.07 + chip * 0.07, (a + b) * Math.SQRT1_2 - w * 1.24, -h, z - 8.6)
      const split = Math.abs(cloud(u * 0.7 + side, h * 0.35, 3) - 0.5)
      if (split < 0.03 - 0.0022 * h) crust(core + 0.04, stuff.amber, 0, 0, 0.9 - split * 18)
      else crust(core, stuff.tint, tone.cobble, edge < 0.03 ? 0.08 : 0.26 + 0.18 * id)
      // 角を押さえる鉄。先は一つに合わさる。
      lay(
        Math.max(
          e - 0.02,
          w * 0.72 - Math.min(a, b) + 0.05 * grain(h * 1.5, side, 3),
          -h,
          z - 8.6,
          w - 0.26 - Math.max(a, b),
        ),
        stuff.iron,
        0,
        0,
        0.5,
      )
      const n = Math.round((h - 2) / 1.7)
      if (n >= 0)
        lay(
          Math.max(e - 0.07, Math.abs(h - 2 - n * 1.7) - 0.13, w - 0.2 - Math.max(a, b)),
          stuff.iron,
          0,
          0,
          0.75,
        )
    }
    // 刺さった所から垂れ下がった肉と、先へ集まる金の血。
    const l = Math.hypot(p, y),
      t = Math.atan2(y, p),
      flow = 5.9 + 0.9 * Math.sin(t * 3 + 1) + 0.5 * Math.sin(t * 7)
    sinew(
      Math.max(l - w * 1.2 - 0.12 - 0.34 * step(6, 8.5, z), flow - z, z - 8.6),
      z,
      t * 1.3,
      5,
      0.3,
    )
    for (let i = 0; i < 4; i++) {
      const c = i * 1.57 + 0.5 + 0.25 * Math.sin(h * 0.9 + i),
        r = w * 1.12 + 0.02,
        g = Math.hypot(p - Math.cos(c) * r * 1.02, y - Math.sin(c) * r * 1.02)
      if (h > 0.1) gold(Math.max(g - 0.045 - 0.03 * clamp(1 - h * 0.4), z - 7.2), g, 0.08)
    }
    gold(egg(p, y, h + 0.02, 0.1, 0.1, 0.17), 0)
  })
  m.block(0.05, 0, 1, 1, 3, 8.6, { look: false })
  m.glows.push({ x: 0, y: 0, z: 1.8, kind: 'blood', power: 1.2, reach: 7, flame: 0 })
  return m.part({ moss: 0 })
}
// 骨を積んだ壁。x の向きに長さ4 m。両端の並びが合うので、続けて置ける。
export function boneWall(): Part {
  const m = new Mason(257)
  m.add([-2, -0.6, -0.6], [2, 0.65, 3.15], (x, y, z) => {
    const s = y < 0 ? 5 : 0,
      f = Math.abs(y),
      w = (x / 4) * TAU,
      top = 2.75 + 0.16 * Math.sin(w + 1) + 0.12 * Math.sin(w * 3),
      end = Math.abs(x) - 2
    if (f > 1.2 || z > top + 0.7) return
    // 頭蓋の段は三つ。間を長い骨の端で埋める。
    const skulls = [0.42, 1.36, 2.3]
    const body = Math.max(f - 0.36, z - top, end)
    crust(body, stuff.tint, tone.gore, 0.3)
    const wrap4 = (n: number, c: number) => ((n % c) + c) % c
    for (const [k, h] of skulls.entries()) {
      const v = z - h - 0.03 * Math.sin(w * 2 + k)
      if (Math.abs(v) > 0.4) continue
      const q = x / 0.4 + (k & 1) * 0.5,
        n = wrap4(Math.floor(q), 10),
        id = chance(n + s, k, 11),
        u = (fract(q) - 0.5) * 0.4,
        tilt = (id - 0.5) * 0.5,
        a = u * Math.cos(tilt) + v * Math.sin(tilt),
        b = v * Math.cos(tilt) - u * Math.sin(tilt)
      if (id < 0.1) {
        // 抜けた頭蓋の奥に、金の血が溜まる。
        gold(Math.max(Math.hypot(u, v) - 0.14, f - 0.37, end), Math.hypot(u, v), 0.16)
        continue
      }
      let d = Math.min(
        egg(a, f - 0.38, b - 0.03, 0.165, 0.2, 0.17),
        box(a, f - 0.46, b + 0.15, 0.085, 0.07, 0.06) - 0.02,
      )
      const socket = Math.min(
        Math.hypot(Math.abs(a) - 0.066, b + 0.01) - 0.045,
        Math.max(Math.abs(a) * 1.6 + (b + 0.07) * 0.5 - 0.02, Math.abs(b + 0.09) - 0.03),
      )
      d = Math.max(d, end)
      if (socket < 0 && f > 0.45) lay(d + 0.05, stuff.dark)
      else lay(d, stuff.tint, tone.bone, 0.62 + (id - 0.5) * 0.3 - 0.2 * clamp(-b * 3), 1)
    }
    const row = Math.floor(z / 0.157),
      q = x / 0.2 + (row & 1) * 0.5,
      n = wrap4(Math.floor(q), 20),
      id = chance(n + s * 3, row, 13),
      near = Math.min(...skulls.map((h) => Math.abs(z - h - 0.03 * Math.sin(w * 2))))
    if (near > 0.17 && z < top - 0.04) {
      const u = (fract(q) - 0.5) * 0.2,
        v = (z / 0.157 - row - 0.5) * 0.157,
        l = Math.hypot(Math.abs(u) - 0.032, v)
      lay(
        Math.max(Math.hypot(l, Math.max(0, f - 0.38 - 0.06 * id)) - 0.068, end),
        stuff.tint,
        tone.bone,
        0.4 + 0.34 * id,
        1,
      )
    }
    // 上に寝かせた長い骨。
    const t = Math.round(y / 0.2),
      r = Math.hypot(y - t * 0.2, z - top - 0.04)
    const seg = Math.abs(fract(x / 1 + t * 0.31) - 0.5)
    if (Math.abs(t) < 2)
      lay(Math.max(r - 0.075 - 0.05 * step(0.38, 0.46, seg), end, seg - 0.485), stuff.bone, x, 1)
  })
  m.block(0, 0, 4, 1, -0.6, 2.7)
  return m.part({ moss: 0 })
}
