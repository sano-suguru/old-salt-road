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
  await page.keyboard.press('Escape')
  await expect(screen(page, 'map')).toHaveCount(0)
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
  await expect(on).toContainText('首を絞める手を振りほどく', { timeout: 20000 })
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
  await expect(talk.getByText('旅支度をしたい')).toHaveCount(0)
  await pressIn(page, '物を交換する')
  await expect(talk.getByText('もらう物', { exact: true })).toBeVisible()
  await expect(talk.getByRole('button', { name: /^交換する/ })).toHaveAttribute(
    'aria-disabled',
    'true',
  )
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
  await talk.getByRole('button', { name: '旅支度をしたい' }).focus()
  // Enter を押し続けても、開いた先の包みを受け取らない。
  await page.keyboard.down('Enter')
  await page.keyboard.down('Enter')
  await page.keyboard.up('Enter')
  expect((await hero(page)).bag).toEqual(before)
  await expect(talk.locator('.lines')).toContainText('一包みだけ')
  await expect(talk.getByRole('button', { name: /^狩り/ })).toContainText('匂い袋 ×2・罠・矢 ×4')
  await expect(talk.getByRole('button', { name: /^大工/ })).toContainText('金槌・板 ×2・釘 ×4')
  await expect(talk.getByRole('button', { name: /^手当て/ })).toContainText(
    '包帯 ×2・添え木・薬草の軟膏',
  )
  const size = page.viewportSize()!
  const ui = await page.evaluate(() => window.app.settings.ui)
  try {
    const tools = talk.getByRole('button', { name: /^大工/ })
    await tools.focus()
    await page.evaluate(() => (window.app.settings.ui = 2))
    await page.setViewportSize({ width: 800, height: 450 })
    await expect(talk.locator('.panel')).toBeInViewport({ ratio: 0.99 })
    // 枠からはみ出した包みは、まず中身だけを見せる。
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
  await pressIn(page, '旅支度をしたい')
  await talk.getByRole('button', { name: /^大工/ }).click()
  await expect(talk.locator('.lines')).toContainText('壊れた戸')
  await expect(talk.getByText('旅支度をしたい')).toHaveCount(0)
  await pressIn(page, '立ち去る')
  expect((await hero(page)).bag).toEqual([...before, 'hammer*1', 'plank*2', 'nails*4'])
})
test('夜の眺めでは、血の筋の光が都から外へ広がり、鼓動が止まると消える', async () => {
  const seen = await page.evaluate(async () => {
    const { Outlook } = await import('../src/view/vista.ts'),
      out: { id: string; near: number; far: number; still: number }[] = []
    for (const id of ['village', 'field', 'flower'] as const) {
      const view = new Outlook(id)
      // oxlint-disable-next-line no-await-in-loop -- 眺めを1つずつ読む。
      await view.load('/')
      const { x, y } = view.marks.find((m) => m.id === 'city')!
      // 血の筋だけが変わるように、楔をすべて打った後の赤い画素を比べる。
      const shot = (seconds: number, still = false) => {
        const far = { day: 0, driven: view.marks.map((m) => m.id), open: false, still }
        view.draw(far, seconds, 1)
        return view.canvas.getContext('2d')!.getImageData(0, 0, 640, 360).data
      }
      const none = shot(0, true)
      const spread = (seconds: number) => {
        const now = shot(seconds)
        let sum = 0,
          all = 0
        for (let i = 0; i < now.length; i += 4) {
          const v = Math.max(0, now[i]! - none[i]! - 60)
          sum += v * Math.hypot(((i / 4) % 640) - x, Math.floor(i / 2560) - y)
          all += v
        }
        return all ? sum / all : 0
      }
      const quiet = shot(0.9, true)
      let still = 0
      for (let i = 0; i < quiet.length; i++) still = Math.max(still, quiet[i]! - none[i]!)
      out.push({ id, near: spread(1), far: spread(1.7), still })
    }
    return out
  })
  for (const v of seen) {
    expect(v.near, v.id).toBeGreaterThan(0)
    expect(v.far, v.id).toBeGreaterThan(v.near * 1.3)
    expect(v.still, v.id).toBe(0)
  }
})
test('タイトルの岩では、血管の光が根元から左右の先へ順に届く', async () => {
  // 血管のある画素を20画素ごとの列に分け、光が届く時間の平均を根元から順に並べる。
  const sides = await page.evaluate(async () => {
    const { sights } = await import('../src/view/vista.ts'),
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
