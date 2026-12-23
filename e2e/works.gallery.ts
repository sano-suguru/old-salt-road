import { expect } from '@playwright/test'
import { test } from './turn'
import { writeFile } from 'node:fs/promises'

test('六地域の設備と織機で手を動かし、稼働音と受取を記録する', async ({ page }, info) => {
  await page.goto('/e2e/frames.ts')
  const list = await page.evaluate(async () => {
    const { valley518 } = await import('../tests/valleyFixture.ts')
    const { workshop, jobs } = await import('./works.ts')
    const { createScene } = await import('../src/view/scene.ts')
    const { readPixels } = await import('./frames.ts')
    const land = valley518()
    const canvas = document.createElement('canvas')
    canvas.width = 640
    canvas.height = 360
    const gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true })!
    const draw = createScene(gl)
    function diff(a: Uint32Array, after: Uint32Array) {
      let changes = 0
      for (let x = 264; x < 376; x++)
        for (let y = 149; y < 241; y++) {
          if (a[y * canvas.width + x] !== after[y * canvas.width + x]) changes++
        }
      return changes
    }
    return jobs.map((job) => {
      const w = workshop(land, job)
      const { g, b, duration } = w
      const images: string[] = []
      const capture = () => {
        draw(g, { x: b.x, y: b.y, angle: 30, k: 24, alpha: 0, reveal: true, low: true })
        images.push(canvas.toDataURL().split(',')[1]!)
        return readPixels(gl, 640, 360)
      }
      const first = capture()
      w.start()
      w.advance(Math.floor(duration * 0.47))
      const middle = capture()
      w.advance(duration)
      const last = capture()
      return {
        key: job[0],
        finished: w.finish(),
        images,
        a: diff(first, middle),
        b: diff(middle, last),
        heard: w.heard.length,
        first: w.heard[0],
      }
    })
  })
  for (const { key, images, a, b, heard, first } of list) {
    console.log(key, a, b, heard, first)
    // oxlint-disable-next-line no-await-in-loop
    await Promise.all(
      images.map((png, i) =>
        writeFile(info.outputPath(key + i + '.png'), Buffer.from(png, 'base64')),
      ),
    )
  }
  for (const { key, a, b, heard, finished } of list) {
    expect(finished, key).toBe(true)
    expect(heard, key).toBeGreaterThan(0)
    expect(a, key).toBeGreaterThan(8)
    expect(b, key).toBeGreaterThan(8)
  }
})

test('砦の外壁と徒歩の迂回路、開門後の荷車を四方から見る', async ({ page }, info) => {
  await page.goto('/e2e/frames.ts')
  const photos = await page.evaluate(async () => {
    const { valley518 } = await import('../tests/valleyFixture.ts')
    const { workshop, jobs } = await import('./works.ts')
    const { canvas, draw } = await import('./observe.ts')
    const { at } = await import('../src/world/terrain.ts')
    const { move, relocate } = await import('../src/world/space.ts')
    const { transport, drive } = await import('../src/game/transport.ts')
    const land = valley518()
    const w = workshop(land, jobs[1])
    const { g } = w,
      p = g.player
    const frames: Record<string, string> = {}
    function show(name: string, k = 16, angle = 30) {
      draw(g, { x: p.x, y: p.y, angle, k, alpha: 0, reveal: true, low: angle === 210 })
      frames[name] = canvas.toDataURL().split(',')[1]!
    }
    function walk(x: number, y: number) {
      move(g, p, x - p.x, y - p.y)
      if (Math.hypot(p.x - x, p.y - y) > 0.01) throw Error('迂回できない ' + [p.x, p.y])
    }
    Object.assign(p, at(1480, 405))
    show('south')
    g.actors = land.actors
    show('fort', 24)
    g.actors = []
    walk(1480, 410)
    walk(1487.8, 410)
    walk(1487.8, 400)
    show('gap', 24)
    walk(1487.8, 392.6)
    walk(1480, 392.6)
    walk(1480, 398.1)
    w.start()
    w.advance(90)
    show('latch', 24, 210)
    w.advance(180)
    if (!w.finish()) throw Error('閂')
    const cart = g.props.find((b) => b.kind === 'cart')!
    relocate(g, cart, at(1480, 404))
    const { stack } = await import('../src/game/catalog.ts')
    Object.assign(cart, { stage: 1, hp: 60, items: [stack('supply', 'plank', 2)] })
    p.items = []
    walk(1480, 405.25)
    transport(g, cart)[0]!.start()
    for (let i = 0; i < 73; i++) drive(g, 0, -1, false)
    for (const angle of [30, 120, 210, 300]) show('cart' + angle, 24, angle)
    if (Math.abs(cart.y - 400) > 0.03) throw Error('門に荷車が入れない')
    return frames
  })
  await Promise.all(
    Object.entries(photos).map(([name, png]) =>
      writeFile(info.outputPath(name + '.png'), Buffer.from(png, 'base64')),
    ),
  )
  expect(Object.keys(photos)).toHaveLength(8)
})

test('家具の間取りを正面の戸から歩いて見比べる', async ({ page }, info) => {
  await page.goto('/e2e/frames.ts')
  const photos = await page.evaluate(async () => {
    const { valley518 } = await import('../tests/valleyFixture.ts')
    const { start, door } = await import('../src/game/simulation.ts')
    const { canvas, draw } = await import('./observe.ts')
    const { move, inside } = await import('../src/world/space.ts')
    const g = start(valley518(), 518, '従士')
    const p = g.player
    g.actors = []
    const frames: Record<string, string> = {}
    for (const id of ['D-h2', 'D-h12', 'D-h16', 'B-h2', 'B-h7', 'C-h11', 'E-h24', 'F-h10']) {
      const h = g.houses.find((house) => house.id === id)!
      const front = g.props.find((b) => b.house === id && b.kind === 'door' && !b.barred)!
      const side = Math.sign(front.y - h.y)
      Object.assign(p, { x: h.x, y: front.y + side })
      if (front.hp && !front.open) door(g, front)
      move(g, p, 0, h.y - p.y)
      if (inside(g, p) !== h || Math.abs(p.y - h.y) > 0.01) throw Error('入れない ' + id)
      draw(g, {
        x: p.x,
        y: p.y,
        angle: side > 0 ? 30 : 210,
        k: 24,
        alpha: 0,
        reveal: true,
        low: false,
      })
      frames[id] = canvas.toDataURL().split(',')[1]!
    }
    return frames
  })
  await Promise.all(
    Object.entries(photos).map(([name, png]) =>
      writeFile(info.outputPath(name + '.png'), Buffer.from(png, 'base64')),
    ),
  )
  expect(Object.keys(photos)).toHaveLength(8)
})
