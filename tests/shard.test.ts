import { expect, it } from 'vitest'
import { divide } from '../e2e/shard.ts'

const file = (name: string, tests = 1) => ({ name: name + '.e2e.ts', tests })

it('新しいテストも含めて各ファイルを一度だけ割り当て、同じ画面で続けるテストを分けない', () => {
  const files = [file('a', 2), file('b'), file('map/new'), file('c')]
  for (const count of [1, 2, 4]) {
    const groups = divide(files, count)
    expect(groups).toHaveLength(count)
    expect(groups.flat().toSorted()).toEqual(files.map((f) => f.name).toSorted())
    expect(groups).not.toContainEqual([])
  }
})

it('件数が少なくても時間のかかる試遊には、ほかのテストを重ねない', () => {
  const files = [file('panels', 20), file('a'), file('playtest', 2), file('b')]
  expect(divide(files, 2)).toContainEqual(['playtest.e2e.ts'])
})
