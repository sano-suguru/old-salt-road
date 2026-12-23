import { writeFile } from 'node:fs/promises'
import { expect } from '@playwright/test'
import { test } from './turn'
test('石壁と格子の前で槍と松明を持ち、微速移動と四方位三倍率、教会の落水・泥と石を実画素で比べる', async ({
  page,
}, info) => {
  await page.goto('/e2e/exposure.ts')
  const sample = await page.evaluate(async () => {
    const { exposure } = await import('./exposure.ts')
    return exposure()
  })
  await writeFile(info.outputPath('spear.png'), Buffer.from(sample.spear, 'base64'))
  await writeFile(info.outputPath('rain.png'), Buffer.from(sample.rain, 'base64'))
  expect(Math.min(...sample.spills)).toBeGreaterThan(0)
  expect(sample.leak).toBeGreaterThan(0)
  expect(sample.mud).toBeGreaterThan(0)
  expect(sample.stone).toBe(0)
  expect(sample.error).toBe(0)
  expect(sample.drift.shifted).toBe(true)
  // 10枚で230万画素のうち、光の境目の丸めだけが残る。
  expect(sample.drift.wrong).toBeLessThan(40)
  expect(sample.turns.views).toHaveLength(12)
  expect(Math.min(...sample.turns.views)).toBeGreaterThan(100)
  expect(sample.turns.changed).toBe(0)
})
