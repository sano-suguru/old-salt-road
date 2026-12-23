import { test, expect } from 'vitest'
import { stack } from '../src/game/catalog'
import { kit } from './journey'
import { start } from './journey'
import { figure } from '../src/view/figures'
import { outfit } from '../src/view/costumes'
import { grip } from '../src/view/arms'
import { arrow } from '../src/view/arsenal'
import { Paint } from '../src/view/paint'
import type { Job } from '../src/game/model'
import type { Volume } from '../src/view/volume'
import { extent, parts, type Part } from './parts'

function sample(job: Job) {
  const spawn = { x: 510, y: 1510, floor: 0 }
  const g = start({ spawn, houses: [], props: [], actors: [], roads: [] }, 518, job)
  const p = g.player
  p.angle = 0
  const paint = new Paint()
  let clock = 0
  function draw(ticks = 1) {
    const snapshot = JSON.stringify(p)
    for (let i = 0; i < ticks; i++) {
      paint.start({ ...spawn, k: 24, angle: 30, low: false, alpha: 0 }, ++clock / 30, g)
      figure(paint, g, p, true)
    }
    expect(JSON.stringify(p)).toBe(snapshot)
    return parts(paint.volumes)
  }
  return { p, draw }
}
const models = (list: Part[]) => new Set(list.map((part) => part.model))

test('四職の配色と実際の装備。袋・背負い物・矢束を外すと絵からも消える', () => {
  const colors = new Set<number>()
  const rough = new Set<string>()
  const heads = new Set<Volume>()
  for (const job of ['従士', '弓兵', '工兵', '修道騎士'] as const) {
    const { p, draw } = sample(job)
    colors.add(outfit(p).cloth)
    const original = draw()
    for (const model of models(original)) {
      const top = extent(original.find((part) => part.model === model)!).high[2]
      if (top > 1.6) heads.add(model)
    }
    for (const removed of p.items.filter(
      (s) => s.slot === 'bag' || s.slot === 'back' || s.item === 'arrow' || s.slot === 'off',
    )) {
      p.items = kit(job).filter((t) => t.id !== removed.id)
      expect(draw().length, job + removed.item).toBeLessThan(original.length)
    }
    p.items = kit(job, true)
    rough.add(JSON.stringify({ ...outfit(p), hair: 0, skin: 0 }))
  }
  expect(colors.size).toBe(4)
  // 着古した布は一人ずつ違う。装備を失っても誰なのかが分かる。
  expect(rough.size).toBe(4)
  // 髪形と頭巾は四人とも別の形。
  expect(heads.size).toBeGreaterThanOrEqual(4)
})
test('鉄兜と鎖帷子は頭と胴に着けて効いている間だけ見える', () => {
  const { p, draw } = sample('工兵')
  const plain = models(draw())
  const cap = stack('h', 'helmet'),
    mail = stack('a', 'mail')
  p.items.push(cap, mail)
  expect(models(draw())).toEqual(plain)
  cap.slot = 'head'
  const covered = models(draw())
  expect(outfit(p).helmet).toBe(true)
  expect([...covered].filter((m) => !plain.has(m)).length).toBeGreaterThan(0)
  mail.slot = 'armor'
  expect(outfit(p).armor).toBe('mail')
  const armed = models(draw())
  expect([...armed].filter((m) => !covered.has(m)).length).toBeGreaterThan(0)
  cap.wear = mail.wear = 0
  expect(models(draw())).toEqual(plain)
})

test('足は進んだ向きと距離に合わせて出る。横歩きと後退でも構えた向きは変えない', () => {
  for (const [dx, dy] of [
    [1, 0],
    [-1, 0],
    [0, 1],
  ] as const) {
    const { p, draw } = sample('修道騎士')
    p.moving = true
    p.guard = true
    const steps: number[] = []
    for (let i = 0; i < 40; i++) {
      p.x += dx * 0.05
      p.y += dy * 0.05
      const low = draw().map(extent)
      const ground = Math.min(...low.map((e) => e.low[2]))
      expect(ground).toBeGreaterThan(-0.09)
      expect(ground).toBeLessThan(0.1)
      // 両足のうち前にある方の位置。
      steps.push(Math.max(...low.filter((e) => e.high[2] < 0.3).map((e) => e.high[0])) - p.x)
    }
    expect(Math.max(...steps.slice(15)) - Math.min(...steps.slice(15))).toBeGreaterThan(0.08)
    p.moving = false
    draw(40)
    const still = draw().map((part) => part.at(0, 0, 0))
    const later = draw().map((part) => part.at(0, 0, 0))
    // 呼吸の揺れだけが残る。
    for (const [i, a] of still.entries())
      expect(Math.hypot(...a.map((v, j) => v - later[i]![j]!))).toBeLessThan(0.03)
  }
})

test('鉄槌を15コマで段階的に振り上げ、添え手も同じ柄の上に残す', () => {
  const { p } = sample('修道騎士')
  const ready = grip(p, 'mace')
  let height = ready.z
  for (let i = 11; i > 0; i -= 2) {
    p.windup = i
    const pose = grip(p, 'mace')
    expect(pose.z).toBeGreaterThanOrEqual(height)
    const [x, y, z] = pose.left!
    const t = (x - pose.x) / pose.dx
    expect(t).toBeGreaterThan(0)
    expect(y).toBeCloseTo(pose.y + pose.dy * t)
    expect(z).toBeCloseTo(pose.z + pose.rise * t)
    height = pose.z
    if (i > 1) {
      p.windup--
      expect(grip(p, 'mace')).toEqual(pose)
    }
  }
  expect(height - ready.z).toBeGreaterThan(0.4)
})

test('弓に番える最後の一本は背中に残さず、使い切ると弦からも消える', () => {
  const { p, draw } = sample('弓兵')
  const arrows = p.items.find((s) => s.item === 'arrow')!
  p.guard = true
  const full = draw().length
  arrows.count = 1
  expect(grip(p, 'bow').nocked).toBe(true)
  const last = draw().length
  expect(last).toBeLessThan(full)
  p.items = p.items.filter((s) => s !== arrows)
  expect(grip(p, 'bow').nocked).toBe(false)
  expect(draw().length).toBeLessThan(last)
})

test('鉄槌を持ち上げた手は頭の中を通らない', () => {
  const { p } = sample('修道騎士')
  for (let i = 11; i > 0; i--) {
    p.windup = i
    const pose = grip(p, 'mace')
    for (const [u, v, h] of [[pose.x, pose.y, pose.z] as const, pose.left!]) {
      expect(Math.hypot(u, v, h - 1.21)).toBeLessThan(0.81)
      if (h >= 1.38 && h <= 1.75) expect(Math.max(Math.abs(u), Math.abs(v))).toBeGreaterThan(0.24)
    }
  }
})

test('弦を頬まで引いても矢軸が射手の水平方向と平行', () => {
  const { p, draw } = sample('弓兵')
  p.guard = true
  p.combat = { aim: 17 }
  const pose = grip(p, 'bow')
  expect(pose.y).toBeGreaterThan(0.18)
  expect(pose.left![1]).toBe(pose.y)
  const shaft = draw().find((part) => part.model === arrow())!
  const [x, y, z] = shaft.model.pivot
  const a = shaft.at(x, y, z),
    b = shaft.at(x + 10, y, z)
  expect(Math.abs(b[2] - a[2])).toBeLessThan(0.09 * Math.abs(b[0] - a[0]))
  expect(Math.abs(b[1] - a[1])).toBeLessThan(0.09 * Math.abs(b[0] - a[0]))
})
