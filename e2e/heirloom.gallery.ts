import { expect } from '@playwright/test'
import { withCaptions, test, seasoned } from './turn'

test('寝具の頭上で屋根が落ち、遺された荷から手斧と資材を取って同じ床で作り直す', async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.addInitScript(() =>
    localStorage.setItem('road-settings', JSON.stringify({ scale: 125, low: true, toggle: true })),
  )
  await page.clock.install()
  await withCaptions(page)
  await page.goto('/')
  const act = (name: string | RegExp) =>
    page.getByRole('button', { name, exact: true }).first().click()
  const key = (name: string) => page.keyboard.press(name)
  const photo = (name: string) => page.screenshot({ path: info.outputPath(name + '.png') })
  const frame = () => page.clock.fastForward(135)
  await act('世界を選ぶ')
  await act('新しい世界を作る')
  await page.getByLabel('シード').fill('518')
  await act('工兵')
  await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 60000)))
  await act('アルブルック村へ')
  await expect(page.locator('#hud')).toBeVisible({ timeout: 60000 })
  await seasoned(page)
  const setup = await page.evaluateHandle(async () => {
    const { leanTo } = await import('../tests/leanTo.ts')
    const { step } = await import('../src/game/simulation.ts')
    const { work } = await import('../src/game/items.ts')
    const g = window.road
    return { ...leanTo(g), g, step, work }
  })
  await frame()
  await key('e')
  await act('ここを帰還先にする')
  await key('e')
  await act(/屋根崩落.*支柱を外す/)
  await setup.evaluate(({ g, work, step, idle }) => {
    if (work(g)?.left !== 120) throw Error(g.notice)
    for (let i = 0; i < 121; i++) step(g, idle)
  })
  await frame()
  await photo('warning')
  await setup.evaluate(({ g, step, idle, roof }) => {
    if (roof.falls !== g.tick + 20) throw Error('崩落予告がずれた')
    for (let i = 0; i < 16; i++) step(g, idle)
  })
  await frame()
  await photo('fallen')
  const before = await setup.evaluate(({ g, bed, roof }) => {
    const state = {
      hp: g.player.hp,
      bed: bed.hp,
      roof: roof.hp,
      id: bed.id,
      axe: g.player.items.find((s) => s.item === 'axe')?.wear,
      tick: g.tick,
      at: { x: bed.x, y: bed.y },
    }
    Object.assign(g.player, { hp: 1, bleeding: true, bleedTicks: 89 })
    return state
  })
  await frame()
  // 倒れた体を映す時間を過ぎると、次の弔い人を選ぶ画面になる。
  await page.clock.fastForward(2500)
  await page.clock.fastForward(2500)
  await expect(page.locator('#menu h2')).toHaveText('次の弔い人')
  await act('従士')
  await act('村へ向かう')
  await frame()
  await key('m')
  await photo('home')
  const home = await page.locator('.map-home').innerText()
  const state = await setup.evaluate(({ g }) => ({
    x: g.player.x,
    y: g.player.y,
    hp: g.player.hp,
    gear: g.player.items.map((s) => s.item),
    selected: g.player.bed,
    bag: g.props.find((p) => p.name === '遺された荷')?.items.map((s) => s.item),
  }))
  console.log({ before, home, state })
  expect(before.hp).toBe(100)
  expect(before.roof).toBe(0)
  expect(before.bed).toBe(0)
  expect(home).toContain('破損')
  expect(state).toMatchObject({
    x: 510,
    y: 1510,
    hp: 100,
    selected: before.id,
    gear: ['rough', 'bag'],
  })
  expect(state.bag).toContain('axe')

  // 遺された荷から替えの資材と元の手斧を回収。床にかかる支柱の丸太も拾う。
  await key('Escape')
  const open = async (name: RegExp) => {
    await key('e')
    await page.getByRole('group', { name }).getByRole('button', { name: '中身を見る' }).click()
  }
  const take = async (item: string, action: string) => {
    const id = await setup.evaluate(
      ({ g }, kind) =>
        g.props
          .find(
            (p) =>
              p.kind === 'bag' &&
              Math.hypot(p.x - g.player.x, p.y - g.player.y) < 3 &&
              p.items.some((s) => s.item === kind),
          )
          ?.items.find((s) => s.item === kind)?.id,
      item,
    )
    await page.locator('.bag-list [data-id="' + id + '"]').click()
    await act(action)
  }
  await open(/遺された荷/)
  await take('cloth', '取る')
  await take('straw', '取る')
  await take('axe', '背に掛ける')
  await photo('tools')
  await key('Escape')
  await open(/丸太/)
  await take('log', '両手で持つ')
  await key('Escape')
  await page.keyboard.down('d')
  await frame()
  await page.keyboard.up('d')
  await frame()
  await key('b')
  await act(/^寝具/)
  await page.mouse.move(664, 382)
  await frame()
  await photo('plans')
  await expect(page.locator('#caption')).not.toContainText('屋根が落ちる')
  await expect(page.locator('#prompt')).toHaveText('寝具　藁束×1　布×2')
  await page.mouse.click(664, 382)
  await setup.evaluate(({ g, work, step, idle }) => {
    if (work(g)?.left !== 180) throw Error(g.notice)
    for (let i = 0; i < 180; i++) step(g, idle)
  })
  await frame()
  await photo('rebuilt')
  await key('e')
  await act('ここを帰還先にする')
  await key('Escape')
  await act('保存してタイトルへ')
  await expect(page.locator('#hud')).toBeHidden()
  await act('続きから')
  // 以前の地名は非表示中も残る。再開した世界が画面に出てから地図を開く。
  await expect(page.locator('#hud')).toBeVisible({ timeout: 60000 })
  expect(await setup.evaluate(({ g }) => g !== window.road)).toBe(true)
  await frame()
  await expect(page.locator('#world')).toHaveAttribute('aria-label', /^アルブルック村/)
  await key('m')
  await expect(page.locator('.map-home')).toHaveText('アルブルック村　地上')
  await photo('new-home')
  const saved = await page.evaluate(() => {
    const g = window.road
    return {
      bed: g.props.find((p) => p.id === g.player.bed),
      axe: g.player.items.find((s) => s.id === 'start-axe'),
      left: [
        ...g.player.items,
        ...g.props.filter((p) => p.name === '遺された荷').flatMap((p) => p.items),
      ].map((s) => s.item),
    }
  })
  expect(saved.bed?.id).not.toBe(before.id)
  expect(saved.bed).toMatchObject({ ...before.at, hp: 20, kind: 'bed' })
  expect(saved.axe).toMatchObject({ slot: 'back', wear: before.axe })
  expect(saved.left.filter((i) => i === 'axe')).toHaveLength(1)
  expect(saved.left).not.toContain('cloth')
  expect(saved.left).not.toContain('straw')
})
