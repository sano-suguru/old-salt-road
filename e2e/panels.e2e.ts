import { expect, test, type Page } from '@playwright/test'
import {
  halted,
  hero,
  playing,
  pressIn,
  screen,
  startUI,
  titleUI,
  resume,
  walk,
  watch,
} from './play.ts'

// 始めるまでが長いので、同じ世界を続けて使う。どの試験も、画面を閉じて遊んでいる所から始める。
let page: Page, bad: string[]
test.beforeAll(async ({ browser }) => {
  page = await browser.newPage()
  bad = watch(page)
  await startUI(page)
})
test.beforeEach(() => playing(page))
test.afterEach(() => expect(bad).toEqual([]))
test.afterAll(() => page.close())

test('持ち物で選んだ品を保ち、長い書き置きをキーで読み進められる', async () => {
  await page.evaluate(() => {
    window.app.play!.game.state.notes.push('elsa1', 'refuge')
  })
  const bag = screen(page, 'bag')
  await page.keyboard.press('Tab')
  await expect(bag.locator('.cell.on')).toBeFocused()
  await pressIn(page, '松明')
  await expect(bag.locator('.what h3')).toHaveText('松明')
  await expect(bag.getByRole('button', { name: '左手に持つ' })).toBeInViewport()
  await pressIn(page, '書き置き')
  const paper = bag.locator('.paper')
  await expect(paper.locator('h3')).toHaveText('逃げて来た者の聞き書き')
  const offset = () => paper.evaluate((el) => el.scrollTop)
  await page.keyboard.press('PageDown')
  await expect.poll(offset).toBeGreaterThan(0)
  await page.keyboard.press('PageUp')
  await expect.poll(offset).toBe(0)
  await page.keyboard.press('PageDown')
  await pressIn(page, 'エルゼの書き置き　一')
  await expect(paper).toContainText('渡し場に着いた。')
  expect(await offset()).toBe(0)
  await pressIn(page, '持ち物')
  await expect(bag.locator('.what h3')).toHaveText('松明')
  await page.keyboard.press('Tab')
})

