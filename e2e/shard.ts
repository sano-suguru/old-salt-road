import { relative } from 'node:path'
import type { FullConfig, Reporter, Suite } from '@playwright/test/reporter'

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

export function divide(files: string[], count: number) {
  const times = new Map<string, number>()
  for (const file of files) times.set(file, (times.get(file) ?? 0) + (seconds[file] ?? 18))
  const groups = Array.from({ length: count }, () => ({ time: 0, files: [] as string[] }))
  // 同じ画面を引き継ぐテストは分けず、時間のかかるファイルから順に割り当てる。
  for (const [file, time] of [...times].toSorted((a, b) => b[1] - a[1])) {
    const group = groups.reduce((a, b) => (a.time <= b.time ? a : b))
    group.files.push(file)
    group.time += time
  }
  return groups.map((g) => g.files)
}

export default class Shard implements Reporter {
  onBegin(config: FullConfig, suite: Suite) {
    const [index, count] = process.env.SHARD!.split('/').map(Number)
    const files = suite.allTests().map((t) => relative(config.rootDir, t.location.file))
    console.log(divide(files, count!)[index! - 1]!.join('\n'))
  }
}
