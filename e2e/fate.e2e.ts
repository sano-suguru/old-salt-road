import { expect, test, type Page } from '@playwright/test'
import {
  hero,
  leave,
  pickClass,
  playing,
  pressIn,
  screen,
  startUI,
  titleUI,
  watch,
} from './play.ts'

// 結末ごとに別のページで始めるので、CI では同じファイルの中でも分けて実行できる。
test.describe.configure({ mode: 'parallel' })

// 最後の番人を倒した所まで進んだ事にして、心臓の前の選択を開く。
async function open(page: Page) {
  await page.evaluate(() => {
    const { play } = window.app,
      { game } = play!
    game.state.stakes = ['field', 'marsh', 'mine', 'fortress']
    game.set('heartOpen', 1)
    game.set('sextonDown', 1)
    play!.onnews({ kind: 'panel', panel: 'choose', target: '' })
  })
}
async function choose(page: Page, text: string) {
  await open(page)
  await pressIn(page, text)
  await expect(screen(page, 'ending')).toBeVisible({ timeout: 30000 })
  // 押すたびに次の文へ進み、最後の文で、次にすることを選べる。
  const nav = screen(page, 'ending').locator('nav')
  await expect
    .poll(
      async () => {
        if (!(await nav.isVisible())) await page.keyboard.press('Enter')
        return nav.isVisible()
      },
      { timeout: 30000, intervals: [200] },
    )
    .toBe(true)
}

test('最後の選択は、マウスがどこにあっても、印と説明と決定キーの先が同じ', async ({ page }) => {
  const bad = watch(page)
  await startUI(page)
  await open(page)
  const list = screen(page, 'choose'),
    then = list.locator('.then'),
    second = list.getByRole('button', { name: '4本の楔を、すべて抜く' }),
    at = (await second.boundingBox())!
  await page.keyboard.press('Escape')
  await expect(list).toHaveCount(0)
  // 二番目の項目が出る所へマウスを置いたまま、もう一度開く。
  await page.mouse.move(at.x + at.width / 2, at.y + at.height / 2)
  await open(page)
  const same = async (name: string, text: string) => {
    await expect(list.locator('button:focus')).toHaveText(name)
    await expect(then).toContainText(text)
    const marked = await list
      .locator('nav button')
      .evaluateAll((all) =>
        all.filter((b) => getComputedStyle(b).backgroundImage !== 'none').map((b) => b.textContent),
      )
    expect(marked).toEqual([name])
  }
  await page.waitForTimeout(400)
  await same('4本の楔を、心臓まで打ち込む', '死者は眠る。')
  await page.mouse.move(at.x + at.width / 2 + 3, at.y + at.height / 2)
  await same('4本の楔を、すべて抜く', '眠っていたものが起きる。')
  await page.mouse.move(900, 120)
  await same('4本の楔を、すべて抜く', '眠っていたものが起きる。')
  await page.mouse.click(900, 120)
  await page.waitForTimeout(200)
  await same('4本の楔を、すべて抜く', '眠っていたものが起きる。')
  await page.keyboard.press('ArrowDown')
  await same('両手を当てて、ここに残る', '当て続けている間だけ')
  expect(bad).toEqual([])
})
test('倒れると次のクラスを選び、前の主人公の遺体が残った同じ世界で続けられる', async ({ page }) => {
  const bad = watch(page)
  await startUI(page)
  const old = await hero(page)
  await page.evaluate(() => {
    window.app.play!.game.state.hero.wounds.push({
      kind: 'cut',
      part: 'body',
      grade: 1.5,
      since: 0,
      rot: 0,
    })
    window.app.play!.game.state.hero.hp = 0.01
  })
  await pickClass(page, 'headsman')
  await playing(page)
  const now = await hero(page)
  expect([now.cls, now.nth]).toEqual(['headsman', 2])
  const body = await page.evaluate(() => {
    const f = window.app.play!.game.state.foes.find((v) => v.who === 'knight')
    return f && { x: f.x, y: f.y, dead: f.dead !== undefined, stock: f.stock?.length }
  })
  expect(body?.dead).toBe(true)
  expect(body?.stock).toBeGreaterThan(0)
  expect(Math.hypot(body!.x - old.x, body!.y - old.y)).toBeLessThan(3)
  // 保存した記録も、次の主人公になっている。
  await expect
    .poll(() => page.evaluate(async () => (await window.app.shelf.read(1, 'now')).state.hero.nth))
    .toBe(2)
  expect(bad).toEqual([])
})
test('心臓を止めた後は同じ世界を歩け、選ぶ前のセーブからもやり直せる', async ({ page }) => {
  const bad = watch(page)
  await startUI(page)
  await choose(page, '4本の楔を、心臓まで打ち込む')
  await pressIn(page, '静かになった島を歩く')
  await playing(page)
  await leave(page)
  await pressIn(page, 'セーブデータ')
  await pressIn(page, 'セーブした所から再開')
  // 今の続きが消えることを、先に確かめる。
  await expect(screen(page, 'ask')).toContainText('進めた分は消える')
  await pressIn(page, '再開する')
  await playing(page)
  expect(await page.evaluate(() => window.app.play!.game.state.ending)).toBeUndefined()
  expect(bad).toEqual([])
})
test('番人になった後は、次の主人公で続ける。題名へ戻ってから開いても同じになる', async ({
  page,
}) => {
  const bad = watch(page)
  await startUI(page)
  await choose(page, '両手を当てて、ここに残る')
  await pressIn(page, 'タイトルへ戻る')
  await page
    .getByRole('button', { name: /^続きから/ })
    .first()
    .click()
  // 地下に残った主人公を、そのまま動かす事はできない。結末の画面からでも、次のクラスへ進めばよい。
  // 世界を読み込む長さは機械の速さで変わるので、読み込みの終わりを先に待つ。
  await page.waitForFunction(() => window.app.mode !== 'title', undefined, { timeout: 20000 })
  await page.waitForFunction(() => window.app.mode !== 'loading', undefined, { timeout: 60000 })
  await expect
    .poll(
      async () =>
        (await screen(page, 'ending').count()) +
        (await page.locator('[data-cls="hunter"]').count()),
      { timeout: 30000 },
    )
    .toBeGreaterThan(0)
  if (await screen(page, 'ending').count()) await pressIn(page, '次の人で続ける')
  await pickClass(page, 'hunter')
  await playing(page)
  expect((await hero(page)).nth).toBe(2)
  expect(bad).toEqual([])
})
test('神が目を覚ました後の世界は、続きから歩けない。選ぶ前へは戻れる', async ({ page }) => {
  await startUI(page)
  await choose(page, '4本の楔を、すべて抜く')
  await pressIn(page, 'タイトルへ戻る')
  await expect(page.getByRole('button', { name: 'セーブデータ' })).toBeVisible({ timeout: 20000 })
  const go = page.getByRole('button', { name: /^続きから/ }).first()
  if (await go.count()) {
    await go.click()
    await page.waitForFunction(() => window.app.mode !== 'title', undefined, { timeout: 20000 })
    await page.waitForFunction(() => window.app.mode !== 'loading', undefined, { timeout: 40000 })
    expect(await page.evaluate(() => window.app.mode)).not.toBe('play')
    await titleUI(page)
  }
  await pressIn(page, 'セーブデータ')
  await pressIn(page, 'セーブした所から再開')
  // 今の続きが消えることを、先に確かめる。
  await expect(screen(page, 'ask')).toContainText('進めた分は消える')
  await pressIn(page, '再開する')
  await playing(page)
})
