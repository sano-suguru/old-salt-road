import { known, places } from './places.ts'

export type Trial = {
  place: string
  width: number
  height: number
  renderer: string
  browser: string
  os: string
  bytes: number
  power: string
  machine?: string
  build?: string
  recovered?: boolean
  quick: boolean
  warm: number
  duration: number
  elapsed: number
  low: boolean
  n: number
  frames: { n: number; mean: number; p95: number; p99: number; slow: number }
  levels?: number[]
  tick: { p95: number }
  fight: { p95: number }
  prepare: { p95: number }
  gpu?: { p95: number } | null
  crowd: number
  drawn: number
  missing?: string[]
  beasts?: string[]
  actions?: { warn: number; dive: number; hunt: number; feast: number }
  fish?: number
  shown?: {
    rain: number
    leastRain: number
    cart: number
    fire: number
    open: number
    closed: number
    switches: number
    broken: number
  }
  errors: string[]
}

const key = (v: Pick<Trial, 'place' | 'width' | 'height' | 'low' | 'n'>) =>
  [v.place, v.width + '×' + v.height, v.low ? '軽量' : '通常', v.n].join(' ')

// 旧記録の一覧は残すが、計測中の同時表示が分からない試行は速度合格に使わない。
function displayed(v: Trial) {
  const s = v.shown
  if (!s || v.missing?.length !== 0) return false
  const n = v.frames.n
  const a = v.actions
  const beasts = new Set(v.beasts).size
  switch (v.place) {
    case 'woods':
      return (
        beasts === 3 &&
        (v.quick || (a && a.hunt > 0 && a.feast > 0 && v.fish !== undefined && v.fish < 3))
      )
    case 'fort':
      return (
        beasts === 2 &&
        s.closed + s.open === n &&
        (v.quick ||
          (s.switches >= 2 && s.open > 0 && s.closed > 0 && a && a.warn > 0 && a.dive > 0))
      )
    case 'town':
      return beasts === 3 && s.rain === n && s.cart === n && s.leastRain > 0
    case 'siege':
      return s.fire === n && (v.quick || s.broken > 1)
    case 'chapel':
      return s.fire === n
    default:
      return true
  }
}

// 手動軽量は全て段階3。通常は予熱中も含めて自動低減が働く。
// 古い試料も表には残すが、全画面を数えられたときだけ速度を判定する。
export function counted(v: Pick<Trial, 'frames' | 'levels' | 'low'>) {
  const { levels, frames } = v
  return (
    Array.isArray(levels) &&
    levels.length === 4 &&
    levels.every((n) => Number.isSafeInteger(n) && n >= 0) &&
    levels.reduce((a, b) => a + b, 0) === frames.n &&
    (!v.low || levels[3] === frames.n)
  )
}

export function assess(values: Trial[]) {
  const first = values[0]
  if (!first) throw Error('計測結果が見つかりません')
  const { quick, renderer, browser, os, bytes, power, machine, build } = first
  if (
    values.some(
      (v) =>
        v.quick !== quick ||
        v.renderer !== renderer ||
        v.browser !== browser ||
        v.os !== os ||
        v.bytes !== bytes ||
        v.power !== power ||
        v.machine !== machine ||
        v.build !== build,
    )
  )
    throw Error('計測条件が混在しています')
  const remaining = new Set<string>()
  for (const place of Object.keys(places))
    for (const width of quick ? [1280] : [1280, 1920])
      for (const low of [true, false])
        for (let n = 1; n <= (quick ? 1 : 3); n++)
          remaining.add(key({ place, width, height: (width * 9) / 16, low, n }))
  const total = remaining.size
  const reasons: string[] = []
  if (quick) reasons.push('短時間の予行')
  if (!build) reasons.push('ビルドの記録なし')
  if (machine !== '内蔵' && machine !== '独立') reasons.push('GPUの区分が未指定')
  if (
    !renderer ||
    /swiftshader|llvmpipe|softpipe|software|basic render|lavapipe|取得不可/i.test(renderer)
  )
    reasons.push('ソフトウェア描画またはGPU名を取得できない環境')
  if (!(bytes >= 8 * 2 ** 30)) reasons.push('メモリ8 GiB未満または未取得')
  if (!power?.trim() || power === '不明') reasons.push('電源状態が不明')
  const invalid: string[] = [],
    over: string[] = []
  const low = machine === '内蔵',
    target = low ? 35 : 18
  const normal = { trials: 0, reduced: 0, lastOnly: 0, frames: 0, full: 0 }
  let timed = 0,
    original = 0
  for (const v of values) {
    const id = key(v)
    if (!remaining.delete(id)) throw Error('重複または対象外の試行 ' + id)
    const complete = counted(v)
    if (!v.low && complete && v.frames.n > 0) {
      normal.trials++
      normal.frames += v.frames.n
      normal.full += v.levels![0]!
      if (v.levels![0]! < v.frames.n) normal.reduced++
      if (v.levels![3] === v.frames.n) normal.lastOnly++
    }
    if (
      !complete ||
      v.recovered !== true ||
      v.errors.length ||
      !known(v.place) ||
      v.crowd !== places[v.place][2] ||
      v.drawn !== v.crowd ||
      !displayed(v) ||
      v.warm !== (quick ? 1000 : 15000) ||
      v.duration !== (quick ? 4000 : 90000) ||
      !(v.elapsed >= v.duration) ||
      !(v.frames.n > 0) ||
      !Number.isFinite(v.frames.p95) ||
      v.frames.p95 <= 0
    )
      invalid.push(id)
    // 150体の包囲は速度を判定せず、操作・全員表示・保存と復帰の成否を使う。
    if (v.place !== 'siege' && v.low === low) {
      timed++
      if (complete && !v.low) original += v.levels![0]!
      if (v.frames.p95 > target) over.push(id)
    }
  }
  if (remaining.size) reasons.push('未計測 ' + remaining.size + '件')
  if (invalid.length)
    reasons.push('試料、低減段階、同時表示または保存・復帰の確認不足 ' + invalid.length + '件')
  if (machine === '独立' && timed && original === 0)
    reasons.push('速度対象の通常設定で低減なしの画面が1枚もない')
  return {
    total,
    reasons,
    invalid,
    normal,
    speed: reasons.length ? undefined : { target, timed, over },
  }
}
