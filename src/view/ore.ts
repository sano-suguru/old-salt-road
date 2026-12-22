import type { Game, Prop } from '../game/model'
import { gust, windPhase } from '../game/sky'
import { height } from '../world/elevation'
import { clearAir } from './air'
import { flake, slab } from './bluffs'
import { sun } from './lighting'
import { type Paint, type Camera, tone } from './paint'
import { mat, noise } from './palette'
import { inFrame, patch } from './rainfall'

// 01B。鋳物の道の沢、渡る手前の上流岸だけ。向こう岸の同名の岩とは分ける。
export const oreBank = 'road-CF-2-cut-edge-1'

// 赤錆の岩に焼けた鉱滓が堆積した跡。銅の浮いた外殻が欠け、割れ目の内側は煤けている。
export function clinker(p: Paint, b: Prop) {
  const { x, y } = b
  const foot = [
    [-0.79, -0.35, 0.94],
    [-0.21, -0.6, 1.18],
    [0.66, -0.52, 0.64],
    [0.81, 0.2, 0.94],
    [0.38, 0.61, 0.75],
    [-0.61, 0.58, 0.48],
    [-0.82, 0.16, 0.82],
  ] as const
  const ring = foot.map(([u, v, z]) => ({
    base: [x + u, y + v, -0.08] as [number, number, number],
    rim: [x + u * 0.69, y + v * 0.67, z] as [number, number, number],
    seam: [x + u * 0.34, y + v * 0.17, 0.65] as [number, number, number],
  }))
  for (const [i, a] of ring.entries()) {
    const d = ring[(i + 1) % ring.length]!
    slab(
      p,
      a.base,
      d.base,
      a.rim,
      d.rim,
      tone(0x993f25, 0.74 + noise(3, i) * 0.48),
      0,
      i % 3 === 0 ? 1 : 0,
    )
    slab(p, a.rim, d.rim, a.seam, d.seam, tone(0x46372f, 0.66 + noise(4, i) * 0.73))
  }
  p.ground(x, y, 0.64, 0.6, 0.35, 0x201e22)
  // 雨で流れ出た赤土と細かな滓。浅瀬の水面や足場にはみ出さない薄い染み。
  patch(p, x, y, 0.025, 2.7, 1.96, 0x502923, 0.21)
  patch(p, x - 0.99, y + 0.19, 0.028, 1.89, 0.81, 0x843822, -0.31)
  for (let i = 0; i < 8; i++) {
    const r = noise(i, 3)
    flake(
      p,
      x - 0.6 - 1.21 * r,
      y + noise(i, 7) - 0.18,
      0.024,
      0.12 + 0.21 * noise(3, i),
      r,
      i % 2 ? 0x65362a : 0xcc7633,
    )
  }
  flake(p, x - 0.45, y + 0.4, 0.13, 0.76, 0.38, 0xc97130)
  flake(p, x + 0.53, y + 0.42, 0.1, 0.51, 0.77, 0x92442b)
  flake(p, x + 0.61, y - 0.48, 0.07, 0.49, 0.21, 0x9c583c)
}

export function fume(p: Paint, g: Game, c: Camera, b: Prop, budget: number) {
  const tick = Math.floor(p.seconds * 8)
  // 時刻は1 tickにつき0.8秒進む。風の予告中も煙と同じコマの強さで揺らす。
  const time = g.time + ((tick * 30) / 8 - g.tick) * 0.8
  const wind = gust(windPhase(time))
  const wet = g.weather === '雨'
  const light = (0.39 + sun(time) * 0.61) * (wet ? 0.82 : 1)
  const base = height(b.x, b.y) - height(c.x, c.y)
  let n = 0
  // 小さな塊が口を離れてから風に乗る。軽量時も根元を残し、裾からほどける粒を間引く。
  const low = c.low || (c.level ?? 0) > 0
  for (let age = tick % 2; age < 32 && n < budget; age += 2) {
    const id = (tick - age) / 2
    if (low && age > 7 && id & 1) continue
    const t = age / 32
    const size = (0.71 + 1.57 * t) * (0.76 + 0.48 * noise(id, 5)) * Math.min(1, (1 - t) * 4)
    const x = b.x + t * t * (3.54 + wind * 1.6) + t * (noise(id, 6) - 0.5) * 1.75
    const y = b.y + t * (0.48 + noise(id, 7) * 1.52)
    const z = 0.56 + t * (wet ? 3.32 : 4.24)
    if (!inFrame(p, c, x, y, base + z, size)) continue
    // 屋根が一枚だけでも、通り抜けた先から煙を再開しない。
    if (!clearAir(g, b, x, y, z + size)) break
    p.sprite(
      x,
      y,
      z,
      size,
      size,
      tone(0xb8b5af, light * (0.15 + t * 0.88 + noise(id, 8) * 0.16)),
      mat.smoke,
    )
    n++
  }
  return n
}
