import { expect, test } from '@playwright/test'
import { hero, playing, pressIn, screen, start, title, walk, watch } from './play.ts'

test('題名の画面を開いても、コンソールに誤りが出ない', async ({ page }) => {
  const bad = watch(page, true)
  await title(page)
  await page.waitForTimeout(1500)
  // ブラウザが自動で取りに行くタブの印の画像も、誤りにしない。
  const icon = await page.evaluate(
    () => document.querySelector<HTMLLinkElement>('link[rel~="icon"]')?.href ?? '/favicon.ico',
  )
  if (!icon.startsWith('data:')) expect((await page.request.get(icon)).status()).toBe(200)
  expect(bad).toEqual([])
})
test('題名から世界とクラスを選んで始め、歩いて攻撃できる', async ({ page }) => {
  const bad = watch(page)
  await start(page, 'headsman')
  expect((await hero(page)).cls).toBe('headsman')
  expect(await walk(page, 'KeyD')).toBeGreaterThan(0.6)
  await page.mouse.move(800, 300)
  await page.mouse.down()
  await page.waitForTimeout(40)
  await page.mouse.up()
  await expect.poll(async () => (await hero(page)).act).toBeTruthy()
  // 世界が映っている。真っ黒でも単色でもない。
  const colors = await page.evaluate(async () => {
    await new Promise((ok) => setTimeout(ok, 1500))
    const from = document.querySelector('canvas')!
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
  expect(colors).toBeGreaterThan(20)
  expect(bad).toEqual([])
})
test('キーボードだけで、題名から始めるところまで進める', async ({ page }) => {
  const bad = watch(page)
  await title(page)
  await page.keyboard.press('Enter')
  await expect(page.locator('[data-screen="worlds"]')).toBeVisible()
  await page.keyboard.press('Enter')
  await expect(page.locator('[data-cls="knight"]')).toBeVisible({ timeout: 60000 })
  await page.keyboard.press('ArrowRight')
  await expect(page.locator('[data-cls="headsman"]')).toBeFocused()
  await page.keyboard.press('Enter')
  await playing(page)
  expect((await hero(page)).cls).toBe('headsman')
  expect(bad).toEqual([])
})
test('マウスで指しただけではクラスが変わらず、光る項目は一つだけになる', async ({ page }) => {
  await title(page)
  await pressIn(page, '世界を選ぶ')
  await screen(page, 'worlds').getByRole('button', { name: 'ここで始める' }).first().click()
  const knight = page.locator('[data-cls="knight"]'),
    hunter = page.locator('[data-cls="hunter"]')
  await expect(knight).toHaveClass(/on/, { timeout: 60000 })
  // 用意ができるまでの覆いは、画面の端まで届く。
  const veil = await page.locator('.veil').boundingBox()
  expect(veil).toEqual({ x: 0, y: 0, ...page.viewportSize()! })
  await hunter.hover()
  await expect(knight).toHaveClass(/on/)
  const glow = () =>
    page.evaluate(
      () =>
        [...document.querySelectorAll('.classes nav button')].filter(
          (b) => getComputedStyle(b).backgroundColor === 'rgb(58, 34, 28)',
        ).length,
    )
  expect(await glow()).toBe(1)
  await page.keyboard.press('ArrowRight')
  // キーで選んだ所は下線で示すので、マウスの下に残っていた色は消える。
  await expect.poll(glow).toBe(0)
})
