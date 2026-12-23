import { writeFile } from 'node:fs/promises'
import { expect } from '@playwright/test'
import { test } from './turn'

test('鍵番の鍵を持ち出し、施療室で包帯と布を分ける', async ({ page }, info) => {
  await page.goto('/e2e/frames.ts')
  const result = await page.evaluate(async () => {
    const { start } = await import('../src/game/simulation.ts')
    const { reach } = await import('../src/ui/interact.ts')
    const { transfer } = await import('../src/game/items.ts')
    const { valley518 } = await import('../tests/valleyFixture.ts')
    const { createScene } = await import('../src/view/scene.ts')
    const { album, monitor } = await import('./frames.ts')
    const g = start(valley518(), 518, '修道騎士'),
      p = g.player
    const canvas = document.createElement('canvas')
    canvas.width = 1280
    canvas.height = 720
    const gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true })!
    const book = album(),
      out = monitor(gl),
      draw = createScene(gl)
    const capture = (id: string, angle = 30, k = 24, low = false) => {
      draw(g, { x: p.x, y: p.y, k, angle, low, alpha: 0, reveal: true })
      const image = out()
      book.record(id, gl, image)
      return image
    }
    // 移動だけ省き、通常の操作範囲から棚の中の現物と所持品を交換する。
    const stand = (name: string) => {
      const b = g.props.find((v) => v.name === name)!
      p.x = b.x + 1.24
      p.y = b.y + (b.y > 1500 ? -1 : 1)
      if (!reach(g).includes(b)) throw Error('手が届かない ' + b.id)
      return b
    }
    const keeper = stand('鍵番の棚')
    const full = capture('keeper')
    capture('keeper210', 210)
    capture('keeper-low', 30, 20, true)
    transfer(g, 'D-store-key', keeper)
    const changed: number[] = []
    function compare(before: Uint32Array, name: string) {
      const frame = capture(name)
      changed.push(before.reduce((n, v, i) => n + Number(v !== frame[i]), 0))
      return frame
    }
    compare(full, 'taken')
    capture('gone', 30, 20)
    const shelf = stand('薬棚')
    const bare = capture('medicine')
    transfer(g, p.items.find((s) => s.item === 'bandage')!.id, shelf)
    const both = compare(bare, 'both')
    for (const angle of [120, 210, 300]) capture('both' + angle, angle)
    capture('middle', 30, 20)
    capture('far', 30, 20, true)
    let last = capture('again')
    const diff = both.reduce((n, v, i) => n + Number(v !== last[i]), 0)
    const goods = () => shelf.items.map((s) => [s.item, s.count])
    const before = goods()
    for (const item of ['bandage', 'cloth', 'clean']) {
      transfer(g, shelf.items.find((s) => s.item === item)!.id, shelf, 1)
      last = compare(last, item)
    }
    transfer(g, shelf.items.find((s) => s.item === 'bandage')!.id, shelf)
    compare(last, 'empty')
    return {
      changed,
      diff,
      pairs: book.pairs,
      before,
      after: goods(),
      key: p.items.some((s) => s.id === 'D-store-key'),
    }
  })
  console.log(result.diff, result.changed, result.before, result.after)
  await Promise.all(
    result.pairs.flatMap(({ name, inner, outer }) => [
      writeFile(info.outputPath(name + '.png'), Buffer.from(inner, 'base64')),
      writeFile(info.outputPath(name + '-2x.png'), Buffer.from(outer, 'base64')),
    ]),
  )
  expect(result.key).toBe(true)
  expect(result.diff).toBe(0)
  expect(result.before).toEqual([
    ['clean', 1],
    ['cloth', 2],
    ['pot', 1],
    ['bandage', 2],
  ])
  expect(result.after).toEqual([
    ['cloth', 1],
    ['pot', 1],
  ])
  for (const pixels of result.changed) {
    expect(pixels).toBeGreaterThan(4)
    expect(pixels).toBeLessThan(400)
  }
})

