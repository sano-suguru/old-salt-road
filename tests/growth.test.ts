import { expect, it } from 'vitest'
import { bake, hit } from '../src/art/bake.ts'
import { steps, tone, type Tone } from '../src/art/tones.ts'

// 根元が地面に立つ、太さ1 mの柱。
const inks = (own: Tone, ivy: number) => {
  const block = bake(
      [-1, -1, 0],
      [1, 1, 5],
      (x, y, z) => {
        hit.d = Math.max(Math.hypot(x, y) - 0.5, z - 4.8)
        hit.tone = tone[own]
        hit.shade = 0.6
        hit.soft = 0
      },
      { ivy, moss: 0.4, seed: 9 },
    ),
    count = { ivy: 0, moss: 0 }
  for (const { data } of block.bricks)
    for (let i = 0; i < data.length; i += 2)
      for (const k of ['ivy', 'moss'] as const)
        if (data[i]! >= tone[k] && data[i]! < tone[k] + steps) count[k]++
  return count
}
it('ツタの葉は石に付き、滑らかな骨には葉の代わりに苔が付く', () => {
  expect(inks('stone', 0.3).ivy).toBeGreaterThan(50)
  const bone = inks('bone', 0.3)
  expect(bone.ivy).toBe(0)
  expect(bone.moss).toBeGreaterThan(inks('bone', 0).moss)
})
