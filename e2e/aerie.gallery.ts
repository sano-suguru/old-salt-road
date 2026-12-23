import { expect } from '@playwright/test'
import { writeFile } from 'node:fs/promises'
import { test } from './turn'

test('飛行中の戸締まり、庇の横への回避、壁の裏の柱', async ({ page }, info) => {
  await page.goto('/e2e/frames.ts')
  const frames = await page.evaluate(async () => {
    const { court, part } = await import('../tests/aerie.ts')
    const { createScene } = await import('../src/view/scene.ts')
    const { door, step } = await import('../src/game/simulation.ts')
    type Ground = ReturnType<typeof court>['g']
    const canvas = document.createElement('canvas')
    canvas.width = 640
    canvas.height = 360
    const draw = createScene(
      canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true })!,
    )
    const shots: { name: string; png: string; state: string }[] = []
    function view(g: Ground, name: string, x = 510, y = 1510) {
      draw(g, { x, y, angle: 30, k: 24, alpha: 0, reveal: true, low: false })
      const a = g.actors[0]!
      shots.push({
        name,
        png: canvas.toDataURL().split(',')[1]!,
        state: [g.tick, g.notice, a.combat?.flight?.phase, a.combat?.mount, g.player.hp, a.z].join(
          ' ',
        ),
      })
    }
    function move(g: Ground, n: number) {
      for (let i = 0; i < n; i++)
        step(g, { x: 0, y: 0, aim: g.spawn, attack: false, push: false, guard: false, run: false })
    }
    const { g: latch } = court(true)
    latch.player.x = 511
    for (const side of [-1, 1]) part(latch, 'w' + side, 'wall', 510, 1510 + side * 2.6, 0.24, 4)
    const gate = part(latch, 'gate', 'door', 510, 1510, 0.16, 1.2)
    gate.name = '板戸'
    gate.open = true
    view(latch, 'opened')
    door(latch, gate)
    view(latch, 'shut')
    const { g: wing, a: dragon } = court(true)
    for (let i = 0; i < 12 && !dragon.windup; i++) move(wing, 1)
    const aim = dragon.target!
    view(wing, 'warn', 515, 1512)
    for (const dy of [-1, 1]) {
      const prop = part(wing, 'leg' + dy, 'post', aim.x, aim.y + dy)
      prop.name = '支柱'
      for (const dx of [-1, 1])
        part(wing, 'eaves' + dx + dy, 'roof', aim.x + dx / 2, aim.y + dy / 2, 1, 1).supports = [
          prop.id,
        ]
    }
    wing.player.y += 6
    move(wing, 47)
    view(wing, 'locked', 515, 1512)
    move(wing, 27)
    view(wing, 'cross', 515, 1512)
    move(wing, 32)
    view(wing, 'landing', 515, 1512)
    const { g: stone } = court()
    part(stone, 'wall', 'wall', 509.5, 1510, 0.2, 24)
    part(stone, 'west', 'post', 508, 1510)
    part(stone, 'south', 'post', 510, 1513)
    move(stone, 24)
    view(stone, 'walk')
    move(stone, 56)
    view(stone, 'climb')
    move(stone, 37)
    view(stone, 'high')
    return shots
  })
  console.log(frames.map((f) => [f.name, f.state]))
  await Promise.all(
    frames.map(({ name, png }) =>
      writeFile(info.outputPath(name + '.png'), Buffer.from(png, 'base64')),
    ),
  )
  expect(frames).toHaveLength(9)
  expect(frames[1]!.state).toContain('板戸を閉めた')
  expect(frames[4]!.state).toContain('glide  100')
  expect(frames[5]!.state).toContain('land  100 0')
  expect(frames[6]!.state).toContain('land south')
  expect(frames[7]!.state).toContain('climb south')
  expect(frames[8]!.state).toContain('100 3.5')
})
