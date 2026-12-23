import { expect } from '@playwright/test'
import { test } from './turn'
import { writeFile } from 'node:fs/promises'
import { samples } from '../tests/goodsFixture'

test('納屋で資材と昼食を床へ置いてから持ち直す', async ({ page }, info) => {
  await page.goto('/e2e/frames.ts')
  const result = await page.evaluate(async (quick) => {
    const { valley518 } = await import('../tests/valleyFixture.ts')
    const { start } = await import('../tests/journey.ts')
    const { transfer } = await import('../src/game/inventory.ts')
    const { stack, description } = await import('../src/game/catalog.ts')
    const { compose } = await import('../src/view/scene.ts')
    const { pipeline } = await import('../src/view/pipeline.ts')
    const { monitor, album } = await import('./frames.ts')
    const g = start(valley518(), 518, '従士'),
      p = g.player
    const barn = g.houses.find((h) => h.id.startsWith('D-') && h.name === '納屋')!
    const canvas = document.createElement('canvas')
    canvas.width = 1280
    canvas.height = 720
    const gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true })!
    const lens = monitor(gl),
      render = pipeline(gl),
      shots = album()
    let faces = 0
    const draw = compose((frame) => {
      faces = frame.batch.count + frame.batch.volumes.count
      render(frame)
    })
    const base = p.items.filter((s) => s.slot === 'body' || s.slot === 'feet' || s.slot === 'bag')
    const goods = []
    for (const [id, x, y] of [
      ['log', 0.06, -2.48],
      ['panel', -2.35, -0.5],
      ['plank', -2.49, 0.65],
      ['wheel', -0.47, -0.87],
      ['rope', -0.65, 0.5],
      ['bread', 0.54, 0.65],
      ['apple', 1.32, 0.54],
      ['fish', 0.96, -0.47],
    ] as const) {
      Object.assign(p, { x: barn.x + x, y: barn.y + y, floor: barn.floor, angle: 0.15 })
      p.items = [
        ...base,
        {
          ...stack('stock-' + id, id, id === 'plank' ? 2 : 1),
          ...(description(id).bulky ? { slot: 'hand' as const } : {}),
        },
      ]
      transfer(g, 'stock-' + id, null)
      const bag = g.props.at(-1)!
      if (bag.items[0]?.item !== id) throw Error(g.notice)
      goods.push(bag)
    }
    for (const bag of goods.slice(0, quick ? 1 : 4)) {
      p.x = bag.x + 0.33
      p.y = bag.y
      const id = bag.items[0]!.item
      transfer(g, bag.items[0]!.id, bag)
      if (!p.items.some((s) => s.slot === 'hand' && s.item === id)) throw Error(id + g.notice)
      p.x = barn.x - 0.12
      p.y = barn.y + 2.32
      for (const [k, angle] of (id === 'log' && !quick
        ? [
            [24, 30],
            [24, 120],
            [24, 210],
            [24, 300],
            [20, 30],
            [32, 30],
          ]
        : [[24, 30]]) as [number, number][]) {
        draw(g, { x: barn.x, y: barn.y, k, angle, alpha: 0, reveal: true, low: true })
        shots.record(id + '-' + k + '-' + angle, gl, lens())
      }
      p.x = bag.x
      p.y = bag.y
      transfer(g, 'stock-' + id, null)
    }
    return { pairs: shots.pairs, faces }
  }, !!process.env.OSR_QUICK)
  expect(result.pairs.length).toBe(process.env.OSR_QUICK ? 1 : 9)
  console.log(result.faces)
  await Promise.all(
    result.pairs.flatMap(({ name, inner, outer }) =>
      [inner, outer].map((png, i) =>
        writeFile(info.outputPath(name + '-' + (i + 1) + '.png'), Buffer.from(png, 'base64')),
      ),
    ),
  )
})
test('収納と床にある63品を見比べる', async ({ page }, info) => {
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.goto('/e2e/frames.ts')
  await page.evaluate(async (ids) => {
    const { Paint } = await import('../src/view/paint.ts')
    const { pipeline } = await import('../src/view/pipeline.ts')
    const { projection } = await import('../src/view/projection.ts')
    const { goods } = await import('../src/view/goods.ts')
    const { stack, label } = await import('../src/game/catalog.ts')
    const { itemIcon } = await import('../src/ui/itemIcon.ts')
    const { monitor } = await import('./frames.ts')
    const { still } = await import('./still.ts')
    const c = { x: 0, y: 0, k: 24, angle: 30, alpha: 0, reveal: true, low: true }
    const canvas = document.createElement('canvas')
    canvas.width = 1280
    canvas.height = 720
    document.body.replaceChildren(canvas)
    document.body.style.cssText = 'margin:0;background:#2c2925'
    const gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true })!
    const pixels = monitor(gl),
      render = pipeline(gl),
      p = new Paint(),
      bg = new Paint()
    const lens = projection(c.angle, c.k)
    p.start(c, 0)
    bg.start(c, 0)
    bg.ground(0, 0, 0, 100, 100, 0x352f2a)
    const icons = new Set<string>()
    const points = ids.map((id, i) => {
      const x = (i % 7) * 90 + 31,
        y = Math.floor(i / 7) * 40 + 22
      const at = lens.unproject(x - 320, y - 180, 0)
      if (
        !goods(p, {
          ...at,
          kind: 'bag',
          name: '置いた荷',
          id,
          hp: 1,
          floor: 0,
          w: 0.35,
          h: 0.35,
          items: [stack('sample-' + i, id)],
        })
      )
        throw Error(id)
      const icon = itemIcon(id)
      if (!icon.childElementCount || icons.has(icon.outerHTML)) throw Error('収納絵 ' + id)
      icons.add(icon.outerHTML)
      icon.style.cssText = 'width:32px;height:32px;shape-rendering:crispEdges'
      const card = document.createElement('div')
      card.style.cssText =
        'position:absolute;box-sizing:border-box;left:' +
        (2 * x - 52) +
        'px;top:' +
        (2 * y - 42) +
        'px;width:180px;height:78px;border:1px solid #5c5047;padding:8px 0 0 78px;text-align:center;color:#f7e5bc;font:15px/1.4 sans-serif'
      card.append(icon, document.createElement('br'), label(id))
      document.body.append(card)
      return { x, y, id }
    })
    render(still(p, c, bg))
    const data = pixels()
    for (const { x, y, id } of points) {
      let changed = 0
      for (let v = y - 20; v < y + 17; v++)
        for (let u = x - 24; u < x + 24; u++) if (data[(359 - v) * 640 + u] !== data[0]) changed++
      if (changed < 10) throw Error('床置き ' + id)
    }
  }, samples)
  await page.screenshot({ path: info.outputPath('goods.png') })
})

