import { writeFile } from 'node:fs/promises'
import { expect } from '@playwright/test'
import { test } from './turn'

test('夜道で松明を登録し、使った一本と予備を床で選び直す', async ({ page }, info) => {
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.addInitScript(() =>
    localStorage.setItem('road-settings', JSON.stringify({ scale: 150 })),
  )
  await page.clock.install()
  const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click()
  const item = (id: string) => page.locator('.bags button[data-id="' + id + '"]')
  const shortcut = page.locator('.bag-quick button').first()
  const tick = () => page.clock.fastForward(135)
  const shot = async (name: string) => {
    await tick()
    await page.screenshot({ path: info.outputPath(name + '.png') })
  }
  await page.goto('/')
  await click('世界を選ぶ')
  await click('新しい世界を作る')
  await page.getByLabel('シード').fill('518')
  await click('従士')
  await click('アルブルック村へ')
  await expect(page.locator('#place')).toHaveText('アルブルック村', { timeout: 60000 })
  await page.clock.pauseAt(new Date((await page.evaluate(() => Date.now())) + 60000))
  await page.evaluate(async () => {
    const { stack } = await import('../src/game/catalog.ts')
    const g = window.road
    Object.assign(g.player, { x: 588, y: 1510.5 })
    g.time = 22 * 3600
    g.weather = '晴れ'
    g.player.items.push(stack('pine', 'torch'), stack('cedar', 'torch'), stack('ash', 'torch'))
  })
  await tick()
  await page.keyboard.press('Tab')
  await item('pine').click()
  await shortcut.click()
  await expect(item('pine')).toContainText('乾いている')
  await expect(shortcut).toContainText('乾いている')
  await shot('new')
  await click('点火')
  await page.mouse.move(1050, 460)
  await shot('held')
  await page.keyboard.press('Tab')
  await item('pine').click()
  await shot('burn')
  await page.setViewportSize({ width: 640, height: 360 })
  await shot('small')
  await expect(item('pine')).toContainText('燃えている')
  await expect(shortcut).toContainText('燃えている')
  await click('消す')
  await shot('out')
  await page.keyboard.press('Tab')
  await item('pine').click()
  await shot('spent')
  await expect(item('pine')).toContainText('燃えさし')
  await expect(item('cedar')).toContainText('乾いている')
  await expect(shortcut).toContainText('燃えさし')
  await expect(shortcut).toBeDisabled()
  await expect(page.getByRole('button', { name: '点火' })).toHaveCount(0)
  await click('置く')
  await item('cedar').click()
  await click('置く')
  await page.keyboard.press('Escape')
  await shot('floor')
  // 足元の荷を昼の光でも確かめる。操作中の世界をコピーし、足元が見える位置から描く。
  const pictures = await page.evaluate(async () => {
    const { createScene } = await import('../src/view/scene.ts')
    const { equip, transfer } = await import('../src/game/inventory.ts')
    const g = structuredClone(window.road)
    const p = g.player
    const x = p.x,
      y = p.y
    const canvas = document.createElement('canvas')
    canvas.width = 640
    canvas.height = 360
    const gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true })!
    const draw = createScene(gl)
    const take = (angle = 30) => {
      draw(g, { x, y, k: 24, angle, alpha: 0, reveal: true, low: false })
      return canvas.toDataURL().split(',')[1]!
    }
    g.time = 14 * 3600
    // 西から近づく死者と重ならない東側で、正面から巻き布を確認する。
    Object.assign(p, { x: x + 1.36, y: y - 0.54, angle: Math.PI / 3 })
    const ground = take()
    const b = g.props.find((bag) => bag.items.some((s) => s.id === 'pine'))!
    transfer(g, 'pine', b)
    equip(g, 'ash')
    const fresh = take()
    equip(g, 'pine')
    const spent = take()
    return { ground, fresh, charred: spent, side: take(120), behind: take(210), other: take(300) }
  })
  await Promise.all(
    Object.entries(pictures).map(([key, png]) =>
      writeFile(info.outputPath(key + '.png'), Buffer.from(png, 'base64')),
    ),
  )

  await page.keyboard.press('e')
  await shot('pile')
  const choices = page.locator('.drops button.row')
  await expect(choices).toHaveCount(2)
  await expect(choices.filter({ hasText: '乾いている' })).toHaveCount(1)
  await choices.filter({ hasText: '燃えさし' }).click()
  await page.locator('.bags section').last().locator('button').first().click()
  await shot('store')
  await expect(item('pine')).toContainText('燃えさし')
  await expect(shortcut).toContainText('なし')
  await click('取る')
  await tick()
  await expect(page.locator('#prompt')).toContainText('乾いている')
  await page.keyboard.press('Tab')
  await expect(shortcut).toContainText('燃えさし')
  await item('ash').click()
  await shortcut.click()
  await page.keyboard.press('Escape')
  await page.keyboard.press('1')
  await page.mouse.move(534, 238)
  await shot('relit')
  await page.keyboard.press('Tab')
  await item('ash').click()
  await expect(shortcut).toContainText('燃えている')
  // 点火した時刻を基準に更新。押し始めた装備欄のボタンは交換しない。
  const held = await item('ash').elementHandle()
  await page.evaluate(() => {
    const g = window.road
    g.time = g.player.items.find((s) => s.id === 'ash')!.litUntil! - 5 * 60
  })
  await tick()
  await tick()
  await tick()
  await expect(item('ash')).toContainText('消えかけ')
  await expect(shortcut).toContainText('消えかけ')
  await expect(page.locator('.bag-info')).toContainText('消えかけ')
  expect(await held.evaluate((b) => b.isConnected)).toBe(true)
  await page.evaluate(() => {
    window.road.weather = '雨'
  })
  await tick()
  await tick()
  await shot('rain')
  await expect(item('ash')).toContainText('燃えさし')
  await expect(shortcut).toContainText('燃えさし')
  await expect(page.getByRole('button', { name: /点火|消す/ })).toHaveCount(0)
  expect(
    await page.locator('.bags').evaluate((node) => node.scrollWidth - node.clientWidth),
  ).toBeLessThanOrEqual(1)
})
