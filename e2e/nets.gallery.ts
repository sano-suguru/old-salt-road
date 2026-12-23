import { readFile, writeFile } from 'node:fs/promises'
import { expect } from '@playwright/test'
import { test, swing } from './turn'

test('漁の小刀と縄、林の火打ち道具を取り、預け直す', async ({ page }, info) => {
  await page.goto('/e2e/frames.ts')
  const prior = process.env.OSR_STORES26
  const runs = await page.evaluate(
    async ({ old, keep }) => {
      const { start } = await import('../tests/journey.ts')
      const { valley518 } = await import('../tests/valleyFixture.ts')
      const { reach } = await import('../src/ui/interact.ts')
      const { transfer } = await import('../src/game/items.ts')
      const { parse } = await import('../src/save/check.ts')
      const { move } = await import('../src/world/space.ts')
      const { pos } = await import('../src/game/model.ts')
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
      for (const [place, item] of [
        ['F-h6', 'knife'],
        ['F-h15', 'rope'],
        ['A-h4', 'flint'],
      ] as const) {
        const g = structuredClone(initial)
        const home = g.houses.find((h) => h.id === place)!
        const shelf = g.props.find((b) => b.house === place && b.kind === 'shelf')!
        const p = g.player
        Object.assign(p, pos(home))
        move(g, p, 0, shelf.y - home.y)
        move(g, p, shelf.x - p.x - Math.sign(shelf.x - home.x) * 1.5, 0)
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
      const shot = (label: string) => runs.pairs.find((r) => r.name === id + '-' + label)!.inner
      const changes = runs.counts[id]!
      console.log(id, changes)
      expect(changes).toHaveLength(12)
      // 640×360の原寸。どの方位でも網やプレイヤーの陰に入り切ることがない。
      for (const [i, minimum] of [20, 8, 5].entries())
        expect(Math.min(...changes.slice(i * 4, i * 4 + 4)), id).toBeGreaterThanOrEqual(minimum)
      expect(shot('empty30') === shot('30'), id).toBe(false)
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
  await click('石橋村へ')
  await expect(page.locator('#hud')).toBeVisible({ timeout: 60000 })
  // 村から葦原までの旅を省き、漁師宅の外から歩く。戸や品物には触れない。
  await page.evaluate(() => {
    const g = window.road
    Object.assign(g.player, { x: 2596, y: 1515.6 })
  })
  await page.clock.fastForward(120)
  await expect(page.locator('#prompt')).toContainText('板戸')
  await key('e')
  await swing(page)
  const blade = await page.evaluate(async () => {
    const { step } = await import('../src/game/simulation.ts')
    const { distance } = await import('../src/game/model.ts')
    const { at } = await import('../src/world/terrain.ts')
    const g = window.road,
      p = g.player
    if (!g.props.find((b) => b.id === 'F-h6-0')!.open) throw Error('戸が閉じたまま')
    const walk = (x: number, y: number) => {
      const aim = at(x, y),
        limit = g.tick + 180
      while (distance(p, aim) > 0.06) {
        if (g.tick >= limit || p.hp <= 0) throw Error('立往生 ' + [p.x, p.y])
        step(g, {
          x: x - p.x,
          y: y - p.y,
          aim,
          run: false,
          attack: false,
          push: false,
          guard: false,
        })
      }
    }
    walk(2596, 1508.55)
    walk(2596.75, 1508.55)
    const b = g.props.find((q) => q.id === 'F-h6-32')!
    return b.items[0]!
  })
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
  await expect(page.locator('#world')).toHaveAttribute('aria-label', /葦原　漁師宅/, {
    timeout: 30000,
  })
  await key('e')
  await expect(page.locator('.bags')).toContainText('道具棚')
  const kept = await page.evaluate((id) => {
    const g = window.road,
      inHome = (n: string) => g.props.find((b) => b.id === 'F-h6-' + n)!
    return {
      held: g.player.items.filter((s) => s.id === id),
      bench: inHome('32').items,
      fish: inHome('36').items,
      open: inHome('0').open,
    }
  }, blade.id)
  expect(kept).toEqual({
    held: [blade],
    bench: [],
    fish: [{ id: 'F-h6-36-i0', item: 'fish', count: 1, wear: -1, expires: [93600] }],
    open: true,
  })
  await shot('return')
})
