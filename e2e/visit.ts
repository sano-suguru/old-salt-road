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
  // at は世界の座標をそのまま指定する。
  const free = id === 'at'
  const dx = number(
    m[2] ?? (id === 'start' || id === 'field' ? '0' : '-1.5'),
    free ? 0 : -100,
    free ? 3072 : 100,
  )
  const dy = number(m[3] ?? '0', free ? 0 : -100, free ? 2048 : 100)
  return { id, dx, dy }
}
// 一緒に写す敵や住民。例: 歩く死者@2,1:90;元衛兵@3,0
function company(text: string) {
  return text
    .split(';')
    .filter(Boolean)
    .map((entry) => {
      const m =
        /^([^@]+)@([^,]+),([^:!^#+*_]+)(?::([^!^#+*_]+))?(?:\^([\d.]+))?(!)?(\*)?(?:#(\d+))?(?:_(\d+))?(\+\d*)?$/.exec(
          entry,
        )
      if (!m) throw Error('同行者は名前@東,南:向き ' + entry)
      const one: {
        name: string
        dx: number
        dy: number
        face: number
        z: number
        moving: boolean
        beast: boolean
        windup: number
        cooldown: number
        fallen?: number
      } = {
        name: m[1]!,
        dx: number(m[2]!, -30, 30),
        dy: number(m[3]!, -30, 30),
        face: number(m[4] ?? '0', -360, 360),
        z: number(m[5] ?? '0', 0, 30),
        moving: !!m[6],
        // * は獣の姿、# は予備動作、_ は硬直の残りtick、+ は倒れてからのtick。
        beast: !!m[7],
        windup: number(m[8] ?? '0', 0, 200),
        cooldown: number(m[9] ?? '0', 0, 200),
      }
      if (m[10] !== undefined) one.fallen = number(m[10].slice(1) || '9000', 0, 9000)
      return one
    })
}
export function visit(args: string[], draft = false) {
  const { values: v, positionals } = parseArgs({
    args,
    allowPositionals: true,
    options: {
      seed: { type: 'string', default: '518' },
      job: { type: 'string', default: '工兵' },
      hurt: { type: 'string', default: '' },
      hour: { type: 'string', default: '14' },
      weather: { type: 'string', default: '晴れ' },
      angle: { type: 'string', default: '30' },
      scale: { type: 'string', default: '24' },
      face: { type: 'string', default: '45' },
      with: { type: 'string', default: '' },
      wear: { type: 'string', default: '' },
      reveal: { type: 'boolean', default: false },
      low: { type: 'boolean', default: false },
      // 建物の前や廊下での構図まで含めて写す。
      frame: { type: 'boolean', default: false },
      floor: { type: 'string', default: '' },
    },
  })
  if (!positionals.length) throw Error('例　pnpm sketch D-town-0@4,1 D-town-1 --angle=30,210')
  const targets = positionals.map(target)
  const angles = list(v.angle, [30, 120, 210, 300])
  const scales = list(v.scale, [10, 14, 16, 20, 24, 32, 40, 64, 96])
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
    hurt: v.hurt.split(',').filter(Boolean),
    weather,
    hour: number(v.hour, 0, 23.999),
    low: v.low,
    frame: v.frame,
    floor: v.floor ? number(v.floor, -2, 0) : undefined,
    face: number(v.face, -360, 360),
    reveal: v.reveal,
    company: company(v.with),
    wear: v.wear.split(',').filter(Boolean),
    angles,
    scales,
    targets,
  }
}
export type Visit = ReturnType<typeof visit>
