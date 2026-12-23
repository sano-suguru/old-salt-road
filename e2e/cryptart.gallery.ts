import { writeFile } from 'node:fs/promises'
import { expect } from '@playwright/test'
import { test } from './turn'

test('地下の奥壁と仕事場を六地域で比較し、持ち物と地形を変えずに旋回する', async ({
  page,
}, info) => {
  await page.goto('/e2e/frames.ts')
  const result = await page.evaluate(async () => {
    const { start } = await import('../tests/journey.ts')
    const { valley518 } = await import('../tests/valleyFixture.ts')
    const { compose } = await import('../src/view/scene.ts')
    const { pipeline } = await import('../src/view/pipeline.ts')
    const { album, monitor } = await import('./frames.ts')
    const g = start(valley518(), 518, '工兵')
    g.time = 14 * 3600
    g.weather = '晴れ'
    const canvas = document.createElement('canvas')
    canvas.width = 1280
    canvas.height = 720
    const gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true })!
    const render = pipeline(gl)
    const scenes = album(),
      read = monitor(gl)
    const counts: Record<string, number> = {}
    const dots: Record<string, number> = {}
    let name = ''
    const draw = compose((frame) => {
      if (frame.background) counts[name] = frame.background.batch.count
      render(frame)
    })
    const props = JSON.stringify(g.props.filter((b) => b.floor < 0))
    const gear = JSON.stringify(g.player.items)
    for (const area of 'ABCDEF') {
      const d = area === 'D'
      const anchor = g.props.find((b) => b.id === (d ? 'D-bars' : area + '-cellar-8'))!
      let x = anchor.x + (d ? 6 : 0),
        y = anchor.y + (d ? -4 : 4)
      Object.assign(g.player, { x, y, floor: -1 })
      const capture = (k: number, angle: number, key: string, low = false) => {
        name = area + '-' + key
        draw(g, { x, y, angle, k, alpha: 0, reveal: true, low })
        const pixels = read()
        scenes.record(name, gl, pixels)
        return pixels
      }
      const before = capture(24, 30, 'room')
      capture(20, 120, 'across', true)
      capture(32, 210, 'work')
      capture(24, 300, 'back')
      const after = capture(24, 30, 'return')
      if (before.some((pixel, i) => pixel !== after[i])) throw Error('一周で画素が変わった ' + area)
      // 壁から1 cm離して立つ。隠れた人物の網点色を頭、手、足の周囲で数える。
      const offset: Record<string, number> = { A: -1.5, D: -1.5, E: 8.2, F: 1.5 }
      if (area in offset) {
        x += offset[area]!
        y -= d ? 9.44 : 5.44
        Object.assign(g.player, { x, y })
        const edge = capture(24, 30, 'edge')
        let n = 0
        for (let j = 160; j < 240; j++)
          for (let i = 280; i < 360; i++) if (edge[j * 640 + i] === 0xff85d4ff) n++
        dots[area] = n
      }
    }
    if (
      props !== JSON.stringify(g.props.filter((b) => b.floor < 0)) ||
      gear !== JSON.stringify(g.player.items)
    )
      throw Error('持ち物か地形が変わった')
    return { counts, dots, pairs: scenes.pairs }
  })
  console.log(result.counts, result.dots)
  await Promise.all(
    result.pairs.flatMap(({ name, inner, outer }) => [
      writeFile(info.outputPath(name + '.png'), Buffer.from(inner, 'base64')),
      writeFile(info.outputPath(name + '-2x.png'), Buffer.from(outer, 'base64')),
    ]),
  )
  expect(result.pairs).toHaveLength(34)
  // 壁の前に棚を置いた試作の網点数を超えない。
  for (const [area, n] of Object.entries({ A: 66, D: 84, E: 108, F: 57 }))
    expect(result.dots[area]).toBeLessThan(n)
})

test('作業階段を下りて鋸を調べ、向きを変えて足元を見る', async ({ page }, info) => {
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.clock.install()
  await page.goto('/')
  const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click()
  await click('世界を選ぶ')
  await click('新しい世界を作る')
  await page.getByLabel('シード').fill('518')
  await click('工兵')
  await click('アルブルック村へ')
  await expect(page.locator('#place')).toHaveText('アルブルック村', { timeout: 60000 })
  await page.clock.pauseAt(new Date((await page.evaluate(() => Date.now())) + 60000))
  await page.evaluate(() => {
    const g = window.road
    const stairs = g.props.find((b) => b.id === 'A-cellar-4')!
    Object.assign(g.player, { x: stairs.x, y: stairs.y })
    g.time = 14 * 3600
    g.weather = '晴れ'
  })
  const frames = async (n: number) => {
    // oxlint-disable-next-line no-await-in-loop
    for (let i = 0; i < n; i++) await page.clock.fastForward(135)
  }
  const hold = async () => {
    await page.keyboard.down('e')
    await frames(4)
    await page.keyboard.up('e')
  }
  const save = async (name: string) => page.screenshot({ path: info.outputPath(name + '.png') })
  await frames(1)
  await hold()
  await click('通り抜ける')
  await frames(1)
  expect(await page.evaluate(() => window.road.player.floor)).toBe(-1)
  await save('landing')
  await page.keyboard.down('d')
  await frames(11)
  await page.keyboard.up('d')
  await frames(1)
  await expect(page.locator('#prompt')).toHaveText('E　鋸を調べる')
  await save('walk')
  await hold()
  await expect(page.getByRole('group', { name: '鋸' })).toBeVisible()
  await expect(page.locator('#menu')).not.toContainText('黒い粉')
  await save('nearby')
  await click('調べる')
  await frames(1)
  expect(await page.evaluate(() => window.road.notice)).toContain('鋸目')
  await expect(page.locator('#prompt')).toHaveText('E　鋸を調べる')
  await expect(page.locator('#notice')).toHaveText('鋸目に黒い粉が詰まっている')
  await save('saw')
  await page.keyboard.press('f')
  await page.mouse.wheel(0, -120)
  await frames(2)
  await save('turn')
})
