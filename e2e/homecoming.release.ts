import { readFile } from 'node:fs/promises'
import { expect } from '@playwright/test'
import { test } from './turn'
import type { Game } from '../src/game/model'

const furniture = (g: Game) =>
  g.props
    .filter((b) => b.house || b.id.startsWith('B-rampart-'))
    .map((b) => [b.id, b.kind, b.x, b.y, b.hp, b.barred, b.open])

for (const [snapshot, place] of [
  ['pilgrim/returned', '全武器の旅'],
  ['loss/dinner', '住民を失った村'],
  ['legacy/8', '旧版8の農家'],
  ['legacy/9', '旧版9の石橋村'],
] as const) {
  test('帰宅後の保存と再開　' + place, async ({ page }, info) => {
    const legacy = snapshot.startsWith('legacy/')
    test.skip(
      legacy ? !process.env.OSR_LEGACY_TRIPS : !process.env.OSR_JOURNEYS,
      '帰宅した旅の保存を用意した場合に実行',
    )
    const path = 'coverage/' + snapshot + '.json'
    const source: Game = JSON.parse(await readFile(path, 'utf8'))
    const lost = snapshot === 'loss/dinner' || snapshot === 'legacy/8'
    const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click()
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(e.message))
    await page.clock.install()
    await page.goto('/')
    expect(await page.evaluate(() => 'road' in window)).toBe(false)
    await click('世界を選ぶ')
    const picker = page.waitForEvent('filechooser')
    await click('取り込む')
    await (await picker).setFiles(path)
    await expect(page.getByRole('button', { name: '続きから' })).toBeEnabled({ timeout: 20000 })
    await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 60000)))
    await click('続きから')
    await expect(page.locator('#hud')).toBeVisible()
    await page.keyboard.press('f')
    await page.clock.fastForward(120)
    await expect(page.locator('#place')).toContainText(lost ? '農家' : '石橋村')
    await page.screenshot({ path: info.outputPath('village.png') })
    await page.keyboard.press('Escape')
    await click('保存してタイトルへ')
    await click('世界を選ぶ')
    const download = page.waitForEvent('download')
    await click('書き出す')
    const saved: Game = JSON.parse(await readFile(await (await download).path(), 'utf8'))
    expect(saved.tick).toBeGreaterThan(source.tick)
    expect(saved.player.items).toEqual(source.player.items)
    const traders = saved.actors.filter((a) => a.id.endsWith('-resident'))
    expect(traders).toHaveLength(3)
    expect(traders.every((a) => (lost ? a.hp === 0 : a.hp > 0))).toBe(true)
    expect(saved.props.find((b) => b.items.some((s) => s.id === 'start-flint'))?.kind).toBe('cart')
    expect(saved.props.some((b) => b.kind === 'boat' && b.stage)).toBe(true)
    if (legacy) {
      // 旧版の宿と旅の道を、読み直した際に現在の配置で上書きしない。
      expect(saved.generatorVersion).toBe(snapshot === 'legacy/8' ? 8 : 9)
      expect(furniture(saved)).toEqual(furniture(source))
      expect(saved.props.some((b) => b.house === 'D-h0' && b.name === '裏木戸')).toBe(false)
      expect(saved.props.filter((b) => b.id.startsWith('B-rampart-'))).toHaveLength(
        snapshot === 'legacy/8' ? 0 : 36,
      )
    }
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
    await click('読み込む')
    await expect(page.locator('#hud')).toBeVisible()
    await page.clock.fastForward(120)
    await expect(page.locator('#place')).toContainText('石橋村')
    expect(errors).toEqual([])
  })
}
