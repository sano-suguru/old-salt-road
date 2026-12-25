import {
  add,
  blank,
  bubbles,
  creak,
  dust,
  level,
  rate,
  thud,
  throat,
  warm,
  wash,
  type Wave,
} from './synth.ts'
import { clamp } from '../core/math.ts'

// 神の鼓動。打った楔の本数ごとに、打ち方と、打ち込まれた鉄の鳴りを変える。
type Beat = {
  // 一打目と二打目の高さ（Hz）と間隔（秒）。third は三打目までの間隔。
  low: number
  second: number
  gap: number
  third?: number
  // 楔の鳴り。高さ、大きさ、残る秒数。
  iron: readonly (readonly [number, number, number])[]
  // 張りつめた肉の軋み、傷から漏れる音、開いた胸の声。
  strain: number
  leak: number
  voice: number
  drive: number
}
export const beats: readonly Beat[] = [
  // 厚い肉の奥の、丸く重い音。
  { low: 47, second: 41, gap: 0.42, iron: [], strain: 0, leak: 0, voice: 0, drive: 1.7 },
  // 一本の鉄が一緒に鳴る。
  {
    low: 49,
    second: 42,
    gap: 0.4,
    iron: [
      [131, 0.5, 1.5],
      [307, 0.28, 0.9],
    ],
    strain: 0.1,
    leak: 0,
    voice: 0,
    drive: 2,
  },
  // 二本の鉄がわずかにずれて唸る。
  {
    low: 52,
    second: 40,
    gap: 0.52,
    iron: [
      [131, 0.5, 1.9],
      [139, 0.5, 1.8],
      [326, 0.3, 1],
      [571, 0.16, 0.5],
    ],
    strain: 0.35,
    leak: 0.15,
    voice: 0,
    drive: 2.4,
  },
  // 三打目がつまずく。
  {
    low: 57,
    second: 47,
    gap: 0.33,
    third: 0.27,
    iron: [
      [147, 0.45, 1.6],
      [156, 0.45, 1.7],
      [208, 0.4, 1.4],
      [622, 0.22, 0.6],
    ],
    strain: 0.6,
    leak: 0.4,
    voice: 0.12,
    drive: 3,
  },
  // 胸が開いた後。鉄の鳴りは低い声に呑まれる。
  {
    low: 43,
    second: 36,
    gap: 0.6,
    iron: [
      [98, 0.3, 2.4],
      [104, 0.3, 2.4],
    ],
    strain: 0.4,
    leak: 0.8,
    voice: 0.7,
    drive: 3.4,
  },
]

const hit = (r: () => number, f: number, s: number) =>
  // 40 Hz前後の本体に、小さなスピーカーでも鳴る100〜350 Hzの打音を重ねる。
  add(
    add(
      thud(r, { f: f * 2.4, end: f, s, grit: 0.5, tone: 260 }),
      thud(r, { f: f * 5.2, end: f * 2.6, s: s * 0.42, grit: 0.35, tone: 520 }),
      0,
      0.55,
    ),
    thud(r, { f: f * 7.5, end: f * 4, s: s * 0.2, grit: 0.2, tone: 900 }),
    0,
    0.22,
  )

export type Pulse = { thump: Wave; iron: Wave; ground: Wave }
export function pulse(stakes: number): Pulse {
  const b = beats[clamp(Math.round(stakes), 0, 4)]!
  const r = dust(stakes * 31 + 7, 'heart')
  const thump = blank(1.9)
  add(thump, hit(r, b.low, 0.95), 0, 1)
  add(thump, hit(r, b.second, 0.85), b.gap, 0.78)
  if (b.third) add(thump, hit(r, b.low * 1.1, 0.6), b.gap + b.third, 0.6)
  warm(thump, b.drive)
  if (b.leak)
    add(
      thump,
      bubbles(r, { n: 26, lo: 110, hi: 520, s: 0.9, long: 0.07 }),
      b.gap + 0.08,
      b.leak * 0.35,
    )

  const iron = blank(3.4)
  for (const [at, force] of [
    [0.01, 1],
    [b.gap + 0.01, 0.6],
  ] as const) {
    const start = Math.round(at * rate)
    for (const [hz, gain, fall] of b.iron) {
      const from = r() * 6
      for (let i = start; i < iron.length; i++) {
        const t = (i - start) / rate
        iron[i]! +=
          Math.sin(Math.PI * 2 * hz * t + from) *
          gain *
          force *
          Math.exp((-t / fall) * 1.6) *
          Math.min(1, t * 90)
      }
    }
  }
  if (b.strain)
    add(
      iron,
      creak(r, { from: 34, to: 16, s: 1.6, body: 240 + stakes * 40, jerk: 0.5 }),
      0.12,
      b.strain * 0.5,
    )
  if (b.voice)
    for (const k of [1, 1.06, 1.5])
      add(
        iron,
        throat(r, {
          pitch: [
            [0, 52 * k],
            [0.4, 58 * k],
            [1, 46 * k],
          ],
          s: 3,
          mouth: [
            [240, 1, 4],
            [520, 0.7, 5],
            [1100, 0.2, 6],
          ],
          breath: 0.35,
          rough: 0.06,
          attack: 0.9,
        }),
        0.2,
        b.voice * 0.5,
      )

  // 打った後に地面を伝わる波。土と石が細かく鳴る。
  const ground = blank(4)
  add(ground, wash(r, { lo: 26, hi: 95, s: 4, attack: 0.35, curve: 2.2, rough: 0.6 }), 0, 1.4)
  add(ground, wash(r, { lo: 90, hi: 330, s: 2.4, attack: 0.2, curve: 2.6, rough: 0.9 }), 0.1, 0.35)
  return {
    thump: level(thump, 0.34),
    iron: b.iron.length ? level(iron, 0.2) : iron,
    ground: level(ground, 0.22),
  }
}
export type Mix = {
  thump: number
  iron: number
  ground: number
  rate: number
  low: number
  deep: number
}
// 心臓に近いほど、血を使うほど大きい。夕方の最初の一回は、どこにいても全身に響かせる。
export function weigh(near: number, vein: number, first: boolean, stakes: number): Mix {
  const n = clamp(near)
  const v = clamp(vein / 4)
  const size = 0.5 + 0.32 * n + 0.1 * v
  return {
    thump: first ? Math.max(0.95, size + 0.25) : size,
    iron: (0.16 + 0.24 * n + stakes * 0.02) * (first ? 1.3 : 1),
    ground: (first ? 0.85 : 0.3) + 0.3 * n,
    rate: first ? 0.9 : 1,
    // 遠い鼓動は地面越しにこもり、近づくほど肉の音が分かる。
    low: 420 + 3600 * n * n + (first ? 700 : 0) + 500 * v,
    deep: first ? 0.9 : 0.35 + 0.3 * n,
  }
}
