import type { Game, House, Pos, Prop } from '../game/model'
import { elevation } from '../game/roofline'
import { covered, dripTicks, outlet, rainHeight } from '../world/rain'
import { water } from '../world/terrain'
import { nearby } from '../world/space'
import { type Paint, type Camera, white, tau } from './paint'
import { mat, noise } from './palette'
import { H, W, limit } from './pixels'
import { paved } from '../world/surface'
import { sinB } from './projection'

const cosB = Math.sqrt(1 - sinB * sinB)

export function muddy(g: Game, x: number, y: number) {
  const point = { x, y, floor: 0 }
  if (water(x, y, g.template, g.generatorVersion)) return false
  const close = nearby(g, point, 0)
  return (
    !covered(g, point, close) &&
    !g.houses.some((h) => paved(h, x, y)) &&
    !close.some((b) => (b.kind === 'floor' && b.hp > 0) || b.name === '回廊の屋根')
  )
}
// 地面の繰返し模様と異なり、切り抜きは1枚分のUVを使う。
export function patch(
  p: Paint,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  color: number,
  angle = 0,
) {
  const a = Math.cos(angle),
    b = Math.sin(angle)
  p.quad(
    x - (w * a - h * b) / 2,
    y - (w * b + h * a) / 2,
    z,
    w * a,
    w * b,
    0,
    -h * b,
    h * a,
    0,
    color,
    mat.leaf,
    1,
    1,
  )
}
export function wetFloor(p: Paint, x: number, y: number, age: number, previous?: Pos) {
  // 踏み込みと同時に低い泥を押し出し、次の雨で足形を薄める。
  const angle = previous ? Math.atan2(y - previous.y, x - previous.x) : 0
  const color = age < 0.52 ? 0x583c2b : 0x785534
  patch(p, x, y, 0.033, 0.327, 0.173, color, angle)
  patch(
    p,
    x - 0.145 * Math.cos(angle),
    y - 0.145 * Math.sin(angle),
    0.034,
    0.11,
    0.122,
    color,
    angle,
  )
  if (age < 0.24) {
    for (let i = 0; i < 3; i++) {
      const a = angle + (tau * i) / 3
      p.sprite(
        x + age * Math.cos(a),
        y + age * Math.sin(a),
        0.046 + age * (1.09 - 4 * age),
        1 / p.k,
        0.085,
        0x865839,
      )
    }
  }
}

// 水面と同じ毎秒8コマで外へ広がる弧。
export function impact(
  p: Paint,
  x: number,
  y: number,
  z: number,
  age: number,
  surface?: Game,
  splash = true,
) {
  const frame = Math.floor(age * 8)
  if (frame < 0 || frame >= 4) return 0
  const r = 0.12 + frame * 0.122
  const color = frame < 2 ? 0xd0e6df : 0x92b4bb
  if (!surface) p.ground(x, y, z, r * 2, r * 2, color, mat.ring)
  else {
    // 最大径は1m未満。地表と同じ1m区画で岸を切り、右・下側は対称な輪郭を反転して使う。
    let wet = false
    for (let i = Math.floor(x - r); i < x + r; i++)
      for (let j = Math.floor(y - r); j < y + r; j++) {
        const kind = water(i + 0.5, j + 0.5, surface.template, surface.generatorVersion)
        if (!kind || kind === 'bridge') continue
        const west = x - r >= i,
          north = y - r >= j
        const w = west ? Math.min(x + r, i + 1) - (x - r) : i - (x + r)
        const h = north ? Math.min(y + r, j + 1) - (y - r) : j - (y + r)
        p.quad(
          west ? x - r : x + r,
          north ? y - r : y + r,
          z,
          w,
          0,
          0,
          0,
          h,
          0,
          color,
          mat.ring,
          Math.abs(w) / (2 * r),
          Math.abs(h) / (2 * r),
        )
        wet = true
      }
    if (!wet) return 0
  }
  // 波紋の中央に立つ最初の一滴だけは飛沫の枠で数える。
  if (frame !== 0 || !splash) return 0
  p.sprite(x, y, z, 0.18, 0.169, white)
  return 1
}

export function inFrame(p: Paint, c: Camera, x: number, y: number, z: number, radius = 0) {
  const u = x - c.x,
    v = y - c.y
  return (
    Math.abs(u * p.cos - v * p.sin) * p.k <= W / 2 + 3 + radius * p.k &&
    Math.abs((u * p.sin + v * p.cos) * sinB - z * cosB) * p.k <= H / 2 + 6 + radius * p.k
  )
}

// 下端が床を通り抜けないよう上向きに線を引く。拡大率を替えても幅1、長さ2〜5内部画素。
function streak(p: Paint, x: number, y: number, z: number, pixels: number, color: number) {
  p.rod(x, y, z, 0, 0, pixels / (p.k * cosB), 1 / p.k, color)
}

