import { chromium, type Page } from '@playwright/test'
import { createServer } from 'vite'
import type { App } from '../../src/app/app.ts'
import { actions } from '../../src/app/settings.ts'
import { rate, type State } from '../../src/sim/state.ts'
import { view, type Step } from './command.ts'

declare global {
  interface Window {
    app: App
  }
}
export type Spot = {
  place: string
  x: number
  y: number
  // 歩こうとしている速さ。壁に当たっても変わらない。
  vx: number
  vy: number
  hp: number
  held: boolean
  // 歩くキーを押せば動ける。
  able: boolean
  done: boolean
}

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
    if (state) {
      // 題名は背景の絵が描けるまで出ない。記録を書くだけなら、それを待たない。
      await page.waitForFunction(() => 'app' in window, undefined, { timeout: 60000 })
      await page.evaluate((s) => window.app.shelf.write(1, 'now', s), state)
      await page.reload()
    }
    await page.getByRole('heading', { name: 'HERZGRAB' }).waitFor({ timeout: 60000 })
    await pause(page)
    return { page, faults, close }
  } catch (e) {
    await close()
    throw e
  }
}

export async function pause(page: Page) {
  // 題名の絵が出る時は画面が数秒止まる。近い時刻を指定すると、届く前に過ぎて失敗する。
  await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 30000)
  // fastForward はタイマーを一度だけ動かす。命令の残りが次の描画までの16msに満たなくても描く。
  await page.evaluate(() => {
    window.requestAnimationFrame = (f) => window.setTimeout(() => f(performance.now()), 1)
  })
}
// 読み込みと暗転の間は、プレイ時間に数えずに待つ。
const busy = (page: Page) =>
  page.evaluate(() => {
    const { app } = window,
      started = Number(Reflect.get(app, 'started'))
    return app.mode === 'loading' || (app.mode === 'play' ? started < 0 : !started)
  })
// ゲームが一度に進む上限は端数を含めて3 tick。2 tick 以内に等分し、キーを離す直前にも描く。
async function tick(page: Page, ms: number) {
  const frames = Math.ceil(ms / Math.floor(2000 / rate))
  let at = 0
  for (let i = 1; i <= frames; i++) {
    const next = Math.round((i * ms) / frames)
    // oxlint-disable-next-line no-await-in-loop -- 前の描画からの経過時間をゲームに渡す。
    await page.clock.fastForward(next - at)
    at = next
  }
  // 命令が溜まると撮影が何十秒も待たされる。画素を1つ読み、ここまでの描画が済むのを待つ。
  await page.evaluate(() => {
    const gl = window.app.canvas.getContext('webgl2')!,
      old: WebGLFramebuffer | null = gl.getParameter(gl.READ_FRAMEBUFFER_BINDING)
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null)
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4))
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, old)
  })
}
// 暗い画面に出る文は、読む時間があるので一度だけ onword で知らせる。
export async function pass(page: Page, seconds: number, onword?: () => Promise<void>) {
  await tick(page, Math.round(seconds * 1000))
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
    await tick(page, 100)
  }
}
// 画面の中の動きは実時間で進むので、途中の姿を撮らないように終わらせる。
export const shoot = (page: Page) => page.screenshot({ animations: 'disabled' })

// 押している間は、一定の間隔で onlook を呼ぶ。film は途中の画像を撮る時。true を返したら、そこでやめる。
export async function act(
  page: Page,
  step: Step,
  onlook: (seconds: number, film: boolean) => Promise<boolean>,
  onword?: () => Promise<void>,
) {
  const tap = 0.1,
    films = 3
  const run = async (seconds: number) => {
    for (let left = seconds, k = 1; left > 1e-6; left -= glance, k++) {
      const s = Math.min(glance, left)
      // oxlint-disable-next-line no-await-in-loop -- 順に進める。
      await pass(page, s, onword)
      // oxlint-disable-next-line no-await-in-loop -- 途中の画像は、その時点で撮る。
      if (await onlook(s, k % films === 0 && left > glance + 1e-6)) return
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

// 様子を見る間隔の秒数。
export const glance = 0.5
const walks = new Set<string>((['up', 'down', 'left', 'right'] as const).map((a) => actions[a][1]))
// 壁や家具に当たり、歩くキーを押した向きへほとんど進んでいない。壁沿いに横へ流された時も含む。
export const blocked = (step: Step, seconds: number, was?: Spot, now?: Spot) => {
  if (step.do !== 'hold' || !step.codes.some((c) => walks.has(c))) return false
  if (seconds < glance - 1e-6 || !was?.able || !now?.able || was.place !== now.place) return false
  const along = (now.x - was.x) * now.vx + (now.y - was.y) * now.vy
  return along <= 0.4 * seconds * (now.vx ** 2 + now.vy ** 2)
}

// 担当には見せず、中断の判断と振り返りの記録に使う。
export const spot = (page: Page, until?: string): Promise<Spot | undefined> =>
  page.evaluate((flag) => {
    const { play } = window.app
    if (!play) return undefined
    const { game } = play,
      { hero } = game.state
    return {
      place: game.site.survey.caves[hero.layer - 1]?.plan.name ?? '地上',
      x: hero.x,
      y: hero.y,
      vx: hero.vx,
      vy: hero.vy,
      hp: hero.dead === undefined ? Math.round(hero.hp) : 0,
      held: !!hero.held,
      able:
        !play.paused &&
        hero.dead === undefined &&
        !hero.held &&
        !hero.act &&
        !hero.task &&
        !hero.boat &&
        hero.stagger <= 0,
      done: !!flag && !!game.flag(flag),
    }
  }, until)
