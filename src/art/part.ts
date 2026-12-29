import type { Form, Growth } from './bake.ts'
import { begin, finish } from './shapes.ts'
import type { Tone } from './tones.ts'

// 部品。形の式と、同じ寸法から決めた当たり判定、床、灯りを一緒に持つ。
// 位置は部品の原点から測る。x と y は中心、w は x の向き、d は y の向きの全幅。
export type Solid = {
  x: number
  y: number
  w: number
  d: number
  z0: number
  z1: number
  turn?: number
  // 視線と灯りを遮るか。省くと、目の高さを覆う物は遮る。
  look?: boolean
  // 矢と音を通すか。柵や格子など。
  open?: boolean
  stuff?: 'stone' | 'wood' | 'metal' | 'flesh' | 'soft'
}
// 歩ける面。rise は +x の端が -x の端よりどれだけ高いか。
export type Floor = {
  x: number
  y: number
  w: number
  d: number
  z: number
  rise?: number
  turn?: number
  stuff?: 'wood' | 'stone' | 'metal' | 'flesh' | 'thatch'
  // 傷んだ床の番号。重い者が乗ると抜ける。
  weak?: number
}
// 床板の裏の当たり判定。頭がつかえる低さの床下へは入れない。
export const under = ({ x, y, w, d, z }: Floor): Solid => ({
  x,
  y,
  w,
  d,
  z0: z - 0.16,
  z1: z - 0.02,
  look: false,
  open: true,
  stuff: 'wood',
})
// 梯子。向いて登る側が turn。
export type Climb = { x: number; y: number; z0: number; z1: number; turn: number }
export type Glow = {
  x: number
  y: number
  z: number
  // sky は地上から差す薄明かり。
  kind: 'fire' | 'candle' | 'blood' | 'window' | 'sky'
  power: number
  reach: number
  // 炎の大きさ（m）。0なら炎を描かず、光だけを置く。
  flame?: number
}
// 部屋。中にいる時は、天井から上と、手前の壁を切って見せる。
export type Room = {
  name: string
  x: number
  y: number
  w: number
  d: number
  z: number
  tall: number
}
// 戸や窓を取り付ける穴。u は壁に沿う向き、turn は外を向く角度。
export type Gap = {
  kind: 'door' | 'gate' | 'window' | 'hatch'
  x: number
  y: number
  z: number
  w: number
  h: number
  turn: number
  fit?: string
}
// 家具や持ち物を置ける場所。wall は背を壁に付ける向き。
export type Nook = { x: number; y: number; z: number; turn: number; room: string; use?: string }
// 風でしなる物。from の高さは動かず、離れるほど大きく動く。give は、嵐の時に1 mにつき動く長さ（m）。
export type Limber = {
  from: number
  give: number
  // 吊った物。from から low までが、下ほど大きく動く。
  low?: number
  // しなる色。省くと、すべてがしなる。lit は光る面と硝子。
  only?: readonly (Tone | 'lit')[]
}
// 上の端を留めて垂らした布。柱や横木は動かさない。
export const draped = (from: number, low: number, give = 0.12): Limber => ({
  from,
  low,
  give,
  only: ['linen', 'cloth', 'clay', 'hay'],
})
// 腕に吊った灯り。
export const dangling: Limber = { from: 2.05, low: 0, give: 0.16, only: ['iron', 'lit'] }
export type Part = {
  lo: readonly [number, number, number]
  hi: readonly [number, number, number]
  form: Form
  growth?: Growth
  slack?: number
  detail?: (set: (x: number, y: number, z: number, ink: number, way: number) => void) => void
  solids?: readonly Solid[]
  floors?: readonly Floor[]
  climbs?: readonly Climb[]
  glows?: readonly Glow[]
  rooms?: readonly Room[]
  gaps?: readonly Gap[]
  // 戸のない通り口。家具で塞がない。
  ways?: readonly Gap[]
  nooks?: readonly Nook[]
  // 煙突の口。中の炉に火がある間、煙が上がる。
  stack?: { x: number; y: number; z: number }
  limber?: Limber
}
export type Parts = Readonly<Record<string, Part>>

export const wrap =
  (shape: (x: number, y: number, z: number) => void): Form =>
  (x, y, z) => {
    begin()
    shape(x, y, z)
    finish(x, y, z)
  }
// 半径 r、高さ h に収まる小物。
export const small = (
  r: number,
  h: number,
  shape: (x: number, y: number, z: number) => void,
  rest: Partial<Part> = {},
): Part => ({
  lo: [-r, -r, -0.1],
  hi: [r, r, h],
  form: wrap(shape),
  slack: 0.08,
  ...rest,
  growth: { moss: 0.2, ...rest.growth },
})
