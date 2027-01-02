import { expect, type Page } from '@playwright/test'
import type { App } from '../src/app/app.ts'
import type { ClassId } from '../src/sim/state.ts'

// 遊び始めるまでの操作と、世界の値の読み取り。操作は、できるだけ本物のキーと画面で行う。
declare global {
  interface Window {
    app: App
  }
}
// コンソールの誤りと、捕まえられなかった例外を集める。
// タブの印の画像は start.e2e.ts の1件だけで調べる。
export function watch(page: Page, all = false) {
  const bad: string[] = []
  page.on('pageerror', (e) => bad.push(`例外 ${e.message}`))
  page.on('console', (m) => {
    if (m.type() !== 'error' || (!all && m.location().url.endsWith('/favicon.ico'))) return
    bad.push(`コンソール ${m.text()} ${m.location().url}`)
  })
  return bad
}
// 受け取った音のファイルの名前を、頼んだ順に集める。
export function tracks(page: Page) {
  const list: string[] = []
  page.on('request', (r) => {
    const name = /\/([a-zA-Z]+)(?:-[\w-]+)?\.mp3/.exec(r.url())?.[1]
    if (name) list.push(name)
  })
  return list
}
export const pressIn = (page: Page, name: string) =>
  page.locator('.screen:not([inert])').getByRole('button', { name, exact: true }).first().click()
export const screen = (page: Page, name: string) => page.locator(`[data-screen="${name}"]`)
export const playing = (page: Page) =>
  page.waitForFunction(() => window.app?.mode === 'play' && !window.app.play!.paused, undefined, {
    timeout: 60000,
  })
export async function title(page: Page) {
  // 「はじめから」で作る島を毎回同じにし、失敗した時に同じ島で調べられるようにする。種は1になる。
  await page.addInitScript(() => {
    Math.random = () => 2 ** -31
  })
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'HERZGRAB' })).toBeVisible({ timeout: 60000 })
}
// 世界の画素を調べないテストだけで使う。WebGL の描画命令は送ったまま、
// 三角形を画素に変える処理を省く。画面の文字や地図の別の canvas には触れない。
// 題名は背景の絵を描き終えるまで出ないので、開いた時から省く。
export async function titleUI(page: Page) {
  await page.addInitScript(() => {
    const { prototype } = HTMLCanvasElement
    // oxlint-disable-next-line unbound-method -- 呼ばれた canvas を apply で渡す。
    prototype.getContext = new Proxy(prototype.getContext, {
      apply(get, canvas: HTMLCanvasElement, args) {
        const gl: unknown = Reflect.apply(get, canvas, args)
        if (canvas.className === 'world' && gl instanceof WebGL2RenderingContext)
          gl.enable(gl.RASTERIZER_DISCARD)
        return gl
      },
    })
  })
  await title(page)
}
// 選んであるクラスをもう一度押すとそのまま始まるので、選び直す時だけ押す。
export async function pickClass(page: Page, cls: ClassId) {
  const b = page.locator(`[data-cls="${cls}"]`)
  await expect(b).toBeVisible({ timeout: 60000 })
  if (!(await b.getAttribute('class'))?.includes('on')) await b.click()
  await expect(b).toHaveClass(/on/)
  await pressIn(page, 'この人で始める')
}
// 題名からクラスを選び、操作できるまで進む。
export async function start(page: Page, cls: ClassId = 'knight') {
  await title(page)
  await enter(page, cls)
}
export async function startUI(page: Page, cls: ClassId = 'knight') {
  await titleUI(page)
  await enter(page, cls)
}
async function enter(page: Page, cls: ClassId) {
  await pressIn(page, 'はじめから')
  await pickClass(page, cls)
  await playing(page)
  await arm(page)
}
// 舟から投げられた武器と盾を、足元から拾う。
export async function arm(page: Page) {
  await page.waitForFunction(() => !window.app.play!.game.state.ashore?.arms.length, undefined, {
    timeout: 60000,
  })
  const drops = () => page.evaluate(() => window.app.play!.game.state.drops.length)
  // 拾えたら次のキーを押す。描画の速さで余分に待つ長さが変わらないようにする。
  let left = await drops()
  expect(left).toBeGreaterThan(0)
  while (left > 0) {
    // oxlint-disable-next-line no-await-in-loop -- 足元の品を1つずつ拾う。
    await page.keyboard.press('KeyE')
    left--
    // oxlint-disable-next-line no-await-in-loop -- 1回の操作で1つ拾ったことを確かめる。
    await expect.poll(drops, { timeout: 60000 }).toBe(left)
  }
  expect((await hero(page)).right).toBeDefined()
}
export const hero = (page: Page) =>
  page.evaluate(() => {
    const { hero: h, tick } = window.app.play!.game.state
    return {
      x: h.x,
      y: h.y,
      cls: h.cls,
      bag: h.bag.map((s) => `${s.id}*${s.n}`),
      right: h.right?.id,
      left: h.left?.id,
      act: h.act?.name,
      tick,
    }
  })
// 何も起きないことを確かめる前に、画面が描かれるのを待つ。
// 秒数で待つと、遅い端末では1コマも進まず、起きるはずの誤りを見逃す。
export const frames = (page: Page, count = 15) =>
  page.evaluate(
    (n) =>
      new Promise<void>((ok) => {
        const next = () => (n-- > 0 ? void requestAnimationFrame(next) : ok())
        next()
      }),
    count,
  )
// 開いている間は、世界が止まる。
export async function halted(page: Page) {
  const old = (await hero(page)).tick
  await frames(page)
  expect((await hero(page)).tick).toBe(old)
}
// 描画が遅い端末では世界も遅く進むので、待つ長さは tick で数える。
export async function pass(page: Page, ticks: number) {
  const { tick } = await hero(page)
  await page.waitForFunction((t) => window.app.play!.game.state.tick >= t, tick + ticks, {
    timeout: 60000,
  })
}
// 決めたキーを押し続けて、歩いた距離を返す。
export async function walk(page: Page, key: string, ticks = 27) {
  const old = await hero(page)
  await page.keyboard.down(key)
  await pass(page, ticks)
  await page.keyboard.up(key)
  const now = await hero(page)
  return Math.hypot(now.x - old.x, now.y - old.y)
}
// 一時停止から題名へ戻る。続きは保存される。
export async function leave(page: Page) {
  await page.keyboard.press('Escape')
  await pressIn(page, 'セーブしてタイトルへ戻る')
  await expect(page.getByRole('heading', { name: 'HERZGRAB' })).toBeVisible({ timeout: 20000 })
}
export async function resume(page: Page) {
  await page
    .getByRole('button', { name: /^続きから/ })
    .first()
    .click()
  await playing(page)
}
