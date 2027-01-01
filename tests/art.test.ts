import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it } from 'vitest'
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
