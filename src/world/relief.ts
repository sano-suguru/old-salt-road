// 集落の中の段差。家は平らな段の上に建て、段の間は坂でつなぐ。
// 坂の始まりと終わりを4 mの倍数にそろえ、描く地面と足元の高さを一致させる。
type Step = {
  // 段の上面の範囲と、そこから外へ下る坂の長さ（m）。
  box: readonly [left: number, top: number, right: number, bottom: number]
  run: readonly [left: number, top: number, right: number, bottom: number]
  rise: number
}
const steps: readonly Step[] = [
  // 町の大聖堂は北東の丘に建つ。
  { box: [1560, 1464, 1608, 1504], run: [4, 8, 8, 8], rise: 2 },
  // 城塞の内郭は崖の上にあり、城門を出ると外郭へ下る。
  { box: [1416, 304, 1544, 404], run: [8, 8, 8, 12], rise: 3.4 },
  // 鉱山の南は、鉱滓を捨てるために掘り下げてある。
  { box: [2416, 552, 2564, 604], run: [12, 8, 12, 12], rise: -2.4 },
  // 林の伐採地は北へ一段上がる。
  { box: [488, 432, 552, 464], run: [8, 8, 8, 8], rise: 1.8 },
]
// 段は互いに離れているので、64 mの区画ごとに一つだけを引けば足りる。
const across = 48
const local: (Step | undefined)[] = Array.from({ length: across * 32 })
for (const step of steps) {
  const { box, run } = step
  for (let j = (box[1] - run[1]) >> 6; j <= (box[3] + run[3]) >> 6; j++)
    for (let i = (box[0] - run[0]) >> 6; i <= (box[2] + run[2]) >> 6; i++) {
      if (local[j * across + i]) throw Error('一つの区画に段差が重なる ' + i + ',' + j)
      local[j * across + i] = step
    }
}
export function relief(x: number, y: number) {
  if (x < 0 || x >= 3072) return 0
  const step = local[(y >> 6) * across + (x >> 6)]
  if (!step) return 0
  const { box, run, rise } = step
  const u = Math.min((x - box[0]) / run[0] + 1, (box[2] - x) / run[2] + 1)
  if (u <= 0) return 0
  const v = Math.min((y - box[1]) / run[1] + 1, (box[3] - y) / run[3] + 1)
  return v <= 0 ? 0 : rise * Math.min(1, u) * Math.min(1, v)
}
// 一帯の範囲に段差が掛かるか。
export function uneven(x: number, y: number, r: number) {
  return steps.some(
    ({ box, run }) =>
      x + r > box[0] - run[0] &&
      x - r < box[2] + run[2] &&
      y + r > box[1] - run[1] &&
      y - r < box[3] + run[3],
  )
}
// 一辺 s mの区画の中で勾配が変わるか。変わる区画は地面を細かく割って描く。
export function steep(x: number, y: number, s = 16) {
  if (x < 640 && x + s > 576 && y < 1520 && y + s > 1456) return true
  if (!uneven(x + s / 2, y + s / 2, s / 2)) return false
  const h = relief(x, y)
  return [
    [s, 0],
    [0, s],
    [s, s],
    [s / 2, s / 2],
  ].some(([u, v]) => relief(x + u!, y + v!) !== h)
}
