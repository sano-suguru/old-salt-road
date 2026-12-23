import { start, step } from '../src/game/simulation'
import { compose } from '../src/view/scene'
import { valley518 } from './valleyFixture'

// 地上の巻き上げ場が見えている間を固定歩幅の4秒で通る。
// 描画のCPU時間を120回分まとめる。AI、描画先への転送とGPUは計測に含めない。
const time = () => {
  const q = process.threadCpuUsage()
  return q.user + q.system
}
let faces = 0,
  builds = 0
const draw = compose(({ batch, background }) => {
  faces += batch.count + batch.volumes.count
  if (background) {
    builds++
    faces += background.batch.count + background.batch.volumes.count
  }
})
export function lap(mine = true) {
  const g = start(valley518(), 518, '工兵')
  const p = g.player
  Object.assign(p, mine ? { x: 2499, y: 510.5 } : { x: 432.5, y: 417.5 })
  const angle = mine ? 210 : 300
  const x = mine ? 1 : 0,
    y = mine ? 0 : -1
  let elapsed = 0
  draw(g, { x: p.x, y: p.y, k: 24, low: true, angle, alpha: 0 })
  builds = faces = 0
  for (let tick = 0; tick < 120; tick++) {
    step(g, {
      x,
      y,
      aim: { ...p, x: p.x + x, y: p.y + y },
      run: false,
      attack: false,
      push: false,
      guard: false,
    })
    const camera = { x: p.x, y: p.y, k: 24, low: true, angle, alpha: 0 }
    const before = time()
    draw(g, camera)
    elapsed += time() - before
  }
  return {
    ms: elapsed / 1000,
    scene: { builds, faces, x: p.x, y: p.y, tick: g.tick, props: g.props.length },
  }
}
if (import.meta.main) {
  for (const mine of [true, false]) {
    const warm = lap(mine)
    const values = []
    for (let i = -1; i < 10; i++) {
      const { ms, scene } = lap(mine)
      if (JSON.stringify(scene) !== JSON.stringify(warm.scene))
        throw Error('歩行結果または面数が違う')
      if (i >= 0) values.push(ms)
    }
    const ordered = values.toSorted((a, b) => a - b)
    console.log(
      mine ? '坑口' : '川岸',
      JSON.stringify({ scene: warm.scene, median: (ordered[4]! + ordered[5]!) / 2, values }),
    )
  }
}