test('手に持った丸太をTabで置き、移動してEで拾う', async ({ page }, info) => {
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.clock.install()
  await page.goto('/')
  const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click()
  await click('世界を選ぶ')
  await click('新しい世界を作る')
  await page.getByLabel('シード').fill('518')
  await click('アルブルック村へ')
  await expect(page.locator('#place')).toHaveText('アルブルック村', { timeout: 60000 })
  const now = await page.evaluate(() => Date.now())
  await page.clock.pauseAt(new Date(now + 60000))
  await page.evaluate(async () => {
    const { stack } = await import('../src/game/catalog.ts')
    const g = window.road,
      p = g.player
    const barn = g.houses.find((h) => h.id.startsWith('D-') && h.name === '納屋')!
    Object.assign(p, { x: barn.x, y: barn.y, floor: barn.floor })
    p.items = p.items.filter((s) => s.slot !== 'hand' && s.slot !== 'off')
    p.items.push({ ...stack('test-log', 'log'), slot: 'hand' })
  })
  await page.clock.fastForward(90)
  await page.mouse.wheel(0, -100)
  await page.clock.fastForward(90)
  await page.keyboard.press('Tab')
  const log = page.locator('.bags [data-id="test-log"]')
  const held = await log.locator('svg').innerHTML()
  expect(held).toBeTruthy()
  await log.click()
  await click('置く')
  await page.keyboard.press('Escape')
  await page.keyboard.down('a')
  // 一度に大きく進めると描画休止になるため、キーを押したまま四回進める。
  for (let i = 0; i < 4; i++) {
    // oxlint-disable-next-line no-await-in-loop
    await page.clock.fastForward(100)
  }

  await page.keyboard.up('a')
  await page.clock.fastForward(90)
  const state = () =>
    page.evaluate(() => {
      const g = window.road
      const stock = g.props.find((b) => b.items.some((s) => s.id === 'test-log'))
      return {
        slot: g.player.items.find((s) => s.id === 'test-log')?.slot,
        name: stock?.name,
        distance: stock ? Math.hypot(stock.x - g.player.x, stock.y - g.player.y) : 0,
      }
    })
  const placed = await state()
  expect(placed.name).toBe('置いた荷')
  expect(placed.distance).toBeGreaterThan(0.45)
  await page.screenshot({ path: info.outputPath('placed.png') })
  await page.keyboard.press('e')
  await page.clock.fastForward(90)
  await expect(log).toBeVisible()
  expect(await log.locator('svg').innerHTML()).toBe(held)
  await log.click()
  await page.screenshot({ path: info.outputPath('item.png') })
  await page.getByRole('button', { name: /^(取る|両手で持つ)$/ }).click()
  expect((await state()).slot).toBe('hand')
  await page.keyboard.press('Escape')
  await page.clock.fastForward(90)
  await page.screenshot({ path: info.outputPath('held.png') })
})

test('同じ足元に残した三つの荷からパンだけを選ぶ', async ({ page }, info) => {
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.clock.install()
  await page.goto('/')
  const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click()
  await click('世界を選ぶ')
  await click('新しい世界を作る')
  await page.getByLabel('シード').fill('518')
  await click('アルブルック村へ')
  await expect(page.locator('#place')).toHaveText('アルブルック村', { timeout: 60000 })
  await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 60000)))
  await page.evaluate(async () => {
    const { stack } = await import('../src/game/catalog.ts')
    const { transfer } = await import('../src/game/inventory.ts')
    const g = window.road,
      p = g.player
    const barn = g.houses.find((h) => h.id.startsWith('D-') && h.name === '納屋')!
    Object.assign(p, { x: barn.x, y: barn.y, floor: barn.floor })
    p.items = p.items.filter((s) => s.slot === 'body' || s.slot === 'bag')
    for (const id of ['panel', 'bread', 'apple']) {
      p.items.push({
        ...stack('drop-' + id, id),
        ...(id === 'panel' ? { slot: 'hand' as const } : {}),
      })
      transfer(g, 'drop-' + id, null)
    }
    p.y += 1.15
  })
  await page.mouse.wheel(0, -100)
  await page.clock.fastForward(110)
  await page.clock.fastForward(110)
  await page.screenshot({ path: info.outputPath('pile.png') })
  await page.keyboard.press('e')
  await page.clock.fastForward(90)
  await page.screenshot({ path: info.outputPath('select.png') })
  await expect(page.locator('.drops button svg')).toHaveCount(3)
  await click('パン×1')
  await page.locator('.bags [data-id="drop-bread"]').click()
  await click('取る')
  expect(
    await page.evaluate(() =>
      window.road.player.items.filter((s) => s.id.startsWith('drop-')).map((s) => s.item),
    ),
  ).toEqual(['bread'])
})
