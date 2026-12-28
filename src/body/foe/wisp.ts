import { clamp, mix, smooth } from '../../core/math.ts'
import { trait } from '../../core/rng.ts'
import { tint } from '../core/ink.ts'
import { advance, type Puppet } from '../core/puppet.ts'
import { frame, type Vec } from '../core/rig.ts'
import { ball, join, limb, mottle, type Field } from '../core/sculpt.ts'
import type { Volumes } from '../core/volume.ts'
import type { Drawn } from '../motion/human.ts'
import type { Subject } from '../subject.ts'
import { drift, memoOf, worn } from './beast/pose.ts'
import { part } from './beast/shape.ts'

// 鬼火の体。透ける膜と火は画面の絵で重ね、ここでは消えた後に残る、濡れた膜だけを彫る。
const unit = 1 / 48
const hide: Field = join(
  0.03,
  ball(0, 0, 0, 0.17, 0.13, 0.035),
  ball(0.1, 0.05, 0, 0.09, 0.08, 0.028),
  limb(-0.1, 0.03, 0.008, -0.34, 0.12, 0, 0.014),
  limb(-0.12, -0.03, 0.008, -0.4, -0.05, 0, 0.012),
  limb(-0.06, -0.08, 0.008, -0.26, -0.2, 0, 0.012),
)
const shed = part(
  'wisp/shed',
  unit,
  [
    [-0.44, -0.24, 0],
    [0.22, 0.18, 0.07],
  ],
  () => [
    {
      field: hide,
      ink: (x, y, z) => {
        const v = mottle(x, y, z, 18, 4)
        return tint(v > 0.66 ? 0xa3b7a8 : v > 0.4 ? 0x64796f : 0x35443f, 0.9, 7)
      },
    },
  ],
)
// 地面からの高さ。眠る間は草の根元にいる。
export const afloat = (seed: number, seconds: number, lit: number) =>
  mix(0.25, 0.82, smooth(0, 0.25, lit)) + 0.09 * Math.sin(seconds * 1.3 + trait(seed, 3) * 9)
export function wisp(out: Volumes, s: Subject, seconds: number, m: Puppet): Drawn {
  advance(m, s, seconds, () => 1, { turning: 6 })
  const lit = drift(memoOf(m), 'lit', clamp(s.form?.['lit'] ?? 0.3), 6, m.dt)
  const down = s.dead === undefined ? 0 : smooth(0.1, 0.9, s.dead)
  if (down > 0)
    out.put(
      shed(),
      frame(s.x, s.y, s.z + 0.8 * (1 - down) ** 2, trait(s.seed, 4) * 6, 0, 0, 0.3 + 0.7 * down),
      worn({}, s),
    )
  const mid: Vec = [s.x, s.y, s.z + afloat(s.seed, seconds, lit) + 0.2]
  return { head: mid, chest: mid, hands: [mid, mid], feet: [mid, mid] }
}
