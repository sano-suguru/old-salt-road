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
  // 地面に着いてから、残骸に変わるまでの秒数。その間に砂煙が広がる。
  settle?: number
  // 倒れ始めに切れる綱。
  stays?: readonly Stay[]
  pieces: readonly Piece[]
  // 落ちた後に見せる部品。落ちる前から読み込んでおく。
  rest: readonly string[]
  // 地面に当たった勢いで飛び散り、そのまま残る破片。
  shards: readonly Shard[]
  // 上がる砂煙の色。
  dust: readonly [number, number, number]
  // 下敷きになる範囲。向きに沿う長さと、中心線からの幅。
  hit: { readonly from: number; readonly to: number; readonly half: number }
  // どれか1つの印が立った後、倒れる所のどこかへこの近さに来た時に崩れ始める。画面に収まる近さにする。
  when: readonly string[]
  near: number
  // 火が付くと崩れる物の、火の届く近さ。
  fire?: number
  // 崩れ始めた時と、終わった時の言葉。
  warned: string
  told: string
  opened: string
  // 真下の洞から崩す時の印と、下にいる者に出す言葉。印が立つと、離れていても崩れ始める。
  under?: {
    readonly flag: string
    readonly warned: string
    readonly told: string
    readonly opened: string
  }
}
export type Piece = {
  part: string
  // 原点から測った回る軸の位置と、倒れきった時の角度。
  axis: readonly [u: number, h: number]
  tilt: number
  // 倒れながら進む長さと、上がる高さ。
  go?: readonly [u: number, h: number]
  // 原点からの位置。省くと原点に置く。
  at?: readonly [u: number, v: number, h: number]
}
// 地面の杭から、最初の部品の一点へ張った綱。位置は原点から測り、head は倒れる前の所。
export type Stay = {
  foot: readonly [u: number, v: number, h: number]
  head: readonly [u: number, v: number, h: number]
  slack: number
}
// 落ちて止まる所を、倒れる向きに沿う長さと左右の幅で表す。turn は倒れる向きから測る。
type Shard = readonly [part: string, u: number, v: number, turn: number, size?: number]
const rate = 30
// 傾き始めから t コマ目の、部品の向きと、原点からのずれ。
export function pose(f: Fall, p: Piece, t: number) {
  const w = Math.min(1, t / (f.warn * rate)),
    q = Math.min(1, Math.max(0, (t / rate - f.warn) / f.drop)),
    // 初めは少しずつ傾き、時々引っ掛かっては進む。倒れ始めると速くなる。
    lean = 0.055 * w * w + 0.012 * w * Math.sin(t * 0.21) + 0.004 * w * Math.sin(t * 1.9),
    fall = q ** 2.2,
    // 着いた勢いで一度だけ小さく跳ね、少し沈む。
    rest = f.settle ? Math.min(1, Math.max(0, (t / rate - f.warn - f.drop) / f.settle)) : 0,
    bounce = 0.05 * Math.sin(Math.min(1, rest * 1.5) * Math.PI),
    tilt = Math.sign(p.tilt) * (lean * (1 - fall) - bounce) + p.tilt * fall,
    c = Math.cos(tilt),
    s = Math.sin(tilt),
    [a, b] = p.axis,
    [u, h] = p.go ?? [0, 0],
    [x, y, z] = p.at ?? [0, 0, 0]
  return {
    tilt,
    u: x + a - a * c - b * s + u * fall,
    v: y,
    h: z + b + a * s - b * c + h * fall - 0.3 * rest,
  }
}
// 地面に当たってから t 秒後の、i 番目の破片のずれと回り。止まる所からの差で返す。
export function fling(f: Fall, i: number, t: number) {
  const [, u, v] = f.shards[i]!,
    odd = (i * 0.618) % 1,
    q = Math.min(1, t / (0.55 + 0.5 * odd)),
    left = 1 - q,
    from = Math.min(f.hit.to, Math.max(f.hit.from, u))
  return {
    u: (from - u) * left,
    v: (Math.sign(v) * Math.min(Math.abs(v), f.hit.half * 0.5) - v) * left,
    h: (0.5 + 4 * (1 + 1.6 * odd) * q) * left,
    spin: left * (5 + 6 * odd),
  }
}
// 倒れて着く所のうち、p に一番近い所。
export function closest(f: Fall, p: { x: number; y: number }) {
  const c = Math.cos(f.turn),
    s = Math.sin(f.turn),
    u = Math.min(f.hit.to, Math.max(0, (p.x - f.x) * c + (p.y - f.y) * s))
  return { x: f.x + c * u, y: f.y + s * u }
}
export const begun = (f: Fall) => `fall/${f.id}`
export const done = (f: Fall) => `fell/${f.id}`
// 地面に着くコマと、残骸に変わるコマ。
export const strikes = (f: Fall) => Math.round((f.warn + f.drop) * rate)
export const ends = (f: Fall) => Math.round((f.warn + f.drop + (f.settle ?? 0)) * rate)
