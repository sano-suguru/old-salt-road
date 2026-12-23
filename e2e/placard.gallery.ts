import { writeFile } from 'node:fs/promises'
import { expect } from '@playwright/test'
import { test } from './turn'

test('浅瀬の札を四方で見つけ、足元で顔を隠さない', async ({ page }, info) => {
  await page.goto('/e2e/frames.ts')
  const shots = await page.evaluate(async () => {
    const { valley518 } = await import('../tests/valleyFixture.ts')
    const { start } = await import('../tests/journey.ts')
    const { blocked } = await import('../src/world/space.ts')
    const { surveyor, overlap } = await import('./visibility.ts')
    const canvas = document.createElement('canvas')
    canvas.width = 640
    canvas.height = 360
    const draw = surveyor(
      canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true })!,
    )
    const g = start(valley518(), 518, '従士')
    const b = g.props.find((t) => t.id === 'F-water-note')!
    const x = b.x,
      y = b.y - 0.7
    Object.assign(g.player, { x, y })
    if (blocked(g, g.player)) throw Error('札に寄れない')
    const pictures = []
    for (const angle of [30, 120, 210, 300])
      for (const k of [20, 24, 32]) {
        const camera = { x, y, k, angle, alpha: 0, reveal: true, low: false }
        const near = draw(g, camera)
        const png = canvas.toDataURL().split(',')[1]!
        const alone = draw(g, camera, true)
        const hp = b.hp
        b.hp = 0
        const free = draw(g, camera),
          ground = draw(g, camera, true)
        b.hp = hp
        const step = { x: b.x - 2, y: b.y - 0.4 }
        Object.assign(g.player, step)
        if (blocked(g, g.player)) throw Error('通路に立てない')
        const far = draw(g, { ...camera, ...step })
        const view = canvas.toDataURL().split(',')[1]!
        b.hp = 0
        const empty = draw(g, { ...camera, ...step })
        b.hp = hp
        Object.assign(g.player, { x, y })
        const area = far.reduce((n, color, i) => n + Number(empty[i] !== color), 0)
        pictures.push({ angle, k, ...overlap(k, near, alone, free, ground), png, view, area })
      }
    return pictures
  })
  console.table(
    shots.map(({ angle, k, body, hidden, face, covered, area }) => ({
      angle,
      k,
      body,
      hidden,
      face,
      covered,
      area,
    })),
  )
  await Promise.all(
    shots.flatMap(({ angle, k, png, view }) => [
      writeFile(info.outputPath(k + '-' + angle + '.png'), Buffer.from(png, 'base64')),
      writeFile(info.outputPath('far-' + k + '-' + angle + '.png'), Buffer.from(view, 'base64')),
    ]),
  )
  expect(shots).toHaveLength(12)
  for (const { face, covered, body, hidden, area, k } of shots) {
    expect(face).toBeGreaterThan(k * k * 0.06)
    expect(covered / face).toBeLessThan(0.02)
    expect(hidden / body).toBeLessThan(0.02)
    expect(area).toBeGreaterThan(k * k * 0.93)
  }
})

test('戸の前で働く住民と札を同時に見つける', async ({ page }, info) => {
  await page.goto('/e2e/frames.ts')
  const shots = await page.evaluate(async () => {
    const { valley518 } = await import('../tests/valleyFixture.ts')
    const { start } = await import('../tests/journey.ts')
    const { blocked } = await import('../src/world/space.ts')
    const { surveyor } = await import('./visibility.ts')
    const canvas = document.createElement('canvas')
    canvas.width = 640
    canvas.height = 360
    const draw = surveyor(
      canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true })!,
    )
    const g = start(valley518(), 518, '工兵')
    const pictures = []
    for (const id of ['A-resident', 'E-resident', 'F-resident']) {
      const b = g.props.find((t) => t.id === id + '-note')!
      const x = b.x + 1.9,
        y = b.y + 0.12
      Object.assign(g.player, { x, y })
      if (blocked(g, g.player)) throw Error('店先に立てない ' + id)
      for (const angle of [30, 120, 210, 300]) {
        const camera = { x, y, k: 24, angle, alpha: 0, reveal: true, low: false }
        const near = draw(g, camera)
        const png = canvas.toDataURL().split(',')[1]!
        const area = () => {
          const empty = draw(g, camera)
          return near.reduce((n, color, i) => n + Number(color !== empty[i]), 0)
        }
        const hp = b.hp
        b.hp = 0
        const sign = area()
        b.hp = hp
        const people = g.actors
        g.actors = people.filter((a) => a.id !== id)
        const owner = area()
        g.actors = people
        pictures.push({ id, angle, sign, owner, png })
      }
    }
    return pictures
  })
  console.table(shots.map(({ id, angle, sign, owner }) => ({ id, angle, sign, owner })))
  await Promise.all(
    shots.map(({ id, angle, png }) =>
      writeFile(info.outputPath(id + '-' + angle + '.png'), Buffer.from(png, 'base64')),
    ),
  )
  expect(shots).toHaveLength(12)
  // 建物の裏へ回った向きでは札も住民も壁に隠れる。戸口の側の二方向では両方が見える。
  for (const id of ['A-resident', 'E-resident', 'F-resident']) {
    const seen = shots.filter((s) => s.id === id && s.owner > 120 && s.sign > 300)
    expect(seen.length, id).toBeGreaterThanOrEqual(2)
  }
})
