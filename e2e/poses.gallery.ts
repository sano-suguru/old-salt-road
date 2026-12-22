import { writeFile } from 'node:fs/promises'
import { expect } from '@playwright/test'
import { test } from './turn'
import type { studio } from './poses'

declare global {
  interface Window {
    capturePoses: ReturnType<typeof studio>
  }
}
test('25　四職と谷の生き物を姿勢別に描き、四方向からの内部画素とUI前の転送を照合', async ({
  page,
}, info) => {
  await page.goto('/e2e/poses.ts')
  await page.evaluate(async (only) => {
    const { studio } = await import('./poses.ts')
    window.capturePoses = studio(only)
  }, process.env.OSR_POSES)
  const inventory = []
  for (const k of [24, 16, 12]) {
    let first: string[] = []
    for (const angle of [30, 120, 210, 300, 30]) {
      // oxlint-disable-next-line no-await-in-loop
      const group = await page.evaluate(([a, z]: [number, number]) => window.capturePoses(a, z), [
        angle,
        k,
      ] as [number, number])
      if (first.length && angle === 30) {
        for (const [i, s] of group.entries())
          expect(s.inner === first[i], s.id + 'の四回転で絵が変わった').toBe(true)
        continue
      }
      if (!first.length) first = group.map((s) => s.inner)
      for (const { id, inventory: cells } of group) inventory.push({ k, angle, id, cells })
      // oxlint-disable-next-line no-await-in-loop
      await Promise.all(
        group.flatMap(({ id, inner, outer }) =>
          [inner, outer].map((data, i) =>
            writeFile(
              info.outputPath(k + '-' + angle + '-' + id + '-' + (i + 1) + '.png'),
              Buffer.from(data, 'base64'),
            ),
          ),
        ),
      )
    }
  }
  await writeFile(info.outputPath('index.json'), JSON.stringify(inventory, null, 2))
  console.log(
    '検査画像',
    inventory.length,
    '組、姿勢のべ',
    inventory.reduce((n, item) => n + item.cells.length, 0),
  )
})
