import { expect, test } from '@playwright/test'
import { startUI, watch } from './play.ts'

test('X で死者を止めると、4秒後にその場所から息が聞こえる', async ({ page }) => {
  const bad = watch(page)
  await startUI(page)
  const walker = await page.evaluate(async (file) => {
    const { spawn }: typeof import('../src/sim/foes/spawn.ts') = await import(file)
    const { game } = window.app.play!,
      { layer, x, y, z } = game.state.hero
    const f = spawn(
      game,
      'walker',
      { layer, x: x + 4, y, z: game.space.stand(layer, x + 4, y, z), turn: Math.PI },
      { mind: 'chase', aware: 1, target: 'hero', seen: { layer, x, y, z, t: game.tick } },
    )
    game.active.push(f)
    return f.id
  }, '/src/sim/foes/spawn.ts')
  await page.keyboard.press('KeyX')
  await page.waitForFunction((id) => {
    const { scene, game } = window.app.play!
    return scene.hearing(game, false).quelled?.has(id)
  }, walker)
  await page.waitForFunction(
    () => {
      const { tick, quell } = window.app.play!.game.state
      return tick >= quell!.t + 120
    },
    undefined,
    { timeout: 60000 },
  )
  const result = await page.evaluate((id) => {
    const { scene, game } = window.app.play!
    return {
      stopped: !!scene.hearing(game, false).quelled?.has(id),
      captions: window.app.sound.captions().map((c) => c.text),
    }
  }, walker)
  expect(result.stopped).toBe(false)
  expect(result.captions).toContain('かすれた息')
  expect(bad).toEqual([])
})
