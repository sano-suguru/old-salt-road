import type { Game, Prop } from '../game/model'
import { nearby } from '../world/space'
import { mat } from './palette'
import { type Paint, beam, cream, dark, oak, tau, wood } from './paint'
import { cosB } from './projection'

// 09A。町と葦原の六つの杭は運河の北縁から1 m内側にある。
// 操作は杭のまま。縄だけを南へ渡し、籠の縁まで水に入れる。
// 荷揚げ場は石の雨吐きに重ならないよう、縄をもう一巻き繰り出す。
const span = (b: Prop) => (b.id.startsWith('E-') ? 3.12 : 1.94)
const radius = 0.66
const rush = 0xe7ae58
const tar = 0x342825

// 船底が近づいたら籠を押し下げ、通り過ぎたら元に戻す。舳先の向きも考慮。
function draught(g: Game, b: Prop) {
  let sink = 0
  // 杭を中心に探すと、沖へ転舵した舟の船尾を見落とす。
  const center = { x: b.x, y: b.y + span(b), floor: b.floor }
  for (const boat of nearby(g, center, 4)) {
    if (boat.kind !== 'boat') continue
    const a = boat.angle ?? 0,
      dx = b.x - boat.x,
      // 岸すれすれに漕ぐときは、水面に入った縄の上も船底が通る。
      dy = Math.min(center.y, Math.max(b.y + 1.4, boat.y)) - boat.y
    const gap = Math.hypot(
      Math.max(0, Math.abs(dx * Math.cos(a) + dy * Math.sin(a)) - boat.w / 2),
      Math.max(0, Math.abs(dy * Math.cos(a) - dx * Math.sin(a)) - boat.h / 2),
    )
    sink = Math.max(sink, Math.min(1, (1.24 - gap) / 0.75))
  }
  return sink
}

function tether(p: Paint, x: number, y: number, z: number, tied: boolean, length: number) {
  p.box(x, y, -0.04, 0.29, 0.28, 1.07, beam, mat.wood)
  p.box(x, y, 0.98, 0.31, 0.3, 0.1, oak)
  p.box(x, y, 0.09, 0.35, 0.34, 0.19, dark)
  p.box(x, y, 0.7, 0.64, 0.18, 0.14, wood)
  for (let i = 0; i < 3; i++) p.box(x, y, 0.57 + i * 0.13, 0.36, 0.36, 0.092, i === 1 ? oak : rush)
  const knot = tied ? 0xd44821 : 0x34827c
  p.box(x, y, 0.36, 0.31, 0.31, 0.17, knot)
  p.rod(x + 0.13, y, 0.49, 0.31, 0.12, -0.16, 0.174, knot)
  p.rod(x + 0.42, y + 0.12, 0.33, 0.045, -0.06, -0.23, 0.14, knot)
  // 縄は石積みの上を越えて水際で垂れる。
  const thick = Math.max(0.073, 1.2 / p.k)
  const height = (u: number) => 0.79 + (Math.max(0.04, z) - 0.79) * u - 0.32 * u * (1 - u)
  for (let i = 0; i < 4; i++) {
    const t = i / 4
    p.rod(
      x,
      y + length * t,
      height(t),
      0,
      length / 4,
      height(t + 0.25) - height(t),
      thick,
      i % 2 ? cream : rush,
    )
  }
}

const hoop = Array.from(
  { length: 12 },
  (_, i) => [radius * Math.sin((i * tau) / 12), -radius * Math.cos((i * tau) / 12)] as const,
)
function wicker(p: Paint, x: number, y: number, z: number, empty: boolean) {
  // 籠の底の暗がりと、持ち上げた時だけ見える菱形の目。
  if (z > 0) {
    p.ground(x, y, 0.004, 1.22, 0.62, 0x15353c)
    p.ground(x, y, 0.006, 0.86, 0.96, 0x16363c)
    if (empty)
      for (let j = -2; j <= 2; j++) {
        const w = 1.28 - j * j * 0.094
        const off = j * 0.151
        p.ground(x + off, y + off, 0.009, w, 0.069, 0x795438, 0, -Math.PI / 4)
        p.ground(x + off, y - off, 0.012, w, 0.066, 0x926e48, 0, Math.PI / 4)
      }
  }
  for (let i = 0; i < hoop.length; i++) {
    const [u, v] = hoop[i]!,
      [a, b] = hoop[(i + 1) % hoop.length]!
    const dx = a - u,
      dy = b - v
    const front = (u + a) * p.sin + (v + b) * p.cos > 0
    // 二色の横編みに縦ひごを交互に通す。内側は水面に落ちる影。
    p.quad(x + u, y + v, z, dx, dy, 0, 0, 0, -0.55, front ? (i % 2 ? 0x764227 : 0x955632) : tar)
    if (front) {
      for (let j = 0; j < (empty ? 2 : 1); j++)
        p.rod(
          x + u * 1.018,
          y + v * 1.018,
          z - 0.17 - j * 0.16,
          dx,
          dy,
          0,
          0.072,
          i % 2 === j ? rush : oak,
        )
      p.rod(x + u * 1.04, y + v * 1.04, z, 0, 0, -0.51, 0.079, i % 2 ? beam : oak)
    }
    p.rod(x + u, y + v, z, dx, dy, 0, 0.151, dark)
    p.rod(x + u, y + v, z + 0.055, dx, dy, 0, 0.107, i % 3 ? 0xd99d54 : 0xf3cc89)
    if (i % 3 === 0)
      p.rod(x + u * 0.91, y + v * 0.91, z + 0.11, u * 0.19, v * 0.19, -0.098, 0.131, 0x82502c)
  }
  if (empty) {
    // 回収した籠の弓なりの提げ手。
    for (let i = -3; i < 3; i++) {
      const t = i / 3
      p.rod(
        x + radius * t,
        y,
        z + 0.83 * (1 - t * t),
        radius / 3,
        0,
        (-0.83 * (2 * t + 1 / 3)) / 3,
        0.107,
        i === -1 || i === 0 ? 0x337e80 : rush,
      )
    }
  }
}

