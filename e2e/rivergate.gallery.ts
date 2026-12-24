import { expect } from '@playwright/test'
import { test } from './turn'

test('川岸に建てた寝床から外の遺された荷まで戻る', async ({ page }, info) => {
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.addInitScript(() =>
    localStorage.setItem(
      'road-settings',
      JSON.stringify({ scale: 125, low: true, toggle: true, hints: false }),
    ),
  )
  await page.clock.install()
  await page.goto('/')
  const act = (name: string | RegExp) =>
    page.getByRole('button', { name, exact: true }).first().click()
  const key = (name: string) => page.keyboard.press(name)
  const photo = (name: string) => page.screenshot({ path: info.outputPath(name + '.png') })
  const frame = () => page.clock.fastForward(135)
  await act('世界を選ぶ')
  await act('新しい世界を作る')
  await page.getByLabel('シード').fill('518')
  await act('工兵')
  await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 60000)))
  await act('アルブルック村へ')
  await expect(page.locator('#hud')).toBeVisible({ timeout: 60000 })
  const bank = await page.evaluateHandle(async () => {
    const { riverBank } = await import('../tests/riverBank.ts')
    const { step } = await import('../src/game/simulation.ts')
    const { work } = await import('../src/game/items.ts')
    const g = window.road
    return { g, step, work, ...riverBank(g) }
  })
  await frame()
  await key('q')
  await frame()
  await key('b')
  await act(/^木壁/)
  await page.mouse.move(656, 344)
  await page.mouse.wheel(0, -100)
  await frame()
  const prompt = await page.locator('#prompt').innerText()
  await photo('plans')
  await page.mouse.click(656, 344)
  const wall = await bank.evaluate(({ g, step, idle, work }) => {
    const workTicks = work(g)?.left ?? 0
    const notice = g.notice
    for (let i = 0; i < 120; i++) step(g, idle)
    const data = {
      notice,
      nails: g.player.items.find((s) => s.item === 'nail')?.count,
      workTicks,
      wall: g.props.find((p) => p.kind === 'wall' && p.x === 433 && p.y === 417.5)?.hp ?? 0,
    }
    Object.assign(g.player, { hp: 1, bleeding: true, bleedTicks: 89 })
    return data
  })
  await frame()
  // 倒れた体を映す時間を過ぎると、次の弔い人を選ぶ画面になる。
  await page.clock.fastForward(2500)
  await page.clock.fastForward(2500)
  await expect(page.locator('#menu h2')).toHaveText('次の弔い人')
  await act('従士')
  await act('村へ向かう')
  await frame()
  await photo('bed')
  const route = await bank.evaluate(({ g, step, idle }) => {
    const pos = () => ({ x: g.player.x, y: g.player.y })
    const bed = pos()
    for (let i = 0; i < 382; i++) step(g, { ...idle, y: 1 })
    const gate = pos()
    for (let i = 0; i < 20; i++) step(g, { ...idle, x: -1 })
    return { bed, gate, end: pos(), alive: g.player.hp }
  })
  await frame()
  await photo('bag')
  console.log({ prompt, wall, route })
  expect(prompt).toContain('退路')
  expect(wall).toMatchObject({ workTicks: 0, wall: 0, nails: 4, notice: '退路を塞いでしまう' })
  expect(route.bed).toEqual({ x: 433.5, y: 389.5 })
  expect(route.end.x).toBeLessThan(433)
  await key('e')
  await page
    .getByRole('group', { name: /遺された荷/ })
    .getByRole('button', { name: '中身を見る' })
    .click()
  await page.locator('[data-id="start-axe"]').click()
  await act('背に掛ける')
  expect(
    await bank.evaluate(({ g }) => g.player.items.find((s) => s.id === 'start-axe')?.slot),
  ).toBe('back')
})
