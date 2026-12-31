import { expect, it } from 'vitest'
import { H, project, W, type Camera } from '../src/render/screen.ts'
import { bodyMask, lightAreas, Sight, touches, type Lamp } from '../src/render/sight.ts'
import { ladder } from '../src/view/camera.ts'

const camera: Camera = { x: 100, y: 200, z: 1, k: 24, angle: Math.PI / 6 }
const lamp = (x: number, y: number, reach: number): Lamp => ({
  layer: 0,
  x,
  y,
  z: 1,
  hue: [1, 1, 1],
  power: 1,
  reach,
})
it('光が画面に届く灯りは、灯りそのものが画面の外にあっても残す', () => {
  let out = 0
  for (let a = 0; a < 32; a++)
    for (let d = 0; d < 40; d += 0.5) {
      const l = lamp(100 + Math.cos(a) * d, 200 + Math.sin(a) * d, 7),
        lights = (r: number) => {
          for (let i = 0; i < 24; i++)
            for (let s = 0; s <= r; s += 0.5) {
              const t = (i / 24) * Math.PI * 2,
                p = project(camera, l.x + Math.cos(t) * s, l.y + Math.sin(t) * s, 0)
              if (Math.abs(p.x) < W / 2 && Math.abs(p.y) < H / 2) return true
            }
          return false
        }
      if (lights(l.reach)) expect(touches(camera, l), `${a} ${d}`).toBe(true)
      else if (!touches(camera, l)) out++
    }
  expect(out).toBeGreaterThan(200)
})

it('日差しに負けて狭まった灯りは、狭まった分だけ早く選ばなくなる', () => {
  const far = lamp(100 + 26, 200, 10)
  expect(touches(camera, far)).toBe(true)
  expect(touches(camera, { ...far, spread: 0.5 })).toBe(false)
})

it('灯りがない横穴と、画面全体を照らす光の筋はそれぞれ一度で描く', () => {
  const s = new Sight()
  expect(lightAreas(camera, s)).toEqual([{ x: 0, y: 0, w: W, h: H, mask: 0 }])
  s.count = 12
  s.lamps.set([10, 50, 5, 1], 11 * 4)
  s.hues[11 * 4 + 3] = 1
  s.cones[11 * 4 + 3] = 1
  expect(lightAreas(camera, s)).toEqual([{ x: 0, y: 0, w: W, h: H, mask: 1 << 11 }])
  s.lamps[11 * 4 + 3] = 0
  expect(lightAreas(camera, s)).toEqual([{ x: 0, y: 0, w: W, h: H, mask: 0 }])
})

it('隣の区画をまとめても、灯りの範囲と遮りの行を保ち、全画素を一度ずつ描く', () => {
  const s = new Sight()
  s.count = 12
  for (let i = 0; i < s.count; i++) {
    s.lamps.set(
      [camera.x + Math.cos(i) * i * 1.9, camera.y - 8 + i, 1 + (i % 4), i % 4 === 2 ? 0 : 1],
      4 * i,
    )
    s.hues[4 * i + 3] = 3 + (i % 4) * 2
  }
  for (const k of ladder) {
    for (const angle of [0, Math.PI / 6, Math.PI / 2, Math.PI * 1.5]) {
      const c = { ...camera, angle, k }
      const areas = lightAreas(c, s)
      expect(areas.length).toBeLessThanOrEqual(40)
      let painted = 0
      for (const r of areas) {
        expect(r.x).toBeGreaterThanOrEqual(0)
        expect(r.y).toBeGreaterThanOrEqual(0)
        expect(r.x + r.w).toBeLessThanOrEqual(W)
        expect(r.y + r.h).toBeLessThanOrEqual(H)
        painted += r.w * r.h
      }
      expect(painted).toBe(W * H)
      // 以前と同じ80画素ごとの選び方で、最上段の半分の高さの区画も調べる。
      for (let y = 0; y < H; y += 80)
        for (let x = 0; x < W; x += 80) {
          const covering = areas.filter(
            (r) => r.x <= x && r.x + r.w >= x + 80 && r.y <= y && r.y + r.h >= Math.min(y + 80, H),
          )
          expect(covering).toHaveLength(1)
          const lamps = []
          for (let i = 0; i < s.count; i++) {
            const j = 4 * i,
              p = project(c, s.lamps[j]!, s.lamps[j + 1]!, s.lamps[j + 2]!),
              dx = p.x + W / 2 - x,
              dy = H / 2 - p.y - y
            if (
              s.lamps[j + 3]! > 0 &&
              Math.hypot(Math.max(-dx, dx - 80, 0), Math.max(-dy, dy - 80, 0)) <
                s.hues[j + 3]! * k + 3
            )
              lamps.push(i)
          }
          expect(covering[0]!.mask).toBe(lamps.reduce((m, i) => m | (1 << i), 0))
        }
    }
  }
})

it('人物が区画の外にいても、その区画へ影を落とす灯りと主人公の順番を保つ', () => {
  const s = new Sight()
  s.count = 12
  s.lamps.set([105, 200, 1, 1], 44)
  s.hues[47] = 4
  const figures = [100, 97, 109.2, 111].map((x) => ({ x, y: 200, z: 1, tall: 1.7 }))
  const visible = bodyMask({ ...camera, angle: 0 }, s, figures)
  const corner = { x: 0, y: 0, w: 80, h: 80, mask: 0 }
  expect(visible(corner)).toBe(0)
  expect(visible({ ...corner, mask: 1 << 11 })).toBe(0b0101)
  expect(visible({ ...corner, x: 210, y: 160, w: 20 })).toBe(0b0011)
})

it('離れた大きな敵が横穴の天井を照らす範囲を残し、人物の上限は変えない', () => {
  const figures = Array.from({ length: 9 }, (_, i) => ({
    x: 100,
    y: 200,
    z: 1,
    tall: i >= 7 ? 6 : 1.7,
  }))
  const visible = bodyMask(camera, new Sight(), figures)
  expect(visible({ x: 0, y: 0, w: 80, h: 80, mask: 0 })).toBe(0b10000001)
})
