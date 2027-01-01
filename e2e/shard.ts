import type { FullConfig, Reporter, Suite, TestRun } from '@playwright/test/reporter'

// CI での1件あたりの秒数。画面を共有するテストは軽く、毎回ブラウザを起動する試遊は重い。
const seconds: Record<string, number> = {
  'playtest.e2e.ts': 65,
  'fate.e2e.ts': 23,
  'start.e2e.ts': 13,
  'loading.e2e.ts': 10,
  'panels.e2e.ts': 1.5,
  'light.e2e.ts': 0.3,
  'clutter.e2e.ts': 0.2,
  'reflection.e2e.ts': 0.2,
}

type File = { name: string; tests: number }

export function divide(files: File[], count: number) {
  const groups = Array.from({ length: count }, () => ({ time: 0, files: [] as string[] }))
  const times = files.map(({ name, tests }) => ({ name, time: (seconds[name] ?? 18) * tests }))
  // 同じ画面を引き継ぐテストは分けず、時間のかかるファイルから順に割り当てる。
  for (const { name, time } of times.toSorted((a, b) => b.time - a.time)) {
    const group = groups.reduce((a, b) => (a.time <= b.time ? a : b))
    group.files.push(name)
    group.time += time
  }
  return groups.map((g) => g.files)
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
    const files = suite.suites.flatMap((project) => project.suites)
    const groups = divide(
      files.map((f) => ({ name: f.title, tests: f.allTests().length })),
      total,
    )
    testRun.skipSharding()
    for (const file of files) if (!groups[current - 1]!.includes(file.title)) testRun.exclude(file)
  }
}
