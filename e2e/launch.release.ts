import { readFile } from 'node:fs/promises'
import { expect, type Page } from '@playwright/test'
import { test } from './turn'

const scene = /\/assets\/scene-[^/]+\.js$/
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true }).first()

async function outfit(page: Page) {
  await button(page, '世界を選ぶ').click()
  await button(page, '新しい世界を作る').click()
  await page.getByLabel('シード').fill('518')
  await button(page, '弓兵').click()
}

async function backup(page: Page) {
  const downloaded = page.waitForEvent('download')
  await button(page, '書き出す').click()
  return readFile(await (await downloaded).path(), 'utf8')
}

test('風景を受け取れない時は新規作成を止め、保存済みの世界を書き出せる', async ({ page }, info) => {
  test.slow()
  const errors: string[] = []
  const shots: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('request', (r) => {
    if (scene.test(r.url())) shots.push(r.url())
  })
  const fail = () => page.route(scene, (route) => route.abort('failed'))
  const click = (name: string) => button(page, name).click({ timeout: 30000 })
  const unavailable = async () => {
    await expect(page.locator('#menu')).toContainText('風景を読み込めませんでした', {
      timeout: 60000,
    })
    await expect(page.locator('#hud')).toBeHidden()
    await expect(button(page, '再読み込み')).toBeInViewport()
  }
  await fail()
  await page.goto('/')
  await click('設定')
  await click('戻る')
  expect(shots).toHaveLength(0)
  // 職を選ぶ画面で立ち姿のために一度、出発で改めて一度取りに行く。
  await outfit(page)
  await expect.poll(() => shots.length).toBe(1)
  await click('アルブルック村へ')
  await unavailable()
  const failed = shots.length
  await page.screenshot({ path: info.outputPath('failed.png') })
  await page.unroute(scene)
  await click('再読み込み')
  await click('世界を選ぶ')
  await expect(page.getByText(/空き枠/)).toHaveCount(3)
  await click('戻る')
  await outfit(page)
  await click('アルブルック村へ')
  await expect(page.locator('#place')).toHaveText('アルブルック村', { timeout: 60000 })
  expect(shots).toHaveLength(failed + 1)
  await page.keyboard.press('Escape')
  await click('保存してタイトルへ')
  await click('世界を選ぶ')
  const first = await backup(page)
  expect(JSON.parse(first)).toMatchObject({ seed: 518, player: { job: '弓兵' } })
  await fail()
  await page.reload()
  await click('続きから')
  await unavailable()
  expect(shots).toHaveLength(failed + 2)
  await click('戻る')
  await expect(button(page, '続きから')).toBeDisabled()
  await page.screenshot({ path: info.outputPath('retry.png') })
  await click('世界を選ぶ')
  await expect(button(page, '読み込む')).toBeDisabled()
  await expect(button(page, '新しい世界を作る')).toBeDisabled()
  expect((await backup(page)) === first).toBe(true)
  expect(shots).toHaveLength(failed + 2)
  await click('戻る')
  await page.unroute(scene)
  await click('描画を再試行')
  await click('続きから')
  await expect(page.locator('#place')).toHaveText('アルブルック村', { timeout: 60000 })
  expect(shots).toHaveLength(failed + 3)
  expect(errors).toEqual([])
})

test('風景の読込を待つ間にGPUが戻っても別枠の操作を開かず、最初の絵で停止する', async ({
  page,
}, info) => {
  test.slow()
  let release!: () => void
  const hold = new Promise<void>((resolve) => {
    release = resolve
  })
  await page.route(scene, async (route) => {
    await hold
    await route.continue()
  })
  await page.goto('/')
  const request = page.waitForRequest(scene, { timeout: 30000 })
  await outfit(page)
  await button(page, 'アルブルック村へ').click()
  await request
  try {
    const restored = await page.evaluate(async () => {
      const world = document.querySelector<HTMLCanvasElement>('#world')!
      const ext = world.getContext('webgl2')!.getExtension('WEBGL_lose_context')
      if (!ext) return false
      const ready = new Promise<void>((resolve) =>
        world.addEventListener('webglcontextrestored', () => resolve(), { once: true }),
      )
      world.addEventListener(
        'webglcontextlost',
        () => setTimeout(() => ext.restoreContext(), 150),
        { once: true },
      )
      ext.loseContext()
      await ready
      return true
    })
    test.skip(!restored, 'WEBGL_lose_context非対応')
    await expect(page.locator('#menu .busy')).toHaveText('谷に道を通しています')
    await expect(page.getByRole('button')).toHaveCount(0)
  } finally {
    release()
  }
  await expect(button(page, '再開')).toBeEnabled({ timeout: 60000 })
  await expect(page.locator('#warning')).toHaveText('')
  await expect(page.locator('#cover')).toBeHidden()
  await page.screenshot({ path: info.outputPath('restored.png') })
  await button(page, '再開').click()
  await expect(page.locator('#place')).toHaveText('アルブルック村', { timeout: 30000 })
})

