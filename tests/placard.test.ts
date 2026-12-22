import { hidesCrown, battlement } from '../src/view/battlement'
import { expect, test } from 'vitest'
import { Paint, cream } from '../src/view/paint'
import { hidesBoard, placard } from '../src/view/placard'
import { valley518 } from './valleyFixture'

test('03・09A・11A　立て札には五種の印。手前に来た時だけ札を下げ、構えを見せる', () => {
  const p = new Paint()
  const notes = valley518().props.filter((b) => b.kind === 'sign' && b.id.endsWith('-note'))
  expect(notes.map((b) => b.id).toSorted()).toEqual([
    'A-resident-note',
    'E-resident-note',
    'F-resident-note',
    'F-water-note',
  ])
  // 河岸道専用の麦穂の印も、炭焼きの札と同じ位置で比較。
  notes.push({ ...notes.find((b) => b.id === 'A-resident-note')!, id: 'D-lane-note' })
  const marks = new Set<string>()
  for (const b of notes) {
    for (const angle of [30, 120, 210, 300]) {
      const camera = { x: b.x - 2, y: b.y - 0.4, angle, k: 16, low: false, alpha: 0 }
      p.start(camera, 0)
      const far = { x: camera.x, y: camera.y, floor: 0 }
      const near = { x: b.x - p.sin, y: b.y - p.cos, floor: 0 }
      expect(hidesBoard(p, b, far)).toBe(false)
      expect(hidesBoard(p, b, near)).toBe(true)
      expect(hidesBoard(p, b, { x: b.x + p.sin, y: b.y + p.cos, floor: 0 })).toBe(false)
      expect(hidesBoard(p, b, { x: b.x - 4 * p.sin, y: b.y - 4 * p.cos, floor: 0 })).toBe(false)
      placard(p, b, far)
      expect(p.count).toBeLessThan(72)
      const full = p.data.slice(0, p.count * 28)
      // 色を除いても彫り物の各段の幅と高さが異なる。
      const pattern = []
      for (let i = 0; i < full.length; i += 28) {
        if (full[i + 4] !== 0xffbd4d && full[i + 4] !== cream) continue
        pattern.push([Math.round((full[i + 7]! - full[i]!) * 100), Math.round(full[i + 2]! * 100)])
      }
      expect(pattern.length).toBeGreaterThanOrEqual(7)
      marks.add(JSON.stringify(pattern))
      p.start({ ...camera, low: true }, 0)
      placard(p, b, far)
      expect(p.data.slice(0, p.count * 28)).toEqual(full)
      p.start(camera, 0)
      placard(p, b, near)
      const cut = p.data.slice(0, p.count * 28)
      expect(cut.length).toBeLessThan(full.length / 2)
      p.start(camera, 0)
      placard(p, b, far, [near])
      expect(p.data.slice(0, p.count * 28)).toEqual(cut)
    }
  }
  expect(marks.size).toBe(5)
})

test('03・20　門楼と見張り塔は重なる上層を外し、石床までを残す', () => {
  const p = new Paint()
  const high = valley518().houses.filter((h) => h.name === '門楼' || h.name === '塔')
  expect(high).toHaveLength(8)
  for (const h of high) {
    for (const angle of [30, 120, 210, 300]) {
      const camera = { x: h.x, y: h.y, angle, k: 16, low: false, alpha: 0 }
      p.start(camera, 0)
      const side = (d: number) => ({ x: h.x + d * p.sin, y: h.y + d * p.cos, floor: h.floor })
      expect(hidesCrown(p, side(-11), h)).toBe(true)
      expect(hidesCrown(p, side(11), h)).toBe(false)
      expect(hidesCrown(p, side(-27), h)).toBe(false)
      const top = () => {
        let z = 0
        for (let i = 2; i < p.count * 28; i += 7) z = Math.max(z, p.data[i]!)
        return z
      }
      battlement(p, h)
      expect(top()).toBeGreaterThan(7)
      const full = p.count
      p.start(camera, 0)
      battlement(p, h, true)
      expect(top()).toBeGreaterThan(3)
      expect(top()).toBeLessThan(4)
      expect(p.count).toBeLessThan(full)
    }
  }
})
