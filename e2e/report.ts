import { globSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

// 短い予行と本計測を同じ表にまとめない。個々の試行は残し、遅い一回も読めるようにする。
type Run = {
  place: string
  width: number
  height: number
  renderer: string
  browser: string
  os: string
  power: string
  quick: boolean
  low: boolean
  n: number
  frames: { n: number; mean: number; p95: number; p99: number; slow: number }
  tick: { p95: number }
  fight: { p95: number }
  prepare: { p95: number }
  gpu?: { p95: number } | null
  crowd: number
  drawn: number
  errors: string[]
}
const root = process.argv[2] ?? 'coverage/scene-results'
const values: Run[] = globSync(join(root, '*', 'result.json'))
  .toSorted()
  .map((file) => JSON.parse(readFileSync(file, 'utf8')))
if (!values.length) throw Error('計測結果が見つかりません')
const first = values[0]!
if (
  values.some(
    (v) =>
      v.quick !== first.quick ||
      v.renderer !== first.renderer ||
      v.browser !== first.browser ||
      v.os !== first.os ||
      v.power !== first.power,
  )
)
  throw Error('計測条件が混在しています')
console.log(
  first.quick ? '予行（1秒＋4秒）' : '本計測（15秒＋90秒）',
  first.os,
  first.browser,
  first.power,
)
console.log(first.renderer)
console.log('時間はms。保存・再読込を含む成否はPlaywrightの終了結果を確認してください。')
const ms = (v: number) => v.toFixed(2)
console.table(
  values.map((v) => ({
    場面: v.place,
    表示: v.width + '×' + v.height,
    品質: v.low ? '軽量' : '通常',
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
    例外: v.errors.length,
  })),
)
