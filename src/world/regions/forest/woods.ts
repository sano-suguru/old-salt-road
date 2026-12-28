import { cloud } from '../../../art/grain.ts'
import { rng } from '../../../core/rng.ts'
import { TAU } from '../../../core/math.ts'
import { grove, roadside, vacant } from '../../lay/outside.ts'
import type { Site } from '../../site.ts'
import { chapel, den, great, hammer, hollow, kiln, meadow, perches, yard } from './land.ts'

// 森の木。中心へ近いほど、木に見える髪の幹が増え、外側では普通の針葉樹に混じる。
const trunks = ['hairTrunk', 'hairTrunkB', 'hairTrunkC', 'hairTrunkB'] as const
const crowns = ['crownA', 'crownB', 'crownA', 'crownB', 'crownRed'] as const
// 樹冠で隠さない所。道、家、戦う場所、灯りのある場所を見えるままにする。
const open = [
  [great.x, great.y, 8],
  [1310, 386, 15],
  [1293, 398, 9],
  [1326, 382, 8],
  [1322, 366, 9],
  [1300, 374, 9],
  [hollow.x, hollow.y, 17],
  [hammer.x, hammer.y, 8],
  [den.x, den.y, 12],
  [1338, 374, 8],
  [yard.x - 6, yard.y - 1, 13],
  [kiln.x, kiln.y, 8],
  [chapel.x, chapel.y + 3, 8],
  [meadow.x, meadow.y, 9],
  [1289, 418, 6],
  [1296, 325, 6],
  [1296, 368, 5],
  [1322, 418, 6],
  [1319, 328, 6],
] as const
// 高さ up にある樹冠が、いつもの向きの画面で覆う地面。
const under = (x: number, y: number, up: number) => ({ x: x - 0.71 * up, y: y - 1.24 * up })
const hides = (x: number, y: number, up: number, r: number) => {
  const q = under(x, y, up)
  return (
    roadside(q.x, q.y) < r - 1 ||
    open.some((o) => Math.hypot(o[0] - q.x, o[1] - q.y) < o[2] + r - 1)
  )
}
// 若木と針葉樹の一群。庭や戦う場所を隠す位置には植えない。
function copse(
  s: Site,
  id: string,
  x: number,
  y: number,
  n: number,
  parts: readonly string[],
  size: readonly [number, number],
) {
  const r = rng(s.seed, `forest/copse/${id}`)
  for (let i = 0, k = 0; i < n * 4 && k < n; i++) {
    const a = r() * TAU,
      l = Math.sqrt(r()) * 21,
      px = x + Math.cos(a) * l,
      py = y + Math.sin(a) * l,
      lay = { turn: r() * TAU, size: r.range(size[0], size[1]) }
    if (cloud(px * 0.16, py * 0.16, 77) + (r() - 0.5) * 0.4 < 0.45) continue
    if (hides(px, py, 3, 2) || hides(px, py, 0.5, 1.6) || !vacant(s, px, py, 1.6, 2.4)) continue
    s.put(r.pick(parts), px, py, lay)
    k++
  }
}
export function woods(s: Site) {
  const r = rng(s.seed, 'forest/crown')
  const stand = (x: number, y: number, size: number, small: boolean) => {
    s.put(r.pick(trunks), x, y, { turn: r() * TAU, size })
    s.put(small ? 'crownS' : r.pick(crowns), x, y, {
      up: 11.3 * size,
      turn: r() * TAU,
      size: 0.95 + 0.2 * r(),
    })
  }
  // 窪地の、紛れるための幹。戦いを隠さないよう、枯れかけた木として葉を小さくする。
  for (const [i, q] of perches.entries()) {
    s.put(trunks[i % 3]!, q.x, q.y, { turn: i * 1.7, size: 0.95 + 0.04 * i })
    s.put('crownS', q.x, q.y, {
      up: 11.8 * (0.95 + 0.04 * i),
      turn: i * 2.3,
      size: 0.86,
    })
  }
  // 髪の幹。広い樹冠は、覆っても困らない所だけに付ける。
  const near = rng(s.seed, 'forest/trunk')
  for (let i = 0, n = 0; i < 900 && n < 112; i++) {
    const a = near() * TAU,
      l = 100 * near() ** 0.62,
      x = 1306 + Math.cos(a) * l,
      y = 372 + Math.sin(a) * l,
      size = near.range(0.88, 1.16)
    if (cloud(x * 0.07, y * 0.07, 31) < 0.36 || !vacant(s, x, y, 2.6, 2.2)) continue
    if (open.some((o) => Math.hypot(o[0] - x, o[1] - y) < o[2] * 0.8)) continue
    const wide = hides(x, y, 12.4 * size, 4.4),
      slim = hides(x, y, 12 * size, 1.8)
    if (wide && (slim || n % 3)) continue
    stand(x, y, size, wide)
    n++
  }
  // 外側の針葉樹と、髪の幹に混じる若木。
  const outer = ['pine', 'pineB', 'pine', 'pineDead', 'oakB'] as const
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * TAU + 0.3 * r(),
      l = 76 + 14 * r()
    copse(s, `outer${i}`, 1306 + Math.cos(a) * l, 372 + Math.sin(a) * l, 16, outer, [0.8, 1.12])
  }
  const young = ['maple', 'sapling', 'birchB', 'thornTree', 'pineB'] as const
  for (const [i, [x, y, n]] of (
    [
      [1286, 360, 7],
      [1330, 428, 12],
      [1262, 414, 14],
      [1344, 322, 9],
      [1262, 336, 12],
      [1296, 456, 9],
      [1352, 398, 10],
      [1292, 300, 9],
    ] as const
  ).entries())
    copse(s, `young${i}`, x, y, n, young, [0.72, 1])
  // 足元の下草。幹の根元と縁へ寄せて、道と広場の中央は空ける。
  grove(
    s,
    'low',
    1306,
    374,
    94,
    ['bush', 'bramble', 'bushRed', 'stump', 'logFallen', 'rockA', 'rockC', 'rockB'],
    { n: 230, gap: 0.5, road: 0.8, clump: 0.7 },
  )
  grove(
    s,
    'near',
    1306,
    374,
    98,
    [
      'fern',
      'ferns',
      'ferns',
      'leafPile',
      'mushroomRing',
      'mossMound',
      'tallGrass',
      'nettle',
      'rootTangle',
    ],
    { n: 620, gap: 0.1, road: 0.1, clump: 0.7, size: [0.75, 1.15] },
  )
  // 垂れた髪の房。枝の下の、頭より少し高い所から下りる。
  for (let i = 0; i < 40; i++) {
    const a = r() * TAU,
      l = Math.sqrt(r()) * 62,
      x = 1306 + Math.cos(a) * l,
      y = 372 + Math.sin(a) * l
    if (vacant(s, x, y, 0.6, 1)) s.put(i % 4 ? 'hairStrand' : 'hairFall', x, y, { turn: a * 3 })
  }
}
