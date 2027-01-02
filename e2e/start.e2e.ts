import { expect, test, type Page } from '@playwright/test'
import {
  arm,
  hero,
  pickClass,
  playing,
  pressIn,
  start,
  title,
  titleUI,
  walk,
  watch,
} from './play.ts'

test.describe.configure({ mode: 'parallel' })

const colours = (page: Page) =>
  page.evaluate(() => {
    const from = window.app.canvas
    return new Promise<number>((ok) =>
      requestAnimationFrame(() => {
        const c = document.createElement('canvas')
        c.width = 64
        c.height = 36
        const p = c.getContext('2d')!
        // 描いた直後のコマを写す。
        const look = () => {
          p.drawImage(from, 0, 0, 64, 36)
          const { data } = p.getImageData(0, 0, 64, 36),
            seen = new Set<number>()
          for (let i = 0; i < data.length; i += 4)
            seen.add((data[i]! >> 3) * 1024 + (data[i + 1]! >> 3) * 32 + (data[i + 2]! >> 3))
          ok(seen.size)
        }
        requestAnimationFrame(look)
      }),
    )
  })

test('題名の覆いが取れると舟の絵が映り、コンソールに誤りが出ない', async ({ page }) => {
  const bad = watch(page, true)
  await title(page)
  // 題名だけが表示され、舟の画面が暗いままになっていないか。
  await page.waitForFunction(() => getComputedStyle(window.app.cover).opacity === '0', undefined, {
    timeout: 90000,
  })
  expect(await colours(page)).toBeGreaterThan(20)
  // ブラウザが自動で取りに行くタブの印の画像も、誤りにしない。
  const icon = await page.evaluate(
    () => document.querySelector<HTMLLinkElement>('link[rel~="icon"]')?.href ?? '/favicon.ico',
  )
  if (!icon.startsWith('data:')) expect((await page.request.get(icon)).status()).toBe(200)
  expect(bad).toEqual([])
})
test('クラス選択の左右のキーは、「この人で始める」を選んでいても人を替える', async ({ page }) => {
  await titleUI(page)
  await pressIn(page, 'はじめから')
  const on = (cls: string) => expect(page.locator(`[data-cls="${cls}"]`)).toHaveClass(/on/)
  await expect(page.locator('[data-cls="knight"]')).toBeVisible({ timeout: 60000 })
  await on('knight')
  await page.getByRole('button', { name: 'この人で始める' }).focus()
  await page.keyboard.press('ArrowRight')
  await on('headsman')
  await page.getByRole('button', { name: 'この人で始める' }).focus()
  await page.keyboard.press('KeyD')
  await on('hunter')
  await page.keyboard.press('ArrowLeft')
  await on('headsman')
})
test('マウスを止めたまま歩いた後も、重い一撃は照準へ振る', async ({ page }) => {
  await start(page, 'headsman')
  await page.mouse.move(640, 60)
  // 止めてから2.5秒たつと、歩く向きを向く。照準と逆へ歩き、向きが照準とずれた状態から振らせる。
  await page.evaluate(() => {
    window.app.controls.mouse.at -= 2500
  })
  await walk(page, 'KeyS')
  await page.keyboard.press('KeyV')
  await page.waitForFunction(() => window.app.play!.game.state.hero.act?.name === 'heavy')
  const off = await page.evaluate(() => {
    const { game } = window.app.play!,
      h = game.state.hero,
      p = window.app.play!.spot(),
      turn = h.act!.aim! - Math.atan2(p.y - h.y, p.x - h.x)
    return Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn)))
  })
  expect(off).toBeLessThan(0.3)
})
test('題名からクラスを選んで始め、歩いて攻撃できる', async ({ page }) => {
  const bad = watch(page)
  await start(page, 'headsman')
  expect((await hero(page)).cls).toBe('headsman')
  expect(await walk(page, 'KeyD')).toBeGreaterThan(0.6)
  await page.mouse.click(800, 300)
  await page.waitForFunction(() => window.app.play!.game.state.hero.act)
  // 世界が映っている。真っ黒でも単色でもない。
  expect(await colours(page)).toBeGreaterThan(20)
  expect(bad).toEqual([])
})
test('キーボードだけで、題名から始めるところまで進める', async ({ page }) => {
  const bad = watch(page)
  await title(page)
  await page.keyboard.press('Enter')
  await expect(page.locator('[data-cls="knight"]')).toBeVisible({ timeout: 60000 })
  await page.keyboard.press('ArrowRight')
  await expect(page.locator('[data-cls="headsman"]')).toBeFocused()
  await page.keyboard.press('Enter')
  await playing(page)
  expect((await hero(page)).cls).toBe('headsman')
  expect(bad).toEqual([])
})
test('姿を押すとその人が話し、指しただけでは変わらず、キーでも選べる', async ({ page }) => {
  const bad = watch(page)
  await title(page)
  await pressIn(page, 'はじめから')
  const one = (cls: string) => page.locator(`[data-cls="${cls}"]`),
    told = page.locator('.told')
  await expect(one('knight')).toHaveClass(/on/, { timeout: 60000 })
  // 用意ができるまでの覆いは、画面の端まで届く。
  const veil = await page.locator('.veil').boundingBox()
  expect(veil).toEqual({ x: 0, y: 0, ...page.viewportSize()! })
  await expect(told).toContainText('聖堂騎士')
  await one('hunter').hover()
  await expect(one('knight')).toHaveClass(/on/)
  await one('hunter').click()
  await expect(one('hunter')).toHaveAttribute('aria-pressed', 'true')
  await expect(one('knight')).toHaveAttribute('aria-pressed', 'false')
  await expect(told).toContainText('領主の息子を射殺した')
  // 話している人をもう一度押しても、始まらない。
  await one('hunter').click()
  await expect(told).toBeVisible()
  await page.keyboard.press('ArrowRight')
  await expect(told).toContainText('墓荒らし')
  await pressIn(page, '戻る')
  await expect(page.locator('[data-screen="title"]')).toBeVisible()
  await pressIn(page, 'クレジット')
  await expect(page.locator('.screen.about')).toContainText('Noto Serif JP')
  await expect(page.locator('.screen.about')).toContainText('Shippori Mincho')
  await pressIn(page, '閉じる')
  expect(bad).toEqual([])
})
test('手ぶらで降ろされ、足元へ投げられた武器を拾って始める', async ({ page }) => {
  await title(page)
  await pressIn(page, 'はじめから')
  await pickClass(page, 'headsman')
  await playing(page)
  expect((await hero(page)).right).toBeUndefined()
  await expect(page.getByText('大斧を拾う')).toBeVisible({ timeout: 60000 })
  await arm(page)
  expect((await hero(page)).right).toBe('greataxe')
})
test('文字を最大にしても、題名の項目を題字に重ねない', async ({ page }) => {
  await titleUI(page)
  await pressIn(page, '設定')
  await page.getByRole('slider', { name: '文字と枠の大きさ' }).press('End')
  await pressIn(page, '閉じる')
  for (const size of [
    { width: 800, height: 450 },
    { width: 1280, height: 720 },
    { width: 1920, height: 1080 },
  ]) {
    // oxlint-disable-next-line no-await-in-loop -- 同じ画面の大きさを順に変える。
    await page.setViewportSize(size)
    // 題字の絵は高さ154で、下の方は楔から落ちる血だけになる。大きさの変更が届くまで待つ。
    // oxlint-disable-next-line no-await-in-loop -- 大きさを変えた後に測る。
    await page.waitForFunction(
      ({ width }) => {
        const [logo, nav] = ['.wordmark', '.title nav'].map((s) =>
          document.querySelector(s)!.getBoundingClientRect(),
        )
        return innerWidth === width && nav!.top > logo!.top + (logo!.height * 94) / 154 - 1
      },
      size,
      { timeout: 10000 },
    )
  }
})
test('文字を大きくしても、設定の説明と次の行が重ならず、値を読める', async ({ page }) => {
  await titleUI(page)
  await pressIn(page, '設定')
  const size = page.getByRole('slider', { name: '文字と枠の大きさ' })
  await size.press('End')
  await expect(size).toHaveValue('2')
  const options = page.locator('.options.scroll')
  const check = async () => {
    const clipped = await options.evaluate((list) => {
      const rows = list.querySelectorAll('.option')
      if (list.scrollWidth > list.clientWidth) return ['横にはみ出している']
      return Array.from(rows).flatMap((row) => {
        const box = row.getBoundingClientRect()
        const fits = Array.from(row.children).every((el) => {
          const r = el.getBoundingClientRect()
          return r.top >= box.top && r.bottom <= box.bottom && r.right <= box.right
        })
        return fits ? [] : [row.textContent]
      })
    })
    expect(clipped).toEqual([])
  }
  await check()
  await page.setViewportSize({ width: 800, height: 450 })
  await check()
  await pressIn(page, '音')
  await check()
  await pressIn(page, '操作')
  await check()
})

