import type { Body } from '../index.ts'
import { crow } from './crow.ts'
import { dog } from './dog.ts'
import { charger } from './charger.ts'
import { flies } from './flies.ts'
import { gargoyle } from './gargoyle.ts'
import { hare } from './hare.ts'
import { harpy } from './harpy.ts'
import { hen } from './hen.ts'
import { hound } from './hound.ts'
import { kelpie } from './kelpie.ts'
import { leech } from './leech.ts'
import { rat } from './rat.ts'
import { stag } from './stag.ts'
import { wisp } from './wisp.ts'
import { wolf } from './wolf.ts'
import { wyvern } from './wyvern.ts'

// 獣、小さな生き物、空を飛ぶ者の登録。
export const beasts: Record<string, Body> = {
  hound: { draw: hound },
  dog: { draw: dog },
  wolf: { draw: wolf },
  charger: { draw: charger },
  stag: { draw: stag },
  kelpie: { draw: kelpie, models: () => [{}, { form: { reveal: 1 } }, { dead: 9 }] },
  rat: { draw: rat },
  hare: { draw: hare },
  leech: { draw: leech },
  flies: { draw: flies, models: () => [{}, { form: { settled: 1 } }, { dead: 9 }] },
  wisp: { draw: wisp, models: () => [{ dead: 9 }] },
  gargoyle: { draw: gargoyle, models: () => [{}, { aloft: 2 }, { form: { stone: 1 } }] },
  crow: { draw: crow, models: () => [{}, { aloft: 2 }] },
  hen: { draw: hen, models: () => [{}, { mind: 'flee' }] },
  wyvern: { draw: wyvern, models: () => [{}, { aloft: 3 }, { dead: 9 }] },
  harpy: { draw: harpy, models: () => [{}, { aloft: 2 }] },
}
