import { expect } from '@playwright/test'
import { test, seasoned } from './turn'

test('小窓で装備の行き先と受け渡しを確かめる', async ({ page }, info) => {
  await page.setViewportSize({ width: 640, height: 360 })
  await page.addInitScript(() =>
    localStorage.setItem('road-settings', JSON.stringify({ scale: 150 })),
  )
  await page.clock.install()
  await page.goto('/')
  const btn = (name: string) => page.getByRole('button', { name, exact: true }).first()
  const click = (name: string) => btn(name).click()
  const shift = (name: string) => btn(name).click({ modifiers: ['Shift'] })
  const key = (k: string) => page.keyboard.press(k)
  const shot = async (name: string) => {
    await page.clock.fastForward(40)
    const overflow = await page
      .locator(
        '.bags,.bag-details,.bag-info,.bag-controls,.bag-lists section:first-child .bag-list',
      )
      .evaluateAll((elements) =>
        elements.map((e) => [e.scrollHeight - e.clientHeight, e.scrollWidth - e.clientWidth]),
      )
    expect.soft(Math.max(...overflow.flat()), name).toBeLessThanOrEqual(1)
    await page.screenshot({ path: info.outputPath(name + '.png') })
  }
  await click('世界を選ぶ')
  await click('新しい世界を作る')
  await page.getByLabel('シード').fill('518')
  await click('アルブルック村へ')
  await expect(page.locator('#place')).toHaveText('アルブルック村', { timeout: 60000 })
  await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 60000)))
  await seasoned(page)
  const controls = page.locator('.bag-controls')
  const details = page.locator('.bag-info')
  await key('Tab')
  await click('木盾')
  await expect(details).toContainText('正面を広く守る')
  await expect(details).toContainText('外すと背へ')
  await expect(controls).not.toContainText('重')
  await shot('shield')
  await click('外す')
  await expect(page.locator('button[data-id="start-shield"]')).toContainText('背木盾')
  await click('片手剣')
  await expect(btn('外す')).toBeDisabled()
  await expect(details).toContainText('背がふさがっている')
  await click('麻服')
  await expect(btn('置く')).toBeDisabled()
  await click('厚い上着')
  await click('外す')
  await click('麻服')
  await click('外す')
  await click('厚い上着')
  await expect(btn('装備')).toBeDisabled()
  await click('麻服')
  await click('装備')
  await click('厚い上着')
  await click('装備')
  await key('Escape')
  // 備蓄の前に移動。点けた松明を納めると再点火できない。
  await page.evaluate(async () => {
    const { stack } = await import('../src/game/catalog.ts')
    const g = window.road
    const chest = g.props.find((p) => p.id === 'D-reserves')!
    Object.assign(g.player, { x: chest.x, y: chest.y + 1, floor: chest.floor })
    chest.items.push(stack('test-mail', 'mail'), stack('test-bow', 'bow'), {
      ...stack('test-buckler', 'buckler'),
      wear: 0,
    })
    g.player.items.push({
      ...stack('torch-example', 'torch'),
      slot: 'off',
      litUntil: g.time + 3600,
    })
  })
  await page.clock.fastForward(40)
  await key('e')
  await shift('松明')
  await expect(details).toContainText('一度消すと、もうつかない')
  await expect(btn('消す')).toBeEnabled()
  await click('木盾')
  await expect(details).toContainText('左手に装備')
  await expect(details).toContainText('松明の火が消える')
  await shot('torch')
  await click('装備')
  await expect(page.locator('button[data-id="torch-example"]')).toContainText('燃えさし')
  await click('小盾')
  await expect(details).toContainText('壊れている')
  await expect(details).toContainText('左手　木盾')
  await shot('broken')
  await click('鎖帷子')
  await expect(details).toContainText('刃を通しにくい')
  await expect(details).toContainText('厚い上着　打たれても少し和らぐ')
  await expect(controls).toContainText('取ると　荷が重い')
  await shot('mail')
  await click('取る')
  await click('鎖帷子')
  await expect(details).toContainText('厚い上着は袋へ')
  await shot('replace')
  await click('装備')
  await expect(page.locator('.bag-load')).toHaveText('荷が重い')
  await expect(page.locator('.bag-list').nth(1)).toContainText('厚い上着')
  await shift('麻服')
  await expect(controls).toContainText('防具の下に麻服か粗衣が要る')
  // 弓兵の初期装備に予備の松明を追加。
  await page.evaluate(async () => {
    const { stack } = await import('../src/game/catalog.ts')
    const { kit } = await import('../tests/journey.ts')
    const g = window.road
    g.player.items = [...kit('弓兵'), stack('dark', 'torch')]
    g.player.job = '弓兵'
  })
  await key('Escape')
  await key('e')
  await click('松明')
  await expect(btn('点火')).toBeDisabled()
  await expect(btn('装備')).toBeDisabled()
  await expect(details).toContainText('短弓は両手が必要')
  await shot('blocked-torch')
  await key('Escape')
  await key('r')
  await key('e')
  await click('松明')
  await expect(btn('点火')).toBeEnabled()
  // 持ち帰る鎖帷子が2着。鉄兜を取ると上限を0.1 kg超える。
  await page.evaluate(async () => {
    const { stack } = await import('../src/game/catalog.ts')
    const { kit } = await import('../tests/journey.ts')
    const g = window.road
    const chest = g.props.find((b) => b.id === 'D-reserves')!
    g.player.items = [...kit('従士'), stack('mail1', 'mail'), stack('mail2', 'mail')]
    g.player.job = '従士'
    chest.items.push(stack('new', 'helmet'))
  })
  await key('Escape')
  await key('e')
  await shift('鉄兜')
  await expect(btn('取る')).toBeDisabled()
  await expect(controls).toContainText('重すぎて背負えない')
  await expect(page.locator('.bag-load')).toHaveText('歩くのがやっと')
  await shot('overweight-shift')
  await shift('清潔な布')
  await shift('鉄兜')
  await expect(page.locator('.bag-load')).toHaveText('歩くのがやっと')
  await expect(page.locator('.bag-list').nth(1)).toContainText('鉄兜')
})
