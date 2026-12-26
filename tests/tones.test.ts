import { expect, it } from 'vitest'
import { look, row, special, tones } from '../src/art/tones.ts'

it('火の消えた灯りは、どの土地でも自ら光らず、燃えている時よりずっと暗い', () => {
  const all = tones()
  const at = (tint: number, state: 'day' | 'night' | 'cold', ink: number) => {
    const i = (row(tint, state) * 256 + ink) * 4
    return { sum: all[i]! + all[i + 1]! + all[i + 2]!, own: all[i + 3] === 255 }
  }
  for (const tint of Object.values(look))
    for (const ink of [special.fire, special.flare, special.spark]) {
      expect(at(tint, 'cold', ink).own).toBe(false)
      expect(at(tint, 'night', ink).own).toBe(true)
      expect(at(tint, 'cold', ink).sum).toBeLessThan(at(tint, 'day', ink).sum * 0.55)
    }
})
