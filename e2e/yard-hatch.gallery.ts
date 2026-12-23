import { test } from './turn'
import { expect } from '@playwright/test'
import { writeFile } from 'node:fs/promises'

test('搬入口の階段と内角で四方向三倍率、手前の木製ドアと石壁に人物が埋まらない', async ({
  page,
}, info) => {
  await page.goto('/e2e/frames.ts')
  const views = await page.evaluate(async () => {
    const { valley518 } = await import('../tests/valleyFixture.ts')
    const { start, step } = await import('../src/game/simulation.ts')
    const { projection } = await import('../src/view/projection.ts')
    const { pipeline } = await import('../src/view/pipeline.ts')
    const { compose } = await import('../src/view/scene.ts')
    const { readPixels } = await import('./frames.ts')
    const g = start(valley518(), 518, '従士')
    const b = g.props.find((s) => s.id === 'D-yard')!
    const p = g.player
    const canvas = document.createElement('canvas')
    canvas.width = 640
    canvas.height = 360
    const gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true })!
    const render = pipeline(gl)
    const sheet = document.createElement('canvas')
    sheet.width = 4 * 144
    sheet.height = 3 * 120
    const ctx = sheet.getContext('2d')!
    const photos = []
    const counts: number[][] = []
    let column = 0,
      row = 0
    const draw = compose((frame) => {
      const { batch, camera } = frame
      // 透過シルエットを除き、同じ断面・背景から人物本体のみを抜いた差を測る。
      const bare = { ...frame, outline: false }
      render(bare)
      ctx.drawImage(canvas, 248, 110, 144, 120, column * 144, row * 120, 144, 120)
      const full = readPixels(gl, 640, 360)
      const { volumes } = batch
      const n = volumes.count
      volumes.count = frame.hero[1]
      render({ ...bare, background: undefined })
      volumes.count = n
      const ground = readPixels(gl, 640, 360)
      let head = 0,
        body = 0,
        legs = 0
      for (let i = 0; i < full.length; i++) {
        if (full[i] === ground[i]) continue
        const y = (Math.floor(i / 640) - 180) / camera.k
        if (y >= 1.15) head++
        else if (y >= 0.57) body++
        else legs++
      }
      counts.push([camera.angle, camera.k, head, body, legs])
    })
    for (const where of ['stride', 'stairs', 'left', 'right', 'back']) {
      Object.assign(p, { x: b.x, y: b.y, floor: b.floor })
      const v =
        where === 'stairs'
          ? { x: 0, y: 0 }
          : where === 'stride'
            ? projection(30, 24).unproject(1, 0, 0)
            : { x: where === 'right' ? 1 : -1, y: where === 'back' ? -1 : 1 }
      for (let i = 0; i < 24; i++)
        step(g, {
          ...v,
          run: true,
          guard: false,
          attack: false,
          push: false,
          aim: { ...p, x: p.x - 1 },
        })
      if (p.moving) throw Error(where + 'に停止していない')
      counts.length = 0
      row = 0
      for (const k of [20, 24, 32]) {
        column = 0
        for (const angle of [30, 120, 210, 300]) {
          draw(g, { x: p.x, y: p.y, k, angle, alpha: 0, reveal: true, low: false })
          column++
        }
        row++
      }
      photos.push({
        where,
        results: counts.slice(),
        x: p.x,
        y: p.y,
        png: sheet.toDataURL().split(',')[1]!,
      })
    }
    return photos
  })
  await Promise.all(
    views.map(({ where, png }) =>
      writeFile(info.outputPath(where + '.png'), Buffer.from(png, 'base64')),
    ),
  )
  for (const { where, results, x, y } of views) {
    console.log(where, x, y, JSON.stringify(results))
    expect.soft(results).toHaveLength(12)
    for (const [angle, k, head, body] of results)
      expect
        .soft(Math.min(head!, body!) / k! ** 2, [where, angle, k].join('/'))
        .toBeGreaterThan(0.012)
  }
})
