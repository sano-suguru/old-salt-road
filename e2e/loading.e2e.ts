import { expect, test, type Page } from '@playwright/test'
import { leave, pickClass, playing, pressIn, resume, titleUI, tracks, watch } from './play.ts'

test.describe.configure({ mode: 'parallel' })

test('本編が届く前から楔と読み込み中の文字を出す', async ({ page }) => {
  await page.route('**/*.js', (route) => route.abort())
  await page.goto('/')
  const loading = page.getByRole('status')
  await expect(loading).toHaveText('読み込み中')
  await expect(loading.locator('.spike')).toBeVisible()
  await expect(loading.locator('.meter')).toBeHidden()
  await expect(loading.locator('span')).toBeInViewport({ ratio: 1 })
})
test('WebGL 2 を使えない端末では、遊ぶための設定を読める', async ({ page }) => {
  await page.addInitScript(() => {
    const proto = HTMLCanvasElement.prototype
    // oxlint-disable-next-line unbound-method -- 元の getContext を apply で呼び出す。
    proto.getContext = new Proxy(proto.getContext, {
      apply(get, canvas: HTMLCanvasElement, args) {
        return args[0] === 'webgl2' ? null : Reflect.apply(get, canvas, args)
      },
    })
  })
  await page.setViewportSize({ width: 640, height: 360 })
  await page.goto('/')
  const message = page.getByRole('alert')
  await expect(message).toContainText('WebGL 2')
  await expect(message).toContainText('グラフィック アクセラレーション')
  await expect(message.locator('p')).toBeInViewport({ ratio: 1 })
  await expect(page.locator('.loading')).toHaveCount(0)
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

test('題名は背景の絵と同時に出し、待つ間は進み具合を示し、残りの地域は後から受け取る', async ({
  page,
}) => {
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
  await page.goto('/')
  const loading = page.locator('.loading'),
    menu = page.getByRole('button', { name: 'はじめから' })
  await expect(loading.locator('.meter')).toBeVisible({ timeout: 60000 })
  await expect(loading).toContainText('読み込み中')
  await expect(loading.locator('.spike')).toBeVisible()
  await expect(menu).toBeHidden()
  expect(asked).not.toContain('city.bin')
  // 絵が出る前に題名や項目が出たコマを残す。
  const early = await page.evaluateHandle(() => {
    const { app } = window
    const seen: number[] = []
    const look = () => {
      if (app.screens.has('title') && app.cover.classList.contains('on'))
        seen.push(performance.now())
      requestAnimationFrame(look)
    }
    look()
    return seen
  })
  release!()
  // 途切れた時も、待たせたままにせず、やり直せるようにする。
  await expect(page.locator('[data-screen="tell"]')).toContainText('通信が途切れて')
  const retry = page.getByRole('alertdialog', { name: '読み込めない' })
  await expect(retry.getByRole('button', { name: 'もう一度読み込む' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(retry).toBeVisible()
  await pressIn(page, 'もう一度読み込む')
  await expect(menu).toBeVisible({ timeout: 60000 })
  await expect(loading).toBeHidden({ timeout: 60000 })
  expect(await early.jsonValue()).toEqual([])
  await expect.poll(() => asked).toContain('city.bin')
  expect(bad.filter((b) => !b.includes('village.bin'))).toEqual([])
})

test('題名では題名の曲を流し、遊んでいる間に画面を開いても題名の曲に戻らない', async ({ page }) => {
  const heard = tracks(page)
  await titleUI(page)
  await page.keyboard.press('ArrowDown')
  await expect.poll(() => heard, { timeout: 60000 }).toContain('title')
  expect(heard).not.toContain('road')
  await pressIn(page, 'はじめから')
  await pickClass(page, 'knight')
  await playing(page)
  await expect.poll(() => heard, { timeout: 60000 }).toContain('ferry')
  const before = heard.length
  await page.keyboard.press('Escape')
  await pressIn(page, '続ける')
  await playing(page)
  expect(heard.slice(before)).toEqual([])
})
