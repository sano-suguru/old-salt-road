import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { drawViews } from '../tools/art.ts'
import { generated } from '../tools/stale.ts'

it.each(['フォルダー', '画像'])(
  '%s は素材の生成が完了し、入力と出力が両方とも一致する時だけ再利用する',
  (kind) => {
    const dir = mkdtempSync(join(tmpdir(), 'packs-'))
    try {
      const packs = join(dir, 'packs')
      const icon = join(packs, 'icons.png')
      const job = (source = 'a') =>
        generated(join(dir, 'packs.stamp'), source, [kind === '画像' ? icon : packs])
      expect(job().same).toBe(false)
      mkdirSync(packs)
      writeFileSync(icon, 'old')
      expect(job().same).toBe(false)
      job().done()
      expect(job().same).toBe(true)
      expect(job('b').same).toBe(false)
      writeFileSync(icon, 'new')
      expect(job().same).toBe(false)
      job().done()
      expect(job().same).toBe(true)
      rmSync(icon)
      expect(job().same).toBe(false)
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  },
)

it.each([true, false])('遠景を各1回描く（並列描画 %s）', async (parallel) => {
  const names: string[] = []
  let active = 0
  let peak = 0
  await drawViews(parallel, async (view) => {
    names.push(view)
    peak = Math.max(peak, ++active)
    await Promise.resolve()
    active--
  })
  expect(names.toSorted()).toEqual(['field', 'flower', 'village'])
  expect(peak).toBe(parallel ? 3 : 1)
})

it('1か所が失敗しても、並列で描いているほかの遠景が完了してからエラーを返す', async () => {
  let completed = 0
  await expect(
    drawViews(true, async (view) => {
      if (view === 'field') throw Error('古戦場')
      await new Promise<void>((resolve) => setImmediate(resolve))
      completed++
    }),
  ).rejects.toThrow('古戦場')
  expect(completed).toBe(2)
})
