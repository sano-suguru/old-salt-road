import type { FullConfig, Reporter, Suite, TestRun } from '@playwright/test/reporter'

// CI での1件あたりの秒数。画面を共有するテストは軽く、毎回ブラウザを起動する試遊は重い。
const seconds: Record<string, number> = {
  'playtest.e2e.ts': 48,
  'boardwalk.e2e.ts': 27,
  'tower.e2e.ts': 27,
  'fate.e2e.ts': 25,
  'broken.e2e.ts': 22,
  // FFmpeg を入れる時間を含む。
  'director.e2e.ts': 22,
  'save.e2e.ts': 21,
  'steady.e2e.ts': 21,
  'photos.e2e.ts': 11,
  'loading.e2e.ts': 10,
  'panels.e2e.ts': 1.2,
  'light.e2e.ts': 0.3,
  'clock.e2e.ts': 0.2,
  'clutter.e2e.ts': 0.2,
  'reflection.e2e.ts': 0.2,
}

type Unit = { file: string; tests: number }

export function divide<T extends Unit>(units: readonly T[], count: number) {
  const groups = Array.from({ length: count }, () => ({ time: 0, units: [] as T[] }))
  const times = units.map((unit) => ({ unit, time: (seconds[unit.file] ?? 18) * unit.tests }))
  // 時間のかかる物から順に、空いている組へ割り当てる。
  for (const { unit, time } of times.toSorted((a, b) => b.time - a.time)) {
    const group = groups.reduce((a, b) => (a.time <= b.time ? a : b))
    group.units.push(unit)
    group.time += time
  }
  return groups.map((g) => g.units)
}

export default class Shard implements Reporter {
  async preprocess({
    config,
    suite,
    testRun,
  }: {
    config: FullConfig
    suite: Suite
    testRun: TestRun
  }) {
    if (!config.shard) return
    const { current, total } = config.shard
    // 前のテストの画面を引き継ぐファイルは分けない。parallel と書いたファイルだけ、1件ずつ割り当てる。
    const units = suite.suites
      .flatMap((project) => project.suites)
      .flatMap((file) => {
        const all = file.allTests()
        if (testRun.mode(file) !== 'parallel')
          return [{ file: file.title, tests: all.length, parts: all }]
        return all.map((test) => ({ file: file.title, tests: 1, parts: [test] }))
      })
    const mine = new Set(divide(units, total)[current - 1])
    testRun.skipSharding()
    for (const unit of units)
      if (!mine.has(unit)) for (const test of unit.parts) testRun.exclude(test)
  }
}
