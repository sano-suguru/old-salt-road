import { writeFile } from 'node:fs/promises'
import { expect } from '@playwright/test'
import { withCaptions, test } from './turn'

test('浅瀬で月、松明、発光オブジェクトの反射と照明範囲を等倍で比較する', async ({ page }, info) => {
  await page.goto('/e2e/frames.ts')
  const report = await page.evaluate(async () => {
    const { album, monitor, luma } = await import('./frames.ts')
    const { createScene } = await import('../src/view/scene.ts')
    const { replay } = await import('./wildlife.ts')
    const canvas = document.createElement('canvas')
    canvas.width = 1280
    canvas.height = 720
    const gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true })!
    const show = createScene(gl),
      read = monitor(gl),
      scenes = album()
    const readings: Record<
      string,
      { pixels: number; peak: number; bright: number; w: number; h: number }
    > = {}
    for (const scene of ['moon', 'reeds', 'pull'] as const) {
      replay(
        scene,
        (g, label, eye, angle) => {
          const capture = (name: string, k = 24, low = true, heading = angle, save = true) => {
            show(g, {
              x: eye.x,
              y: eye.y,
              k,
              angle: heading,
              low,
              alpha: 0,
              reveal: true,
              flash: false,
            })
            const out = read()
            if (save) scenes.record(name, gl, out)
            return out
          }
          capture(scene + '-' + label)
          if (scene === 'moon' && label === 'lit') capture('normal', 24, false)
          if (scene === 'reeds' && (label === 'bite' || label === 'rope'))
            capture(label + '-side', 24, false, 120)
          if (scene === 'moon' && label === 'wave') {
            const wisp = g.actors.find((a) => a.id === 'F-light')!
            // 堤から一つ目の灯りまで、巡礼で立ったのと同じ距離。
            const source = { x: g.player.x, y: g.player.y }
            const prior = wisp.x
            wisp.x = wisp.home.x
            g.player.x = wisp.x - 0.25
            g.player.y = 1608.31
            for (const k of [20, 24, 32])
              for (const low of [true, false]) {
                const key = (low ? 'light' : 'full') + k
                const first = capture(key, k, low, 210)
                wisp.moving = false
                const dark = capture('', k, low, 210, false)
                wisp.moving = true
                let xMin = 640,
                  xMax = 0,
                  yMin = 360,
                  yMax = 0,
                  pixels = 0,
                  peak = 0,
                  bright = 0
                for (let i = 0; i < dark.length; i++) {
                  if (first[i] === dark[i]) continue
                  const x = i % 640,
                    y = Math.floor(i / 640)
                  xMin = Math.min(xMin, x)
                  xMax = Math.max(xMax, x)
                  yMin = Math.min(yMin, y)
                  yMax = Math.max(yMax, y)
                  pixels++
                  const delta = luma(first[i]!) - luma(dark[i]!)
                  peak = Math.max(peak, delta)
                  if (delta > 48) bright++
                }
                readings[key] = { pixels, peak, bright, w: xMax - xMin + 1, h: yMax - yMin + 1 }
              }
            Object.assign(g.player, source)
            wisp.x = prior
          }
        },
        () => {},
      )
    }
    return { pairs: scenes.pairs, readings }
  })
  console.table(report.readings)
  await Promise.all(
    report.pairs.flatMap(({ name, inner, outer }) => [
      writeFile(info.outputPath(name + '.png'), Buffer.from(inner, 'base64')),
      writeFile(info.outputPath(name + '-2x.png'), Buffer.from(outer, 'base64')),
    ]),
  )
  expect(report.pairs).toHaveLength(21)
  for (const k of [20, 24, 32]) {
    for (const mode of ['full', 'light']) {
      const { bright, w, h } = report.readings[mode + k]!
      // 霧の中でも芯が見え、月の映りや水岸へ明かりを足さない。
      expect(bright).toBeGreaterThanOrEqual(k * 1.5)
      expect(Math.max(w, h)).toBeLessThanOrEqual(k + 1)
    }
  }
})

test('霧の堤で耳を伏せる水馬。消音と軽量で字幕を読み、横へ退く', async ({ page }, info) => {
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.clock.install()
  await withCaptions(page)
  await page.goto('/')
  const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click()
  await click('設定')
  await page.getByLabel('環境音').press('Home')
  await page.getByLabel('効果音').press('Home')
  await click('軽量描画　切')
  await click('戻る')
  await click('世界を選ぶ')
  await click('新しい世界を作る')
  await page.getByLabel('シード').fill('518')
  await click('アルブルック村へ')
  await expect(page.locator('#place')).toHaveText('アルブルック村', { timeout: 60000 })
  await page.clock.pauseAt(new Date((await page.evaluate(() => Date.now())) + 60000))
  await page.evaluate(async () => {
    const { step } = await import('../src/game/simulation.ts')
    const g = window.road
    g.time = 22 * 3600
    g.weather = '霧'
    Object.assign(g.player, { x: 2504.5, y: 1607 })
    for (let i = 0; i < 70; i++)
      step(g, { x: 0, y: 0, aim: g.player, run: false, push: false, attack: false, guard: false })
    Object.assign(g.player, { x: 2502, y: 1608.2 })
  })
  await page.clock.fastForward(135)
  await page.mouse.wheel(0, -120)
  await page.clock.fastForward(135)
  await page.screenshot({ path: info.outputPath('ears.png') })
  const windup = await page.evaluate(() => window.road.actors.find((a) => a.id === 'm16')?.windup)
  expect(windup).toBeGreaterThan(0)
  await expect(page.locator('#caption')).toContainText('左手前・水草が揺れる')
  await page.keyboard.down('a')
  // oxlint-disable-next-line no-await-in-loop
  for (let i = 0; i < 8; i++) await page.clock.fastForward(135)
  await page.keyboard.up('a')
  await page.screenshot({ path: info.outputPath('bank.png') })
  const end = await page.evaluate(() => ({
    hp: window.road.player.hp,
    rest: window.road.actors.find((a) => a.id === 'm16')?.cooldown,
  }))
  expect(end.hp).toBe(100)
  expect(end.rest).toBeGreaterThan(0)
})
