import { TAU } from '../../core/math.ts'

// 引きずる足。接地している間、体の進みと同じ速さで後ろへ送る。
export function stride(
  phase: number,
  length: number,
  lift: number,
  duty: number,
  drag = 0,
): readonly [x: number, z: number, toe: number] {
  const u = phase / TAU - Math.floor(phase / TAU)
  if (u < duty) {
    const t = u / duty
    return [length * (0.5 - t), 0, t > 0.8 ? (t - 0.8) * 2.2 : t < 0.1 ? -(0.1 - t) * 3 : 0]
  }
  const t = (u - duty) / (1 - duty)
  const e = t * t * (3 - 2 * t)
  return [
    length * (e - 0.5),
    Math.sin(Math.PI * t) * lift * (1 - drag),
    (1 - t) * 0.75 * (1 - drag * 0.4) - Math.max(0, t - 0.7),
  ]
}
const pivot = (toe: number) => (toe > 0 ? 0.14 * Math.sin(toe) : -0.05 * Math.sin(toe))
// 踵から着き、体が進んだ分だけ地面に残り、つま先で蹴って離れる足。zは足首の高さの増分。
export function footfall(
  phase: number,
  length: number,
  lift: number,
  duty: number,
  shift: number,
): readonly [x: number, z: number, toe: number] {
  const heel = -0.36,
    push = 0.8
  const u = phase / TAU - Math.floor(phase / TAU)
  if (u < duty) {
    const t = u / duty
    const toe = t < 0.14 ? heel * (1 - t / 0.14) : t > 0.55 ? push * ((t - 0.55) / 0.45) ** 1.6 : 0
    return [shift + length * (0.5 - t), pivot(toe), toe]
  }
  const t = (u - duty) / (1 - duty)
  const toe = heel + (push - heel) * (1 - t) ** 1.4
  return [
    shift + length * (t * t * (3 - 2 * t) - 0.5),
    pivot(toe) + lift * Math.sin(Math.PI * t ** 0.8),
    toe,
  ]
}
