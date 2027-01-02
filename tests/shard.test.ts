import { expect, it } from 'vitest'
import { divide } from '../e2e/shard.ts'

const unit = (name: string, tests = 1) => ({ file: name + '.e2e.ts', tests })

it('新しいテストも含めて、どれも一度だけ割り当てる', () => {
  const units = [unit('a', 2), unit('b'), unit('map/new'), unit('c'), unit('b')]
  for (const count of [1, 2, 4]) {
    const groups = divide(units, count)
    expect(groups).toHaveLength(count)
    expect(new Set(groups.flat())).toEqual(new Set(units))
    expect(groups.flat()).toHaveLength(units.length)
    expect(groups).not.toContainEqual([])
  }
})

it('件数が少なくても時間のかかる試遊には、ほかのテストを重ねない', () => {
  const units = [unit('panels', 20), unit('a'), unit('playtest', 2), unit('b')]
  expect(divide(units, 2)).toContainEqual([unit('playtest', 2)])
})
