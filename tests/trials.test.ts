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
            levels: low ? [0, 0, 0, 2800] : [2800, 0, 0, 0],
            tick: { p95: 1 },
            prepare: { p95: 1 },
            fight: { p95: 1 },
            crowd,
            drawn: crowd,
            missing: [],
            beasts:
              place === 'fort'
                ? ['m1', 'm2']
                : place === 'town' || place === 'woods'
                  ? ['m1', 'm2', 'm3']
                  : [],
            actions: { warn: 50, dive: 5, hunt: 7, feast: 51 },
            fish: 2,
            shown: {
              rain: place === 'town' ? 2800 : 0,
              leastRain: place === 'town' ? 120 : 0,
              cart: place === 'town' ? 2800 : 0,
              fire: place === 'chapel' || place === 'siege' ? 2800 : 0,
              open: place === 'fort' ? 1400 : 0,
              closed: place === 'fort' ? 1400 : 0,
              switches: place === 'fort' ? 59 : 0,
              broken: place === 'siege' ? 180 : 0,
            },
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

it('22A　数だけが揃っていても、炎や雨、車、門と屋根の切替が欠ければ保留する', () => {
  for (const [place, key, value] of [
    ['town', 'rain', 2799],
    ['town', 'cart', 2799],
    ['town', 'leastRain', 0],
    ['fort', 'switches', 1],
    ['fort', 'open', 1399],
    ['chapel', 'fire', 2799],
    ['siege', 'broken', 1],
  ] as const) {
    const runs = sample()
    const v = runs.find((r) => r.place === place)!
    v.shown![key] = value
    expect(assess(runs).invalid).toEqual([place + ' 1280×720 軽量 1'])
  }
  const runs = sample()
  const v = runs.find((r) => r.place === 'town')!
  v.missing = ['m2']
  expect(assess(runs).speed).toBeUndefined()
  v.missing = []
  v.drawn = v.crowd = 59
  expect(assess(runs).speed).toBeUndefined()
  v.drawn = v.crowd = 60
  delete v.shown
  expect(assess(runs).speed).toBeUndefined()
})

it('22A　予熱後に魚を食べず、追跡や降下が起きなかった回を除外する', () => {
  const runs = sample()
  const forest = runs.find((r) => r.place === 'woods')!
  const fort = runs.find((r) => r.place === 'fort')!
  forest.actions!.hunt = 0
  fort.actions!.dive = 0
  expect(assess(runs).invalid).toHaveLength(2)
  forest.actions!.hunt = 1
  forest.fish = 3
  fort.actions!.dive = 10
  expect(assess(runs).invalid).toEqual(['woods 1280×720 軽量 1'])
  forest.fish = 2
  forest.beasts = ['m1', 'm1', 'm2']
  expect(assess(runs).speed).toBeUndefined()
})

it('22　手動軽量と通常選択後の自動低減を分けて、最終段が続いた回を数える', () => {
  const values = sample('独立')
  const normal = values.filter((v) => !v.low)
  normal[0]!.levels = [0, 0, 0, 2800]
  normal[1]!.levels = [200, 2000, 600, 0]
  expect(assess(values)).toMatchObject({
    speed: { timed: 30, over: [] },
    normal: { trials: 36, reduced: 2, lastOnly: 1, frames: 100800, full: 95400 },
  })
  for (const v of normal) v.levels = [0, 0, 0, 2800]
  expect(assess(values)).toMatchObject({
    speed: undefined,
    normal: { trials: 36, reduced: 36, lastOnly: 36, frames: 100800, full: 0 },
  })
  normal.find((v) => v.place === 'siege')!.levels = [2800, 0, 0, 0]
  expect(assess(values).speed).toBeUndefined()
  for (const v of values) v.machine = '内蔵'
  expect(assess(values).speed).toEqual({ target: 35, timed: 30, over: [] })
})

it('22　記録なし、段階の数え違い、手動軽量への通常の混入を検出する', () => {
  const runs = sample()
  const trial = runs[0]!
  delete trial.levels
  const id = trial.place + ' 1280×720 軽量 1'
  expect(assess(runs).invalid).toEqual([id])
  for (const levels of [
    [2800],
    [0, 0, 0, 2799],
    [1, 0, 0, 2799],
    [0, -1, 1, 2800],
    [-0.2, 0.2, 0, 2800],
  ]) {
    trial.levels = levels
    expect(assess(runs).invalid).toEqual([id])
  }
})
