import { readFile, writeFile } from 'node:fs/promises'
import { expect } from '@playwright/test'
import { test } from './turn'
import type { Game } from '../src/game/model'
import { generatorVersion } from '../src/world/version'

const days = Number(process.env.OSR_REVISIT)
const tomorrow = process.env.OSR_TOMORROW === '1'
const day = days + Number(tomorrow)
const homes = [
  { place: 'アルブルック村', name: '農家', house: 'D-h0', folder: 'homecoming' },
  { place: 'ケーラーの森', name: '猟師宅', house: 'A-h12', folder: 'camp' },
] as const

function check(g: Game, house: string) {
  expect(g.generatorVersion).toBe(generatorVersion)
  expect(g.seed).toBe(518)
  expect(g.tick).toBe(day * 108000)
  expect(g.time).toBe(50400 + day * 86400)
  const p = g.player
  expect(p.hp).toBeGreaterThan(0)
  expect(p.bed).toBe(house + '-33')
  const prop = (id: string) => g.props.find((b) => b.id === id)
  expect(prop(p.bed!)?.hp).toBeGreaterThan(0)
  expect(prop(house + '-0')).toMatchObject({ kind: 'door', open: false })
  expect(prop(house + '-0')?.hp).toBeGreaterThan(0)
  const forest = house === 'A-h12'
  const lost = !forest && day >= 10
  const rebuilt = !forest && day >= 20
  const residents = g.actors.filter((a) => a.id.endsWith('-resident'))
  expect(residents).toHaveLength(3)
  for (const a of residents) {
    if (lost) {
      expect(a.hp).toBe(0)
      expect(a.diedAt).toBe(50400 + 9 * 86400 + 0.8)
    } else expect(a.hp).toBeGreaterThan(0)
  }
  const bag = g.props.filter((b) => b.name === '死亡袋')
  expect(bag).toHaveLength(rebuilt ? 1 : 0)
  expect(p.job).toBe(rebuilt ? '工兵' : '従士')
  expect(p.items.some((s) => s.item === 'apple')).toBe(false)
  if (rebuilt) {
    expect(bag[0]?.items.some((s) => s.item === 'sword')).toBe(true)
    expect(p.items.map((s) => s.item)).toEqual(
      expect.arrayContaining(['crudeStaff', 'crudeMallet', 'cloth']),
    )
  }
  if (forest) {
    expect(prop('A-h12-34')?.items).toContainEqual(
      expect.objectContaining({ id: 'A-h9-30-i0', item: 'coat' }),
    )
    expect(p.items.find((s) => s.id === 'start-flask')?.water).toBe(2)
    for (const id of ['A-dead14', 'A-dead22']) expect(g.actors.find((a) => a.id === id)?.hp).toBe(0)
  } else {
    expect(g.props.find((b) => b.name === '城門' && b.kind === 'facility')?.open).toBe(true)
    expect(g.props.find((b) => b.items.some((s) => s.id === 'start-flint'))?.kind).toBe('cart')
    expect(prop('D-h0-32')?.items.some((s) => s.item === 'bread')).toBe(false)
  }
}

if (process.env.OSR_REVISIT) {
  if (days !== 2 && days !== 30) throw Error('OSR_REVISIT は予行の2か通しの30を指定')
  for (const { folder, house, name, place } of homes) {
    test(
      day + '日経過後の' + place + 'で家の印を' + (tomorrow ? '外して歩く' : '付けて保存する'),
      async ({ page }, info) => {
        test.slow()
        const root = 'coverage/' + folder + '/'
        const path = root + (tomorrow ? 'tomorrow-' : 'day-') + days + '.json'
        const text = await readFile(path, 'utf8')
        const source: Game = JSON.parse(text)
        check(source, house)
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
        const title = day + 1 + '日目　14:00'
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
        // 最終日14時の確定tickで「家」を記す。この枠の再読込後の書き出しを翌日へ渡す。
        await press('m')
        await expect(page.locator('.map-live')).toHaveText(title)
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
        await expect(page.locator('#clock')).toHaveText(title + '　' + source.weather)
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
          expect(g.time).toBe(source.time + 3.2)
          expect(g.player.x).toBeLessThan(source.player.x - 0.2)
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
        console.log(place, title, g.generatorVersion, g.tick, g.player.job, g.player.bed, g.marks)
        expect(errors).toEqual([])
      },
    )
  }
}
