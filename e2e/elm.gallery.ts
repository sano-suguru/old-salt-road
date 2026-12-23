import { writeFile } from 'node:fs/promises'
import { expect } from '@playwright/test'
import { test } from './turn'

test('農家の中までかかる楡の梢と、幹のそばから振り返る従士', async ({ page }, info) => {
  test.slow()
  await page.goto('/e2e/frames.ts')
  const result = await page.evaluate(async () => {
    const { valley518 } = await import('../tests/valleyFixture.ts')
    const { start } = await import('../src/game/simulation.ts')
    const { actions } = await import('../src/game/life.ts')
    const { blocked } = await import('../src/world/space.ts')
    const { surveyor, overlap } = await import('./visibility.ts')
    const canvas = document.createElement('canvas')
    canvas.width = 640
    canvas.height = 360
    const gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true })!
    const draw = surveyor(gl)
    const g = start(valley518(), 518, '従士')
    const elm = g.props.find((t) => t.kind === 'tree' && t.x === 517.5 && t.y === 1498)!
    const bed = g.props.find((t) => t.id === 'D-h0-33')!
    const hp = elm.hp
    const shots: { name: string; png: string }[] = []
    const tally: ({ label: string } & ReturnType<typeof overlap>)[] = []
    function visit(
      label: string,
      x: number,
      y: number,
      angle: number,
      k: number,
      low = false,
      rest = false,
    ) {
      if (blocked(g, { x, y, floor: 0 })) throw Error('足場 ' + label)
      Object.assign(g.player, { x, y })
      if (rest) actions(g, bed)[0]!.start()
      if (rest && g.player.restBed !== bed.id) throw Error('就寝 ' + g.notice)
      const photo = (empty = false) =>
        draw(g, { x, y, k, angle, alpha: 0, reveal: true, low }, empty)
      const near = photo()
      shots.push({ name: label, png: canvas.toDataURL().split(',')[1]! })
      const alone = photo(true)
      elm.hp = 0
      const free = photo(),
        ground = photo(true)
      elm.hp = hp
      const count = overlap(k, near, alone, free, ground)
      // 寝台の位置は画面中央から外れる。立ち姿用の範囲ではなく、寝姿の差分全体を見る。
      if (rest) {
        count.body = count.hidden = 0
        for (let i = 0; i < free.length; i++) {
          if (free[i] === ground[i]) continue
          count.body++
          if (near[i] === alone[i]) count.hidden++
        }
      }
      tally.push({ label, ...count })
      if (gl.getError() !== gl.NO_ERROR) throw Error(label)
    }
    for (const k of [20, 24, 32]) visit('room-' + k, 511.52, 1500.31, 120, k)
    visit('low', 511.52, 1500.31, 120, 24, true)
    for (const angle of [30, 120, 210, 300]) {
      const a = (angle * Math.PI) / 180
      visit('near-' + angle, elm.x - Math.sin(a) * 0.8, elm.y - Math.cos(a) * 0.8, angle, 24)
    }
    visit('sleep', 511.52, 1500.31, 120, 24, false, true)
    return { tally, shots }
  })
  console.table(result.tally)
  await Promise.all(
    result.shots.map(({ name, png }) =>
      writeFile(info.outputPath(name + '.png'), Buffer.from(png, 'base64')),
    ),
  )
  for (const { label, body, face, hidden, covered } of result.tally) {
    if (label === 'sleep') expect(body, label).toBeGreaterThan(240)
    else expect(face, label).toBeGreaterThan(24)
    expect(body, label).toBeGreaterThan(face)
    if (label.startsWith('room') || label === 'low') {
      expect(hidden, label).toBe(0)
      continue
    }
    // 梢の裏では網目の輪郭が残る。寝姿は木の陰に入るため、上掛けの分だけを見る。
    if (label === 'sleep') continue
    expect(covered, label).toBeLessThanOrEqual(face * 0.6)
    expect(hidden, label).toBeLessThanOrEqual(body * 0.6)
  }
})
