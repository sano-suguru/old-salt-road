import type { Fall } from '../fall.ts'
import { ribFall } from './city/hung.ts'
import { siegeFall } from './field/siege.ts'

export const falls: readonly Fall[] = [siegeFall, ribFall]
