import { expect } from '@playwright/test'
import { test } from './turn'
import { writeFile } from 'node:fs/promises'

test('収納と建具を四方から見て元に戻る', async ({ page }, info) => {
  await page.goto('/e2e/frames.ts')
  const quick = process.env.OSR_DETAIL ?? ''
  const photos = await page.evaluate(async (focus) => {
    const { valley518 } = await import('../tests/valleyFixture.ts')
    const { start } = await import('../tests/journey.ts')
    const { compose } = await import('../src/view/scene.ts')
    const { pipeline } = await import('../src/view/pipeline.ts')
    const { readPixels, monitor } = await import('./frames.ts')
    const { stack } = await import('../src/game/catalog.ts')
    const canvas = document.createElement('canvas')
    canvas.width = 640
    canvas.height = 360
    const gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true })!
    const render = pipeline(gl),
      internal = monitor(gl)
    let faces = 0
    const draw = compose((frame) => {
      faces = 0
      for (const layer of [frame.batch, frame.background?.batch])
        faces += layer ? layer.count + layer.volumes.count : 0
      render(frame)
    })
    const g = start(valley518(), 518, '従士')
    const frames = []
    const p = g.player
    g.time = 14 * 3600
    const room = g.houses.find((h) => h.name === '納屋' && h.id.startsWith('D-'))!
    const row = g.props.find((b) => b.name === '荷樽の列')!
    const post = g.props.find((b) => b.name === '梁受けの柱')!
    const cross = g.props.find((b) => b.kind === 'grave')!
    const door = g.props.find((b) => b.kind === 'door' && b.house === room.id)!
    const side = Math.sign(door.y - room.y)
    const wheel = { ...stack('spare', 'wheel'), slot: 'hand' as const }
    for (const [name, at, dx, dy] of [
      ['casks', row, 3, 2.4],
      ['post', post, 1.5, 1.5],
      ['stones', cross, 1.5, 0],
      ['door', door, 0, side * 1.34],
      ['barn', room, 0, 0],
    ] as const) {
      if (focus && !focus.includes(name)) continue
      Object.assign(p, { x: at.x + dx, y: at.y + dy, floor: at.floor })
      if (name === 'barn') {
        door.open = true
        p.items = [...p.items.filter((q) => !q.slot), wheel]
      }
      for (const k of focus ? [24] : [20, 24, 32]) {
        let first: Uint32Array | undefined
        for (const angle of [30, 120, 210, 300, 30]) {
          draw(g, { x: p.x, y: p.y, k, angle, alpha: 0, reveal: true, low: true })
          const pixels = readPixels(gl, 640, 360)
          const source = internal()
          if (source.some((v, i) => v !== pixels[i])) throw Error('転送 ' + name + k + ' ' + angle)
          if (angle === 30 && first) {
            if (first.some((v, i) => v !== pixels[i])) throw Error(name + k)
            continue
          }
          first ??= pixels
          frames.push({
            id: name + '-' + k + '-' + angle,
            faces,
            png: canvas.toDataURL().split(',')[1]!,
          })
        }
      }
    }
    return frames
  }, quick)
  if (!quick) expect(photos).toHaveLength(60)
  expect(photos.length).toBeGreaterThan(0)
  await Promise.all(
    photos.map(({ id, png, faces }) => {
      if (id.endsWith('-24-30')) console.log(id, faces)
      return writeFile(info.outputPath(id + '.png'), Buffer.from(png, 'base64'))
    }),
  )
})

