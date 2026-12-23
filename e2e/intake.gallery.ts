import { expect } from '@playwright/test'
import { writeFile } from 'node:fs/promises'
import { test } from './turn'

test('四日目の夜、取水を30分止め、石床から坑口へ戻る様子を見る', async ({ page }, info) => {
  await page.goto('/e2e/frames.ts')
  const result = await page.evaluate(async () => {
    const { start, step } = await import('../tests/journey.ts')
    const { pos, distance } = await import('../src/game/model.ts')
    const { choices, reach } = await import('../src/ui/interact.ts')
    const { valley518 } = await import('../tests/valleyFixture.ts')
    const { parse } = await import('../src/save/check.ts')
    const { createScene } = await import('../src/view/scene.ts')
    const { warm } = await import('../src/game/heat.ts')
    let g = start(valley518(), 518, '工兵')
    const beast = () => g.actors.find((a) => a.name === 'バジリスク')!
    const gate = () => g.props.find((b) => b.name === '取水板')!
    // 夜の死者は別の試験で扱う。ここではバジリスクの行き来だけを見る。
    g.actors = g.actors.filter((a) => a.name === 'バジリスク')
    g.tick = 262232
    g.time = 260185.6
    Object.assign(g.player, { x: 2500.1, y: 514 })
    const canvas = document.createElement('canvas')
    canvas.width = 640
    canvas.height = 360
    const draw = createScene(
      canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true })!,
    )
    const shots: { name: string; png: string }[] = []
    function photo(name: string, angle = 210) {
      draw(g, { x: 2506.5, y: 516, k: 24, angle, alpha: 0, reveal: true, low: false })
      shots.push({ name, png: canvas.toDataURL().split(',')[1]! })
    }
    function operate() {
      const b = reach(g).find((o) => o.id === gate().id)
      if (!b) throw Error('取水板に届かない')
      choices(g, b, () => {})
        .find((a) => a.name.includes('取水板を'))!
        .start()
    }
    function wait(n: number) {
      for (let i = 0; i < n; i++)
        step(g, {
          x: 0,
          y: 0,
          aim: pos(g.player),
          attack: false,
          guard: false,
          run: false,
          push: false,
        })
    }
    wait(200)
    const initial = distance(beast(), beast().work!)
    photo('open')
    operate()
    const startTime = g.time
    wait(1125)
    photo('half')
    wait(1124)
    g = parse(JSON.stringify(g))
    photo('last')
    wait(1)
    photo('cold')
    const end = g.time,
      hot = warm(gate(), end)
    operate()
    const stage = gate().stage
    wait(75)
    photo('moving')
    wait(125)
    photo('rock')
    photo('north', 120)
    photo('south', 300)
    const nearPit = distance(beast(), beast().home)
    wait(2050)
    photo('heated')
    wait(200)
    photo('stone')
    return {
      shots,
      state: {
        initial,
        startTime,
        end,
        hot,
        stage,
        nearPit,
        nearStone: distance(beast(), beast().work!),
        hp: g.player.hp,
      },
    }
  })
  console.log(result.state)
  await Promise.all(
    result.shots.map(({ name, png }) =>
      writeFile(info.outputPath(name + '.png'), Buffer.from(png, 'base64')),
    ),
  )
  expect(result.state.startTime).toBe(260345.6)
  expect(result.state.end).toBe(262145.6)
  expect(result.state.initial).toBeLessThan(0.13)
  expect(result.state.hot).toBe(false)
  expect(result.state.stage).toBe(0)
  expect(result.state.nearPit).toBeLessThan(0.13)
  expect(result.state.nearStone).toBeLessThan(0.13)
})
