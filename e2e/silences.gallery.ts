import { expect } from '@playwright/test'
import { withCaptions, test } from './turn'

test('アルブルック村で死者の振りかぶりを見て保存し、読み直して一撃を受ける', async ({
  page,
}, info) => {
  const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click()
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.clock.install()
  await page.addInitScript(() =>
    localStorage.setItem('road-settings', JSON.stringify({ low: true })),
  )
  await withCaptions(page)
  await page.goto('/')
  await click('世界を選ぶ')
  await click('新しい世界を作る')
  await page.getByLabel('シード').fill('518')
  await click('従士')
  await click('アルブルック村へ')
  await expect(page.locator('#place')).toHaveText('アルブルック村', { timeout: 60000 })
  const now = await page.evaluate(() => Date.now())
  await page.clock.pauseAt(new Date(now + 60000))
  const read = () =>
    page.evaluate(() => {
      const g = window.road
      const a = g.actors.find((other) => other.id === 'D-dead0')!
      return {
        tick: g.tick,
        hp: g.player.hp,
        player: [g.player.x, g.player.y],
        enemy: [a.x, a.y],
        windup: a.windup ?? 0,
        cooldown: a.cooldown ?? 0,
      }
    })
  // 東の家並みまでを省き、通りに出てからは実入力。敵の向き、状態、足音はそのまま。
  await page.evaluate(() => {
    window.road.player.x = 526
  })
  await page.keyboard.down('ShiftLeft')
  await page.keyboard.down('d')
  for (let i = 0; i < 12; i++) {
    // oxlint-disable-next-line no-await-in-loop
    if (i % 2) await page.keyboard.down('s')
    // oxlint-disable-next-line no-await-in-loop
    await page.clock.fastForward(134)
    // oxlint-disable-next-line no-await-in-loop
    if (i % 2) await page.keyboard.up('s')
    // oxlint-disable-next-line no-await-in-loop
    if ((await read()).windup) break
  }
  await page.keyboard.up('d')
  await page.keyboard.up('ShiftLeft')
  const before = await read()
  expect(before.player[0]).toBeGreaterThan(526)
  expect(before.hp).toBe(100)
  expect(before.windup).toBeGreaterThan(0)
  const caption = page.locator('#caption')
  const voice = await caption.textContent()
  expect(voice).toContain('呻き声')
  await page.screenshot({ path: info.outputPath('warning.png') })
  await page.keyboard.press('Escape')
  await click('保存してタイトルへ')
  await expect(page.getByRole('button', { name: '続きから' })).toBeEnabled({ timeout: 30000 })
  await click('続きから')
  await expect(page.locator('#hud')).toBeVisible({ timeout: 30000 })
  expect(await read()).toEqual(before)
  await page.clock.fastForward(35)
  const restored = await read()
  expect(restored.windup).toBe(before.windup - (restored.tick - before.tick))
  expect(await caption.textContent()).toBe(voice)
  await page.screenshot({ path: info.outputPath('reloaded.png') })
  // 戻りの残りtickから、攻撃時刻が保存前の予告と合うかを調べる。
  // oxlint-disable-next-line no-await-in-loop
  for (let i = 0; i < 5; i++) await page.clock.fastForward(134)
  const after = await read()
  expect(after.cooldown).toBe(32 - (after.tick - before.tick - before.windup))
  expect(Math.floor(after.hp)).toBe(87)
  await page.screenshot({ path: info.outputPath('hit.png') })
  console.log({ before, restored, voice, after })
})
