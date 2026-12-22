import { expect, it } from 'vitest'
import { valley518 } from './valleyFixture'
import { start } from '../src/game/simulation'
import { land } from '../src/view/ground'
import { roadside } from '../src/view/roadside'
import { Paint } from '../src/view/paint'
import { mat } from '../src/view/palette'
import { track } from '../src/view/track'
import { at } from '../src/world/terrain'

const g = start(valley518(), 518, '従士')
const camera = { x: 0, y: 0, k: 16, angle: 30, alpha: 0, low: false }

it('01B 七街道の痕跡と遮蔽物は向きを変えても各物件の位置に残る', () => {
  const p = new Paint()
  const props = g.props.filter(
    (b) => b.id.startsWith('road-') && !['crate', 'hearth'].includes(b.kind),
  )
  const trees = new Set<string>()
  const traces = new Set<string>()
  const seen = new Set<string>()
  for (const b of props) {
    if (b.kind === 'tree') {
      if (trees.has(b.name)) continue
      trees.add(b.name)
    }
    if (b.id.endsWith('-trace')) traces.add(b.name)
    const key = [
      b.kind,
      b.kind === 'sign' && b.id.endsWith('-sign') ? '標' : b.name,
      b.w > b.h,
    ].join('/')
    if (seen.has(key)) continue
    seen.add(key)
    for (const angle of [30, 120, 210, 300]) {
      p.start({ ...camera, angle }, 0)
      expect(roadside(p, b, false), b.name).toBe(true)
      const count = p.count
      expect(count).toBeGreaterThan(0)
      const points = p.data.subarray(0, 28 * count)
      expect(points.every(Number.isFinite), b.id).toBe(true)
      for (let j = 0; j < points.length; j += 7) {
        if (Math.hypot(points[j]! - b.x, points[j + 1]! - b.y) > 4)
          throw new Error(b.name + ' の描画が配置位置から離れすぎています')
      }
      if (b.kind === 'tree' || b.kind === 'roof') {
        p.start({ ...camera, angle }, 0)
        roadside(p, b, true)
        expect(p.count).toBeLessThan(count)
        expect(p.count).toBeGreaterThan(0)
      }
    }
  }
  expect(trees.size).toBe(3)
  expect(traces.size).toBe(7)
})

it('16B 旧版には銅山の新しい浅瀬を描かず、軽量設定でも水際を動かさない', () => {
  const p = new Paint(),
    waves = new Paint()
  const draw = (generatorVersion: number, low: boolean) => {
    const c = { ...camera, x: 2380, y: 950, low }
    p.start(c, 0)
    waves.start(c, 0)
    land(p, { ...g, generatorVersion }, c, [], waves)
    return waves.data.slice(0, waves.count * 28)
  }
  expect(draw(2, false)).toHaveLength(0)
  const water = draw(3, false)
  expect(water.length).toBeGreaterThan(0)
  expect(water[3]).toBe(mat.water)
  expect(draw(3, true).every((v, i) => v === water[i])).toBe(true)
  expect(waves.count * 28).toBe(water.length)
})

it('19 回転や再描画で道端の草や花を抽選し直さず、葦原にも異常な長さの茎を作らない', () => {
  const p = new Paint(),
    waves = new Paint()
  const draw = (angle: number) => {
    const c = { ...camera, x: 2100, y: 1606, angle }
    p.start(c, 0)
    waves.start(c, 0)
    land(p, g, c, [], waves)
    return p.data.slice(0, p.count * 28)
  }
  const first = draw(30)
  expect(first.every(Number.isFinite)).toBe(true)
  for (let j = 2; j < first.length; j += 7) {
    if (first[j]! < -0.5 || first[j]! > 2) throw new Error('草木の高さに異常があります')
  }
  draw(120)
  const restored = draw(30)
  expect(restored.length).toBe(first.length)
  expect(restored.every((v, i) => v === first[i])).toBe(true)
})

it('03 車道の曲がり角を両輪が曲がり、脇道では轍が途切れる', () => {
  const p = new Paint()
  const points = [at(0, 0), at(20, 0), at(20, 20)]
  function grooves(i: number, cart: boolean) {
    p.start(camera, 0)
    track(p, points, i, cart, 0, 20, 20, i === 1 ? 1 : 0, i === 1 ? 0 : 1)
    const lines = []
    for (let j = 0; j < p.count * 28; j += 28) {
      if (p.data[j + 3] !== mat.plaster) continue
      lines.push([p.data[j]!, p.data[j + 1]!, p.data[j + 7]!, p.data[j + 8]!] as const)
    }
    return lines
  }
  expect(grooves(1, false)).toHaveLength(0)
  const left = grooves(1, true).slice(-2)
  const right = grooves(2, true).slice(0, 2)
  expect(left).toHaveLength(2)
  for (const [i, line] of left.entries()) {
    const next = right[i]!
    expect(Math.hypot(line[2] - next[0], line[3] - next[1])).toBeLessThan(0.66)
  }
})

it('01B　矢や藁束を分けると箱の上も減り、別の品をしまっても復元しない', () => {
  const p = new Paint()
  const crates = g.props.filter((b) => b.id.startsWith('road-') && b.kind === 'crate')
  expect(crates).toHaveLength(14)
  for (const box of crates) {
    const stack = box.items[0]!
    const draw = (items: typeof box.items) => {
      p.start(camera, 0)
      expect(roadside(p, { ...box, items }, false), box.name).toBe(true)
      expect(p.data.subarray(0, 28 * p.count).every(Number.isFinite), box.name).toBe(true)
      return p.count
    }
    const full = draw(box.items),
      empty = draw([])
    expect(full).toBeGreaterThan(empty)
    if (stack.count > 1) {
      const part = draw([{ ...stack, count: 1 }])
      expect(part).toBeLessThan(full)
      expect(part).toBeGreaterThan(empty)
    }
    expect(draw([{ ...stack, id: 'other' }])).toBe(empty)
  }
  const old = { ...crates[0]!, name: '旅人の木箱' }
  p.start(camera, 0)
  expect(roadside(p, old, false)).toBe(false)
})
