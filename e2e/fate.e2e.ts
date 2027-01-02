import { expect, test, type Page } from '@playwright/test'
import {
  frames,
  hero,
  leave,
  pass,
  playing,
  pressIn,
  screen,
  startUI,
  titleUI,
  tracks,
  watch,
} from './play.ts'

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
    await expect(list.locator('button:focus')).toHaveAccessibleDescription(
      (await then.textContent())!,
    )
    const marked = await list
      .locator('nav button')
      .evaluateAll((all) =>
        all.filter((b) => getComputedStyle(b).backgroundImage !== 'none').map((b) => b.textContent),
      )
    expect(marked).toEqual([name])
  }
  await frames(page)
  await same('4本の楔を、心臓まで打ち込む', '死者は眠る。')
  await page.mouse.move(at.x + at.width / 2 + 3, at.y + at.height / 2)
  await same('4本の楔を、すべて抜く', '眠っていたものが起きる。')
  await page.mouse.move(900, 120)
  await same('4本の楔を、すべて抜く', '眠っていたものが起きる。')
  await page.mouse.click(900, 120)
  await frames(page)
  await same('4本の楔を、すべて抜く', '眠っていたものが起きる。')
  await page.keyboard.press('ArrowDown')
  await same('両手を当てて、ここに残る', '当て続けている間だけ')
  // 保存を待つ間に選び直しても、前の操作で結末が決まらない。
  const submissions = await page.evaluate(async () => {
    const { app } = window,
      save = app.save.bind(app)
    const choices = app.screens.top!.root.querySelectorAll('button')
    let count = 0
    app.save = () => {
      count++
      return Promise.resolve(true)
    }
    choices[2]!.click()
    choices[0]!.click()
    choices[3]!.click()
    await Promise.resolve()
    app.save = save
    return count
  })
  expect(submissions).toBe(1)
  await frames(page)
  expect(await page.evaluate(() => window.app.play!.game.state.ending)).toBeUndefined()
  await expect(list).toHaveCount(0)
  expect(bad).toEqual([])
})
test('倒れると、同じ人が土地の入口で起き上がり、袋を取り戻せる', async ({ page }) => {
  const bad = watch(page)
  await startUI(page)
  const old = await hero(page)
  await page.evaluate(() => {
    const { hero: h } = window.app.play!.game.state
    h.wounds.push({ kind: 'cut', part: 'body', grade: 1.5, since: 0, rot: 0 })
    h.hp = 0.01
  })
  // 暗い画面には、何に倒されたかだけを出す。
  await expect(page.locator('.veil p')).toHaveText(/倒れた/, { timeout: 60000 })
  await expect(page.locator('.veil p')).toBeInViewport({ ratio: 1 })
  await playing(page)
  await expect(page.locator('.veil p')).toHaveCount(0)
  await page.waitForFunction(() => !window.app.play!.game.state.hero.act, undefined, {
    timeout: 60000,
  })
  const now = await hero(page)
  expect([now.cls, now.right, now.left]).toEqual([old.cls, old.right, old.left])
  expect(now.bag).toEqual([])
  const sack = await page.evaluate(() => window.app.play!.game.state.sacks[0]!)
  expect(Math.hypot(sack.x - old.x, sack.y - old.y)).toBeLessThan(3)
  // 保存した記録でも、起き上がっている。
  await expect
    .poll(() =>
      page.evaluate(async () => (await window.app.shelf.read(1, 'now')).state.sacks.length),
    )
    .toBe(1)
  await page.evaluate((s) => {
    Object.assign(window.app.play!.game.state.hero, { x: s.x + 0.5, y: s.y, z: s.z })
  }, sack)
  await pass(page, 20)
  await page.keyboard.press('KeyE')
  await expect.poll(async () => (await hero(page)).bag).toEqual(old.bag)
  expect(bad).toEqual([])
})
test('楔をあと一打まで沈めて倒れると、死因の下に進み具合が出る', async ({ page }) => {
  const bad = watch(page)
  await startUI(page)
  const prompt = page.locator('.prompt')
  const ui = await page.evaluate(() => {
    const { game, scene } = window.app.play!,
      previous = window.app.settings.ui
    for (const s of game.site.seats) game.state.spent[s.id] = 1
    game.state.foes = []
    game.active = []
    window.app.settings.ui = 2
    scene.eye.dir = 1
    const x = 581.91,
      y = 799.966
    Object.assign(game.state.hero, { x, y, z: game.space.ground(0, x, y) })
    return previous
  })
  // 大きな文字で斜めから近づいても、初回の案内の両端にあるキーと残り打数を読める。
  const size = page.viewportSize()!
  await page.setViewportSize({ width: 840, height: 540 })
  await page.mouse.move(830, 270)
  const first = prompt.locator('p.on')
  await expect(first).toContainText('1回押して約3秒待つ・あと5打', { timeout: 30000 })
  await expect(first.locator('kbd')).toHaveText('E')
  await expect(first).toBeInViewport({ ratio: 1 })
  await page.evaluate(() => (window.app.settings.keys.use = 'NumpadEnter'))
  await expect(first.locator('kbd')).toHaveText('テンキーEnter')
  await expect(first).toBeInViewport({ ratio: 1 })
  expect(await first.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
  await page.evaluate((previous) => {
    const { game, scene } = window.app.play!
    window.app.settings.keys.use = 'KeyE'
    window.app.settings.ui = previous
    scene.eye.dir = 0
    Object.assign(game.state.hero, { x: 583, y: 802.6, z: game.space.ground(0, 583, 802.6) })
    const { x, y, z, layer } = game.state.hero
    game.state.drops.push({
      id: game.nextId(),
      x,
      y,
      z,
      layer,
      stack: { id: 'cloth', n: 1 },
      since: game.state.time,
    })
    game.set('stroke/field', 3)
    game.set('sunk/field/3')
  }, ui)
  await page.setViewportSize(size)
  await expect(prompt).toContainText('あと2打', { timeout: 30000 })
  await expect(prompt).toContainText('拾う')
  await page.keyboard.press('KeyE')
  await expect(prompt).toContainText('振り下ろすまで待つ')
  const above = await prompt.evaluate((el) => {
    const play = window.app.play!,
      { x, y, z } = play.game.state.hero
    return el.getBoundingClientRect().bottom < play.page(x, y, z + 3).y
  })
  expect(above).toBe(true)
  await expect(prompt.locator('kbd')).toHaveText('E')
  await page.mouse.wheel(0, 100)
  await page.evaluate(() => {
    window.app.settings.keys.use = 'KeyU'
  })
  await expect(prompt.locator('kbd')).toHaveText('U')
  await page.keyboard.press('KeyU')
  await expect(prompt.locator('p.on')).toContainText('続きから楔を打つ（あと2打）')
  await expect(page.locator('.doing')).toBeVisible()
  await page.keyboard.press('KeyU')
  await page.waitForFunction(() => window.app.play!.game.flag('stroke/field') === 4)
  await expect(prompt).toContainText('もう一度楔を打つ（あと一打）')
  await page.evaluate(() => {
    const h = window.app.play!.game.state.hero
    h.wounds.push({ kind: 'cut', part: 'body', grade: 1.5, since: 0, rot: 0 })
    h.hp = 0.01
  })
  const lines = page.locator('.veil p')
  await expect(lines).toHaveText(
    ['傷の血が止まらず、倒れた', '打ち込んだ楔は戻っていない。あと一打だ'],
    {
      timeout: 60000,
    },
  )
  expect(
    await lines.evaluateAll(
      ([a, b]) => a!.getBoundingClientRect().bottom < b!.getBoundingClientRect().top,
    ),
  ).toBe(true)
  await playing(page)
  await expect(lines).toHaveCount(0)
  expect(await page.evaluate(() => window.app.play!.game.flag('stroke/field'))).toBe(4)
  await page.keyboard.press('KeyM')
  await expect(screen(page, 'map')).toContainText('あと一打')
  expect(bad).toEqual([])
})
test('心臓を止めた後は同じ世界を歩け、選ぶ前のセーブからもやり直せる', async ({ page }) => {
  const bad = watch(page)
  const heard = tracks(page)
  await startUI(page)
  await choose(page, '4本の楔を、心臓まで打ち込む')
  await expect.poll(() => heard, { timeout: 30000 }).toContain('endStop')
  await expect(screen(page, 'ending').locator('.verse')).toBeInViewport({ ratio: 1 })
  await expect(screen(page, 'ending').getByRole('button').last()).toBeInViewport({ ratio: 1 })
  await pressIn(page, '静かになった島を歩く')
  await playing(page)
  // 歩き始めたら、その場所の音に戻る。
  expect(await page.evaluate(() => window.app.play!.hearing().region)).toBe('ferry')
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
test('番人になると、そこで終わる。開き直しても、結末の画面だけが出る', async ({ page }) => {
  const bad = watch(page)
  const heard = tracks(page)
  await startUI(page)
  await choose(page, '両手を当てて、ここに残る')
  await expect.poll(() => heard, { timeout: 30000 }).toContain('endGuard')
  await expect(screen(page, 'ending').getByRole('button')).toHaveText(['タイトルへ戻る'])
  await pressIn(page, 'タイトルへ戻る')
  await page
    .getByRole('button', { name: /^続きから/ })
    .first()
    .click()
  await expect(screen(page, 'ending')).toBeVisible({ timeout: 90000 })
  expect(await page.evaluate(() => window.app.mode)).toBe('ending')
  expect(bad).toEqual([])
})
test('心臓を止めた後に倒れると、もう目を覚まさず、倒れる前の続きだけが残る', async ({ page }) => {
  await startUI(page)
  await choose(page, '4本の楔を、心臓まで打ち込む')
  await pressIn(page, '静かになった島を歩く')
  await playing(page)
  await page.evaluate(() => {
    const { hero: h } = window.app.play!.game.state
    h.wounds.push({ kind: 'cut', part: 'body', grade: 1.5, since: 0, rot: 0 })
    h.hp = 0.01
  })
  await expect(page.getByText('もう、目は覚めない')).toBeVisible({ timeout: 60000 })
  await expect(page.getByRole('heading', { name: 'HERZGRAB' })).toBeVisible({ timeout: 60000 })
  const kept = await page.evaluate(async () => (await window.app.shelf.read(1, 'now')).state)
  expect([kept.ending, kept.hero.dead]).toEqual(['stop', undefined])
})
test('神が目を覚ました後の世界は、続きから歩けない。選ぶ前へは戻れる', async ({ page }) => {
  const heard = tracks(page)
  await startUI(page)
  await choose(page, '4本の楔を、すべて抜く')
  await expect.poll(() => heard, { timeout: 30000 }).toContain('endWake')
  // 最後に出る二文が一行に収まらなくても、先の文の途中で切らない。
  const verse = screen(page, 'ending').locator('.verse')
  await expect(verse.locator('span')).toHaveCount(2)
  const lines = await verse
    .locator('span')
    .evaluateAll((parts) => parts.map((e) => e.getBoundingClientRect().top))
  expect(lines[1]).toBeGreaterThan(lines[0]!)
  await expect(verse).toBeInViewport({ ratio: 1 })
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
