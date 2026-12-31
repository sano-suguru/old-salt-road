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

it('灯りに合わせて区画を分けても、届く範囲と遮りの行を保ち、全画素を一度ずつ描く', () => {
  const s = new Sight()
  s.count = 12
  for (let i = 0; i < s.count; i++) {
    s.lamps.set(
      [camera.x + Math.cos(i) * i * 1.9, camera.y - 8 + i, 1 + (i % 4), i % 4 === 2 ? 0 : 1],
      4 * i,
    )
    s.hues[4 * i + 3] = 3 + (i % 4) * 2
    s.storeys.set([-999, 999, i], 3 * i)
  }
  for (const k of ladder) {
    for (const angle of [0, Math.PI / 6, Math.PI / 2, Math.PI * 1.5]) {
      const c = { ...camera, angle, k }
      const areas = lightAreas(c, s)
      expect(areas.length).toBeLessThanOrEqual(40)
      let painted = 0
      for (const [index, r] of areas.entries()) {
        expect([r.x, r.y, r.w, r.h].every(Number.isInteger)).toBe(true)
        expect(r.x).toBeGreaterThanOrEqual(0)
        expect(r.y).toBeGreaterThanOrEqual(0)
        expect(r.w).toBeGreaterThan(0)
        expect(r.h).toBeGreaterThan(0)
        expect(r.x + r.w).toBeLessThanOrEqual(W)
        expect(r.y + r.h).toBeLessThanOrEqual(H)
        expect(
          areas
            .slice(0, index)
            .some((a) => a.x < r.x + r.w && r.x < a.x + a.w && a.y < r.y + r.h && r.y < a.y + a.h),
        ).toBe(false)
        painted += r.w * r.h
        let mask = 0
        for (let i = 0; i < s.count; i++) {
          const j = 4 * i,
            p = project(c, s.lamps[j]!, s.lamps[j + 1]!, s.lamps[j + 2]!),
            dx = p.x + W / 2 - r.x,
            dy = H / 2 - p.y - r.y
          if (
            s.lamps[j + 3]! > 0 &&
            Math.hypot(Math.max(-dx, dx - r.w, 0), Math.max(-dy, dy - r.h, 0)) <
              s.hues[j + 3]! * k + 3
          )
            mask |= 1 << i
        }
        expect(r.mask).toBe(mask)
      }
      expect(painted).toBe(W * H)
    }
  }
})

it('区画の境にある小さな灯りのために、周りの広い範囲を照らさない', () => {
  const s = new Sight()
  s.count = 1
  s.lamps.set([camera.x, camera.y, camera.z, 1])
  s.hues[3] = 1
  s.storeys.set([-999, 999, 0])
  const areas = lightAreas(camera, s)
  const pixels = areas.reduce((n, r) => n + r.mask * r.w * r.h, 0)
  // 半径24画素と丸めの余裕で、以前は80画素四方の4区画が対象だった。
  expect(pixels).toBeGreaterThan(0)
  expect(pixels).toBeLessThan((4 * 80 * 80) / 2)
})

it('上下の階に届かない灯りも、見下ろす角度に応じて床と天井の端まで残す', () => {
  const s = new Sight()
  s.count = 1
  s.lamps.set([camera.x, camera.y, camera.z, 1])
  s.hues[3] = 6
  s.storeys.set([0, 1.5, 0])
  for (const tilt of [0, 0.32, Math.PI / 4, Math.PI / 2]) {
    const c = { ...camera, tilt }
    const areas = lightAreas(c, s)
    if (tilt === 0)
      expect(areas.some((r) => r.mask && r.y <= H / 2 - 80 && r.y + r.h > H / 2 - 80)).toBe(false)
    for (const z of [0, 1, 1.5]) {
      const radius = Math.sqrt(36 - (z - camera.z) ** 2)
      for (let i = 0; i < 64; i++) {
        const a = (i * Math.PI) / 32
        const p = project(c, c.x + radius * Math.cos(a), c.y + radius * Math.sin(a), z)
        const x = W / 2 + p.x,
          y = H / 2 - p.y
        expect(
          areas.some((r) => r.mask === 1 && x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h),
        ).toBe(true)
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
