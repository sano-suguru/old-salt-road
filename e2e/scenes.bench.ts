import { test, expect } from '@playwright/test'
import { writeFileSync } from 'node:fs'
import { platform, release, totalmem } from 'node:os'
import { places } from './places'

const quick = process.env.OSR_BRIEF === '1'
const seconds = quick ? 4 : 90,
  warm = quick ? 1 : 15
for (const width of quick ? [1280] : [1280, 1920])
  for (const place of Object.keys(places))
    for (const quality of ['通常', '軽量'])
      for (let n = 1; n <= (quick ? 1 : 3); n++) {
        test([width, place, quality, n].join(' '), async ({ page, browser }, info) => {
          const errors: string[] = []
          page.on('pageerror', (e) => errors.push(e.message))
          await page.setViewportSize({ width, height: (width * 9) / 16 })
          await page.goto(
            '/?place=' +
              place +
              '&warm=' +
              warm +
              '&seconds=' +
              seconds +
              (quality === '軽量' ? '&low' : ''),
          )
          await expect(page.locator('#hud')).toBeVisible({ timeout: 45000 })
          const r = await page.waitForFunction(() => Reflect.get(window, 'report'), null, {
            timeout: 155000,
          })
          const data = await r.jsonValue()
          const result = {
            ...data,
            quick,
            n,
            os: platform() + ' ' + release(),
            bytes: totalmem(),
            browser: browser.version(),
            power: process.env.OSR_POWER ?? '不明',
            errors,
          }
          writeFileSync(info.outputPath('result.json'), JSON.stringify(result, null, 2))
          await page
            .locator('#world')
            .screenshot({ path: info.outputPath('scene.png'), style: '#menu {visibility:hidden}' })
          expect(errors).toEqual([])
          expect(data.lost).toBe(false)
          expect(data.error).toBe(0)
          expect(data.traffic.maxNodes).toBeLessThanOrEqual(1500)
          expect(data.traffic.maxSight).toBeLessThanOrEqual(48)
          expect(data.drawn).toBe(data.crowd)
          if (place === 'siege') expect(data.broken).toBeGreaterThan(0)
          if (place === 'village') expect(data.end).not.toEqual(data.origin)
          const click = (name: string) =>
            page.getByRole('button', { name, exact: true }).first().click()
          await click('保存してタイトルへ')
          await click('続きから')
          await expect(page.locator('#hud')).toBeVisible({ timeout: 25000 })
          await page.keyboard.press('Escape')
          const download = page.waitForEvent('download')
          await click('書き出す')
          const stream = await (await download).createReadStream()
          const chunks: Buffer[] = []
          for await (const b of stream) chunks.push(b)
          const g = JSON.parse(Buffer.concat(chunks).toString())
          expect(g.tick).toBeGreaterThanOrEqual(data.ticks)
          expect(g.actors.length).toBe(data.actors)
          expect(errors).toEqual([])
        })
      }
