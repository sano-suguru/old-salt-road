import type { Site } from '../../site.ts'
import { bed, chapelBed } from './land.ts'
import { high, low } from './village.ts'

const at = (x: number, y: number, turn = 0, z = bed) => ({ layer: 0, x, y, z, turn })
const lying = { walker: 'corpse', bloated: 'corpse', crawler: 'hidden' } as const
// 沈んだ村の敵。水がある間は水の中に潜み、引くと同じ者が通りに立つ。
export function foes(s: Site) {
  // 水の中。桟橋と屋根の下り口のそばで待つ。
  for (const [i, [x, y, routine]] of (
    [
      [741.4, 577.6, 'well'],
      [750.6, 584, 'carry'],
      [753, 570.4, 'queue'],
      [755.4, 561.4, 'queue'],
      [757, 559.6, 'queue'],
      [767.2, 565, 'carry'],
      [769.4, 555, 'sweep'],
      [779, 547, 'stand'],
      [784, 551.8, 'queue'],
      [748.6, 565, 'well'],
      [740.6, 553.4, 'knock'],
      [779.4, 580, 'hoe'],
    ] as const
  ).entries())
    s.seat(`drowned${i}`, 'drowned', at(x, y, i * 1.7), { routine })
  // 引いた後に、泥の中から起きる者。
  for (const [i, [x, y, kind]] of (
    [
      [747.4, 570.4, 'walker'],
      [752, 565.6, 'walker'],
      [758.6, 563.8, 'crawler'],
      [765, 561, 'walker'],
      [772, 558.8, 'walker'],
      [769, 575.8, 'crawler'],
      [775.4, 562.6, 'bloated'],
      [751.4, 552.8, 'bloated'],
      [780.4, 556.6, 'walker'],
      [766.4, 548, 'crawler'],
      [754.4, 577.8, 'walker'],
      [783, 566, 'leech'],
    ] as const
  ).entries())
    s.seat(`mud${i}`, kind, at(x, y, i * 2.1), {
      when: low,
      ...(kind === 'leech' ? {} : { mood: lying[kind] }),
    })
  // 身廊。水が引いても、楔へ向かって祈り続ける。大きな音がするまで振り向かない。
  for (const [i, [x, y]] of (
    [
      [754.4, 543.4],
      [754.2, 546.8],
      [757.6, 542.9],
      [758.8, 547],
      [759, 543.6],
      [753.4, 545.2],
    ] as const
  ).entries())
    s.seat(`nave${i}`, 'drowned', at(x, y, Math.atan2(545 - y, 756.4 - x), chapelBed), {
      routine: 'pray',
      mood: 'fixed',
    })
  s.seat('float1', 'bloated', at(787.4, 548.4, 1, 4), { when: high })
  s.seat('congregation', 'congregation', at(755.2, 562.7, 2.4), { when: high })
}
