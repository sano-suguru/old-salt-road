import { expect, type Page } from '@playwright/test'
import { writeFile } from 'node:fs/promises'
import { test } from './turn'

for (const seed of [518, 4]) {
  test('村の巣穴と河岸の畦　種' + seed, async ({ page }, info) => {
    test.slow()
    await page.goto('/e2e/frames.ts')
    const frames = await page.evaluate(async (id) => {
      const { start, step } = await import('../tests/journey.ts')
      const { generate } = await import('../src/world/land.ts')
      const { readPixels } = await import('./frames.ts')
      const { createScene } = await import('../src/view/scene.ts')
      const { at } = await import('../src/world/terrain.ts')
      const { blocked } = await import('../src/world/space.ts')
      const { biome } = await import('../src/world/biome.ts')
      const g = start(generate(id), id, '弓兵')
      const canvas = document.createElement('canvas')
      canvas.width = 640
      canvas.height = 360
      const gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true })!
      const draw = createScene(gl)
      const photos = []
      for (const spot of id === 518 ? [0, 1, 2, 3] : [4]) {
        const hare = g.actors.find((v) => v.id === 'D-hare' + spot)
        const aim = hare?.home ?? at(553, 1498.36)
        // 麦の中では見通しが利かない。畑の外から、空いた側を通って寄る。
        const gap = hare ? 8.1 : 1.7
        const side = (
          [
            [-1, 0],
            [1, 0],
            [0, -1],
            [0, 1],
          ] as const
        ).find(([dx, dy]) =>
          [gap, gap - 2, gap - 4].every(
            (d) =>
              !hare ||
              (biome(aim.x + dx * d, aim.y + dy * d) !== 'wheat' &&
                !blocked(g, at(aim.x + dx * d, aim.y + dy * d), 0.5)),
          ),
        )
        if (!side) throw Error('足場' + spot)
        const [dx, dy] = side
        const camera = {
          x: aim.x + dx * 1.5,
          y: aim.y + dy * 1.5,
          k: 24,
          angle: 30,
          low: false,
          alpha: 0,
          reveal: true,
        }
        Object.assign(g.player, at(aim.x + dx * gap, aim.y + dy * gap), {
          angle: Math.atan2(-dy, -dx),
        })
        if (blocked(g, g.player)) throw Error('足場' + spot)
        for (const tick of hare ? [0, 20, 70] : [0]) {
          if (tick)
            for (let i = tick === 20 ? 0 : 20; i < tick; i++)
              step(g, {
                x: i < 32 ? -dx : 0,
                y: i < 32 ? -dy : 0,
                aim,
                run: false,
                guard: false,
                push: false,
                attack: false,
              })
          for (const angle of tick === 70 ? [30, 120, 210, 300] : [30]) {
            draw(g, { ...camera, angle })
            const image = canvas.toDataURL().split(',')[1]!
            // 逃げた兎のいる画面を保存した後、比較用にその一匹だけを絵から除く。
            let changed = 0
            if (hare && tick === 70) {
              const withHare = readPixels(gl, 640, 360)
              draw({ ...g, actors: g.actors.filter((a) => a !== hare) }, { ...camera, angle })
              const empty = readPixels(gl, 640, 360)
              for (let n = 0; n < withHare.length; n++)
                if (Math.abs((withHare[n]! & 255) - (empty[n]! & 255)) > 24) changed++
            }
            photos.push({
              changed,
              open: !!hare && tick === 70 && biome(hare.x, hare.y) !== 'wheat',
              key: spot + '-' + tick + (angle === 30 ? '' : '-' + angle),
              image,
              x: hare?.x,
              y: hare?.y,
            })
          }
        }
      }
      return photos
    }, seed)
    console.log(frames.map(({ key, x, y, changed }) => [key, x, y, changed]))
    await Promise.all(
      frames.map((f) => writeFile(info.outputPath(f.key + '.png'), Buffer.from(f.image, 'base64'))),
    )
    expect(frames).toHaveLength(seed === 518 ? 24 : 1)
    if (seed !== 518) return
    // 麦へ逃げ込んだ兎は見失ってよい。開けた所の兎は、草木に掛かる一方位を除いて見分けられる。
    const open = [0, 1, 2, 3]
      .map((spot) => frames.filter((f) => f.open && f.key.startsWith(spot + '-')))
      .filter((views) => views.length)
    expect(open.length).toBeGreaterThanOrEqual(3)
    for (const views of open) {
      const seen = views.map((f) => f.changed).toSorted((a, b) => b - a)
      expect(seen[2], views[0]!.key).toBeGreaterThan(12)
      expect(seen[3], views[0]!.key).toBeGreaterThan(6)
    }
  })
}

async function arrive(page: Page, seed: number) {
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.clock.install()
  await page.goto('/')
  const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click()
  await click('世界を選ぶ')
  await click('新しい世界を作る')
  await page.getByLabel('シード').fill(String(seed))
  await click('弓兵')
  await click('アルブルック村へ')
  await expect(page.locator('#place')).toHaveText('アルブルック村', { timeout: 60000 })
  await page.clock.pauseAt(new Date((await page.evaluate(() => Date.now())) + 60000))
}

// 南の巣の南西から近づき、逃げた後に残る穴の縁を調べる。
test('アルブルック村の外れで兎を追い、巣穴を調べる', async ({ page }, info) => {
  test.slow()
  await arrive(page, 518)
  await page.evaluate(() => {
    const g = window.road
    const a = g.actors.find((v) => v.id === 'D-hare1')!
    Object.assign(g.player, {
      x: a.home.x - 8.14 * Math.cos(Math.PI / 6),
      y: a.home.y + 8.14 * Math.sin(Math.PI / 6),
    })
  })
  async function frames(n: number) {
    // oxlint-disable-next-line no-await-in-loop
    for (let i = 0; i < n; i++) await page.clock.fastForward(135)
  }
  const shoot = (label: string) => page.screenshot({ path: info.outputPath(label + '.png') })
  const where = () =>
    page.evaluate(() => {
      const g = window.road
      const a = g.actors.find((v) => v.id === 'D-hare1')!
      return {
        step: g.tick,
        x: g.player.x,
        y: g.player.y,
        hareX: a.x,
        hareY: a.y,
        fromDen: Math.hypot(a.x - a.home.x, a.y - a.home.y),
      }
    })
  await frames(1)
  await shoot('wait')
  expect((await where()).fromDen).toBe(0)
  await page.keyboard.down('ShiftLeft')
  await page.keyboard.down('d')
  await frames(5)
  await shoot('flee')
  await frames(8)
  await page.keyboard.up('d')
  await page.keyboard.up('ShiftLeft')
  await frames(1)
  await shoot('den')
  const result = await where()
  console.log(result)
  expect(result.fromDen).toBeGreaterThan(2)
  await expect(page.locator('#prompt')).toContainText('兎の巣')
  await page.keyboard.press('e')
  await frames(1)
  await shoot('trail')
  await expect(page.locator('#notice')).toContainText('穴の縁')
})

test('河岸道で穂の札を読む', async ({ page }, info) => {
  test.slow()
  await arrive(page, 4)
  await page.evaluate(() => Object.assign(window.road.player, { x: 553.76, y: 1498.47 }))
  await page.clock.fastForward(135)
  await expect(page.locator('#prompt')).toContainText('麦穂の立て札を読む')
  await page.keyboard.press('e')
  await page.clock.fastForward(135)
  await expect(page.locator('#notice')).toContainText('井戸の南の畦')
  await page.screenshot({ path: info.outputPath('wheat.png') })
})
