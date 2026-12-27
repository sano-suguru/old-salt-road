// この国の印。輪に縦の楔を重ねる。r は輪の半径、u は右、v は上。内側で負になる。
// 小さく描いても十字や輪だけに見えないよう、楔は輪の上へ頭を出し、下へ長く細る。
export function crest(u: number, v: number, r: number, line = 0.14) {
  const ring = Math.abs(Math.hypot(u, v) - r) - r * line,
    head = Math.max(Math.abs(u) - r * 0.46, Math.abs(v - r * 1.42) - r * 0.17),
    body = Math.max(Math.abs(u) - (v + r * 2.5) * 0.11, v - r * 1.45, -r * 2.5 - v)
  return Math.min(ring, head, body)
}
// 印の上端と下端。輪の中心から測り、半径を1とする。
export const crestTop = 1.59
export const crestLow = -2.5
