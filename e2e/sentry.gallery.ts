import { expect } from '@playwright/test'
import { writeFile } from 'node:fs/promises'
import { test } from './turn'

test('門の内側を往復し、門外で追撃をやめる。庇の柱で戻りが延びる', async ({ page }, info) => {
  await page.goto('/e2e/hazards.ts')
  const result = await page.evaluate(async () => {
    const { createScene } = await import('../src/view/scene.ts')
    const { start, step } = await import('../src/game/simulation.ts')
    const { valley518 } = await import('../tests/valleyFixture.ts')
    const g = start(valley518(), 518, '従士')
    const p = g.player,
      k = g.actors.find((a) => a.name === '黒騎士')!
    const gate = g.props.find((b) => b.kind === 'door' && b.name === '城門')!
    const post = g.props.find((b) => b.id === 'roost-B-yard--1-1')!
    const canvas = document.createElement('canvas')
    canvas.width = 640
    canvas.height = 360
    const gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true })!
    const draw = createScene(gl)
    const input = { attack: false, guard: false, run: false, push: false, x: 0, y: 0, aim: k }
    function advance(n: number, y = 0) {
      for (let i = 0; i < n; i++) step(g, { ...input, y })
    }
    const frames: { key: string; image: string }[] = []
    function capture(key: string, point = k.home) {
      draw(g, { ...point, k: 24, angle: 210, low: false, alpha: 0, reveal: true })
      frames.push({ key, image: canvas.toDataURL().split(',')[1]! })
    }
    Object.assign(p, k.home, { y: k.home.y - 9 })
    advance(60)
    capture('east')
    const east = k.x - k.home.x
    advance(120)
    capture('west')
    const west = k.x - k.home.x
    // 門外から一歩入り、予告中に引き返す。通過と追跡の境だけを調べる。
    gate.open = true
    delete gate.barred
    Object.assign(p, { x: gate.x, y: gate.y + 0.01 })
    advance(5)
    const outside = !!k.combat?.quarry
    advance(1, -1)
    for (let n = 0; n < 120 && !k.windup; n++) advance(1)
    const entered = k.combat?.quarry === p.id
    const windup = k.windup
    capture('warn')
    advance(1, 1)
    advance(30)
    const hp = p.hp,
      normal = k.cooldown
    capture('stopped')
    advance(35)
    // 柱には実在の石庇の足を使い、交戦者だけ近くへ移す。
    Object.assign(k, { x: post.x - 1.6, y: post.y + 0.9 })
    Object.assign(p, { x: k.x + 2, y: k.y })
    for (let n = 0; n < 12 && !k.windup; n++) advance(1)
    const before = k.windup
    capture('column', p)
    advance(30)
    capture('recovery', p)
    return {
      frames,
      east,
      west,
      outside,
      entered,
      windup,
      hp,
      normal,
      before,
      post: k.cooldown,
      damage: hp - p.hp,
    }
  })
  await Promise.all(
    result.frames.map((f) =>
      writeFile(info.outputPath(f.key + '.png'), Buffer.from(f.image, 'base64')),
    ),
  )
  expect(result).toMatchObject({
    outside: false,
    entered: true,
    windup: 30,
    hp: 100,
    normal: 32,
    before: 30,
    post: 60,
    damage: 27,
  })
  expect(result.east).toBeGreaterThan(2.4)
  expect(result.west).toBeLessThan(-2.4)
})
