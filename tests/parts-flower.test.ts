import { describe, expect, it } from 'vitest'
import { reach, tour, type Spot } from './parts-walk.ts'

// 名前、歩き始め、着くはずの所。
const ways: [string, Spot, Spot[]][] = [
  ['stoneSteps', { x: 0, y: 2.7, z: 0 }, [{ x: 0, y: -1.8, z: 1.18 }]],
  ['rockShrine', { x: 0, y: 2.3, z: 0 }, [{ x: 0, y: -2, z: 0.06 }]],
]
describe('花の丘の部品', () => {
  it('庵の中を戸口から歩ける', () => {
    for (const turn of [0, 0.55, 1.9]) expect(tour('hermitHut', turn)).toEqual([])
  })
  it.each(ways)('%s を歩いて通れる', (name, from, to) => {
    for (const turn of [0, 0.7]) {
      const { got } = reach(name, [from], turn)
      expect(to.filter((p) => !got(p))).toEqual([])
    }
  })
})