test('鍵は隣の肩袋へ。薬棚に預けた包帯から一つだけ戻す', async ({ page }, info) => {
  test.slow()
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.addInitScript(() =>
    localStorage.setItem('road-settings', JSON.stringify({ scale: 125 })),
  )
  await page.clock.install()
  await page.goto('/')
  const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click()
  const shot = (id: string) => page.screenshot({ path: info.outputPath(id + '.png') })
  const key = (name: string) => page.keyboard.press(name)
  await click('世界を選ぶ')
  await click('新しい世界を作る')
  await page.getByLabel('シード').fill('518')
  await click('修道騎士')
  await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 60000)))
  await click('石橋村へ')
  await expect(page.locator('#hud')).toBeVisible({ timeout: 60000 })
  const stand = async (row: number) => {
    await page.evaluate((y) => {
      Object.assign(window.road.player, { x: 601.24, y })
    }, row)
    await page.clock.fastForward(120)
  }
  await stand(1502)
  await page.mouse.move(640, 360)
  await page.mouse.wheel(0, -100)
  await page.clock.fastForward(120)
  await shot('ward-key')
  await key('e')
  await expect(page.locator('.bags')).toContainText('鍵番の棚')
  const shift = (id: string) =>
    page.locator('.bag-list [data-id="' + id + '"]').click({ modifiers: ['Shift'] })
  await shift('D-store-key')
  await key('Escape')
  await page.clock.fastForward(80)
  await shot('ward-gone')
  await stand(1497.5)
  await key('e')
  await expect(page.locator('.bags')).toContainText('薬棚')
  await shift('start-bandage')
  await key('Escape')
  await page.clock.fastForward(80)
  await shot('ward-pair')
  await key('e')
  await click('包帯 ×2')
  await click('一つ減らす')
  await shot('ward-load')
  await click('取る')
  await key('Escape')
  await page.clock.fastForward(80)
  await shot('ward-single')
  const left = await page.evaluate(() => {
    const g = window.road
    return [
      g.player.items.some((i) => i.id === 'D-store-key'),
      g.player.items.find((i) => i.item === 'bandage')?.count,
      g.props.find((b) => b.name === '薬棚')!.items.find((i) => i.item === 'bandage')?.count,
    ]
  })
  expect(left).toEqual([true, 1, 1])
})

test('鉄槌を教会の二本目にし、詰所の武器架から施療室の棚まで持ち運ぶ', async ({ page }, info) => {
  await page.goto('/e2e/frames.ts')
  const pairs = await page.evaluate(async () => {
    const { start } = await import('../src/game/simulation.ts')
    const { reach } = await import('../src/ui/interact.ts')
    const { transfer } = await import('../src/game/items.ts')
    const { valley518 } = await import('../tests/valleyFixture.ts')
    const { createScene } = await import('../src/view/scene.ts')
    const { album, monitor } = await import('./frames.ts')
    const g = start(valley518(), 518, '修道騎士'),
      p = g.player
    const canvas = document.createElement('canvas')
    canvas.width = 1280
    canvas.height = 720
    const gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true })!
    const book = album(),
      out = monitor(gl),
      draw = createScene(gl)
    for (const [name, id] of [
      ['chapel', 'D-h3'],
      ['guard', 'D-h5'],
      ['wards', 'D-h4'],
    ] as const) {
      const h = g.houses.find((v) => v.id === id)!
      const b = g.props.find((v) => v.house === id && v.kind === 'shelf')!
      p.x = b.x + Math.sign(h.x - b.x) * 1.39
      p.y = b.y + Math.sign(h.y - b.y) * 0.42
      if (!reach(g).includes(b)) throw Error('手が届かない ' + b.id)
      if (name === 'guard') transfer(g, b.items.find((s) => s.item === 'arrow')!.id, b)
      const snap = (state: string, angle = 30) => {
        draw(g, { x: p.x, y: p.y, k: 24, angle, low: false, alpha: 0, reveal: true })
        const image = out()
        book.record(name + state, gl, image)
        return image
      }
      const before = snap('-old')
      transfer(g, 'start-mace', b)
      if (!b.items.some((s) => s.id === 'start-mace')) throw Error('鉄槌を預けられない ' + b.id)
      const after = snap('-new')
      snap('-along', 120)
      snap('-reverse', 210)
      transfer(g, 'start-mace', b)
      if (!p.items.some((s) => s.id === 'start-mace')) throw Error('持ち出せない ' + b.id)
      // 左側に手持ちの鉄槌の端が映る。預けた品が見えなかったときも24画素だけ変わった。
      const change = before.reduce((sum, v, i) => sum + Number(i % 640 < 305 && v !== after[i]), 0)
      if (change < 64) throw Error('鉄槌が棚に見えない ' + b.id)
    }
    return book.pairs
  })
  await Promise.all(
    pairs.flatMap(({ name, inner, outer }) => [
      writeFile(info.outputPath(name + '.png'), Buffer.from(inner, 'base64')),
      writeFile(info.outputPath(name + '-2x.png'), Buffer.from(outer, 'base64')),
    ]),
  )
})
