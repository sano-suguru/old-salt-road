import { ground, type Op } from '../../land.ts'

// 花の丘。閉じた岩の拳を背に、白い花の斜面が南へ開く。
export const shrine = { x: 1130, y: 807.4, turn: -0.32 }
// 池の水面の高さ。
export const pond = 12.45
export const gap = { x: 1101.6, y: 803 }
// 誰も襲わない範囲。地名が出る所と、岩の裏の裂け目までを覆う。
export const hush = [
  { x: 1149, y: 826, r: 40 },
  { x: 1112, y: 808, r: 28 },
]
export const hushed = (p: { layer?: number; x: number; y: number }) =>
  !p.layer && hush.some((c) => Math.hypot(p.x - c.x, p.y - c.y) < c.r)
const p = (...list: readonly (readonly [number, number])[]) => list.map(([x, y]) => ({ x, y }))
const walks = [
  p([1110, 833], [1118, 832], [1126, 827], [1131, 821], [1132.4, 815]),
  p([1150.6, 800], [1151, 808], [1148, 817], [1139, 822], [1131, 822]),
  p([1148, 817], [1155, 818.4], [1163.6, 816.4]),
  p([1131, 824], [1140, 830], [1153, 832], [1165, 838], [1172, 845]),
]
export const land: Op[] = [
  ground.level(1141, 826, 27, 13, 12),
  // 隙間の前の段。石段で上がる。
  ground.shelf(1129.6, 806.4, 17, 9, 14.2, 2.2, shrine.turn),
  ground.shelf(1163.4, 811, 11, 9.5, 13.4, 3),
  ground.mound(1171, 846, 10, 1.6, 1.4),
  ground.mound(1150, 844, 7.5, -1.3, 2),
  ground.pool(1150, 844, 6.4, pond, '丘の池'),
  ground.mound(gap.x, gap.y + 1, 6, -1.4, 1.6),
  // 一面を同じ濃さにせず、花の濃い所と、草の見える所を分ける。
  ground.patch(1150, 829, 25, 'flower', 1.35, 9),
  ground.patch(1127, 838, 13, 'flower', 1.8, 6),
  ground.patch(1172, 829, 12, 'flower', 1.8, 6),
  ground.patch(1140, 851, 12, 'flower', 1.8, 6),
  ground.patch(1163, 826, 5, 'grass', 1.9, 4),
  ground.patch(1121, 827, 5, 'grass', 1.6, 4),
  ground.patch(1145, 838, 4, 'wild', 1.8, 3),
  ground.patch(1150, 844, 7.6, 'sand', 1.8, 2),
  // 池の底は砂でそろえる。花畑の土が混じると、水の中に濃い境目が出る。
  ground.patch(1150.5, 845, 4.6, 'sand', 2.5, 1),
  ground.patch(1129.6, 806, 9, 'rock', 2.2, 3, 0.7),
  ground.patch(1163.4, 815, 4, 'earth', 1.8, 2.5),
  ground.field(1172.6, 812, 7, 6, 'mud', 2.4, 0.08),
  ...walks.map((w) => ground.strip(w, 1.1, 'cobble', 2.3, 0.8)),
  ...walks.map((w) => ground.strip(w, 2, 'grass', 0.8, 1.2)),
]
