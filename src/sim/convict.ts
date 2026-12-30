import { itemOf } from './data/items.ts'
import { classes, type Foe, type Stack } from './state.ts'

const held = (s: Stack) => itemOf(s.id).weapon?.held
// 同じ舟で降ろされ、死者になった罪人が身に付けている物。遺体から取られた物は持っていない。
export function convict(
  f: Foe,
): { right?: Stack | undefined; left?: Stack | undefined; back?: Stack | undefined } | undefined {
  if (!f.who || !(classes as readonly string[]).includes(f.who)) return undefined
  const own = f.stock ?? []
  return {
    right: own.find((s) => held(s) && held(s) !== 'bow' && held(s) !== 'crossbow'),
    left: own.find((s) => itemOf(s.id).shield),
    back: own.find((s) => held(s) === 'bow' || held(s) === 'crossbow'),
  }
}
