import { fork } from 'node:child_process'
import { availableParallelism } from 'node:os'
import { build } from '../src/world/build.ts'
import { barren, unreached } from '../tests/world-walk.ts'

// 多くの種で、置いた物と敵の所へ歩いて行けるかを確かめる。例: node tools/seeds.ts 1 1000
const [from = 1, to = 1000, part = -1, parts = 1] = process.argv.slice(2).map(Number)
if (part < 0) {
  const n = Math.max(1, availableParallelism() - 1)
  let bad = 0,
    done = 0
  for (let i = 0; i < n; i++) {
    const child = fork(import.meta.filename, [from, to, i, n].map(String))
    child.on('message', (m) => {
      if (typeof m === 'string') {
        bad++
        console.log(m)
      }
      done++
      if (done % 100 === 0) console.log(`${done} 個を確かめ、${bad} 個に違反`)
      if (done === to - from + 1) {
        console.log(`種 ${from}〜${to}: 違反 ${bad} 個`)
        process.exitCode = bad ? 1 : 0
      }
    })
  }
} else
  for (let seed = from + part; seed <= to; seed += parts) {
    const site = build(seed),
      lost = [...site.unfit, ...barren(site), ...unreached(site, ['heartOpen', 'belfrySits'])]
    process.send!(lost.length ? `種 ${seed}: ${lost.join('、')}` : 0)
  }
