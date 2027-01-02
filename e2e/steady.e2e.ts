import { expect, test, type Page } from '@playwright/test'
import type { Camera } from '../src/render/screen.ts'
import { start, startUI } from './play.ts'

test.describe.configure({ mode: 'parallel' })

const ready = (page: Page) =>
  page.waitForFunction(
    () => {
      const { stage, play } = window.app,
        { hero } = play!.game.state
      return stage.ready(hero.x, hero.y) && !stage.backdrop.sun.busy
    },
    undefined,
    { timeout: 60000 },
  )

// 主人公を1コマ1 cmほど動かし、画面のずれを引いた後に色が変わった画素の割合（%）を返す。
// 時刻を止めて描くので、草や炎の動きは入らない。主人公の体の周りは除く。
const drift = (page: Page) =>
  page.evaluate(() => {
    const { app } = window
    const play = app.play!,
      { game, scene } = play,
      { hero } = game.state
    // 描画の繰り返しを止め、ここで一コマずつ描く。
    Object.assign(app, { frame: () => {} })
    play.paused = true
    const W = 640,
      H = 360,
      now = performance.now() / 1000,
      tilt = (35 * Math.PI) / 180
    const c = document.createElement('canvas')
    c.width = W
    c.height = H
    const q = c.getContext('2d', { willReadFrequently: true })!
    const origin = (e: Camera) => {
      const ca = Math.cos(e.angle),
        sa = Math.sin(e.angle)
      return {
        x: Math.round((e.x * ca - e.y * sa) * e.k),
        y: Math.round(((e.x * sa + e.y * ca) * Math.sin(tilt) - e.z * Math.cos(tilt)) * e.k),
      }
    }
    const { z } = hero,
      out: number[] = []
    let old: { d: Uint8ClampedArray; x: number; y: number } | undefined
    for (let i = 0; i < 24; i++) {
      hero.x += 0.012
      hero.y += 0.004
      hero.z = z
      scene.tick(game)
      scene.tick(game)
      play.draw(1e-4, now)
      q.drawImage(app.canvas, 0, 0, W, H)
      const next = { d: q.getImageData(0, 0, W, H).data, ...origin(scene.camera) }
      // 黒一色のままでも差分は0になるので、毎コマ絵が出ていることも確かめる。
      const pixels = new Uint32Array(next.d.buffer)
      const colors = new Set<number>()
      for (let j = 0; j < pixels.length && colors.size < 20; j += 97) colors.add(pixels[j]!)
      if (colors.size < 20) throw Error(`背景が見えない: ${i}`)
      if (old && i > 4) {
        let moved = 0,
          all = 0
        for (let y = 24; y < H - 24; y++)
          for (let x = 24; x < W - 24; x++) {
            if (Math.hypot(x - W / 2, y - H / 2) < 70) continue
            const a = (y * W + x) * 4,
              b = ((y + next.y - old.y) * W + x + next.x - old.x) * 4
            let off = 0
            for (let k = 0; k < 3; k++) off += Math.abs(next.d[a + k]! - old.d[b + k]!)
            all++
            if (off > 40) moved++
          }
        out.push((moved / all) * 100)
      }
      old = next
    }
    return out
  })
test('ゆっくり動いても、地面と物の画素がちらつかない', async ({ page }) => {
  await start(page)
  await page.evaluate(() => {
    const g = window.app.play!.game
    g.state.foes = []
    g.active = []
    g.state.weather = { ...g.state.weather, kind: 'clear', until: 1e6, since: 0 }
  })
  // 景色の部品が読み込まれ、塗り終わるまで待つ。
  await ready(page)
  const off = await drift(page)
  expect(off).toHaveLength(19)
  expect(Math.max(...off)).toBeLessThan(0.1)
})

test('壁の裏では家を透かし、家に付いた石段の横では透かさない', async ({ page }) => {
  await startUI(page)
  const stand = (x: number, y: number) =>
    page.evaluate(
      (p) => {
        const { game } = window.app.play!
        game.state.foes = []
        game.active = []
        Object.assign(game.state.hero, { layer: 0, ...p, z: game.space.ground(0, p.x, p.y) })
      },
      { x, y },
    )
  const cleared = () =>
    page.evaluate(() => {
      const s = window.app.stage
      return s.hole > 0.5 && s.hiding.some((o) => o.part === 'sluiceHouse')
    })
  // 沼の水門の小屋。北の壁の裏で部品が読み込まれるのを待ってから、東の石段の横へ移る。
  await stand(801.6, 554.9)
  await expect.poll(cleared, { timeout: 60000 }).toBe(true)
  await stand(805.4, 557.8)
  await expect.poll(cleared, { timeout: 30000 }).toBe(false)
})

