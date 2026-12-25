import { describe, expect, it } from 'vitest'
import { village } from '../src/art/parts/village.ts'
import { reach, tour, type Spot } from './parts-walk.ts'

describe('村の建物', () => {
  const houses = Object.entries(village).filter(([, p]) => p.rooms?.length)
  it.each(houses.map(([n]) => n))('%s のどの部屋へも戸口から歩ける', (name) => {
    for (const turn of [0, 0.55, 1.9]) expect(tour(name, turn)).toEqual([])
  })
})

// 名前、歩き始め、着くはずの所。
const ways: [string, Spot, Spot[]][] = [
  ['watchtower', { x: 2.6, y: 0, z: 0 }, [{ x: 0, y: 0, z: 5.55 }]],
  ['jettyA', { x: -2.8, y: 0, z: 0.5 }, [{ x: 2.8, y: 0, z: 0.5 }]],
  ['jettyB', { x: -2.8, y: 0, z: 0.5 }, [{ x: 2.8, y: 0, z: 0.5 }]],
  ['jettyEnd', { x: -1.5, y: 0, z: 0.5 }, [{ x: 1.2, y: 0.6, z: 0.5 }]],
  [
    'ferryBoat',
    { x: -3.8, y: 0, z: 0 },
    [
      { x: 2.8, y: 0, z: 0.25 },
      { x: 4, y: 0, z: 0 },
    ],
  ],
  [
    'bridgeWood',
    { x: -4, y: 0, z: 0 },
    [
      { x: 0, y: 0, z: 0.5 },
      { x: 4, y: 0, z: 0 },
    ],
  ],
  [
    'bridgeStone',
    { x: -4.4, y: 0, z: 0 },
    [
      { x: 0, y: 0, z: 0.9 },
      { x: 4.4, y: 0, z: 0 },
    ],
  ],
  ['palisadeGate', { x: 0, y: 1.2, z: 0 }, [{ x: 0, y: -1.5, z: 0 }]],
  ['gateField', { x: 0, y: 1, z: 0 }, [{ x: 0, y: -1, z: 0 }]],
]
describe('村の橋と台', () => {
  it.each(ways)('%s を歩いて渡れる', (name, from, to) => {
    for (const turn of [0, 0.7]) {
      const { got } = reach(name, [from], turn)
      expect(to.filter((p) => !got(p))).toEqual([])
    }
  })
})
