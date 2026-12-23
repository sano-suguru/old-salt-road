import { expect, test } from 'vitest'
import { readFileSync } from 'node:fs'
import { fonts } from '../scripts/glyphs'

test('同梱フォントは、今の文章に使う字をすべて含む', async () => {
  // 文章を足した時は pnpm fonts で切り出し直す。字の不足は端末の書体に置き換わり、目で気づきにくい。
  for (const { path, data, missing } of await fonts()) {
    expect(missing, path).toEqual([])
    expect(readFileSync(path).equals(data), path).toBe(true)
  }
})
