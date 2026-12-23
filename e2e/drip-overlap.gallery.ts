import { expect } from '@playwright/test'
import { writeFile } from 'node:fs/promises'
import { test } from './turn'

test('自然に水が落ちる瞬間に鎖を引き、軍馬が路地を向く', async ({ page }, info) => {
  await page.goto('/e2e/frames.ts')
  const result = await page.evaluate(async () => {
    const { start, step } = await import('../src/game/simulation.ts')
    const { choices, reach } = await import('../src/ui/interact.ts')
    const { valley518 } = await import('../tests/valleyFixture.ts')
    const { outlet } = await import('../src/world/rain.ts')
    const { createScene } = await import('../src/view/scene.ts')
    const g = start(valley518(), 518, '工兵')
    const b = g.props.find((o) => o.name === '町の雨樋')!
    const a = g.actors.find((o) => o.name === '首のない軍馬')!
    Object.assign(g.player, { x: b.x, y: b.y + 0.6 })
    g.weather = '雨'
    g.tick = 89
    g.time = 50471.2
    const canvas = document.createElement('canvas')
    canvas.width = 640
    canvas.height = 360
    const draw = createScene(
      canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true })!,
    )
    const shots: { name: string; png: string }[] = []
    function photo(name: string, angle = 30) {
      draw(g, { x: 1462, y: 1529, k: 32, angle, alpha: 0, reveal: true, low: false })
      shots.push({ name, png: canvas.toDataURL().split(',')[1]! })
    }
    const advance = () =>
      step(g, { x: 0, y: 0, aim: g.player, run: false, guard: false, attack: false, push: false })
    photo('start')
    advance()
    if (!reach(g).includes(b)) throw Error('樋に届かない')
    choices(g, b, () => {})
      .find((o) => o.name.includes('鎖を引いて'))!
      .start()
    const tip = outlet(b)
    const expected = Math.atan2(tip.y - a.y, tip.x - a.x)
    for (let i = 0; i < 6; i++) advance()
    for (const angle of [30, 120, 210, 300]) photo('wet-' + angle, angle)
    const points = g.noises
      .filter((n) => n.name === '落水' && Math.abs(n.x - b.x) < 6)
      .map((n) => n.x)
    const direction = a.angle
    for (let i = 0; i < 27; i++) advance()
    photo('running')
    return { shots, state: { expected, direction, points, tip: tip.x } }
  })
  console.log(result.state)
  await Promise.all(
    result.shots.map(({ name, png }) =>
      writeFile(info.outputPath(name + '.png'), Buffer.from(png, 'base64')),
    ),
  )
  expect(result.state.direction).toBeCloseTo(result.state.expected, 4)
  expect(result.state.points).toEqual([result.state.tip])
})
