import { writeFile } from 'node:fs/promises'
import { expect } from '@playwright/test'
import { test } from './turn'

test('井戸の灯具と桟橋の灯り、日暮れから夜明けまで', async ({ page }, info) => {
  await page.goto('/e2e/frames.ts')
  const scenes = await page.evaluate(async () => {
    const { valley518 } = await import('../tests/valleyFixture.ts')
    const { start } = await import('../src/game/simulation.ts')
    const { relocate } = await import('../src/world/space.ts')
    const { compose } = await import('../src/view/scene.ts')
    const { pipeline } = await import('../src/view/pipeline.ts')
    const { projection } = await import('../src/view/projection.ts')
    const { readPixels } = await import('./frames.ts')
    const canvas = document.createElement('canvas')
    canvas.width = 640
    canvas.height = 360
    const gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true })!
    const render = pipeline(gl)
    const g = start(valley518(), 518, '従士')
    const torch = g.props.find((b) => b.id === 'D-town-2')!
    const boat = g.props.find((b) => b.kind === 'boat')!
    let power = 0
    const draw = compose((frame) => {
      power = 0
      const lamps = frame.lamps.subarray(0, frame.lampCount * 4)
      for (let i = 0; i < lamps.length; i += 4)
        if (lamps[i] === torch.x && lamps[i + 1] === torch.y) power = lamps[i + 3]!
      render(frame)
    })
    function take(
      label: string,
      hour: number,
      weather: typeof g.weather,
      k = 24,
      angle = 30,
      low = false,
    ) {
      g.time = hour * 3600
      g.weather = weather
      g.tick = 87
      const c = { x: g.player.x, y: g.player.y, angle, k, low, alpha: 0, reveal: true }
      draw(g, c)
      const image = canvas.toDataURL().split(',')[1]!
      const strength = power
      const on = readPixels(gl, 640, 360)
      const hp = torch.hp
      torch.hp = 0
      draw(g, c)
      const off = readPixels(gl, 640, 360)
      torch.hp = hp
      const lens = projection(angle, k)
      const base = lens.project(torch.x - c.x, torch.y - c.y, 0)
      const X = 320 + base.x,
        Y = 180 - base.y
      let warm = 0,
        hot = 0,
        water = 0
      for (let v = 0; v < 360; v++)
        for (let u = 0; u < 640; u++) {
          const i = v * 640 + u
          const red = on[i]! & 255,
            delta = red - (off[i]! & 255)
          if (Math.abs(u - X) < k * 0.58 && v > Y + k * 0.95 && v < Y + 2 * k) {
            if (red > 218 && ((on[i]! >> 8) & 255) > 125 && delta > 50) hot++
          } else if (delta > 16) warm++
          // 舟の手前、灯具の真下に映る波の範囲。桟橋と船体の照り返しを含めない。
          if (
            label === 'jetty' &&
            Math.abs(u - X) < k * 0.45 &&
            v < Y - k * 1.4 &&
            v > Y - 2 * k &&
            delta > 50
          )
            water++
        }
      return { label, strength, hot, warm, water, image }
    }
    Object.assign(g.player, { x: torch.x - 1, y: torch.y + 2.75 })
    const shots = [
      take('day', 14, '晴れ'),
      take('storm', 14, '雨'),
      take('evening', 18.93, '晴れ'),
      take('rain', 23, '雨'),
      take('roof', 23, '霧', 24, 120, true),
      take('mist', 23, '霧', 24, 300, true),
      take('dawn', 6.5, '晴れ', 20, 300),
    ]
    Object.assign(g.player, { x: boat.x, y: boat.y, ride: boat.id })
    boat.stage = 1
    shots.push(take('bow', 23, '霧'))
    // 井戸の照明を水辺へ移し、水面の反射が欠けないことを確認する。
    relocate(g, torch, { x: boat.x - 1.25, y: boat.y - 1.5, floor: 0 })
    shots.push(take('jetty', 23, '霧'))
    return shots
  })
  console.table(
    scenes.map(({ label, strength, hot, warm, water }) => ({ label, strength, hot, warm, water })),
  )
  await Promise.all(
    scenes.map(({ label, image }) =>
      writeFile(info.outputPath(label + '.png'), Buffer.from(image, 'base64')),
    ),
  )
  const photo = (label: string) => scenes.find((s) => s.label === label)!
  for (const label of ['day', 'storm', 'dawn']) {
    expect(photo(label).strength).toBe(0)
    expect(photo(label).warm).toBeLessThan(200)
  }
  expect(photo('evening').strength).toBeGreaterThan(0)
  expect(photo('evening').strength).toBeLessThan(photo('rain').strength)
  expect(photo('rain').hot).toBeGreaterThan(25)
  expect(photo('mist').hot).toBeGreaterThan(5)
  expect(photo('roof').hot).toBeLessThan(photo('mist').hot)
  expect(photo('bow').warm).toBe(0)
  expect(photo('jetty').water).toBeGreaterThan(12)
})
