import { start } from '../src/game/simulation'
import { compose } from '../src/view/scene'
import { valley518 } from './valleyFixture'

// 描画準備だけを比較するための短い試走。30 Hzの更新やGPU転送は含まない。
// 同じ地図を使い、切り取りが変わって背景を組み直した回数も比較できる。
const g = start(valley518(), 518, '従士')
const route = [
  ['林', 423, 460, 20],
  ['浅瀬', 444, 474, 20],
  ['草地', 1319, 1391, 24],
] as const
const samples = 48
const times = route.map(() => ({
  builds: 0,
  faces: 0,
  first: [] as number[],
  total: [] as number[],
}))
const routeTimes = []
let builds = 0,
  faces = 0
const draw = compose(({ batch, background }) => {
  faces += batch.count + batch.volumes.count
  if (background) {
    builds++
    faces += background.batch.count + background.batch.volumes.count
  }
})
function cpu() {
  const { user, system } = process.threadCpuUsage()
  return (user + system) / 1000
}
for (let lap = -12; lap < samples; lap++) {
  let total = 0
  for (const [i, [, x, y, k]] of route.entries()) {
    const c: import('../src/view/paint').Camera = { x, y, k, angle: 30, alpha: 0, low: false }
    Object.assign(g.player, { x, y })
    builds = faces = 0
    const before = cpu()
    draw(g, c)
    const first = cpu()
    for (let j = 1; j < 10; j++) {
      c.x += 0.03
      g.player.x = c.x
      draw(g, c)
    }
    const elapsed = cpu() - before
    if (lap < 0) continue
    const record = times[i]!
    if (lap && (record.builds !== builds || record.faces !== faces))
      throw Error('同じ入力で組み立てた面数が変わりました ' + route[i]![0])
    record.builds = builds
    record.faces = faces
    record.first.push(first - before)
    record.total.push(elapsed)
    total += elapsed
  }
  if (lap >= 0) routeTimes.push(total)
}

function summary(ms: number[]) {
  const sorted = ms.toSorted((a, b) => a - b)
  const half = sorted.length / 2
  return {
    median: Math.round(50 * (sorted[half - 1]! + sorted[half]!)) / 100,
    p90: Math.round(100 * sorted[Math.ceil(sorted.length * 0.9) - 1]!) / 100,
  }
}
console.log('描画準備のCPU時間（ms）', process.version, '生成版', g.generatorVersion, samples, '周')
for (const [i, record] of times.entries())
  console.log(
    route[i]![0],
    JSON.stringify({
      builds: record.builds,
      faces: record.faces,
      first: summary(record.first),
      ten: summary(record.total),
    }),
  )
console.log('30回', JSON.stringify(summary(routeTimes)))
