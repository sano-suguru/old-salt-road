import { bannerman } from './bannerman.ts'
import type { BossBrain } from './brain.ts'
import { blackKnight } from './knight.ts'

// ボスの動き。体力を削る以外の対処法は、地域の仕掛けと flags で結ぶ。
export const bossBrains: Record<string, BossBrain> = {
  bannerman,
  blackKnight,
}
