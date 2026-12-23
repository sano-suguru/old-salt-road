import { expect } from '@playwright/test'
import { test } from './turn'
import { writeFile } from 'node:fs/promises'

test('ケーラーの森で追ってくる具足の音を消音でも読み続ける', async ({ page }, info) => {
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.addInitScript(() =>
    localStorage.setItem(
      'road-settings',
      JSON.stringify({ effects: 0, ambient: 0, captions: true }),
    ),
  )
  await page.clock.install()
  await page.goto('/')
  const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click()
  await click('世界を選ぶ')
  await click('新しい世界を作る')
  await page.getByLabel('シード').fill('518')
  await click('従士')
  await click('アルブルック村へ')
  await expect(page.locator('#place')).toHaveText('アルブルック村', { timeout: 60000 })
  await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 60000)))
  await page.keyboard.press('f')
  await page.mouse.move(442, 558)
  const start = await page.evaluate(() => {
    const g = window.road
    Object.assign(g.player, { x: 567, y: 490 })
    return g.tick
  })
  const pace = async (ms: number) => {
    await page.clock.fastForward(ms)
    return page.evaluate(() => {
      const g = window.road,
        p = g.player
      return {
        tick: g.tick,
        x: p.x,
        y: p.y,
        hp: p.hp,
        guard: p.guard,
        text: document.querySelector('#caption')!.textContent,
        chasing: g.actors.filter((a) => a.id.startsWith('A-dead') && a.combat?.quarry === 'player')
          .length,
      }
    })
  }
  const photo = async (id: string) => page.screenshot({ path: info.outputPath(id + '.png') })
  const samples: Awaited<ReturnType<typeof pace>>[] = []
  await page.keyboard.down('Shift')
  await page.keyboard.down('a')
  await page.keyboard.down('s')
  for (let i = 0; i < 13; i++) {
    // oxlint-disable-next-line no-await-in-loop
    samples.push(await pace(134))
  }
  await page.keyboard.up('Shift')
  await page.keyboard.up('a')
  await page.keyboard.up('s')
  await photo('door')
  await page.mouse.down({ button: 'right' })
  await page.keyboard.down('d')
  await page.keyboard.down('w')
  const marks = new Set<string>()
  for (let i = 0; i < 52; i++) {
    // oxlint-disable-next-line no-await-in-loop
    const shot = await pace(67)
    samples.push(shot)
    // oxlint-disable-next-line no-await-in-loop
    if (i === 20) await photo('between')
    const code = !shot.text ? 'gap' : shot.text.includes('手前') ? 'near' : shot.text
    if (!marks.has(code)) {
      marks.add(code)
      // oxlint-disable-next-line no-await-in-loop
      await photo(code)
    }
  }
  await page.keyboard.up('d')
  await page.keyboard.up('w')
  await page.mouse.up({ button: 'right' })
  await photo('return')
  const keys = samples.filter(
    (s, i) => !i || s.text !== samples[i - 1]!.text || s.chasing !== samples[i - 1]!.chasing,
  )
  console.table(
    keys.map((s) => ({
      t: s.tick - start,
      tick: s.tick,
      x: Math.round(s.x * 10) / 10,
      text: s.text,
      n: s.chasing,
    })),
  )
  await writeFile(info.outputPath('caption.json'), JSON.stringify(samples))
  const finish = samples.at(-1)!
  expect(samples[12]!.x).toBeGreaterThan(574)
  expect(finish.x).toBeLessThan(569)
  expect(finish.guard).toBe(true)
  expect(finish.hp).toBe(100)
  expect(finish.chasing).toBeGreaterThanOrEqual(2)
  // 近づくにつれて、奥から手前へ読みが変わる。
  const heard = (place: string) => samples.findIndex((s) => s.text?.startsWith(place))
  const far = heard('右奥'),
    close = heard('右手前')
  expect(far).toBeGreaterThanOrEqual(0)
  expect(close).toBeGreaterThan(far)
  expect(samples.slice(18).every((s) => !!s.text)).toBe(true)
})
