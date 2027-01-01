import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { compare } from '../scripts/compare.ts'
import { measure } from '../scripts/lead.ts'

const at = (minute: number) => new Date(minute * 60_000).toISOString()
const record =
  (result = 'success') =>
  (path: string) => {
    switch (path) {
      case 'pulls/3':
        return ['topic', 'head', 'merge', at(4), at(7)].join('\t')
      case 'actions/workflows/ci.yml/runs?branch=main&event=push&head_sha=merge':
        return [9, result, at(8), at(13), 2].join('\t')
      case 'actions/runs/9/jobs?filter=all&per_page=100':
        return [
          ['check', at(8), at(12)],
          ['build', at(8), at(13), 'pnpm build', at(9), at(12)],
        ]
          .map((row) => row.join('\t'))
          .join('\n')
      default:
        throw Error(path)
    }
  }

it('開発全体の経過時間に並列ジョブを二重に足さず、マージ後の待ち時間も含める', () => {
  const report = measure('3', '1970-01-01T09:00:00+09:00', record())
  expect(report).toContain('指定の着手時刻からmainのCI成功まで 13分00秒')
  expect(report).toContain('マージからCI成功まで 6分00秒')
  expect(report).toContain('mainのCI 5分00秒（実行2回、ジョブ合計 9分00秒）')
  expect(report).toContain('build で最長のステップは「pnpm build」3分00秒')
})

it('マージ後にブランチを進めても作成時刻を使い、同名の別ブランチや不明な記録は除く', () => {
  const request = record()
  const run = (log: string) => measure('3', undefined, request, () => log)
  const log =
    'head refs/heads/topic@{150} commit: x\nbase refs/heads/topic@{60} branch: Created from HEAD\n'
  expect(run(log)).toContain('ブランチ作成からmainのCI成功まで 12分00秒')
  expect(run('merge refs/heads/topic@{420} merge origin/main: Fast-forward\n' + log)).toEqual(
    run(log),
  )
  expect(run('')).toContain('PR作成からmainのCI成功まで 9分00秒')
  expect(run(log.replace('head ', 'other '))).toEqual(run(''))
  expect(run(log.replace('{60}', '{300}'))).toEqual(run(''))
})

it('未完了や失敗のCIと、PR作成後の着手日時を成功までの時間として報告しない', () => {
  for (const result of ['', 'failure', 'cancelled'])
    expect(() => measure('3', at(0), record(result))).toThrow('mainのCI')
  expect(() => measure('3', at(6), record())).toThrow('日時')
  expect(() => measure('3', '1970-01-01T09:00', record())).toThrow('時差')
})

it('同じ相対パスで画像と録画を組にし、同じ大きさでも中身が違う記録と片側だけの記録を残す', async () => {
  const root = mkdtempSync(join(tmpdir(), 'compare-'))
  try {
    const before = join(root, 'before')
    const after = join(root, 'after')
    for (const dir of [before, after]) {
      mkdirSync(join(dir, 'night'), { recursive: true })
      writeFileSync(join(dir, 'same.png'), 'same')
      writeFileSync(join(dir, 'night', 'a & b.png'), dir === before ? 'a' : 'b')
      writeFileSync(join(dir, 'film.webm'), dir)
    }
    writeFileSync(join(before, 'a & b.png'), 'a')
    writeFileSync(join(after, 'audio.wav'), 'wav')
    writeFileSync(join(before, 'log.json'), '[]')
    const html = await compare(before, after)
    expect(html).not.toMatch(/same\.png|log\.json/)
    expect(html.match(/<h2>/g)).toHaveLength(4)
    expect(html.match(/記録なし/g)).toHaveLength(2)
    expect(html).toContain('a &amp; b.png')
    expect(html).toContain('a%20&amp;%20b.png')
    expect(html.match(/<video /g)).toHaveLength(2)
    expect(html).toContain('<audio ')
    await expect(compare(before, before + '/.')).rejects.toThrow('同じフォルダー')
    for (const dir of [before, after]) writeFileSync(join(dir, 'failed.webm'), '')
    await expect(compare(before, after)).rejects.toThrow('failed.webm')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})
