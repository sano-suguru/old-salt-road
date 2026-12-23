import { dark, oak, white, wood } from './paint'

export type Box = (
  x: number,
  y: number,
  z: number,
  w: number,
  d: number,
  h: number,
  color: number,
  turn?: number,
) => void

export const thread = 0x74422c
export const verdigris = 0x528881

// 施療室と同じ白布を巻き、三本の縫い取りがある端を手の甲から外へ折り返す。
// 手の位置は腕を振ってから渡す。巨人の籠に掛かった手は通常の人と同じ大きさ。
export function band(box: Box, u: number, v: number, z: number, scale = 1, turn = 0) {
  const face = v + Math.sign(v) * 0.055 * scale
  box(u, v, z - 0.099 * scale, 0.196 * scale, 0.225 * scale, 0.193 * scale, white)
  box(u, face, z - 0.062 * scale, 0.378 * scale, 0.287 * scale, 0.176 * scale, white, turn)
  box(u, face, z - 0.051 * scale, 0.388 * scale, 0.299 * scale, 0.042 * scale, verdigris, turn)
  for (const i of [-1, 0, 1]) {
    const x = u + 0.132 * scale * i * Math.cos(turn)
    const y = face + 0.132 * scale * i * Math.sin(turn)
    box(x, y, z + 0.002 * scale, 0.056 * scale, 0.304 * scale, 0.075 * scale, 0x633728, turn)
    box(x, y, z + 0.113 * scale, 0.069 * scale, 0.2 * scale, 0.014 * scale, thread, turn)
  }
}

// 布の先に親指と揃わない指先を出し、手の中ほどまで袖口で覆わない。
export function restingHand(box: Box, cloth: number, skin: number) {
  box(0.267, 0.302, 0.025, 0.372, 0.168, 0.158, cloth)
  box(0.137, 0.368, 0.021, 0.169, 0.17, 0.147, cloth)
  box(-0.013, 0.43, 0.016, 0.31, 0.14, 0.14, skin)
  box(-0.217, 0.451, 0.017, 0.175, 0.169, 0.116, skin)
  box(-0.214, 0.354, 0.025, 0.091, 0.07, 0.073, skin)
  for (const i of [-1, 0, 1])
    box(-0.317, 0.451 + i * 0.058, 0.014, i === 0 ? 0.145 : 0.1, 0.049, 0.075, skin)
  // 腕を床に投げ出し、折り返した白布は手と斜めに交わる。
  band(box, 0.018, 0.43, 0.104, 1, Math.PI / 6)
}

// 横倒しになった籠の暗い内側と外れた箍。こぼれた手の一つにだけ番号がある。
export function spilled(box: Box, skin: number) {
  box(0.18, 0.42, 0.04, 0.76, 0.39, 0.16, wood)
  box(0.18, 0.42, 0.2, 0.66, 0.31, 0.04, dark)
  for (const v of [0.38, 0.5]) box(0.18, v, 0.24, 0.704, 0.033, 0.032, wood)
  for (const h of [0.058, 0.124]) box(0.18, 0.615, h, 0.752, 0.032, 0.03, oak)
  for (const v of [0.24, 0.6]) box(0.18, v, 0.19, 0.76, 0.05, 0.113, oak)
  for (const u of [-0.17, 0.53]) box(u, 0.42, 0.184, 0.053, 0.39, 0.12, oak)
  for (const u of [-0.056, 0.365]) {
    box(u, 0.42, 0.19, 0.046, 0.405, 0.128, wood)
    box(u, 0.62, 0.036, 0.051, 0.028, 0.266, oak)
  }
  box(-0.087, 0.51, 0.245, 0.268, 0.108, 0.094, skin)
  box(-0.247, 0.51, 0.165, 0.104, 0.105, 0.158, skin)
  box(-0.3, 0.51, 0.072, 0.137, 0.113, 0.097, skin)
  box(0.148, 0.552, 0.259, 0.129, 0.278, 0.093, skin)
  box(0.148, 0.698, 0.082, 0.113, 0.093, 0.245, skin)
  box(0.138, 0.754, 0.019, 0.138, 0.169, 0.085, skin)
  for (const i of [-1, 0, 1]) {
    box(0.139 + i * 0.048, 0.848, 0.01, 0.04, i === 0 ? 0.104 : 0.07, 0.052, skin)
    box(-0.386, 0.51 + i * 0.037, 0.045, i === 0 ? 0.112 : 0.079, 0.032, 0.055, skin)
  }
  band(box, 0.146, 0.742, 0.266, 0.56)
}
