import { writeFile } from 'node:fs/promises'
import { expect } from '@playwright/test'
import { test } from './turn'

test('街道の積み荷と脇道を同じ目印から見比べる', async ({ page }, info) => {
  test.slow()
  await page.goto('/e2e/frames.ts')
  const shots = await page.evaluate(async () => {
    const { start } = await import('../tests/journey.ts')
    const { generate } = await import('../src/world/land.ts')
    const { createScene } = await import('../src/view/scene.ts')
    const { at } = await import('../src/world/terrain.ts')
    const { blocked } = await import('../src/world/space.ts')
    const g = start(generate(518), 518, '従士')
    const canvas = document.createElement('canvas')
    canvas.width = 640
    canvas.height = 360
    const gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true })!
    const draw = createScene(gl)
    const frames = []
    for (const mark of g.props) {
      if (!mark.id.startsWith('road-') || !mark.id.endsWith('-trace')) continue
      const key = mark.id.slice(0, -6)
      const cut = key.endsWith('-cut')
      const cache = g.props.some((b) => b.id === key + '-chest')
      if (!(
        cut ||
        cache ||
        [
          'road-DA-2',
          'road-AB-7',
          'road-BC-7',
          'road-BE-2',
          'road-DE-7',
          'road-EF-5',
          'road-CF-2',
        ].includes(key)
      ))
        continue
      const angle = mark.angle!
      const q = at(mark.x - Math.cos(angle) * 3.5, mark.y - Math.sin(angle) * 3.5)
      if (blocked(g, q)) throw Error('足場' + key)
      Object.assign(g.player, q, { angle })
      const camera = { x: q.x, y: q.y, k: 24, angle: 30, low: false, alpha: 0, reveal: true }
      draw(g, camera)
      frames.push({ key: key.slice(5), image: canvas.toDataURL().split(',')[1]!, cut, cache })
    }
    return frames
  })
  await Promise.all(
    shots.map(({ key, image }) =>
      writeFile(info.outputPath(key + '.png'), Buffer.from(image, 'base64')),
    ),
  )
  expect(shots.filter((s) => s.cache)).toHaveLength(14)
  expect(shots.filter((s) => s.cut)).toHaveLength(7)
})

test('往復の道標を読み、浅瀬の箱から釘を分けて持ち帰る', async ({ page }, info) => {
  test.slow()
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.addInitScript(() =>
    localStorage.setItem('road-settings', JSON.stringify({ scale: 125, low: true })),
  )
  await page.clock.install()
  await page.goto('/')
  const button = (name: string) => page.getByRole('button', { name, exact: true }).first()
  const click = (name: string) => button(name).click()
  const key = (k: string) => page.keyboard.press(k)
  const shot = (name: string) => page.screenshot({ path: info.outputPath(name + '.png') })
  await click('世界を選ぶ')
  await click('新しい世界を作る')
  await page.getByLabel('シード').fill('518')
  await click('従士')
  await click('アルブルック村へ')
  await expect(page.locator('#place')).toHaveText('アルブルック村', { timeout: 60000 })
  await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 60000)))
  // 立ち位置だけを指定。道標の方角や荷物の中身、近くの死者には触れない。
  const read = async (name: string, label: string) => {
    await page.evaluate((prefix) => {
      const { player, props } = window.road
      const sign = props.find((b) => b.id === prefix + '-sign')!
      const trace = props.find((b) => b.id === prefix + '-trace')!
      Object.assign(player, { x: sign.x * 0.7 + trace.x * 0.3, y: sign.y * 0.7 + trace.y * 0.3 })
    }, 'road-' + name)
    await page.clock.fastForward(150)
    await expect(page.locator('#prompt')).toContainText('石の道標を読む')
    await key('e')
    await page.clock.fastForward(150)
    await shot(name)
    await expect(page.locator('#notice')).toContainText(label)
  }
  await read('BE-2', '厩の裏道に藁束の荷札')
  await read('BE-4', '厩の裏道に藁束の荷札')
  const approach = async (id: string) => {
    await page.evaluate((chest) => {
      const { player, props } = window.road
      const b = props.find((p) => p.id === chest)!
      const mark = props.find((p) => p.id === chest.replace(/chest$/, 'trace'))!
      const x = -Math.sin(mark.angle!),
        y = Math.cos(mark.angle!)
      const s = Math.sign((mark.x - b.x) * x + (mark.y - b.y) * y)
      Object.assign(player, { x: b.x + s * x * 1.15, y: b.y + s * y * 1.15 })
    }, id)
    await page.clock.fastForward(150)
  }
  const stable = 'road-BE-2-cut-chest'
  await approach(stable)
  await shot('laden')
  await key('e')
  await expect(page.locator('.bags')).toContainText('厩の藁櫃')
  await page.locator('.bag-list [data-id="' + stable + '-i0"]').click()
  await click('取る')
  await key('Escape')
  await page.clock.fastForward(150)
  await shot('empty')
  await read('CF-2', '濡れる浅瀬に釘の荷札')
  await read('CF-4', '濡れる浅瀬に釘の荷札')
  const id = 'road-CF-2-cut-chest'
  await approach(id)
  await key('f')
  await page.clock.fastForward(150)
  await shot('ford')
  await key('e')
  await expect(page.locator('.bags')).toContainText('舟釘の箱')
  await page.locator('.bag-list [data-id="' + id + '-i0"]').click()
  await click('一つ減らす')
  await shot('split')
  await click('取る')
  await key('Escape')
  await key('Escape')
  await page.clock.resume()
  await click('保存してタイトルへ')
  await expect(button('続きから')).toBeEnabled({ timeout: 30000 })
  await page.reload()
  await click('続きから')
  await expect(page.locator('#world')).toHaveAttribute('aria-label', /クプファー鉱山/, {
    timeout: 30000,
  })
  const counts = await page.evaluate((chest) => {
    const { player, props } = window.road
    return [player.items, props.find((b) => b.id === chest)!.items].map(
      (items) => items.find((s) => s.item === 'nail')?.count,
    )
  }, id)
  expect(counts).toEqual([1, 1])
  const straw = await page.evaluate((chest) => {
    const { player, props } = window.road
    return [
      player.items.find((s) => s.item === 'straw')?.count,
      props.find((b) => b.id === chest)!.items.length,
    ]
  }, stable)
  expect(straw).toEqual([2, 0])
})
