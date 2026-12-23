import { expect } from '@playwright/test'
import { writeFile } from 'node:fs/promises'
import { test } from './turn'

test('壊れた盾と短弓、振りかぶり中に持ち替えた大剣', async ({ page }, info) => {
  await page.goto('/e2e/hazards.ts')
  const frames = await page.evaluate(async () => {
    const { createScene } = await import('../src/view/scene.ts')
    const { room, foe, input, spawn } = await import('../tests/ranks.ts')
    const { step } = await import('../src/game/simulation.ts')
    const { defend } = await import('../src/game/strikes.ts')
    const { stack } = await import('../src/game/catalog.ts')
    const { kit } = await import('../tests/journey.ts')
    const { missile } = await import('../src/view/aim.ts')
    const canvas = document.createElement('canvas')
    canvas.width = 640
    canvas.height = 360
    const gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true })!
    const draw = createScene(gl)
    const images: { name: string; aiming: boolean; image: string }[] = []
    const g = room(),
      p = g.player
    const save = (name: string) => {
      draw(g, { ...spawn, k: 24, angle: 30, low: false, alpha: 0, reveal: true, aim: input.aim })
      images.push({ name, aiming: !!missile(p), image: canvas.toDataURL().split(',')[1]! })
    }
    const cover = { ...stack('wood', 'shield'), slot: 'off' as const, wear: 1 }
    p.items = [{ ...stack('blade', 'sword'), slot: 'hand' }, cover]
    const hold = { ...input, guard: true }
    step(g, hold)
    save('last')
    defend(g, foe('enemy', '歩く死者', 1), 16)
    for (let i = 0; i < 8; i++) step(g, hold)
    save('shattered')
    p.items = kit('弓兵')
    p.job = '弓兵'
    const bow = p.items.find((s) => s.item === 'bow')!
    bow.wear = 1
    for (let i = 0; i < 17; i++) step(g, hold)
    save('arrow')
    step(g, { ...hold, attack: true })
    for (let i = 0; i < 31; i++) step(g, hold)
    save('broken')
    const { swap } = await import('../src/game/inventory.ts')
    p.items = [
      { ...stack('axe', 'poleaxe'), slot: 'hand' },
      { ...stack('other', 'greatsword'), slot: 'back' },
    ]
    step(g, { ...input, attack: true })
    for (let i = 0; i < 12; i++) step(g, input)
    save('windup')
    swap(g)
    if (!p.items.some((s) => s.item === 'greatsword' && s.slot === 'hand'))
      throw Error('交換できない')
    save('swapped')
    return images
  })
  await Promise.all(
    frames.map((entry) =>
      writeFile(info.outputPath(entry.name + '.png'), Buffer.from(entry.image, 'base64')),
    ),
  )
  expect(frames.map((img) => img.aiming)).toEqual([false, false, true, false, false, false])
})
