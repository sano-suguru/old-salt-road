import { expect, test, type Page } from '@playwright/test'
import { leave, pickClass, playing, pressIn, resume, titleUI, watch } from './play.ts'

test('本編が届く前から楔と読み込み中の文字を出す', async ({ page }) => {
  await page.route('**/*.js', (route) => route.abort())
  await page.goto('/')
  const loading = page.getByRole('status')
  await expect(loading).toHaveText('読み込み中')
  await expect(loading.locator('.spike')).toBeVisible()
  await expect(loading.locator('.meter')).toBeHidden()
})

// 短い表示も取りこぼさないよう、操作の前から画面の変化を記録する。
function record(page: Page) {
  return page.evaluateHandle(() => {
    const root = document.querySelector<HTMLElement>('.loading')!
    const seen = new Set<string>()
    const observer = new MutationObserver(() => {
      if (root.hidden || !root.textContent?.trim()) return
      const image = getComputedStyle(root, '::before').backgroundImage
      const bar = root.querySelector<HTMLElement>('.meter')!
      seen.add(
        [root.textContent.trim(), image === 'none' ? '楔' : '島', bar.hidden ? 'なし' : '帯'].join(
          ' ',
        ),
      )
    })
    observer.observe(root, { attributes: true, childList: true, subtree: true })
    return () => {
      observer.disconnect()
      return [...seen]
    }
  })
}

test('開始と再開では島を映し、通路では楔だけで待ち、操作に戻ると消える', async ({ page }) => {
  const bad = watch(page)
  await titleUI(page)
  const loading = page.locator('.loading')
  await expect(loading).toBeHidden({ timeout: 60000 })
  const log = await record(page)
  await pressIn(page, 'はじめから')
  await pickClass(page, 'knight')
  await playing(page)
  await expect(loading).toBeHidden()
  const layer = await page.evaluate(() => {
    const { game, scene } = window.app.play!
    const { a, b } = game.site.passages.find((p) => p.id === 'pass/village/rock')!
    Object.assign(game.state.hero, a, { vx: 0, vy: 0, vz: 0 })
    scene.eye.jump(game.state.hero)
    return b.layer
  })
  await expect(page.getByText('岩の隙間').first()).toBeVisible({ timeout: 60000 })
  await page.keyboard.press('KeyE')
  await page.waitForFunction((to) => window.app.play!.game.state.hero.layer === to, layer, {
    timeout: 60000,
  })
  await expect(loading).toBeHidden({ timeout: 60000 })
  await expect(page.getByText('外へ出る').first()).toBeVisible({ timeout: 60000 })
  // 帰りは描画が1秒ごとでも、通路の途中だけ遅れを取り戻し、着いた瞬間に止まる。
  const ticks = await page.evaluate(() => {
    const play = window.app.play!
    const { game } = play
    const start = game.tick
    const { stage } = window.app
    const prepare = stage.prepare.bind(stage)
    let requested = false
    stage.prepare = (x, y, destination, urgent) => {
      if (destination === 0 && urgent) requested = true
      prepare(x, y, destination, urgent)
    }
    play.use()
    stage.prepare = prepare
    play.advance(1)
    const first = game.tick - start
    const task = game.state.hero.task
    play.advance(1)
    return {
      requested,
      first,
      need: task?.need,
      total: game.tick - start,
      layer: game.state.hero.layer,
    }
  })
  expect(ticks.requested).toBe(true)
  expect(ticks.first).toBe(3)
  expect(ticks.total).toBe(ticks.need)
  expect(ticks.layer).toBe(0)
  await expect(loading).toBeHidden({ timeout: 60000 })
  await leave(page)
  await resume(page)
  await expect(loading).toBeHidden()
  const phases = await log.evaluate((read) => read())
  expect(phases).toContain('島を生成中 島 なし')
  expect(phases).toContain('周辺を読み込み中 島 帯')
  expect(phases).toContain('移動中 楔 なし')
  expect(phases).toContain('記録を復元中 島 なし')
  expect(bad).toEqual([])
})

test('背景の絵を待つ間も題名に進み具合を出し、残りの地域は後から受け取る', async ({ page }) => {
  const bad = watch(page)
  const asked: string[] = []
  let release: (() => void) | undefined
  const held = new Promise<void>((ok) => {
    release = ok
  })
  let cut = true
  await page.route('**/packs/*.bin', async (route) => {
    const name = route.request().url().split('/').pop()!
    asked.push(name)
    if (name === 'village.bin') await held
    if (name === 'village.bin' && cut) {
      cut = false
      await route.abort()
    } else await route.continue()
  })
  await titleUI(page)
  const loading = page.locator('.loading')
  await expect(page.getByRole('button', { name: 'はじめから' })).toBeVisible()
  await expect(loading).toContainText('読み込み中')
  await expect(loading.locator('.meter')).toBeVisible()
  await expect(loading.locator('.spike')).toBeHidden()
  expect(asked).not.toContain('city.bin')
  // 待たずにクラス選択へ進んでも、進み具合を文章に重ねずに出す。
  await pressIn(page, 'はじめから')
  await expect(loading).toContainText('読み込み中')
  const bar = (await loading.locator('.meter').boundingBox())!,
    told = (await page.locator('.told').boundingBox())!
  expect(bar.y + bar.height).toBeLessThan(told.y)
  await pressIn(page, '戻る')
  await expect(loading.locator('.meter')).toBeVisible()
  release!()
  // 途切れた時も、待たせたままにせず、やり直せるようにする。
  await expect(page.locator('[data-screen="tell"]')).toContainText('通信が途切れて')
  await pressIn(page, 'もう一度読み込む')
  await expect(loading).toBeHidden({ timeout: 60000 })
  await expect.poll(() => asked).toContain('city.bin')
  expect(bad.filter((b) => !b.includes('village.bin'))).toEqual([])
})