// 尾びれ、銀の腹、背と目。遠景の一画素を割らず、二尾を反対向きにする。
const scale = 0x86cfd2,
  belly = 0xe6fffd,
  back = 0x448895,
  eye = 0x141e28
function minnow(p: Paint, x: number, y: number, z: number, side: number) {
  const h = 1 / (p.k * cosB)
  const stripe = (left: number, up: number, w: number, height: number, colour: number) => {
    const off = (side * (left + w / 2)) / p.k
    p.sprite(x + off * p.cos, y - off * p.sin, z + up * h, w / p.k, height * h, colour)
  }
  if (p.k === 24) {
    stripe(-8, 0, 1, 2, scale)
    stripe(-8, 4, 1, 2, scale)
    stripe(-7, 1, 1, 4, belly)
    stripe(-6, 2, 2, 2, scale)
    stripe(-4, 2, 1, 2, belly)
    stripe(-3, 1, 9, 2, belly)
    stripe(-3, 3, 8, 1, belly)
    stripe(-3, 4, 7, 1, scale)
    stripe(-1, 5, 6, 1, back)
    stripe(-1, 0, 6, 1, scale)
    stripe(4, 4, 2, 1, belly)
    stripe(5, 3, 1, 1, eye)
    stripe(6, 2, 1, 2, scale)
    stripe(7, 2, 1, 1, belly)
  } else {
    const n = p.k === 16 ? 1 : 0
    stripe(-5 - n, 0, 1, 3 + n, scale)
    stripe(-4 - n, 1, 2 + n, 1, belly)
    stripe(-2, 1, 6 + n, 1, belly)
    stripe(-1, 0, 4 + n, 1, scale)
    stripe(-1, 2, 3 + n, 1, scale)
    stripe(2 + n, 2, 1, 1, eye)
    stripe(3 + n, 2, 1, 1, belly)
    if (n) stripe(0, 3, 4, 1, back)
  }
}

export function creel(p: Paint, g: Game, b: Prop) {
  const { x, y } = b
  const sink = draught(g, b)
  const z = (b.ready ? 0.204 : 0.465) - sink * 1.4
  tether(p, x, y, z, !!b.ready, (span(b) - radius) * (1 - sink) + 1.28 * sink)
  if (sink >= 1) return
  const v = y + span(b)
  wicker(p, x, v, z, !b.ready)
  const tick = Math.floor(p.seconds * 8)
  const wave = Math.sin(tick * 0.59 + x)
  if (b.ready && b.ready <= g.time) {
    for (const s of [-1, 1]) {
      const along = s * (p.k === 12 ? 0.18 : 0.21)
      const off = s * (0.026 + wave * 0.056)
      minnow(
        p,
        x + p.sin * along + p.cos * off,
        v + p.cos * along - p.sin * off,
        z - 0.111 - s * 0.031,
        s,
      )
      if (z < 0) continue
      p.ground(x + s * 0.82, v + 0.17 * wave, 0.012, 0.15, 0.38, 0x8bbeb8)
      p.ground(x + s * 0.73, v - 0.35 + 0.08 * wave, 0.011, 0.21, 0.095, 0xcfe5c7)
    }
  } else if (b.ready) {
    // 餌を仕掛けた籠だけ、朱塗りの浮きが立つ。
    const h = z + wave * 0.031
    p.box(x, v, h - 0.07, 0.33, 0.33, 0.18, cream)
    p.box(x, v, h + 0.11, 0.31, 0.31, 0.246, 0xf0421b)
    p.box(x, v, h + 0.35, 0.111, 0.112, 0.198, cream)
  }
}
