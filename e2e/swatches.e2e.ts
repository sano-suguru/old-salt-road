import { expect } from '@playwright/test'
import { test } from './turn'

test('WebGL 2 で松明から着水に切り替えると、同じ位置の画素が変わる', async ({ page }) => {
  await page.goto('/samples.html')
  const selector = page.getByRole('combobox', { name: '見本' })
  await expect(selector.locator('option')).toHaveCount(5)
  const pixel = () =>
    page.locator('canvas').evaluate((canvas: HTMLCanvasElement) => {
      const gl = canvas.getContext('webgl2')!
      const rgba = new Uint8Array(4)
      // 左上から列8、行10の中央を下原点で読み取る。
      gl.readPixels(328, 139, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, rgba)
      return Array.from(rgba)
    })
  await expect(page.getByRole('status')).toContainText('松明')
  expect(await pixel()).toEqual([249, 191, 81, 255])
  await selector.selectOption({ label: '着水' })
  await expect(page.getByRole('status')).toContainText('着水')
  expect(await pixel()).toEqual([162, 196, 193, 255])
})
