import { expect } from '@playwright/test'
import { test, seasoned } from './turn'

test('ケーラーの森の曲がり角で、雨の中で濡れた服を乾かし肉を焼く', async ({ page }, info) => {
  test.slow()
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.clock.install()
  await page.goto('/')
  const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click()
  await click('世界を選ぶ')
  await click('新しい世界を作る')
  await page.getByLabel('シード').fill('518')
  await click('工兵')
  await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 60000)))
  await click('アルブルック村へ')
  await expect(page.locator('#hud')).toBeVisible({ timeout: 60000 })
  await seasoned(page)
  const shot = async (key: string) => {
    await page.clock.fastForward(80)
    await page.screenshot({ path: info.outputPath(key + '.png') })
  }
  // 旅と材料集めを省き、北から倒木へ最後の1mを歩く。
  await page.evaluate(async () => {
    const { stack } = await import('../src/game/catalog.ts')
    const { step } = await import('../src/game/simulation.ts')
    const g = window.road,
      p = g.player
    const b = g.props.find((t) => t.id === 'road-DA-6-rack')!
    g.weather = '雨'
    Object.assign(p, { x: b.x, y: b.y - 2, wet: 80 })
    p.items.push(stack('fuel', 'wood', 2), stack('rabbit', 'raw', 2, g.time))
    if (!p.items.some((s) => s.item === 'flint')) p.items.push(stack('tinder', 'flint'))
    for (let i = 0; i < 14; i++)
      step(g, { x: 0, y: 1, aim: b, guard: false, push: false, attack: false, run: false })
    if (Math.abs(p.y - b.y + 1) > 0.07) throw Error('倒木の北にたどり着けない')
  })
  await page.mouse.wheel(0, -100)
  await shot('cold')
  await page.keyboard.press('e')
  const light = page.getByRole('button', { name: /炉に火を起こす/ })
  await expect(light).toBeVisible({ timeout: 3000 })
  await light.click()
  const finish = async (duration: number) => {
    await page.evaluate(async (ticks) => {
      const { step } = await import('../src/game/simulation.ts')
      const { work } = await import('../src/game/items.ts')
      const g = window.road
      if (work(g)?.total !== ticks) throw Error(g.notice)
      const idle = {
        x: 0,
        y: 0,
        aim: { ...g.player },
        guard: false,
        push: false,
        run: false,
        attack: false,
      }
      for (let i = 0; i < ticks && work(g); i++) step(g, idle)
    }, duration)
    await page.clock.fastForward(40)
  }
  await finish(120)
  const wet = await page.evaluate(() => window.road.player.wet)
  await shot('fire')
  await page.keyboard.press('e')
  await page.getByRole('button', { name: /^焼き肉/ }).click()
  await finish(180)
  await page.keyboard.press('e')
  await page.getByRole('button', { name: /^肉を干す/ }).click()
  await shot('hung')
  const result = await page.evaluate(() => {
    const g = window.road,
      b = g.props.find((t) => t.id === 'road-DA-6-rack')!
    return [
      g.player.wet,
      g.player.items.filter((s) => s.item === 'roast').length,
      b.stage,
      g.weather,
    ] as const
  })
  console.log(result)
  expect(result[0]).toBeCloseTo(wet - (180 * 60) / 4500, 0)
  expect(result[1]).toBe(1)
  expect(result[2]).toBeGreaterThan(7180)
  expect(result[3]).toBe('雨')
  await page.evaluate(async () => {
    const { step } = await import('../src/game/simulation.ts')
    const g = window.road
    for (let i = 0; i < 17; i++)
      step(g, { x: 1, y: 0, aim: g.player, guard: false, push: false, run: false, attack: false })
  })
  await shot('crossbar')
  await page.keyboard.press('f')
  await page.clock.fastForward(220)
  await shot('side')
  await page.keyboard.press('f')
  await page.clock.fastForward(220)
  await shot('back')
  // 描画を省いても、干し肉ができるまで戦闘と雨、乾燥を同時に進める。
  const dry = await page.evaluate(async () => {
    const { step } = await import('../src/game/simulation.ts')
    const g = window.road,
      b = g.props.find((t) => t.id === 'road-DA-6-rack')!
    const idle = { x: 0, y: 0, aim: g.player, guard: false, push: false, run: false, attack: false }
    for (let i = 0; i < 9000 && b.stage; i++) step(g, idle)
    if (!g.player.hp || b.stage) throw Error(g.notice)
    return [g.player.wet, g.time, b.items[0]?.item] as const
  })
  expect(dry[0]).toBe(0)
  expect(dry[2]).toBe('meat')
  console.log(dry)
  await page.clock.fastForward(100)
  await shot('finished')
  await page.keyboard.press('e')
  await page.getByRole('button', { name: '干し肉を取る' }).click()
  await shot('taken')
  expect(
    await page.evaluate(() => window.road.player.items.find((s) => s.item === 'meat')?.count),
  ).toBe(1)
})
