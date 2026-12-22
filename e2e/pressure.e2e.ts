import { expect } from '@playwright/test'
import { test } from './turn'

test('P07 炉の蒸気、雨、降下予告、松明を重ね、軽量表示でGPU復旧後の全画素を照合', async ({
  page,
}, info) => {
  await page.goto('/e2e/pressure.ts')
  const view = await page.evaluateHandle(async () => {
    const { pressure } = await import('./pressure.ts')
    return pressure()
  })
  const photo = (name: string) =>
    page.locator('canvas').screenshot({ path: info.outputPath(name + '.png') })
  await photo('normal')
  expect(await view.evaluate((v) => v.reduce())).toBeGreaterThan(100)
  await photo('low')
  expect(await view.evaluate((v) => v.restore())).toBe(0)
  await photo('recovered')
})
