// 火の絵。拡大も縮小もせず、器の幅と画面の倍率に合う大きさをそれぞれ描く。
export const flameColors = [0x5e1a10, 0x9c3212, 0xd8601a, 0xf59a30, 0xffdc86]
export const fireFrames = 12
// 根元の幅（画素）。
export const fireSizes = [3, 4, 5, 7, 9, 12, 16, 21, 28, 36] as const
// 根元の幅から決まる、一コマの枠。揺れと、ちぎれて昇る火の分を取る。
export const fireCell = (wide: number) => ({
  w: Math.ceil(wide * 1.5) + 2,
  h: Math.ceil(wide * 1.75) + 3,
})
const round = Math.PI * 2
const fract = (v: number) => v - Math.floor(v)
// 炭のあちこちから立つ舌。それぞれの拍で伸び縮みし、一巡すると初めの形に戻る。
// x は根元の位置、wide は幅の半分、tall は伸びた時の高さ。どれも根元の幅を1とする。
const tongues = [
  { x: 0.03, wide: 0.3, tall: 1.42, beat: 1, from: 0 },
  { x: -0.2, wide: 0.23, tall: 1.05, beat: 2, from: 0.35 },
  { x: 0.23, wide: 0.21, tall: 0.92, beat: 2, from: 0.8 },
  { x: -0.33, wide: 0.15, tall: 0.6, beat: 3, from: 0.1 },
  { x: 0.36, wide: 0.13, tall: 0.55, beat: 3, from: 0.55 },
] as const
function heat(x: number, y: number, turn: number) {
  let cool = 1
  for (const [i, t] of tongues.entries()) {
    const age = fract(turn * t.beat + t.from),
      // 速く伸び、ゆっくり痩せる。
      grown = age < 0.35 ? age / 0.35 : 1 - 0.75 * ((age - 0.35) / 0.65),
      tall = t.tall * (0.62 + 0.38 * grown),
      v = Math.max(0, y) / tall
    if (v >= 1) continue
    // 横の揺れは根元から先へ昇っていく。
    const wave = Math.sin((v * 0.9 - turn * 2 + i * 0.37) * round),
      lean = t.x * (1 - 0.55 * v) + (0.06 + 0.07 * v) * v * wave * (1.25 - 0.4 * v),
      bite = 1 - 0.3 * v * (0.5 + 0.5 * Math.sin((v * 1.7 - turn * 3 + i * 0.61) * round)),
      wide = t.wide * (1 - v) ** 0.72 * (0.82 + 0.5 * v * (1 - v) * 2) * bite,
      edge = 1 - Math.abs(x - lean) / Math.max(wide, 0.001)
    // 重なる舌は境目を残さず、一つに溶け合わせる。
    if (edge > 0) cool *= 1 - (1 - (1 - edge) ** 2.2) * (0.68 - 0.24 * v)
  }
  // 炭のすぐ上は、舌の間も燃えている。
  const bed =
    Math.max(0, 1 - (x / 0.42) ** 2) *
    Math.max(0, 1 - y / (0.52 + 0.08 * Math.sin(turn * 2 * round)))
  let most = 1 - cool * (1 - 0.5 * Math.min(1, bed))
  // 先から離れて、昇りながら消える火。
  for (let i = 0; i < 2; i++) {
    const age = fract(turn + i * 0.5 + 0.2)
    if (age > 0.5) continue
    const up = age / 0.5,
      dx = x - (i ? -0.12 : 0.1) - 0.06 * Math.sin(up * 5 + i),
      dy = y - 0.98 - 0.42 * up,
      size = 0.075 * (1 - up)
    if (dx * dx + (dy * dy) / 3 < size * size) most = Math.max(most, 0.45 - 0.2 * up)
  }
  return most
}
// 一コマの色の段（0は何もない）。x と y は枠の左上から。
export function fireAt(wide: number, pose: number, x: number, y: number) {
  const { w, h } = fireCell(wide),
    // 器の口は楕円に見えるので、根元の端を丸める。
    u = (x + 0.5 - w / 2) / wide,
    dip = 0.5 * 0.57 * Math.sqrt(Math.max(0, 1 - (u / 0.5) ** 2)),
    v = (h - y - 0.5) / wide - 0.285
  if (Math.abs(u) >= 0.75 || v < -dip) return 0
  const hot = heat(u, v, pose / fireFrames)
  if (hot < 0.12) return 0
  // 小さな火に暗い縁を付けると、煤けた粒に見える。
  const least = wide < 6 ? 3 : wide < 14 ? 2 : 1
  return Math.max(least, hot < 0.22 ? 1 : hot < 0.42 ? 2 : hot < 0.62 ? 3 : hot < 0.86 ? 4 : 5)
}
