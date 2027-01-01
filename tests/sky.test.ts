import { describe, expect, it } from 'vitest'
import { fireAt, fireCell, fireFrames, fireSizes } from '../src/render/fire.ts'
import { modeFor } from '../src/render/shaders/light.ts'
import { Sight } from '../src/render/sight.ts'
import { skyOf } from '../src/render/sky.ts'

const at = (hour: number) => skyOf({ hour, weather: 'clear', strength: 1, layer: 0, seconds: 0 })
const long = ([x, y]: readonly number[]) => Math.hypot(x!, y!)
const light = ([r, g, b]: readonly number[]) => r! * 0.3 + g! * 0.59 + b! * 0.11
const count = (wide: number, pose: number) => {
  const { w, h } = fireCell(wide)
  let n = 0
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (fireAt(wide, pose, x, y)) n++
  return n
}
describe('空の光', () => {
  it('点光源だけなら地下でも地上の照明を使い、床の隙間から光が漏れる時は切り替える', () => {
    const sky = at(12),
      sight = new Sight(),
      shot = { sky, sight, layer: 0 }
    expect(modeFor(shot)).toBe('points')
    const cave = skyOf({
      hour: 12,
      weather: 'clear',
      strength: 1,
      layer: 1,
      seconds: 0,
      cast: { mist: 0.15 },
    })
    expect(modeFor({ ...shot, sky: cave, layer: 1 })).toBe('points')
    expect(modeFor({ ...shot, sky: { ...sky, mist: 0.001 } })).toBe('points')
    expect(
      modeFor({
        ...shot,
        leaks: { floor: [0, 0, 0, 1], z: 3, lamps: [[2, 1, 1, 4]], shades: [] },
      }),
    ).toBe('dry')
    const damp = { ...sky, wet: 0.001 }
    expect(modeFor({ ...shot, sky: damp })).toBe('rain')
    expect(modeFor({ ...shot, sky: damp, layer: 1 })).toBe('light')
    expect(modeFor({ ...shot, sky: { ...damp, mist: 0.001 } })).toBe('light')
    expect(modeFor({ ...shot, layer: 1, sky: { ...sky, blood: 1 } })).toBe('light')
  })
  it('途中に消えた灯りがあっても最後の光の向きを調べ、消灯後は残った向きを無視する', () => {
    const sight = new Sight(),
      shot = { sky: at(23), sight, layer: 0 }
    sight.count = sight.lamps.length / 4
    const last = sight.lamps.length - 1
    sight.lamps[3] = 1
    sight.lamps[last] = 0.01
    expect(modeFor(shot)).toBe('points')
    sight.cones[last] = 1
    expect(modeFor(shot)).toBe('dry')
    expect(modeFor({ ...shot, sky: { ...shot.sky, wet: 1 } })).toBe('light')
    sight.lamps[last] = 0
    expect(modeFor(shot)).toBe('points')
  })
  it('晴れても濡れても血や波紋が少しでもあればその照明を残す', () => {
    for (const sky of [at(12), { ...at(23), wet: 1 }]) {
      const shot = { sky, sight: new Sight(), layer: 0 }
      expect(modeFor({ ...shot, sky: { ...sky, blood: 0.5 } })).toBe('light')
      expect(modeFor({ ...shot, ripple: [1, 2, 3, 4, 0.01] })).toBe('light')
      expect(modeFor({ ...shot, heave: [1, 2, 3, 0.02] })).toBe('light')
      expect(modeFor({ ...shot, taint: [1, 2, 3, 1] })).toBe('light')
    }
  })
  it('影は朝と夕方に長く、反対の向きへ伸びる', () => {
    const [morning, noon, evening] = [at(7), at(12.5), at(18)] as const
    expect(long(morning.slant)).toBeGreaterThan(long(noon.slant) * 1.6)
    expect(long(evening.slant)).toBeGreaterThan(long(noon.slant) * 1.6)
    expect(morning.slant[0]).toBeGreaterThan(0.3)
    expect(evening.slant[0]).toBeLessThan(-0.3)
  })
  it('影の向きは少しずつ進み、昼と夜が入れ替わる時だけ、直射を弱めてから飛ぶ', () => {
    let last = at(0)
    for (let m = 1; m <= 24 * 60; m++) {
      const now = at(m / 60),
        jump = Math.hypot(now.slant[0] - last.slant[0], now.slant[1] - last.slant[1])
      if (jump > 0.12) expect(light(now.sun)).toBeLessThan(light(at(12).sun) * 0.12)
      last = now
    }
  })
  it('夜の光は、青が赤の1.4倍を超えない', () => {
    const { sun, sky } = at(23)
    expect(sun[2] / sun[0]).toBeLessThan(1.4)
    expect(sky[2] / sky[0]).toBeLessThan(1.4)
  })
})
describe('火の絵', () => {
  it('どの大きさのどのコマにも火があり、大きいほど広い', () => {
    let last = 0
    for (const wide of fireSizes) {
      const all = Array.from({ length: fireFrames }, (_, p) => count(wide, p))
      expect(Math.min(...all)).toBeGreaterThan(last)
      last = Math.min(...all)
    }
  })
  it('一巡すると初めの形に戻る', () => {
    const { w, h } = fireCell(21)
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) expect(fireAt(21, fireFrames, x, y)).toBe(fireAt(21, 0, x, y))
  })
})
