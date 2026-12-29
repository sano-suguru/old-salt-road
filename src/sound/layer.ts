import type { Grain } from './patches.ts'
import type { BedName } from './samples.ts'
import type { Reach } from './space.ts'

// 一つの音を組み立てる一枚。録音か合成の波形と、その加工。
export type Layer = {
  clip: Grain | BedName
  gain: number
  // 発音からの遅れ（秒）
  at?: number
  // 再生の速さ。1未満で低く長くなる。bend は終わりまでに掛ける倍率。
  rate?: number
  bend?: number
  low?: number
  high?: number
  // この高さを持ち上げる（Hz、dB）。兜や管の中の響き。
  peak?: readonly [number, number]
  // この長さで減衰させて止める（秒）。rate を掛けた後の実時間。
  length?: number
  attack?: number
  only?: number
  // 大きさの震え（速さ Hz、深さ 0〜1）
  shake?: readonly [number, number]
  // 逆向きに鳴らす。
  back?: boolean
}
export type Recipe = {
  layers: readonly Layer[]
  // 0は危険のない音、1は攻撃の直前。
  danger: number
  reach?: Reach
  wet?: number
  // id 付きの間、鳴らし直すまでの間隔（秒）。負なら前の音に重ねる。
  gap?: readonly [number, number]
  // id 付きの間、途切れずに敷く繰り返しの音。
  under?: readonly Layer[]
  // 鳴った後、ほかの音を引かせる秒数。
  still?: number
}
export type Shape = Omit<Layer, 'clip' | 'gain'>
export const use = (clip: Layer['clip'], gain: number, shape: Shape = {}): Layer => ({
  clip,
  gain,
  ...shape,
})
// 言葉のないささやき。短い息を、口の形を変えるように高さを替えながら継ぐ。
// 話し声の録音は、こもらせても逆さにしても元の言葉が残るので使わない。
const mouth = [
  [0, 800],
  [0.17, 2100],
  [0.33, 1300],
  [0.58, 2700],
  [0.72, 900],
  [0.93, 1700],
  [1.17, 1150],
] as const
export const hushed = (
  gain: number,
  { rate = 1, at = 0, back }: Pick<Shape, 'rate' | 'at' | 'back'> = {},
): Layer[] =>
  mouth.map(([t, hz], i) =>
    use('whisper', gain * (i % 3 ? 0.45 : 0.58), {
      at: at + t / rate,
      rate: rate * (1 + ((i * 5) % 7) * 0.02),
      peak: [hz * rate, 11],
      attack: 0.03,
      ...(back && { back }),
    }),
  )
// 組み立て済みの音を、まとめて高くする、遅らせる、弱める。
export const vary = (
  layers: readonly Layer[],
  {
    rate = 1,
    gain = 1,
    at = 0,
    length,
    bend,
  }: { rate?: number; gain?: number; at?: number; length?: number; bend?: number },
): Layer[] =>
  layers.map((l) => ({
    ...l,
    gain: l.gain * gain,
    rate: (l.rate ?? 1) * rate,
    at: (l.at ?? 0) + at,
    ...(length ? { length: Math.min(length, l.length ?? length) } : {}),
    ...(bend ? { bend: (l.bend ?? 1) * bend } : {}),
  }))
