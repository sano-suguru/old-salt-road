import { expect } from '@playwright/test'
import { test, seasoned } from './turn'

test('クプファー鉱山で手斧を上げたまま階段を通り、地上の遮蔽板を傷つけない', async ({
  page,
}, info) => {
  const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click()
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.clock.install()
  await page.goto('/')
  await click('世界を選ぶ')
  await click('新しい世界を作る')
  await page.getByLabel('シード').fill('518')
  await click('工兵')
  await page.clock.pauseAt(new Date((await page.evaluate(() => Date.now())) + 60000))
  await click('アルブルック村へ')
  await expect(page.locator('#hud')).toBeVisible({ timeout: 60000 })
  await seasoned(page)
  // クプファー鉱山までの徒歩だけ省く。斜坑の配置・敵・支給品は生成したまま。
  await page.evaluate(() => {
    const g = window.road
    const b = g.props.find((part) => part.id === 'C-cellar-4')!
    Object.assign(g.player, { x: b.x, y: b.y, floor: b.floor })
  })
  const frame = () => page.clock.fastForward(135)
  const read = () =>
    page.evaluate(() => {
      const g = window.road,
        p = g.player
      return {
        tick: g.tick,
        floor: p.floor,
        wear: p.items.find((s) => s.slot === 'hand')!.wear,
        hp: g.props.find((b) => b.id === 'C-screen-portal')!.hp,
        windup: p.windup ?? 0,
        cooldown: p.cooldown ?? 0,
        swing: !!p.combat?.swing,
        impact: g.noises.some((n) => n.floor === 0 && n.name === '木を叩く'),
      }
    })
  const shot = (name: string) => page.screenshot({ path: info.outputPath(name + '.png') })
  await frame()
  await page.keyboard.press('e')
  await click('通り抜ける')
  await frame()
  expect((await read()).floor).toBe(-1)
  await page.keyboard.down('e')
  await frame()
  await frame()
  // 東を向く。長押しで一覧が開く直前の4 tickで攻撃を開始。
  await page.mouse.click(776, 405)
  await frame()
  await page.keyboard.up('e')
  const before = await read()
  expect(before).toMatchObject({ floor: -1, wear: 50, hp: 60, swing: true })
  expect(before.windup).toBeGreaterThan(0)
  await shot('below')
  await click('通り抜ける')
  const arrival = await read()
  await frame()
  await frame()
  await shot('surface')
  const after = await read()
  console.log({ before, arrival, after })
  expect(after.tick - before.tick).toBeGreaterThanOrEqual(before.windup)
  expect(after).toMatchObject({ floor: 0, wear: 50, hp: 60, windup: 0, swing: false })
  expect(after.impact).toBe(false)
  expect(arrival).toMatchObject({ floor: 0, swing: false, windup: 0, cooldown: before.cooldown })
})
