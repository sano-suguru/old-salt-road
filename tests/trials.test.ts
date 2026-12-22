import { expect, it } from 'vitest'
import { assess, type Trial } from '../e2e/trials'
import { places } from '../e2e/places'

// 閾値の境界を検査するための入力。機器の実測結果には加えない。
function sample(machine = '内蔵') {
  const values: Trial[] = []
  for (const [place, [, , crowd]] of Object.entries(places))
    for (const width of [1280, 1920])
      for (const low of [true, false])
        for (let n = 1; n <= 3; n++)
          values.push({
            place,
            width,
            height: (width * 9) / 16,
            low,
            n,
            quick: false,
            build: '試験用',
            machine,
            bytes: 8 * 2 ** 30,
            renderer: '試験用GPU',
            power: 'AC',
            os: '試験用',
            browser: '試験用',
            warm: 15000,
            duration: 90000,
            elapsed: 90003,
            frames: {
              n: 2800,
              mean: 17,
              p95: place === 'siege' ? 75 : low ? 35 : 18,
              p99: 49,
              slow: 1,
            },
            tick: { p95: 1 },
            prepare: { p95: 1 },
            fight: { p95: 1 },
            crowd,
            drawn: crowd,
            errors: [],
            recovered: true,
          })
  return values
}

it('22　72試行のうち機器に対応した品質の30試行でp95を比較する', () => {
  for (const [machine, target] of [
    ['内蔵', 35],
    ['独立', 18],
  ] as const) {
    const runs = sample(machine)
    expect(assess(runs).speed).toEqual({ target, timed: 30, over: [] })
    for (const v of runs) if (v.place === 'town' && v.width === 1920 && v.n === 3) v.frames.p95 = 36
    expect(assess(runs).speed?.over).toEqual([
      'town 1920×1080 ' + (target === 35 ? '軽量' : '通常') + ' 3',
    ])
    runs.find((v) => v.place === 'siege')!.drawn--
    expect(assess(runs).speed).toBeUndefined()
  }
})

it('22　異なる版の混入と重複を検出し、計測漏れや復帰未確認なら保留する', () => {
  const runs = sample()
  const [first, ...rest] = runs
  expect(assess(rest).speed).toBeUndefined()
  expect(() => assess([...runs, first!])).toThrow('重複')
  expect(() => assess([...rest, { ...first!, build: '旧版' }])).toThrow('混在')
  for (const change of [
    { recovered: false },
    { elapsed: 89999 },
    { warm: 1000 },
    { errors: ['描画失敗'] },
    { frames: { ...first!.frames, p95: NaN } },
  ]) {
    expect(assess([...rest, { ...first!, ...change }]).speed).toBeUndefined()
  }
})

it('22　申告だけではソフトウェア描画や短時間の予行を実機として扱わない', () => {
  const runs = sample()
  for (const change of [
    { renderer: 'ANGLE SwiftShader Device' },
    { renderer: 'Mesa llvmpipe' },
    { power: '不明' },
    { bytes: 8 * 2 ** 30 - 1 },
    { machine: '' },
  ])
    expect(assess(runs.map((v) => ({ ...v, ...change }))).speed).toBeUndefined()
  const short = runs
    .filter((v) => v.width === 1280 && v.n === 1)
    .map((v) => Object.assign(v, { quick: true, warm: 1000, duration: 4000, elapsed: 4020 }))
  expect(assess(short)).toMatchObject({ total: 12, reasons: ['短時間の予行'], speed: undefined })
})
