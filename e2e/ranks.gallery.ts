import { expect } from '@playwright/test'
import { test } from './turn'
import { writeFile } from 'node:fs/promises'

test('戸口と広場の行列、軍馬の向き直り', async ({ page }, info) => {
  await page.goto('/e2e/hazards.ts')
  const images = await page.evaluate(async () => {
    const { createScene } = await import('../src/view/scene.ts')
    const { step } = await import('../src/game/simulation.ts')
    const { sound } = await import('../src/game/model.ts')
    const canvas = document.createElement('canvas')
    canvas.width = 640
    canvas.height = 360
    const gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true })!
    const draw = createScene(gl)
    const { spawn, input, foe, room, line } = await import('../tests/ranks.ts')
    function capture(g: ReturnType<typeof room>, key: string, angle = 30) {
      draw(g, { x: spawn.x + 2, y: spawn.y, k: 24, angle, low: false, alpha: 0, reveal: true })
      return {
        key,
        image: canvas.toDataURL().split(',')[1]!,
        hp: g.player.hp,
        positions: g.actors.map((a) => [a.x, a.y, a.windup, a.cooldown, a.angle]),
      }
    }
    const frames = []
    for (const kind of ['walk', 'mix', 'door']) {
      const g = line(kind === 'door')
      if (kind === 'walk') g.actors[1]!.name = '歩く死者'
      for (let j = 1; j <= 162; j++) {
        step(g, input)
        if (j === 139) frames.push(capture(g, kind + j))
        if (j === 162 && kind !== 'walk')
          for (const angle of [120, 300]) frames.push(capture(g, kind + j + '-' + angle, angle))
      }
    }
    const horse = foe('m2', '首のない軍馬', 6)
    const g = room(horse)
    for (let j = 1; j <= 14; j++) step(g, input)
    sound(g, { ...spawn, x: horse.x, y: horse.y + 2 }, '着弾', 5)
    step(g, input)
    frames.push(capture(g, 'heard'))
    for (let j = 0; j < 6; j++) step(g, input)
    frames.push(capture(g, 'later'))
    const rising = foe('a', '歩く死者', 2)
    rising.combat = { prone: true }
    const ground = room(rising, foe('b', '歩く死者', 3.1))
    sound(ground, ground.player, '鐘', 32)
    for (let i = 0; i < 21; i++) step(ground, input)
    frames.push(capture(ground, 'rise21', 300))
    return frames
  })
  expect(images).toHaveLength(10)
  for (const { image, ...entry } of images) {
    console.log(JSON.stringify(entry))
    // oxlint-disable-next-line no-await-in-loop
    await writeFile(info.outputPath(entry.key + '.png'), Buffer.from(image, 'base64'))
  }
})
