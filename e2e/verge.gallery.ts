import { expect } from '@playwright/test'
import { test } from './turn'
import { writeFile } from 'node:fs/promises'

test('アルブルック村と町の道端の人数、荷車の両脇を通る足音', async ({ page }, info) => {
  await page.goto('/e2e/frames.ts')
  const result = await page.evaluate(async () => {
    const { generate } = await import('../src/world/land.ts')
    const { start, step } = await import('../tests/journey.ts')
    const { distance } = await import('../src/game/model.ts')
    const { createScene } = await import('../src/view/scene.ts')
    const { blocked } = await import('../src/world/space.ts')
    const canvas = document.createElement('canvas')
    canvas.width = 640
    canvas.height = 360
    const gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true })!
    const draw = createScene(gl)
    const land = generate(518)
    const photos = []
    const reports = []
    const g = start(structuredClone(land), 518, '従士')
    for (const key of ['DA-1', 'DA-2', 'AB-1', 'BE-4', 'DE-1', 'DE-4', 'DE-8', 'EF-1', 'CF-1']) {
      const mark = land.props.find((q) => q.id === 'road-' + key + '-trace')!
      const angle = mark.angle! + (key === 'DE-8' ? Math.PI : 0)
      const x = mark.x - Math.cos(angle) * 7,
        y = mark.y - Math.sin(angle) * 7
      Object.assign(g.player, { x, y, angle })
      if (blocked(g, g.player)) throw Error(mark.id)
      draw(g, { x: mark.x, y: mark.y, k: 24, angle: 30, low: false, alpha: 0, reveal: true })
      photos.push({ name: key, image: canvas.toDataURL().split(',')[1]! })
    }
    // 以前は最寄りの道から約98 m離れた草原に、村の死者が一体いた。
    Object.assign(g.player, { x: 310.14, y: 1508.83, angle: Math.PI })
    draw(g, { x: 304.14, y: 1508.83, k: 24, angle: 30, low: false, alpha: 0, reveal: true })
    photos.push({ name: 'west', image: canvas.toDataURL().split(',')[1]! })
    // ローデンの町の西。荷車前の同じ40 mを、走る場合と反対の路肩で歩く場合で比べる。
    const mark = land.props.find((q) => q.id === 'road-DE-8-trace')!
    for (const run of [false, true]) {
      const world = start(structuredClone(land), 518, '従士')
      const p = world.player
      const path = run ? 'rush' : 'walk'
      Object.assign(p, { x: mark.x + 20, y: mark.y - (run ? 0 : 2), angle: Math.PI })
      const aim = { x: mark.x - 20, y: p.y, floor: 0 }
      const near = world.actors.filter((a) => distance(mark, a) < 18)
      const alerted = new Set<string>()
      let atMark = false
      while (p.hp && world.tick < 640 && p.x > aim.x + 0.15) {
        step(world, { x: -1, y: 0, run, attack: false, guard: false, push: false, aim })
        for (const a of near) if (a.search) alerted.add(a.id)
        if (!atMark && p.x <= mark.x) {
          atMark = true
          for (const angle of [30, 120]) {
            draw(world, {
              x: p.x,
              y: p.y,
              k: 24,
              angle,
              low: angle === 120,
              alpha: 0,
              reveal: true,
            })
            photos.push({ name: path + angle, image: canvas.toDataURL().split(',')[1]! })
          }
        }
      }
      reports.push({
        path,
        tick: world.tick,
        walked: mark.x + 20 - p.x,
        hp: p.hp,
        alerted: [...alerted],
      })
    }
    return { photos, reports }
  })
  const { photos, reports } = result
  await Promise.all(
    photos.map(({ name, image }) =>
      writeFile(info.outputPath(name + '.png'), Buffer.from(image, 'base64')),
    ),
  )
  console.log(reports)
  expect(photos).toHaveLength(14)
  for (const report of reports) {
    expect(report.hp).toBe(100)
    expect(report.walked).toBeCloseTo(40, 0)
  }
  // 昼は、路肩を歩いて抜けるかぎり誰にも気づかれない。走れば足音で振り向く。
  expect(reports[0]!.alerted).toHaveLength(0)
  expect(reports[1]!.alerted).toHaveLength(3)
})
