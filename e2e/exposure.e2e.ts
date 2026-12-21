import { test, expect } from '@playwright/test'
test('P03・04 石壁と格子の前で槍と松明を持ち、微速移動と四方位三倍率を実画素で比べる', async ({
  page,
}, info) => {
  await page.goto('/e2e/exposure.ts')
  const sample = await page.evaluate(async () => {
    const { exposure } = await import('./exposure.ts')
    return exposure()
  })
  await page.locator('canvas').screenshot({ path: info.outputPath('spear.png') })
  expect(sample.error).toBe(0)
  expect(sample.drift).toEqual({ shifted: true, wrong: 0 })
  expect(sample.turns.views).toHaveLength(12)
  expect(Math.min(...sample.turns.views)).toBeGreaterThan(100)
  expect(sample.turns.changed).toBe(0)
})
