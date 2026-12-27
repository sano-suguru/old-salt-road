import { clamp, ease } from '../core/math.ts'
import type { Sky } from './stage.ts'

export type Weather = 'clear' | 'cloud' | 'rain' | 'fog' | 'ash'
type Colour = [number, number, number]
// 6時と19時の前後1時間で、昼と夜を移す。
export const daylight = (hour: number) => {
  const h = ((hour % 24) + 24) % 24
  return ease(clamp(Math.min(h - 5, 20 - h) / 2))
}
// 低い日差しは街路を斜めに横切り、夜は月明かりが屋根の縁だけに残る。
function sunward(hour: number): [number, number] {
  const day = daylight(hour) > 0.02,
    drift = Math.floor((((hour % 24) + 24) % 24) * 5) / 5,
    turn = day ? 1.98 + (drift - 14) * 0.035 : 2.75
  return [Math.cos(turn) * 1.1, Math.sin(turn) * 1.1]
}
// 二拍で打つ遅い鼓動。0〜1。
export const heartbeat = (t: number) =>
  Math.min(1, Math.max(0, Math.sin(t * 2.1)) ** 6 + 0.6 * Math.max(0, Math.sin(t * 2.1 - 0.7)) ** 6)

export type Climate = {
  hour: number
  weather: Weather
  // 天気の移り変わりの割合。
  strength: number
  // 1は屋外、0は屋内や地下。
  layer: number
  // 雨と、上がった後に残る濡れ。
  wet?: number
  seconds: number
  // 地域ごとの空気。sun は、白い岩や花で照り返しの強い土地の日差しを抑え、夕方の色も変える。
  // moon は、夜だけに掛ける明るさの割合。
  cast?: {
    sun?: Colour
    sky?: Colour
    fog?: Colour
    mist?: number
    dim?: Colour
    blood?: number
    moon?: number
  }
}
const cold: Colour = [0.44, 0.51, 0.78]
// 昼は霞んだ金色、夜は青紫の闇に火の橙を重ねる。
export function skyOf(c: Climate): Sky {
  const { strength: s } = c
  if (c.layer)
    return {
      day: 0,
      sun: [0, 0, 0],
      sky: [0.04, 0.04, 0.055],
      fogColor: c.cast?.fog ?? [0.01, 0.009, 0.012],
      fog: 0.03,
      dim: c.cast?.dim ?? cold,
      blood: c.cast?.blood ?? 0,
      // 目が慣れた足元にも、その土地の暗がりの色を乗せる。
      night: c.cast?.dim
        ? [0.2 + c.cast.dim[0] * 0.54, 0.2 + c.cast.dim[1] * 0.48, 0.23 + c.cast.dim[2] * 0.45, 1]
        : [0.45, 0.44, 0.57, 1],
      slant: [0, 0],
      clouds: [0, 0],
      haze: [0, 0.5, 0.075],
      mist: c.cast?.mist ?? 0,
      wet: 0,
    }
  const day = daylight(c.hour),
    dusk = 4 * day * (1 - day)
  // 夜の雨と霧まで昼と同じ割合で暗くすると、足元と輪郭が読めなくなる。
  const lost = { clear: 0, cloud: 0, rain: 0.5, fog: 0.6, ash: 0.4 }[c.weather],
    veil = 1 - lost * s * (0.2 + 0.8 * day)
  // 日差しが弱い天気では、空全体からの光で補い、昼らしい明るさを保つ。
  const spread =
    1 +
    day *
      (c.weather === 'clear'
        ? 0.06
        : c.weather === 'cloud'
          ? 0.12
          : (c.weather === 'fog' ? 0.95 : 0.62) * s)
  // 雲と霧を通った光は灰色に寄せる。青いままだと、石と屋根がすべて青く染まる。
  const grey = day * (c.weather === 'cloud' ? 0.45 : lost * 1.6) * s
  const veiled = (v: number, to: number) => v + (to - v) * Math.min(1, grey)
  const mix = (a: number, b: number, d = 0) => a + (b - a) * day + d * dusk
  const tint = c.cast?.sky ?? [1, 1, 1]
  const low = c.cast?.sun ?? [1, 1, 1],
    moon = 1 - (1 - (c.cast?.moon ?? 1)) * (1 - day)
  const fog = c.cast?.fog
  const haze: Colour = [mix(0.032, 0.18, 0.05), mix(0.034, 0.23), mix(0.072, 0.3)]
  const thin = 0.12 + 0.4 * day
  return {
    day,
    dim: c.cast?.dim ?? cold,
    blood: 0,
    sun: [
      mix(0.68, 3, 0.26) * veil * moon * low[0],
      mix(0.82, 2.48, -0.25) * veil * moon * low[1],
      mix(1.24, 1.8, -0.38) * veil * moon * low[2],
    ],
    sky: [
      veiled(mix(0.78, 0.44), 0.76) * spread * moon * tint[0],
      veiled(mix(0.83, 0.57), 0.71) * spread * moon * tint[1],
      veiled(mix(1.08, 0.9), 0.75) * spread * moon * tint[2],
    ],
    fogColor: fog
      ? [
          haze[0] * 0.6 + fog[0] * thin,
          haze[1] * 0.6 + fog[1] * thin,
          haze[2] * 0.6 + fog[2] * thin,
        ]
      : haze,
    fog: 0.011 + (c.weather === 'fog' ? 0.039 * s : c.weather === 'rain' ? 0.008 * s : 0),
    night: [mix(0.4, 0.08) * moon, mix(0.41, 0.085) * moon, mix(0.51, 0.1) * moon, 0.7],
    slant: sunward(c.hour),
    clouds: [
      c.seconds * 0.02,
      day * (c.weather === 'cloud' ? 0.7 * s : c.weather === 'clear' ? 0.6 : 0),
    ],
    haze: [0.0052 * day + 0.003, 0.2 + 0.34 * (1 - day), 0.013 + 0.065 * (1 - day)],
    mist: Math.max(c.cast?.mist ?? 0, c.weather === 'fog' ? 0.75 * s : 0),
    wet: c.wet ?? 0,
  }
}
