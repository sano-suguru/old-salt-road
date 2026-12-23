import { test, seasoned, swing } from './turn'
import { expect } from '@playwright/test'

test('井戸から農家へ歩き、戸を開けずに長押しで解体を調べる', async ({ page }, info) => {
  await page.addInitScript(() =>
    localStorage.setItem('road-settings', JSON.stringify({ scale: 125, low: true })),
  )
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.clock.install()
  await page.goto('/')
  const click = (name: string | RegExp) => page.getByRole('button', { name }).first().click()
  const key = (k: string) => page.keyboard.press(k)
  const shot = (name: string) => page.screenshot({ path: info.outputPath(name + '.png') })
  const frames = async (n: number, ...keys: string[]) => {
    await Promise.all(keys.map((k) => page.keyboard.down(k)))
    // oxlint-disable-next-line no-await-in-loop
    for (let i = 0; i < n; i++) await page.clock.fastForward(135)
    await Promise.all(keys.map((k) => page.keyboard.up(k)))
  }
  await click('世界を選ぶ')
  await click('新しい世界を作る')
  await page.getByLabel('シード').fill('518')
  await click('アルブルック村へ')
  await expect(page.locator('#place')).toHaveText('アルブルック村', { timeout: 60000 })
  await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 60000)))
  await seasoned(page)
  const read = () =>
    page.evaluate(() => {
      const g = window.road,
        b = g.props.find((part) => part.kind === 'door' && part.house === 'D-h0')!
      return {
        tick: g.tick,
        open: !!b.open,
        hp: b.hp,
        prompt: document.querySelector('#prompt')!.textContent,
        menu: document.querySelector('#menu h2')?.textContent ?? '',
        water: g.player.items.find((s) => s.item === 'flask')!.water,
      }
    })
  await frames(10, 'a', 'w')
  await key('e')
  await frames(14, 'd')
  const before = await read()
  console.log('農家', before)
  expect(before).toMatchObject({ open: false, water: 4 })
  expect(before.prompt).toContain('長押しで手入れ')
  await shot('farm')
  await page.keyboard.down('e')
  await frames(2)
  expect((await read()).menu).toBe('')
  await frames(1)
  const at = await read()
  expect(at.tick - before.tick).toBe(12)
  await page.keyboard.up('e')
  await frames(1)
  const after = await read()
  console.log('12刻目', after)
  await shot('hold')
  expect.soft(at.menu).toBe('調べる')
  expect.soft(after).toMatchObject({ open: false, hp: before.hp, menu: '調べる' })
  await key('Escape')
  await key('b')
  await click(/^床/)
  await page.mouse.move(626, 348)
  await page.keyboard.down('e')
  await frames(4)
  expect((await read()).menu).toBe('')
  await page.mouse.click(626, 348, { button: 'right' })
  await page.keyboard.up('e')
  await frames(1)
  const cancel = await read()
  console.log('建築を右で取り消す', cancel)
  await shot('cancel')
  expect.soft(cancel).toMatchObject({ open: false, hp: before.hp, menu: '' })
  // 短く押したままの右取消でも、離した調査キーが戸に届かない。
  await key('b')
  await click(/^床/)
  await page.keyboard.down('e')
  await page.mouse.click(626, 348, { button: 'right' })
  await page.keyboard.up('e')
  expect(await read()).toMatchObject({ open: false, menu: '' })
  await frames(4, 'e')
  await click(/板戸を外す/)
  await frames(1)
  await expect(page.locator('#progress')).toContainText('を外す')
  await frames(1, 'a')
  expect((await read()).hp).toBe(before.hp)
  await expect(page.locator('#progress')).toBeEmpty()
  await key('e')
  await swing(page)
  expect((await read()).open).toBe(true)
})

test('階段を通る前に選び直し、移動後は押していたキーを引き継がない', async ({ page }, info) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      'road-settings',
      JSON.stringify({ scale: 125, keys: { KeyE: 'KeyG' }, low: true, hints: false }),
    ),
  )
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.clock.install()
  await page.goto('/')
  const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click()
  const key = (k: string) => page.keyboard.press(k)
  const shot = (name: string) => page.screenshot({ path: info.outputPath(name + '.png') })
  const frame = () => page.clock.fastForward(135)
  await click('世界を選ぶ')
  await click('新しい世界を作る')
  await page.getByLabel('シード').fill('518')
  await click('アルブルック村へ')
  await expect(page.locator('#place')).toHaveText('アルブルック村', { timeout: 60000 })
  await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 60000)))
  await seasoned(page)
  // 教会へ向かう行程は省く。階段に立ち、長押しと選択を分ける。
  await page.evaluate(() => {
    const g = window.road
    const b = g.props.find((part) => part.id === 'D-yard')!
    Object.assign(g.player, { x: b.x, y: b.y, floor: b.floor })
  })
  const pos = () =>
    page.evaluate(() => {
      const { x, y, floor, moving } = window.road.player
      return { x, y, floor, moving }
    })
  const prompt = () => page.locator('#prompt').textContent()
  await frame()
  await shot('stairs')
  console.log('階段', await prompt())
  expect(await prompt()).toBe('G　長押しで「通り抜ける」　納骨堂・裏庭の搬入口')
  await key('g')
  expect((await pos()).floor).toBe(0)
  await key('Escape')
  await page.keyboard.down('g')
  await frame()
  await frame()
  await frame()
  await frame()
  await shot('list')
  expect((await pos()).floor).toBe(0)
  await page.keyboard.down('d')
  await click('通り抜ける')
  const arrival = await pos()
  await frame()
  await frame()
  await page.keyboard.up('d')
  await page.keyboard.up('g')
  expect(await pos()).toEqual({ ...arrival, floor: -1, moving: false })
  expect(await page.locator('#menu h2').count()).toBe(0)
  await page.setViewportSize({ width: 640, height: 360 })
  await frame()
  await shot('exit')
  console.log('帰り', await prompt())
  expect.soft(await prompt()).toContain('地上へ')
  await key('g')
  await click('通り抜ける')
  await frame()
  expect((await pos()).floor).toBe(0)
})