test('持ち物を開いて装備を替え、開いた時と同じキーで閉じられる', async () => {
  await page.keyboard.press('Tab')
  await expect(screen(page, 'bag')).toBeVisible()
  await halted(page)
  await screen(page, 'bag').getByRole('button', { name: '松明', exact: true }).click()
  await pressIn(page, '左手に持つ')
  await page.keyboard.press('Tab')
  await expect(screen(page, 'bag')).toHaveCount(0)
  await playing(page)
  await expect.poll(async () => (await hero(page)).left).toBe('torch')
  expect((await hero(page)).bag).toContain('shield*1')
})
test('持ち物で布を選ぶと、その場で包帯を作れる', async () => {
  await page.evaluate(() => {
    const { bag } = window.app.play!.game.state.hero
    bag.push({ id: 'cloth', n: 2 })
  })
  const before = (await hero(page)).bag
  await page.keyboard.press('Tab')
  await screen(page, 'bag').getByRole('button', { name: '布', exact: true }).click()
  await pressIn(page, '包帯を作る')
  await expect(screen(page, 'bag')).toHaveCount(0)
  await playing(page)
  await expect
    .poll(async () => (await hero(page)).bag.join(), { timeout: 30000 })
    .not.toContain('cloth')
  expect((await hero(page)).bag.join()).toContain('bandage')
  expect(before.join()).toContain('cloth*2')
})
test('書き置きを開いたまま閉じても、次に開くと持ち物が出る', async () => {
  const bag = screen(page, 'bag')
  await page.keyboard.press('Tab')
  await bag.getByRole('button', { name: '書き置き', exact: true }).click()
  await expect(bag.locator('.tab.on')).toHaveText('書き置き')
  await expect(bag.locator('.tab.on')).toBeFocused()
  await page.keyboard.press('Tab')
  await playing(page)
  await page.keyboard.press('Tab')
  await expect(bag.locator('.tab.on')).toHaveText('持ち物')
  await page.keyboard.press('Tab')
  await expect(bag).toHaveCount(0)
})
test('看板を調べると、書いてある文が読める', async () => {
  const text = await page.evaluate(() => {
    const { game } = window.app.play!,
      p = game.site.posts.find((v) => v.use === 'sign' && !v.layer && v.text)!
    Object.assign(game.state.hero, { x: p.x, y: p.y + 0.9, z: p.z })
    return typeof p.text === 'string' ? p.text : ''
  })
  expect(text.length).toBeGreaterThan(3)
  await expect(page.locator('.prompt')).toContainText('を見る')
  await page.keyboard.press('KeyE')
  await expect(screen(page, 'sign')).toContainText(text)
  await page.keyboard.press('Escape')
  await expect(screen(page, 'sign')).toHaveCount(0)
})
test('材料から包帯を作り、地図を開いて閉じる。キーボードだけで行える', async () => {
  await page.evaluate(() => {
    window.app.play!.game.state.hero.bag = [{ id: 'cloth', n: 2 }]
  })
  await page.keyboard.press('KeyT')
  await expect(screen(page, 'make')).toBeVisible()
  await expect(screen(page, 'make').getByRole('heading', { name: '包帯' })).toBeVisible()
  // 項目を移ると、説明も変わる。
  await page.keyboard.press('ArrowDown')
  await expect(screen(page, 'make').getByRole('heading', { name: '包帯' })).toHaveCount(0)
  await page.keyboard.press('ArrowUp')
  await expect(screen(page, 'make').getByRole('heading', { name: '包帯' })).toBeVisible()
  // 選んだ物をもう一度押すと、「作る」へ移る。
  await page.keyboard.press('Enter')
  await expect(
    screen(page, 'make').getByRole('button', { name: '作る', exact: true }),
  ).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(screen(page, 'make')).toHaveCount(0)
  await expect.poll(async () => (await hero(page)).bag, { timeout: 20000 }).toEqual(['bandage*1'])
  await page.keyboard.press('KeyM')
  await expect(screen(page, 'map').locator('canvas')).toBeVisible()
  await expect(screen(page, 'map')).toContainText('五つ岩の村')
  const map = screen(page, 'map')
  const zoom = map.getByRole('button', { name: 'この辺りを大きく見る' })
  await expect(zoom).toBeFocused()
  await expect(map.locator('canvas')).toHaveAccessibleName(/^全島/)
  await page.keyboard.press('Enter')
  await expect(map.locator('canvas')).toHaveAccessibleName(/^周辺/)
  await expect(map.getByRole('button', { name: '全体を見る' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(zoom).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(screen(page, 'map')).toHaveCount(0)
})
test('地図の絵は小さい画面と大きな文字でも読める高さがあり、文章はキーだけで最後まで読める', async () => {
  const size = page.viewportSize()!
  const old = await page.evaluate(() => {
    const { settings, play } = window.app,
      { state } = play!.game,
      { time, flags, notes } = state
    state.time = 30
    state.flags = { ...flags, stakesKnown: 1 }
    return { ui: settings.ui, time, flags, notes }
  })
  const map = screen(page, 'map'),
    words = map.locator('.instructions'),
    last = words.locator('dd').last(),
    offset = () => words.evaluate((e) => e.scrollTop),
    rest = () => words.evaluate((e) => e.scrollHeight - e.clientHeight - e.scrollTop)
  const check = async (width: number, height: number, ui: number) => {
    const label = `${width}×${height} 大きさ${ui}`
    await page.evaluate((v) => (window.app.settings.ui = v), ui)
    // 文字の大きさは、画面の大きさが変わった時に決め直される。
    await page.setViewportSize({ width: width - 1, height })
    await page.setViewportSize({ width, height })
    await page.keyboard.press('KeyM')
    await expect(map.locator('.panel'), label).toBeInViewport({ ratio: 0.99 })
    await expect(map.locator('canvas'), label).toBeInViewport({ ratio: 0.99 })
    const { wide, high } = await map.locator('canvas').evaluate((c) => ({
      wide: c.clientWidth,
      high: c.clientHeight,
    }))
    expect(high, label).toBeGreaterThan(height * 0.4)
    expect(wide / high, label).toBeCloseTo(1.5, 1)
    const more = await rest()
    /* oxlint-disable no-await-in-loop -- 1回ずつ押して、読み進んだ所を確かめる。 */
    for (let i = 0; i < 40 && (await rest()) > 1; i++) await page.keyboard.press('PageDown')
    // 1px未満の端数は、送り残しとして扱わない。
    await expect(last, label).toBeInViewport({ ratio: 0.9 })
    for (let i = 0; i < 40 && (await offset()) > 0; i++) await page.keyboard.press('PageUp')
    /* oxlint-enable no-await-in-loop */
    expect(await offset(), label).toBe(0)
    await expect(words.locator('.aim'), label).toBeInViewport()
    await page.keyboard.press('KeyM')
    await expect(map).toHaveCount(0)
    return more
  }
  const sizes = [
    [800, 450],
    [960, 540],
    [1280, 720],
    [1600, 900],
  ] as const
  try {
    for (const ui of [1, 2])
      for (const [width, height] of sizes)
        // oxlint-disable-next-line no-await-in-loop -- 同じ画面の大きさを順に変える。
        await check(width, height, ui)
    // 手掛かりが最も多い時。
    await page.evaluate(() => {
      const { state } = window.app.play!.game
      Object.assign(state.flags, { 'stroke/mine': 1, 'been/mine': 1, 'read/sign/city/gate': 1 })
      state.notes = [...state.notes, 'knots', 'elsa2']
    })
    expect(await check(800, 450, 1)).toBeGreaterThan(0)
    expect(await check(800, 450, 2)).toBeGreaterThan(0)
  } finally {
    await page.evaluate(({ ui, ...state }) => {
      window.app.settings.ui = ui
      Object.assign(window.app.play!.game.state, state)
    }, old)
    await page.setViewportSize(size)
  }
})
test('歩くキーを変えると新しいキーで歩け、開き直しても覚えている', async () => {
  await page.keyboard.press('Escape')
  await pressIn(page, '設定')
  await pressIn(page, '操作')
  const key = screen(page, 'options').getByRole('button', { name: /^右へ歩く/ })
  await key.click()
  await expect(key).toHaveText('キーを押す')
  // Escape では変わらない。
  await page.keyboard.press('Escape')
  await expect(key).toHaveText('D')
  await key.click()
  await page.keyboard.press('KeyK')
  await expect(key).toHaveText('K')
  await pressIn(page, '閉じる')
  await pressIn(page, '続ける')
  await playing(page)
  expect(await walk(page, 'KeyD', 15)).toBeLessThan(0.1)
  expect(await walk(page, 'KeyK')).toBeGreaterThan(0.6)
  await titleUI(page)
  await resume(page)
  expect(await walk(page, 'KeyK')).toBeGreaterThan(0.6)
})
test('這う手に掴まれると、首を絞める手だと分かり、キーの連打で振りほどける', async () => {
  await page.evaluate(() => {
    const { game } = window.app.play!,
      seat = game.site.seats.find((v) => v.kind === 'hand' && !v.layer)!
    Object.assign(game.state.hero, { layer: 0, x: seat.x + 0.8, y: seat.y, z: seat.z })
  })
  const on = page.locator('.prompt .on')
  await expect(on).toContainText('連打で首を絞める手を振りほどく', { timeout: 20000 })
  await expect(page.locator('.hint.on')).toHaveCount(0)
  await expect(on.locator('kbd')).toHaveText('F')
  await expect(async () => {
    await page.keyboard.press('KeyF')
    await expect(on.filter({ hasText: '振りほどく' })).toHaveCount(0, { timeout: 150 })
  }).toPass({ timeout: 20000, intervals: [50] })
  expect(await page.evaluate(() => window.app.play!.game.state.hero.held)).toBeUndefined()
})
test('追われたまま住民のそばへ来ると、話せない理由が戸の操作とは別の行に出る', async () => {
  const no = page.locator('.prompt div.no')
  await expect(async () => {
    await page.evaluate(() => {
      const { game } = window.app.play!,
        { hero: h, folk, foes } = game.state,
        f = folk.liese
      Object.assign(h, { layer: f.layer, x: f.x + 0.5, y: f.y, z: f.z, hp: 100 })
      const near = foes.find((v) => v.kind === 'walker' && v.dead === undefined)!
      Object.assign(near, { layer: f.layer, x: f.x + 9, y: f.y, mind: 'chase', target: 'hero' })
      Object.assign(near, {
        aware: 1,
        seen: { layer: h.layer, x: h.x, y: h.y, z: h.z, t: game.tick },
      })
    })
    await expect(no).toContainText('敵が迫っていて、話していられない', { timeout: 1500 })
  }).toPass({ timeout: 30000 })
  await expect(page.locator('.prompt p')).not.toContainText(['話しかける'])
  await page.evaluate(() => {
    for (const f of window.app.play!.game.state.foes)
      if (f.mind === 'chase') Object.assign(f, { mind: 'idle', aware: 0, x: 0, y: 0 })
  })
})
async function visitLiese() {
  const talk = screen(page, 'talk')
  // リーゼは家の中を歩いているので、離れてしまったらもう一度そばへ寄る。
  await expect(async () => {
    const prompt = await page.evaluate(() => {
      const { hero: h, folk } = window.app.play!.game.state,
        f = folk.liese
      Object.assign(h, { layer: f.layer, x: f.x + 0.5, y: f.y, z: f.z })
      return f.met ? 'リーゼと話す' : '話しかける'
    })
    await expect(page.locator('.prompt .on')).toContainText(prompt, { timeout: 4000 })
    await page.keyboard.press('KeyE')
    await expect(talk).toBeVisible({ timeout: 4000 })
  }).toPass({ timeout: 60000 })
  await expect(talk.getByRole('heading', { name: 'リーゼ' })).toBeVisible()
  await halted(page)
  const more = talk.getByRole('button', { name: '続きを聞く' })
  // 何もない所を押して選択が外れても、キーで聞き進められる。
  await talk.locator('.lines').click()
  await expect(async () => {
    if (await more.count()) await page.keyboard.press('KeyE')
    await expect(more).toHaveCount(0, { timeout: 1000 })
  }).toPass({ timeout: 40000 })
  return talk
}
test('住民に話しかけて話を聞き、物を交換し、立ち去れる', async () => {
  const talk = await visitLiese()
  await expect(talk.getByText('旅支度を選ぶ（一包み）')).toHaveCount(0)
  await pressIn(page, '物を交換する')
  await expect(talk.getByText('もらう物', { exact: true })).toBeVisible()
  await expect(talk.getByRole('button', { name: /^交換する/ })).toHaveAttribute(
    'aria-disabled',
    'true',
  )
  const bandage = talk.locator('.trade section').last().getByRole('button', { name: /^包帯/ })
  await bandage.focus()
  await page.keyboard.press('Enter')
  await expect(bandage.locator('em')).toHaveText('1つ')
  await page.keyboard.press('Shift+Enter')
  await expect(bandage).toHaveAttribute('aria-pressed', 'false')
  await page.keyboard.press('Shift+Enter')
  await expect(bandage.locator('em')).toHaveText('4つ')
  await bandage.click({ button: 'right' })
  await expect(bandage).toHaveAttribute('aria-pressed', 'false')
  await pressIn(page, 'やめる')
  await pressIn(page, '立ち去る')
  await expect(talk).toHaveCount(0)
})
test('夜明けに旅支度を見送り、もう一度頼んで大工道具だけを受け取る', async () => {
  await page.evaluate(() => {
    window.app.play!.game.state.time = 30
  })
  const talk = await visitLiese()
  const before = (await hero(page)).bag
  await talk.getByRole('button', { name: '旅支度を選ぶ（一包み）' }).focus()
  // Enter を押し続けても、開いた先の包みを受け取らない。
  await page.keyboard.down('Enter')
  await page.keyboard.down('Enter')
  await page.keyboard.up('Enter')
  expect((await hero(page)).bag).toEqual(before)
  await expect(talk.locator('.lines')).toContainText('一包みだけ')
  await expect(talk.getByRole('button', { name: /^狩り/ })).toContainText('匂いで誘う')
  await expect(talk.getByRole('button', { name: /^狩り/ })).toContainText('匂い袋 ×2・罠・矢 ×4')
  await expect(talk.getByRole('button', { name: /^大工/ })).toContainText('戸を直す')
  await expect(talk.getByRole('button', { name: /^大工/ })).toContainText('金槌・板 ×2・釘 ×4')
  await expect(talk.getByRole('button', { name: /^手当て/ })).toContainText('血を止める')
  await expect(talk.getByRole('button', { name: /^手当て/ })).toContainText(
    '包帯 ×2・添え木・薬草の軟膏',
  )
  const size = page.viewportSize()!
  const ui = await page.evaluate(() => window.app.settings.ui)
  try {
    const tools = talk.getByRole('button', { name: /^手当て/ })
    await talk.getByRole('button', { name: /^大工/ }).focus()
    await page.keyboard.press('ArrowDown')
    await expect(tools).toBeFocused()
    await page.evaluate(() => (window.app.settings.ui = 2))
    await page.setViewportSize({ width: 800, height: 450 })
    await expect(talk.locator('.panel')).toBeInViewport({ ratio: 0.99 })
    // 画面を縮めた後で上の包みを見返し、枠からはみ出した包みは、まず中身だけを見せる。
    await talk.locator('.asks').evaluate((list) => (list.scrollTop = 0))
    await expect(tools).not.toBeInViewport({ ratio: 0.99 })
    await page.keyboard.press('KeyE')
    expect((await hero(page)).bag).toEqual(before)
    await expect(tools).toBeInViewport({ ratio: 0.99 })
    await page.keyboard.press('ArrowDown')
    const later = talk.getByRole('button', { name: '今は見送る' })
    await expect(later).toBeFocused()
    await expect(later).toBeInViewport({ ratio: 0.99 })
    await page.keyboard.press('KeyE')
  } finally {
    await page.evaluate((v) => (window.app.settings.ui = v), ui)
    await page.setViewportSize(size)
  }
  expect((await hero(page)).bag).toEqual(before)
  await pressIn(page, '旅支度を選ぶ（一包み）')
  await expect(talk.getByRole('button', { name: /^狩り/ })).toBeFocused()
  // 会話の続きと同じキーを続けて押しても、最初の包みに決めてしまわない。
  await page.keyboard.press('KeyE')
  await expect(talk.locator('.lines')).toContainText('匂い袋')
  expect((await hero(page)).bag).toEqual(before)
  await page.keyboard.press('KeyE')
  await talk.getByRole('button', { name: /^大工/ }).click()
  await expect(talk.locator('.lines')).toContainText('壊れた戸')
  await expect(talk.locator('.lines')).not.toContainText('切れた先')
  expect((await hero(page)).bag).toEqual(before)
  await expect(talk.getByRole('button', { name: 'ほかの包みを見る' })).toBeFocused()
  await pressIn(page, 'この包みを受け取る')
  await expect(talk.locator('.lines')).toContainText('金槌・板 ×2・釘 ×4を受け取った。')
  await expect(talk.locator('.lines .new')).toContainText('切れた先にも板が続いてる')
  await expect(talk.getByRole('button', { name: '続きを聞く' })).toHaveCount(0)
  await expect(talk.getByText('旅支度を選ぶ（一包み）')).toHaveCount(0)
  await pressIn(page, '立ち去る')
  expect((await hero(page)).bag).toEqual([...before, 'hammer*1', 'plank*2', 'nails*4'])
})
test('夜の眺めでは、血の筋の光が都から外へ広がり、鼓動が止まると消える', async () => {
  const seen = await page.evaluate(async () => {
    const { Outlook } = await import('../src/view/outlook.ts'),
      views = {
        village: new Outlook('village'),
        field: new Outlook('field'),
        flower: new Outlook('flower'),
      },
      out: { id: string; near: number; far: number; still: number }[] = []
    for (const [id, view] of Object.entries(views)) {
      // oxlint-disable-next-line no-await-in-loop -- 眺めを1つずつ読む。
      await view.load('/')
      const { x, y } = view.places().find((m) => m.id === 'city')!
      // 血の筋だけが変わるように、楔をすべて打った後の赤い画素を比べる。
      const shot = (seconds: number, still = false) => {
        const driven = view.places().map((m) => m.id),
          far = { day: 0, dawn: false, driven, open: false, still }
        view.draw(far, seconds, 1, 'knight')
        return view.canvas.getContext('2d')!.getImageData(0, 0, 640, 360).data
      }
      const none = shot(0, true),
        // 鼓動の合間。細い筋だけが見えている。
        lull = shot(0.6)
      const spread = (seconds: number) => {
        const now = shot(seconds)
        let sum = 0,
          all = 0
        for (let i = 0; i < now.length; i += 4) {
          // 霧や鳥は止まらないので、明るさではなく赤みを比べる。
          const v = Math.max(0, now[i]! - now[i + 2]! - lull[i]! + lull[i + 2]! - 30)
          sum += v * Math.hypot(((i / 4) % 640) - x, Math.floor(i / 2560) - y)
          all += v
        }
        return all ? sum / all : 0
      }
      const quiet = shot(0.9, true)
      let still = 0
      for (let i = 0; i < quiet.length; i += 4)
        still = Math.max(still, quiet[i]! - quiet[i + 2]! - none[i]! + none[i + 2]! - 30)
      // 光が野に出た時と、手前に届いた時を比べる。
      out.push({ id, near: spread(0.9), far: spread(1.4), still })
    }
    return out
  })
  for (const v of seen) {
    expect(v.near, v.id).toBeGreaterThan(0)
    expect(v.far, v.id).toBeGreaterThan(v.near * 1.3)
    expect(v.still, v.id).toBe(0)
  }
})
test('花の丘の眺めでは、手前にゲーム中と同じ桃色の花と緑の草が見える', async () => {
  const seen = await page.evaluate(async () => {
    const { Outlook } = await import('../src/view/outlook.ts'),
      view = new Outlook('flower')
    await view.load('/')
    view.draw({ day: 1, dawn: false, driven: [], open: false, still: true }, 0.9, 1, 'knight')
    const d = view.canvas.getContext('2d')!.getImageData(0, 220, 640, 70).data
    let petal = 0,
      grass = 0
    for (let i = 0; i < d.length; i += 4) {
      const [r, g, b] = [d[i]!, d[i + 1]!, d[i + 2]!]
      if (r > 150 && r > g + 20 && b > g - 12) petal++
      if (g > r && g > b + 8) grass++
    }
    return { petal: petal / (d.length / 4), grass: grass / (d.length / 4) }
  })
  expect(seen.petal).toBeGreaterThan(0.03)
  expect(seen.grass).toBeGreaterThan(0.15)
})
test('花の丘の池は、奥の岸の影を水際に映す', async () => {
  const [bank, open] = await page.evaluate(async () => {
    const { Outlook } = await import('../src/view/outlook.ts'),
      view = new Outlook('flower')
    await view.load('/')
    view.draw({ day: 1, dawn: false, driven: [], open: false, still: true }, 0.6, 1, 'knight')
    return ([275, 290] as const).map((y) => {
      const d = view.canvas.getContext('2d')!.getImageData(102, y, 24, 3).data
      let sum = 0
      for (let i = 0; i < d.length; i += 4) sum += d[i]! + d[i + 1]! + d[i + 2]!
      return sum
    })
  })
  expect(bank).toBeLessThan(open! * 0.85)
})
type Box = readonly [x: number, y: number, w: number, h: number]
test('古戦場の丘の眺めでは、城塞の楔のすぐ左に空が見え、都の骨と重ならない', async () => {
  const [gap, sky] = await page.evaluate(async () => {
    const { Outlook } = await import('../src/view/outlook.ts'),
      view = new Outlook('field')
    await view.load('/')
    view.draw({ day: 1, dawn: false, driven: [], open: false, still: true }, 0.6, 1, 'knight')
    return ([408, 440] as const).map((x) => {
      const d = view.canvas.getContext('2d')!.getImageData(x, 88, 6, 10).data
      let sum = 0
      for (let i = 0; i < d.length; i += 4) sum += d[i]! + d[i + 1]! + d[i + 2]!
      return sum
    })
  })
  expect(gap).toBeGreaterThan(sky! * 0.9)
})
// 隣と同じ色の画素の割合で、広い塗り面が残っていないかを見る。
for (const [id, label, box] of [
  ['village', '村', [60, 190, 190, 70]],
  ['field', '古戦場の丘', [330, 190, 300, 110]],
  ['flower', '花の丘', [200, 220, 300, 70]],
] as const satisfies readonly (readonly [string, string, Box])[])
  test(`${label}の眺めでは、手前の地面が昼も夜もゲーム中と同じ細かさで見える`, async () => {
    const flat = await page.evaluate(
      async ([post, [x, y, w, h]]) => {
        const { Outlook } = await import('../src/view/outlook.ts'),
          view = new Outlook(post)
        await view.load('/')
        return [0, 1].map((day) => {
          view.draw({ day, dawn: false, driven: [], open: false, still: true }, 0.6, 1, 'knight')
          const d = new Uint32Array(
            view.canvas.getContext('2d')!.getImageData(x, y, w, h).data.buffer,
          )
          return d.reduce((n, v, i) => n + (i % w && v === d[i - 1] ? 1 : 0), 0) / d.length
        })
      },
      [id, box] as const,
    )
    for (const v of flat) expect(v).toBeLessThan(0.45)
  })
// 眺めごとの、光が都に近い野と手前へ届く時、地平の近くの空、月とその隣の空。
const lookouts = [
  {
    id: 'village',
    label: '村',
    early: { when: 0.85, box: [0, 146, 300, 24] },
    late: { when: 1.35, box: [0, 205, 300, 75] },
    low: [420, 110, 80, 20],
    moon: [216, 68, 16, 4],
    beside: [262, 68, 16, 4],
  },
  {
    id: 'field',
    label: '古戦場の丘',
    early: { when: 1.2, box: [330, 138, 160, 20] },
    late: { when: 1.4, box: [330, 215, 150, 50] },
    low: [540, 92, 80, 18],
    moon: [236, 72, 10, 12],
    beside: [256, 72, 10, 12],
  },
  {
    id: 'flower',
    label: '花の丘',
    early: { when: 0.9, box: [200, 148, 300, 24] },
    late: { when: 1.2, box: [0, 200, 640, 110] },
    low: [180, 120, 80, 16],
    moon: [256, 56, 12, 10],
    beside: [300, 56, 12, 10],
  },
] satisfies readonly {
  id: 'village' | 'field' | 'flower'
  label: string
  early: { when: number; box: Box }
  late: { when: number; box: Box }
  low: Box
  moon: Box
  beside: Box
}[]
const light = (c: readonly number[]) => c.reduce((a, v) => a + v, 0) / 3
const warm = ([r, , b]: readonly number[]) => r! - b!
for (const sight of lookouts) {
  const { label } = sight
  test(`${label}の眺めでは、昼も夜も打つ前の楔と坑口だけが赤く、後ろ姿はクラスで変わる`, async () => {
    const seen = await page.evaluate(async (at) => {
      const { Outlook } = await import('../src/view/outlook.ts'),
        { classes } = await import('../src/sim/state.ts'),
        { regionNames } = await import('../src/ui/words.ts'),
        view = new Outlook(at)
      await view.load('/')
      const places = view.places(),
        ids = places.map((m) => m.id).filter((id) => id !== 'city')
      const shot = (
        day: number,
        driven: readonly string[],
        flash = 1,
        seconds = 0.9,
        cls = classes[0]!,
        still = false,
      ) => {
        view.draw({ day, dawn: false, driven, open: false, still }, seconds, flash, cls)
        return view.canvas.getContext('2d')!.getImageData(0, 0, 640, 360).data
      }
      // その場所の周りで、赤みの強い画素の数と、赤みの合計。
      const red = (d: Uint8ClampedArray, id: string) => {
        const { x, y } = places.find((m) => m.id === id)!
        let n = 0,
          sum = 0
        for (let j = y - 24; j <= y; j++)
          for (let i = x - 8; i <= x + 8; i++) {
            const q = (j * 640 + i) * 4,
              v = d[q]! - d[q + 1]!
            if (v > 50) n++
            sum += Math.max(0, v)
          }
        return { n, sum }
      }
      // 名札の幅は1文字8画素と余白、高さは14画素。
      const wide = (m: { id: string }) => (regionNames[m.id] ?? '').length * 8 + 6
      const clash = places.flatMap((a, i) =>
        places
          .slice(i + 1)
          .filter((b) => Math.abs(a.x - b.x) < (wide(a) + wide(b)) / 2 && Math.abs(a.y - b.y) < 14)
          .map((b) => `${a.id} ${b.id}`),
      )
      return [0, 1].map((day) => {
        const before = shot(day, []),
          after = shot(day, ids),
          // 大地の筋も止めて、楔と坑口に残る赤みだけを見る。
          quiet = shot(day, ids, 1, 0.9, classes[0], true),
          // 鼓動の強い時と弱い時の、赤みの差。
          swing = (flash: number) =>
            Math.abs(
              red(shot(day, [], flash, 0.9), 'mine').sum - red(shot(day, [], flash, 2), 'mine').sum,
            )
        const backs = classes.map((cls) =>
          shot(day, ids, 1, 0.9, cls)
            .slice(200 * 2560, 290 * 2560)
            .join(),
        )
        return {
          ids,
          clash,
          lost: ids.map((id) => red(before, id).n - red(after, id).n),
          quiet: ids.map((id) => red(quiet, id).n),
          swing: [swing(1), swing(0)] as const,
          backs: new Set(backs).size,
          classes: classes.length,
        }
      })
    }, sight.id)
    for (const [day, v] of seen.entries()) {
      expect(v.ids.toSorted()).toEqual(['field', 'fortress', 'marsh', 'mine'])
      expect(v.clash).toEqual([])
      for (const [i, id] of v.ids.entries()) {
        expect(v.lost[i], `${day} ${id}`).toBeGreaterThan(5)
        expect(v.quiet[i], `${day} ${id}`).toBe(0)
      }
      expect(v.swing[1]).toBeLessThan(v.swing[0] * 0.5)
      expect(v.backs).toBe(v.classes)
    }
  })
  test(`${label}の眺めでは、昼も夜も、鼓動の光が都から手前まで届く`, async () => {
    const seen = await page.evaluate(async ({ id, early, late }) => {
      const { Outlook } = await import('../src/view/outlook.ts'),
        view = new Outlook(id)
      await view.load('/')
      const ids = view.places().map((m) => m.id)
      const shot = (day: number, seconds: number, box: Box, flash: number) => {
        const far = { day, dawn: false, driven: ids, open: false, still: false }
        view.draw(far, seconds, flash, 'knight')
        return view.canvas.getContext('2d')!.getImageData(...box).data
      }
      // 手前の丘と、都に近い野の、それぞれの赤み。花や土の赤を除くため、鼓動の合間との差を取る。
      const red = (day: number, seconds: number, box: Box, flash = 1) => {
        const lull = shot(day, 0.6, box, flash),
          d = shot(day, seconds, box, flash)
        let sum = 0
        for (let i = 0; i < d.length; i += 4)
          sum += Math.max(0, d[i]! - d[i + 1]! - lull[i]! + lull[i + 1]! - 10)
        return sum
      }
      return [0, 1].map((day) => ({
        early: { field: red(day, early.when, early.box), hill: red(day, early.when, late.box) },
        late: { hill: red(day, late.when, late.box) },
        calm: red(day, late.when, late.box, 0),
      }))
    }, sight)
    for (const [day, v] of seen.entries()) {
      expect(v.early.field, `${day}`).toBeGreaterThan(0)
      expect(v.late.hill, `${day}`).toBeGreaterThan(v.early.hill * 1.5)
      expect(v.calm, `${day}`).toBeLessThan(v.late.hill * 0.8)
    }
  })
  test(`${label}の眺めは、朝夕に少しずつ明るさが変わり、朝と夕方で空の色が違う`, async () => {
    const seen = await page.evaluate(async ({ id, low, moon, beside }) => {
      const { Outlook } = await import('../src/view/outlook.ts'),
        view = new Outlook(id)
      await view.load('/')
      const shot = (day: number, dawn: boolean) => {
        view.draw({ day, dawn, driven: [], open: false, still: true }, 0.9, 1, 'knight')
        const pen = view.canvas.getContext('2d')!,
          mean = (...[x, y, w, h]: Box) => {
            const d = pen.getImageData(x, y, w, h).data,
              sum = [0, 0, 0]
            for (let i = 0; i < d.length; i++) if (i % 4 < 3) sum[i % 4]! += d[i]!
            return sum.map((v) => v / (w * h))
          }
        return {
          all: mean(0, 0, 640, 360),
          low: mean(...low),
          moon: mean(...moon),
          beside: mean(...beside),
        }
      }
      return [true, false].map((dawn) => [0, 0.25, 0.5, 0.75, 1].map((day) => shot(day, dawn)))
    }, sight)
    for (const steps of seen) {
      for (const [i, v] of steps.slice(1).entries())
        expect(light(v.all) - light(steps[i]!.all), `${i}`).toBeGreaterThan(4)
      // 月は、夜が明けきる前に消える。
      const shine = (v: (typeof steps)[number]) => light(v.moon) - light(v.beside)
      expect(shine(steps[0]!)).toBeGreaterThan(40)
      expect(Math.abs(shine(steps[2]!))).toBeLessThan(15)
    }
    const [dawn, dusk] = seen.map((steps) => steps[2]!.low)
    expect(warm(dawn!)).toBeGreaterThan(warm(seen[0]![0]!.low) + 10)
    expect(warm(dusk!)).toBeGreaterThan(warm(dawn!) + 15)
  })
}
test('タイトルの岩では、血管の光が根元から左右の先へ順に届く', async () => {
  // 血管のある画素を20画素ごとの列に分け、光が届く時間の平均を根元から順に並べる。
  const sides = await page.evaluate(async () => {
    const { sights } = await import('../src/view/picture.ts'),
      [, glow] = await sights('/'),
      pen = new OffscreenCanvas(glow.width, glow.height).getContext('2d')!
    pen.drawImage(glow, 0, 0)
    const half = glow.height / 2,
      { data } = pen.getImageData(0, half, glow.width, half)
    return [-1, 1].map((way) => {
      const bins: { sum: number; n: number }[] = []
      for (let i = 0; i < data.length; i += 4) {
        const out = (((i / 4) % glow.width) - 300) * way
        if (out < 0 || data[i]! < 40) continue
        const bin = (bins[Math.floor(out / 40)] ??= { sum: 0, n: 0 })
        bin.sum += data[i + 1]! / 255
        bin.n++
      }
      return bins.filter((b) => b && b.n > 60).map((b) => b.sum / b.n)
    })
  })
  for (const times of sides) {
    expect(times.length).toBeGreaterThan(3)
    for (const [i, t] of times.slice(1).entries()) expect(t).toBeGreaterThan(times[i]!)
    expect(times[0]!).toBeLessThan(0.35)
    expect(times.at(-1)!).toBeGreaterThan(0.6)
  }
})

test('舟の荷を一つずつ移し、空になったら反対の列へ移らず、閉じるを選ぶ', async () => {
  await page.evaluate(() => {
    const { game } = window.app.play!,
      { state } = game,
      { id, x, y, z, layer } = game.site.stores.find((s) => s.id === 'store/road/boat')!
    for (const s of game.site.seats) state.spent[s.id] = 1
    state.foes = []
    game.active = []
    Object.assign(state.hero, { x, y, z, layer, bag: [{ id: 'rope', n: 2 }] })
    state.stores[id] = [{ id: 'cloth', n: 3 }]
    window.app.hud.reset(game)
  })
  const prompt = page.locator('.prompt .on')
  await expect(page.locator('.prompt')).toContainText('舟の荷')
  if (!(await prompt.innerText()).includes('舟の荷')) await page.mouse.wheel(0, 100)
  await expect(prompt).toContainText('舟の荷')
  await page.keyboard.press('KeyE')
  const store = screen(page, 'store'),
    cloth = store.locator('.take button'),
    rope = store.locator('.put button').first()
  await expect(store.locator('.view .boatWreck')).toBeVisible()
  await expect(cloth).toBeFocused()
  await page.keyboard.press('ArrowRight')
  await expect(rope).toBeFocused()
  await page.keyboard.press('KeyA')
  await expect(cloth).toBeFocused()
  await page.keyboard.press('Shift+Enter')
  await expect(cloth).toContainText('布 ×2')
  await rope.click({ button: 'right' })
  await expect(rope).toBeFocused()
  await expect(store.locator('.take')).toContainText('縄')
  await store.locator('.take button').last().click()
  await expect(cloth).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(store.getByRole('button', { name: '閉じる' })).toBeFocused()
  await expect(store.locator('.main')).toBeDisabled()
  await expect(store.locator('.put')).toContainText('布 ×3')
  await page.keyboard.press('Escape')
  await expect(store).toHaveCount(0)
})

test('建築で材料と金槌の不足を見分け、場所を確かめてから取りやめられる', async () => {
  await page.evaluate(() => {
    const h = window.app.play!.game.state.hero
    h.bag = [
      { id: 'plank', n: 3 },
      { id: 'nails', n: 6 },
    ]
    delete h.right
    delete h.left
    delete h.back
  })
  const build = screen(page, 'build'),
    detail = build.locator('.detail')
  await page.keyboard.press('KeyB')
  await expect(detail.locator('.bad')).toContainText('薪')
  await expect(detail.locator('.needs')).toContainText('0 / 2')
  await page.keyboard.press('ArrowDown')
  await expect(build.locator('.builds .on')).toContainText('金槌がない')
  await expect(detail.locator('h3')).toHaveText('板壁')
  await expect(detail.locator('.needs .bad')).toHaveCount(0)
  await expect(detail.locator('p.bad')).toContainText('金槌')
  await page.keyboard.press('Enter')
  await page.waitForFunction(() => window.app.play!.placing?.kind === 'wall')
  await page.keyboard.press('Escape')
  await page.waitForFunction(() => !window.app.play!.placing)
  await page.evaluate(() => {
    window.app.play!.game.state.hero.right = { id: 'mace', n: 1 }
  })
  await page.keyboard.press('KeyB')
  await build.locator('.builds button').nth(1).hover()
  await expect(detail.locator('h3')).toHaveText('板壁')
  await expect(detail.locator('.bad')).toHaveCount(0)
  await expect(detail.locator('.main')).toHaveText('置き場所を選ぶ')
  await page.keyboard.press('Escape')
})

test('寝床で起きる時分を確かめ、見回る家を選んでも眠る長さが変わらない', async () => {
  await page.evaluate(() => {
    const { game } = window.app.play!,
      { state } = game
    const { x, y, z, layer } = game.site.posts.find(
      (p) => p.use === 'bed' && !p.layer && p.id.includes('/village/'),
    )!
    for (const seat of game.site.seats) state.spent[seat.id] = 1
    state.foes = []
    game.active = []
    Object.assign(state.hero, { layer, x, y, z })
    state.time = 20
    state.region = 'village'
    for (const who of ['liese', 'jost'] as const)
      Object.assign(state.folk[who], { met: true, alive: true, place: 'home' })
    window.app.hud.reset(game)
  })
  const prompt = page.locator('.prompt .on')
  await expect(page.locator('.prompt')).toContainText('眠る')
  await expect(async () => {
    const now = await prompt.innerText()
    if (now.includes('眠る')) return
    await page.mouse.wheel(0, 100)
    await expect(prompt).toContainText('眠る', { timeout: 1000 })
  }).toPass({ timeout: 20000 })
  await page.keyboard.press('KeyE')
  const rest = screen(page, 'rest'),
    slider = rest.getByRole('slider', { name: '眠る長さ' })
  await expect(slider).toBeFocused()
  await page.keyboard.press('End')
  await expect(rest.locator('.until')).toHaveText('長く眠って、朝に起きる')
  await page.keyboard.press('Home')
  await page.keyboard.press('ArrowRight')
  await expect(rest.locator('.until')).toHaveText('うたた寝をして、夜に起きる')
  await rest.locator('.guard button').first().click()
  await expect(rest.locator('.guard .on')).toHaveAttribute('aria-pressed', 'true')
  await expect(rest.locator('.guard button').nth(1)).toBeDisabled()
  await expect(slider).toHaveValue('2')
  await rest.locator('.guard .on').click()
  await expect(rest.locator('.guard button').nth(1)).toBeEnabled()
  await pressIn(page, 'やめる')
  await expect(rest).toHaveCount(0)
})

test('話を聞くと見張り台の眺めに地名が出る。縦横比が変わっても景色を見渡せる', async () => {
  const view = screen(page, 'outlook'),
    canvas = view.locator('canvas')
  const old = page.viewportSize()!
  const look = async (known: boolean) => {
    await page.evaluate((heard) => {
      const { game } = window.app.play!,
        { state } = game
      const { x, y, z, layer } = game.site.posts.find(
        (o) => o.use === 'view' && o.id.includes('/village/'),
      )!
      for (const seat of game.site.seats) state.spent[seat.id] = 1
      state.foes = []
      game.active = []
      Object.assign(state.hero, { x, y, z, layer })
      state.flags['stakesKnown'] = heard ? 1 : 0
      window.app.hud.reset(game)
    }, known)
    await expect(page.locator('.prompt .on')).toContainText('見渡')
    await page.keyboard.press('KeyE')
    await expect(canvas).toBeVisible()
    await expect(view.locator('.far span')).toHaveCount(known ? 4 : 0)
  }
  const check = async (width: number, height: number) => {
    await page.setViewportSize({ width, height })
    await expect(canvas).toBeInViewport({ ratio: 0.999 })
    await expect(view.getByRole('button', { name: '下りる' })).toBeInViewport({ ratio: 0.999 })
    const tags = await view.locator('.far span').all()
    await Promise.all(tags.map((tag) => expect(tag).toBeInViewport({ ratio: 0.999 })))
  }
  try {
    await look(false)
    await page.keyboard.press('KeyE')
    await expect(view).toHaveCount(0)
    await look(true)
    await check(800, 600)
    await check(1280, 540)
    await page.keyboard.press('KeyE')
    await expect(view).toHaveCount(0)
  } finally {
    await page.setViewportSize(old)
  }
})
