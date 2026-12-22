import { expect, it } from 'vitest'
import { building } from '../src/view/country'
import { mat, palette, size } from '../src/view/palette'
import { Paint } from '../src/view/paint'
import { valley518 } from './valleyFixture'

it('19 板は幅を違えて5色に収め、床に透明な抜けを作らない', () => {
  const atlas = palette()
  const tile = atlas.slice(4 * size * size * mat.boards, 4 * size * size * (mat.boards + 1))
  const colors = new Set<number>()
  const seams: number[] = []
  for (let y = 0; y < size; y++) {
    const row = new Set<number>()
    for (let x = 0; x < size; x++) {
      const i = 4 * (y * size + x)
      if (tile[i + 3] !== 255) throw Error('床に穴がある')
      const color = (tile[i]! << 16) | (tile[i + 1]! << 8) | tile[i + 2]!
      colors.add(color)
      row.add(color)
    }
    if (row.size === 1) seams.push(y)
  }
  expect(colors.size).toBe(5)
  expect(seams[0]).toBe(0)
  const widths = seams.map((y, i) => (seams[i + 1] ?? size) - y)
  expect(new Set(widths)).toEqual(new Set([5, 6, 7, 8]))
})

it('03・20 木の床、石の地下、白い教会を区別し、屋根の切り取りと方位で床を変えない', () => {
  const g = valley518()
  const home = g.houses.find((h) => h.id === 'D-h0')!
  const chapel = g.houses.find((h) => h.name === '教会')!
  const p = new Paint()
  for (const angle of [30, 120, 210, 300])
    for (const cut of [true, false]) {
      const materials = (h: typeof home) => {
        p.start({ x: h.x, y: h.y, k: 16, alpha: 0, angle, low: false }, 0)
        building(p, h, cut)
        const faces = []
        for (let i = 0; i < p.count; i++) faces.push(p.data[i * 28 + 3])
        return faces
      }
      const boards = materials(home)
      expect(boards.slice(0, 3)).toEqual([mat.boards, mat.boards, mat.boards])
      expect(boards.slice(3)).not.toContain(mat.boards)
      expect(materials({ ...home, floor: -1 }).slice(0, 3)).toEqual([
        mat.stone,
        mat.stone,
        mat.stone,
      ])
      expect(materials(chapel)).not.toContain(mat.boards)
    }
})
