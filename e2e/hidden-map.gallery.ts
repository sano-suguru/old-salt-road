import { expect } from '@playwright/test'
import { test } from './turn'

test('村と踊り場の24mを記し、未踏の店と運河は同じ白紙に保つ', async ({ page }, info) => {
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.clock.install()
  await page.goto('/')
  const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click()
  await click('世界を選ぶ')
  await click('新しい世界を作る')
  await page.getByLabel('シード').fill('518')
  await click('アルブルック村へ')
  await expect(page.locator('#place')).toHaveText('アルブルック村', { timeout: 60000 })
  await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 60000)))
  // 互いの印が近景に入らない間隔で、未踏の場所に自分の印を付けておく。
  const shop = await page.evaluate(() => {
    const g = window.road
    const h = g.houses.find((b) => b.id === 'E-h0')!
    const at = { x: h.x, y: h.y, floor: h.floor }
    g.marks.push(at, { x: 1722, y: 1618, floor: 0 }, { x: 1800, y: 1530, floor: 0 })
    // 旧記録の2点の間には12mの未踏の道を残す。
    g.visited.push({ x: 780, y: 1510, floor: 0 }, { x: 840, y: 1510, floor: 0 })
    g.marks.push({ x: 810, y: 1510, floor: 0 })
    return at
  })
  const shot = (name: string) => page.screenshot({ path: info.outputPath(name + '.png') })
  const paper = () =>
    page.evaluate(() => document.querySelector<HTMLCanvasElement>('.map canvas')!.toDataURL())
  // 左下の10mの物差しを、右端の目盛りまで測る。紙面は2倍で刷っている。
  const scale = () =>
    page.evaluate(() => {
      const ctx = document.querySelector<HTMLCanvasElement>('.map canvas')!.getContext('2d')!
      const row = ctx.getImageData(52, 815, 300, 1).data
      let width = 0
      while (width < 300 && row[width * 4]! < 120) width++
      return width / 2
    })
  await page.keyboard.press('m')
  await shot('village')
  // 村から東の車道を横切る。未踏部分では紙の黄み（赤と青の差）が路面より弱い。
  const road = (...offsets: number[]) =>
    page.evaluate((xs) => {
      const ctx = document.querySelector<HTMLCanvasElement>('.map canvas')!.getContext('2d')!
      return xs.map((d) => {
        const rgb = ctx.getImageData(780 + d * 16, 440, 1, 1).data
        return rgb[0]! - rgb[2]! > 80
      })
    }, offsets)
  expect(await road(23.5, 24.5)).toEqual([true, false])
  await click('次の印')
  await expect(page.locator('.map h2')).toContainText('未踏の地')
  await shot('shop')
  const blank = await paper()
  const before = await scale()
  await click('次の印')
  const canal = await paper()
  await click('次の印')
  const field = await paper()
  const fieldScale = await scale()
  expect(blank === field && field === canal, '同じ印を付けた未踏の紙面').toBe(true)
  await click('次の印')
  expect(await road(-6.5, -5.5, 5.5, 6.5)).toEqual([true, false, false, true])
  await page.keyboard.press('Escape')
  // 移動時間だけ省き、次の静止時の目視判定まで進める。
  const visit = async (place: typeof shop) => {
    await page.evaluate((v) => {
      const g = window.road
      Object.assign(g.player, v)
      g.tick += 59 - (g.tick % 60)
    }, place)
    await page.clock.fastForward(135)
    await page.keyboard.press('m')
  }
  await visit(shop)
  await click('次の印')
  const after = await scale()
  await shot('inside')
  expect([before, fieldScale, after]).toEqual([82, 82, 142])
  await page.keyboard.press('Escape')
  const id = 'road-DA-6-rack'
  const rack = await page.evaluate((key) => {
    const b = window.road.props.find((p) => p.id === key)!
    return { x: b.x, y: b.y - 4, floor: b.floor }
  }, id)
  await visit(rack)
  await shot('rack')
  expect(await page.evaluate(() => window.road.discoveries)).toContain(id)
  await page.keyboard.press('Escape')
  await page.evaluate(async () => {
    const { stairs } = await import('../src/game/simulation.ts')
    const g = window.road
    const step = g.props.find((b) => b.id === 'D-tower')!
    Object.assign(g.player, { x: step.x, y: step.y })
    stairs(g, step)
    if (g.player.floor !== -1) throw Error(g.notice)
  })
  await page.keyboard.press('m')
  await shot('crypt')
  // 降りた瞬間も西へ23.5mは白い紙、24.5mは未踏の濃い紙。
  const west = () =>
    page.evaluate(() => {
      const ctx = document.querySelector<HTMLCanvasElement>('.map canvas')!.getContext('2d')!
      return [23.5, 24.5].map((d) => ctx.getImageData(780 - d * 16, 440, 1, 1).data[0]! > 220)
    })
  expect(await west()).toEqual([true, false])
  await click('地上')
  expect(await west()).toEqual([false, false])
  await click('地下')
  expect(await west()).toEqual([true, false])
})
