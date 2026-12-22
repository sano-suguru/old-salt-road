import { expect } from '@playwright/test'
import { test } from './turn'

test('06A　石橋村のタイトルを描いて、設定と世界の選択から戻る', async ({ page }, info) => {
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.addInitScript(() => {
    const fill: typeof CanvasRenderingContext2D.prototype.fillRect = Reflect.get(
      CanvasRenderingContext2D.prototype,
      'fillRect',
    )
    let draws = 0
    CanvasRenderingContext2D.prototype.fillRect = function (x, y, w, h) {
      if (this.canvas.id === 'cover') draws++
      return fill.call(this, x, y, w, h)
    }
    Object.assign(window, { woodcut: () => draws })
  })
  const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click()
  await page.goto('/')
  await expect(page.locator('.intro')).toBeVisible()
  await page.screenshot({ path: info.outputPath('title.png') })
  const print = () =>
    page.locator('#cover').evaluate((canvas: HTMLCanvasElement) => {
      const draws: () => number = Reflect.get(window, 'woodcut')
      const ctx = canvas.getContext('2d')!
      const pixel = (x: number, y: number) => [...ctx.getImageData(x, y, 1, 1).data]
      return {
        draws: draws(),
        width: canvas.width,
        height: canvas.height,
        sky: pixel(87, 55),
        sun: pixel(438, 105),
        left: pixel(86, 55),
        right: pixel(88, 55),
      }
    })
  const initial = await print()
  console.log(initial)
  await click('設定')
  await click('戻る')
  await click('世界を選ぶ')
  await click('戻る')
  await expect(page.locator('.intro')).toBeVisible()
  expect(await print()).toEqual(initial)
  await page.screenshot({ path: info.outputPath('back.png') })
  // 重なる枝の間に一画素だけ空が見える。横一列にまとめた林に穴を残す。
  expect(initial.width).toBe(640)
  expect(initial.height).toBe(360)
  expect(initial.left).toEqual([38, 46, 49, 255])
  expect(initial.right).toEqual(initial.left)
  expect(initial.sky[0]).toBeGreaterThan(120)
  expect(initial.sun).toEqual([255, 240, 176, 255])
  expect(initial.draws).toBeGreaterThan(0)
  expect(initial.draws).toBeLessThan(30000)
})
