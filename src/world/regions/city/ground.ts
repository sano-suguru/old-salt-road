import { ground, type Op } from '../../land.ts'

export const floor = 11
export const water = 9.95
export const quarter = Math.PI / 2
const line = (...p: readonly (readonly [number, number])[]) => p.map(([x, y]) => ({ x, y }))
// 運河。市場の南を東西に抜け、両端は城壁の下の暗渠へ入る。
export const canal = line(
  [913, 393.5],
  [930, 394.4],
  [950, 393],
  [975, 393.6],
  [996, 392],
  [1021, 393],
)
export const lanes = {
  // 西の貧しい町を回る路地。
  west: line(
    [926, 340.5],
    [919, 346],
    [914.6, 354],
    [915.2, 364],
    [920, 373],
    [931, 376.5],
    [946, 377],
  ),
  // 組合の館の裏の路地。屋根の道の下になる。
  under: line([931, 345], [944, 349], [959, 350.4], [974, 351]),
  // 北の屋敷町。
  north: line([925, 335], [938, 336.6], [954, 336], [972, 336.4], [981, 333]),
  // 市場から北へ抜ける細い路地。
  gap: line([959, 361], [959, 350.4], [957, 336]),
  // 運河の南の職人町。
  south: line([916, 399.5], [930, 411.6], [957, 412.4], [982, 411.6], [1003, 406]),
  bridge: line([957.4, 380], [957.4, 398], [957, 412]),
  east: line([998, 384], [1000.4, 396], [1000, 406]),
  west2: line([936, 377], [935.4, 390], [935, 399], [931.6, 411]),
} as const
// 神の血を流す細い溝。西の路地から市場を抜けて処刑場へ、枝の一本は運河へ落ちる。
const drains = [
  line(
    [914, 352],
    [916.2, 364],
    [921, 372],
    [931.4, 375.2],
    [946, 375.8],
    [958, 373.4],
    [971, 371.4],
    [980, 372],
  ),
  line([934.2, 375.4], [936.6, 383], [936.2, 391.4]),
  line([924, 336], [938, 337.8], [954, 337.2], [971, 337.6]),
]
export const land: Op[] = [
  ground.shelf(970, 362, 124, 104, floor, 9),
  ground.shelf(1010, 398, 44, 30, floor, 9),
  ground.shelf(918, 330, 24, 40, floor, 9),
  // 塔の足元。内と外で高さが違うと、戸口が埋まる。
  ...(
    [
      [946.4, 305],
      [992, 309.2],
      [1022.4, 331],
      [1036.6, 364],
      [1031.2, 402.2],
      [1001.2, 418.8],
      [955, 421.4],
      [910.5, 415.6],
      [901, 374],
      [902.8, 319.8],
    ] as const
  ).map(([x, y]) => ground.shelf(x, y, 11, 11, floor, 5)),
  ground.patch(959, 372, 16, 'cobble', 2, 3, 0.8),
  ground.patch(913, 364, 7, 'cobble', 1.8, 2.4),
  ground.patch(1012, 367, 13, 'cobble', 1.8, 3),
  ground.field(991, 356.4, 32, 11, 'cobble', 2.2, 0, 1.4),
  ...[lanes.west, lanes.under, lanes.north, lanes.south].map((p) =>
    ground.strip(p, 4.2, 'cobble', 1.8, 1.2),
  ),
  ...[lanes.gap, lanes.bridge, lanes.east, lanes.west2].map((p) =>
    ground.strip(p, 2.6, 'cobble', 1.4, 1.2),
  ),
  ...drains.map((p) => ground.strip(p, 0.42, 'gore', 7, 0.16)),
  // 両岸の石畳。
  ground.strip(canal, 12.5, 'cobble', 1.2, 1),
  ground.ditch(canal, 4.4, 1.9, 0.5, water, '運河'),
  // 水路の口へ下りる石畳の坂。
  ground.shelf(971.4, 389.6, 6.4, 2.6, water + 0.2, 3.2),
  ground.patch(971, 390, 4, 'mud', 1.4, 2),
  // 処刑場。踏み固めた土に、血が染みている。
  ground.patch(987, 374, 10, 'earth', 1.6, 4, 0.7),
  ground.patch(984, 373, 4.4, 'gore', 1.4, 2.4),
  ground.patch(978, 368.5, 3, 'gore', 0.8, 2),
  // 墓地と、荒れた庭。
  ground.patch(993, 320, 15, 'grass', 1.6, 4, 0.55),
  ground.patch(1012, 336, 7, 'wild', 1.4, 3),
  ground.patch(1000, 318, 6, 'leaves', 1.3, 4),
  ground.patch(942, 320, 11, 'grass', 1.3, 5, 0.6),
  ground.patch(927, 366.6, 4.6, 'leaves', 1.4, 3),
  ground.patch(908, 384, 8, 'mud', 1.3, 4),
  ground.patch(980, 418, 14, 'mud', 1.2, 5, 0.5),
  ground.patch(956, 381, 5, 'leaves', 1, 4),
  ground.patch(1018, 376, 5, 'leaves', 1, 4),
]
