import { expect } from '@playwright/test'
import { test } from './turn'

test('右長押しで弩を構え、走ってから改めて装填する', async ({ page }, info) => {
  const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click()
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.clock.install()
  await page.goto('/')
  await click('世界を選ぶ')
  await click('新しい世界を作る')
  await page.getByLabel('シード').fill('518')
  await click('工兵')
  await page.clock.pauseAt(new Date((await page.evaluate(() => Date.now())) + 60000))
  await click('アルブルック村へ')
  await expect(page.locator('#hud')).toBeVisible({ timeout: 60000 })
  await page.evaluate(async () => {
    const { stack } = await import('../src/game/catalog.ts')
    const p = window.road.player
    p.items = [
      { ...stack('empty', 'crossbow'), slot: 'hand' },
      { ...stack('pack', 'bag'), slot: 'bag' },
      stack('round', 'bolt'),
    ]
  })
  const frame = () => page.clock.fastForward(100)
  const shoot = async (name: string) => {
    await frame()
    await page.screenshot({ path: info.outputPath(name + '.png') })
    return page.evaluate(() => {
      const p = window.road.player
      return {
        loading: p.combat?.aim,
        loaded: !!p.items.find((s) => s.item === 'crossbow')?.loaded,
        bolts: p.items.find((s) => s.item === 'bolt')?.count ?? 0,
        running: p.running,
        moving: p.moving,
        guard: p.guard,
      }
    })
  }
  const prepare = () =>
    page.evaluate(async () => {
      const { step } = await import('../src/game/simulation.ts')
      const g = window.road
      // 最後の1 tickを操作するため、同じ入力を95 tick目まで進める。
      while ((g.player.combat?.aim ?? 0) < 95) {
        const before = g.player.combat?.aim ?? 0
        step(g, {
          guard: true,
          x: 0,
          y: 0,
          attack: false,
          run: false,
          push: false,
          aim: { ...g.spawn, x: g.spawn.x + 5 },
        })
        if ((g.player.combat?.aim ?? 0) <= before) throw Error('装填が進まない')
      }
    })
  await frame()
  await page.mouse.move(975, 380)
  await page.mouse.wheel(0, -100)
  await page.mouse.down({ button: 'right' })
  const first = await shoot('load')
  expect(first.guard).toBe(true)
  await prepare()
  await page.keyboard.down('ShiftLeft')
  await page.keyboard.down('d')
  const sprint = await shoot('sprint')
  await page.keyboard.up('d')
  await page.keyboard.up('ShiftLeft')
  expect(sprint).toEqual({
    loading: 0,
    loaded: false,
    bolts: 1,
    running: true,
    moving: true,
    guard: false,
  })
  await prepare()
  const ready = await shoot('ready')
  expect(ready).toMatchObject({ loaded: true, bolts: 0, running: false, guard: true })
  await page.mouse.up({ button: 'right' })
})
