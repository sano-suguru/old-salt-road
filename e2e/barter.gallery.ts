import { expect } from '@playwright/test'
import { test, seasoned } from './turn'

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.addInitScript(() =>
    localStorage.setItem('road-settings', JSON.stringify({ scale: 125, low: true })),
  )
  await page.clock.install()
  await page.goto('/')
  const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click()
  await click('世界を選ぶ')
  await click('新しい世界を作る')
  await page.getByLabel('シード').fill('518')
  await click('従士')
  await click('アルブルック村へ')
  await expect(page.locator('#place')).toHaveText('アルブルック村', { timeout: 60000 })
  const now = await page.evaluate(() => Date.now())
  await page.clock.pauseAt(new Date(now + 60000))
  await seasoned(page)
})

test('期限切れのパンを残し、足元の一食で渡守から縄をもらう', async ({ page }, info) => {
  // 交換の直前、鍋と古いパンを持った従士が、新しいパンだけを地面に置いた状態。
  await page.evaluate(async () => {
    const { stack } = await import('../src/game/catalog.ts')
    const { transfer } = await import('../src/game/inventory.ts')
    const g = window.road
    const owner = g.actors.find((a) => a.name === 'マティス')!
    const p = g.player
    Object.assign(p, { x: owner.x - 1, y: owner.y })
    p.items.find((i) => i.item === 'bread')!.expires = [g.time - 1]
    p.items.push(stack('pot', 'pot'), stack('fresh', 'bread', 1, g.time))
    transfer(g, 'fresh', null)
  })
  await page.clock.fastForward(135)
  await page.keyboard.press('e')
  const trade = page.getByRole('button', { name: /交換後/ })
  await expect(trade).toBeVisible()
  await page.screenshot({ path: info.outputPath('barter.png') })
  await expect(trade).toContainText('交換後 12.30 kg')
  await expect(trade).toContainText('足元')
  await trade.click()
  await page.clock.fastForward(135)
  await expect(page.locator('#notice')).toContainText('交換後 12.30 kg')
  await page.screenshot({ path: info.outputPath('settled.png') })
  await page.keyboard.press('Tab')
  await expect(page.locator('.bags')).toContainText('12.3 kg / 26 kg　走ると消耗大')
  await expect(page.locator('[data-id="start-bread"]')).toContainText('全て傷み')
  await page.screenshot({ path: info.outputPath('received.png') })
})

test('渡守の前を横切っても別の荷のパンで支払わない', async ({ page }, info) => {
  // 渡守の前にパンを二つ、画面の左右に2 m離して置く。
  await page.evaluate(async () => {
    const { stack } = await import('../src/game/catalog.ts')
    const { transfer } = await import('../src/game/inventory.ts')
    const g = window.road
    const a = g.actors.find((b) => b.name === 'マティス')!
    const p = g.player
    Object.assign(p, { x: a.x + 1.23, y: a.y + 0.13 })
    p.items.push(stack('east', 'bread', 1, g.time))
    transfer(g, 'east', null)
    Object.assign(p, { x: a.x - 0.5, y: a.y + 1.13 })
    transfer(g, 'start-bread', null)
  })
  const frame = () => page.clock.fastForward(135)
  const payment = () =>
    page.evaluate(async () => {
      const { exchangePlan } = await import('../src/game/inventory.ts')
      return exchangePlan(window.road, { bread: 1 }, { rope: 2 }, true).booking?.parts[0]?.id
    })
  const goods = () =>
    page.evaluate(() => {
      const g = window.road
      return {
        bread: g.props
          .filter((b) => b.name === '置いた荷')
          .flatMap((b) => b.items.map((s) => s.id)),
        rope: g.player.items.find((s) => s.item === 'rope')?.count ?? 0,
        traded: g.actors.find((a) => a.name === 'マティス')!.traded ?? null,
      }
    })
  await frame()
  await page.keyboard.press('e')
  const trade = page.getByRole('button', { name: /パン1（足元）と縄2を交換/ })
  await expect(trade).toBeVisible()
  expect(await payment()).toBe('start-bread')
  await page.keyboard.down('d')
  for (let i = 0; i < 7; i++) {
    // oxlint-disable-next-line no-await-in-loop
    await frame()
  }
  await page.keyboard.up('d')
  expect(await payment()).toBe('east')
  await page.screenshot({ path: info.outputPath('choice.png') })
  await trade.click()
  await frame()
  await page.screenshot({ path: info.outputPath('payment.png') })
  expect(await goods()).toEqual({ bread: ['east', 'start-bread'], rope: 0, traded: null })
  await expect(page.locator('#notice')).toContainText('選び直')
  await page.keyboard.press('e')
  await trade.click()
  await frame()
  expect(await goods()).toEqual({ bread: ['start-bread'], rope: 2, traded: 0 })
})

