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
      faces =
        args[0].count +
        (args[7]?.count ?? 0) +
        (args[0].planes?.count ?? 0) +
        (args[7]?.planes?.count ?? 0)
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
    const p = new Paint(true),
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

test('20　23種類の断面で三つの配列を往復し、半分の画素は床に戻る', async ({ page }, info) => {
  await page.goto('/e2e/frames.ts')
  const result = await page.evaluate(async () => {
    const { mat } = await import('../src/view/palette.ts')
    const { projection } = await import('../src/view/projection.ts')
    const { pipeline } = await import('../src/view/batch.ts')
    const { Paint } = await import('../src/view/paint.ts')
    const { readPixels } = await import('./frames.ts')
    const canvas = document.createElement('canvas')
    canvas.width = 640
    canvas.height = 360
    const gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true })!
    const depths: number[] = []
    const allocate = gl.texStorage3D.bind(gl)
    gl.texStorage3D = (...args) => {
      const [target, , format, w, h, depth] = args
      if (target === gl.TEXTURE_2D_ARRAY && format === gl.RGBA8 && w === 128 && h === 128)
        depths.push(depth)
      allocate(...args)
    }
    const draw = pipeline(gl)
    const calls: number[] = []
    const original = gl.drawArraysInstanced.bind(gl)
    gl.drawArraysInstanced = (...args) => {
      calls.push(args[3])
      original(...args)
    }
    const bg = new Paint()
    const batch = new Paint(true)
    const lens = projection(30, 16)
    const c = { x: 0, y: 0, angle: 30, k: 16, alpha: 0, low: false }
    const images = Array.from({ length: 23 }, (_, i) => ({
      w: 64,
      h: 64,
      z: 0.5,
      parts: [{ x: 0, y: 0, w: 32, h: 64, material: 0, color: 0x903820 + 0x40602 * i }],
    }))
    const positions = images.map((_, i) =>
      lens.unproject(((i % 6) - 2.5) * 96, (Math.floor(i / 6) - 1.5) * 80, 0.5),
    )
    let first: Uint32Array | undefined
    let changed = 0
    const colors = new Set<number>()
    for (const order of [images.map((_, i) => i), images.map((_, i) => (i * 11) % 23)]) {
      batch.start(c, 0)
      bg.start(c, 0)
      bg.ground(0, 0, -0.1, 180, 180, 0x575d66)
      for (const i of order) {
        const p = positions[i]!
        batch.planes!.put(images[i]!, p.x, p.y, 0.5, 1, 0, 4, 4)
      }
      draw(batch, 0, c, [1, 1, 1], 0, batch.lamps, 0, bg)
      const pixels = readPixels(gl, 640, 360)
      for (const p of positions) {
        const sample = (offset: number) => {
          const { x, y } = lens.project(p.x + offset, p.y, 0.5)
          return pixels[320 + Math.floor(x) + (179 - Math.floor(y)) * 640]!
        }
        if (sample(1) !== pixels[0]) throw Error('透明な穴が床を隠した')
        colors.add(sample(-1))
      }
      if (first) changed = pixels.filter((v, i) => v !== first![i]).length
      first = pixels
    }
    return {
      calls,
      changed,
      colors: colors.size,
      materials: Object.keys(mat).length,
      depths,
      png: canvas.toDataURL().split(',')[1]!,
    }
  })
  await writeFile(info.outputPath('tiles.png'), Buffer.from(result.png, 'base64'))
  console.log('地形と家具', result.depths, result.calls, result.changed)
  // 1枚で1層を使う断面。実際のWebGLの確保量と描画回数を別々に検査する。
  expect(result.depths).toEqual([result.materials + 8, 8, 8])
  const pages = [8, 8, 7]
  expect(result.calls).toEqual([...pages, ...pages])
  expect(result.changed).toBe(0)
  expect(result.colors).toBe(23)
})

test('22B 炭焼き林と浅瀬の遠くの枝、視点を戻すと元の姿', async ({ page }, info) => {
  await page.goto('/e2e/frames.ts')
  const views = await page.evaluate(async () => {
    const { valley518 } = await import('../tests/valleyFixture.ts')
    const { start } = await import('../src/game/simulation.ts')
    const { compose } = await import('../src/view/scene.ts')
    const { pipeline } = await import('../src/view/batch.ts')
    const { readPixels } = await import('./frames.ts')
    const canvas = document.createElement('canvas')
    canvas.width = 640
    canvas.height = 360
    const gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true })!
    const pipelineDraw = pipeline(gl)
    const g = start(valley518(), 518, '従士')
    const images = []
    let quads = 0
    const draw = compose((...args) => {
      const bg = args[7]
      if (bg) quads = bg.count + (bg.planes?.count ?? 0)
      pipelineDraw(...args)
    })
    for (const [x, y] of [
      [423, 460],
      [444, 474],
    ] as const) {
      Object.assign(g.player, { x, y })
      const c = { x, y, k: 12, angle: 30, low: false, alpha: 0 }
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

for (const place of ['village', 'woods', 'chapel', 'siege', 'fort', 'town'] as const)
  test('20　画面外の面を除いても影と縁が一致　' + place, async ({ page }) => {
    await page.goto('/e2e/frames.ts')
    const samples = await page.evaluate(async (name) => {
      const { valley518 } = await import('../tests/valleyFixture.ts')
      const { start, step } = await import('../src/game/simulation.ts')
      const { crowd, advance } = await import('./crowds.ts')
      const { pipeline, margin } = await import('../src/view/batch.ts')
      const { compose } = await import('../src/view/scene.ts')
      const { Paint } = await import('../src/view/paint.ts')
      const { trim } = await import('../src/view/horizon.ts')
      const { readPixels } = await import('./frames.ts')
      const canvas = document.createElement('canvas')
      canvas.width = 640
      canvas.height = 360
      const gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true })!
      const render = pipeline(gl)
      const g = start(valley518(), 518, '従士')
      const scene = crowd(g, name)
      const input = {
        x: 0,
        y: 0,
        run: false,
        attack: false,
        push: false,
        guard: false,
        aim: g.player,
      }
      for (let tick = 0; tick < 90; tick++) {
        advance(scene)
        step(g, input)
      }
      const frames: { before: number; after: number }[] = []
      // 一度用意した同じ絵で比較する。破壊の飛沫と直前の動きも共有する。
      const draw = compose(
        (...args) => {
          const bg = args[7],
            c = args[2]
          if (!(bg instanceof Paint)) throw Error('背景の更新なし')
          const before = bg.count
          render(...args)
          const all = readPixels(gl, 640, 360)
          const center = args[19] ?? c
          trim(bg, center.x, center.y, margin)
          render(...args)
          const shown = readPixels(gl, 640, 360)
          const at = shown.findIndex((pixel, i) => pixel !== all[i])
          if (at !== -1)
            throw Error([name, c.angle, c.k, at % 640, 359 - Math.floor(at / 640)].join(' '))
          frames.push({ before, after: bg.count })
        },
        () => {},
      )
      for (const k of [12, 16, 24])
        for (const angle of [30, 120, 210, 300])
          draw(g, { x: g.player.x, y: g.player.y, angle, k, low: true, alpha: 0 })
      return frames
    }, place)
    expect(samples).toHaveLength(12)
    const before = samples.reduce((sum, s) => sum + s.before, 0)
    const after = samples.reduce((sum, s) => sum + s.after, 0)
    expect(after).toBeLessThan(before)
    console.log(place, '背景12枚の面数', before, after)
  })
