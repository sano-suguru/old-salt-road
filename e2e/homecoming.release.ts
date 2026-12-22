import { readFile } from 'node:fs/promises'
import { expect } from '@playwright/test'
import { test } from './turn'
import type { Game } from '../src/game/model'
import { oldTrip, trips } from '../tests/oldtrips'

const lives = (world: Game) => world.actors.map((a) => [a.id, a.hp, a.diedAt, a.items])

function retainsJourney(g: Game, source: Game, version: number) {
  expect(g.generatorVersion).toBe(version)
  expect(g.schemaVersion).toBe(source.schemaVersion)
  expect(g.seed).toBe(source.seed)
  expect(g.template).toBe(source.template)
  expect(g.weather).toBe(source.weather)
  expect(g.repairs).toEqual(source.repairs)
  // 旋回と数tickの停止中は戸、棚、破損、全荷台、道路に変化がない。
  // 全文を比較しつつ、不一致の際に数MBの差分を出さない。
  for (const key of ['houses', 'props', 'roads', 'marks'] as const)
    expect(JSON.stringify(g[key]) === JSON.stringify(source[key]), key).toBe(true)
  expect(lives(g)).toEqual(lives(source))
  expect(g.props.find((b) => b.name === '水車')).toMatchObject(
    version === 7 ? { w: 0.8, h: 0.8 } : { w: 1.25, h: 3.24 },
  )
  expect(g.props.filter((b) => b.id.startsWith('B-rampart-'))).toHaveLength(version < 9 ? 0 : 36)
  expect(g.props.some((b) => b.house === 'D-h0' && b.name === '裏木戸')).toBe(version >= 10)
  expect(g.props.some((b) => b.id.startsWith('bluff-'))).toBe(false)
  expect(g.props.find((b) => b.kind === 'facility' && b.name === '城門')?.open).toBe(true)
  if (version === 10) {
    expect(g.props.filter((b) => b.name === '古い包み')).toHaveLength(5)
    expect(g.props.find((b) => b.id === 'D-h0-32')?.items.some((s) => s.item === 'knife')).toBe(
      true,
    )
  }
}

for (const [snapshot, place] of [
  ['pilgrim/returned', '全武器の旅'],
  ['loss/dinner', '住民を失った村'],
  ...trips,
] as const) {
  test('帰宅後の保存と再開　' + place, async ({ page }, info) => {
    const legacy = typeof snapshot === 'number'
    test.skip(
      legacy ? !process.env.OSR_LEGACY_TRIPS : !process.env.OSR_JOURNEYS,
      '帰宅した旅の保存を用意した場合に実行',
    )
    const text = legacy
      ? oldTrip(snapshot)
      : await readFile('coverage/' + snapshot + '.json', 'utf8')
    const source: Game = JSON.parse(text)
    const lost = snapshot === 'loss/dinner' || snapshot === 8
    const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click()
    async function exportWorld() {
      const download = page.waitForEvent('download')
      await click('書き出す')
      return readFile(await (await download).path(), 'utf8')
    }
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(e.message))
    await page.clock.install()
    await page.goto('/')
    expect(await page.evaluate(() => 'road' in window)).toBe(false)
    await click('世界を選ぶ')
    const picker = page.waitForEvent('filechooser')
    await click('取り込む')
    await (
      await picker
    ).setFiles({ name: 'journey.json', mimeType: 'application/json', buffer: Buffer.from(text) })
    await expect(page.getByRole('button', { name: '続きから' })).toBeEnabled({ timeout: 20000 })
    await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 60000)))
    await click('続きから')
    await expect(page.locator('#hud')).toBeVisible()
    if (legacy) {
      // 世界を開いた直後、最初の固定更新を進める前に取り込んだ記録全文を比較する。
      await page.keyboard.press('Escape')
      expect((await exportWorld()) === text, '取込直後').toBe(true)
      await click('再開')
    }
    await page.keyboard.press('f')
    await page.clock.fastForward(120)
    await expect(page.locator('#place')).toContainText(lost ? '農家' : '石橋村')
    await page.screenshot({ path: info.outputPath('village.png') })
    await page.keyboard.press('Escape')
    const paused = legacy ? await exportWorld() : undefined
    await click('保存してタイトルへ')
    await click('世界を選ぶ')
    const written = await exportWorld()
    if (legacy) expect(written === paused, '再保存した枠').toBe(true)
    const saved: Game = JSON.parse(written)
    expect(saved.tick).toBeGreaterThan(source.tick)
    expect(saved.player.items).toEqual(source.player.items)
    const traders = saved.actors.filter((a) => a.id.endsWith('-resident'))
    expect(traders).toHaveLength(3)
    expect(traders.every((a) => (lost ? a.hp === 0 : a.hp > 0))).toBe(true)
    expect(saved.props.find((b) => b.items.some((s) => s.id === 'start-flint'))?.kind).toBe('cart')
    expect(saved.props.some((b) => b.kind === 'boat' && b.stage)).toBe(true)
    if (legacy) retainsJourney(saved, source, snapshot)
    if (lost) {
      expect(saved.player.food).toBeGreaterThan(60)
      expect(saved.player.items.some((s) => s.item === 'bread')).toBe(false)
    } else if (!legacy) {
      const lines = await readFile('coverage/pilgrim/journey.jsonl', 'utf8')
      const weapons = lines
        .trim()
        .split('\n')
        .map((s) => JSON.parse(s))
        .filter((q) => q.weapon)
      expect(new Set(weapons.map((q) => q.weapon)).size).toBe(16)
      for (const { from, id, weapon } of weapons) {
        const onShelf = saved.props.find((b) => b.id === from)?.items.find((s) => s.id === id)
        expect(onShelf?.item, from).toBe(weapon)
      }
    }
    if (legacy) {
      await page.reload()
      await click('世界を選ぶ')
    }
    await click('読み込む')
    await expect(page.locator('#hud')).toBeVisible()
    if (legacy) {
      await page.keyboard.press('Escape')
      expect((await exportWorld()) === written, '再読込直後').toBe(true)
      await click('再開')
    }
    await page.clock.fastForward(120)
    await expect(page.locator('#place')).toContainText(lost ? '農家' : '石橋村')
    expect(errors).toEqual([])
  })
}
