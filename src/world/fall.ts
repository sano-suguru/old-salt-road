// 施設の一部が崩れて落ちる時の、動く部品と、下敷きになる所。
// 崩れ始めると `fall/名`、崩れ終わると `fell/名` の印が立つ。前後で違う物は、それを when に書いて置く。
export type Fall = {
  id: string
  x: number
  y: number
  // 高さ。省くと地面に置く。
  z?: number
  // 倒れる向き。部品の +x にあたる。
  turn: number
  // 傾いてから倒れ始めるまでと、そこから地面に着くまでの秒数。
  warn: number
  drop: number
  pieces: readonly Piece[]
  // 落ちた後に見せる部品。落ちる前から読み込んでおく。
  rest: string
  // 下敷きになる範囲。向きに沿う長さと、中心線からの幅。
  hit: { readonly from: number; readonly to: number; readonly half: number }
  // どれか1つの印が立った後、この近さに来た時に崩れ始める。
  when: readonly string[]
  near: number
  // 火が付くと崩れる物の、火の届く近さ。
  fire?: number
  // 崩れ始めた時と、終わった時の言葉。
  warned: string
  told: string
}
export type Piece = {
  part: string
  // 原点から測った回る軸の位置と、倒れきった時の角度。
  axis: readonly [u: number, h: number]
  tilt: number
  // 倒れながら進む長さと、上がる高さ。
  go?: readonly [u: number, h: number]
  turn?: number
  size?: number
}
const rate = 30
// 傾き始めから t コマ目の、部品の向きと、原点からのずれ。
export function pose(f: Fall, p: Piece, t: number) {
  const w = Math.min(1, t / (f.warn * rate)),
    q = Math.min(1, Math.max(0, (t / rate - f.warn) / f.drop)),
    // 初めは少しずつ傾き、時々引っ掛かっては進む。倒れ始めると速くなる。
    lean = 0.055 * w * w + 0.012 * w * Math.sin(t * 0.21) + 0.004 * w * Math.sin(t * 1.9),
    fall = q ** 2.2,
    tilt = Math.sign(p.tilt) * lean * (1 - fall) + p.tilt * fall,
    c = Math.cos(tilt),
    s = Math.sin(tilt),
    [a, b] = p.axis,
    [u, h] = p.go ?? [0, 0]
  return { tilt, u: a - a * c - b * s + u * fall, h: b + a * s - b * c + h * fall }
}
export const begun = (f: Fall) => `fall/${f.id}`
export const done = (f: Fall) => `fell/${f.id}`
export const ends = (f: Fall) => Math.round((f.warn + f.drop) * rate)
