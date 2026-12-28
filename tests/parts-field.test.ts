import { describe, expect, it } from 'vitest'
import { field } from '../src/art/parts/field.ts'
import { reach, tour, type Spot } from './parts-walk.ts'

// 天幕には戸が無いので、歩き始める所を渡す。
const flaps: Record<string, Spot> = {
  tentA: { x: -0.5, y: 2.6, z: 0 },
  tentB: { x: -1.75, y: 2.4, z: 0 },
  tentC: { x: -0.5, y: 2.6, z: 0 },
  tentD: { x: -1.75, y: 2.4, z: 0 },
  tentCommander: { x: -0.9, y: 3.4, z: 0 },
}
const homes = Object.keys(field).filter((n) => field[n]!.rooms?.length)

describe('戦場の建物', () => {
  it.each(homes)('%s の部屋と戸口と置き場所へ歩いて行ける', (name) => {
    for (const turn of [0, 0.55, 1.9])
      expect(tour(name, turn, flaps[name] && [flaps[name]])).toEqual([])
  })
})

// 名前、歩き始め、着くはずの所。
const ways: [string, Spot, Spot[]][] = [
  ['watchPost', { x: 0, y: -3.9, z: 0 }, [{ x: 0, y: 0, z: 1.9 }]],
  ['trenchPlank', { x: -1.8, y: 0, z: 0 }, [{ x: 1.3, y: 0, z: 0.05 }]],
  ['tollGate', { x: 0, y: 1.2, z: 0 }, [{ x: 0, y: -1.2, z: 0 }]],
  ['ossuary', { x: 0, y: 2, z: 0 }, [{ x: 0, y: 0.5, z: 0.08 }]],
]
describe('戦場の門と台', () => {
  it.each(ways)('%s を歩いて通れる', (name, from, to) => {
    for (const turn of [0, 0.7]) {
      const { got } = reach(name, [from], turn)
      expect(to.filter((p) => !got(p))).toEqual([])
    }
  })
})