function drip(p: Paint, x: number, y: number, source: number, phase: number, floor = 0) {
  const height = source - 0.04
  if (height < floor + 0.25) return
  if (phase < 0.8) {
    const size = Math.max(0, (phase - 0.29) / 0.51)
    if (size > 0)
      p.sprite(x, y, height - size * 0.168, Math.max(1 / p.k, 0.104 * size), size * 0.169, 0xc7e3ec)
  } else {
    const t = (phase - 0.8) * 5
    streak(p, x, y, floor + 0.082 + (height - floor - 0.25) * (1 - t * t), 3, 0xe6f6f7)
  }
}

export function drops(
  p: Paint,
  c: Camera,
  homes: House[],
  roofs: Prop[],
  visible: Prop[],
  lines: number,
  marks: number,
  particles: number = limit.normal.particles,
  cut?: ReadonlySet<string>,
) {
  let count = 0
  // 樋の位相は90tickごとの落水音に合わせる。音が届くかどうかは粒子枠に依存しない。
  for (const b of visible) {
    if (b.kind !== 'facility' || !b.hp || !b.name.endsWith('雨樋')) continue
    const tip = outlet(b)
    if (count >= lines || !inFrame(p, c, tip.x, tip.y, tip.z * 0.5)) continue
    count++
    // 口に付いた滴だけを溝と一緒に隠す。落ち始めた滴、飛沫、雨筋の残数はそのまま。
    const phase = ((p.seconds * 30) % dripTicks) / dripTicks
    if (phase < 0.8 && cut?.has(b.id)) continue
    drip(p, tip.x, tip.y, tip.z, phase, rainHeight(tip.x, tip.y, homes, roofs))
  }
  // 庇が壊れた位置からも滴る。建て直しで同じ位置に屋根が戻れば古い破損記録は無視。
  for (const b of roofs) {
    if (b.hp > 0 || !inFrame(p, c, b.x, b.y, 1)) continue
    const n = Math.min(5, Math.ceil(b.w * b.h))
    for (let j = 0; j < n && count < lines; j++) {
      const x = b.x + (j ? (noise(j, b.x) - 0.5) * b.w * 0.69 : 0)
      const y = b.y + (j ? (noise(j, b.y) - 0.5) * b.h * 0.69 : 0)
      if (rainHeight(x, y, homes, roofs) > 0) continue
      const phase = (p.seconds * 0.95 + j * 0.381) % 1
      drip(p, x, y, elevation(b), phase)
      if (phase < 0.475 && marks > 0) {
        particles -= impact(p, x, y, 0.097, phase / 0.95, undefined, particles > 0)
        marks--
      }
      count++
    }
  }
  return count
}

// 雨筋は世界の格子に固定する。同じ補間時刻の雨はカメラを動かしても追従しない。
// 候補用の記憶域を使い回し、上限に達したら遠い粒から間引く。
type Drop = { x: number; y: number; z: number; length: number; distance: number }
const candidates: Drop[] = Array.from({ length: limit.normal.rain * 2 }, () => ({
  x: 0,
  y: 0,
  z: 0,
  length: 0,
  distance: 0,
}))
const order: Drop[] = []
const closest = (a: Drop, b: Drop) => a.distance - b.distance
const cell = 1.5
export function downpour(p: Paint, c: Camera, homes: House[], roofs: Prop[], budget: number) {
  const radius = Math.ceil(Math.hypot(W / 2 / p.k, (H / 2 / p.k + 7 * cosB) / sinB) / cell) + 1
  const cx = Math.floor(c.x / cell),
    cy = Math.floor(c.y / cell)
  const density = (p.k / 24) ** 2 * (c.low || (c.level ?? 0) > 0 ? 0.48 : 0.95)
  order.length = 0
  for (let y = cy - radius; y <= cy + radius; y++)
    for (let x = cx - radius; x <= cx + radius; x++) {
      if (order.length === candidates.length || noise(x, y) >= density) continue
      const t = p.seconds * 1.45 + noise(y, x)
      const cycle = Math.floor(t)
      const u = (x + noise(x + cycle, y + 41)) * cell,
        v = (y + noise(y - cycle, x - 33)) * cell
      const z = 0.085 + 6.8 * (1 - t + cycle)
      if (!inFrame(p, c, u, v, z)) continue
      // 室内を見せるために切り取った屋根の真上には装飾の雨筋も重ねない。
      if (rainHeight(u, v, homes, roofs) > 0) continue
      const drop = candidates[order.length]!
      drop.x = u
      drop.y = v
      drop.z = z
      drop.length = 2 + Math.floor(noise(x + 16, y - 2) * 4)
      drop.distance = (u - c.x) ** 2 + (v - c.y) ** 2
      order.push(drop)
    }
  if (order.length > budget) {
    order.sort(closest)
    order.length = budget
  }
  for (const drop of order)
    streak(p, drop.x, drop.y, drop.z, drop.length, drop.length > 3 ? 0x95aeb8 : 0xb4cbd1)
}
