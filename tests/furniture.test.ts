import { describe, expect, it } from 'vitest'
import { build } from '../src/world/build.ts'
import { Space } from '../src/world/space.ts'

const site = build(1),
  space = new Space(site)
describe('低い家具', () => {
  it.each(['bed', 'cot', 'bench', 'coffin', 'sacks'])(
    '%s は、人は避けて歩き、巨人は跨ぐ',
    (part) => {
      const all = site.items.filter((i) => i.part === part && !i.layer && !i.when)
      expect(all.length).toBeGreaterThan(0)
      for (const i of all) {
        expect(space.free(0, i.x, i.y, i.z, 0.3)).toBe(false)
        const p = { layer: 0, x: i.x, y: i.y, z: i.z }
        space.push(p, 2, 2, (b) => b.item !== i.id)
        expect([p.x, p.y]).toEqual([i.x, i.y])
      }
    },
  )
})
