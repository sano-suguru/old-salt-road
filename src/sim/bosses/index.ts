import type { BossBrain } from './brain.ts'
import { bannerman } from './bannerman.ts'
import { sunken } from './sunken.ts'
import { blind } from './blind.ts'
import { belfry } from './belfry.ts'
import { mimic } from './mimic.ts'
import { eye } from './eye.ts'
import { warden } from './warden.ts'
import { blackKnight } from './knight.ts'

// ボスの動き。体力を削る以外の対処法は、地域の仕掛けと flags で結ぶ。
export const bossBrains: Record<string, BossBrain> = {
  bannerman,
  sunken,
  blind,
  belfry,
  mimic,
  eye,
  warden,
  blackKnight,
}