test('後から届いた物の影は、同じコマで画面全体にそろう', async ({ page }) => {
  await startUI(page)
  await ready(page)
  const busy = await page.evaluate(() => {
    const { app } = window,
      play = app.play!,
      { hero } = play.game.state,
      { backdrop } = app.stage
    Object.assign(app, { frame: () => {} })
    play.paused = true
    const now = performance.now() / 1000
    // 塗り直しの間隔より後の時刻で描く。
    for (let i = 1; i < 12; i++) play.draw(1e-4, now + i)
    const before = backdrop.busy
    const far = (o: { x: number; y: number }) => Math.hypot(o.x - hero.x, o.y - hero.y),
      it = play.game.site.items.filter((o) => !o.layer).toSorted((a, b) => far(a) - far(b))[0]!
    backdrop.mend(it)
    play.draw(1e-4, now + 20)
    return [before, backdrop.busy]
  })
  expect(busy).toEqual([false, false])
})

test('コマの間隔が長くても、日が動いた影は1コマで画面全体に塗り終わる', async ({ page }) => {
  await startUI(page)
  await ready(page)
  const late = await page.evaluate(() => {
    const { app } = window,
      play = app.play!,
      { backdrop } = app.stage
    Object.assign(app, { frame: () => {} })
    play.paused = true
    play.game.state.time = 12
    const now = performance.now() / 1000
    // 暗転中と同じ経路で背景を毎回描く。前景は前後と日影が替わった直後に合成する。
    for (let i = 1; i < 40; i++) play.draw(1e-4, now + i * 0.25, i > 1)
    // 日を動かしながら描く。塗り残しがあると、影が横の帯で途切れて見える。
    let count = 0,
      changes = 0,
      show = true
    for (let i = 40; i < 90; i++) {
      const [x, y] = backdrop.sun.slant
      play.game.state.time += 0.02
      play.draw(1e-4, now + i * 0.25, !show && i < 89)
      show = x !== backdrop.sun.slant[0] || y !== backdrop.sun.slant[1]
      if (show) changes++
      if (backdrop.busy) count++
    }
    return { count, changes }
  })
  expect(late.changes).toBeGreaterThan(1)
  expect(late.count).toBe(0)
})

test('土手の裏に立っても、手前を掘って見せた地面が暗い穴にならない', async ({ page }) => {
  await start(page)
  await page.evaluate(() => {
    const { game } = window.app.play!,
      p = { x: 1175.5, y: 91.2 }
    game.state.foes = []
    game.active = []
    game.state.time = 12
    game.state.weather = { ...game.state.weather, kind: 'clear', until: 1e6, since: 0 }
    Object.assign(game.state.hero, { layer: 0, ...p, z: game.space.ground(0, p.x, p.y) })
  })
  await page.waitForFunction(
    () => {
      const { stage, play } = window.app,
        { hero } = play!.game.state
      return stage.hole > 0.95 && stage.ready(hero.x, hero.y) && !stage.backdrop.sun.busy
    },
    undefined,
    { timeout: 90000 },
  )
  // 掘って見せている草地の日陰の濃さ。雲の影は入らない。
  const shaded = await page.evaluate(() => {
    const { bare, kit } = window.app.stage.backdrop,
      { gl } = kit,
      wide = 40,
      tall = 12,
      data = new Uint8Array(wide * tall * 4)
    gl.bindFramebuffer(gl.FRAMEBUFFER, bare.shading)
    // 絵の中心は体の中ほどにある。足元から30画素ほど下を読む。
    gl.readPixels(140, 88, wide, tall, gl.RGBA, gl.UNSIGNED_BYTE, data)
    // 下の3ビットが日陰の濃さを表す。
    let sum = 0
    for (let i = 0; i < data.length; i += 4) sum += ((data[i]! - 1) & 7) / 7
    return sum / (wide * tall)
  })
  expect(shaded).toBeLessThan(0.3)
})
