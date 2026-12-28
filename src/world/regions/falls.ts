import type { Fall } from '../fall.ts'
import { ribFall } from './city/hung.ts'
import { siegeFall } from './field/siege.ts'
import { lampFall } from './fortress/lamp.ts'

export const falls: readonly Fall[] = [siegeFall, ribFall, lampFall]
