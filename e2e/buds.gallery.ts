import { writeFile } from 'node:fs/promises'
import { expect } from '@playwright/test'
import { test } from './turn'

for (const [single, title] of [
  [true, '実の付いた枝と採った後の木、東側に立った従士の頭を四方位で比べる'],
  [false, '六地域の果樹の間に立ち、四方から輪郭で位置が分かる'],
] as const)
  test(title, async ({ page }, info) => {
    await page.goto('/e2e/frames.ts')
    const views = await page.evaluate(async (one) => {
      const { valley518 } = await import('../tests/valleyFixture.ts')
      const { start } = await import('../src/game/simulation.ts')
      const { surveyor, overlap } = await import('./visibility.ts')
      const { blocked } = await import('../src/world/space.ts')
      const canvas = document.createElement('canvas')
      canvas.width = 640
      canvas.height = 360
      const gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true })!
      const draw = surveyor(gl)
      const game = start(valley518(), 518, '従士')
      const shots = []
      for (const id of one ? 'D' : 'ABCDEF') {
        const trees = one
          ? [game.props.find((b) => b.id === 'D-town-9')!]
          : game.props.filter((b) => b.id.startsWith(id + '-town-') && b.kind === 'apple').slice(2)
        const hp = trees.map((b) => b.hp)
        const center = trees.reduce((s, b) => s + b.x, 0) / trees.length
        const y = one ? 1591.7078184725485 : trees.reduce((s, b) => s + b.y, 0) / trees.length
        const x = one
          ? 502.04313269373307
          : [0, 0.75, -0.75, 1.5, -1.5, 2.25, -2.25, 3, -3]
              .map((dx) => center + dx)
              .find((cx) => !blocked(game, { x: cx, y, floor: 0 }))!
        if (!Number.isFinite(x) || blocked(game, { x, y, floor: 0 }))
          throw Error('足場がない ' + id)
        Object.assign(game.player, { x, y, angle: one ? 0 : -Math.PI / 6 })
        const qualities = one
          ? ([
              [20, false],
              [24, false],
              [32, false],
              [20, true],
            ] as const)
          : ([[20, false]] as const)
        for (const angle of [30, 120, 210, 300])
          for (const [k, low] of qualities) {
            const render = (empty = false) =>
              draw(game, { x, y, k, angle, alpha: 0, reveal: true, low }, empty)
            const near = render()
            const png = canvas.toDataURL().split(',')[1]!
            const alone = render(true)
            if (one) trees[0]!.ready = game.time + 86400
            const bare = one ? render() : near
            delete trees[0]!.ready
            for (const t of trees) t.hp = 0
            const free = render(),
              ground = render(true)
            for (const [i, t] of trees.entries()) t.hp = hp[i]!
            let red = 0
            for (let v = 180 - 2 * k; v < 180 + 6 * k; v++)
              for (let u = 320 - 4 * k; u < 320 + 4 * k; u++) {
                const i = v * 640 + u,
                  c = near[i]!
                if (c !== bare[i] && (c & 255) > ((c >> 8) & 255) * 1.4) red++
              }
            shots.push({ id, angle, k, low, ...overlap(k, near, alone, free, ground), red, png })
          }
      }
      return shots
    }, single)
    console.table(
      views.map(({ id, angle, k, low, body, hidden, face, covered, red }) => ({
        id,
        angle,
        k,
        low,
        body,
        hidden,
        face,
        covered,
        red,
      })),
    )
    await Promise.all(
      views.map(({ id, k, low, angle, png }) =>
        writeFile(
          info.outputPath((single ? (low ? 'light-' : '') + k + '-' : id) + angle + '.png'),
          Buffer.from(png, 'base64'),
        ),
      ),
    )
    expect(views).toHaveLength(single ? 16 : 24)
    for (const { id, k, low, angle, body, hidden, face, covered, red } of views) {
      const key = (low ? '軽量 ' : '') + id + ' ' + angle + '°・' + k + ' px/m'
      if (single) expect(red, key).toBeGreaterThanOrEqual(6)
      expect(face, key).toBeGreaterThan(24)
      expect(body, key).toBeGreaterThan(face)
      // 枝の裏でも、網目の輪郭が半分の画素に残る。
      expect(covered, key).toBeLessThanOrEqual(face * 0.6)
      expect(hidden, key).toBeLessThanOrEqual(body * 0.6)
    }
  })
