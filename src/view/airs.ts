import type { Climate } from '../render/sky.ts'
import { omenOf, tinge } from '../sim/omen.ts'
import { hourOf, type NightKind, type State } from '../sim/state.ts'

// 地域ごとの空気。影の色、霧の色、漂う物。
type Cast = NonNullable<Climate['cast']>
type AirOf = {
  cast: Cast
  under: Cast
  falling: 'leaf' | 'petal' | 'ash' | 'spore' | ''
  ash?: boolean
}
type Hue = [number, number, number]
// 夕方の空は、その夜の種類で色が変わる。明るさの和は、どの色でもほぼ同じにする。
const dusks: Record<NightKind, { sun: Hue; sky: Hue; fog: Hue }> = {
  quiet: { sun: [0.94, 1, 1.16], sky: [0.96, 1.02, 1.14], fog: [0.9, 1, 1.15] },
  few: { sun: [1.04, 1.05, 0.68], sky: [1, 1.1, 0.76], fog: [1.02, 1.1, 0.76] },
  horde: { sun: [1.26, 0.84, 0.66], sky: [1.24, 0.88, 0.88], fog: [1.3, 0.8, 0.78] },
}
export function evening(s: State, cast: Cast): Cast {
  const kind = omenOf(s)
  if (!kind) return cast
  const k = tinge(hourOf(s)),
    to = dusks[kind],
    mix = (a: Hue | undefined, b: Hue): Hue => {
      const v = a ?? [1, 1, 1]
      return [v[0] * (1 + (b[0] - 1) * k), v[1] * (1 + (b[1] - 1) * k), v[2] * (1 + (b[2] - 1) * k)]
    }
  return {
    ...cast,
    sun: mix(cast.sun, to.sun),
    sky: mix(cast.sky, to.sky),
    ...(cast.fog ? { fog: mix(cast.fog, to.fog) } : {}),
  }
}
// 影の色は地域ごとに変え、暗い所でもどこにいるかを分からせる。
const cave = (fog: Hue, mist = 0.15, dim?: Hue): Cast => ({
  fog,
  mist,
  ...(dim ? { dim } : {}),
})
export const airs: Record<string, AirOf> = {
  road: { cast: {}, under: cave([0.012, 0.01, 0.014]), falling: '' },
  village: {
    cast: { sky: [0.92, 0.98, 1.14] },
    under: cave([0.012, 0.01, 0.016]),
    falling: 'leaf',
  },
  field: {
    cast: { sky: [1.16, 0.96, 0.9], fog: [0.3, 0.16, 0.12], mist: 0.22 },
    under: cave([0.026, 0.011, 0.008], 0.18, [0.92, 0.64, 0.5]),
    falling: 'ash',
    ash: true,
  },
  marsh: {
    cast: { sky: [1.05, 0.96, 1.16], fog: [0.2, 0.2, 0.26], mist: 0.55 },
    under: cave([0.014, 0.013, 0.024], 0.35, [0.74, 0.62, 0.98]),
    falling: '',
  },
  mine: {
    cast: { sky: [1.1, 0.95, 0.88], fog: [0.22, 0.14, 0.1], mist: 0.12 },
    under: { ...cave([0.045, 0.018, 0.008], 0.2, [0.92, 0.7, 0.55]), blood: 0.5 },
    falling: 'ash',
  },
  city: {
    cast: { sky: [1.02, 0.94, 1.2], fog: [0.15, 0.13, 0.24], mist: 0.14 },
    under: cave([0.014, 0.01, 0.02], 0.2),
    falling: 'leaf',
  },
  forest: {
    cast: { sky: [0.86, 1.06, 0.98], fog: [0.1, 0.18, 0.16], mist: 0.3 },
    under: cave([0.01, 0.014, 0.012], 0.25),
    falling: 'leaf',
  },
  fortress: {
    cast: {
      sun: [0.86, 0.86, 0.86],
      sky: [0.88, 0.95, 1.08],
      fog: [0.2, 0.24, 0.3],
      mist: 0.18,
      moon: 0.88,
    },
    under: cave([0.012, 0.014, 0.018]),
    falling: '',
  },
  flower: {
    cast: {
      sun: [0.72, 0.72, 0.72],
      sky: [0.98, 0.84, 0.94],
      fog: [0.36, 0.28, 0.32],
      mist: 0.16,
      moon: 0.74,
    },
    under: cave([0.018, 0.011, 0.018], 0.18, [0.84, 0.66, 0.86]),
    falling: 'petal',
  },
  heart: {
    cast: {},
    under: { ...cave([0.09, 0.012, 0.01], 0.3, [0.92, 0.5, 0.47]), blood: 1 },
    falling: 'spore',
  },
}
