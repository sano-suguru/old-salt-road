import config from '../playwright.wildlife.config'
import { expect, type Page } from '@playwright/test'
import { test as base } from './turn'
import { writeFile } from 'node:fs/promises'
import { scenes } from './habitats'

// 1場面ごとの初期化でシェーダーの準備と全域の生成が重複するため、同じ作業用ページを使う。
const test = base.extend<object, { valley: Page }>({
  valley: [
    async ({ browser }, use) => {
      const page = await browser.newPage()
      await page.goto(config.use!.baseURL! + '/e2e/frames.ts')
      await use(page)
      await page.close()
    },
    { scope: 'worker' },
  ],
})
for (const place of scenes)
  test(place, async ({ valley: page }, info) => {
    const photos = await page.evaluate(async (scene) => {
      const { replay } = await import('./wildlife.ts')
      const { readPixels } = await import('./frames.ts')
      const { canvas, gl, draw } = await import('./observe.ts')
      const frames = new Map<string, { tick: number; pixels: Uint32Array; png: string }>()
      const results: { label: string; tick: number; changed: number; a: string; b: string }[] = []
      const show =
        (loaded: boolean): Parameters<typeof replay>[1] =>
        (g, label, eye, angle) => {
          // テスト前に発生した血痕はロード後に復元されないため、門と鐘のテストでは非表示にする。
          const blood = scene !== 'gate' && scene !== 'bell'
          draw(g, { blood, x: eye.x, y: eye.y, angle, k: 24, alpha: 0, reveal: true, low: true })
          const pixels = readPixels(gl, 640, 360),
            png = canvas.toDataURL().split(',')[1]!
          if (!loaded) {
            frames.set(label, { tick: g.tick, pixels, png })
            return
          }
          const frame = frames.get(label)!
          if (frame.tick !== g.tick) throw Error('時刻 ' + label)
          const changed = pixels.reduce((sum, px, i) => sum + Number(px !== frame.pixels[i]), 0)
          results.push({ label, tick: g.tick, changed, a: frame.png, b: png })
        }
      replay(scene, show(false), show(true))
      if (scene === 'moon') {
        // 煤の空に月は出ない。灯りを持つまで、水面に見えるのは鬼火だけになる。
        const lit = frames.get('lit')!.pixels,
          night = frames.get('moon')!.pixels,
          dark = frames.get('dark')!.pixels
        let flame = 0,
          glare = 0,
          sprite = 0
        for (let i = 0; i < lit.length; i++) {
          const x = i % 640,
            y = 359 - Math.floor(i / 640)
          if (lit[i] !== dark[i]) {
            if (x < 388 || x > 408 || y < 212 || y > 233) throw Error('鬼火の光が水面か岸に漏れた')
            sprite++
          }
          if (y < 197 || y > 248) continue
          const px = lit[i]!,
            red = px & 255,
            green = (px >> 8) & 255,
            blue = (px >> 16) & 255
          if (x > 310 && x < 350 && red > 155 && green > 75 && red > blue * 1.75 && px !== night[i])
            flame++
          if (x > 168 && x < 226 && blue > 90 && px === night[i]) glare++
        }
        if (flame < 8 || glare || sprite < 24) throw Error(JSON.stringify({ flame, glare, sprite }))
      }
      return results
    }, place)
    for (const photo of photos) {
      const { label, tick, changed, a, b } = photo
      console.log(place, label, tick, changed)
      // oxlint-disable-next-line no-await-in-loop
      await Promise.all(
        [a, b].map((png, i) =>
          writeFile(
            info.outputPath(label + '-' + (i ? 'load' : 'play') + '.png'),
            Buffer.from(png, 'base64'),
          ),
        ),
      )
    }
    expect(photos).toHaveLength(4)
    for (const photo of photos) expect(photo.changed, photo.label).toBe(0)
  })
