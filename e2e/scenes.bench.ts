import { expect } from '@playwright/test'
import { test } from './turn'
import { readFileSync, writeFileSync } from 'node:fs'
import { platform, release, totalmem } from 'node:os'
import { places } from './places'
import { counted } from './trials'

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
          // Viteのファイル名に含まれるビルド識別子で、異なる版の集計を防ぐ。
          const build = readFileSync('coverage/measure/index.html', 'utf8').match(
            /src="([^"]+\.js)"/,
          )?.[1]
          const result = {
            ...data,
            build,
            machine: process.env.OSR_GPU,
            recovered: false,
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
          expect(data.low).toBe(quality === '軽量')
          expect(counted(data), '描画枚数と低減段階の内訳').toBe(true)
          expect(data.lost).toBe(false)
          expect(data.error).toBe(0)
          expect(data.traffic.maxNodes).toBeLessThanOrEqual(1500)
          expect(data.traffic.maxSight).toBeLessThanOrEqual(48)
          expect(data.drawn).toBe(data.crowd)
          expect(data.missing).toEqual([])
          if (place === 'fort') {
            expect(data.beasts).toHaveLength(2)
            expect(data.shown.open + data.shown.closed).toBe(data.frames.n)
            if (!quick) {
              expect(data.shown.switches).toBeGreaterThanOrEqual(2)
              expect(data.actions.warn).toBeGreaterThan(0)
              expect(data.actions.dive).toBeGreaterThan(0)
            }
          }
          if (place === 'town') {
            expect(data.beasts).toHaveLength(3)
            expect(data.shown.cart).toBe(data.frames.n)
            expect(data.shown.rain).toBe(data.frames.n)
            expect(data.shown.leastRain).toBeGreaterThan(0)
          }
          if (place === 'chapel' || place === 'siege') expect(data.shown.fire).toBe(data.frames.n)
          if (place === 'woods') {
            expect(data.beasts).toHaveLength(3)
            if (!quick) {
              expect(data.actions.hunt).toBeGreaterThan(0)
              expect(data.actions.feast).toBeGreaterThan(0)
              expect(data.fish).toBeLessThan(3)
            }
          }
          if (place === 'siege') {
            expect(data.broken).toBeGreaterThan(0)
            if (!quick) expect(data.shown.broken).toBeGreaterThan(1)
          }
          if (place === 'village') expect(data.end).not.toEqual(data.origin)
          const click = (name: string) =>
            page.getByRole('button', { name, exact: true }).first().click({ timeout: 30000 })
          // 150体の中央では再開直後の1 tickでも死亡し得る。戦闘を再開する前に
          // 停止時とIndexedDBで確定した全状態を比較し、復帰操作はその後に行う。
          async function exportState() {
            const [download] = await Promise.all([
              page.waitForEvent('download', { timeout: 30000 }),
              click('書き出す'),
            ])
            const stream = await download.createReadStream()
            const chunks: Buffer[] = []
            for await (const b of stream) chunks.push(b)
            return Buffer.concat(chunks).toString()
          }
          const before = await exportState()
          await click('保存してタイトルへ')
          await click('世界を選ぶ')
          const saved = await exportState()
          expect(saved === before, '保存前後で確定した状態が変わった').toBe(true)
          const g = JSON.parse(saved)
          expect(g.tick).toBe(data.ticks)
          expect(g.actors.length).toBe(data.actors)
          await click('読み込む')
          await expect(page.locator('#hud')).toBeVisible({ timeout: 25000 })
          await page.keyboard.press('Escape')
          const again = page.getByRole('button', { name: '同じ世界に戻る' })
          if (await again.isVisible()) {
            await again.click()
            await page.keyboard.press('Escape')
          }
          await expect(page.getByRole('button', { name: '再開', exact: true })).toBeVisible()
          await click('再開')
          await expect(page.locator('#menu.pause')).toHaveCount(0)
          expect(errors).toEqual([])
          result.recovered = true
          writeFileSync(info.outputPath('result.json'), JSON.stringify(result, null, 2))
          // 通し試験は2時間を超える。後続の試行が中断されても同じビルドでの完了分を残す。
          if (!quick)
            console.log(
              '計測完了',
              JSON.stringify({
                place,
                width,
                quality,
                n,
                build,
                frames: data.frames,
                elapsed: data.elapsed,
                ticks: data.ticks,
                levels: data.levels,
                traffic: data.traffic,
                shown: data.shown,
                actions: data.actions,
                fish: data.fish,
                bytes: Buffer.byteLength(saved),
              }),
            )
        })
      }