test('WebGL 2 が無効な時も風景を読まず記録を取り出せる', async ({ page }, info) => {
  test.slow()
  await page.goto('/')
  await outfit(page)
  await button(page, 'アルブルック村へ').click()
  await expect(page.locator('#place')).toHaveText('アルブルック村', { timeout: 60000 })
  await page.keyboard.press('Escape')
  await button(page, '保存してタイトルへ').click()
  await button(page, '世界を選ぶ').click()
  const first = await backup(page)
  const shots: string[] = []
  page.on('request', (r) => {
    if (scene.test(r.url())) shots.push(r.url())
  })
  await page.addInitScript(() => {
    const canvas = HTMLCanvasElement.prototype
    canvas.getContext = new Proxy(Reflect.get(canvas, 'getContext'), {
      apply(target, that, args) {
        if (args[0] === 'webgl2') return null
        return Reflect.apply(target, that, args)
      },
    })
  })
  await page.setViewportSize({ width: 640, height: 360 })
  await page.reload()
  await expect(page.locator('#menu')).toContainText('WebGL 2 が使えません')
  await expect(button(page, '描画を再試行')).toBeInViewport()
  await expect(button(page, '続きから')).toBeDisabled()
  await page.screenshot({ path: info.outputPath('nogl.png') })
  await button(page, '世界を選ぶ').click()
  await expect(button(page, '読み込む')).toBeDisabled()
  await expect(button(page, '新しい世界を作る')).toBeDisabled()
  expect((await backup(page)) === first).toBe(true)
  expect(shots).toHaveLength(0)
})

test('層数と画像寸法の上限はタイトルで確認する', async ({ page }) => {
  const shots: string[] = []
  page.on('request', (r) => {
    if (scene.test(r.url())) shots.push(r.url())
  })
  await page.addInitScript(() => {
    const gpu = WebGL2RenderingContext.prototype
    gpu.getParameter = new Proxy(Reflect.get(gpu, 'getParameter'), {
      apply(target, that, args) {
        if (location.search === '?layers' && args[0] === gpu.MAX_ARRAY_TEXTURE_LAYERS) return 25
        if (location.search === '?size' && args[0] === gpu.MAX_TEXTURE_SIZE) return 1023
        return Reflect.apply(target, that, args)
      },
    })
  })
  const limited = async (limit: 'layers' | 'size') => {
    await page.goto('/?' + limit)
    await expect(page.locator('#menu')).toContainText('描画用の画像を確保できません')
    await button(page, '世界を選ぶ').click()
    await expect(button(page, '新しい世界を作る')).toBeDisabled()
  }
  await limited('layers')
  await limited('size')
  expect(shots).toHaveLength(0)
})

test('風景の応答が途絶えてから届いても、新しい旅を勝手に始めない', async ({ page }) => {
  test.slow()
  await page.clock.install()
  await page.goto('/')
  let release!: () => void
  const hold = new Promise<void>((resolve) => {
    release = resolve
  })
  await page.route(scene, async (route) => {
    await hold
    await route.continue()
  })
  const requested = page.waitForRequest(scene)
  await outfit(page)
  await button(page, 'アルブルック村へ').click()
  await requested
  const delivered = page.waitForEvent('requestfinished', (r) => scene.test(r.url()))
  try {
    await page.clock.fastForward(60001)
    await expect(page.locator('#menu')).toContainText('風景を読み込めませんでした', {
      timeout: 60000,
    })
    await button(page, '戻る').click()
    await button(page, '世界を選ぶ').click()
  } finally {
    release()
  }
  await delivered
  await expect(page.getByText(/空き枠/)).toHaveCount(3)
  await expect(button(page, '新しい世界を作る')).toBeDisabled()
  await expect(page.locator('#hud')).toBeHidden()
  await page.reload()
  await button(page, '世界を選ぶ').click()
  await expect(page.getByText(/空き枠/)).toHaveCount(3)
  await expect(button(page, '新しい世界を作る')).toBeEnabled()
})