test('一枚の配列に収まらない数の断面も描き分け、並べる順番で絵が変わらない', async ({
  page,
}, info) => {
  await page.goto('/e2e/frames.ts')
  const result = await page.evaluate(async () => {
    const { projection } = await import('../src/view/projection.ts')
    const { pipeline } = await import('../src/view/pipeline.ts')
    const { Paint } = await import('../src/view/paint.ts')
    const { carve, imprint } = await import('../src/view/sections.ts')
    const { readPixels } = await import('./frames.ts')
    const { still } = await import('./still.ts')
    const canvas = document.createElement('canvas')
    canvas.width = 640
    canvas.height = 360
    const gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true })!
    const draw = pipeline(gl)
    const bg = new Paint(),
      batch = new Paint()
    const lens = projection(30, 24)
    const c = { x: 0, y: 0, angle: 30, k: 24, alpha: 0, reveal: true, low: false }
    // 中央に穴のある大きな箱。色で互いを見分ける。
    const count = 24
    const models = Array.from({ length: count }, (_, i) => {
      const color = [1, 3, 9].reduce(
        (rgb, d) => rgb * 256 + 0x40 + (Math.floor(i / d) % 3) * 0x50,
        0,
      )
      return carve(56, 56, 30, (x, y) =>
        Math.max(Math.abs(x - 27.5), Math.abs(y - 27.5)) < 9 ? 0 : color,
      )
    })
    const positions = models.map((_, i) =>
      lens.unproject(((i % 6) - 2.5) * 100, (Math.floor(i / 6) - 1.5) * 84, 0),
    )
    const views: Uint32Array[] = []
    for (const step of [1, 7]) {
      batch.start(c, 0)
      bg.start(c, 0)
      bg.ground(0, 0, -0.1, 180, 180, 0x575d66)
      for (let n = 0; n < count; n++) {
        const i = (n * step) % count
        imprint(batch, models[i]!, positions[i]!.x, positions[i]!.y, 0)
      }
      draw(still(batch, c, bg))
      views.push(readPixels(gl, 640, 360))
    }
    const colors = new Set(
      positions.map((p) => {
        const { x, y } = lens.project(p.x, p.y + 1.4, 1.875)
        return views[0]![320 + Math.floor(x) + (179 - Math.floor(y)) * 640]!
      }),
    )
    return {
      colors: colors.size,
      changed: views[0]!.filter((v, i) => v !== views[1]![i]).length,
      png: canvas.toDataURL().split(',')[1]!,
    }
  })
  await writeFile(info.outputPath('tiles.png'), Buffer.from(result.png, 'base64'))
  expect(result.changed).toBe(0)
  expect(result.colors).toBeGreaterThan(16)
})

test('ケーラーの森と浅瀬の遠くの枝、視点を戻すと元の姿', async ({ page }, info) => {
  await page.goto('/e2e/frames.ts')
  const views = await page.evaluate(async () => {
    const { valley518 } = await import('../tests/valleyFixture.ts')
    const { start } = await import('../tests/journey.ts')
    const { compose } = await import('../src/view/scene.ts')
    const { pipeline } = await import('../src/view/pipeline.ts')
    const { readPixels } = await import('./frames.ts')
    const canvas = document.createElement('canvas')
    canvas.width = 640
    canvas.height = 360
    const gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true })!
    const pipelineDraw = pipeline(gl)
    const g = start(valley518(), 518, '従士')
    const images = []
    let quads = 0
    const draw = compose((frame) => {
      const bg = frame.background?.batch
      if (bg) quads = bg.count + bg.volumes.count
      pipelineDraw(frame)
    })
    for (const [x, y] of [
      [423, 460],
      [444, 474],
    ] as const) {
      Object.assign(g.player, { x, y })
      const c = { x, y, k: 20, angle: 30, low: false, alpha: 0, reveal: true }
      let first: Uint32Array | undefined
      for (const level of [1, 2, 1]) {
        draw(g, { ...c, level })
        const pixels = readPixels(gl, 640, 360)
        const png = canvas.toDataURL().split(',')[1]!
        if (!first) first = pixels
        else if (level === 1) {
          if (first.some((v, i) => pixels[i] !== v)) throw Error('段階を戻した後の画面が違う')
          continue
        }
        images.push({ x, level, quads, png })
      }
    }
    return images
  })
  for (const x of [423, 444]) {
    const counts = views.filter((v) => v.x === x).map((v) => v.quads)
    expect(counts[1]).toBeLessThan(counts[0]! * 0.85)
  }
  for (const { x, level, quads } of views) console.log(x, level, quads)
  await Promise.all(
    views.map((v) =>
      writeFile(info.outputPath(v.x + '-' + v.level + '.png'), Buffer.from(v.png, 'base64')),
    ),
  )
})
