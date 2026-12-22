import { roofline } from '../game/roofline'
import type { House, Prop } from '../game/model'
import { towShed, watchHut, slipway } from '../world/marsh'
import { type Paint, beam, wood, oak, cream, iron, tone, dark } from './paint'
import { mat, noise } from './palette'

const hemp = 0xd8a663,
  verdigris = 0x397773
const both = [-1, 1]

// 杭をたどる前に、街道側からも漁網と滑車の違いを読めるようにする。
function net(p: Paint, x: number, y: number, torn: boolean) {
  p.box(x, y, 2.16, 1.82, 0.23, 0.13, oak)
  for (const side of both)
    for (let i = 0; i < 5; i++) {
      const u = x + side * (i * 0.29 - 0.78)
      const z = torn && i < 2 ? 0.58 : 1.13
      p.rod(u, y, 2.16, side * 0.413 * z, -0.08, -z, 0.055, side < 0 ? 0x90aaa0 : 0x678e82)
      if (side === 1 && !torn) p.box(u + 0.44, y - 0.08, 0.94, 0.12, 0.14, 0.17, dark)
    }
}
function pulley(p: Paint, x: number, y: number, s: number) {
  p.box(x, y, 2.08, 0.21, 1.23, 0.19, wood)
  p.rod(x, y - s * 0.15, 1.33, 0, s * 0.54, 0.78, 0.13, oak)
  p.box(x, y + s * 0.51, 1.75, 0.38, 0.19, 0.41, beam)
  p.box(x, y + s * 0.51, 1.82, 0.24, 0.22, 0.24, oak)
  p.box(x, y + s * 0.51, 1.88, 0.11, 0.25, 0.12, iron)
  for (const q of both)
    p.box(x + q * 0.15, y + s * 0.51, q > 0 ? 1.13 : 0.25, 0.079, 0.086, q > 0 ? 0.72 : 1.6, hemp)
  p.rod(x + 0.15, y + s * 0.51, 1.21, -0.18, 0, -0.22, 0.087, iron)
}

// 帆布を軒に渡し舟板と同じ青緑で縁をかがる。被害棟には既存の破れを残す。
export function canvas(p: Paint, h: House) {
  if ((h.id !== towShed && h.id !== slipway) || h.history === 'raid') return
  const { run, peak, rise } = roofline(h)
  const tow = h.id === towShed
  const sign = tow ? -1 : 1
  const y = h.y + (tow ? -2.97 : 0.36)
  const shade = tow ? 0xb89563 : 0xcfba8d
  const n = tow ? 5 : 7
  const from = tow ? 0.39 : 0.23
  const slope = (t: number) => peak - rise * t + 0.13
  const at = (t: number) => h.x + sign * run * t
  for (let i = 0; i < n; i++) {
    const edge = i === 0 || i === n - 1
    const top = from - 0.095 * noise(i, h.x)
    const end = !edge && i !== 2 ? 1.02 : 0.83 + noise(i, h.y) * 0.16
    const length = end - top
    const v = y + i * 0.417
    const cloth = edge ? 0x507664 : tone(shade, 0.81 + 0.21 * noise(y, i))
    p.quad(
      at(top),
      v,
      slope(top),
      0,
      0.416,
      0,
      sign * run * length,
      0,
      -rise * length,
      cloth,
      mat.plaster,
    )
    if (end > 1)
      p.quad(
        at(end),
        v,
        slope(end),
        0,
        0.416,
        0,
        -sign * 0.063,
        0.04,
        -0.29 - noise(y, i) * 0.41,
        cloth,
        mat.plaster,
      )
    if (edge || i === 2)
      p.rod(
        at(top),
        v,
        slope(top) + 0.023,
        sign * run * length,
        0,
        -rise * length,
        0.067,
        edge ? hemp : cream,
      )
  }
  p.rod(at(from), y - 0.13, slope(from) + 0.051, 0, n * 0.417 + 0.26, 0, 0.119, wood)
  for (const q of both)
    p.rod(
      at(0.77),
      y + n * 0.209,
      slope(0.77) + 0.056,
      sign * run * 0.17,
      q * (n * 0.209 + 0.31),
      -rise * 0.17,
      0.078,
      wood,
    )
}

