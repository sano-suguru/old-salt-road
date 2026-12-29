import type { Pulse } from '../pulse.ts'
import { hungPulse } from './city/hung.ts'
import { lampPulse } from './fortress/lamp.ts'
import { heartPulse } from './heart/mains.ts'
import { siegePulse } from './field/siege.ts'
import { ropePulse } from './forest/rope.ts'
import { sluicePulse } from './marsh/sluice.ts'
import { liftPulse } from './mine/lift.ts'
import { towerPulse } from './village/tower.ts'

export const pulses: readonly Pulse[] = [
  ...towerPulse,
  ...siegePulse,
  ...sluicePulse,
  ...liftPulse,
  ...hungPulse,
  ...ropePulse,
  ...lampPulse,
  ...heartPulse,
]
