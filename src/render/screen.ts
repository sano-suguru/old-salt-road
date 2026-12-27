// 描画の大きさと、画面への整数倍の写し方。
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
export function viewport(width: number, height: number): View | undefined {
  const scale = Math.floor(Math.min(width / W, height / H))
  if (scale < 1) return undefined
  const x = Math.floor((width - W * scale) / 2),
    y = Math.floor((height - H * scale) / 2)
  return { scale, x, y, w: W * scale, h: H * scale, glY: height - y - H * scale }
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
