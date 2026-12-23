import { test } from './turn'
import { expect } from '@playwright/test'
import { writeFile } from 'node:fs/promises'

test('雨の教会前で踏み出した足を保存前後で比べる', async ({ page }, info) => {
  await page.goto('/e2e/frames.ts')
  const result = await page.evaluate(async () => {
    const { valley518 } = await import('../tests/valleyFixture.ts')
    const { start, step } = await import('../src/game/simulation.ts')
    const { sound } = await import('../src/game/model.ts')
    const { parse } = await import('../src/save/check.ts')
    const { createScene } = await import('../src/view/scene.ts')
    const { album, monitor } = await import('./frames.ts')
    const { W, H } = await import('../src/view/pixels.ts')
    const canvas = document.createElement('canvas')
    canvas.width = W * 2
    canvas.height = H * 2
    const gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true })!
    const scene = createScene(gl),
      capture = monitor(gl),
      shots = album()
    const camera = { x: 588, y: 1510, k: 24, angle: 30, low: false, alpha: 0, reveal: true }
    function shot(name: string, g: ReturnType<typeof start>) {
      scene(g, camera)
      const data = capture()
      shots.record(name, gl, data)
      return data
    }
    const changes = (a: Uint32Array, b: Uint32Array) => {
      if (a.length !== W * H || b.length !== W * H) throw Error('内部画面の寸法が違う')
      return a.reduce((n, v, i) => n + Number(v !== b[i]), 0)
    }
    const rows = []
    let mud: Uint32Array | undefined
    for (const name of ['mud', 'dry', 'stone', 'between', 'turn'] as const) {
      const g = start(valley518(), 518, '従士')
      const p = g.player
      g.weather = name === 'dry' ? '晴れ' : '雨'
      const end = name === 'stone' ? 1507.35 : 1510
      Object.assign(p, { x: 588, y: end + (2.2 * 26) / 30 })
      for (let t = 1; t <= 36; t++) {
        if (name === 'between' && t === 25) sound(g, { ...p, x: p.x + 9 }, '雨樋の鎖', 4)
        const east = t > 13 && name === 'turn'
        step(g, {
          x: east ? 1 : 0,
          y: east ? 0 : -1,
          aim: { ...p, x: p.x + 2 },
          run: false,
          guard: false,
          push: false,
          attack: false,
        })
      }
      g.weather = '雨'
      const steps = g.noises.filter((n) => n.name === '足音')
      const paused = shot(name, g)
      if (name === 'mud') mud = paused
      const echo = name === 'between' ? changes(mud!, paused) : 0
      const loaded = parse(JSON.stringify(g))
      const saved = shot(name + '-resume', loaded)
      const same = JSON.stringify(g.noises) === JSON.stringify(loaded.noises)
      // 音を除いた画面は比較の基準。保存したデータでは音そのものも検査する。
      g.noises = g.noises.filter((s) => s.name !== '足音')
      const bare = shot(name + '-bare', g)
      rows.push({
        name,
        same,
        echo,
        steps: steps.map((n) => [n.tick, n.x, n.y]),
        wet: changes(paused, bare),
        restored: changes(saved, bare),
      })
    }
    return { rows, images: shots.pairs }
  })
  console.log(JSON.stringify(result.rows))
  await Promise.all(
    result.images.flatMap(({ name, inner, outer }) => [
      writeFile(info.outputPath(name + '.png'), Buffer.from(inner, 'base64')),
      writeFile(info.outputPath(name + '-2x.png'), Buffer.from(outer, 'base64')),
    ]),
  )
  for (const row of result.rows) {
    expect(row.same).toBe(true)
    expect(row.echo).toBe(0)
    expect(row.steps).toHaveLength(2)
    expect(row.restored).toBe(0)
    if (row.name === 'stone' || row.name === 'dry') expect(row.wet).toBe(0)
    else expect(row.wet).toBeGreaterThan(0)
  }
})

test('蹴った瞬間の土、泥、回廊の敷石を聞き分ける', async ({ page }, info) => {
  await page.goto('/e2e/record.ts')
  const result = await page.evaluate(async () => {
    const { record, encode } = await import('./record.ts')
    const { valley518 } = await import('../tests/valleyFixture.ts')
    const { start, step } = await import('../src/game/simulation.ts')
    const { listen, unlock, footing } = await import('../src/view/audio.ts')
    const { ctx, count } = record(1.6)
    ctx.resume = () => Promise.resolve()
    unlock()
    const g = start(valley518(), 518, '従士')
    // 隣の死者の足運びと風を消し、三歩の材質だけを録る。
    g.actors = []
    const roof = g.props.find((b) => b.id === 'D-cloister')!
    roof.hp = 0
    listen(g, 30, 0.84, 0)
    const stops = [0.2, 0.633, 1.066].map((t) => ctx.suspend(t))
    const mix = ctx.startRendering()
    const heard: ReturnType<typeof footing>[] = []
    const marks: number[][] = []
    await Promise.all(
      stops.map(async (gate, i) => {
        await gate
        const point = i === 2 ? roof : { x: 588, y: 1510 }
        Object.assign(g.player, { x: point.x, y: point.y + (2.2 * 13) / 30 })
        g.weather = i === 0 ? '晴れ' : '雨'
        for (let j = 0; j < 13; j++)
          step(g, {
            x: 0,
            y: -1,
            aim: { ...g.player, y: g.player.y - 1 },
            guard: false,
            attack: false,
            push: false,
            run: false,
          })
        const last = g.noises.findLast((n) => n.name === '足音')!
        g.weather = i === 1 ? '晴れ' : '雨'
        heard.push(footing(g, last))
        listen(g, 30, 0.84, 0)
        marks.push([last.tick, last.x, last.y, count()])
        await OfflineAudioContext.prototype.resume.call(ctx)
      }),
    )
    return { pcm: encode(await mix), heard, marks }
  })
  const bytes = Buffer.from(result.pcm, 'base64')
  await writeFile(info.outputPath('earth-mud-stone.pcm'), bytes)
  const pcm = new Int16Array(bytes.buffer, bytes.byteOffset, bytes.byteLength / 2)
  const energy = [0.2, 0.633, 1.066].map((t) => {
    const start = Math.round(24000 * t) * 2
    let value = 0,
      edge = 0
    for (let j = start; j < start + 12000; j += 2) {
      value += pcm[j]! ** 2
      edge += (pcm[j]! - pcm[j - 2]!) ** 2
    }
    return [Math.round(Math.sqrt(value / 6000)), Math.round((1000 * edge) / value)]
  })
  console.log(result.heard, result.marks, energy)
  expect(result.heard).toEqual(['earth', 'mud', 'stone'])
  expect(result.marks.map((q) => q[3])).toEqual([1, 2, 3])
  expect(energy.every((q) => q[0]! > 0)).toBe(true)
  expect(energy[2]![1]).toBeGreaterThan(energy[0]![1]!)
})
