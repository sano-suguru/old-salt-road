import { expect } from '@playwright/test'
import { writeFile } from 'node:fs/promises'
import { test } from './turn'

test('昼の仕事、鐘、籠城、覗き、見送りと火葬、幻を同じ村で見る', async ({ page }, info) => {
  await page.goto('/e2e/hazards.ts')
  const shots = await page.evaluate(async () => {
    const { createScene } = await import('../src/view/scene.ts')
    const { valley518 } = await import('../tests/valleyFixture.ts')
    const { start, step } = await import('../src/game/simulation.ts')
    const { stack } = await import('../src/game/catalog.ts')
    const { toll } = await import('../src/game/habits.ts')
    const { dusk } = await import('../src/game/hours.ts')
    const { actions } = await import('../src/game/life.ts')
    const { inside } = await import('../src/world/space.ts')
    const { distance } = await import('../src/game/model.ts')
    const { foe, spawn } = await import('../tests/ranks.ts')
    const dead = (id: string, name: string, x: number, y: number) =>
      foe(id, name, x - spawn.x, y - spawn.y)
    type World = ReturnType<typeof start>
    const canvas = document.createElement('canvas')
    canvas.width = 640
    canvas.height = 360
    const gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true })!
    const draw = createScene(gl)
    const images: { key: string; image: string }[] = []
    function shoot(g: World, key: string, k = 24, reveal = false) {
      const { x, y } = g.player
      for (let i = 0; i < 8; i++)
        draw(g, { x, y, k, angle: 30, low: false, alpha: 0, reveal, now: g.tick / 30 + i / 30 })
      images.push({ key, image: canvas.toDataURL().split(',')[1]! })
    }
    function pass(g: World, ticks: number, more = {}) {
      const p = g.player
      for (let i = 0; i < ticks; i++)
        step(g, {
          x: 0,
          y: 0,
          run: false,
          attack: false,
          push: false,
          guard: false,
          aim: { x: p.x + Math.cos(p.angle), y: p.y + Math.sin(p.angle), floor: p.floor },
          ...more,
        })
    }
    function village(hour: number) {
      const g = start(valley518(), 518, '従士')
      g.time = hour * 3600
      g.actors = []
      return g
    }
    const g = village(12)
    const well = g.props.find((b) => b.kind === 'well' && distance(b, g.player) < 12)!
    Object.assign(g.player, { x: well.x + 1.5, y: well.y + 6, angle: -Math.PI / 2 })
    g.actors.push(
      ...[2, 3.1, 4.2].map((d, i) => dead('q-' + i, '歩く死者', well.x + d, well.y + 0.4)),
      dead('s-0', '歩く死者', well.x - 4, well.y + 3.4),
      dead('w-0', '元衛兵', well.x + 5, well.y + 3.4),
    )
    pass(g, 90)
    shoot(g, 'chores', 40, true)
    const calm = g.actors.every((a) => !a.search)
    g.time = dusk
    toll(g)
    pass(g, 90)
    shoot(g, 'hush', 40, true)

    const room = g.houses.find((h) => h.id === 'D-h0')!
    function siege(kind: 'hearth' | 'candle') {
      const s = village(23)
      const p = s.player
      Object.assign(p, { x: room.x, y: room.y + 0.6, angle: Math.PI / 2 })
      for (const b of s.props)
        if (b.house === room.id && b.kind === 'hearth') b.fuel = s.time + 9 * 3600
        else if (b.house === room.id && b.kind === 'window') {
          // 板を外した窓から灯りが漏れる。
          delete b.reinforced
          delete b.barred
        }
      if (kind === 'candle')
        s.props.push({
          id: 'vigil-light',
          kind: 'candle',
          name: '弔いの灯',
          x: room.x + 1,
          y: room.y + 0.4,
          floor: 0,
          w: 0.2,
          h: 0.2,
          hp: 1,
          stage: 1,
          fuel: s.time + 9 * 3600,
          items: [],
        })
      s.actors.push(
        ...[-3, -1, 1, 3].map((d, i) =>
          dead('n-' + i, '歩く死者', room.x + d, room.y + room.h / 2 + 7),
        ),
      )
      let entered = -1,
        struck = false
      for (let i = 0; i < 1500 && entered < 0; i++) {
        pass(s, 1)
        if (!struck && s.actors.some((a) => a.windup)) {
          struck = true
          shoot(s, kind + '-siege')
        }
        if (s.actors.some((a) => inside(s, a)?.id === room.id)) entered = i
      }
      pass(s, 20)
      shoot(s, kind + '-late')
      return entered
    }
    const broken = siege('hearth')
    const warded = siege('candle')

    const peeper = village(13)
    const door = peeper.props.find((b) => b.id === 'D-h0-0')!
    Object.assign(peeper.player, { x: door.x, y: door.y + 0.75, angle: -Math.PI / 2 })
    peeper.actors.push(dead('p-0', '歩く死者', room.x, room.y - 1))
    pass(peeper, 30, { peek: true })
    shoot(peeper, 'peek', 32)
    const peeking = peeper.player.peek

    const rites = village(21)
    const p = rites.player
    Object.assign(p, { x: well.x + 2, y: well.y + 6, angle: -Math.PI / 2 })
    const bodies: World['actors'] = [
      dead('c-0', '歩く死者', p.x - 1.1, p.y - 0.8),
      dead('c-1', '歩く死者', p.x + 1.2, p.y - 0.8),
    ]
    for (const a of bodies) Object.assign(a, { hp: 0, diedAt: rites.time - 600 })
    rites.actors.push(...bodies)
    p.items.push(stack('logs', 'wood', 2))
    for (const [i, a] of bodies.entries()) {
      const wanted = i ? '焼く' : '見送る'
      const act = actions(rites, a).find((o) => o.name.includes(wanted))
      if (!act) throw Error(wanted + ' ' + JSON.stringify(actions(rites, a).map((o) => o.name)))
      act.start()
      pass(rites, 250)
    }
    shoot(rites, 'rites', 40)

    const haunted = village(23)
    Object.assign(haunted.player, { x: well.x + 2, y: well.y + 6, angle: Math.PI, dread: 95 })
    for (let i = 0; i < 12; i++) {
      pass(haunted, 45)
      haunted.player.dread = 95
      shoot(haunted, 'mind-' + i, 32)
    }
    return {
      images,
      calm,
      broken,
      warded,
      peeking,
      vigil: !!bodies[0]!.vigil,
      pyre: !!bodies[1]!.pyre,
    }
  })
  await Promise.all(
    shots.images.map(({ key, image }) =>
      writeFile(info.outputPath(key + '.png'), Buffer.from(image, 'base64')),
    ),
  )
  const { calm, broken, warded, peeking, vigil, pyre } = shots
  console.log({ calm, broken, warded, peeking, vigil, pyre })
  expect({ calm, peeking, vigil, pyre }).toEqual({
    calm: true,
    peeking: 'D-h0-0',
    vigil: true,
    pyre: true,
  })
  expect(broken).toBeGreaterThan(0)
  expect(warded).toBe(-1)
})
