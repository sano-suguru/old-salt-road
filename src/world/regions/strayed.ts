import type { ClassId } from '../../sim/state.ts'
import type { Pos, Site } from '../site.ts'

// 同じ舟で血を飲まされ、死者になった罪人。主人公に選んだ者の席だけは空く。
const kits: Readonly<Record<ClassId, readonly string[]>> = {
  knight: ['sword', 'shield'],
  headsman: ['greataxe'],
  hunter: ['knife', 'bow'],
  robber: ['pickaxe', 'hook'],
}
export const strayed = (s: Site, who: ClassId, at: Pos & { turn: number }, routine: string) =>
  s.seat(`strayed/${who}`, 'walker', at, {
    look: who,
    drops: kits[who],
    when: `!self/${who}`,
    routine,
  })
