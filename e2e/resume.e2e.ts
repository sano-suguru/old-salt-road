import { expect, test } from '@playwright/test'

test('余白入力と停止中の経過を捨て、GPU復旧後に改めて再開する', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.setViewportSize({ width: 1367, height: 769 })
  await page.goto('/')
  await page.getByRole('button', { name: '世界を選ぶ' }).click()
  await page.getByRole('button', { name: '新しい世界を作る' }).first().click()
  await page.getByLabel('シード').fill('517')
  await page.getByRole('button', { name: '石橋村へ' }).click()
  await expect(page.locator('#place')).toHaveText('石橋村', { timeout: 25000 })
  const tick = () => page.evaluate(() => window.road.tick)
  const before = await tick()
  await page.mouse.click(10, 300)
  await expect.poll(tick, { timeout: 15000 }).toBeGreaterThan(before)
  expect(await page.evaluate(() => window.road.player.stamina)).toBe(100)
  await page.keyboard.press('Escape')
  const frozen = await tick()
  await page.keyboard.press('w')
  expect(await tick()).toBe(frozen)
  await page.getByRole('button', { name: '再開' }).click()
  const supported = await page.evaluate(() => {
    const world = document.querySelector<HTMLCanvasElement>('#world')!
    const ext = world.getContext('webgl2')!.getExtension('WEBGL_lose_context')
    if (!ext) return false
    world.addEventListener('webglcontextlost', () => setTimeout(() => ext.restoreContext(), 300), {
      once: true,
    })
    ext.loseContext()
    return true
  })
  test.skip(!supported, 'この環境ではWEBGL_lose_contextが利用できません')
  await expect(page.getByRole('heading', { name: '一時停止' })).toBeVisible({ timeout: 20000 })
  const lost = await tick()
  await expect(page.locator('#warning')).toHaveText('', { timeout: 20000 })
  expect(await tick()).toBe(lost)
  await page.getByRole('button', { name: '再開' }).click()
  await expect.poll(tick, { timeout: 15000 }).toBeGreaterThan(lost)
  expect(errors).toEqual([])
})
