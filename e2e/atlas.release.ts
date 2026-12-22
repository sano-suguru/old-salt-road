import { readFileSync } from 'node:fs'
import { test } from './turn'
import { expect } from '@playwright/test'

// 06A・23・27。実際に六地域を歩いた保存を取り込む。試験用の座標書き換えはしない。
test('遠征の帰路を見渡し、ドラッグと現在地で地図を往復する', async ({ page }, info) => {
  test.skip(!process.env.OSR_CARGO, 'OSR_CHECKPOINTS=1 で遠征後に実行')
  const text = readFileSync('coverage/expedition/returned.json', 'utf8')
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click()
  await page.clock.install()
  await page.goto('/')
  expect(await page.evaluate(() => 'road' in window)).toBe(false)
  await click('世界を選ぶ')
  const choice = page.waitForEvent('filechooser')
  await click('取り込む')
  await (
    await choice
  ).setFiles({ name: 'returned.json', mimeType: 'application/json', buffer: Buffer.from(text) })
  await expect(page.getByRole('button', { name: '続きから' })).toBeEnabled({ timeout: 30000 })
  await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 60000)))
  await click('続きから')
  await expect(page.locator('#hud')).toBeVisible()
  await page.clock.fastForward(120)
  await page.keyboard.press('m')
  const sheet = page.locator('.map canvas')
  await expect(sheet).toBeVisible()
  const paper = () =>
    page.evaluate(() => document.querySelector<HTMLCanvasElement>('.map canvas')!.toDataURL())
  const close = await paper()
  await click('遠く')
  await expect(page.locator('.map h2')).toHaveText('旅の地図　旧塩街道')
  const far = await paper()
  expect(close === far, '遠征の全景').toBe(false)
  await page.screenshot({ path: info.outputPath('atlas.png') })
  const box = (await sheet.boundingBox())!
  const x = box.x + box.width / 2,
    y = box.y + box.height / 2
  const pan = async (f: number) => {
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.move(x + box.width * f, y - (box.height * f) / 2, { steps: 4 })
    await page.mouse.up()
  }
  for (const f of [0.09, 0.31]) {
    // oxlint-disable-next-line no-await-in-loop
    await pan(f)
    // oxlint-disable-next-line no-await-in-loop
    expect((await paper()) === far, '紙面を引く').toBe(false)
    // oxlint-disable-next-line no-await-in-loop
    await click('遠く')
    // oxlint-disable-next-line no-await-in-loop
    expect((await paper()) === far, '同じ全景に戻る').toBe(true)
  }
  await click('地下')
  await expect(page.locator('.map h2')).not.toContainText('旧塩街道')
  expect((await paper()) === far, '隣の階を重ねない').toBe(false)
  await click('現在地')
  await expect(page.locator('.map h2')).toContainText('石橋村')
  expect((await paper()) === close, '村に戻る').toBe(true)
  await page.screenshot({ path: info.outputPath('village.png') })
  await page.keyboard.press('Escape')
  await page.keyboard.press('Escape')
  const download = page.waitForEvent('download')
  await click('書き出す')
  const after = JSON.parse(readFileSync(await (await download).path(), 'utf8'))
  expect(
    JSON.stringify(after.visited) === JSON.stringify(JSON.parse(text).visited),
    '地図の操作は足跡を変えない',
  ).toBe(true)
  expect(errors).toEqual([])
})
