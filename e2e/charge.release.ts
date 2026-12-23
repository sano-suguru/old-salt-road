import { readFile } from 'node:fs/promises'
import { expect } from '@playwright/test'
import { withCaptions, test } from './turn'
import type { Game } from '../src/game/model'

for (const push of [true, false])
  test(
    push ? '上空の個体の下へ押し返して打撃を避ける' : '鉄槌が当たっても走り出す息継ぎは続く',
    async ({ page }, info) => {
      test.skip(!process.env.OSR_CHARGE, '製品版で押し返しと息継ぎを比較する際に実行')
      test.slow()
      const click = (name: string) =>
        page.getByRole('button', { name, exact: true }).first().click()
      const photo = (name: string) => page.screenshot({ path: info.outputPath(name + '.png') })
      await page.clock.install()
      await withCaptions(page)
      await page.goto('/')
      await click('設定')
      await click('軽量描画　切')
      await click('戻る')
      await click('世界を選ぶ')
      await click('新しい世界を作る')
      await page.getByLabel('シード').fill('518')
      await click('修道騎士')
      await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 60000)))
      await click('アルブルック村へ')
      await expect(page.locator('#hud')).toBeVisible({ timeout: 45000 })
      await page.keyboard.press('Escape')
      const clean = page.waitForEvent('download')
      await click('書き出す')
      const g: Game = JSON.parse(await readFile(await (await clean).path(), 'utf8'))
      expect(g.tick).toBe(0)
      await click('保存してタイトルへ')
      await expect(page.getByRole('button', { name: '続きから' })).toBeEnabled({ timeout: 30000 })
      await click('世界を選ぶ')
      // 生成した記録で試験対象の配置だけを変更。敵のIDを固定し、AIの更新周期と予備動作の開始 tick を揃える。
      const place = (name: string, dx: number, id?: string) => {
        const a = g.actors.find((b) => b.name === name && (!id || b.id === id))!
        const at = { ...g.spawn, x: g.spawn.x + dx }
        delete a.combat
        return Object.assign(a, at, { home: at, angle: Math.PI })
      }
      const foe = push ? place('歩く死者', 0.9, 'A-dead14') : place('走る死者', 1.38, 'A-dead4')
      if (push) place('ガーゴイル', 1.6).z = 3.5
      const picker = page.waitForEvent('filechooser')
      await click('取り込む')
      await (
        await picker
      ).setFiles({
        name: 'combat.json',
        mimeType: 'application/json',
        buffer: Buffer.from(JSON.stringify(g)),
      })
      await expect(page.getByRole('button', { name: '続きから' })).toBeEnabled({ timeout: 30000 })
      await click('世界を選ぶ')
      await page.getByRole('article').nth(1).getByRole('button', { name: '読み込む' }).click()
      await expect(page.locator('#hud')).toBeVisible({ timeout: 30000 })
      // 固定更新より前に一度描画し、方位30度、東の地面へ向けたまま最初の tick で操作。
      await page.clock.fastForward(17)
      await page.mouse.move(904, 447)
      if (push) await page.keyboard.press('Space')
      else await page.mouse.click(904, 447)
      await page.clock.fastForward(135)
      await photo('begin')
      await page.clock.fastForward(134)
      await page.clock.fastForward(133)
      await page.clock.fastForward(135)
      const caption = await page.locator('#caption').textContent()
      await photo('after')
      if (push) {
        await page.clock.fastForward(134)
        await photo('hit')
      }
      await page.keyboard.press('Escape')
      const download = page.waitForEvent('download')
      await click('書き出す')
      const saved: Game = JSON.parse(await readFile(await (await download).path(), 'utf8'))
      const a = saved.actors.find((b) => b.id === foe.id)!
      expect(saved.tick).toBe(push ? 20 : 16)
      expect(saved.player.stamina).toBe(76)
      console.log(saved.tick, caption, saved.player.hp, a.x - g.spawn.x, a.windup)
      if (push) {
        expect(a.x - g.spawn.x).toBeCloseTo(1.7, 2)
        expect(saved.player.hp).toBe(100)
        expect(a.cooldown).toBeGreaterThan(0)
        expect(caption).toContain('呻き声')
      } else {
        expect(a.hp).toBe(4)
        expect(a.windup).toBe(4)
        expect(a.stun ?? 0).toBe(0)
        expect(caption).toContain('息を吸う')
      }
    },
  )
