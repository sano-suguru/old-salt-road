import { writeFile } from 'node:fs/promises'
import { expect } from '@playwright/test'
import { test } from './turn'

test('施療室にある番号を棺と死者の手に探す', async ({ page }, info) => {
  await page.goto('/e2e/frames.ts')
  const result = await page.evaluate(async () => {
    const { start, step } = await import('../src/game/simulation.ts')
    const { valley518 } = await import('../tests/valleyFixture.ts')
    const { createScene } = await import('../src/view/scene.ts')
    const { parse } = await import('../src/save/check.ts')
    const { pos } = await import('../src/game/model.ts')
    const { wound } = await import('../src/game/strikes.ts')
    const { blocked } = await import('../src/world/space.ts')
    let g = start(valley518(), 518, '弓兵')
    const canvas = document.createElement('canvas')
    canvas.width = 640
    canvas.height = 360
    const gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true })!
    const draw = createScene(gl)
    const frames: Record<string, string> = {}
    const record = (name: string, angle = 30, k = 24, low = false) => {
      const { x, y } = g.player
      draw(g, { x, y, k, angle, low, alpha: 0, reveal: true })
      frames[name] = canvas.toDataURL().split(',')[1]!
    }
    const visit = (x: number, y: number, floor = -1) => {
      Object.assign(g.player, { x, y, floor })
      if (blocked(g, g.player)) throw Error('足場 ' + x + ',' + y)
    }
    visit(601.24, 1497.5, 0)
    record('ward')
    visit(591, 1493.25)
    const dead = g.actors.find((a) => a.id === 'D-dead24')!
    const wait = (n: number, guard = false, shoot = false) => {
      for (let i = 0; i < n; i++)
        step(g, { x: 0, y: 0, aim: pos(dead), run: false, guard, push: false, attack: shoot })
    }
    wait(27, true)
    record('alive', 300)
    wait(1, true, true)
    wait(15)
    const first = dead.hp
    wait(30, true)
    wait(1, true, true)
    wait(15)
    record('fallen', 120)
    g = parse(JSON.stringify(g))
    const saved = g.actors.find((a) => a.id === dead.id)!
    if (JSON.stringify(saved) !== JSON.stringify(dead)) throw Error('死者の状態が変化')
    // 一歩引いて、棺と手元が重ならない向きも試す。
    for (let t = 0; t < 18; t++)
      step(g, {
        x: -1,
        y: 0,
        aim: pos(saved),
        run: false,
        guard: false,
        push: false,
        attack: false,
      })
    for (const a of [30, 120, 210, 300]) record('return' + a, a, 24, true)
    g = start(valley518(), 518, '弓兵')
    visit(593, 1496.9)
    record('basket')
    const giant = g.actors.find((a) => a.name === '納骨堂の巨人')!
    wound(g, giant, giant.hp)
    record('giant', 120)
    return { frames, first, hp: saved.hp }
  })
  await Promise.all(
    Object.entries(result.frames).map(([name, data]) =>
      writeFile(info.outputPath(name + '.png'), Buffer.from(data, 'base64')),
    ),
  )
  expect(result.first).toBe(18)
  expect(result.hp).toBe(0)
})
