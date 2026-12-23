import { writeFile } from 'node:fs/promises'
import { expect } from '@playwright/test'
import { test } from './turn'

test('井戸の西に立ち、陰に入っても輪郭で位置が分かる', async ({ page }, info) => {
  await page.goto('/e2e/frames.ts')
  const shots = await page.evaluate(async () => {
    const { valley518 } = await import('../tests/valleyFixture.ts')
    const { start } = await import('../tests/journey.ts')
    const { blocked } = await import('../src/world/space.ts')
    const { surveyor, overlap } = await import('./visibility.ts')
    const canvas = document.createElement('canvas')
    canvas.width = 640
    canvas.height = 360
    const draw = surveyor(
      canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true })!,
    )
    const g = start(valley518(), 518, '従士')
    const b = g.props.find((t) => t.id === 'D-town-0')!
    const x = b.x - 1.5,
      y = b.y
    Object.assign(g.player, { x, y })
    if (blocked(g, g.player)) throw Error('井戸に寄れない')
    const pictures = []
    for (const angle of [30, 120, 210, 300])
      for (const k of [20, 24, 32]) {
        const camera = { x, y, k, angle, alpha: 0, reveal: true, low: false }
        const near = draw(g, camera)
        const png = canvas.toDataURL().split(',')[1]!
        const alone = draw(g, camera, true)
        const hp = b.hp
        b.hp = 0
        const free = draw(g, camera),
          ground = draw(g, camera, true)
        b.hp = hp
        pictures.push({ angle, k, ...overlap(k, near, alone, free, ground), png })
      }
    return pictures
  })
  console.table(
    shots.map(({ angle, k, body, hidden, face, covered }) => ({
      angle,
      k,
      body,
      hidden,
      face,
      covered,
    })),
  )
  await Promise.all(
    shots.map(({ angle, k, png }) =>
      writeFile(info.outputPath(k + '-' + angle + '.png'), Buffer.from(png, 'base64')),
    ),
  )
  for (const { angle, k, body, hidden, face, covered } of shots) {
    const key = angle + '°・' + k + ' px/m'
    expect(face, key).toBeGreaterThan(24)
    expect(body, key).toBeGreaterThan(face)
    // 隠れた部分も、網目の輪郭が半分の画素に残る。
    expect(covered, key).toBeLessThanOrEqual(face * 0.6)
    expect(hidden, key).toBeLessThanOrEqual(body * 0.6)
  }
})

test('初めてのアルブルック村で井戸に歩いて寄り、反対側から革袋を満たす', async ({ page }, info) => {
  await page.setViewportSize({ width: 1280, height: 720 })
  const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click()
  const shoot = (name: string) => page.screenshot({ path: info.outputPath(name + '.png') })
  const flask = () =>
    page.evaluate(() => window.road.player.items.find((s) => s.item === 'flask')?.water)
  await page.clock.install()
  await page.goto('/')
  await click('世界を選ぶ')
  await click('新しい世界を作る')
  await page.getByLabel('シード').fill('518')
  await click('従士')
  await click('アルブルック村へ')
  await expect(page.locator('#place')).toHaveText('アルブルック村', { timeout: 60000 })
  await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 60000)))
  expect(await flask()).toBe(1)
  await shoot('start')
  await page.keyboard.down('a')
  await page.keyboard.down('w')
  for (let i = 0; i < 11; i++) {
    if (i === 10)
      // oxlint-disable-next-line no-await-in-loop
      await page.keyboard.up('w')
    // oxlint-disable-next-line no-await-in-loop
    await page.clock.fastForward(134)
  }
  await page.keyboard.up('a')
  const gap = await page.evaluate(() => {
    const g = window.road,
      b = g.props.find((t) => t.id === 'D-town-0')!
    return Math.hypot(g.player.x - b.x, g.player.y - b.y)
  })
  expect(gap).toBeLessThan(1.5)
  await shoot('near')
  await page.keyboard.press('f')
  await page.clock.fastForward(134)
  await page.keyboard.press('f')
  await page.clock.fastForward(134)
  await shoot('back')
  await page.keyboard.down('e')
  // oxlint-disable-next-line no-await-in-loop
  for (let i = 0; i < 4; i++) await page.clock.fastForward(134)
  await page.keyboard.up('e')
  await expect(page.getByRole('heading', { name: '井戸' })).toBeVisible()
  await click('革袋に水をくむ')
  await page.clock.fastForward(134)
  expect(await flask()).toBe(4)
  await expect(page.locator('#notice')).toContainText('革袋に水を満たした')
  await shoot('water')
  console.info({ gap })
})
