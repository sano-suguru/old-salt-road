import { expect } from '@playwright/test'
import { test } from './turn'
test('近くの敵の断面を別スレッドで彫り、現れた時の描画を止めない', async ({ page }) => {
  await page.goto('/src/view/scene.ts')
  const result = await page.evaluate(async () => {
    const files = {
      land: '/src/world/land.ts',
      sim: '/src/game/simulation.ts',
      shop: '/src/view/workshop.ts',
      goods: '/src/view/carvings.ts',
      figures: '/src/view/figures.ts',
      paint: '/src/view/paint.ts',
    }
    const { generate }: typeof import('../src/world/land') = await import(files.land)
    const { start }: typeof import('../src/game/simulation') = await import(files.sim)
    const { workshop }: typeof import('../src/view/workshop') = await import(files.shop)
    const { harvest }: typeof import('../src/view/carvings') = await import(files.goods)
    const { figure }: typeof import('../src/view/figures') = await import(files.figures)
    const { Paint }: typeof import('../src/view/paint') = await import(files.paint)
    const g = start(generate(518), 518, '従士')
    const p = new Paint()
    const show = (name: string) => {
      const a = g.actors.find((b) => b.name === name)!
      p.start({ x: a.x, y: a.y, k: 32, angle: 30, alpha: 0, low: false }, 0)
      const late = harvest(() => figure(p, g, { ...a, hp: 1 }, true)).length
      return { late, models: p.volumes.count }
    }
    // 先に彫らなければ、描画の中で彫る。
    const cold = show('トロール')
    const drake = g.actors.find((a) => a.name === 'ワイバーン')!
    Object.assign(g.player, { x: drake.x + 30, y: drake.y })
    const near = g.actors.filter((a) => Math.hypot(a.x - g.player.x, a.y - g.player.y) < 45).length
    let left = near
    const done = new Promise<void>((resolve) => {
      window.Worker = class extends Worker {
        constructor(url: string | URL, options?: WorkerOptions) {
          super(url, options)
          this.addEventListener('message', () => {
            if (!--left) resolve()
          })
        }
      }
    })
    workshop()(g)
    await done
    return { cold, warm: show('ワイバーン') }
  })
  expect(result.cold.late).toBeGreaterThan(5)
  expect(result.warm.late).toBe(0)
  expect(result.warm.models).toBeGreaterThan(5)
})
