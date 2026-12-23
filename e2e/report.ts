import { globSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

// 短い予行と本計測を同じ表にまとめない。個々の試行は残し、遅い一回も読めるようにする。
import { assess, counted, type Trial } from './trials.ts'
const root = process.argv[2] ?? 'coverage/scene-results'
const values: Trial[] = globSync(join(root, '*', 'result.json'))
  .toSorted()
  .map((file) => JSON.parse(readFileSync(file, 'utf8')))
const report = assess(values)
const first = values[0]!
console.log(
  first.quick ? '予行（1秒＋4秒）' : '本計測（15秒＋90秒）',
  first.os,
  first.browser,
  first.power,
)
console.log(first.renderer)
console.log(
  first.build ?? 'ビルド未記録',
  first.machine ?? '区分未記録',
  (first.bytes / 2 ** 30).toFixed(2) + ' GiB',
  values.length + '/' + report.total + '件',
)
console.log('時間はms。保存前後の全状態比較と再開まで完了した試行に○を表示。')
const ms = (v: number) => v.toFixed(2)
function visible(v: Trial) {
  const s = v.shown
  if (!s) return '未記録'
  if (v.place === 'town') return '車' + s.cart + '枚・雨' + s.leastRain + '本以上'
  if (v.place === 'fort') return '門と屋根' + s.switches + '回・降下' + v.actions?.dive + ' tick'
  if (v.place === 'woods')
    return '追跡' + v.actions?.hunt + ' tick・食事' + v.actions?.feast + ' tick'
  if (s.fire) return '炎' + s.fire + '枚' + (v.place === 'siege' ? '・破壊' + s.broken + '回' : '')
  return '—'
}
console.table(
  values.map((v) => ({
    場面: v.place,
    表示: v.width + '×' + v.height,
    選択: v.low ? '軽量' : '通常',
    '段階0/1/2/3': counted(v) ? v.levels!.join('/') : '要確認',
    回: v.n,
    枚: v.frames.n,
    平均: ms(v.frames.mean),
    p95: ms(v.frames.p95),
    p99: ms(v.frames.p99),
    '50ms超': v.frames.slow,
    更新95: ms(v.tick.p95),
    生物95: ms(v.fight.p95),
    準備95: ms(v.prepare.p95),
    GPU95: v.gpu ? ms(v.gpu.p95) : '—',
    群れ: v.drawn + '/' + v.crowd,
    同時表示: visible(v),
    例外: v.errors.length,
    復帰: v.recovered ? '○' : '未確認',
  })),
)

if (report.normal.trials) {
  const { trials, frames, full, reduced, lastOnly } = report.normal
  console.log(
    '通常を選んだ記録のうち段階を確認できた' +
      trials +
      '件で、自動低減あり' +
      reduced +
      '件、終始最終段' +
      lastOnly +
      '件。',
    '低減なしは' + full + '/' + frames + '枚。手動軽量はすべて段階3。',
  )
}
if (report.speed) {
  const { target, timed, over } = report.speed
  console.log(
    first.machine,
    'の対象品質でp95が',
    target,
    'msを超えた試行',
    over.length + '/' + timed,
    '件（150体の限界試験は速度判定から除外）',
  )
  for (const id of over) console.log(id)
} else {
  console.log('実機の速度判定を保留。' + report.reasons.join('、'))
  for (const id of report.invalid) console.log('要確認', id)
}
