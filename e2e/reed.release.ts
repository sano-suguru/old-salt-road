import { readFile } from 'node:fs/promises'
import type { Game } from '../src/game/model'
import { expect } from '@playwright/test'
import { test } from './turn'

for (const [moment, place] of [
  ['fire', '漁師宅'],
  ['light', '鬼火'],
] as const)
  test('リート沼での滞在　' + place, async ({ page }, info) => {
    test.skip(!process.env.OSR_REEDS, '種518の巡礼で夜霧を待った後に実行')
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(error.message))
    const file = 'coverage/pilgrim/' + moment + '.json'
    // 道中で追跡時間が数tick変わるだけで分をまたぐ。旅の記録から実際の到着分を求める。
    const source: Game = JSON.parse(await readFile(file, 'utf8'))
    const minute = Math.floor(source.time / 60)
    const day = Math.floor(minute / 1440) + 1
    const hour = Math.floor(minute / 60) % 24
    expect([day, hour, source.weather]).toEqual(moment === 'fire' ? [2, 5, '晴れ'] : [8, 22, '霧'])
    if (moment === 'light') expect(minute % 60).toBe(0)
    const time = [hour, minute % 60].map((v) => String(v).padStart(2, '0')).join(':')
    console.log(place, source.tick, source.time, time)
    const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click()
    await page.clock.install()
    await page.goto('/')
    await click('世界を選ぶ')
    const picker = page.waitForEvent('filechooser')
    await click('取り込む')
    await (await picker).setFiles(file)
    await expect(page.getByRole('button', { name: '続きから' })).toBeEnabled({ timeout: 20000 })
    await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 60000)))
    await click('続きから')
    await expect(page.locator('#hud')).toBeVisible()
    // 再開後の1コマ。30 Hzの最初の更新が走る前に照合する。
    await page.clock.fastForward(17)
    await expect(page.locator('#world')).toHaveAttribute(
      'aria-label',
      RegExp(moment === 'fire' ? '漁師宅' : 'リート沼'),
    )
    await expect(page.locator('#clock')).toHaveText(day + '日目　' + time + '　' + source.weather)
    async function capture(heading: number) {
      if (heading !== 30) await page.keyboard.press('f')
      await page.clock.fastForward(120)
      await page.screenshot({ path: info.outputPath(moment + heading + '.png') })
    }
    await capture(30)
    await capture(120)
    await capture(210)
    await capture(300)
    expect(errors).toEqual([])
  })
