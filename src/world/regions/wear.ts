import { worse } from '../lay/change.ts'
import { along } from '../lay/wayside.ts'
import type { Site } from '../site.ts'

type Kind = keyof typeof kinds
// 荒れ方。a は道に沿った向き、b は道の右。道の真ん中は、いつも通れるように空ける。
const kinds = {
  // 柵を倒して、死者が道へ出てきている。
  crossing: [
    [
      ['bloodVein', 0, 0, 0.5],
      ['fenceBroken', -3, -4, 0.3],
      ['stainC', 2, 1.6],
      ['bones', 3, -3.6, 0.6],
    ],
    [
      ['walker', 3, 4],
      ['walker', -2.4, 4.8],
      ['crawler', 5, -4],
    ],
  ],
  // 人が集まって倒れ、それを食べる者がいる。
  feast: [
    [
      ['corpseHeap', 0, 5, 0.4],
      ['stainD', -1.6, 3.6],
      ['stainB', 1.2, 1.6],
      ['bloodVein', 2, -1, 1.2],
    ],
    [
      ['ghoul', -1.8, 5.4, { routine: 'eat' }],
      ['ghoul', 2.4, 4.4, { routine: 'eat' }],
      ['crow', 0.4, 7.4],
    ],
  ],
  // 避難する人の荷車が、道の脇で壊れている。
  flight: [
    [
      ['cartOverturned', 0, -5, 0.6],
      ['corpseCloth', -3.4, -4.4, 0.4],
      ['stainD', -2, -3],
      ['bloodVein', 3, 1, 0.3],
    ],
    [
      ['runner', -3, -6.4],
      ['runner', 3.4, -5.4],
      ['paired', 5, 5],
    ],
  ],
  // 獣が、道の両側から付いてくる。
  pack: [
    [
      ['bloodVein', 0, 0.6, 0.9],
      ['horseSkeleton', -1, 5, 0.5],
      ['stainC', 1, 3],
    ],
    [
      ['hound', 2, 6.4],
      ['hound', -4, 6],
      ['wolf', 0, 9],
    ],
  ],
  // 城塞から離れた兵が、道を見張り続けている。
  guard: [
    [
      ['bloodVein', 0, 0, 0.2],
      ['mantlet', -4, 4, 0.3],
      ['spearRow', 3, -4.4, 0.1],
      ['stainB', 1, 2],
    ],
    [
      ['armored', -2, 4.8, { routine: 'stand' }],
      ['headless', 3.6, 3.8],
      ['runner', 1, -5.8],
    ],
  ],
  // 敵はいない。地面だけが割れている。
  torn: [
    [
      ['bloodVein', -2, 0.4, 0.4],
      ['bloodVein', 2.6, -1, 1.3],
      ['boneSpur', 1, 4.4, 0.6],
      ['bloodCrystal', -3, -3.4, 0.4],
    ],
    [],
  ],
} as const
// 楔を打つたびに、残りの行き先と、通ってきた道の両方を危なくする。
// 花の丘の近くと、渡し場から最初に歩く道は、数を抑える。旅の人の野営地からは離す。
const places: readonly (readonly [road: string, u: number, stakes: number, kind: Kind])[] = [
  ['ferry-village', 0.8, 1, 'torn'],
  ['ferry-village', 0.4, 2, 'crossing'],
  ['village-city', 0.47, 1, 'crossing'],
  ['village-city', 0.22, 2, 'flight'],
  ['village-city', 0.76, 3, 'guard'],
  ['village-field', 0.55, 1, 'feast'],
  ['village-field', 0.37, 2, 'pack'],
  ['village-field', 0.7, 3, 'flight'],
  ['field-hill', 0.7, 2, 'feast'],
  ['field-marsh', 0.54, 1, 'crossing'],
  ['field-marsh', 0.33, 2, 'torn'],
  ['field-marsh', 0.76, 3, 'feast'],
  ['marsh-mine', 0.57, 1, 'flight'],
  ['marsh-mine', 0.36, 2, 'feast'],
  ['marsh-mine', 0.73, 3, 'crossing'],
  ['mine-forest', 0.51, 1, 'pack'],
  ['mine-forest', 0.25, 2, 'crossing'],
  ['mine-forest', 0.67, 3, 'feast'],
  ['city-fortress', 0.56, 1, 'guard'],
  ['city-fortress', 0.31, 2, 'flight'],
  ['city-fortress', 0.76, 3, 'pack'],
  ['fortress-forest', 0.65, 1, 'torn'],
  ['fortress-forest', 0.35, 2, 'guard'],
  ['fortress-forest', 0.8, 3, 'pack'],
  ['mine-flower', 0.33, 2, 'crossing'],
  ['mine-flower', 0.51, 3, 'torn'],
  ['field-flower', 0.33, 1, 'torn'],
  ['field-flower', 0.15, 2, 'flight'],
  ['field-flower', 0.49, 3, 'torn'],
]
export function wear(s: Site) {
  for (const [road, u, n, kind] of places) {
    const [puts, foes] = kinds[kind]
    worse(s, `${road}/${n}`, n, along(road, u), puts, foes)
  }
}
