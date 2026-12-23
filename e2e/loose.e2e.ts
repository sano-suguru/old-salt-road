import { expect } from '@playwright/test'
import { test } from './turn'
import { projection } from '../src/view/projection'

test('短弓を引いた直後の一射と、射程の外の軒', async ({ page }, info) => {
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.clock.install()
  await page.goto('/')
  const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click()
  await click('世界を選ぶ')
  await click('新しい世界を作る')
  await page.getByLabel('シード').fill('518')
  await click('弓兵')
  await page.clock.pauseAt(new Date((await page.evaluate(() => Date.now())) + 60000))
  await click('アルブルック村へ')
  await expect(page.locator('#hud')).toBeVisible({ timeout: 45000 })
  await page.evaluate(() => {
    const g = window.road
    // 村の道の東端に静止した標的を置き、揺れが大きく動く瞬間に合わせる。
    g.tick = 18
    const home = { x: 527.94, y: 1509.46, floor: 0 }
    g.actors.push({
      ...home,
      home,
      id: 'target',
      name: '歩く死者',
      hp: 60,
      angle: Math.PI,
      stun: 90,
      items: [],
    })
  })
  const capture = (name: string) => page.screenshot({ path: info.outputPath(name + '.png') })
  const release = async () => {
    await page.mouse.down()
    await page.mouse.up()
    await page.clock.fastForward(35)
    return page.evaluate(() => window.road.shots[0]!)
  }
  await page.mouse.move(980, 472)
  await page.mouse.down({ button: 'right' })
  await page.clock.fastForward(35)
  const line = await page.evaluate(() => ({
    tick: window.road.tick,
    angle: window.road.player.angle,
  }))
  await capture('line')
  const arrow = await release()
  for (let i = 0; i < 4; i++) {
    // oxlint-disable-next-line no-await-in-loop
    await page.clock.fastForward(134)
  }
  // 1m/tick。18tickで判定し、直後の動きも見る。
  await page.clock.fastForward(100)
  await capture('hit')
  const hp = await page.evaluate(() => window.road.actors.find((a) => a.id === 'target')?.hp)
  const at = await page.evaluate(() => {
    const { player, actors } = window.road
    const a = actors.find((b) => b.name === 'ガーゴイル' && b.x > 1500)!
    Object.assign(player, { x: a.x - 18, y: a.y })
    return { x: 18, y: 0, z: a.z! + 1 }
  })
  // 水平18m、射手の手から胴までの高低差3.5m。実距離は18mを超える。
  const point = projection(30, 24).project(at.x, at.y, at.z)
  await page.mouse.move(640 + point.x * 1.2, 360 + point.y * 1.2)
  for (let i = 0; i < 8; i++) {
    // oxlint-disable-next-line no-await-in-loop
    await page.clock.fastForward(134)
  }
  await capture('ledge')
  const other = await release()
  console.log('短弓', line.angle, Math.atan2(arrow.dy, arrow.dx), hp, other.dz)
  expect(line.tick).toBe(19)
  expect(Math.atan2(arrow.dy, arrow.dx)).toBeCloseTo(line.angle, 10)
  expect(hp).toBe(18)
  expect(other.dz).toBe(0)
})
