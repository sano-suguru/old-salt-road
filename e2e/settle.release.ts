import { readFile } from 'node:fs/promises'
import { expect } from '@playwright/test'
import { swing, test } from './turn'
import type { Game } from '../src/game/model'

// 配布版の開始画面から生活を整える。地図や身体を直接書き換えない。
const visits = process.env.OSR_SETTLE ? ['従士', '弓兵', '工兵', '修道騎士'] : []
const trips = visits.map((job) => ({ job, dawn: false }))
if (process.env.OSR_DAWN) trips.push({ job: '従士', dawn: true })
for (const { job, dawn } of trips) {
  test(
    dawn
      ? '従士がアルブルック村で寝具を決め、二度食事して朝を迎える'
      : job + 'が革袋を満たし、戸締まりして一食と予備の布を確保する',
    async ({ page, turn }, info) => {
      if (dawn) test.setTimeout(process.env.OSR_TURNS ? 3600000 : 1200000)
      else test.slow()
      const errors: string[] = []
      page.on('pageerror', (e) => errors.push(e.message))
      const button = (name: string) => page.getByRole('button', { name, exact: true }).first()
      const click = (name: string) => button(name).click({ timeout: 25000 })
      await page.clock.install()
      await page.goto('/')
      expect(await page.evaluate(() => 'road' in window)).toBe(false)
      // 一人だけ設定を替え、ほかの三職と翌朝までは標準操作を確認する。
      const remap = job === '従士' && !dawn
      if (remap) {
        await click('設定')
        await click('地図　M')
        await page.keyboard.press('ShiftLeft')
        await expect(button('地図　左Shift')).toBeVisible()
        await click('戻る')
      }
      await click('世界を選ぶ')
      await click('新しい世界を作る')
      await page.getByLabel('シード').fill('518')
      await click(job)
      await click('アルブルック村へ')
      await expect(page.locator('#place')).toHaveText('アルブルック村', { timeout: 45000 })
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
      const inspect = remap ? 'j' : 'e'
      if (remap) {
        // 初回の案内が消える前に設定を変更。Escで設定→一時停止→井戸に戻る。
        const hint = page.locator('#hint')
        await expect(hint).toHaveText('E　長押しで操作一覧')
        await page.keyboard.press('Escape')
        await click('設定')
        await click('調べる　E')
        await page.keyboard.press(inspect)
        await click('長押しを切替に　切')
        await page.keyboard.press('Escape')
        await expect(page.locator('.pause-sheet')).toContainText('J 調べる　操作一覧を表示')
        await page.keyboard.press('Escape')
        await page.clock.fastForward(50)
        await shot('binding')
        await expect(page.locator('#prompt')).toContainText('J')
        await expect(hint).toHaveText('J　操作一覧')
        await page.keyboard.press(inspect)
        await click('革袋に水をくむ')
        await page.keyboard.press('Escape')
        await click('設定')
        await click('長押しを切替に　入')
        await page.keyboard.press('Escape')
        await page.keyboard.press('Escape')
      } else await page.keyboard.press(inspect)
      await page.clock.fastForward(50)
      await expect(page.locator('#notice')).toHaveText('革袋に水を満たした')
      await shot('well')
      await walk(['d'], 14)
      await page.keyboard.press(inspect)
      await swing(page)
      await walk(['w', 'd'], 7)
      await page.keyboard.press(inspect)
      await walk(['w', 'd'], 7)
      await walk(['w', 'a'], 6)
      await shot('kitchen')
      await page.keyboard.press(inspect)
      const shelf = page
        .locator('.bag-lists section')
        .filter({ has: page.getByRole('heading', { name: /食器棚/ }) })
      await expect(shelf).toBeVisible()
      await shot('shelf')
      const take = (name: RegExp) =>
        shelf.getByRole('button', { name }).click({ modifiers: ['Shift'], timeout: 5000 })
      if (remap) {
        // Shiftを押す前にパンに合わせる。収納が閉じても同じ画面位置を押す。
        const bread = shelf.getByRole('button', { name: /パン/ })
        await bread.hover()
        await page.keyboard.down('ShiftLeft')
        await page.mouse.down()
        await page.mouse.up()
        await page.keyboard.up('ShiftLeft')
        await page.clock.fastForward(135)
        await shot('shift')
        expect(await shelf.isVisible()).toBe(true)
        await expect(page.locator('#notice')).toContainText('パン')
      } else await take(/パン/)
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
      await page.keyboard.press(remap ? 'ShiftLeft' : 'Escape')
      if (remap) await expect(shelf).toHaveCount(0)
      if (dawn) {
        const press = (key: string) => page.keyboard.press(key)
        const notice = page.locator('#notice')
        const progress = page.locator('#progress')
        const clock = page.locator('#clock')
        await walk(['d'], 8)
        await press('e')
        await click('ここを帰還先にする')
        await page.clock.fastForward(135)
        await expect(notice).toHaveText('帰還先に決めた')
        await shot('bed')
        async function rest(hour: string) {
          await press('e')
          await click('6時間休む')
          await page.clock.fastForward(135)
          await expect(progress).toContainText('あと6時間')
          // 30 Hzで27,000 tick。1回の更新は最大4 × 8 tick、最後だけ24 tick。
          // 時計を止めたまま、順番を待っている別の撮影にも譲る。
          for (let n = 1; n <= 13; n++) {
            // oxlint-disable-next-line no-await-in-loop
            await walk([], 64)
            // oxlint-disable-next-line no-await-in-loop
            await expect(progress).toContainText('休息中')
            // oxlint-disable-next-line no-await-in-loop
            if (n === 7) await shot('sleep-' + hour)
            // oxlint-disable-next-line no-await-in-loop
            await turn()
          }
          await walk([], 11)
          await expect(progress).toBeEmpty()
          await expect(notice).toHaveText('目が覚めた')
          await expect(page.locator('#autosave')).toHaveText('保存しました', { timeout: 30000 })
          await expect(clock).toContainText(hour + ':')
          console.log('起床', await clock.textContent())
          await shot('wake-' + hour)
        }
        async function meal() {
          await press('1')
          await page.clock.fastForward(135)
          await expect(notice).toHaveText('水を一口飲んだ')
          await press('2')
          await page.clock.fastForward(135)
          await expect(notice).toHaveText('パンを食べた')
        }
        await rest('20')
        await meal()
        await rest('02')
        await meal()
        await rest('08')
        await expect(clock).toContainText('2日目')
        held[0] = '2口'
        held[1] = '未携行'
      }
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
      if (remap) {
        expect(g.player.stamina).toBe(100)
        expect(g.noises.some((sound) => sound.name === '振りかぶる')).toBe(false)
      }
      expect(g.player.items.find((s) => s.item === 'flask')?.water).toBe(dawn ? 2 : 4)
      const supply = (item: string) =>
        g.player.items.filter((s) => s.item === item).reduce((sum, s) => sum + s.count, 0)
      expect(supply('bread')).toBe(dawn ? 0 : 2)
      if (dawn) {
        console.log(
          '朝の記録',
          g.generatorVersion,
          g.time,
          g.weather,
          g.player.bed,
          g.player.hp,
          g.player.water,
          g.player.food,
        )
        expect(g.player.bed).toBe('D-h0-33')
        expect(g.player.rest).toBe(0)
        expect(g.player.restBed).toBeUndefined()
        expect(g.player.hp).toBe(100)
        expect(g.player.wet).toBe(0)
        expect(g.tick).toBeGreaterThan(81000)
        expect(g.tick).toBeLessThan(82000)
        expect(g.player.water).toBeCloseTo(65 + 50 - (4 * g.tick) / 4500, 5)
        expect(g.player.food).toBeCloseTo(60 + 50 - (2.5 * g.tick) / 4500, 5)
      }
      expect(supply('clean')).toBe(2)
      expect(supply('cloth')).toBe(2)
      expect(supply('bandage')).toBe(job === '修道騎士' ? 2 : 0)
      expect(g.props.find((b) => b.id === 'D-h0-0')?.open).toBe(false)
      expect(g.props.find((b) => b.house === 'D-h0' && b.name === '裏木戸')?.barred).toBe(true)
      await page.reload()
      await click('続きから')
      await expect(page.locator('#world')).toHaveAttribute('aria-label', /農家/, { timeout: 30000 })
      if (dawn) await expect(page.locator('#clock')).toContainText('2日目　08:')
      await page.keyboard.press('Tab')
      await expect(page.locator('.bag-lists')).toContainText('清潔な布')
      await expect(notes).toHaveText(held)
      await shot('resume')
      if (remap) {
        await page.keyboard.press('Escape')
        await page.keyboard.press('ShiftLeft')
        await expect(page.getByRole('heading', { name: '旅の地図' })).toBeVisible()
      }
      expect(errors).toEqual([])
    },
  )
}
