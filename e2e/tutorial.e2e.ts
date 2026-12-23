import { expect } from '@playwright/test'
import { test } from './turn'

test('割り当てできないキーを断り、済んだ操作の案内を消し、武器の消耗を伝える', async ({
  page,
}, info) => {
  test.slow()
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.goto('/')
  const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click()
  await click('設定')
  for (const key of ['Control', 'Meta']) {
    // oxlint-disable-next-line no-await-in-loop
    await click('押し返す　Space')
    // oxlint-disable-next-line no-await-in-loop
    await page.keyboard.press(key)
    // oxlint-disable-next-line no-await-in-loop
    await expect(page.getByText(/このキーは使えません/)).toHaveCount(1)
  }
  await click('押し返す　Space')
  await page.keyboard.press('g')
  await expect(page.getByRole('button', { name: '押し返す　G' })).toBeVisible()
  await click('戻る')
  await click('世界を選ぶ')
  await click('新しい世界を作る')
  await page.getByLabel('シード').fill('518')
  await click('石橋村へ')
  await expect(page.locator('#place')).toHaveText('石橋村', { timeout: 25000 })
  const start = await page.evaluate(() => {
    const { x, y } = window.road.player
    return { x, y }
  })
  await page.keyboard.press('b')
  await page.keyboard.press('Escape')
  await page.keyboard.press('g')
  await page.evaluate(() => {
    const p = window.road.player
    p.items.find((s) => s.slot === 'hand')!.wear = 3
    Object.assign(p, { x: 507.5, y: 1509 })
  })
  await expect(page.locator('#hint')).toContainText('操作一覧')
  await page.keyboard.press('e')
  await expect(page.locator('#hint')).toHaveText('')
  await expect(page.locator('#state')).toContainText('残り3回')
  const done = await page.evaluate(() => JSON.parse(localStorage.getItem('road-settings')!).seen)
  expect(done).toEqual(expect.arrayContaining(['build', 'push', 'actions']))
  await page.screenshot({ path: info.outputPath('wear.png') })
  // 最初の8秒を過ぎて井戸を離れる。タイトルでの再表示は読込の後から数える。
  await page.evaluate((at) => {
    window.road.tick += 300
    Object.assign(window.road.player, at)
  }, start)
  const prompt = page.locator('#prompt')
  await expect(prompt).toHaveText('')
  const back = () => page.keyboard.press('Escape')
  await back()
  await click('保存してタイトルへ')
  await click('設定')
  await click('操作案内をもう一度表示')
  await click('戻る')
  await page.reload()
  await click('続きから')
  await expect(page.locator('#hud')).toBeVisible({ timeout: 30000 })
  await expect(prompt).toHaveText('WASD　歩く')
  await page.evaluate(() => Object.assign(window.road.player, { x: 507.5, y: 1509 }))
  await expect(page.locator('#hint')).toContainText('操作一覧')
  await page.evaluate((at) => {
    Object.assign(window.road.player, at)
  }, start)
  await expect(prompt).toHaveText('WASD　歩く')
  await expect(page.locator('#hint')).toHaveText('')
  await back()
  await click('設定')
  await click('操作案内　入')
  await back()
  await back()
  await expect(prompt).toHaveText('')
})

test('640×360・150％と1280×720・125％で負傷、装備、警告、進捗を同時に読める', async ({ page }) => {
  // 実際のHTMLとCSSで、同時に起こり得る通知を一枚の画面に固定する。
  await page.route('**/src/main.ts', (r) =>
    r.fulfill({ contentType: 'application/javascript', body: '' }),
  )
  await page.goto('/')
  const inspect = async (width: number, height: number, scale: number) => {
    await page.setViewportSize({ width, height })
    const overlaps = await page.evaluate((percent) => {
      document.documentElement.style.fontSize = percent + '%'
      document.getElementById('hud')!.hidden = false
      const content = {
        place: '石橋村　／　農家',
        clock: '30日目　14:05　晴れ',
        state:
          '体力 35　持久 28\n◆出血 清潔な布で止血\n喉が渇いた\n空腹\n冷え\nしゃがみ\n片手剣　残り3回\n木盾　破損',
        prompt: 'E　板戸を開ける　長押しで手入れ',
        caption: '右手前・荒い息　左奥・呻き声',
        notice: '喉が渇いた。水を飲もう',
        hint: 'E　長押しで操作一覧',
        progress: '清潔な布で傷を巻く　2秒',
      }
      const nodes = Object.entries(content).map(([id, t]) => {
        const el = document.getElementById(id)!
        el.textContent = t
        return el
      })
      const issues: string[] = []
      for (const a of nodes) {
        const box = a.getBoundingClientRect()
        if (
          !box.width ||
          box.right > innerWidth ||
          box.left < 0 ||
          box.top < 0 ||
          box.bottom > innerHeight
        )
          issues.push(a.id)
        for (const b of nodes) {
          if (a === b) continue
          const z = b.getBoundingClientRect()
          if (box.left < z.right && box.right > z.left && box.top < z.bottom && box.bottom > z.top)
            issues.push(a.id + 'と' + b.id)
        }
      }
      return issues
    }, scale)
    expect(overlaps).toEqual([])
  }
  await inspect(640, 360, 150)
  await inspect(1280, 720, 125)
})
