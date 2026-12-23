import { expect, type Locator } from '@playwright/test'
import { kit, mass, capacity, slots, label } from '../src/game/catalog'
import { test } from './turn'

async function fits(panel: Locator) {
  await expect(panel).toBeInViewport({ ratio: 1 })
  const excess = await panel.evaluate((el) =>
    [el, ...el.querySelectorAll('.kit,.jobs,.issue,.tactics')].map((p) =>
      Math.max(0, p.scrollHeight - p.clientHeight, p.scrollWidth - p.clientWidth),
    ),
  )
  expect(Math.max(...excess)).toBe(0)
}

test('縮小した画面で戦闘職を比較し、矢印で選んだ職と支給品を引き継ぐ', async ({ page }, info) => {
  const button = (name: string) => page.getByRole('button', { name, exact: true }).first()
  const group = page.getByRole('group', { name: '戦闘職' })
  const pack = page.locator('.outfit')
  const seed = page.getByLabel('シード')
  await page.setViewportSize({ width: 640, height: 360 })
  await page.addInitScript(() =>
    localStorage.setItem('road-settings', JSON.stringify({ scale: 150 })),
  )
  await page.goto('/')
  await fits(page.locator('.intro'))
  await expect(button('設定')).toBeInViewport({ ratio: 1 })
  await button('設定').click()
  const size = page.getByRole('slider', { name: '表示倍率' })
  await expect(size).toHaveValue('150')
  await size.fill('125')
  await size.fill('150')
  await button('戻る').click()
  await button('世界を選ぶ').click()
  await fits(page.locator('.worlds'))
  await button('新しい世界を作る').click()
  await expect(group.locator('canvas')).toHaveCount(4)
  await expect(pack.locator('.rations')).toContainText('革袋（水1口）')
  await button('弓兵').hover()
  await expect(button('従士')).toHaveAttribute('aria-pressed', 'true')
  await expect(button('弓兵')).toHaveAttribute('aria-pressed', 'false')
  await button('従士').focus()
  async function checkJob(job: Parameters<typeof kit>[0], hint: string) {
    if (job !== '従士') await page.keyboard.press('ArrowRight')
    await expect(button(job)).toBeFocused()
    await expect(group.getByRole('button', { pressed: true })).toHaveAccessibleName(job)
    await expect(pack.locator('.tactics')).toContainText(hint)
    const items = kit(job)
    const all = (['従士', '弓兵', '工兵', '修道騎士'] as const).map((name) => kit(name))
    const list = items
      .filter((s) => !all.every((gear) => gear.some((t) => t.id === s.id)))
      .map((s) => label(s.item) + (s.count > 1 ? '×' + s.count : ''))
    await expect(pack.locator('.issue span')).toHaveText(list)
    await expect(pack.locator('.load')).toHaveText(
      '総重量 ' + mass(items) / 1000 + ' kg　／　空き ' + (capacity(items) - slots(items)) + ' 枠',
    )
    await fits(pack)
  }
  await checkJob('従士', '20→15')
  await checkJob('弓兵', '0.55秒')
  await checkJob('工兵', '10→15')
  await checkJob('修道騎士', '0.8秒')
  await seed.fill('4294967296')
  await seed.press('Enter')
  await expect(pack.getByRole('alert')).toContainText('4294967295')
  await expect(seed).toHaveAttribute('aria-invalid', 'true')
  await fits(pack)
  await page.screenshot({ path: info.outputPath('correct.png') })
  async function resize(width: number, height: number) {
    await page.setViewportSize({ width, height })
    await fits(pack)
    await expect(button('アルブルック村へ')).toBeInViewport({ ratio: 1 })
  }
  await resize(854, 480)
  await resize(1280, 720)
  await resize(1366, 768)
  await button('修道騎士').press('ArrowRight')
  await expect(button('従士')).toBeFocused()
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('ArrowLeft')
  await expect(button('工兵')).toBeFocused()
  await seed.fill('518')
  await expect(pack.getByRole('alert')).toBeHidden()
  await seed.press('Enter')
  await expect(page.locator('#place')).toHaveText('アルブルック村', { timeout: 45000 })
  const actual = await page.evaluate(() => {
    const { player } = window.road
    return [
      window.road.seed,
      player.job,
      player.items.map((s) => [s.item, s.slot ?? '', s.count, s.water ?? 0]),
    ]
  })
  expect(actual).toEqual([
    518,
    '工兵',
    kit('工兵').map((s) => [s.item, s.slot ?? '', s.count, s.water ?? 0]),
  ])
})
