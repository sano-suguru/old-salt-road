import { expect } from '@playwright/test'
import { writeFile } from 'node:fs/promises'
import { withCaptions, test } from './turn'

test('浅瀬、炭窯、猟師宅で足元の輪を除いても攻撃の方向が残る', async ({ page }, info) => {
  await page.goto('/e2e/hazards.ts')
  const images = await page.evaluate(async () => {
    const { marks, warning } = await import('./hazards.ts')
    const { generate } = await import('../src/world/land.ts')
    const { altitude } = await import('../src/world/elevation.ts')
    const { projection } = await import('../src/view/projection.ts')
    const { createScene } = await import('../src/view/scene.ts')
    const { listen } = await import('../src/view/audio.ts')
    const { luma, readPixels } = await import('./frames.ts')
    const land = generate(518)
    const canvas = document.createElement('canvas')
    canvas.width = 640
    canvas.height = 360
    const gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true })!
    const draw = createScene(gl)
    const rows = []
    for (const mark of marks) {
      if (![4, 7, 10].includes(mark[0])) continue
      const { a, g } = warning(land, mark)
      g.weather = mark[0] % 2 ? '霧' : '雨'
      const { x, y } = g.player
      for (const k of [20, 24, 32])
        for (const angle of [30, 120, 210, 300]) {
          const cam = { x, y, k, angle, alpha: 0, reveal: true, low: true, flash: false }
          draw(g, cam)
          const plain = readPixels(gl, 640, 360)
          draw(g, { ...cam, warnings: true })
          const pixels = readPixels(gl, 640, 360)
          const view = projection(angle, k)
          const center = view.project(x, y, altitude(g, g.player))
          const face = view.project(a.x, a.y, altitude(g, a) + 0.113)
          let total = 0,
            front = 0
          for (let i = 0; i < pixels.length; i++) {
            if (luma(pixels[i]!) - luma(plain[i]!) <= 40) continue
            total++
            // 足元の輪は半径0.59 m。中心から振りの向きへ0.65 m以上の画素だけを数える。
            const d = view.unproject(
              (i % 640) - 319.5 + Math.round(center.x) - face.x,
              179.5 - Math.floor(i / 640) + Math.round(center.y) - face.y,
              0,
            )
            if (
              Math.hypot(d.x, d.y) < 1.7 &&
              d.x * Math.cos(a.angle) + d.y * Math.sin(a.angle) > 0.65
            )
              front++
          }
          rows.push({
            id: a.id,
            angle,
            k,
            total,
            front,
            caption: listen(g, angle, 0, 0, true),
            image: canvas.toDataURL().split(',')[1]!,
          })
        }
    }
    return rows
  })
  console.table(
    images.map(({ id, k, angle, total, front, caption }) => ({
      id,
      k,
      angle,
      total,
      front,
      caption,
    })),
  )
  await Promise.all(
    images.map(({ id, k, angle, image }) =>
      writeFile(info.outputPath([id, k, angle].join('-') + '.png'), Buffer.from(image, 'base64')),
    ),
  )
  expect(images).toHaveLength(36)
  for (const { id, k, angle, caption, front } of images) {
    expect(caption).toContain(
      '・' + (id === 'm4' ? '縄が張る' : id === 'm7' ? '鉄輪が鳴る' : '唸り声'),
    )
    expect(front, [id, k, angle].join('/')).toBeGreaterThanOrEqual(k === 20 ? 5 : k === 24 ? 6 : 12)
  }
})

test('消音と軽量で猟師宅の人狼に向き直る', async ({ page }, info) => {
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.clock.install()
  await withCaptions(page)
  await page.goto('/')
  const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click()
  await click('設定')
  await page.getByLabel('効果音').press('Home')
  await page.getByLabel('環境音').press('Home')
  await click('軽量描画　切')
  await click('点滅　入')
  await click('戻る')
  await click('世界を選ぶ')
  await click('新しい世界を作る')
  await page.getByLabel('シード').fill('518')
  await page.clock.pauseAt(new Date((await page.evaluate(() => Date.now())) + 60000))
  await click('アルブルック村へ')
  await expect(page.locator('#hud')).toBeVisible({ timeout: 45000 })
  const begin = await page.evaluate(async () => {
    const { step } = await import('../src/game/simulation.ts')
    const g = window.road
    const a = g.actors.find((b) => b.id === 'm10')!
    g.time = 21 * 3600
    g.weather = '雨'
    Object.assign(g.player, { x: 467, y: 463, floor: a.floor })
    a.angle = Math.atan2(g.player.y - a.y, g.player.x - a.x)
    for (let i = 0; i < 400; i++) {
      step(g, { x: 0, y: 0, run: false, attack: false, guard: false, push: false, aim: a })
      if (a.windup && !a.combat?.special) return a.windup
    }
    return 0
  })
  expect(begin).toBe(17)
  await page.clock.fastForward(35)
  const caption = page.locator('#caption')
  const front = await caption.textContent()
  await page.screenshot({ path: info.outputPath('front.png') })
  await page.keyboard.press('f')
  await page.clock.fastForward(35)
  const side = await caption.textContent()
  await page.screenshot({ path: info.outputPath('side.png') })
  await page.keyboard.press('f')
  await page.clock.fastForward(35)
  const back = await caption.textContent()
  await page.screenshot({ path: info.outputPath('back.png') })
  // 右からの打撃へ盾を向ける。構え17 tickを超えたところで耐久が一度減る。
  await page.mouse.move(818, 360)
  await page.mouse.down({ button: 'right' })
  await page.clock.fastForward(134)
  await page.clock.fastForward(134)
  await page.screenshot({ path: info.outputPath('guard.png') })
  await page.clock.fastForward(134)
  await page.clock.fastForward(134)
  await page.mouse.up({ button: 'right' })
  await page.screenshot({ path: info.outputPath('hit.png') })
  const impact = await page.evaluate(() => {
    const g = window.road
    return {
      hp: g.player.hp,
      shield: g.player.items.find((s) => s.item === 'shield')!.wear,
      windup: g.actors.find((a) => a.id === 'm10')!.windup,
    }
  })
  console.log({ front, side, back, impact })
  expect(impact).toEqual({ hp: 100, shield: 39, windup: 0 })
  expect(side).toContain('右奥・唸り声')
  expect(front).toContain('左・唸り声')
  expect(back).toContain('右・唸り声')
})
