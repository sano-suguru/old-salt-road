import { writeFile } from 'node:fs/promises'
import { expect } from '@playwright/test'
import { test } from './turn'

test('アルブルック村の水車を修理し穀物二つを挽いて粉を持ち帰る', async ({ page }, info) => {
  await page.goto('/e2e/frames.ts')
  const result = await page.evaluate(async () => {
    const { start } = await import('../tests/journey.ts')
    const { valley518 } = await import('../tests/valleyFixture.ts')
    const { grind } = await import('../tests/flour.ts')
    const { createScene } = await import('../src/view/scene.ts')
    const { album, apart, monitor } = await import('./frames.ts')
    const canvas = document.createElement('canvas')
    canvas.width = 1280
    canvas.height = 720
    const gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true })!
    const draw = createScene(gl),
      book = album(),
      out = monitor(gl)
    const g = start(valley518(), 518, '工兵')
    const { player: p } = g
    // 同じtickの組で比べる。穀物入れと受け皿の周りだけを見る。
    const before = new Map<string, Uint32Array[]>()
    const changed: number[] = []

    const capture = (label: string, angle = 30, k = 24, low = false) => {
      draw(g, { x: p.x, y: p.y, angle, k, alpha: 0, reveal: true, low })
      const pixels = out()
      book.record(label, gl, pixels)
    }
    // 屋根や輪に隠れない向きが一つはある。四方のうち最も変わった向きで比べる。
    const look = (label: string) => {
      const views = [30, 120, 210, 300].map((angle) => {
        draw(g, { x: p.x, y: p.y, angle, k: 24, alpha: 0, reveal: true, low: false })
        return out()
      })
      if (label === 'idle' || label === 'done') before.set(label, views)
      if (label !== 'feed' && label !== 'ground') return
      const prev = before.get(label === 'feed' ? 'idle' : 'done')!
      changed.push(
        Math.max(
          ...views.map((pixels, n) => {
            let diff = 0
            for (let y = 100; y < 220; y++)
              for (let x = 240; x < 400; x++) {
                const i = (359 - y) * 640 + x
                if (apart(prev[n]![i]!, pixels[i]!) > 7) diff++
              }
            return diff
          }),
        ),
      )
    }
    grind(g, (name) => {
      capture(name, 210)
      look(name)
      if (name === 'done') {
        for (const a of [30, 120, 300]) capture(name + a, a)
        capture('low', 30, 20, true)
      }
    })
    return {
      pairs: book.pairs,
      changed,
      count: p.items.find((s) => s.item === 'flour')?.count,
      hp: p.hp,
    }
  })
  await Promise.all(
    result.pairs.flatMap(({ name, inner, outer }) => [
      writeFile(info.outputPath(name + '.png'), Buffer.from(inner, 'base64')),
      writeFile(info.outputPath(name + '-2x.png'), Buffer.from(outer, 'base64')),
    ]),
  )
  console.log('投入・受取の画素差', result.changed, '体力', result.hp)
  expect(result.changed).toHaveLength(2)
  for (const pixels of result.changed) expect(pixels).toBeGreaterThan(24)
  expect(result.count).toBe(2)
})
test('西の板道から水車を直し、挽き上がった粉を取り出す', async ({ page }, info) => {
  await page.clock.install()
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.goto('/')
  const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click()
  const operate = async (name: string) => {
    await page.keyboard.press('e')
    await page.getByRole('button', { name }).first().click()
  }
  // 描画しない間も30Hzで進める。作業と受け取りはすべて製品のメニューを使う。
  const wait = async (ticks: number) => {
    await page.evaluate(async (steps) => {
      const { step } = await import('../src/game/simulation.ts')
      const g = window.road
      const aim = g.props.find((b) => b.name === '水車')!
      const input = { x: 0, y: 0, run: false, attack: false, push: false, guard: false, aim }
      for (let i = 0; i < steps; i++) step(g, input)
    }, ticks)
    await page.clock.fastForward(135)
  }
  await click('世界を選ぶ')
  await click('新しい世界を作る')
  await page.getByLabel('シード').fill('518')
  await click('工兵')
  await click('アルブルック村へ')
  await expect(page.locator('#place')).toHaveText('アルブルック村', { timeout: 60000 })
  await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 60000)))
  await page.evaluate(async () => {
    const { stack } = await import('../src/game/catalog.ts')
    const g = window.road
    const b = g.props.find((t) => t.name === '水車')!
    g.actors = []
    Object.assign(g.player, {
      x: b.x - 1.12,
      y: b.y + 0.87,
      items: [
        ...g.player.items.filter((i) => i.slot !== 'hand'),
        { ...stack('board', 'plank'), slot: 'hand' },
        stack('feed', 'grain', 2),
      ],
    })
  })
  await page.mouse.move(640, 360)
  await page.mouse.wheel(0, -100)
  await page.clock.fastForward(135)
  await expect(page.locator('#prompt')).toContainText('水車')
  await operate('水車を直す · 板1 釘2　少しかかる')
  await wait(240)
  const repaired = await page.evaluate(() => [
    window.road.props.find((b) => b.name === '水車')?.stage,
    window.road.notice,
  ])
  expect(repaired[0], String(repaired)).toBe(1)
  await page.screenshot({ path: info.outputPath('idle.png') })
  await operate('穀物2を粉2に挽く　しばらくかかる')
  await wait(375)
  await page.screenshot({ path: info.outputPath('running.png') })
  await wait(375)
  await page.screenshot({ path: info.outputPath('done.png') })
  await operate('粉2を取り出す')
  const flour = await page.evaluate(() =>
    window.road.props.at(-1)?.items.map((i) => [i.item, i.count]),
  )
  expect(flour).toEqual([['flour', 2]])
  await page.clock.fastForward(135)
  await page.screenshot({ path: info.outputPath('taken.png') })
})
