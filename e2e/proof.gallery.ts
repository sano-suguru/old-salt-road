import { expect } from '@playwright/test'
import { test } from './turn'
import { writeFile } from 'node:fs/promises'

for (const [scene, count] of [
  ['grid', 8],
  ['church', 36],
  ['jetty', 12],
  ['steam', 9],
] as const)
  test(scene, async ({ page }, info) => {
    page.on('console', (msg) => {
      if (msg.text().startsWith('P07')) console.log(msg.text())
    })
    await page.goto('/e2e/frames.ts')
    const images = await page.evaluateHandle(async (id) => {
      const { album } = await import('./frames.ts')
      const { record, pairs } = album()
      switch (id) {
        case 'grid':
          ;(await import('./lattice.ts')).lattice(record)
          break
        case 'church': {
          const result = (await import('./exposure.ts')).exposure(record)
          if (
            result.error ||
            result.drift.wrong > 12 ||
            !result.drift.shifted ||
            result.turns.changed ||
            !result.leak ||
            !result.mud ||
            result.stone ||
            !Math.min(...result.spills)
          )
            throw Error('格子・教会 ' + JSON.stringify({ ...result, spear: '', rain: '' }))
          break
        }
        case 'jetty':
          ;(await import('./jetty.ts')).jetty(record)
          break
        case 'steam': {
          const pressure = (await import('./pressure.ts')).pressure(record)
          if (pressure.reduce() <= 100 || (await pressure.restore()) !== 0)
            throw Error('品質・GPU復帰')
          break
        }
      }
      return pairs
    }, scene)
    const list = await images.evaluate((entries) =>
      entries.map(({ name, width, height }) => ({ name, width, height })),
    )
    expect(list).toHaveLength(count)
    for (const [index, { name }] of list.entries()) {
      // oxlint-disable-next-line no-await-in-loop
      const { inner, outer } = await images.evaluate((entries, i) => entries[i]!, index)
      // oxlint-disable-next-line no-await-in-loop
      await Promise.all(
        [inner, outer].map((data, i) =>
          writeFile(
            info.outputPath(name + (i ? '-out' : '-in') + '.png'),
            Buffer.from(data, 'base64'),
          ),
        ),
      )
    }
    await writeFile(info.outputPath('index.json'), JSON.stringify(list, null, 2))
  })
