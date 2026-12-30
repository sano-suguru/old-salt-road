import type { Site } from '../../site.ts'
import { cage } from './deep.ts'

const quarter = Math.PI / 2
// 坑口、換気の穴、竪坑の梯子、昇降機、古い坑口。
export function ways(s: Site) {
  const under = (id: string, x: number, y: number) => {
    const layer = s.survey.caves.findIndex((c) => c.plan.id === id) + 1
    return { layer, x, y, z: s.ground(x, y, layer) }
  }
  s.pass(
    'portal',
    '坑道へ入る',
    { ...s.at(998, 492), turn: quarter },
    { ...under('mine-upper', 998, 477.6), turn: -quarter },
    { place: '坑道の口', reach: 2.8 },
  )
  s.pass(
    'vent',
    '換気の穴',
    { ...s.at(1042.4, 490.2), turn: quarter },
    { ...under('mine-upper', 1047, 477.6), turn: -quarter },
    { reach: 2.4 },
  )
  s.pass(
    'shaft',
    '長い梯子',
    { ...under('mine-upper', 1004.6, 487.2), turn: 0.3 },
    { ...under('mine-deep', 1004.8, 487), turn: 0.3 },
  )
  s.pass(
    'lift',
    '昇降機に乗る',
    { ...s.at(1022, 498.4), turn: quarter },
    { ...under('mine-deep', cage.x, cage.y + 1.8), turn: quarter },
    { place: '昇降機', when: 'mineLift' },
  )
  s.pass(
    'old',
    '古い坑口',
    { ...under('mine-deep', 1092.6, 503.6), turn: -2 },
    { ...s.at(1092.8, 511), turn: quarter },
  )
  s.post('lift', 'act', '巻き上げ機', s.at(1020.6, 498.8), {
    reach: 2,
    when: '!mineLift',
    data: {
      verb: '巻き上げ機の綱を掛け直す',
      time: 170,
      tool: ['hammer'],
      need: [
        ['rope', 2],
        ['scrap', 1],
      ],
      sets: { mineLift: 1 },
      sound: 'lift',
      loud: 26,
      say: '昇降機が上がってきた。坑道の底と行き来できる',
    },
  })
  // 血で動かすと、材料も道具もいらない。音が坑道の底まで届き、体の変化が進む。
  s.post('liftBlood', 'act', '巻き上げ機の血の管', s.at(1020.6, 498.8), {
    reach: 2,
    when: '!mineLift',
    data: {
      verb: '巻き上げ機に神の血を注ぐ',
      time: 40,
      need: [['bloodVial', 2]],
      sets: { mineLift: 1, mineRoar: 1 },
      vein: 8,
      sound: 'lift',
      loud: 64,
      say: '軸が赤く光り、昇降機が跳ねるように上がってきた。坑口の奥で、何かが目を覚ました',
    },
  })
}
