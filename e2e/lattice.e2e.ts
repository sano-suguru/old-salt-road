import { expect } from '@playwright/test'
import { test } from './turn'
import { writeFile } from 'node:fs/promises'

test('P01・02 格子と色見本を実バッファの全画素と照合し、余白と四隅を逆変換する', async ({
  page,
}, info) => {
  await page.goto('/e2e/lattice.ts')
  const result = await page.evaluate(async () => (await import('./lattice.ts')).lattice())
  expect(result.count).toBeGreaterThan(22000000)
  await Promise.all(
    Object.entries(result.outputs).map(([width, data]) =>
      writeFile(info.outputPath('grid-' + width + '.png'), Buffer.from(data, 'base64')),
    ),
  )
})
