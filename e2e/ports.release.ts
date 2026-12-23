import { expect } from '@playwright/test'
import { test } from './turn'
import { readFile } from 'node:fs/promises'
import type { Game } from '../src/game/model'

for (const [site, vehicle] of [
  ['リート沼', '川舟'],
  ['アルブルック村', '荷車'],
  ['荷揚げ場', '川舟'],
  ['ベルタ', '荷車'],
] as const) {
  test(
    site + 'で' + vehicle + 'を修理し、移動中のロード後も積み荷を維持して元の位置に戻る',
    async ({ page }, info) => {
      test.skip(!process.env.OSR_PORTS, 'OSR_PORTS=1 の現地調達後に実行')
      test.slow()
      const file = 'coverage/ports/' + site + '.json'
      const boat = vehicle === '川舟'
      const initial: Game = JSON.parse(await readFile(file, 'utf8'))
      const errors: string[] = []
      page.on('pageerror', (e) => errors.push(e.message))
      const click = (name: string | RegExp) =>
        page.getByRole('button', { name, exact: true }).first().click({ timeout: 7500 })
      const photo = (label: string) => page.screenshot({ path: info.outputPath(label + '.png') })
      const press = (key: string) => page.keyboard.press(key)
      async function frames(n: number) {
        // FrameClockで1回4tick。ゲーム側の処理を飛ばさず、同じ長さだけ進める。
        // oxlint-disable-next-line no-await-in-loop
        for (let i = 0; i < n; i++) await page.clock.fastForward(135)
      }
      async function menu() {
        await page.keyboard.down('e')
        await frames(4)
        await page.keyboard.up('e')
      }
      async function start() {
        await click('続きから')
        await expect(page.locator('#hud')).toBeVisible({ timeout: 25000 })
        await frames(1)
      }
      async function snapshot() {
        await press('Escape')
        const download = page.waitForEvent('download')
        await click('書き出す')
        const save: Game = JSON.parse(await readFile(await (await download).path(), 'utf8'))
        return save
      }
      async function move(south: boolean) {
        const [a, b] = south ? (['a', 's'] as const) : (['w', 'd'] as const)
        await page.keyboard.down(a)
        await page.keyboard.down(b)
        await frames(8)
        await page.keyboard.up(b)
        await page.keyboard.up(a)
      }
      await page.clock.install()
      await page.goto('/')
      await click('設定')
      await page.getByRole('slider', { name: '表示倍率' }).fill('125')
      await click('軽量描画　切')
      await click('戻る')
      await click('世界を選ぶ')
      const chooser = page.waitForEvent('filechooser')
      await click('取り込む')
      await (await chooser).setFiles(file)
      await expect(page.getByRole('button', { name: '続きから' })).toBeEnabled({ timeout: 25000 })
      await page.clock.pauseAt(new Date((await page.evaluate(() => Date.now())) + 60000))
      await start()
      await photo('start')
      await expect(page.locator('#prompt')).toContainText(vehicle + 'を直す')
      await press('e')
      await expect(page.locator('#menu')).toContainText(vehicle + '　要補修')
      await frames(1)
      await photo('repair')
      await click('中身を見る')
      const flint = page.getByRole('button', { name: '火打ち道具', exact: true })
      await flint.click({ modifiers: ['Shift'] })
      const hold = page.locator('.bag-lists section').nth(2)
      await expect(hold).toContainText('火打ち道具')
      await expect(hold).toContainText(
        boat ? '1 / 24 枠　0.15 kg / 100 kg' : '2 / 16 枠　3.15 kg / 60 kg',
      )
      await frames(1)
      await photo('load')
      await press('Escape')
      await menu()
      await click(new RegExp(vehicle + 'を直す'))
      await frames(1)
      await expect(page.locator('#progress')).toContainText(vehicle + 'を直す')
      await frames((boat ? 75 : 90) - 1)
      await expect(page.locator('#notice')).toContainText('耐久 60 / 60')
      await menu()
      await click(boat ? '舟に乗る' : '荷車を握る')
      await move(boat)
      await photo('out')
      const g = await snapshot()
      const id = g.player.ride
      expect(id).toBeDefined()
      const b = g.props.find((t) => t.id === id)!
      expect(b.items.map((s) => s.id)).toEqual(['start-flint'])
      expect(b.hp).toBe(60)
      await click('保存してタイトルへ')
      await start()
      await photo('resume')
      if (boat) {
        await press('e')
        await click('中身を見る')
        await flint.click()
        await expect(page.getByRole('button', { name: '取る', exact: true })).toBeDisabled()
        await expect(page.locator('.bags')).toContainText('接岸')
        await frames(1)
        await photo('forbidden')
      }
      await move(!boat)
      if (boat) {
        // 荷物を見ながら漕ぎ戻った場合も、表示が接岸に追いつく。
        await frames(3)
        await expect(page.getByRole('button', { name: '取る', exact: true })).toBeEnabled()
        await press('Escape')
      }
      await press('e')
      await click(boat ? '桟橋に降りる' : '荷車を放す')
      await frames(1)
      await expect(page.locator('#notice')).toContainText(boat ? '桟橋に降りた' : '荷車を放した')
      await menu()
      await click('中身を見る')
      await flint.click()
      await click('取る')
      await page.locator('[data-id="start-flask"]').click({ modifiers: ['Shift'] })
      await frames(1)
      await photo('return')
      await press('Escape')
      const end = await snapshot()
      expect(end.player.ride).toBeUndefined()
      expect(end.player.items.filter((s) => s.id === 'start-flint')).toHaveLength(1)
      const back = end.props.find((t) => t.id === id)!
      expect(back.items.map((s) => [s.id, s.water])).toEqual([['start-flask', 1]])
      const d = Math.hypot(back.x - b.x, back.y - b.y)
      console.log(site, id, d, back.x, back.y, end.tick)
      expect(d).toBeCloseTo(boat ? 3.2 : 1.76)
      const original = initial.props.find((t) => t.id === id)!
      expect(back.x).toBeCloseTo(original.x)
      expect(back.y).toBeCloseTo(original.y)
      expect(end.player.hp).toBeGreaterThan(0)
      expect(errors).toEqual([])
    },
  )
}
