import { readFile, writeFile } from 'node:fs/promises'
import { expect } from '@playwright/test'
import { test, swing, front, walk } from './turn'

test('漁の小刀と縄、林の火打ち道具を取り、預け直す', async ({ page }, info) => {
  await page.goto('/e2e/frames.ts')
  const prior = process.env.OSR_STORES26
  const runs = await page.evaluate(
    async ({ old, keep }) => {
      const { start } = await import('../tests/journey.ts')
      const { valley518 } = await import('../tests/valleyFixture.ts')
      const { reach } = await import('../src/ui/interact.ts')
      const { stack, transfer } = await import('../src/game/items.ts')
      const { parse } = await import('../src/save/check.ts')
      const { stand } = await import('../tests/stroll.ts')
      const { createScene } = await import('../src/view/scene.ts')
      const { album, monitor } = await import('./frames.ts')
      const { differences } = await import('./ward-pixels.ts')
      const canvas = document.createElement('canvas')
      canvas.width = 1280
      canvas.height = 720
      const gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true })!
      const book = album(),
        out = monitor(gl),
        draw = createScene(gl)
      const initial = old ? parse(old) : start(valley518(), 518, '従士')
      const counts: Record<string, number[]> = {}
      const restored: Record<string, number> = {}
      for (const [area, item] of [
        ['F', 'knife'],
        ['F', 'rope'],
        ['A', 'flint'],
      ] as const) {
        const g = structuredClone(initial)
        const shelf = g.props.find(
          (b) =>
            b.house?.startsWith(area + '-h') && b.name === '道具棚' && b.items[0]?.item === item,
        )!
        const p = g.player
        Object.assign(p, stand(g, shelf))
        // 窓を塞いだ小屋は昼も暗い。松明の明かりで棚を見る。
        p.items = p.items.filter((s) => s.slot !== 'off')
        p.items.push({ ...stack('lit', 'torch'), slot: 'off', litUntil: g.time + 3600 })
        if (!reach(g).includes(shelf)) throw Error('手が届かない ' + shelf.id)
        const { x, y } = p
        const angles = [30, 120, 210, 300]
        const views = [32, 24, 20].flatMap((k) => angles.map((angle) => ({ k, angle })))
        function shoot(label: string, angle = 30, k = 24) {
          draw(g, { x, y, angle, k, alpha: 0, reveal: true, low: k === 20, focus: shelf })
          const frame = out()
          if (label && (keep || ['30', '210', 'low', 'empty30', 'restored'].includes(label)))
            book.record(item + '-' + label, gl, frame)
          return frame
        }
        const full = views.map(({ k, angle }) =>
          shoot(k === 32 ? String(angle) : k === 20 && angle === 30 ? 'low' : '', angle, k),
        )
        if (old) {
          if (shelf.name !== '武器架' || shelf.items.length) throw Error('旧版を変更 ' + shelf.id)
          continue
        }
        const tool = shelf.items[0]
        if (shelf.name !== '道具棚' || tool?.item !== item) throw Error('棚の道具 ' + shelf.id)
        transfer(g, tool.id, shelf)
        if (shelf.items.length) throw Error('取り出せない ' + item)
        counts[item] = views.map(({ k, angle }, i) => {
          const frame = shoot(k === 32 ? 'empty' + angle : '', angle, k)
          let changed = 0
          for (let j = 0; j < frame.length; j++) if (full[i]![j] !== frame[j]) changed++
          return changed
        })
        transfer(g, tool.id, shelf)
        if (!shelf.items.some((s) => s.item === item)) throw Error('戻せない ' + item)
        // 棚へ戻せば、取る前と同じ絵になる。
        const back = shoot('restored')
        restored[item] = differences(shoot(''), back).n + differences(full[0]!, shoot('', 30, 32)).n
      }
      return { pairs: book.pairs, counts, restored }
    },
    { old: prior ? await readFile(prior, 'utf8') : '', keep: !!process.env.OSR_NETS },
  )
  await Promise.all(
    runs.pairs.flatMap(({ name, inner, outer }) => [
      writeFile(info.outputPath(name + '.png'), Buffer.from(inner, 'base64')),
      writeFile(info.outputPath(name + '-2x.png'), Buffer.from(outer, 'base64')),
    ]),
  )
  if (!prior)
    for (const id of ['knife', 'rope', 'flint']) {
      const changes = runs.counts[id]!
      console.log(id, changes)
      expect(changes).toHaveLength(12)
      // 640×360の原寸。棚の背が手前に来る方位を除き、二方向以上から品を見分けられる。
      for (const [i, clear, faint] of [
        [0, 20, 8],
        [1, 8, 4],
        [2, 5, 3],
      ] as const) {
        const seen = changes.slice(i * 4, i * 4 + 4).toSorted((a, b) => b - a)
        expect(seen[0], id).toBeGreaterThanOrEqual(clear)
        expect(seen[1], id).toBeGreaterThanOrEqual(faint)
      }
      expect(runs.restored[id], id).toBeLessThanOrEqual(4)
    }
})

