import { oswald } from './oswald.ts'
import { golm } from './golm.ts'
import type { BossBrain } from './brain.ts'
import { knell } from './knell.ts'
import { eye } from './eye.ts'
import { wolfram } from './wolfram.ts'
import { congregation } from './congregation.ts'
import { caller } from './caller.ts'
import { sexton } from './sexton.ts'

// ボスの動き。体力を削る以外の対処法は、地域の仕掛けと flags で結ぶ。
export const bossBrains: Record<string, BossBrain> = {
  oswald,
  knell,
  golm,
  eye,
  wolfram,
  congregation,
  caller,
  sexton,
}
