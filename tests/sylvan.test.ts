import { prune } from '../src/view/props'
import { projection } from '../src/view/projection'
import type { Prop } from '../src/game/model'
import { expect, it } from 'vitest'
import { Paint } from '../src/view/paint'
import { mat, palette, size } from '../src/view/palette'
import { waysideTree } from '../src/view/woodland'

it('岸の草と枝が混ざらず、湿り気で地面の影が抜けない', () => {
  const tiles = palette()
  const alpha = (layer: number, x: number, y: number) =>
    tiles[((layer * size + y) * size + x) * 4 + 3]!
  const grass = new Uint16Array(16),
    tree = new Uint16Array(16)
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      if (alpha(mat.meadow, x, y) < 128) throw Error('地表が抜ける')
      if (!alpha(mat.grass, x, y)) continue
      const side = y < 32 ? 16 : 32
      if (x % side === 0 || x % side === side - 1 || y % side === 0) throw Error('縁に葉が掛かる')
      const id = Math.floor(x / side) + (Math.floor(y / side) * size) / side
      const cells = side === 16 ? grass : tree
      cells[id] = cells[id]! + 1
    }
  expect(grass.every((n) => n > 0 && n < 16 * 16)).toBe(true)
  expect(tree.slice(4, 13).every((n) => n > 0 && n < 32 * 32)).toBe(true)
})

it('林床と葉を幹のそばに収め、軽量でも樹冠や根を動かさない', () => {
  const p = new Paint()
  for (const name of ['樅', '柳', '楡'])
    for (const angle of [30, 120, 210, 300]) {
      for (let t = 0; t < 40; t++) {
        const x = 310 + t * 0.717,
          y = 678 + t * 0.31
        for (const low of [false, true]) {
          p.start({ x: x - 24, y, angle, k: 20, low, alpha: 0 }, 0)
          waysideTree(p, x, y, name, false)
          for (let n = 0; n < p.count * 28; n += 7) {
            if (p.data[n + 3] !== mat.grass) continue
            const off = (p.data[n]! - x) * p.cos - (p.data[n + 1]! - y) * p.sin
            const z = p.data[n + 2]!
            if (Math.abs(off) > 2.9 || z < -0.08 || z > 7.3)
              throw Error(name + 'の葉が幹から離れすぎる ' + [off, z])
          }
        }
      }
    }
})

it('幹の前後で顔と胸に重なる葉を退け、梢と根は残す', () => {
  const p = new Paint()
  const name = '樅'
  // 葉の残る樅が生える所から三本を選ぶ。
  const living: { x: number; y: number }[] = []
  for (let x = 425; living.length < 3; x += 1.7) {
    p.start({ x, y: 466, angle: 30, k: 24, low: false, alpha: 0 }, 0)
    waysideTree(p, x, 466, name, false)
    let leaves = 0
    for (let i = 0; i < p.count * 28; i += 28) if (p.data[i + 3] === mat.grass) leaves++
    if (leaves > 8) living.push({ x, y: 466 })
  }
  for (const { x, y } of living) {
    const b: Prop = {
      x,
      y,
      floor: 0,
      name,
      kind: 'tree',
      id: 'road-t',
      w: 0.48,
      h: 0.48,
      hp: 10,
      items: [],
    }
    for (const angle of [30, 120, 210, 300])
      for (const d of [-0.7, 0.88]) {
        const c = { x, y, angle, k: 24, low: false, alpha: 0 }
        p.start(c, 0)
        const focus = { x: x - d * p.sin, y: y - d * p.cos, floor: 0 }
        expect(prune(p, focus, b)).toBe(true)
        waysideTree(p, x, y, name, true, focus)
        expect(p.data[30]).toBeCloseTo(-0.07)
        const lens = projection(angle, 1)
        let top = 0
        for (let i = 0; i < p.count * 28; i += 28) {
          if (p.data[i + 3] !== mat.grass) continue
          const z = p.data[i + 2]!
          top = Math.max(top, z)
          const x1 = p.data[i]! - focus.x,
            y1 = p.data[i + 1]! - focus.y
          if (x1 * p.sin + y1 * p.cos < -0.36) continue
          const a = lens.project(x1, y1, z)
          const u = lens.project(
            p.data[i + 21]! - focus.x,
            p.data[i + 22]! - focus.y,
            p.data[i + 23]!,
          )
          if (Math.min(a.x, u.x) < 0.29 && Math.max(a.x, u.x) > -0.29 && a.y < -0.58 && u.y > -1.53)
            throw Error('葉が顔か胸に重なる ' + [x, d, angle])
        }
        expect(top).toBeGreaterThan(2.8)
      }
  }
})

it('樅の太い幹が足元より下でも細い先端だけ胸を横切らない', () => {
  const p = new Paint()
  const x = 420,
    y = 470
  for (const angle of [30, 120, 210, 300]) {
    const lens = projection(angle, 1)
    for (let d = 4; d < 7; d += 0.25) {
      p.start({ x, y, angle, k: 24, alpha: 0, low: false }, 0)
      const focus = { x: x - d * p.sin, y: y - d * p.cos, floor: 0 }
      waysideTree(p, x, y, '樅', true, focus)
      for (let i = 0; i < p.count * 28; i += 7) {
        if (p.data[i + 3] !== mat.flat) continue
        const v = lens.project(p.data[i]! - focus.x, p.data[i + 1]! - focus.y, p.data[i + 2]!)
        if (Math.abs(v.x) < 0.2 && v.y < -0.65 && v.y > -1.39)
          throw Error('胸に重なる ' + [d, angle])
      }
    }
  }
})
