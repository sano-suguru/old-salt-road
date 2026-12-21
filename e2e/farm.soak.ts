import { test, expect } from '@playwright/test'
import { appendFileSync, readFileSync } from 'node:fs'
import type { Pos } from '../src/game/model'
const pos = ({ x, y, floor }: Pos) => ({ x, y, floor })
function parse(data: string) {
  const state: unknown = JSON.parse(data)
  if (
    !state ||
    typeof state !== 'object' ||
    !('tick' in state) ||
    typeof state.tick !== 'number' ||
    !('seed' in state) ||
    typeof state.seed !== 'number' ||
    !('player' in state)
  )
    throw Error('世界が不正')
  const p = state.player
  if (
    !p ||
    typeof p !== 'object' ||
    !('x' in p) ||
    typeof p.x !== 'number' ||
    !('y' in p) ||
    typeof p.y !== 'number' ||
    !('floor' in p) ||
    typeof p.floor !== 'number' ||
    !('hp' in p) ||
    typeof p.hp !== 'number'
  )
    throw Error('移動記録が不正')
  return {
    tick: state.tick,
    seed: state.seed,
    player: { x: p.x, y: p.y, floor: p.floor, hp: p.hp },
  }
}

// 実時間で操作する。死亡や補給の影響を分けるため、閉めた農家の中から出発。
test('27節　四方位・三倍率・二品質を切替えながら60分間歩く', async ({ page }, info) => {
  const duration = Number(process.env.OSR_SECONDS ?? 3600) * 1000
  expect(duration).toBeGreaterThan(0)
  const buffer = readFileSync('coverage/farm.json')
  const g = parse(buffer.toString('utf8'))
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('/')
  const click = (name: string) =>
    page.getByRole('button', { name, exact: true }).first().click({ timeout: 60000 })
  await click('世界を選ぶ')
  const pick = page.waitForEvent('filechooser')
  await click('取り込む')
  await (
    await pick
  ).setFiles({
    name: 'farm.json',
    mimeType: 'application/json',
    buffer,
  })
  await click('続きから')
  await expect(page.locator('#hud')).toBeVisible({ timeout: 60000 })
  expect(await page.evaluate(() => 'road' in window)).toBe(false)
  await page.mouse.move(640, 360)
  async function snapshot() {
    const got = page.waitForEvent('download', { timeout: 60000 })
    await click('書き出す')
    const file = await (await got).path()
    return parse(readFileSync(file, 'utf8'))
  }
  let elapsed = 0,
    round = 0,
    tick = 0,
    changes = 0
  let last = pos(g.player)
  const times = [-1, 1, 1, -1]
  async function walk() {
    // 一周ごとに画角を回し、奇数周でも倍率が片寄らないように組合せをずらす。
    await page.keyboard.press('q')
    const dir = times[(round + Math.floor(round / 4)) % times.length]!
    await page.mouse.wheel(0, dir * 150)
    const begun = performance.now()
    const end = begun + Math.min(60000, duration - elapsed)
    let i = 0
    while (performance.now() < end) {
      const key = ['w', 'd', 's', 'a'][i++ % 4]!
      // oxlint-disable-next-line no-await-in-loop
      await page.keyboard.down(key)
      // oxlint-disable-next-line no-await-in-loop
      await page.waitForTimeout(Math.max(20, Math.min(1950, end - performance.now())))
      // oxlint-disable-next-line no-await-in-loop
      await page.keyboard.up(key)
    }
    elapsed += performance.now() - begun
    await page.keyboard.press('Escape')
    const state = await snapshot()
    expect(state.player.hp).toBeGreaterThan(0)
    expect(state.tick).toBeGreaterThan(tick)
    const here = pos(state.player)
    if (Math.hypot(last.x - here.x, last.y - here.y) > 0.05) changes++
    last = here
    tick = state.tick
    appendFileSync(
      info.outputPath('walk.jsonl'),
      JSON.stringify({ round, tick, elapsed, here, hp: state.player.hp, errors }) + '\n',
    )
    if (round % 12 === 11) {
      await click('設定')
      const label = Math.floor(round / 12) % 2 ? '入' : '切'
      await click('軽量描画　' + label)
      await page.keyboard.press('Escape')
    }
    await click('再開')
    round++
  }
  while (elapsed < duration) {
    // oxlint-disable-next-line no-await-in-loop
    await walk()
  }
  await page.screenshot({ path: info.outputPath('finish.png') })
  await page.keyboard.press('Escape')
  await click('保存してタイトルへ')
  await click('続きから')
  await expect(page.locator('#hud')).toBeVisible({ timeout: 60000 })
  await page.keyboard.press('Escape')
  const saved = await snapshot()
  expect(saved.tick).toBeGreaterThanOrEqual(tick)
  expect(saved.seed).toBe(518)
  expect(errors).toEqual([])
  expect(changes).toBeGreaterThan(round / 2)
  console.log({ elapsed, tick, round, changes })
})
