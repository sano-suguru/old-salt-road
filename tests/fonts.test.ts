import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { fonts } from '../scripts/glyphs.ts'

it('画面に出し得る字が、同梱の書体にすべて入っている', async () => {
  for (const { path, data, missing } of await fonts()) {
    expect(missing, path).toEqual([])
    // 違う時は、文章を変えた後に pnpm fonts を実行していない。
    expect(readFileSync(path).equals(Buffer.from(data)), path).toBe(true)
  }
})
