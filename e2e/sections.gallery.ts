import { expect } from '@playwright/test'
import { test } from './turn'
import { writeFile } from 'node:fs/promises'

test('19 収納と建具を四方から見て元に戻る', async ({ page }, info) => {
  await page.goto('/e2e/frames.ts')
  const quick = process.env.OSR_DETAIL ?? ''
  const photos = await page.evaluate(async (focus) => {
    const { valley518 } = await import('../tests/valleyFixture.ts')
    const { start } = await import('../src/game/simulation.ts')
    const { compose } = await import('../src/view/scene.ts')
    const { pipeline } = await import('../src/view/batch.ts')
    const { readPixels, monitor } = await import('./frames.ts')
    const { stack } = await import('../src/game/catalog.ts')
    const canvas = document.createElement('canvas')
    canvas.width = 640
    canvas.height = 360
    const gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true })!
    const render = pipeline(gl),
      internal = monitor(gl)
    let faces = 0
    const draw = compose((...args) => {
      faces = args[0].count + (args[7]?.count ?? 0)
      render(...args)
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
      for (const k of focus ? [24] : [12, 16, 24]) {
        let first: Uint32Array | undefined
        for (const angle of [30, 120, 210, 300, 30]) {
          draw(g, { x: p.x, y: p.y, k, angle, alpha: 0, low: true })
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

test('19 断面から四方位の遠景絵を出力する', async ({ page }, info) => {
  await page.goto('/e2e/frames.ts')
  const sheets = await page.evaluate(async () => {
    const { projection } = await import('../src/view/projection.ts')
    const { pipeline } = await import('../src/view/batch.ts')
    const { Paint } = await import('../src/view/paint.ts')
    const { imprint } = await import('../src/view/sections.ts')
    const { spare, carriedWheel, marker, cask, doorLeaf, chest, cupboardBody, pier, lintel } =
      await import('../src/view/woodwork.ts')
    const { monitor, album } = await import('./frames.ts')
    const canvas = document.createElement('canvas')
    canvas.width = 1280
    canvas.height = 720
    const gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true })!
    const render = pipeline(gl),
      capture = monitor(gl)
    const p = new Paint(),
      bg = new Paint()
    const shots = album()
    // 1コマ40×46、基準点は左上から20、32。空白は透明にする。
    const atlas = document.createElement('canvas')
    atlas.width = 14 * 40
    atlas.height = 4 * 46
    const ctx = atlas.getContext('2d')!
    const sprites = ctx.createImageData(atlas.width, atlas.height)
    const rgba = new Uint32Array(sprites.data.buffer)

    const pieces = [
      cask(false, false),
      cask(true, false),
      spare,
      carriedWheel,
      marker(false, 0.8),
      marker(true, 0.2),
      doorLeaf(1.4, false),
      doorLeaf(1.4, true),
      chest(1.6, 1.1, false),
      chest(1.18, 0.62, true),
      cupboardBody(1.5, 0.7, false),
      cupboardBody(1.5, 0.7, true),
      pier(0.38, 0.38, 2.44),
      lintel,
    ]
    for (const angle of [30, 120, 210, 300]) {
      const lens = projection(angle, 12),
        c = { x: 0, y: 0, k: 12, angle, alpha: 0, low: false }
      p.start(c, 0)
      bg.start(c, 0)
      bg.ground(0, 0, -0.08, 180, 180, 0x807361)
      pieces.forEach((piece, i) => {
        const at = lens.unproject(((i % 7) - 3) * 90, Math.floor(i / 7) * 150 - 64, 0)
        imprint(p, piece, at.x, at.y, 0)
      })
      render(p, p.count, c, [1, 1, 1], 0, p.lamps, 0, bg)
      const frame = capture()
      shots.record('far-' + angle, gl, frame)
      for (let i = 0; i < pieces.length; i++) {
        const x0 = 320 + ((i % 7) - 3) * 90,
          y0 = 116 + Math.floor(i / 7) * 150
        let solid = 0
        for (let y = -32; y < 14; y++)
          for (let x = -20; x < 20; x++) {
            const pixel = frame[x + x0 + (359 - y0 - y) * 640]!
            if (pixel === frame[0]) continue
            if (x === -20 || x === 19 || y === -32 || y === 13)
              throw Error('余白がない ' + [angle, i])
            const row = (angle - 30) / 90
            rgba[i * 40 + x + 20 + (row * 46 + y + 32) * atlas.width] = pixel
            solid++
          }
        if (solid < 12) throw Error('遠景で消えた ' + [angle, i, solid])
      }
    }
    ctx.putImageData(sprites, 0, 0)
    return { pairs: shots.pairs, atlas: atlas.toDataURL().split(',')[1]! }
  })
  expect(sheets.pairs).toHaveLength(4)
  await writeFile(info.outputPath('atlas.png'), Buffer.from(sheets.atlas, 'base64'))
  await Promise.all(
    sheets.pairs.flatMap(({ name, inner, outer }) =>
      [inner, outer].map((png, i) =>
        writeFile(info.outputPath(name + '-' + (i + 1) + '.png'), Buffer.from(png, 'base64')),
      ),
    ),
  )
})
