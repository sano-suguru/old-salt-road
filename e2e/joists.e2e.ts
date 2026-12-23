import { expect } from '@playwright/test'
import { test } from './turn'

test('荷揚げ場の軒柱を順に外し、予告を見て退避。再開後も軒は落ちたまま', async ({ page }, info) => {
  const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click()
  const photo = (name: string) => page.screenshot({ path: info.outputPath(name + '.png') })
  // 操作欄の文字に加え、影の中まで実際に橙の線が出たことを最終画面で調べる。
  async function outline(name: string) {
    const png = await photo(name)
    return page.evaluate(async (src) => {
      const image = new Image()
      image.src = 'data:image/png;base64,' + src
      await image.decode()
      const canvas = document.createElement('canvas')
      canvas.width = 400
      canvas.height = 220
      const context = canvas.getContext('2d')!
      context.drawImage(image, -400, -220)
      const { data } = context.getImageData(0, 0, canvas.width, canvas.height)
      let amber = 0
      for (let i = 0; i < data.length; i += 4) if (data[i]! - data[i + 2]! > 140) amber++
      return amber
    }, png.toString('base64'))
  }
  async function frames(count: number) {
    // 低速の描画環境でも1フレームに固定更新4回。
    // oxlint-disable-next-line no-await-in-loop
    for (let i = 0; i < count; i++) await page.clock.fastForward(135)
  }
  async function examine() {
    await page.keyboard.down('e')
    await frames(4)
    await page.keyboard.up('e')
  }
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.addInitScript(() =>
    localStorage.setItem('road-settings', JSON.stringify({ captions: true })),
  )
  await page.clock.install()
  await page.goto('/')
  await click('世界を選ぶ')
  await click('新しい世界を作る')
  await page.getByLabel('シード').fill('518')
  await click('工兵')
  await click('アルブルック村へ')
  await expect(page.locator('#place')).toHaveText('アルブルック村', { timeout: 45000 })
  await page.clock.pauseAt(new Date((await page.evaluate(() => Date.now())) + 60000))
  // 生成した町で開始位置だけを指定。軒・柱と上に休むガーゴイルはそのまま使う。
  const roofId = 'roost-E-wharf'
  await page.evaluate((id) => {
    const { player, props } = window.road
    const roof = props.find((b) => b.id === id)!
    Object.assign(player, { x: roof.x - 1.62, y: roof.y + 0.5 })
  }, roofId)
  const state = () =>
    page.evaluate((id) => {
      const { props, actors, player, tick, noises } = window.road
      const roof = props.find((b) => b.id === id)!
      const beast = actors.find((a) => a.name === 'ガーゴイル' && a.home.x > 1500)!
      return {
        tick,
        hp: player.hp,
        edge: Math.hypot(
          Math.max(0, Math.abs(player.x - roof.x) - roof.w / 2),
          Math.max(0, Math.abs(player.y - roof.y) - roof.h / 2),
        ),
        roof: roof.hp,
        supports: roof.supports?.length,
        falls: roof.falls,
        beast: beast.hp,
        height: beast.z,
        creaks: noises.filter((s) => s.name === '梁が軋む').map((s) => s.tick),
        crashes: noises.filter((s) => s.name === '屋根が落ちる').map((s) => s.tick),
      }
    }, roofId)
  await page.mouse.move(640, 360)
  await page.mouse.wheel(0, -100)
  await frames(2)
  await photo('before')
  expect(await state()).toMatchObject({ hp: 100, supports: 2, roof: 60, beast: 62 })
  await examine()
  await page.getByRole('button', { name: /^軒柱を外す/ }).click()
  // 解体4秒（120 tick）と次のフレームでの支持判定。
  await frames(31)
  expect(await state()).toMatchObject({ supports: 1, roof: 60, falls: undefined, creaks: [] })
  expect(await outline('one')).toBe(0)

  // 軒下を反対の柱へ歩く。
  await page.keyboard.down('d')
  await frames(6)
  await page.keyboard.down('s')
  await frames(6)
  await page.keyboard.up('s')
  await page.keyboard.up('d')
  await examine()
  const last = page.getByRole('button', { name: /屋根崩落.*軒柱を外す/ })
  await last.hover()
  await frames(1)
  expect(await outline('risk')).toBeGreaterThan(500)
  await last.click()
  await frames(31)
  const warning = await state()
  expect(await outline('warning')).toBeGreaterThan(500)
  await expect(page.locator('#notice')).toContainText('屋根が落ちる！')
  expect(warning).toMatchObject({ supports: 0, roof: 60, hp: 100, crashes: [] })
  expect(warning.creaks).toEqual([warning.falls! - 24])
  expect(warning.edge).toBeLessThan(0.3)
  // 予告が出てから水路へ向かい、落下の1 tick前に危険範囲を抜けたと確認。
  await page.keyboard.down('a')
  await page.keyboard.down('s')
  await frames(5)
  await page.keyboard.up('a')
  await page.keyboard.up('s')
  const safe = await state()
  expect(await outline('safe')).toBeGreaterThan(500)
  expect(safe.edge).toBeGreaterThan(0.3)
  expect(safe.tick).toBe(warning.falls! - 1)
  expect(safe.roof).toBe(60)
  // 一つの効果音で複数の音源を使うため、出力側の左右定位を一つとして数える。
  const count = await page.evaluateHandle(() => {
    let played = 0
    AudioContext.prototype.createStereoPanner = function () {
      played++
      return BaseAudioContext.prototype.createStereoPanner.call(this)
    }
    return () => played
  })
  await frames(1)
  const played = await count.evaluate((read) => read())
  expect(played).toBeGreaterThan(0)
  await expect(page.locator('#notice')).toBeEmpty()
  expect(await outline('fallen')).toBe(0)
  const fallen = await state()
  expect(fallen).toMatchObject({ hp: 100, beast: 42, height: 0, roof: 0, crashes: [warning.falls] })
  await page.keyboard.press('Escape')
  await click('保存してタイトルへ')
  await click('続きから')
  await expect(page.locator('#hud')).toBeVisible()
  await frames(1)
  await expect(page.locator('#caption')).toContainText('屋根が落ちる')
  expect(await count.evaluate((read) => read())).toBe(played)
  await frames(7)
  const restored = await state()
  expect(restored.tick).toBeGreaterThan(fallen.tick + 24)
  expect(restored).toMatchObject({ roof: 0, supports: 0, falls: warning.falls, beast: 42 })
  expect(restored.crashes.filter((n) => n > fallen.tick)).toEqual([])
  expect(await outline('restored')).toBe(0)
})
