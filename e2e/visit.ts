import { parseArgs } from 'node:util'

function number(value: string, from: number, to: number) {
  const n = Number(value)
  if (!value.trim() || !Number.isFinite(n) || n < from || n > to) throw Error('範囲外 ' + value)
  return n
}
function list(text: string, allowed: number[]) {
  const values = text.split(',').map(Number)
  if (values.some((n) => !allowed.includes(n)) || values.length !== new Set(values).size)
    throw Error('重複しない値を指定 ' + allowed.join(','))
  return values
}
function target(text: string) {
  const m = /^([A-Za-z0-9_-]+)(?:@([^,]+),([^,]+))?$/.exec(text)
  if (!m || m[1]!.length > 80) throw Error('対象はIDかID@東,南 ' + text)
  const id = m[1]!
  const dx = number(m[2] ?? (id === 'start' ? '0' : '-1.5'), -100, 100)
  const dy = number(m[3] ?? '0', -100, 100)
  return { id, dx, dy }
}
export function visit(args: string[], draft = false) {
  const { values: v, positionals } = parseArgs({
    args,
    allowPositionals: true,
    options: {
      seed: { type: 'string', default: '518' },
      job: { type: 'string', default: '工兵' },
      hour: { type: 'string', default: '14' },
      weather: { type: 'string', default: '晴れ' },
      angle: { type: 'string', default: '30' },
      scale: { type: 'string', default: '16' },
      low: { type: 'boolean', default: false },
    },
  })
  if (!positionals.length) throw Error('例　pnpm sketch D-town-0@4,1 D-town-1 --angle=30,210')
  const targets = positionals.map(target)
  const angles = list(v.angle, [30, 120, 210, 300])
  const scales = list(v.scale, [12, 16, 24])
  const max = draft ? 4 : 48
  if (targets.length * angles.length * scales.length > max) throw Error('一度に' + max + '画面まで')
  const job = (['従士', '弓兵', '工兵', '修道騎士'] as const).find((j) => j === v.job)
  const weather = (['晴れ', '雨', '霧'] as const).find((w) => w === v.weather)
  if (!job) throw Error('職がない ' + v.job)
  if (!weather) throw Error('天候がない ' + v.weather)
  const seed = number(v.seed, 0, 4294967295)
  if (!/^\d+$/.test(v.seed) || !Number.isInteger(seed)) throw Error('シードは整数')
  return {
    seed,
    job,
    weather,
    hour: number(v.hour, 0, 23.999),
    low: v.low,
    angles,
    scales,
    targets,
  }
}
export type Visit = ReturnType<typeof visit>
