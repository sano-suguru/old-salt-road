import { expect } from '@playwright/test'
import { test } from './turn'

test('補強板を射て手斧に持ち替え、支柱を正面から叩く', async ({ page }, info) => {
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.clock.install()
  await page.goto('/')
  const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click()
  await click('世界を選ぶ')
  await click('新しい世界を作る')
  await page.getByLabel('シード').fill('518')
  await click('工兵')
  await page.clock.pauseAt(new Date((await page.evaluate(() => Date.now())) + 60000))
  await click('アルブルック村へ')
  await expect(page.locator('#hud')).toBeVisible({ timeout: 45000 })
  await page.evaluate(async () => {
    const { addProp } = await import('../src/world/space.ts')
    const { stack } = await import('../src/game/catalog.ts')
    const g = window.road
    const p = g.player
    // アルブルック村の道。東に窓板、北に建築用の18cm角の柱。金槌を袋へ移し、背に短弓を足す。
    p.items = p.items.filter((s) => s.item !== 'rope' && s.item !== 'candle')
    for (const s of p.items) if (s.item === 'axe') s.wear = 50
    delete p.items.find((s) => s.item === 'mallet')!.slot
    p.items.push({ ...stack('spare', 'bow'), slot: 'back' }, stack('spare-arrows', 'arrow', 2))
    addProp(g, {
      id: 'window-test',
      kind: 'window',
      name: '窓',
      x: p.x + 1.1,
      y: p.y,
      floor: p.floor,
      w: 0.2,
      h: 1.2,
      hp: 48,
      items: [],
      reinforced: true,
      barred: true,
    })
    addProp(g, {
      id: 'post-test',
      kind: 'post',
      name: '支柱',
      x: p.x,
      y: p.y - 1,
      floor: p.floor,
      w: 0.18,
      h: 0.18,
      hp: 60,
      items: [],
    })
  })
  const advance = async (n: number) => {
    // oxlint-disable-next-line no-await-in-loop
    for (let i = 0; i < n; i++) await page.clock.fastForward(134)
  }
  const read = () =>
    page.evaluate(() => {
      const g = window.road
      const arrow = g.props.find((b) => b.pin?.face === 'window-test')
      return {
        pin: arrow?.shaft ?? 0,
        window: g.props.find((b) => b.id === 'window-test')!.hp,
        post: g.props.find((b) => b.id === 'post-test')!.hp,
        axe: g.player.items.find((b) => b.item === 'axe')!.wear,
        arrows: g.player.items.find((b) => b.item === 'arrow')!.count,
      }
    })
  await page.keyboard.press('r')
  await page.mouse.move(980, 472)
  await page.mouse.down({ button: 'right' })
  await advance(7)
  await page.mouse.down()
  await page.mouse.up()
  await advance(2)
  await page.mouse.up({ button: 'right' })
  await page.screenshot({ path: info.outputPath('window.png') })
  const shot = await read()
  await advance(5)
  await page.keyboard.press('r')
  await page.mouse.click(980, 472)
  await advance(8)
  const panel = await read()
  await page.mouse.click(820, 181)
  await advance(4)
  await page.screenshot({ path: info.outputPath('post.png') })
  const post = await read()
  await page.keyboard.press('e')
  await advance(1)
  const recovered = await read()
  console.log({ shot, panel, post, recovered })
  expect(shot).toMatchObject({ arrows: 1, pin: 1 })
  expect(panel).toMatchObject({ axe: 49, window: 38 })
  expect(post).toMatchObject({ axe: 48, post: 50 })
  expect(recovered).toEqual({ ...post, pin: 0, arrows: 2 })
})
