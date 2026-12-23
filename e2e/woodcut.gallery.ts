import { expect } from '@playwright/test'
import { test } from './turn'

test('タイトルの煙が動き続け、設定と世界の選択から戻っても描き直しで止まらない', async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.clock.install()
  const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click()
  await page.goto('/')
  await expect(page.locator('.intro')).toBeVisible()
  await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 60000)))
  // 煙の通る空と、煙がかからない右端の空を分けて読む。
  const print = () =>
    page.locator('#cover').evaluate((canvas: HTMLCanvasElement) => {
      const ctx = canvas.getContext('2d')!
      const read = (x: number, y: number, w: number, h: number) =>
        Array.from(ctx.getImageData(x, y, w, h).data)
      const smoke = read(300, 20, 200, 140)
      const light = smoke.filter((_, i) => i % 4 < 3)
      return {
        width: canvas.width,
        height: canvas.height,
        ground: read(0, 330, 640, 30).join(),
        smoke: smoke.join(),
        bright: Math.max(...light),
        tones: new Set(light).size,
      }
    })
  const initial = await print()
  await page.screenshot({ path: info.outputPath('title.png') })
  expect([initial.width, initial.height]).toEqual([640, 360])
  // 空と煙は濁った暗い段階色だけで描き、明るい昼の空にしない。
  expect(initial.bright).toBeLessThan(150)
  expect(initial.tones).toBeGreaterThan(8)
  await page.clock.fastForward(1000)
  const later = await print()
  expect(later.smoke).not.toBe(initial.smoke)
  expect(later.ground).toBe(initial.ground)
  await click('設定')
  await click('戻る')
  await click('世界を選ぶ')
  await click('戻る')
  await expect(page.locator('.intro')).toBeVisible()
  await page.clock.fastForward(1000)
  const back = await print()
  expect(back.smoke).not.toBe(later.smoke)
  expect(back.ground).toBe(initial.ground)
  await page.screenshot({ path: info.outputPath('back.png') })
})
