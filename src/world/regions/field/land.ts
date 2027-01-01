import { ground, type Op } from '../../land.ts'

// 古戦場の地形。野営地、二重の塹壕、白い岩の丘が、北から南へ並ぶ。
export const stake = { x: 585.5, y: 800 }
export const digger = { x: 543, y: 689.6, turn: 0.4 }
export const soil = {
  x: digger.x + 0.76 * Math.cos(digger.turn),
  y: digger.y + 0.76 * Math.sin(digger.turn),
}
// 巻き上げ機を掛けて休ませる杭。丘へ上る道の途中にある。
// turn は倒れる向き。地面の傾きが少ない側へ倒す。
export const mast = { x: 561, y: 765, turn: 1.95 } as const
// 徴兵官オズヴァルトが杭の前で立つ所。
export const post = { x: 560, y: 766.6 }
export const crypt = { x: 535, y: 771 }
const p = (...list: readonly (readonly [number, number])[]) => list.map(([x, y]) => ({ x, y }))
// 直線にすると端から端まで見通せるので、どの溝も折れ曲がる。
export const trenches = {
  northWest: p([449, 698], [458, 691], [468, 697], [478, 690], [489, 695], [501, 690]),
  northEast: p([523, 691], [533, 696], [543, 689], [554, 695], [566, 689], [577, 694]),
  southWest: p([468, 729], [479, 723], [490, 729], [501, 723], [513, 728]),
  southEast: p([541, 723], [551, 729], [562, 722], [573, 728], [586, 721]),
  // 詰所の戸口から、納骨所の前まで続く連絡壕。
  camp: p([492, 667], [489, 674], [494, 681], [489, 688], [489, 695]),
  middle: p([495, 693], [502, 701], [498, 710], [505, 717], [505, 725]),
  hill: p([505, 725], [510, 735], [519, 741], [522, 752], [531, 760], [537, 766], [541, 771]),
} as const
const craters = [
  [470, 710, 4, 1.1],
  [484, 706, 2.6, 0.8],
  [534, 708, 4.6, 1.3],
  [541, 711, 2.6, 0.7],
  [562, 706, 3.6, 1],
  [543, 672, 3.4, 0.9],
  [571, 664, 4.4, 1.1],
  [528, 741, 3, 0.8],
  [569, 744, 3.6, 1],
] as const
export const land: Op[] = [
  // 野営地と関所の平地。
  ground.level(478, 632, 25, 3.7, 9),
  ground.shelf(485, 603, 12, 11, 3.9, 4),
  // 詰所は地面に半ば埋める。
  ground.shelf(484.6, 662.4, 7.4, 5.6, 2.5, 2.2),
  // 軍馬が走れる、開けた泥地。
  ground.level(556, 666, 22, 3.2, 10, 0.7),
  // 丘の頂。周りより高くして、塹壕からも楔が見えるようにする。
  ground.mound(582, 809, 34, 4.5, 1.9),
  ground.mound(526, 772, 11, 4.2, 2.6),
  ground.level(541.5, 771, 3.4, 4.6, 3),
  ...Object.values(trenches).map((t) => ground.ditch(t, 2.1, 1.75, 0.9)),
  ...craters.map(([x, y, r, deep]) => ground.mound(x, y, r * 1.5, -deep, 2)),
  ground.pool(470, 710, 3.4, 2.7),
  ground.pool(534, 708, 3.8, 2.6),
  ground.pool(571, 664, 5, 2.4),
  // 天幕の床は、藁を敷いて泥を防いでいる。
  ground.field(460.4, 627, 5.4, 8, 'straw', 4, 0, 0.3),
  ground.field(471.4, 616.6, 5, 4, 'straw', 4, 0.06, 0.3),
  ground.field(485, 619.6, 4, 4, 'straw', 4, -0.5, 0.3),
  ground.field(464.4, 643.4, 5, 4, 'straw', 4, 0.2 - Math.PI / 2, 0.3),
  // 草の残る地面に、焼けた所、踏み固めた所、轍の泥を重ねる。一つの材で塗りつぶさない。
  ground.patch(476, 632, 15, 'earth', 0.75, 9),
  ground.patch(478, 633, 5.5, 'ash', 2, 2.5),
  ground.patch(463, 620, 5, 'straw', 1.8, 3),
  ground.patch(470, 617, 3.6, 'straw', 1.7, 2.6),
  ground.patch(462, 640, 4.4, 'straw', 1.8, 3),
  ground.patch(485, 622, 3.4, 'straw', 1.6, 2.4),
  ground.strip(
    p([500, 636], [491, 637], [484, 633], [474, 638], [467, 630]),
    2.6,
    'mud',
    1.15,
    1.8,
  ),
  ground.strip(p([484, 636], [486, 646], [489, 656], [492, 664]), 1.8, 'mud', 1.15, 1.4),
  ground.patch(456, 653, 6, 'earth', 1.6, 3, 0.6),
  // 帰ろうとした兵が、押し寄せて踏み荒らした所。
  ground.patch(511, 628, 10, 'earth', 1.5, 6, 0.6),
  ground.strip(p([512, 644], [513, 636], [509, 628], [507, 620]), 2.8, 'mud', 1.7, 2.2),
  ground.patch(516, 709, 48, 'earth', 0.55, 10, 0.5),
  ground.patch(480, 707, 11, 'ash', 2, 6, 0.55),
  ground.patch(536, 712, 9, 'ash', 2, 5, 0.7),
  ground.patch(562, 706, 10, 'ash', 1.9, 6, 0.5),
  ground.patch(511, 701, 7, 'ash', 2.3, 4, 0.7),
  ground.patch(527, 714, 8, 'ash', 2.3, 5, 0.6),
  ground.patch(520, 724, 5, 'grass', 1.6, 4),
  ground.patch(530, 700, 6, 'grass', 1.5, 4),
  ground.patch(556, 734, 8, 'ash', 1.9, 5, 0.6),
  ground.strip(
    p([533, 737], [541, 744], [550, 748], [558, 756], [561, 764]),
    2.4,
    'mud',
    1.15,
    1.6,
  ),
  ground.strip(
    p([520, 702], [530, 706], [540, 703], [552, 709], [566, 712]),
    1.7,
    'mud',
    1.15,
    1.4,
  ),
  ground.strip(p([528, 640], [534, 655], [546, 668], [562, 672], [578, 677]), 2.6, 'mud', 1.15, 2),
  ground.strip(p([548, 645], [556, 655], [574, 658], [584, 664]), 2, 'mud', 1.15, 1.6),
  ground.patch(556, 666, 17, 'earth', 0.6, 9, 0.7),
  ground.patch(545, 632, 6, 'earth', 1.2, 4),
  ...craters.map(([x, y, r]) => ground.patch(x, y, r * 0.9, 'mud', 2.6, 1.6)),
  ...Object.values(trenches).map((t) => ground.strip(t, 1.3, 'mud', 2.6, 0.7)),
  // 白い岩の丘。裾は岩、頂は磨いた骨のように白い。
  // 材の重みが近いと細かいまだらになるので、面ごとに差をつける。
  ground.patch(578, 797, 40, 'rock', 2.2, 9, 0.8),
  ground.patch(585, 804, 10, 'bone', 5, 5, 0.8),
  ground.patch(566, 815, 5, 'bone', 4.6, 3, 0.6),
  ground.patch(591, 825, 6, 'bone', 4.6, 3.4, 0.55),
  ground.patch(576, 800, 4, 'ash', 4.4, 3),
  ground.patch(585, 800.6, 3.6, 'gore', 9, 2.4, 0.8),
  ground.strip(p([585, 802], [583, 806], [578, 810], [574, 815]), 0.7, 'gore', 9, 0.7),
]
