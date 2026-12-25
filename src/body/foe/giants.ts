import type { Body } from '../index.ts'
import { basilisk } from './basilisk.ts'
import { belfry } from './belfry.ts'
import { bowel } from './bowel.ts'
import { eye } from './eye.ts'
import { mimic } from './mimic.ts'
import { warden } from './warden.ts'
import { sunken } from './sunken.ts'
import { troll } from './troll.ts'

export const giants: Record<string, Body> = {
  troll,
  basilisk,
  bowel,
  sunken,
  belfry,
  mimic,
  eye,
  warden,
}
