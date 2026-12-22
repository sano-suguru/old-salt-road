import { expect, test } from '@playwright/test'
import { projection } from '../src/view/projection'

test('荷揚げ場の軒で弓を引き、床と空中を撃ち分ける', async ({ page }, info) => {
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.clock.install()
  await page.goto('/')
  const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click()
  await click('世界を選ぶ')
  await click('新しい世界を作る')
  await page.getByLabel('シード').fill('518')
  await click('弓兵')
  await click('石橋村へ')
  await expect(page.locator('#place')).toHaveText('石橋村', { timeout: 25000 })
  const now = await page.evaluate(() => Date.now())
  await page.clock.pauseAt(new Date(now + 60000))
  const target = await page.evaluate(() => {
    const { player, actors } = window.road
    Object.assign(player, { x: 1560, y: 1613 })
    const a = actors.find((actor) => actor.name === 'ガーゴイル' && actor.x > 1500)!
    return { x: a.x - player.x, y: a.y - player.y, z: a.z! + 1, id: a.id }
  })
  async function run(steps: number) {
    // 低速のソフトウェア描画でも、入力を保持したまま4tickずつ進める。
    // oxlint-disable-next-line no-await-in-loop
    for (let i = 0; i < steps; i++) await page.clock.fastForward(134)
  }
  await run(2)
  // 構え中の視点はカーソルと射手の間の四割。
  const pos = projection(30, 16).project(target.x, target.y, target.z)
  await page.mouse.move(640 + pos.x * 1.2, 360 + pos.y * 1.2)
  await page.mouse.down({ button: 'right' })
  await page.keyboard.down('Alt')
  await run(6)
  const release = async () => {
    await page.mouse.down()
    await page.mouse.up()
    await page.clock.fastForward(35)
    return page.evaluate(() => window.road.shots[0]?.dz)
  }
  const hp = () => page.evaluate((id) => window.road.actors.find((a) => a.id === id)?.hp, target.id)
  expect(await release()).toBe(0)
  await run(12)
  expect(await hp()).toBe(62)
  await page.keyboard.up('Alt')
  await run(2)
  await page.screenshot({ path: info.outputPath('aim.png') })
  // まだ回転前の画面を見ながら押し、次の描画前に右ボタンを放す。
  await page.keyboard.press('q')
  await page.mouse.down()
  await page.mouse.up()
  await page.mouse.up({ button: 'right' })
  await page.mouse.move(40, 500)
  await page.clock.fastForward(35)
  expect(await page.evaluate(() => window.road.shots[0]?.dz)).toBeGreaterThan(0)
  await run(4)
  expect(await hp()).toBeLessThan(62)
})
