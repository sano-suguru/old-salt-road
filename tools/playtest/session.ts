import { chromium, type Page } from '@playwright/test'
import { createServer } from 'vite'
import type { App } from '../../src/app/app.ts'
import type { State } from '../../src/sim/state.ts'
import { view, type Step } from './command.ts'

declare global {
  interface Window {
    app: App
  }
}
export type Spot = { place: string; x: number; y: number; hp: number; held: boolean; done: boolean }

// ゲームの時計を止めておき、命令の分だけ進める。描画は省かない。
// 省くと、場所を移った後も前の場所の絵が残り、担当が違う景色を見て遊んでしまう。
export async function open(state?: State) {
  const server = await createServer({
    mode: 'playwright',
    logLevel: 'error',
    server: { host: '127.0.0.1', port: 0 },
  })
  let browser: Awaited<ReturnType<typeof chromium.launch>> | undefined
  const close = async () => {
    await browser?.close()
    await server.close()
  }
  try {
    await server.listen()
    const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH
    browser = await chromium.launch({
      ...(executablePath ? { executablePath } : {}),
      args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
    })
    const page = await browser.newPage({ viewport: view })
    const faults: string[] = []
    page.on('pageerror', (e) => faults.push(e.message))
    await page.clock.install()
    await page.goto(server.resolvedUrls!.local[0]!)
    const heading = page.getByRole('heading', { name: 'HERZGRAB' })
    await heading.waitFor({ timeout: 60000 })
    if (state) {
      await page.evaluate((s) => window.app.shelf.write(1, 'now', s), state)
      await page.reload()
      await heading.waitFor({ timeout: 60000 })
    }
    await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 1000)
    // ゲームは1秒に30回進むので、それより細かく描かせない。
    await page.evaluate(() => {
      window.requestAnimationFrame = (f) => window.setTimeout(() => f(performance.now()), 1000 / 30)
    })
    return { page, faults, close }
  } catch (e) {
    await close()
    throw e
  }
}

// 読み込みと暗転の間は、プレイ時間に数えずに待つ。
const busy = (page: Page) =>
  page.evaluate(() => {
    const { app } = window,
      started = Number(Reflect.get(app, 'started'))
    return app.mode === 'loading' || (app.mode === 'play' ? started < 0 : !started)
  })
// 暗い画面に出る文は、読む時間があるので一度だけ onword で知らせる。
export async function pass(page: Page, seconds: number, onword?: () => Promise<void>) {
  await page.clock.runFor(Math.round(seconds * 1000))
  const end = Date.now() + 120000
  let told = false
  // oxlint-disable-next-line no-await-in-loop -- 1コマずつ、準備が済んだかを見る。
  while (await busy(page)) {
    if (Date.now() > end) throw Error('読み込みが終わりません')
    // oxlint-disable-next-line no-await-in-loop -- 文は次の景色が出ると消える。
    if (!told && onword && (await page.locator('.veil.on p').count())) {
      told = true
      // oxlint-disable-next-line no-await-in-loop -- 同上。
      await onword()
    }
    // oxlint-disable-next-line no-await-in-loop -- 読み込みは実時間で進む。
    await new Promise((resolve) => setTimeout(resolve, 50))
    // oxlint-disable-next-line no-await-in-loop -- 読めた分をゲームに受け取らせる。
    await page.clock.runFor(100)
  }
}
// 画面の中の動きは実時間で進むので、途中の姿を撮らないように終わらせる。
export const shoot = (page: Page) => page.screenshot({ animations: 'disabled' })

// 押している間は、一定の間隔で onlook を呼ぶ。true を返したら、そこでやめる。
export async function act(
  page: Page,
  step: Step,
  onlook: (seconds: number, last: boolean) => Promise<boolean>,
  onword?: () => Promise<void>,
) {
  const tap = 0.1,
    gap = 1.5
  const run = async (seconds: number) => {
    for (let left = seconds; left > 1e-6; left -= gap) {
      const s = Math.min(gap, left)
      // oxlint-disable-next-line no-await-in-loop -- 順に進める。
      await pass(page, s, onword)
      // oxlint-disable-next-line no-await-in-loop -- 途中の画像は、その時点で撮る。
      if (await onlook(s, left <= gap)) return
    }
  }
  const held = async (codes: string[], seconds: number) => {
    for (const c of codes)
      // oxlint-disable-next-line no-await-in-loop -- 書かれた順に押す。
      await page.keyboard.down(c)
    try {
      await run(seconds)
    } finally {
      for (const c of codes)
        // oxlint-disable-next-line no-await-in-loop -- 押したままにしない。
        await page.keyboard.up(c)
    }
  }
  if (step.do === 'key') await held(step.codes, tap)
  else if (step.do === 'hold') await held(step.codes, step.seconds)
  else if (step.do === 'mouse') await page.mouse.move(step.x, step.y)
  else if (step.do === 'wheel') await page.mouse.wheel(0, step.by * 100)
  else if (step.do === 'wait') return run(step.seconds)
  else {
    const { button } = step
    await page.mouse.down({ button })
    try {
      await run(step.seconds)
    } finally {
      await page.mouse.up({ button })
    }
  }
  // 離したことを、次の命令の前にゲームへ伝える。
  return run(tap)
}

// 担当には見せず、振り返りのために記録する。
export const spot = (page: Page, until?: string): Promise<Spot | undefined> =>
  page.evaluate((flag) => {
    const game = window.app.play?.game
    if (!game) return undefined
    const { hero } = game.state
    return {
      place: game.site.survey.caves[hero.layer - 1]?.plan.name ?? '地上',
      x: Math.round(hero.x),
      y: Math.round(hero.y),
      hp: hero.dead === undefined ? Math.round(hero.hp) : 0,
      held: !!hero.held,
      done: !!flag && !!game.flag(flag),
    }
  }, until)
