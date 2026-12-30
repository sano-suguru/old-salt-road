import { size } from '../../src/world/chart.ts'
import { has, isRecord, oneOf } from '../../src/core/keys.ts'
import { foes, type FoeKind } from '../../src/sim/data/foes.ts'
import { classes, rate, type ClassId, type Weather } from '../../src/sim/state.ts'

const buttons = ['attack', 'heavy', 'draw', 'guard', 'shove', 'dodge', 'crouch', 'quell'] as const
type Button = (typeof buttons)[number]
export type Cut = {
  id: string
  seconds: number
  // 音の実効値の目安。音割れを防ぐため、小さくなることがある。
  db?: number
} & ({ title: 'open' | 'close' | 'cup'; hero?: ClassId } | Location)
export type Location = {
  x: number
  y: number
  layer?: number
  hour: number
  weather?: Weather
  hero?: ClassId
  aim?: number
  dir?: number
  zoom?: number
  bright?: number
  pre?: number
  torch?: boolean
  // 倒れた体が目を覚ます所から始める。
  rise?: boolean
  foes?: [FoeKind, number, number][]
  // 出来事が起きた後の島を撮る時の印。
  flags?: string[]
  track?: boolean
  walk?: [number, number, number, boolean?][]
  keys?: [number, number, Button][]
}

export const sampleRate = 48000
export const ticks = (cut: Cut) => Math.round(cut.seconds * rate)
export const stride = (preview: boolean) => (preview ? 6 : 1)
const number = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x)
const between = (x: unknown, min: number, max: number) => number(x) && x >= min && x <= max
const point = (x: unknown, y: unknown) => between(x, 0, size.w) && between(y, 0, size.h)
const integer = (x: unknown, min: number, max: number) =>
  Number.isInteger(x) && between(x, min, max)
const validId = (x: unknown): x is string =>
  typeof x === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/.test(x)
const base = new Set(['id', 'seconds', 'db'])
const at = new Set([
  'x',
  'y',
  'hour',
  'layer',
  'weather',
  'hero',
  'aim',
  'dir',
  'zoom',
  'bright',
  'pre',
  'torch',
  'rise',
  'track',
  'foes',
  'flags',
  'walk',
  'keys',
])

function validate(v: unknown, index: number): asserts v is Cut {
  if (!isRecord(v) || !validId(v.id)) throw Error(`${index + 1} 番目の id を確認してください`)
  const id = v.id
  const check = (ok: boolean, key: string) => {
    if (!ok) throw Error(`${id} の ${key} を確認してください`)
  }
  const title = 'title' in v
  for (const key of Object.keys(v))
    check(base.has(key) || (title ? key === 'title' || key === 'hero' : at.has(key)), key)
  check(
    between(v.seconds, 0.2, 120) && number(v.seconds) && Number.isInteger(v.seconds * 5),
    'seconds',
  )
  if ('db' in v) check(between(v.db, -60, -6), 'db')
  if (title) {
    check(oneOf(['open', 'close', 'cup'], v.title), 'title')
    if ('hero' in v) check(oneOf(classes, v.hero), 'hero')
    return
  }
  check(point(v.x, v.y), 'x, y')
  check(number(v.hour) && v.hour >= 0 && v.hour < 24, 'hour')
  if ('hero' in v) check(oneOf(classes, v.hero), 'hero')
  if ('weather' in v) check(oneOf(['clear', 'cloud', 'rain', 'fog', 'storm'], v.weather), 'weather')
  if ('aim' in v) check(number(v.aim), 'aim')
  if ('dir' in v) check(integer(v.dir, 0, 3), 'dir')
  if ('zoom' in v) check(integer(v.zoom, 0, 2), 'zoom')
  if ('layer' in v) check(integer(v.layer, 0, 1000), 'layer')
  if ('bright' in v) check(between(v.bright, 0.7, 1.8), 'bright')
  if ('pre' in v) check(integer(v.pre, 0, 3600), 'pre')
  for (const k of ['torch', 'rise', 'track']) if (k in v) check(typeof v[k] === 'boolean', k)
  if ('foes' in v)
    check(
      Array.isArray(v.foes) &&
        v.foes.every(
          (f) =>
            Array.isArray(f) &&
            f.length === 3 &&
            typeof f[0] === 'string' &&
            has(foes, f[0]) &&
            point(f[1], f[2]),
        ),
      'foes',
    )
  if ('flags' in v)
    check(Array.isArray(v.flags) && v.flags.every((f) => typeof f === 'string'), 'flags')
  const first = number(v.pre) ? -v.pre : -60,
    last = Math.round(Number(v.seconds) * rate)
  for (const key of ['walk', 'keys']) {
    const list = v[key]
    if (list === undefined) continue
    check(
      Array.isArray(list) &&
        list.every(
          (a) =>
            Array.isArray(a) &&
            integer(a[0], first, last - 1) &&
            integer(a[1], a[0] + 1, last) &&
            (key === 'walk'
              ? number(a[2]) && (a.length === 3 || (a.length === 4 && typeof a[3] === 'boolean'))
              : a.length === 3 && oneOf(buttons, a[2])),
        ),
      key,
    )
  }
}

export function readStory(text: string, scene?: string) {
  const data: unknown = JSON.parse(text)
  if (!Array.isArray(data) || !data.length) throw Error('カットを配列で指定してください')
  const ids = new Set<string>()
  const cuts: Cut[] = data.map((v: unknown, i) => {
    validate(v, i)
    if (ids.has(v.id)) throw Error(`id が重複しています: ${v.id}`)
    ids.add(v.id)
    return v
  })
  if (scene !== undefined && !ids.has(scene)) throw Error(`場面がありません: ${scene}`)
  return scene === undefined ? cuts : cuts.filter((c) => c.id === scene)
}
