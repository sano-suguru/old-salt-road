import { expect, it } from 'vitest'
import { H, project, W, type Camera } from '../src/render/screen.ts'
import { touches, type Lamp } from '../src/render/sight.ts'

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
