import { expect } from '@playwright/test'
import { test } from './turn'
import { projection } from '../src/view/projection'
import { screen } from '../src/view/pixels'

test('自作小屋の壁際に寝具を作り、帰還先を決める', async ({ page }, info) => {
  const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click()
  const photo = (name: string) => page.screenshot({ path: info.outputPath(name + '.png') })
  async function frames(count: number) {
    // oxlint-disable-next-line no-await-in-loop
    for (let i = 0; i < count; i++) await page.clock.fastForward(135)
  }
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.clock.install()
  await page.goto('/')
  await click('世界を選ぶ')
  await click('新しい世界を作る')
  await page.getByLabel('シード').fill('518')
  await click('工兵')
  await click('アルブルック村へ')
  await expect(page.locator('#place')).toHaveText('アルブルック村', { timeout: 45000 })
  await page.clock.pauseAt(new Date((await page.evaluate(() => Date.now())) + 60000))
  // 3×3の壁と床まで用意する。確認対象の寝具は資材を持ってBから設置する。
  const eye = await page.evaluate(async () => {
    const { stack, swap } = await import('../src/game/items.ts')
    const { preview } = await import('../src/game/build.ts')
    const { addProp } = await import('../src/world/space.ts')
    const { uid } = await import('../src/game/model.ts')
    const g = window.road,
      p = g.player
    swap(g)
    const put = (kind: 'floor' | 'door' | 'wall', turn = 0) => {
      const { b, error } = preview(g, kind, p, turn)
      if (error) throw Error(error)
      b.id = uid(g)
      addProp(g, b)
    }
    for (let y = 1509; y < 1512; y++)
      for (let x = 509; x < 512; x++) {
        Object.assign(p, { x: x + 0.5, y: y + 0.5 })
        put('floor')
        if (x === 509) put('wall', 3)
        if (x === 511) put('wall', 1)
        if (y === 1509) put('wall')
        if (y === 1511) put(x === 510 ? 'door' : 'wall', 2)
      }
    p.items.push(stack(uid(g), 'cloth', 2), stack(uid(g), 'straw'))
    Object.assign(p, { x: 510.5, y: 1510.5 })
    return { x: p.x, y: p.y }
  })
  await page.mouse.move(640, 360)
  await page.mouse.wheel(0, -100)
  await frames(2)
  await page.keyboard.press('b')
  await page.getByRole('button', { name: /^寝具/ }).click()
  const pr = projection(30, 24)
  const origin = pr.project(eye.x, eye.y, 0)
  const target = pr.project(-1, 0, 0)
  const x = Math.round(2 * screen(target.x, origin.x, 320))
  const y = Math.round(2 * screen(target.y, origin.y, 180))
  await page.mouse.move(x, y)
  await frames(2)
  await photo('plan')
  await expect(page.locator('#prompt')).toContainText('藁束')
  await page.mouse.click(x, y)
  await frames(46)
  await page.mouse.move(800, 450)
  await photo('bed')
  await page.keyboard.down('e')
  await frames(4)
  await page.keyboard.up('e')
  await click('ここを帰還先にする')
  await frames(1)
  expect(
    await page.evaluate(() => {
      const g = window.road
      const bed = g.props.find((b) => b.id === g.player.bed)
      return [
        bed?.kind,
        bed?.x,
        bed?.y,
        g.player.items.some((s) => s.item === 'cloth' || s.item === 'straw'),
      ]
    }),
  ).toEqual(['bed', 509.5, 1510.5, false])
  await photo('home')
})
