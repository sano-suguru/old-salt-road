import type { Game } from '../game/model'
import { sun } from './lighting'

type Colour = [number, number, number]
const mix = (a: Colour, b: Colour, t: number): Colour => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
]
const times = (a: Colour, v: number): Colour => [a[0] * v, a[1] * v, a[2] * v]

export type Air = {
  sun: Colour
  sky: Colour
  fogColor: Colour
  fog: number
  // 目が慣れた足元の明るさと、屋内へ届く外光の割合。
  night: [number, number, number, number]
}

// 煤が空を覆い、昼でも夕暮れほどの明るさしかない。夜は月明かりの輪郭だけを残す。
export function atmosphere(g: Game): Air {
  if (g.player.floor < 0)
    return {
      sun: [0, 0, 0],
      sky: [0.012, 0.013, 0.017],
      fogColor: [0.008, 0.008, 0.01],
      fog: 0.045,
      night: [0.18, 0.184, 0.2, 1],
    }
  const day = sun(g.time)
  const dusk = 4 * day * (1 - day)
  const veil = g.weather === '雨' ? 0.45 : g.weather === '霧' ? 0.32 : 1
  const light = mix(
    mix([0.05, 0.062, 0.088], [0.95, 0.5, 0.25], Math.min(1, day * 2.4)),
    [1.45, 1.2, 0.88],
    day,
  )
  const high = mix([0.05, 0.056, 0.074], [0.56, 0.535, 0.52], day)
  const fogged = g.weather === '霧'
  return {
    sun: times(light, veil * (1 - dusk * 0.12)),
    sky: times(high, g.weather === '雨' ? 0.86 : fogged ? 1.12 : 1),
    fogColor: fogged
      ? mix([0.035, 0.038, 0.045], [0.25, 0.24, 0.225], day)
      : mix([0.012, 0.014, 0.02], [0.2, 0.172, 0.14], day),
    fog: fogged ? 0.075 : 0.006 + (1 - day) * 0.008 + (g.weather === '雨' ? 0.01 : 0),
    night: [...times([0.2, 0.208, 0.235], 1 - day * 0.35), 0.4] as Air['night'],
  }
}