// 壁の金具。どの飾りも壁一枚に取り付け、解体や断面に合わせて消す。
const loopX = (t: number) => 0.38 * Math.sin(t) * (1 - 0.34 * Math.cos(t))
function cable(p: Paint, x: number, y: number, side: number) {
  p.box(x, y, 1.85, 0.15, 0.47, 0.14, beam)
  for (let i = 0; i < 10; i++) {
    const t = (i * Math.PI) / 5,
      end = t + Math.PI / 5
    p.rod(
      x + loopX(t),
      y + side * 0.15,
      1.28 + 0.63 * Math.cos(t),
      loopX(end) - loopX(t),
      0,
      0.63 * (Math.cos(end) - Math.cos(t)),
      0.15,
      i % 3 ? hemp : 0xbb8846,
    )
  }
  p.rod(x, y + side * 0.15, 1.82, 0.23, 0, -1.46, 0.07, cream)
  p.box(x, y + side * 0.15, 1.59, 0.58, 0.19, 0.12, oak)
}
function winding(p: Paint, x: number, y: number, empty: boolean) {
  for (const s of both) {
    p.box(x + 0.66 * s, y, 0, 0.19, 0.63, 1.23, wood, mat.wood)
    p.box(x + 0.66 * s, y, 0.26, 0.22, 0.67, 0.11, iron)
    p.box(x + 0.53 * s, y, 0.47, 0.13, 0.86, 0.86, beam, mat.wood)
  }
  p.box(x, y, 0.76, 2.21, 0.27, 0.27, oak)
  for (let i = 0; i < 8; i++) {
    const size = empty && i > 3 ? 0.33 : 0.61
    p.box(
      x + 0.117 * (i - 3.5),
      y,
      0.89 - size / 2,
      0.116,
      size,
      size,
      i % 2 ? hemp : 0xa77341,
      mat.wood,
    )
  }
  p.rod(x - 0.95, y + 0.29, 0.34, 0, -0.58, 1.1, 0.16, wood)
  p.box(x - 1.14, y - 0.29, 1.36, 0.49, 0.12, 0.14, iron)
}

// 造りかけの舷側を木口と肋材で留める。両端を反らせ、取り外した板は抜け落ちる。
const hullZ = (a: number) => 0.57 + 0.068 * a * a
function ribs(p: Paint, x: number, y: number, u: number, side: number, wear: boolean) {
  const extent = u === 0 ? 1.4 : 1
  const rise = hullZ(u + extent / 2) - hullZ(u - extent / 2)
  const height = hullZ(u - extent / 2)
  p.box(x, y, 0.04, 0.14, 0.32, 1.56 + Math.abs(u) * 0.15, beam, mat.wood)
  for (let j = 0; j < (wear ? 2 : 3); j++) {
    p.rod(
      x - extent / 2,
      y + side * (0.123 + j * 0.04),
      height + j * 0.21,
      extent,
      0,
      rise,
      0.21,
      j === 2 ? verdigris : j ? 0xbb7436 : oak,
    )
  }
  p.rod(x, y + side * 0.19, hullZ(u) - 0.21, 0, side * 0.17, 1.06, 0.115, cream)
  p.box(x, y + side * 0.36, hullZ(u) + 0.31, 0.11, 0.09, 0.09, iron)
}

export function boatwork(p: Paint, b: Prop, h: House) {
  if (b.kind !== 'wall' || b.h >= b.w || (h.name !== '舟小屋' && h.name !== '渡守小屋')) return
  const s = Math.sign(b.y - h.y),
    u = Math.round((b.x - h.x) * 10) / 10
  const x = b.x,
    y = b.y + s * 0.3,
    used = h.history !== 'intact'
  if (s > 0 && h.id === slipway && Math.abs(u) <= 2.2) {
    ribs(p, x, y, u, s, used)
  } else if (s > 0 && h.id === towShed) {
    if (u === -2.2) winding(p, x, y + 0.105, used)
    if (u === 2.2) cable(p, x, y, s)
  } else if (s > 0 && h.id === watchHut) {
    if (u === 2.2) {
      // 水位を見る竿。乾いた上端に一尺ごとの刻み、根元は水に焼けた色。
      p.box(x, y, 0, 0.35, 0.15, 2.51, wood, mat.wood)
      for (let j = 0; j < 8; j++)
        p.box(
          x - 0.05,
          y + 0.11,
          0.16 + j * 0.3,
          j % 2 ? 0.15 : 0.37,
          0.07,
          0.11,
          j < 3 ? 0xa08858 : cream,
        )
      p.box(x, y, 2.19, 0.43, 0.23, 0.21, 0xbf4931)
    }
    if (u === -2.2) cable(p, x, y, s)
  } else if (s < 0) {
    if (u === -2.2) {
      if (h.id === towShed || h.id === slipway) pulley(p, x, y, s)
      else if (h.name === '渡守小屋' || h.id === 'F-h13') {
        if (!used) cable(p, x, y, s)
      } else net(p, x, y, used)
    }
    if (u !== 2.2) return
    const n = h.name === '渡守小屋' ? 2 : used ? 1 : h.id === slipway ? 3 : 2
    for (let i = 0; i < n; i++) {
      const a = x + (i - (n - 1) * 0.5) * 0.41
      const run =
        (h.id === watchHut || h.id === 'F-h13' ? (i === 0 ? -0.43 : 0.43) : i % 2 ? 0.28 : 0.43) *
        (used ? -1 : 1)
      const height = 2.42 - i * 0.23
      p.rod(a, y, 0.13, run, 0, height, 0.109, oak)
      p.rod(a, y, 0.13, run / 4, 0, height / 4, 0.255, used ? 0x44716b : verdigris)
      p.box(a + run / 4, y, 0.11 + height / 4, 0.249, 0.27, 0.087, cream)
    }
    p.box(x, y + s * 0.093, 1.34, 1.68, 0.17, 0.127, beam)
  }
}

