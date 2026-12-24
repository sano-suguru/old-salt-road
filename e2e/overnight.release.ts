import { readFile, writeFile } from 'node:fs/promises'
import { expect } from '@playwright/test'
import { test } from './turn'
import type { Game } from '../src/game/model'
import { generatorVersion } from '../src/world/version'

const days = Number(process.env.OSR_REVISIT)
const tomorrow = process.env.OSR_TOMORROW === '1'
const day = days + Number(tomorrow)
const homes = [
  { place: 'アルブルック村', folder: 'homecoming' },
  { place: 'ケーラーの森', folder: 'camp' },
] as const

function check(g: Game, folder: string, first: Game) {
  expect(g.generatorVersion).toBe(generatorVersion)
  expect(g.seed).toBe(518)
  // 遠征の後から暮らし始めるので、一日目の終わりの保存から数える。
  expect(Math.floor(g.tick / 108000) - Math.floor(first.tick / 108000)).toBe(day - 1)
  const p = g.player
  expect(p.hp).toBeGreaterThan(0)
  const bed = g.props.find((b) => b.id === p.bed)!
  expect(bed.hp).toBeGreaterThan(0)
  const home = g.houses.find((h) => h.id === bed.house)!
  // 村では10日目に取引を、20日目に装備を失っている。
  const village = folder === 'homecoming'
  for (const a of g.actors.filter((b) => b.id.endsWith('-resident')))
    if (village && day >= 10) expect(a.diedAt).toBeDefined()
  expect(g.props.filter((b) => b.name === '遺された荷')).toHaveLength(village && day >= 20 ? 1 : 0)
  if (village) {
    expect(g.props.find((b) => b.name === '城門' && b.kind === 'facility')?.open).toBe(true)
    expect(g.props.find((b) => b.items.some((s) => s.id === 'start-flint'))?.kind).toBe('cart')
  }
  return home.name
}

if (process.env.OSR_REVISIT) {
  if (days !== 2 && days !== 30) throw Error('OSR_REVISIT は予行の2か通しの30を指定')
  for (const { folder, place } of homes) {
    test(
      day + '日経過後の' + place + 'で家の印を' + (tomorrow ? '外して歩く' : '付けて保存する'),
      async ({ page }, info) => {
        test.slow()
        const root = 'coverage/' + folder + '/'
        const path = root + (tomorrow ? 'tomorrow-' : 'day-') + days + '.json'
        const text = await readFile(path, 'utf8')
        const source: Game = JSON.parse(text)
        const name = check(source, folder, JSON.parse(await readFile(root + 'day-1.json', 'utf8')))
        const errors: string[] = []
        page.on('pageerror', (e) => errors.push(e.message))
        const click = (label: string) =>
          page.getByRole('button', { name: label, exact: true }).first().click({ timeout: 25000 })
        const press = (key: string) => page.keyboard.press(key)
        async function exportWorld() {
          const file = page.waitForEvent('download')
          await click('書き出す')
          return readFile(await (await file).path(), 'utf8')
        }
        await page.clock.install()
        await page.goto('/')
        expect(await page.evaluate(() => 'road' in window)).toBe(false)
        await click('世界を選ぶ')
        const picker = page.waitForEvent('filechooser')
        await click('取り込む')
        await (await picker).setFiles(path)
        await expect(page.getByRole('button', { name: '続きから' })).toBeEnabled({ timeout: 25000 })
        await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 60000)))
        await click('続きから')
        await expect(page.locator('#hud')).toBeVisible({ timeout: 25000 })
        await press('Escape')
        expect((await exportWorld()) === text, '取込直後の全記録').toBe(true)
        await click('再開')
        // 最終日の確定tickで「家」を記す。この枠の再読込後の書き出しを翌日へ渡す。
        await press('m')
        await expect(page.locator('.map')).toContainText(name + '　地上')
        const note = page.locator('.map').getByRole('status')
        if (tomorrow) {
          await click('次の印')
          await expect(note).toHaveText('家　1 / 1')
        } else await click('家')
        await page.locator('.map canvas').click({ button: 'right' })
        await expect(note).toHaveText(tomorrow ? '印を消した' : '家の印を付けた')
        await press('Escape')
        if (tomorrow) {
          await page.keyboard.down('a')
          await page.clock.fastForward(135)
          await page.keyboard.up('a')
        } else await page.clock.fastForward(16)
        await expect(page.locator('#world')).toHaveAttribute(
          'aria-label',
          RegExp(place + '　' + name),
        )
        await page.screenshot({ path: info.outputPath(folder + '.png') })
        await press('Escape')
        const paused = await exportWorld()
        const g: Game = JSON.parse(paused)
        if (tomorrow) {
          expect(g.tick).toBe(source.tick + 4)
          expect(g.time).toBeCloseTo(source.time + 3.2)
          expect(g.player.items).toEqual(source.player.items)
          expect(g.player.bed).toBe(source.player.bed)
          expect(g.marks).toHaveLength(0)
          for (const key of ['props', 'houses', 'roads'] as const)
            expect(JSON.stringify(g[key]) === JSON.stringify(source[key]), key).toBe(true)
        } else {
          expect(g.marks).toHaveLength(1)
          expect(g.marks[0]?.kind).toBe('家')
          expect(JSON.stringify({ ...g, marks: source.marks }) === text, '家の印のみ追加').toBe(
            true,
          )
        }
        await click('保存してタイトルへ')
        await expect(page.getByRole('button', { name: '続きから' })).toBeEnabled({ timeout: 25000 })
        await page.reload()
        await click('続きから')
        await expect(page.locator('#hud')).toBeVisible({ timeout: 25000 })
        await press('Escape')
        const loaded = await exportWorld()
        expect(loaded === paused, '再起動後の全記録').toBe(true)
        if (!tomorrow) await writeFile(root + 'marked-' + days + '.json', loaded)
        console.log(place, name, g.generatorVersion, g.tick, g.player.job, g.player.bed, g.marks)
        expect(errors).toEqual([])
      },
    )
  }
}
