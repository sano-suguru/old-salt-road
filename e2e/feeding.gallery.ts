import { expect } from '@playwright/test'
import { withCaptions, test } from './turn'

test('アルブルック村の墓標の間で押し返し、食事を再開する音を聞く', async ({ page }, info) => {
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.clock.install()
  await withCaptions(page)
  await page.goto('/')
  const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click()
  await click('世界を選ぶ')
  await click('新しい世界を作る')
  await page.getByLabel('シード').fill('518')
  await click('従士')
  await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 60000)))
  await click('アルブルック村へ')
  await expect(page.locator('#hud')).toBeVisible({ timeout: 60000 })
  await page.evaluate(async () => {
    const { wound } = await import('../src/game/strikes.ts')
    const g = window.road
    Object.assign(g.player, { x: 586.2, y: 1487 })
    const body = g.actors.find((a) => a.id === 'D-dead2')!
    wound(g, body, body.hp)
  })
  async function read(name: string) {
    const result = await page.evaluate(() => {
      const g = window.road
      const a = g.actors.find((b) => b.id === 'm1')!
      const corpse = g.actors.find((b) => b.id === 'D-dead2')!
      return {
        tick: g.tick,
        hp: g.player.hp,
        d: Math.hypot(a.x - corpse.x, a.y - corpse.y),
        feast: a.combat?.feast,
        sounds: g.noises.filter((n) => n.name === '骨を噛む').map((n) => n.tick),
        caption: document.querySelector('#caption')?.textContent,
      }
    })
    console.log(name + ' ' + JSON.stringify(result))
    await page.screenshot({ path: info.outputPath(name + '.png') })
    return result
  }
  async function frames(...times: number[]) {
    // oxlint-disable-next-line no-await-in-loop
    for (const time of times) await page.clock.fastForward(time)
  }
  // 23 tick目に食事を始め、10 tick走ってから左へ曲がり、7 tickで止まる。
  await frames(134, 134, 134, 134, 134, 100)
  expect(await read('meal')).toMatchObject({ tick: 23, feast: 120, caption: '左奥・骨を噛む' })
  await page.keyboard.down('ShiftLeft')
  await page.keyboard.down('w')
  await frames(134, 134, 67)
  await page.keyboard.down('a')
  await frames(134, 100)
  await page.keyboard.up('a')
  await page.keyboard.up('w')
  await page.keyboard.up('ShiftLeft')
  await page.mouse.move(560, 400)
  await page.keyboard.press('Space')
  await frames(34)
  const push = await read('push')
  expect(push.feast).toBeUndefined()
  expect(push.d).toBeGreaterThan(1)
  expect(push.caption).toBe('足元・押し返す')
  await frames(100)
  const again = await read('again')
  expect(again.d).toBeLessThan(1)
  expect(again).toMatchObject({
    tick: 44,
    feast: 120,
    sounds: [23, 44],
    hp: 100,
    caption: '左手前・骨を噛む',
  })
})
