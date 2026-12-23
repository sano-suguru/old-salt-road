import { writeFile } from 'node:fs/promises'
import { expect } from '@playwright/test'
import { test } from './turn'

// 別々の道の歩き始めだけを合わせる。描画用の地図で道や木を足さない。
test('林の木陰と空き地を歩き、軽量と通常の遠景を往復する', async ({ page }, info) => {
  await page.goto('/e2e/frames.ts')
  const result = await page.evaluate(async () => {
    const { start, step } = await import('../tests/journey.ts')
    const { valley518 } = await import('../tests/valleyFixture.ts')
    const { compose } = await import('../src/view/scene.ts')
    const { pipeline } = await import('../src/view/pipeline.ts')
    const { blocked } = await import('../src/world/space.ts')
    const { album, monitor, luma } = await import('./frames.ts')
    const canvas = document.createElement('canvas')
    canvas.width = 1280
    canvas.height = 720
    const gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true })!
    const scene = album(),
      out = monitor(gl),
      draw = pipeline(gl)
    let quads = 0
    const show = compose((frame) => {
      const { background } = frame
      if (background) quads = background.batch.count + background.batch.volumes.count
      draw(frame)
    })
    // X軸に8 m離れた地面は16 px/m、30度で右に111画素、下へ37画素。
    // 内部画面は左下原点。重なる全画素で輝度の相関を測る。
    function repeats(image: Uint32Array) {
      let a = 0,
        b = 0,
        aa = 0,
        bb = 0,
        ab = 0
      const width = 640 - 114,
        height = 360 - 37,
        n = width * height
      for (let y = 37; y < 360; y++)
        for (let x = 0; x < width; x++) {
          // 視界の縁の暗がりは絵の繰り返しではない。隣との差だけを比べる。
          const i = y * 640 + x,
            j = i - 37 * 640 + 111
          const u = luma(image[i]!) - luma(image[i + 3]!),
            v = luma(image[j]!) - luma(image[j + 3]!)
          a += u
          b += v
          aa += u * u
          bb += v * v
          ab += u * v
        }
      return (n * ab - a * b) / Math.sqrt((n * aa - a * a) * (n * bb - b * b))
    }
    const grass: number[] = []
    const visits: Record<string, { normal: number; low: number; x: number; y: number }> = {}
    for (const [name, x, y, dx, dy, k, angle] of [
      ['kiln', 454, 460, 1, 0, 16, 30],
      ['lodge', 435, 468, -1, 0, 20, 210],
      ['nest', 428, 466, -0.5, -0.866, 24, 30],
      ['road', 420, 905, 0, -1, 16, 120],
      ['willow', 2100, 1606, 1, 0, 16, 30],
      ['north', 320, 370, 1, 0, 16, 30],
      ['ridge', 1240, 630, -0.8, 0.6, 16, 30],
      ['ore', 2099, 534, 1, 0, 16, 30],
      ['wet', 2465, 1696, 0, 1, 16, 30],
      ['field', 1313, 1391, 1, 0, 16, 30],
    ] as const) {
      const g = start(valley518(), 518, '従士')
      const p = g.player
      Object.assign(p, { x, y })
      if (blocked(g, p)) throw Error('足場 ' + name)
      for (let i = 0; i < 80; i++)
        step(g, { x: dx, y: dy, aim: p, run: false, attack: false, guard: false, push: false })
      // 沼地では泥に足を取られ、進みが遅い。
      if (Math.hypot(p.x - x, p.y - y) < (name === 'wet' ? 3.8 : 4.9)) throw Error('進路 ' + name)
      const before = JSON.stringify(g)
      const capture = (low: boolean, label?: string, a: number = angle, scale: number = k) => {
        show(g, { x: p.x, y: p.y, k: scale, angle: a, alpha: 0, reveal: true, low })
        const image = out()
        if (label) scene.record(label, gl, image)
        return image
      }
      const regular = capture(false, name),
        normal = quads
      if (['north', 'field', 'wet'].includes(name)) grass.push(repeats(regular))
      capture(true, name + '-low')
      visits[name] = { normal, low: quads, x: p.x, y: p.y }
      if (name === 'nest') for (const a of [120, 210, 300]) capture(false, name + a, a, 20)
      const back = capture(false)
      if (regular.some((value, i) => back[i] !== value)) throw Error('復帰 ' + name)
      if (JSON.stringify(g) !== before) throw Error('状態 ' + name)
    }
    return { visits, grass, pairs: scene.pairs }
  })
  console.table(result.visits)
  console.log('8 mの相関', result.grass)
  expect(result.grass).toHaveLength(3)
  for (const correlation of result.grass) expect(Math.abs(correlation)).toBeLessThan(0.3)
  await Promise.all(
    result.pairs.flatMap(({ name, inner, outer }) => [
      writeFile(info.outputPath(name + '.png'), Buffer.from(inner, 'base64')),
      writeFile(info.outputPath(name + '-2x.png'), Buffer.from(outer, 'base64')),
    ]),
  )
  expect(result.pairs).toHaveLength(23)
  for (const site of Object.values(result.visits)) expect(site.low).toBeLessThan(site.normal)
})

test('林の獣道を歩いて振り向き、空き地で木立の外を確かめる', async ({ page }, info) => {
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.clock.install()
  await page.goto('/')
  const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click()
  await click('世界を選ぶ')
  await click('新しい世界を作る')
  await page.getByLabel('シード').fill('518')
  await click('アルブルック村へ')
  await expect(page.locator('#place')).toHaveText('アルブルック村', { timeout: 60000 })
  await page.clock.pauseAt(new Date((await page.evaluate(() => Date.now())) + 60000))
  const snap = async (name: string) => {
    await page.clock.fastForward(35)
    await page.screenshot({ path: info.outputPath(name + '.png') })
  }
  async function walk(name: string, x: number, y: number, key: string) {
    await page.evaluate(
      ([u, v]) => {
        Object.assign(window.road.player, { x: u, y: v })
      },
      [x, y],
    )
    await snap(name + '-start')
    await page.keyboard.down(key)
    // oxlint-disable-next-line no-await-in-loop
    for (let i = 0; i < 12; i++) await page.clock.fastForward(134)
    await page.keyboard.up(key)
    await snap(name + '-walk')
    const moved = await page.evaluate(
      ([a, b]) => Math.hypot(window.road.player.x - a!, window.road.player.y - b!),
      [x, y],
    )
    console.log(name, moved)
    expect(moved).toBeGreaterThan(2)
  }
  await walk('grove', 428, 466, 'w')
  await walk('land', 320, 370, 'w')
  await walk('pack', 454, 460, 'd')
  await page.keyboard.press('f')
  await page.mouse.wheel(0, -120)
  await snap('turn')
})
