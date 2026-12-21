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

test('GPU復旧の最初の画面に失敗したときは停止を維持し、記録を退避して描画だけ再試行できる', async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      'road-settings',
      JSON.stringify({ blood: false, flash: false, low: true }),
    ),
  )
  await page.goto('/')
  const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click()
  await click('世界を選ぶ')
  await click('新しい世界を作る')
  await page.getByLabel('シード').fill('518')
  await click('石橋村へ')
  await expect(page.locator('#place')).toHaveText('石橋村', { timeout: 25000 })
  const supported = await page.evaluate(() => {
    const canvas = document.querySelector<HTMLCanvasElement>('#world')!
    const gl = canvas.getContext('webgl2')!
    const loss = gl.getExtension('WEBGL_lose_context')
    if (!loss) return false
    canvas.addEventListener(
      'webglcontextlost',
      () => setTimeout(() => loss.restoreContext(), 200),
      { once: true },
    )
    // 機器復帰後に無効な描画命令を1回挿入する。
    canvas.addEventListener('webglcontextrestored', () => gl.enable(0), {
      once: true,
      capture: true,
    })
    loss.loseContext()
    return true
  })
  test.skip(!supported, 'この環境ではWEBGL_lose_contextが利用できません')
  await expect(page.locator('#warning')).toContainText('復旧できません', { timeout: 20000 })
  await expect(page.getByRole('button', { name: '再開' })).toHaveCount(0)
  const tick = () => page.evaluate(() => window.road.tick)
  const stopped = await tick()
  const download = page.waitForEvent('download')
  await click('書き出す')
  expect((await download).suggestedFilename()).toContain('518-' + stopped)
  await click('描画を再試行')
  await expect(page.locator('#warning')).toHaveText('')
  expect(await tick()).toBe(stopped)
  await click('再開')
  await expect.poll(tick, { timeout: 15000 }).toBeGreaterThan(stopped)
})
