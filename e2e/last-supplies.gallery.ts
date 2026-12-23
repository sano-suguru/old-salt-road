import { expect } from '@playwright/test'
import { test } from './turn'

test('再出発してクプファー鉱山の廃材と林の倒木を素手で拾う', async ({ page }, info) => {
  test.slow()
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.clock.install()
  await page.goto('/')
  const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click()
  await click('世界を選ぶ')
  await click('新しい世界を作る')
  await page.getByLabel('シード').fill('518')
  await click('工兵')
  await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 60000)))
  await click('アルブルック村へ')
  await expect(page.locator('#hud')).toBeVisible({ timeout: 60000 })
  const shot = async (key: string) => {
    await page.clock.fastForward(80)
    await page.screenshot({ path: info.outputPath(key + '.png') })
  }
  // 死亡直前と各集落への移動だけを省略。両手を空け、クプファー鉱山から林の順に拾う。
  await page.evaluate(async () => {
    const { step, respawn } = await import('../src/game/simulation.ts')
    const g = window.road
    Object.assign(g.player, { hp: 1, bleeding: true, bleedTicks: 89 })
    step(g, { x: 0, y: 0, aim: g.spawn, guard: false, push: false, attack: false, run: false })
    respawn(g, '工兵')
    if (g.player.items.length !== 2) throw Error('再出発できなかった')
  })
  await page.mouse.wheel(0, -100)
  async function take(kind: 'scrap' | 'log', item: 'iron' | 'log', count: number) {
    await page.evaluate(async (key) => {
      const { step } = await import('../src/game/simulation.ts')
      const g = window.road
      const b = g.props.find((t) => t.kind === key && t.name !== '流木')!
      Object.assign(g.player, { x: b.x - 2.15, y: b.y + 0.5 })
      for (let i = 0; i < 12; i++)
        step(g, { x: 1, y: 0, aim: b, run: false, attack: false, push: false, guard: false })
    }, kind)
    await shot(kind)
    await expect(page.locator('#prompt')).toContainText(
      item === 'iron' ? '鉄片×2　0.5 kg' : '丸太×1　5 kg・両手',
    )
    await page.keyboard.press('e')
    await shot(kind + '-taken')
    await expect(page.locator('#prompt')).toContainText('次は3日目')
    const found = await page.evaluate(
      (id) => window.road.player.items.find((s) => s.item === id)?.count,
      item,
    )
    expect(found).toBe(count)
  }
  await take('scrap', 'iron', 2)
  await take('log', 'log', 1)
})
