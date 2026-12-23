import { expect } from '@playwright/test'
import { test } from './turn'
import { writeFile } from 'node:fs/promises'

test('町と葦原の岸から籠を上げる', async ({ page }, info) => {
  await page.goto('/e2e/frames.ts')
  const result = await page.evaluate(async (quick) => {
    const { valley518 } = await import('../tests/valleyFixture.ts')
    const { start } = await import('../src/game/simulation.ts')
    const { drive, transport } = await import('../src/game/transport.ts')
    const { stack } = await import('../src/game/catalog.ts')
    const { reach, choices } = await import('../src/ui/interact.ts')
    const { compose } = await import('../src/view/scene.ts')
    const { pipeline } = await import('../src/view/pipeline.ts')
    const { monitor, album } = await import('./frames.ts')
    const g = start(valley518(), 518, '工兵'),
      p = g.player
    const canvas = document.createElement('canvas')
    canvas.width = 1280
    canvas.height = 720
    const gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true })!
    const lens = monitor(gl),
      render = pipeline(gl),
      shots = album()
    const counts: number[] = []
    const draw = compose((frame) => {
      counts.push(frame.batch.count)
      render(frame)
    })
    p.items.push(stack('grain', 'grain', 5, g.time))
    const traps = g.props.filter((b) => b.kind === 'fish').toSorted((a, b) => a.x - b.x)
    function use(i: number, name: string) {
      const b = traps[i]!
      Object.assign(p, { x: b.x, y: b.y - 1.29, angle: 1.54 })
      const t = reach(g).find((item) => item === b)
      if (!t) throw Error('手が届かない' + b.x)
      const act = choices(g, t, () => {}).find((a) => a.name.includes(name))
      if (!act) throw Error(name + ' ' + b.x + ' ' + g.notice)
      act.start()
    }
    g.time -= 4 * 3600
    for (const i of [1, 4, 5]) use(i, '一粒')
    g.time += 4 * 3600
    use(5, '二尾')
    for (const i of [0, 3]) use(i, '一粒')
    if (p.items.find((s) => s.item === 'fish')?.count !== 2) throw Error(g.notice)
    for (const x of [1561, 2551]) {
      Object.assign(p, { x: x - 2, y: 1611.71, angle: 1.54 })
      for (const k of quick ? [24] : [32, 24, 20])
        for (const angle of quick ? [30, 120, 210] : [30, 120, 210, 300]) {
          const name = x + '-' + k + '-' + angle
          const focus = traps[x === 1561 ? 0 : 3]!
          draw(g, { x, y: 1613.5, k, angle, alpha: 0, reveal: true, low: x === 2551, focus })
          if (x === 1561 && k === 24 && (angle === 120 || angle === 210)) {
            shots.record(name, gl, lens())
            Object.assign(p, { x: 1563 })
            draw(g, {
              x,
              y: 1613.5,
              k,
              angle,
              alpha: 0,
              reveal: true,
              low: false,
              focus: traps[1]!,
            })
            shots.record('east-' + angle, gl, lens())
            p.x = 1559
            continue
          }
          shots.record(name, gl, lens())
        }
    }
    const boat = g.props.find((b) => b.kind === 'boat' && b.x > 2500)!
    Object.assign(p, { x: boat.x, y: boat.y - 1 })
    Object.assign(boat, { stage: 1, hp: 60 })
    transport(g, boat)
      .find((a) => a.name === '舟に乗る')!
      .start()
    if (p.ride !== boat.id) throw Error(g.notice)
    for (let t = 1; t <= 160; t++) {
      g.tick++
      drive(g, 1, 0, false)
      if (t === 90 || t === 130) {
        draw(g, { x: 2551, y: 1613.5, k: 24, angle: 30, alpha: 0, reveal: true, low: true })
        shots.record('boat-' + t, gl, lens())
      }
    }
    return {
      pairs: shots.pairs,
      counts,
      states: traps.map((t) => [t.x, t.y, t.ready]),
      hp: boat.hp,
      x: p.x,
    }
  }, !!process.env.OSR_QUICK)
  expect(result.hp).toBe(60)
  expect(result.x).toBeCloseTo(2556)
  expect(result.states.length).toBe(6)
  console.log(result.counts, result.states)
  await Promise.all(
    result.pairs.map(({ name, outer }) =>
      writeFile(info.outputPath(name + '.png'), Buffer.from(outer, 'base64')),
    ),
  )
})
