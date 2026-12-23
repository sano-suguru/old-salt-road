import { test } from './turn'
import { writeFile } from 'node:fs/promises'

test('村と林の湧き口、伏流。岸で水をくんで回り込む', async ({ page }, info) => {
  await page.goto('/e2e/frames.ts')
  const shots = await page.evaluate(async () => {
    const { start, step } = await import('../src/game/simulation.ts')
    const { valley518 } = await import('../tests/valleyFixture.ts')
    const { createScene } = await import('../src/view/scene.ts')
    const { at } = await import('../src/world/terrain.ts')
    const { use } = await import('../src/game/items.ts')
    const { waterOption } = await import('../src/ui/interact.ts')
    const c = document.createElement('canvas')
    c.width = 640
    c.height = 360
    const gl = c.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true })!
    const paint = createScene(gl)
    const result: { name: string; png: string }[] = []
    for (const [site, x, y] of [
      ['Dn', 561, 1279.5],
      ['Ds', 561, 1792.5],
      ['An', 439, 384.5],
      ['As', 439, 552.5],
    ] as const) {
      const g = start(valley518(), 518, '従士')
      const p = g.player
      Object.assign(p, at(x - 8, y))
      const render = (name: string, angle: number, k = 16, low = false) => {
        paint(g, { x: p.x, y: p.y, k, angle, low, alpha: 0, reveal: true })
        result.push({ name: site + '-' + name, png: c.toDataURL().split(',')[1]! })
      }
      render('bank', 30)
      const flask = p.items.find((s) => s.item === 'flask')!
      use(g, flask.id)
      for (let tick = 0; tick < 115; tick++) {
        if (tick === 55) {
          waterOption(g)?.start()
          if (!flask.dirty || flask.water !== 2) throw Error('岸で汲めない ' + site)
          render('edge', 30)
          render('near', 210, 24)
        }
        step(g, {
          x: 1,
          y: 0,
          aim: at(x + 16, y),
          run: true,
          push: false,
          attack: false,
          guard: false,
        })
      }
      if (p.x < x + 8 || p.y !== y || waterOption(g)) throw Error('回り込めない ' + site)
      render('far', 120, 20, true)
    }
    return result
  })
  await Promise.all(
    shots.map((s) => writeFile(info.outputPath(s.name + '.png'), Buffer.from(s.png, 'base64'))),
  )
})
