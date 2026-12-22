import { readFile } from 'node:fs/promises'
import { expect } from '@playwright/test'
import { test } from './turn'
import type { Game } from '../src/game/model'

// 02。配布版の開始画面から生活を整える。地図や身体を直接書き換えない。
if (process.env.OSR_SETTLE)
  for (const job of ['従士', '弓兵', '工兵', '修道騎士']) {
    test(
      '02 ' + job + 'が革袋を満たし、戸締まりして一食と予備の布を確保する',
      async ({ page }, info) => {
        test.slow()
        const errors: string[] = []
        page.on('pageerror', (e) => errors.push(e.message))
        const button = (name: string) => page.getByRole('button', { name, exact: true }).first()
        const click = (name: string) => button(name).click({ timeout: 25000 })
        await page.clock.install()
        await page.goto('/')
        expect(await page.evaluate(() => 'road' in window)).toBe(false)
        await click('世界を選ぶ')
        await click('新しい世界を作る')
        await page.getByLabel('シード').fill('518')
        await click(job)
        await click('石橋村へ')
        await expect(page.locator('#place')).toHaveText('石橋村', { timeout: 45000 })
        const now = await page.evaluate(() => Date.now())
        await page.clock.pauseAt(new Date(now + 60000))
        const shot = async (name: string) => {
          await page.screenshot({ path: info.outputPath(name + '.png') })
        }
        async function walk(keys: string[], frames: number) {
          await Promise.all(keys.map((key) => page.keyboard.down(key)))
          // 同じ時刻に複数回進めず、画面更新ごとに入力を処理する。
          // oxlint-disable-next-line no-await-in-loop
          for (let i = 0; i < frames; i++) await page.clock.fastForward(135)
          await Promise.all(keys.map((key) => page.keyboard.up(key)))
        }
        await shot('start')
        await walk(['a', 'w'], 10)
        await page.keyboard.press('e')
        await page.clock.fastForward(50)
        await expect(page.locator('#notice')).toHaveText('革袋に水を満たした')
        await shot('well')
        await walk(['d'], 14)
        await page.keyboard.press('e')
        await walk(['w', 'd'], 7)
        await page.keyboard.press('e')
        await walk(['w', 'd'], 7)
        await walk(['w', 'a'], 6)
        await shot('kitchen')
        await page.keyboard.press('e')
        const shelf = page
          .locator('.bag-lists section')
          .filter({ has: page.getByRole('heading', { name: /食器棚/ }) })
        await expect(shelf).toBeVisible()
        await shot('shelf')
        const take = (name: RegExp) =>
          shelf.getByRole('button', { name }).click({ modifiers: ['Shift'], timeout: 5000 })
        await take(/パン/)
        await take(/清潔な布/)
        await take(/^布/)
        await expect(shelf.getByRole('button', { name: /パン|清潔な布|^布/ })).toHaveCount(0)
        const notes = page.locator('.bag-quick button small')
        const held = ['4口', '2食', '2枚', job === '修道騎士' ? '2枚' : '未携行']
        await expect(notes).toHaveText(held)
        await page.clock.fastForward(50)
        await expect(page.locator('#notice')).toContainText('布×2を取った')
        await shot('provisions')
        if (job === '従士') {
          await page.setViewportSize({ width: 640, height: 360 })
          await page.clock.fastForward(100)
          await shot('small')
          const overflow = await page
            .locator('.bag-quick, .bag-quick button')
            .evaluateAll((rows) =>
              rows
                .filter(
                  (b) => b.scrollWidth > b.clientWidth + 1 || b.scrollHeight > b.clientHeight + 1,
                )
                .map((b) => b.textContent),
            )
          expect(overflow).toEqual([])
          await page.setViewportSize({ width: 1280, height: 720 })
          await page.clock.fastForward(100)
        }
        await page.keyboard.press('Escape')
        await page.keyboard.press('Escape')
        await page.clock.resume()
        await click('保存してタイトルへ')
        await expect(button('続きから')).toBeEnabled({ timeout: 30000 })
        await click('世界を選ぶ')
        const download = page.waitForEvent('download')
        await click('書き出す')
        const g: Game = JSON.parse(await readFile(await (await download).path(), 'utf8'))
        console.log(
          job,
          g.tick,
          g.player.x,
          g.player.y,
          g.player.hp,
          g.player.items.map((s) => [s.item, s.count]),
          g.props
            .filter((b) => b.house === 'D-h0' && b.kind === 'door')
            .map((b) => [b.open, b.barred]),
        )
        expect(g.player.job).toBe(job)
        expect(g.player.items.find((s) => s.item === 'flask')?.water).toBe(4)
        const supply = (item: string) =>
          g.player.items.filter((s) => s.item === item).reduce((sum, s) => sum + s.count, 0)
        expect(supply('bread')).toBe(2)
        expect(supply('clean')).toBe(2)
        expect(supply('cloth')).toBe(2)
        expect(supply('bandage')).toBe(job === '修道騎士' ? 2 : 0)
        expect(g.props.find((b) => b.id === 'D-h0-0')?.open).toBe(false)
        expect(g.props.find((b) => b.id === 'D-h0-1')?.barred).toBe(true)
        await page.reload()
        await click('続きから')
        await expect(page.locator('#place')).toContainText('農家', { timeout: 30000 })
        await page.keyboard.press('Tab')
        await expect(page.locator('.bag-lists')).toContainText('清潔な布')
        await expect(notes).toHaveText(held)
        await shot('resume')
        expect(errors).toEqual([])
      },
    )
  }
