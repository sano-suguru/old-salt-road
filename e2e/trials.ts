import { places } from './places.ts'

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
  tick: { p95: number }
  fight: { p95: number }
  prepare: { p95: number }
  gpu?: { p95: number } | null
  crowd: number
  drawn: number
  errors: string[]
}

const key = (v: Pick<Trial, 'place' | 'width' | 'height' | 'low' | 'n'>) =>
  [v.place, v.width + '×' + v.height, v.low ? '軽量' : '通常', v.n].join(' ')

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
  let timed = 0
  for (const v of values) {
    const id = key(v)
    if (!remaining.delete(id)) throw Error('重複または対象外の試行 ' + id)
    if (
      v.recovered !== true ||
      v.errors.length ||
      v.drawn !== v.crowd ||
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
      if (v.frames.p95 > target) over.push(id)
    }
  }
  if (remaining.size) reasons.push('未計測 ' + remaining.size + '件')
  if (invalid.length) reasons.push('試料または保存・復帰の確認不足 ' + invalid.length + '件')
  return { total, reasons, invalid, speed: reasons.length ? undefined : { target, timed, over } }
}
