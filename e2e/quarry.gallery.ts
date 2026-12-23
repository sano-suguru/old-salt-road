import { expect } from '@playwright/test'
import { writeFile } from 'node:fs/promises'
import { test } from './turn'

test('日暮れ後、バジリスクの目の前で斜坑に逃げ、捜索の途中で読み直す', async ({ page }, info) => {
  await page.goto('/e2e/frames.ts')
  const result = await page.evaluate(async () => {
    const { start, step } = await import('../src/game/simulation.ts')
    const { distance, pos } = await import('../src/game/model.ts')
    const { parse } = await import('../src/save/check.ts')
    const { createScene } = await import('../src/view/scene.ts')
    const { valley518 } = await import('../tests/valleyFixture.ts')
    const { choices, reach } = await import('../src/ui/interact.ts')
    const canvas = document.createElement('canvas')
    canvas.width = 640
    canvas.height = 360
    const draw = createScene(
      canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true })!,
    )
    let g = start(valley518(), 518, '従士')
    g.time = 20 * 3600
    Object.assign(g.player, { x: 2504, y: 513.4 })
    const aim = { x: 2504.5, y: 513.95, floor: 0 }
    const beast = () => g.actors.find((a) => a.name === 'バジリスク')!
    const move = (run = false) =>
      step(g, {
        x: run ? aim.x - g.player.x : 0,
        y: run ? aim.y - g.player.y : 0,
        aim: run ? aim : pos(g.player),
        run,
        attack: false,
        push: false,
        guard: false,
      })
    const frames: { name: string; png: string }[] = []
    function photo(name: string) {
      draw(g, { ...pos(g.player), k: 24, angle: 30, alpha: 0, reveal: true, low: false })
      frames.push({ name, png: canvas.toDataURL().split(',')[1]! })
    }
    for (let i = 0; i < 10 && distance(g.player, aim) > 0.09; i++) move(true)
    photo('pursuit')
    const left = g.tick,
      search = beast().search
    function pass() {
      const b = reach(g).find((p) => 'kind' in p && p.kind === 'stairs')
      if (!b) throw Error('坑口が見つからない')
      const action = choices(g, b, () => {}).find((p) => p.name.includes('通り抜ける'))
      if (!action) throw Error('通り抜けられない')
      action.start()
    }
    pass()
    const floor = g.player.floor
    for (let i = 0; i < 90; i++) move()
    photo('below')
    const remaining = beast().search
    g = parse(JSON.stringify(g))
    for (let i = 90; i < 420; i++) move()
    const home = distance(beast(), beast().home),
      end = beast().search ?? 0,
      target = beast().combat?.quarry
    pass()
    photo('again')
    return {
      frames,
      state: {
        left,
        search,
        remaining,
        end,
        home,
        target,
        floor,
        back: g.player.floor,
        hp: g.player.hp,
      },
    }
  })
  console.log(result.state)
  await Promise.all(
    result.frames.map(({ name, png }) =>
      writeFile(info.outputPath(name + '.png'), Buffer.from(png, 'base64')),
    ),
  )
  expect(result.state).toMatchObject({
    left: 5,
    search: 178,
    remaining: 88,
    end: 0,
    floor: -1,
    back: 0,
    hp: 100,
  })
  expect(result.state.target).toBeUndefined()
  expect(result.state.home).toBeLessThan(0.12)
})
