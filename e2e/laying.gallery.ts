import { front, test, seasoned, walk } from './turn'
import { projection } from '../src/view/projection'
import { expect } from '@playwright/test'

test('井戸から農家を経て納屋へ歩き、運んだ板を置いた格子に床を敷く', async ({
  page,
  turn,
}, info) => {
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.addInitScript(() =>
    localStorage.setItem('road-settings', JSON.stringify({ low: true, scale: 125 })),
  )
  await page.clock.install()
  await page.goto('/')
  const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click()
  const key = (k: string) => page.keyboard.press(k)
  const select = (id: string) => page.locator('.bag-list [data-id="' + id + '"]').click()
  const shot = (name: string) => page.screenshot({ path: info.outputPath(name + '.png') })
  const go = async (n: number, ...keys: string[]) => {
    await Promise.all(keys.map((k) => page.keyboard.down(k)))
    // oxlint-disable-next-line no-await-in-loop
    for (let i = 0; i < n; i++) await page.clock.fastForward(135)
    await Promise.all(keys.map((k) => page.keyboard.up(k)))
  }
  // 家の屋根に隠れない、通りの北の空き地。
  const site = { x: 522.5, y: 1507.5 }
  await click('世界を選ぶ')
  await click('新しい世界を作る')
  await page.getByLabel('シード').fill('518')
  await click('工兵')
  await click('アルブルック村へ')
  await expect(page.locator('#place')).toHaveText('アルブルック村', { timeout: 60000 })
  await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 60000)))
  await seasoned(page)
  const well = await page.evaluate(
    () =>
      window.road.props
        .filter((b) => b.name === '井戸' && b.id.startsWith('D-'))
        .toSorted((a, b) => a.y - b.y)[0]!.id,
  )
  await walk(page, await front(page, well), { near: 0.15 })
  await key('e')
  await go(14)
  expect(
    await page.evaluate(() => window.road.player.items.find((s) => s.item === 'flask')?.water),
  ).toBe(4)
  // ティルの納屋の戸は閉まっている。
  await walk(page, { x: 524, y: 1513.95 }, { near: 0.15 })
  await go(1)
  await expect(page.locator('#prompt')).toContainText('板戸を開ける')
  await key('e')
  await go(14)
  await walk(page, await front(page, 'D-h1-35'), { near: 0.15 })
  await key('r')
  await key('e')
  await select('start-mallet')
  await click('外す')
  const boards = await page.evaluate(() =>
    window.road.props.find((b) => b.id === 'D-h1-35')!.items.find((s) => s.item === 'plank')!,
  )
  expect(boards.count).toBe(2)
  await select(boards.id)
  await click('両手で持つ')
  await turn()
  await key('Escape')
  await walk(page, site, { near: 0.15 })
  await key('Tab')
  await select(boards.id)
  await click('置く')
  await select('start-mallet')
  await click('装備')
  await key('Escape')
  await walk(page, { x: site.x, y: site.y - 1.2 }, { near: 0.15 })
  const state = () =>
    page.evaluate(
      ({ id, x, y }) => {
        const g = window.road
        const bag = g.props.find((b) => b.items.some((s) => s.id === id))
        const floor = g.props.find((b) => b.kind === 'floor' && b.x === x && b.y === y)
        return {
          boards: bag?.items.find((s) => s.id === id)?.count ?? 0,
          floor: floor?.hp ?? 0,
          tool: g.player.items.find((s) => s.slot === 'hand')?.item,
        }
      },
      { id: boards.id, ...site },
    )
  expect(await state()).toEqual({ boards: 2, floor: 0, tool: 'mallet' })
  await key('b')
  await page.getByRole('button', { name: /^床/ }).click()
  const aim = async () => {
    const { x, y } = await page.evaluate(() => window.road.player)
    const v = projection(30, 24).project(site.x - x, site.y - y, 0)
    return [640 + 2 * v.x, 360 + 2 * v.y] as const
  }
  await page.mouse.move(...(await aim()))
  await go(1)
  await shot('plans')
  const prompt = await page.locator('#prompt').textContent()
  await page.mouse.click(...(await aim()))
  await go(1)
  await shot('work')
  await turn()
  expect(prompt).toContain('板×2　置いた束を使う')
  await expect(page.locator('#progress')).toContainText('床を作る')
  // 近くの死者が槌の音に気付いて寄ってきたところから。殴られて作業は中断し、材料は残る。
  const foe = await page.evaluate(({ x, y }) => {
    const g = window.road
    const dead = g.actors.find((a) => a.id === 'D-dead0')!
    const spot = { x: x + 2.6, y, floor: 0 }
    Object.assign(dead, spot, {
      home: spot,
      search: 900,
      target: { ...g.player },
    })
    return dead.id
  }, site)
  await go(29)
  await shot('interrupted')
  await expect(page.locator('#notice')).toContainText(/作業を中断した|噛まれた/)
  expect(await state()).toEqual({ boards: 2, floor: 0, tool: 'mallet' })
  await key('r')
  // 手斧に持ち替え、寄ってきた一体だけを倒す。
  for (let i = 0; i < 12; i++) {
    // oxlint-disable-next-line no-await-in-loop
    const gap = await page.evaluate((id) => {
      const { player, actors } = window.road
      const a = actors.find((b) => b.id === id)!
      return a.hp > 0 ? { x: a.x - player.x, y: a.y - player.y } : undefined
    }, foe)
    if (!gap) break
    const v = projection(30, 24).project(gap.x, gap.y, 0)
    // oxlint-disable-next-line no-await-in-loop
    await page.mouse.click(640 + 2 * v.x, 360 + 2 * v.y)
    // oxlint-disable-next-line no-await-in-loop
    await go(8)
  }
  await turn()
  await key('r')
  expect(await state()).toEqual({ boards: 2, floor: 0, tool: 'mallet' })
  await key('b')
  await page.getByRole('button', { name: /^床/ }).click()
  await page.mouse.click(...(await aim()))
  await go(29)
  expect((await state()).boards).toBe(2)
  await go(1)
  await shot('placed')
  expect(await state()).toEqual({ boards: 0, floor: 60, tool: 'mallet' })
})
