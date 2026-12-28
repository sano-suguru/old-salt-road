import { fork } from 'node:child_process'
import { availableParallelism } from 'node:os'
import { build } from '../src/world/build.ts'
import type { Site } from '../src/world/site.ts'
import { barren, unreached } from '../tests/world-walk.ts'
import { usage } from './usage.ts'

usage(`node tools/seeds.ts [初めの種] [終わりの種]
例: node tools/seeds.ts 1 1000
置いた物と敵の所へ、歩いて行けるかを確かめる。`)

type Result = { seed: number; swap: string[]; lost: string[] }

// 多くの種で、置いた物と敵の所へ歩いて行けるかを確かめる。
// ゲームが確かめてある種に替える物(差し替え)と、替わらずに残る物(違反)を分けて数える。
const [from = 1, to = 1000, part = -1, parts = 1] = process.argv.slice(2).map(Number)
if (part < 0) {
  const n = Math.max(1, availableParallelism() - 1),
    total = to - from + 1
  let swaps = 0,
    bad = 0,
    done = 0
  for (let i = 0; i < n; i++) {
    const child = fork(import.meta.filename, [from, to, i, n].map(String))
    child.on('message', (m) => {
      if (typeof m !== 'string') return
      const { seed, swap, lost }: Result = JSON.parse(m)
      done++
      if (swap.length) {
        swaps++
        console.log(`種 ${seed} は差し替え: ${swap.join('、')}`)
      } else if (lost.length) {
        bad++
        console.log(`種 ${seed} に違反: ${lost.join('、')}`)
      }
      if (done % 50 === 0) console.log(`${done} 個を確かめ、違反 ${bad} 個、差し替え ${swaps} 個`)
    })
    child.on('exit', (code) => {
      if (code) process.exitCode = 1
    })
  }
  process.on('beforeExit', () => {
    console.log(
      `種 ${from}〜${to}: ${done}/${total} 個を確かめ、違反 ${bad} 個、差し替え ${swaps} 個`,
    )
    if (bad || done < total) process.exitCode = 1
    process.exit()
  })
} else
  for (let seed = from + part; seed <= to; seed += parts) {
    const r: Result = { seed, swap: [], lost: [] }
    let site: Site | undefined
    try {
      site = build(seed)
      r.swap.push(...site.unfit)
    } catch (e) {
      r.swap.push(String(e))
    }
    if (site && !r.swap.length)
      r.lost.push(...barren(site), ...unreached(site, ['heartOpen', 'knellSits']))
    process.send!(JSON.stringify(r))
  }
