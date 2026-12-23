import { readFileSync } from 'node:fs'
import { test } from './turn'
import { expect } from '@playwright/test'

// 配布版のフレーム計測とは別。遠征から帰った後の地図を描き、中央の一画素を読み戻す。
test('06A　帰宅後の旅の地図を動かして測る', async ({ page }, info) => {
  const filename = process.env.OSR_CHART
  test.skip(!filename, 'OSR_CHART に遠征の保存先を指定')
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.goto('/')
  await expect(page.getByRole('button', { name: '設定' })).toBeVisible()
  const result = await page.evaluate(
    async (text) => {
      const { parse } = await import('../src/save/check.ts')
      const { map } = await import('../src/ui/map.ts')
      const { traceStep } = await import('../src/world/footpath.ts')
      const { pos } = await import('../src/game/model.ts')
      const g = parse(text)
      const menu = document.querySelector<HTMLElement>('#menu')!
      menu.className = ''
      menu.replaceChildren()
      const length = g.visited.length,
        bytes = JSON.stringify(g.visited).length
      const start = performance.now()
      const refresh = map(
        g,
        () => {},
        () => 30,
      )
      const sheet = menu.querySelector('canvas')!
      const ctx = sheet.getContext('2d')!
      const finish = () => ctx.getImageData(780, 440, 1, 1)
      finish()
      const open = performance.now() - start
      const trigger = (name: string) =>
        Array.from(menu.querySelectorAll('button'))
          .find((a) => a.textContent === name)!
          .click()
      const samples = (act: (i: number) => void) => {
        const times = []
        for (let i = 0; i < 33; i++) {
          const t = performance.now()
          act(i)
          finish()
          if (i >= 3) times.push(performance.now() - t)
        }
        times.sort((a, b) => a - b)
        return [times[14], times[28], times[29]].map((n) => +n!.toFixed(2))
      }
      const go = (dx: number, dy: number) => {
        for (let i = 0; i < 10; i++) {
          const from = pos(g.player)
          g.player.x += (dx * 2.2) / 30
          g.player.y += (dy * 2.2) / 30
          traceStep(g.visited, g.player, from)
        }
        refresh()
      }
      const walk = (i: number) => go(i % 2 === 0 ? 1 : -1, 0)
      const close = samples(walk)
      const outward = samples(() => go(0, -1))
      const back = samples(() => go(0, 1))
      const wheel = (right: number, bottom: number, deltaY: number) => {
        const box = sheet.getBoundingClientRect()
        sheet.dispatchEvent(
          new WheelEvent('wheel', {
            clientX: box.x + box.width * right,
            clientY: box.y + box.height * bottom,
            deltaY,
          }),
        )
      }
      const zoom = samples((i) => wheel(0.5, 0.5, i % 2 ? 100 : -100))
      // 直前の倍率16から半分ずつ0.5、次に0.25へ。
      for (let i = 0; i < 5; i++) wheel(0.5, 0.5, 100)
      const far = samples(walk)
      wheel(0.99, 0.01, 100)
      const all = samples(walk)
      trigger('遠く')
      return { length, bytes, open, close, outward, back, zoom, far, all }
    },
    readFileSync(filename!, 'utf8'),
  )
  console.log(result)
  await page.screenshot({ path: info.outputPath('far.png') })
  const sheet = page.locator('.map canvas')
  const rect = (await sheet.boundingBox())!
  const x = rect.x + rect.width * 0.5,
    y = rect.y + rect.height * 0.5
  await page.mouse.move(x, y)
  await page.mouse.down()
  const drag = await sheet.evaluateHandle((canvas) => {
    if (!(canvas instanceof HTMLCanvasElement)) throw Error('紙面が見つからない')
    const ctx = canvas.getContext('2d')!
    const times: number[] = []
    let t = 0
    canvas.addEventListener(
      'pointermove',
      () => {
        t = performance.now()
      },
      { capture: true },
    )
    canvas.addEventListener('pointermove', () => {
      if (!t) return
      ctx.getImageData(780, 440, 1, 1)
      times.push(performance.now() - t)
    })
    return times
  })
  await page.mouse.move(x + rect.width * 0.18, y - rect.height * 0.13, { steps: 33 })
  await page.mouse.up()
  const pan = (await drag.jsonValue()).slice(3).toSorted((a, b) => a - b)
  await drag.dispose()
  console.log('広域をドラッグ', { n: pan.length, median: pan[14], p95: pan[28], max: pan.at(-1) })
  expect(pan.length).toBeGreaterThan(0)
  await page.screenshot({ path: info.outputPath('pan.png') })
  await page.getByRole('button', { name: '現在地' }).click()
  await page.screenshot({ path: info.outputPath('near.png') })
})
