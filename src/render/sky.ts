import { clamp, ease } from '../core/math.ts'
import type { Sky } from './stage.ts'

export type Weather = 'clear' | 'cloud' | 'rain' | 'fog' | 'ash'
type Colour = [number, number, number]
// 6時と19時の前後1時間で、昼と夜を移す。
export const daylight = (hour: number) => {
  const h = ((hour % 24) + 24) % 24
  return ease(clamp(Math.min(h - 5, 20 - h) / 2))
}
// 日が昇ってから沈むまで。月は、日が沈んでから昇るまでに同じ空を渡る。
const rise = 5.35,
  set = 19.65
// 光の来る向きと低さ。影は朝に西へ長く伸び、昼に縮み、夕方は東へ伸びる。
// 影の図は描き直しに数コマかかるので、向きは6分ごとに進める。
function sunward(hour: number): [number, number] {
  const h = Math.floor((((hour % 24) + 24) % 24) * 10) / 10,
    up = h >= rise && h < set,
    // 渡り始めを -1、いちばん高い時を 0、渡り終わりを 1 とする。
    way = up
      ? (h - (rise + set) / 2) / ((set - rise) / 2)
      : (((h - set + 24) % 24) / (24 - set + rise)) * 2 - 1,
    turn = 1.62 + way * (up ? 1.12 : 0.8),
    long = up ? 0.72 + 1.2 * Math.abs(way) ** 1.7 : 1 + 0.35 * way * way
  return [Math.cos(turn) * long, Math.sin(turn) * long]
}
// 日と月が入れ替わる間は直射を弱め、影の向きが飛んで見えないようにする。
const gap = (hour: number) => {
  const h = ((hour % 24) + 24) % 24,
    off = Math.min(Math.abs(h - rise), Math.abs(h - set))
  return 0.12 + 0.88 * ease(clamp(off / 0.6))
}
// 二拍で打つ遅い鼓動。0〜1。
export const heartbeat = (t: number) =>
  Math.min(1, Math.max(0, Math.sin(t * 2.1)) ** 6 + 0.6 * Math.max(0, Math.sin(t * 2.1 - 0.7)) ** 6)
// 鼓動に押されて、心臓から外へ走る光。long は鼓動の間隔、first は一拍目の始まり、gap は二拍目までの秒数。
// speed は、地面を歩きながら見る時に1秒で進む距離。
export const rush = { long: (2 * Math.PI) / 2.1, first: 0.6, gap: 0.333, rise: 0.05, speed: 34 }
const flare = (s: number, tail: number) =>
  s < 0 ? 0 : Math.min(1, s / rush.rise) * Math.exp(-s / tail)
// 光が届いてからの強さ。先頭は鋭く、tail 秒ほどで引く。0〜1。t は、光が進む時間を引いた秒数。
export const surge = (t: number, tail = 0.3) => {
  const s = (((t - rush.first) % rush.long) + rush.long) % rush.long
  return Math.max(flare(s, tail), 0.6 * flare(s - rush.gap, tail))
}
// 夕方と夜に響く大きな鼓動の、打ってから s 秒後の強さ。
export const thud = (s: number) =>
  s > 0 && s < 3.4 ? Math.max(0, Math.sin(s * 5)) * Math.exp(-s * 1.1) : 0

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
const cold: Colour = [0.47, 0.51, 0.63]
// 昼は霞んだ淡い金色、夜は青を抑えた灰色の光に火の橙を重ねる。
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
    dusk = 4 * day * (1 - day),
    // 朝と夕方の、低く暖かい日差し。
    low = day * clamp((Math.abs(c.hour - (rise + set) / 2) - 2.6) / 3.4),
    beam = gap(c.hour)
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
  const local = c.cast?.sun ?? [1, 1, 1],
    moon = 1 - (1 - (c.cast?.moon ?? 1)) * (1 - day)
  const fog = c.cast?.fog
  const haze: Colour = [mix(0.035, 0.2, 0.05), mix(0.036, 0.225), mix(0.05, 0.255)]
  const thin = 0.12 + 0.4 * day
  return {
    day,
    dim: c.cast?.dim ?? cold,
    blood: 0,
    sun: [
      mix(0.76, 2.86 + 1.3 * low, 0.26) * veil * moon * beam * local[0],
      mix(0.83, 2.5 + 0.55 * low, -0.2) * veil * moon * beam * local[1],
      mix(1.02, 2 - 0.35 * low, -0.3) * veil * moon * beam * local[2],
    ],
    sky: [
      veiled(mix(0.8, 0.53), 0.76) * spread * moon * tint[0],
      veiled(mix(0.83, 0.58), 0.71) * spread * moon * tint[1],
      veiled(mix(0.95, 0.72), 0.74) * spread * moon * tint[2],
    ],
    fogColor: fog
      ? [
          haze[0] * 0.6 + fog[0] * thin,
          haze[1] * 0.6 + fog[1] * thin,
          haze[2] * 0.6 + fog[2] * thin,
        ]
      : haze,
    fog: 0.011 + (c.weather === 'fog' ? 0.039 * s : c.weather === 'rain' ? 0.008 * s : 0),
    night: [mix(0.41, 0.08) * moon, mix(0.412, 0.085) * moon, mix(0.46, 0.095) * moon, 0.7],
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