test('初めて会う炭焼きと車大工の話。交換後にも窓の外で渡守の話を聞く', async ({ page }, info) => {
  const notice = page.locator('#notice')
  const frame = () => page.clock.fastForward(135)
  const talk = page.getByRole('button', { name: '土地の話を聞く' })
  const fits = () =>
    notice.evaluate((el) => {
      const above = el.getBoundingClientRect()
      const pane = document.querySelector('.panel')
      if (pane) return above.bottom <= pane.getBoundingClientRect().top
      const name = document.querySelector('#place')!
      const place = name.getBoundingClientRect()
      return (
        (!name.textContent || above.left >= place.right) &&
        above.right <= innerWidth &&
        above.bottom < innerHeight / 2 &&
        el.scrollWidth <= el.clientWidth
      )
    })
  async function ask(id: string, clue: string) {
    await page.evaluate((area) => {
      const { player, actors } = window.road
      const owner = actors.find((a) => a.id === area + '-resident')!
      Object.assign(player, { x: owner.x - 1, y: owner.y })
    }, id)
    await frame()
    await page.keyboard.press('e')
    await talk.click()
    await frame()
    await expect(notice).toContainText(clue)
    expect(await fits()).toBe(true)
    await page.screenshot({ path: info.outputPath(id + '.png') })
  }
  await ask('A', 'クプファー鉱山の炉は、朝八時から夕方四時さ')
  await ask('E', '市場から南へ、車道を行きゃ荷揚げ場だ')
  // 句読点と括弧を含めて39字。最小幅でも持ち物の見出しと重ならない。
  await page.setViewportSize({ width: 640, height: 360 })
  await frame()
  expect(await fits()).toBe(true)
  await page.keyboard.press('Tab')
  await frame()
  await expect(page.locator('.bags')).toBeVisible()
  await expect(notice).toContainText('荷揚げ場')
  expect(await fits()).toBe(true)
  await page.screenshot({ path: info.outputPath('E-narrow-bag.png') })
  await page.keyboard.press('Escape')
  await page.setViewportSize({ width: 1280, height: 720 })
  await ask('F', '浅瀬の縄が張ったら、岸へ戻れ')
  await page.keyboard.press('e')
  await page.getByRole('button', { name: /交換後/ }).click()
  await frame()
  await page.setViewportSize({ width: 640, height: 360 })
  await frame()
  await expect(notice).toContainText('浅瀬の縄が張ったら、岸へ戻れ')
  await expect(notice).toContainText('交換後 11.00 kg')
  expect(await fits()).toBe(true)
  await page.screenshot({ path: info.outputPath('F-narrow.png') })
  await page.keyboard.press('Tab')
  await frame()
  await expect(page.locator('.bags')).toBeVisible()
  expect(await fits()).toBe(true)
  await page.screenshot({ path: info.outputPath('F-narrow-bag.png') })
  await page.keyboard.press('Escape')
  await page.evaluate(() => {
    const g = window.road
    Object.assign(g.player, g.spawn)
    g.time = 18 * 3600
  })
  await frame()
  await page.evaluate(() => {
    const g = window.road
    const owner = g.actors.find((a) => a.id === 'F-resident')!
    const side = Math.sign(owner.home.x - owner.work!.x)
    Object.assign(g.player, { x: owner.home.x + side * 1.27, y: owner.home.y })
  })
  await frame()
  await page.keyboard.press('e')
  await expect(page.getByRole('button', { name: '次は朝六時に来てくれ' })).toBeVisible()
  await talk.click()
  await frame()
  await expect(notice).toContainText('舟を出す前に')
  await expect(notice).toContainText('浅瀬の縄が張ったら、岸へ戻れ')
  expect(await fits()).toBe(true)
  await page.screenshot({ path: info.outputPath('F-narrow-talk.png') })
  await page.keyboard.press('Tab')
  await frame()
  await expect(page.locator('.bags')).toBeVisible()
  expect(await fits()).toBe(true)
  await page.screenshot({ path: info.outputPath('F-narrow-repeat.png') })
  // 同じ窓の内側でも、避難している最中に話を続けない。
  await page.keyboard.press('Escape')
  await page.evaluate(() => {
    const g = window.road
    const owner = g.actors.find((a) => a.id === 'F-resident')!
    owner.refugeUntil = g.tick + 300
  })
  await frame()
  await page.keyboard.press('e')
  const flee = page.getByRole('button', { name: '今は逃げろ' })
  await expect(flee).toBeVisible()
  await expect(talk).toHaveCount(0)
  await flee.click()
  await frame()
  await expect(notice).toHaveText('今は逃げろ')
  await page.screenshot({ path: info.outputPath('F-narrow-flee.png') })
})
