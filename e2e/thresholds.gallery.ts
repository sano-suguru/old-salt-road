import { expect } from '@playwright/test'
import { test, seasoned, swing } from './turn'
import type { Pair } from './frames'
import { writeFile } from 'node:fs/promises'

declare global {
  interface Window {
    saveEntrance: (pairs: Pair[]) => Promise<void>
  }
}

test('貯炭庫、地下牢、坑道、水門への八つの入口を踏んで戻る', async ({ page, turn }, info) => {
  await page.goto('/e2e/frames.ts')
  let count = 0
  const save = async (pairs: Pair[]) => {
    await Promise.all(
      pairs.flatMap(({ name, inner, outer }) => [
        writeFile(info.outputPath(name + '.png'), Buffer.from(inner, 'base64')),
        writeFile(info.outputPath(name + '-out.png'), Buffer.from(outer, 'base64')),
      ]),
    )
    count += pairs.length
    if (count < (process.env.OSR_QUICK ? 32 : 128)) await turn()
  }
  await page.exposeFunction('saveEntrance', save)
  const result = await page.evaluate(async (quick) => {
    const { valley518 } = await import('../tests/valleyFixture.ts')
    const { start, step } = await import('../tests/journey.ts')
    const { blocked } = await import('../src/world/space.ts')
    const { pos, distance } = await import('../src/game/model.ts')
    const { reach, choices } = await import('../src/ui/interact.ts')
    const { compose } = await import('../src/view/scene.ts')
    const { pipeline } = await import('../src/view/pipeline.ts')
    const { monitor, album } = await import('./frames.ts')
    const canvas = document.createElement('canvas')
    canvas.width = 1280
    canvas.height = 720
    const gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true })!
    const lens = monitor(gl),
      draw = compose(pipeline(gl))
    const original = valley518()
    const pairs = album()
    const log = []
    for (const area of ['A', 'B', 'C', 'F'])
      for (const end of [4, 6]) {
        const g = start(structuredClone(original), 518, '工兵')
        const p = g.player
        const stairs = g.props.find((b) => b.id === area + '-cellar-' + end)!
        const label = area + end
        const focus = pos(stairs)
        const near =
          area === 'B' && end === 4
            ? { x: 0, y: -1 }
            : area === 'B' && end === 6
              ? { x: -1, y: 0 }
              : area === 'C' && end === 4
                ? { x: 0, y: -1 }
                : { x: 0, y: 1 }
        Object.assign(p, {
          x: stairs.x + near.x * 3,
          y: stairs.y + near.y * 3,
          angle: Math.atan2(-near.y, -near.x),
        })
        if (blocked(g, p)) throw Error('開始位置 ' + label)
        for (const angle of quick ? [30, 120] : [30, 120, 210, 300]) {
          draw(g, { ...focus, k: 24, angle, alpha: 0, reveal: true, low: false })
          pairs.record(label + '-far-' + angle, gl, lens())
        }
        const path = {
          x: -near.x,
          y: -near.y,
          aim: focus,
          run: false,
          push: false,
          guard: false,
          attack: false,
        }
        // 沼地の口だけは泥に足を取られ、同じ距離に長くかかる。
        for (let i = 0; i < 40 && distance(p, stairs) > 1.35; i++) step(g, path)
        if (distance(p, stairs) > 1.4 || !reach(g).includes(stairs))
          throw Error('手が届かない ' + label + ' ' + JSON.stringify(pos(p)))
        for (const k of quick ? [24] : [24, 16, 12])
          for (const angle of quick ? [30, 210] : [30, 120, 210, 300]) {
            const name = label + '-' + k + '-' + angle
            draw(g, { ...focus, k, angle, alpha: 0, reveal: true, low: k === 20, focus: stairs })
            pairs.record(name, gl, lens())
          }
        // 入口ごとに出力し、次の撮影を待つ間も入口の時刻は固定する。
        // oxlint-disable-next-line no-await-in-loop
        await window.saveEntrance(pairs.pairs.splice(0))
        function travel(stair: typeof stairs) {
          if (!reach(g).includes(stair)) throw Error(stair.name)
          choices(g, stair, () => {})
            .find((a) => a.name === '通り抜ける')!
            .start()
          if (distance(p, stair.to!) > 1.5 || blocked(g, p))
            throw Error(stair.name + ' ' + g.notice)
        }
        travel(stairs)
        const below = g.props.find((b) => b.id === area + '-cellar-' + (end + 1))!
        travel(below)
        log.push([stairs.name, below.name, p.x, p.y, p.floor])
      }
    return log
  }, !!process.env.OSR_QUICK)
  console.log(result)
  expect(result).toHaveLength(8)
  expect(count).toBe(process.env.OSR_QUICK ? 32 : 128)
})

test('門楼で短く戸を開閉し、排水路と堤の戸を一覧から選んで往復する', async ({ page }, info) => {
  const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click()
  const frame = () => page.clock.fastForward(135)
  const shot = (name: string) => page.screenshot({ path: info.outputPath(name + '.png') })
  const place = async (id: string, dx: number, dy: number) => {
    // 三地点間の長距離移動だけを省く。生成した敵や戸、装備は変更しない。
    await page.evaluate(
      ({ key, x, y }) => {
        const g = window.road
        const b = g.props.find((t) => t.id === key)!
        Object.assign(g.player, {
          x: b.x + x,
          y: b.y + y,
          floor: b.floor,
          angle: Math.atan2(-y, -x),
        })
      },
      { key: id, x: dx, y: dy },
    )
    await frame()
  }
  const prompt = () => page.locator('#prompt').textContent()
  const use = async () => {
    await page.keyboard.press('e')
    await click('通り抜ける')
    await frame()
    return page.evaluate(() => window.road.player.floor)
  }
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.clock.install()
  await page.goto('/')
  await click('世界を選ぶ')
  await click('新しい世界を作る')
  await page.getByLabel('シード').fill('518')
  await click('工兵')
  await page.clock.pauseAt(new Date((await page.evaluate(() => Date.now())) + 60000))
  await click('アルブルック村へ')
  await expect(page.locator('#hud')).toBeVisible({ timeout: 60000 })
  await seasoned(page)
  await place('B-h0-0', 0, -0.89)
  await shot('door')
  expect(await prompt()).toContain('門楼の戸を開ける')
  await page.keyboard.press('e')
  await swing(page)
  expect(await prompt()).toContain('門楼の戸を閉める')
  await page.keyboard.press('e')
  await frame()
  expect(await prompt()).toContain('門楼の戸を開ける')
  await page.keyboard.press('f')
  await place('B-cellar-6', -1, 0)
  await shot('channel')
  expect(await prompt()).toContain('地下牢・排水路')
  expect(await use()).toBe(-1)
  expect(await use()).toBe(0)
  await place('F-cellar-4', 0, 0.91)
  await shot('stile')
  expect(await prompt()).toContain('水門の点検廊・堤の扉')
  expect(await use()).toBe(-1)
  await shot('flow')
  expect(await use()).toBe(0)
})
