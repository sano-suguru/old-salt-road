import { expect, it } from 'vitest'
import { divide } from '../e2e/shard.ts'

it('新しいテストも含めて各ファイルを一度だけ割り当て、同じ画面で続けるテストを分けない', () => {
  const files = ['a.e2e.ts', 'b.e2e.ts', 'map/new.e2e.ts', 'a.e2e.ts', 'c.e2e.ts']
  for (const count of [1, 2, 4]) {
    const groups = divide(files, count)
    expect(groups).toHaveLength(count)
    expect(groups.flat().toSorted()).toEqual([...new Set(files)].toSorted())
    expect(groups).not.toContainEqual([])
  }
})

it('件数が少なくても時間のかかる試遊には、ほかのテストを重ねない', () => {
  const play = 'playtest.e2e.ts'
  const files = [...Array<string>(20).fill('panels.e2e.ts'), 'a.e2e.ts', play, 'b.e2e.ts', play]
  expect(divide(files, 2)).toContainEqual([play])
})
