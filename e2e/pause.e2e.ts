import { expect, test } from '@playwright/test'
import { places } from '../src/world/chart.ts'
import { playing, pressIn, startUI, watch } from './play.ts'

test('一時停止は現在地の絵を表示し、設定から戻っても操作できる', async ({ page }) => {
  const errors = watch(page)
  await startUI(page)
  await page.keyboard.press('Escape')
  const panel = page.locator('.panel.pause')
  await expect(panel).toBeVisible()
  await expect(panel.locator('img')).toHaveClass('ferry')
  await page.keyboard.press('ArrowDown')
  await expect(panel.getByRole('button', { name: '設定' })).toBeFocused()
  await page.keyboard.press('Enter')
  await pressIn(page, '閉じる')
  await page.setViewportSize({ width: 800, height: 450 })
  await page.evaluate(() => document.fonts.ready)
  const last = panel.getByRole('button').last()
  await last.hover()
  await expect(last).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
  await expect(last).toBeInViewport({ ratio: 1 })
  // 地名の更新を待たずに一時停止した場合も、足元の地域で選ぶ。
  const points = { ...places, road: { x: 260, y: 280 }, heart: places.city }
  const pictures = await page.evaluate(async (spots) => {
    const app = window.app
    const { state, site } = app.play!.game
    const { x, y, layer } = state.hero
    const images = []
    for (const [name, spot] of Object.entries(spots)) {
      Object.assign(state.hero, spot, {
        layer:
          name === 'heart' ? site.survey.caves.findIndex((c) => c.plan.region === 'heart') + 1 : 0,
      })
      app.pause()
      const img = document.querySelector<HTMLImageElement>('.panel.pause img')!
      images.push(img)
    }
    Object.assign(state.hero, { x, y, layer })
    app.pause()
    await Promise.all(images.map((img) => img.decode()))
    return images.map((img) => ({ region: img.className, src: img.src }))
  }, points)
  const regions = Object.keys(points).map((id) => (id === 'hill' ? 'field' : id))
  expect(pictures.map((img) => img.region)).toEqual(regions)
  expect(new Set(pictures.map((img) => img.src)).size).toBe(new Set(regions).size)
  await pressIn(page, '続ける')
  await playing(page)
  expect(errors).toEqual([])
})
