import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { compare } from '../scripts/compare.ts'
import { measure, recent } from '../scripts/lead.ts'

const at = (minute: number) => new Date(minute * 60_000).toISOString()
const record =
  (result = 'success', start = '') =>
  (path: string) => {
    switch (path) {
      case 'pulls/3':
        return ['topic', 'head', 'merge', at(4), at(7), start].join('\t')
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

it('開発全体の経過時間に並列ジョブを二重に足さず、マージ後の待ち時間も含める', async () => {
  const report = await measure('3', '1970-01-01T09:00:00+09:00', record())
  expect(report).toContain('指定の着手時刻からmainのCI成功まで 13分00秒')
  expect(report).toContain('マージからCI成功まで 6分00秒')
  expect(report).toContain('mainのCI 5分00秒（実行2回、ジョブ合計 9分00秒）')
  expect(report).toContain('build で最長のステップは「pnpm build」3分00秒')
})

it('マージ後にブランチを進めても作成時刻を使い、同名の別ブランチや不明な記録は除く', async () => {
  const request = record()
  const run = (log: string) => measure('3', undefined, request, () => log)
  const log =
    'head refs/heads/topic@{150} commit: x\nbase refs/heads/topic@{60} branch: Created from HEAD\n'
  expect(await run(log)).toContain('ブランチ作成からmainのCI成功まで 12分00秒')
  expect(await run('merge refs/heads/topic@{420} merge origin/main: Fast-forward\n' + log)).toEqual(
    await run(log),
  )
  expect(await run('')).toContain('PR作成からmainのCI成功まで 9分00秒')
  expect(await run(log.replace('head ', 'other '))).toEqual(await run(''))
  expect(await run(log.replace('{60}', '{300}'))).toEqual(await run(''))
})

it('未完了や失敗のCIと、PR作成後の着手日時を成功までの時間として報告しない', async () => {
  await Promise.all(
    ['', 'failure', 'cancelled'].map((result) =>
      expect(measure('3', at(0), record(result))).rejects.toThrow('mainのCI'),
    ),
  )
  await expect(measure('3', at(6), record())).rejects.toThrow('日時')
  await expect(measure('3', '1970-01-01T09:00', record())).rejects.toThrow('時差')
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

it('同じブランチを再利用してもPR本文の時刻から計り、指定があれば優先する', async () => {
  const request = record('success', at(2))
  expect(await measure('3', undefined, request, () => '')).toContain(
    '記録した着手時刻からmainのCI成功まで 11分00秒',
  )
  expect(await measure('3', at(0), request)).toContain(
    '指定の着手時刻からmainのCI成功まで 13分00秒',
  )
  expect(await measure('3', undefined, record('success', at(5)), () => '')).toContain(
    'PR作成からmainのCI成功まで',
  )
})

const row = (...cols: (number | string)[]) => cols.join('\t')
function history(steps: string[], retry = false) {
  const ids = [5, 4, 3, 2, 1]
  return (path: string) => {
    if (path.startsWith('pulls?'))
      return ids
        .map((n) => row('m' + n, n, at(10), at(15), 'h' + n, n === 1 ? '' : at(n)))
        .join('\n')
    if (path.startsWith('actions/workflows/'))
      return ids
        .flatMap((n) => [
          row(n, 'm' + n, 'success', at(15), at(25), n === 3 && retry ? 2 : 1, 'push'),
          row('p' + n, 'h' + n, 'success', at(11), at(14), 1, 'pull_request'),
        ])
        .join('\n')
    const n = Number(path.split('/')[2])
    return [
      row('build', at(15), at(17), 'Run pnpm build', at(15), at(17)),
      row('check (1)', at(15), at(19), 'Run pnpm test', at(15), at(19)),
      row('check (2)', at(15), at(21), 'Run pnpm test', at(15), at(21)),
      row('e2e (1)', at(17), at(22), 'Run pnpm test:e2e', at(17), at(22)),
      row('e2e (2)', at(17), at(25), steps[n - 1]!, at(18), at(24)),
    ].join('\n')
  }
}

it('対象のCI以前だけを比較し、着手が不明な作業は開発全体の中央値に混ぜない', async () => {
  const report = await recent('4', history(['test', 'test', 'test', 'FFmpeg', 'FFmpeg']))
  expect(report).not.toContain('#5')
  expect(report).toContain(
    '#4　着手から 21分00秒　PR作成から 15分00秒（マージまで 5分00秒、最終CI 3分00秒）',
  )
  expect(report).toContain('着手時刻がある過去2件の中央値は22分30秒')
  expect(report).toContain('ブラウザテスト開始前の Run pnpm build')
  expect(report).not.toContain('FFmpeg')
  await expect(recent('6', history([]))).rejects.toThrow('履歴')
})

it('再実行や単発の遅れを候補にせず、並列の別の処理が終わるまで残る待ちも考慮する', async () => {
  const steps = ['x', 'y', 'FFmpeg', 'FFmpeg', 'FFmpeg']
  expect(await recent(undefined, history(steps))).toContain('e2e (2) の FFmpeg')
  expect(await recent(undefined, history(steps, true))).not.toContain('FFmpeg')
  const request = history(steps)
  const report = await recent(undefined, (path) => request(path).replaceAll(at(21), at(24.5)))
  expect(report).toContain('繰り返す待ち時間の候補はありません')
})

it('CIだけが短くなり、PR作成からの時間が変わらないときは注意を促す', async () => {
  const request = history(['a', 'b', 'c', 'd', 'e'])
  const report = await recent(undefined, (path) =>
    request(path).replace(row(5, 'm5', 'success', at(15)), row(5, 'm5', 'success', at(16))),
  )
  expect(report).toContain('経過時間かジョブ合計は改善していません')
})

it('同じ着手から複数のPRをマージしたときは最後の完了を1件として集計する', async () => {
  const request = history(['a', 'b', 'c', 'd', 'e'])
  const report = await recent(undefined, (path) => {
    const data = request(path)
    return path.startsWith('pulls?') ? data.replace(at(3), at(2)) : data
  })
  expect(report).toContain('着手時刻がある過去2件')
})

it('PRの最終CI以外の時間を検出し、別のコミットを根拠にしない', async () => {
  const request = history(['a', 'b', 'c', 'd', 'e'])
  const slow = (path: string) => request(path).replaceAll(at(14), at(12))
  expect(await recent(undefined, slow)).toContain('マージまでの最終CI以外')
  const other = await recent(undefined, (path) => slow(path).replace('p5\th5', 'p5\tother'))
  expect(other).not.toContain('マージまでの最終CI以外')
  expect(other).toContain('最終CI 不明')
})

it('直近のCIが失敗しても過去の傾向を確認でき、指定した失敗回には別の結果を当てない', async () => {
  const request = history(['a', 'b', 'c', 'd', 'e'])
  const failed = (path: string) => request(path).replace('m5\tsuccess', 'm5\tfailure')
  const report = await recent(undefined, failed)
  expect(report).not.toContain('#5')
  expect(report).toContain('過去3件の中央値')
  expect(await recent('5', failed)).toContain('比較できる記録が足りません')
})
