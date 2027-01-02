// 描画の大きさと、画面への写し方。
export const W = 640
export const H = 360
// 遊ぶ間の見下ろす角度。
export const tilt = (35 * Math.PI) / 180
export const sinB = Math.sin(tilt)
export const cosB = Math.cos(tilt)
const leaned = (c: Camera) => {
  const a = c.tilt ?? tilt
  return [Math.sin(a), Math.cos(a)] as const
}
export type View = { scale: number; x: number; y: number; w: number; h: number; glY: number }
// カメラの範囲は変えず、縦横比を保って端末の画素に丸める。
export function viewport(width: number, height: number, integer = false): View | undefined {
  const fit = Math.min(width / W, height / H)
  if (fit <= 0) return undefined
  const scale = integer && fit >= 1 ? Math.floor(fit) : fit,
    w = Math.round(W * scale),
    h = Math.max(1, Math.round(H * scale)),
    x = Math.floor((width - w) / 2),
    y = Math.floor((height - h) / 2)
  return { scale, x, y, w, h, glY: height - y - h }
}
// tilt は見下ろす角度。遊ぶ間は変えず、護送の舟の場面だけが低くする。
export type Camera = { x: number; y: number; z: number; k: number; angle: number; tilt?: number }
// 画面の中央から右と下へ測った画素。
export function project(c: Camera, x: number, y: number, z: number) {
  const ca = Math.cos(c.angle),
    sa = Math.sin(c.angle),
    [down, up] = leaned(c)
  const u = (x - c.x) * ca - (y - c.y) * sa,
    v = (x - c.x) * sa + (y - c.y) * ca
  return { x: u * c.k, y: c.k * (v * down - (z - c.z) * up) }
}
export function unproject(c: Camera, sx: number, sy: number, z: number) {
  const ca = Math.cos(c.angle),
    sa = Math.sin(c.angle),
    [down, up] = leaned(c)
  const u = sx / c.k,
    v = (sy / c.k + (z - c.z) * up) / down
  return { x: c.x + u * ca + v * sa, y: c.y - u * sa + v * ca }
}
export type Patch = readonly [number, number, number, number]
// 描いた時に物が収まっていた四角。間のコマの揺れと、画素へ丸めた分の余裕を持たせる。
export const around = (x: number, y: number, r: number): Patch => [
  Math.floor(x - r) - 3,
  Math.floor(y - r) - 3,
  Math.ceil(x + r) + 3,
  Math.ceil(y + r) + 3,
]
// 写す範囲を、見える四角の中に絞る。重なりが多く全体より広くなる時は、一度に写す。
export function crop(boxes: readonly Patch[], seen: Patch): Patch[] {
  const cut = boxes
      .map(([x0, y0, x1, y1]): Patch => [
        Math.max(x0, seen[0]),
        Math.max(y0, seen[1]),
        Math.min(x1, seen[2]),
        Math.min(y1, seen[3]),
      ])
      .filter(([x0, y0, x1, y1]) => x1 > x0 && y1 > y0),
    area = ([x0, y0, x1, y1]: Patch) => (x1 - x0) * (y1 - y0)
  return cut.reduce((a, b) => a + area(b), 0) < area(seen) ? cut : [seen]
}
