import type { Pulse } from '../pulse.ts'
import { siegePulse } from './field/siege.ts'
import { ropePulse } from './forest/rope.ts'
import { liftPulse } from './mine/lift.ts'
import { towerPulse } from './village/tower.ts'

export const pulses: readonly Pulse[] = [
  ...towerPulse,
  ...siegePulse,
  ...liftPulse,
  ...ropePulse,
]
