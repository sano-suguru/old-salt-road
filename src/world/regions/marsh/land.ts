import type { Spot } from '../../../core/math.ts'
import { dry, ground, type Op } from '../../land.ts'

const pts = (...v: number[]): Spot[] =>
  Array.from({ length: v.length / 2 }, (_, i) => ({ x: v[i * 2]!, y: v[i * 2 + 1]! }))
// 水門で動く水位。高い時は屋根と舟、低い時は底の道を使う。
export const flood = { name: 'marsh', high: 5.1, low: 2 } as const
// 水門の外の水路。水を抜いている間だけ流れる。
export const drain = { name: 'marshDrain', dry, high: 2.9, low: 2.1 } as const
// 沈んだ村の通りの高さと、桟橋の根元の高さ。
export const bed = 2.45
export const quay = 4.55
export const chapelBed = 1.65
// 底の大通り。村の道がそのまま水の中へ続く。
export const street = pts(
  734,
  577,
  741,
  573,
  748,
  567.5,
  755,
  563.6,
  762,
  562.4,
  770,
  560.6,
  778,
  557,
  785,
  554.6,
)
export const channel = pts(
  785.5,
  566,
  791,
  566,
  797,
  567.5,
  804,
  573,
  810,
  582,
  815,
  594,
  818,
  607,
  819.5,
  619,
)
// 板道の西端。折れた板が落ちる時刻は、音と見た目で共通にする。
export const gap = { layer: 0, x: 760.6, y: 611.55, z: 5 }
export const chip = {
  layer: 0,
  x: gap.x - 1.43,
  y: gap.y + 0.72,
  z: gap.z + 0.29,
  fall: 1.1,
  splash: { layer: 0, x: gap.x - 0.96, y: gap.y + 0.87, z: 4.95 },
}
export const trail = pts(
  734,
  594,
  740,
  602,
  749,
  607,
  757,
  611,
  766,
  612,
  775,
  609,
  783,
  602,
  790,
  594,
  794,
  585,
)
const lake = (x: number, y: number) =>
  x < (y < 559 ? 799 : 790.6) &&
  (Math.hypot((x - 761) / 34, (y - 557) / 46) < 1 ||
    Math.hypot(x - 727, y - 543) < 18 ||
    Math.hypot(x - 766, y - 508) < 9)
const pond = (x: number, y: number, r: number, z: number) => ground.level(x, y, r, z, 3.4)
export const land: Op[] = [
  // 岸の平らな所と、縁の起伏。
  ground.level(764, 562, 60, 5.75, 27),
  ground.mound(694, 552, 19, 1.9),
  ground.mound(708, 604, 15, 1.7),
  ground.mound(745, 497, 18, 2.6),
  ground.mound(796, 504, 17, 2.8),
  // 溝の上手。底が水面より高くなり、血はここから水へ下る。
  ground.mound(768, 494, 17, 2.2),
  ground.mound(823, 548, 13, 1.7),
  ground.mound(806, 607, 11, 1.4),
  ground.mound(770, 638, 16, 1.5),
  ground.mound(724, 630, 14, 2),
  // 杭の家の浅瀬。
  ground.level(726.5, 543, 10, 4.5, 5),
  // 沈んだ村。
  ground.level(761, 559, 20, bed, 9, 1.42),
  ground.level(747, 553, 11, bed, 7),
  ground.level(776, 569, 10, bed, 7),
  ground.shelf(758.6, 545, 15.5, 11, chapelBed, 3.4),
  ground.shelf(762.3, 556.5, 8, 8, 2.58, 1.5),
  ground.shelf(773.2, 545, 7.4, 7, 2.63, 2),
  // 村長の家の盛り土。葦原の側から歩いて上がれる。
  ground.level(755.6, 589.6, 5.6, quay, 4.6),
  // 水を抜いても残る溜まり。
  pond(752.6, 535, 3.4, 0.9),
  pond(770, 530, 2.6, 1),
  pond(781.6, 562.8, 1.8, 1),
  pond(768.5, 583, 2.6, 0.9),
  pond(739.6, 561.5, 1.5, 1.1),
  // 葦原。沼とは土手で分かれ、水位が変わらない。
  ground.level(764, 611, 15, 4.5, 6, 0.62),
  ground.level(741, 607, 6, 4.6, 5),
  ground.level(785, 602, 6, 4.6, 5),
  ground.mound(752.5, 618.5, 5, -1.1),
  ground.mound(776, 617, 6, -1.3),
  {
    box: [728, 590, 797, 626],
    water: (x, y) =>
      (Math.hypot((x - 763) / 32, (y - 611) / 13.6) < 1 && y > 597.5) ||
      Math.hypot(x - 741, y - 607) < 11.5 ||
      Math.hypot(x - 785, y - 602) < 11.5
        ? 4.95
        : undefined,
  },
  // 都の兵が切った土手と、神の血を通した溝。
  ground.ditch(pts(772, 486, 768, 499, 765, 512, 763, 522, 762, 531), 3.4, 2.2, 2.6),
  {
    box: [709, 499, 799, 604],
    name: flood.name,
    water: (x, y) => (lake(x, y) ? flood.high : undefined),
  },
  // 水門の外の水路。
  {
    ...ground.stream(channel, 2.6, 2.1, 2.1, 0.65, 2.9)[0]!,
    name: drain.name,
    water: (x, y) =>
      x > 791.4 && Math.hypot(x - 819.5, y - 619) < 60 && near(x, y) < 2.6 ? dry : undefined,
  },
  ground.level(819.5, 622, 4, 1.5, 4),
  // 材。底は泥、通りには石畳が残る。
  ground.patch(761, 559, 27, 'mud', 2.4, 5, 1.4),
  ground.patch(727, 543, 13, 'mud', 1.6, 4),
  ground.patch(764, 611, 20, 'mud', 1.2, 5, 0.6),
  ground.patch(764, 611, 26, 'reeds', 1, 7, 0.55),
  ground.strip(street, 3, 'cobble', 2.6, 0.9),
  ground.patch(758.5, 551, 4.5, 'cobble', 2.4, 2),
  ground.strip(trail, 1.6, 'mud', 1.6, 0.6),
  ground.patch(730, 586, 7, 'earth', 1, 4),
  ground.patch(693, 553, 13, 'earth', 0.9, 6),
  ground.patch(700, 540, 12, 'reeds', 0.7, 6),
  ground.patch(797, 540, 9, 'earth', 0.8, 4),
  ground.strip(channel, 2.4, 'mud', 2, 0.8),
  ground.strip(pts(772, 486, 768, 499, 765, 512, 763, 522), 1.4, 'gore', 1.6, 0.6),
]
function near(x: number, y: number) {
  let best = 99
  for (let i = 0; i < channel.length - 1; i++) {
    const a = channel[i]!,
      b = channel[i + 1]!,
      ux = b.x - a.x,
      uy = b.y - a.y,
      t = Math.max(0, Math.min(1, ((x - a.x) * ux + (y - a.y) * uy) / (ux * ux + uy * uy)))
    best = Math.min(best, Math.hypot(x - a.x - ux * t, y - a.y - uy * t))
  }
  return best
}
