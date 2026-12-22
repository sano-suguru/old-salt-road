import { height } from '../src/world/elevation'
import { expect } from '@playwright/test'
import { test } from './turn'
import { projection } from '../src/view/projection'
import { screen } from '../src/view/pixels'

// 19A・20。丸木橋に階段、格子、煙、壁際の死者を寄せ、同じ箇所を四方から指す。
test('19A　槍で階段と丸木橋に向き直り、建築の指定と確定を照合する', async ({ page }, info) => {
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.clock.install()
  await page.goto('/')
  const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click()
  await click('世界を選ぶ')
  await click('新しい世界を作る')
  await page.getByLabel('シード').fill('518')
  await click('工兵')
  await click('石橋村へ')
  await expect(page.locator('#place')).toHaveText('石橋村', { timeout: 45000 })
  await page.clock.pauseAt(new Date((await page.evaluate(() => Date.now())) + 60000))
  const eye = await page.evaluate(async () => {
    const { stack } = await import('../src/game/catalog.ts')
    const g = window.road,
      p = g.player
    Object.assign(p, { x: 435.6, y: 468.75, items: [{ ...stack('sharp', 'spear'), slot: 'hand' }] })
    const a = g.actors.find((b) => b.name === '歩く死者')!
    g.actors = [{ ...a, x: 435.91, y: 465.87, floor: 0, stun: 600 }]
    g.props = g.props.filter((b) => Math.hypot(b.x - p.x, b.y - p.y) > 9)
    const base = { hp: 60, floor: 0, w: 1, h: 1, items: [] }
    g.props.push(
      {
        ...base,
        id: 'tread',
        kind: 'stairs',
        name: '作業階段',
        x: 433.8,
        y: 468.28,
        w: 1.4,
        h: 1.4,
      },
      { ...base, id: 'grate', kind: 'facility', name: '鐘楼の格子', x: 434.7, y: 470.2 },
      { ...base, id: 'wall', kind: 'wall', name: '木壁', x: 435.45, y: 465.31, w: 2.8, h: 0.31 },
      {
        ...base,
        id: 'embers',
        kind: 'hearth',
        name: '炉',
        x: 434.45,
        y: 466.2,
        fuel: 15 * 3600,
      },
    )
    g.weather = '晴れ'
    g.time = 14 * 3600
    return { x: p.x, y: p.y }
  })
  await page.mouse.move(640, 360)
  await page.mouse.wheel(0, -100)
  const update = () => page.clock.fastForward(80)
  await update()
  await update()
  const tread = { x: 434.2, y: 468.798, z: 0.521 }
  const deck = { x: 438.4, y: 467.4795, z: 0.176 }
  function mouse(angle: number, b: typeof tread) {
    const pr = projection(angle, 24)
    const base = height(eye.x, eye.y)
    const origin = pr.project(eye.x, eye.y, base)
    const image = pr.project(b.x - eye.x, b.y - eye.y, b.z + height(b.x, b.y) - base)
    return [
      Math.round(2 * screen(image.x, origin.x, 320)),
      Math.round(2 * screen(image.y, origin.y, 180)),
    ] as const
  }
  const error = async (b: typeof tread) => {
    const angle = await page.evaluate(() => window.road.player.angle)
    expect((b.x - eye.x) * Math.cos(angle) + (b.y - eye.y) * Math.sin(angle)).toBeGreaterThan(0)
    return Math.abs((b.x - eye.x) * Math.sin(angle) - (b.y - eye.y) * Math.cos(angle))
  }
  const offsets: number[] = []
  async function turn(angle: number) {
    await page.mouse.move(...mouse(angle, tread))
    await update()
    offsets.push(await error(tread))
    await page.screenshot({ path: info.outputPath('turn' + angle + '.png') })
    await page.mouse.move(...mouse(angle, deck))
    await update()
    offsets.push(await error(deck))
    await page.keyboard.press('f')
    await update()
  }
  // 一人の視点をFで一周させるため、この順序で進める。
  for (const angle of [30, 120, 210, 300]) {
    // oxlint-disable-next-line no-await-in-loop
    await turn(angle)
  }
  await page.keyboard.press('b')
  await page.getByRole('button', { name: /^床/ }).click({ timeout: 8000 })
  await page.mouse.move(...mouse(30, tread))
  await update()
  await page.screenshot({ path: info.outputPath('plan.png') })
  const before = await page.locator('#prompt').textContent()
  await page.mouse.click(...mouse(30, tread))
  await update()
  const result = await page.locator('#notice').textContent()
  await page.mouse.click(...mouse(30, tread))
  await page.mouse.move(...mouse(30, deck))
  await update()
  offsets.push(await error(tread))
  console.log({ offsets, before, result })
  expect(Math.max(...offsets)).toBeLessThan(0.025)
  expect(before).toContain('出入口を塞いでしまう')
  expect(result).toBe('出入口を塞いでしまう')
})