test('画面の拡大方法を覚え、全画面の開始と解除に合わせて設定を切り替える', async ({ page }) => {
  const bad = watch(page)
  await page.setViewportSize({ width: 1600, height: 900 })
  await titleUI(page)
  await pressIn(page, '設定')
  const dot = () => page.evaluate(() => document.documentElement.style.getPropertyValue('--dot'))
  expect(await dot()).toBe('2.5px')
  await pressIn(page, '画面の拡大　画面に合わせる')
  expect(await dot()).toBe('2px')
  await page.reload()
  await pressIn(page, '設定')
  expect(await dot()).toBe('2px')
  await pressIn(page, '画面の拡大　整数倍')
  expect(await dot()).toBe('2.5px')
  await pressIn(page, '全画面にする')
  await expect(page.getByRole('button', { name: 'ウィンドウに戻す' })).toBeVisible()
  expect(await page.evaluate(() => document.fullscreenElement === document.documentElement)).toBe(
    true,
  )
  await page.evaluate(() => document.exitFullscreen())
  await expect(page.getByRole('button', { name: '全画面にする' })).toBeVisible()
  await page.keyboard.press('Alt+Enter')
  await pressIn(page, 'ウィンドウに戻す')
  await expect.poll(() => page.evaluate(() => !!document.fullscreenElement)).toBe(false)
  expect(bad).toEqual([])
})
