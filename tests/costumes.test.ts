import { test, expect } from 'vitest'
import { kit, stack } from '../src/game/catalog'
import { start } from '../src/game/simulation'
import { figure } from '../src/view/figures'
import { outfit } from '../src/view/costumes'
import { carry, grip } from '../src/view/arms'
import { Paint } from '../src/view/paint'
import type { Job } from '../src/game/model'

function sample(job: Job) {
  const spawn = { x: 510, y: 1510, floor: 0 }
  const g = start({ spawn, houses: [], props: [], actors: [], roads: [] }, 518, job)
  const p = g.player
  p.angle = 0
  const paint = new Paint()
  function draw(tick = 0, x = 0, y = 0) {
    const snapshot = JSON.stringify(p)
    paint.start({ ...spawn, k: 16, angle: 30, low: false, alpha: 0 }, tick / 30)
    figure(paint, g, p, true, { x: p.x - x, y: p.y - y })
    expect(JSON.stringify(p)).toBe(snapshot)
    expect(paint.player.count).toBe(1)
    const body = paint.player.data
    return {
      faces: paint.count,
      forward: body[12]!,
      lift: body[13]!,
      shoe: body[14],
      side: body[15]!,
    }
  }
  return { p, draw }
}

test('05・19　四職の配色と実際の装備。袋・背負い物・矢束を外すと絵からも消える', () => {
  const colors = new Set<number>()
  const rough = new Set<string>()
  for (const job of ['従士', '弓兵', '工兵', '修道騎士'] as const) {
    const { p, draw } = sample(job)
    colors.add(outfit(p).cloth)
    const original = draw()
    for (const removed of p.items.filter(
      (s) => s.slot === 'bag' || s.slot === 'back' || s.item === 'arrow' || s.slot === 'off',
    )) {
      p.items = kit(job).filter((t) => t.id !== removed.id)
      expect(draw().faces).toBeLessThan(original.faces)
    }
    p.items = kit(job, true)
    rough.add(JSON.stringify(outfit(p)))
    expect(draw().shoe).not.toBe(original.shoe)
  }
  expect(colors.size).toBe(4)
  expect(rough.size).toBe(1)
})
test('10A　鉄兜と鎖帷子は頭と胴に着けて効いている間だけ見える', () => {
  const { p, draw } = sample('工兵')
  const plain = draw()
  const cap = stack('h', 'helmet'),
    mail = stack('a', 'mail')
  p.items.push(cap, mail)
  expect(draw()).toEqual(plain)
  cap.slot = 'head'
  const covered = draw()
  expect(outfit(p).helmet).toBe(true)
  mail.slot = 'armor'
  expect(outfit(p).armor).toBe('mail')
  expect(draw().faces).toBeGreaterThan(covered.faces)
  cap.wear = mail.wear = 0
  expect(draw()).toEqual(plain)
})

test('20D　3tickごとに足運びを更新。後退・横歩きは構えの方向と分離', () => {
  const { p, draw } = sample('修道騎士')
  p.moving = true
  p.guard = true
  expect(draw(1)).toEqual(draw(2))
  expect(draw(6).lift).toBeLessThan(0)
  expect(draw(18).lift).toBeGreaterThan(0)
  expect(Math.abs(draw(13).lift)).toBeLessThan(0.04)
  expect(draw(3, 0.05).forward).toBeCloseTo(-draw(3, -0.05).forward)
  expect(draw(3, 0, 0.05).forward).toBe(0)
  expect(draw(3, 0, 0.05).side).toBeGreaterThan(0)
  expect(draw(3, 0, -0.05).side).toBeLessThan(0)
  p.moving = false
  expect(draw(3)).toMatchObject({ forward: 0, side: 0, lift: 0 })
})

test('20D　鉄槌を15コマで段階的に振り上げ、添え手も同じ柄の上に残す', () => {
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
  const full = draw()
  arrows.count = 1
  expect(grip(p, 'bow').nocked).toBe(true)
  const last = draw()
  expect(last.faces).toBeLessThan(full.faces)
  p.items = p.items.filter((s) => s !== arrows)
  expect(grip(p, 'bow').nocked).toBe(false)
  expect(draw().faces).toBeLessThan(last.faces)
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
  const { p } = sample('弓兵')
  p.guard = true
  p.combat = { aim: 17 }
  const pose = grip(p, 'bow')
  const lines: number[][] = []
  carry(
    pose,
    (...args) => lines.push(args),
    () => {},
    false,
    0,
  )
  const arrow = lines.at(-1)!
  expect(arrow[0]).toBe(pose.x)
  expect(arrow[1]).toBe(pose.y)
  expect(arrow[4]).toBe(0)
  expect(pose.y).toBeGreaterThan(0.18)
  expect(pose.left![1]).toBe(pose.y)
})
