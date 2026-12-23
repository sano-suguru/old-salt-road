import { readFile } from 'node:fs/promises'
import { expect } from '@playwright/test'
import { test } from './turn'

for (const legacy of [false, true])
  test(
    '詰所に残った旅袋を調べる ' + (legacy ? '版19の取込' : '新しい谷'),
    async ({ page }, info) => {
      const source = process.env.OSR_STOCK19
      test.skip(legacy && !source, '版19の種518、従士の記録を用意した時に実行')
      await page.setViewportSize({ width: 1280, height: 720 })
      await page.clock.install()
      await page.goto('/')
      const button = (name: string) => page.getByRole('button', { name, exact: true }).first()
      const click = (name: string) => button(name).click({ timeout: 12000 })
      const key = (k: string) => page.keyboard.press(k)
      await click('世界を選ぶ')
      if (legacy && source) {
        const file = page.waitForEvent('filechooser')
        await click('取り込む')
        await (
          await file
        ).setFiles({
          name: 'stock.json',
          mimeType: 'application/json',
          buffer: await readFile(source),
        })
        await expect(button('続きから')).toBeEnabled({ timeout: 30000 })
        await click('続きから')
      } else {
        await click('新しい世界を作る')
        await page.getByLabel('シード').fill('518')
        await click('アルブルック村へ')
      }
      await expect(page.locator('#place')).toHaveText('アルブルック村', { timeout: 60000 })
      await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 60000)))
      // 初動から西詰所までの移動のみ省略。元の武器架、旅袋、肩袋をそのまま試す。
      const initial = await page.evaluate(() => {
        const g = window.road
        const h = g.houses.find((v) => v.id === 'D-h5')!
        const b = g.props.find((v) => v.id === 'D-h5-36')!
        Object.assign(g.player, { x: b.x + Math.sign(h.x - b.x) * 1.22, y: b.y })
        return {
          version: g.generatorVersion,
          old: g.player.items.find((s) => s.slot === 'bag')?.id,
          rack: g.props.find((v) => v.id === 'D-h5-32')!.items.map((s) => [s.item, s.count]),
          goods: b.items.map((s) => s.item),
        }
      })
      if (legacy) expect(initial.version).toBe(19)
      expect(initial.rack).toEqual([
        ['sword', 1],
        ['shield', 1],
        ['bolt', 4],
        ['arrow', 6],
      ])
      expect(initial.goods).toEqual(legacy ? ['bread'] : ['bread', 'pack'])
      await page.clock.runFor(260)
      await key('e')
      await expect(page.locator('.bags')).toContainText('旅袋')
      await page.locator('.bag-list [data-id="D-h5-36-i' + (legacy ? 0 : 1) + '"]').click()
      await page.screenshot({ path: info.outputPath('watch.png') })
      if (!legacy) await click('背負い替える')
      await key('Escape')
      await key('Escape')
      await page.clock.resume()
      await click('保存してタイトルへ')
      await expect(button('続きから')).toBeEnabled({ timeout: 30000 })
      await page.reload()
      await click('続きから')
      await expect(page.locator('#world')).toHaveAttribute('aria-label', /詰所/, { timeout: 30000 })
      const kept = await page.evaluate(() => {
        const g = window.road
        return {
          version: g.generatorVersion,
          bag: g.player.items.find((s) => s.slot === 'bag')?.id,
          goods: g.props.find((v) => v.id === 'D-h5-36')!.items.map((s) => s.id),
        }
      })
      expect(kept.version).toBe(initial.version)
      expect(kept.bag).toBe(legacy ? initial.old : 'D-h5-36-i1')
      expect(kept.goods).toEqual(legacy ? ['D-h5-36-i0'] : ['D-h5-36-i0', initial.old])
    },
  )