// 木栓を打った踏板を濡れる場所だけに渡す。路面との段差は4cm以内。
export function planking(p: Paint, cx: number, radius: number) {
  function lay(x: number, y: number, n: number, width: number, sideways = false) {
    if (Math.abs(cx - x) > radius + (sideways ? n * 0.42 : 2)) return
    for (let i = 0; i < n; i++) {
      const r = noise(i, x),
        t = noise(y, i)
      const drift = (r - 0.5) * 0.234
      const a = x + (sideways ? -i * 0.39 : drift),
        b = y + (sideways ? drift : i * 0.39)
      const angle = sideways ? Math.PI / 2 : 0
      const length = width + (t - 0.5) * 0.42
      const board = tone(r < 0.23 ? 0x85634a : 0xab7d4f, 0.87 + 0.27 * t)
      p.box(a, b, -0.044, length, 0.357, 0.071, board, mat.wood, angle + drift * 0.29)
      if (r < 0.62) {
        const chip = (t < 0.5 ? -1 : 1) * (length * 0.5 - 0.19)
        p.ground(
          a + (sideways ? 0 : chip),
          b + (sideways ? chip : 0),
          0.033,
          0.42,
          0.069,
          0x593c2a,
          mat.plaster,
          angle - drift,
        )
      }
      for (const s of both) {
        const pin = s * (width / 2 - 0.19)
        p.ground(a + (sideways ? 0 : pin), b + (sideways ? pin : 0), 0.035, 0.085, 0.085, dark)
      }
      p.ground(
        a,
        b,
        0.031,
        0.36 + r * 0.38,
        0.148 + 0.093 * t,
        r > 0.4 ? 0xc49861 : 0x886440,
        mat.leaf,
        angle + t * 0.23,
      )
    }
  }
  lay(2491, 1580, 9, 1.48)
  lay(2498, 1598.95, 4, 1.33)
  lay(2512, 1598.92, 10, 1.62)
  lay(2533, 1603.18, 3, 1.24)
  lay(2540, 1603.36, 8, 1.94)
  lay(2540, 1584, 5, 1.66)
  lay(2554, 1598.96, 4, 2.23)
  lay(2554.38, 1601, 13, 1.49, true)
  // 材木の角を引きずった跡が少しずつ桟橋の方へ曲がる。
  if (Math.abs(cx - 2546) < radius + 10)
    for (let i = 0; i < 24; i++) {
      const r = noise(42, i),
        t = i / 23
      const a = 2549.53 - 9.39 * t,
        b = 1601 + 1.96 * t ** 8 + 0.15 * Math.sin(7 * t)
      if (r > 0.11)
        p.ground(
          a,
          b,
          -0.038,
          0.43 + r * 0.28,
          0.079 + r * 0.114,
          r < 0.4 ? 0x795132 : 0x634329,
          mat.plaster,
          r * 0.16 - 1.02 * t ** 6,
        )
    }
  if (Math.abs(cx - 2554) < radius + 5)
    for (let i = 0; i < 47; i++) {
      const r = noise(2554, i),
        s = noise(i, 2554)
      p.ground(
        2550.96 + r * 5.98,
        1598.76 + 1.67 * s,
        0.052,
        0.19 + 0.25 * r,
        0.086,
        i % 3 ? 0xe1b468 : 0x895126,
        mat.plaster,
        s * 4,
      )
    }
}
