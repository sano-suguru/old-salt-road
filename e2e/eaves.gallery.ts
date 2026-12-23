import { test } from './turn'
import { writeFile } from 'node:fs/promises'
import { expect } from '@playwright/test'

test('屋根を退けた室内・軒下・路地の雨樋と落水', async ({ page }, info) => {
  await page.goto('/e2e/frames.ts')
  const captures = await page.evaluate(async () => {
    const { generate } = await import('../src/world/land.ts')
    const { start } = await import('../tests/journey.ts')
    const { actions } = await import('../src/game/life.ts')
    const { reach } = await import('../src/ui/interact.ts')
    const { blocked } = await import('../src/world/space.ts')
    const { createScene } = await import('../src/view/scene.ts')
    const { readPixels } = await import('./frames.ts')
    const g = start(generate(518), 518, '従士')
    const canvas = document.createElement('canvas')
    canvas.width = 640
    canvas.height = 360
    const gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true })!
    const draw = createScene(gl)
    const photos: { name: string; png: string; cover?: number }[] = []
    for (const b of g.props.filter((v) => v.name.endsWith('雨樋'))) {
      const church = b.id === 'D-gutter'
      const id = church ? 'church' : b.name === '雨樋' ? 'dock' : 'gate'
      function take(name: string, x: number, y: number, angle = 30, k = 16, check = false) {
        Object.assign(g.player, { x: b.x + x, y: b.y + y })
        if (blocked(g, g.player)) throw Error('通れない ' + id + name)
        g.weather = check ? '晴れ' : '雨'
        const camera = {
          x: g.player.x,
          y: g.player.y,
          angle,
          k,
          alpha: 0,
          reveal: true,
          low: false,
        }
        draw(g, camera)
        const shot = { name: id + '-' + name, png: canvas.toDataURL().split(',')[1]! }
        if (!check) {
          photos.push(shot)
          return
        }
        const before = readPixels(gl, 640, 360)
        const hp = b.hp
        b.hp = 0
        draw(g, camera)
        b.hp = hp
        const after = readPixels(gl, 640, 360)
        let cover = 0
        for (let u = -4; u <= 4; u++)
          for (let v = 13; v <= 22; v++) {
            const i = 320 + u + (179 + v) * 640
            if (before[i] !== after[i]) cover++
          }
        photos.push({ ...shot, cover })
      }
      g.noises = []
      g.tick = 70
      if (church) {
        take('entry', -2, -1.5)
        take('table', -2, -1.5, 120)
        take('inside', 0.5, -2.5, 210)
        take('hall', -2, -1.5, 300)
      }
      take('neck', church ? 0.5 : 2.1, church ? -2.5 : -2, 30, 20, true)
      take('post', -0.7, -1, 30, 20, true)
      take('outside', 0, 1, 30, 24)
      take('lever', 1, 1, 210, 24)
      if (!reach(g).includes(b)) throw Error('届かない ' + id)
      actions(g, b)[0]!.start()
      const hit = g.noises.find((n) => n.name === '落水')
      if (!hit || hit.x !== b.x + 3 || hit.y !== b.y) throw Error('落水位置 ' + id)
      g.tick += 5
      take('open', 0, 1, 30, 24)
      take('behind', 0, 1, 210, 20)
      take('pulled', 1, 1, 210, 24)
      take('channel', church ? 0.5 : 2.1, church ? -2.5 : -2)
      if (church) take('return', -2, -1.5)
    }
    return photos
  })
  await Promise.all(
    captures.map(({ name, png, cover }) => {
      // 屋外で樋の下に入ったときの輪郭は、梢や塔の試験で確かめる。
      if (cover !== undefined && name.startsWith('church')) expect(cover, name).toBe(0)
      return writeFile(info.outputPath(name + '.png'), Buffer.from(png, 'base64'))
    }),
  )
  expect(captures.filter((p) => p.cover !== undefined)).toHaveLength(6)
})

test('軽量表示で戸口の雨樋を引き、回り込んだ視点で戻す', async ({ page }, info) => {
  const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click()
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.addInitScript(() =>
    localStorage.setItem('road-settings', JSON.stringify({ low: true })),
  )
  await page.clock.install()
  await page.goto('/')
  await click('世界を選ぶ')
  await click('新しい世界を作る')
  await page.getByLabel('シード').fill('518')
  await click('従士')
  await click('アルブルック村へ')
  await expect(page.locator('#place')).toHaveText('アルブルック村', { timeout: 60000 })
  await page.clock.pauseAt(new Date((await page.evaluate(() => Date.now())) + 60000))
  await page.evaluate(() => {
    const g = window.road
    const b = g.props.find((part) => part.name === '教会の雨樋')!
    Object.assign(g.player, { x: b.x, y: b.y + 1 })
    g.weather = '雨'
  })
  const shot = async (name: string) => {
    await page.clock.fastForward(135)
    await page.screenshot({ path: info.outputPath(name + '.png') })
    return page.evaluate(() => {
      const g = window.road
      const b = g.props.find((part) => part.name === '教会の雨樋')!
      const n = g.noises.findLast((noise) => noise.name === '落水' && noise.y === b.y)
      return { open: !!b.open, offset: n && n.x - b.x }
    })
  }
  await shot('approach')
  await expect(page.locator('#prompt')).toContainText('教会の雨樋')
  await page.keyboard.press('e')
  await click('鎖を引いて路地へ流す')
  expect(await shot('pull')).toEqual({ open: true, offset: 3 })
  await page.keyboard.press('q')
  await page.keyboard.press('q')
  await shot('reverse')
  await expect(page.locator('#prompt')).toContainText('教会の雨樋')
  await page.keyboard.press('e')
  await click('樋を戻す')
  expect(await shot('reset')).toEqual({ open: false, offset: 0 })
})