test('戸を開けて網の台から小刀を取り、帰って食器棚に魚が残る', async ({ page }, info) => {
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.clock.install()
  await page.goto('/')
  const button = (name: string) => page.getByRole('button', { name, exact: true }).first()
  const click = (name: string) => button(name).click()
  const key = (k: string) => page.keyboard.press(k)
  const shot = (id: string) => page.screenshot({ path: info.outputPath(id + '.png') })
  await click('世界を選ぶ')
  await click('新しい世界を作る')
  await page.getByLabel('シード').fill('518')
  await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 60000)))
  await click('アルブルック村へ')
  await expect(page.locator('#hud')).toBeVisible({ timeout: 60000 })
  // 村からリート沼までの旅を省き、漁師宅の外から歩く。戸や品物には触れない。
  const { bench, food, door } = await page.evaluate(async () => {
    const { depthOf, lotPoint } = await import('../src/world/frontage.ts')
    const g = window.road
    const shelves = g.props.filter((b) => b.kind === 'shelf' && b.house?.startsWith('F-h'))
    const tools = shelves.find((b) => b.name === '道具棚' && b.items[0]?.item === 'knife')!
    const h = g.houses.find((b) => b.id === tools.house)!
    // 漁師宅の食器棚には、朝の魚を一尾だけ残しておく。
    const larder = shelves.find((b) => b.house === h.id && b !== tools)!
    larder.items = [{ id: larder.id + '-i0', item: 'fish', count: 1, wear: -1, expires: [93600] }]
    Object.assign(g.player, lotPoint(h, 0, depthOf(h) / 2 + 1))
    return { bench: tools.id, food: larder.id, door: h.id + '-0' }
  })
  await page.clock.fastForward(120)
  await expect(page.locator('#prompt')).toContainText('板戸')
  await key('e')
  await swing(page)
  await walk(page, await front(page, bench), { near: 0.15 })
  const blade = await page.evaluate(
    (id) => window.road.props.find((b) => b.id === id)!.items[0]!,
    bench,
  )
  expect(blade.item).toBe('knife')
  await page.mouse.wheel(0, -100)
  await page.clock.fastForward(120)
  await expect(page.locator('#prompt')).toContainText('道具棚')
  await shot('arrive')
  await key('e')
  await expect(page.locator('.bags')).toContainText('道具棚')
  await page.locator('.bag-list [data-id="' + blade.id + '"]').click()
  await shot('supply')
  await click('取る')
  await key('Escape')
  await key('Escape')
  await page.clock.resume()
  await click('保存してタイトルへ')
  await expect(button('続きから')).toBeEnabled({ timeout: 30000 })
  await page.reload()
  await click('続きから')
  await expect(page.locator('#world')).toHaveAttribute('aria-label', /リート沼　漁師宅/, {
    timeout: 30000,
  })
  await key('e')
  await expect(page.locator('.bags')).toContainText('道具棚')
  const kept = await page.evaluate(
    ([id, tools, larder, gate]) => {
      const g = window.road,
        find = (n: string) => g.props.find((b) => b.id === n)!
      return {
        held: g.player.items.filter((s) => s.id === id),
        bench: find(tools!).items,
        fish: find(larder!).items,
        open: find(gate!).open,
      }
    },
    [blade.id, bench, food, door],
  )
  expect(kept).toEqual({
    held: [blade],
    bench: [],
    fish: [{ id: food + '-i0', item: 'fish', count: 1, wear: -1, expires: [93600] }],
    open: true,
  })
  await shot('return')
})
