import { writeFile } from 'node:fs/promises'
import { expect } from '@playwright/test'
import { test } from './turn'

for (const [single, title] of [
  [true, '06・20　実の付いた枝と採った後の木、東側に立った従士の頭を四方位で比べる'],
  [false, '20・26B　六地域の果樹の間に立ち、四方から上半身の重なりを検査する'],
] as const)
  test(title, async ({ page }, info) => {
    await page.goto('/e2e/frames.ts')
    const views = await page.evaluate(async (one) => {
      const { valley518 } = await import('../tests/valleyFixture.ts')
      const { start } = await import('../src/game/simulation.ts')
      const { compose } = await import('../src/view/scene.ts')
      const { pipeline } = await import('../src/view/batch.ts')
      const { readPixels } = await import('./frames.ts')
      const { blocked } = await import('../src/world/space.ts')
      const canvas = document.createElement('canvas')
      canvas.width = 640
      canvas.height = 360
      const gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true })!
      const paint = pipeline(gl)
      const game = start(valley518(), 518, '従士')
      const shots = []
      let omit = false
      // 足場とカメラは同じまま、従士を除いた画面を取る。
      const draw = compose((...args) => {
        if (omit) {
          const batch = args[0]
          args[1] = batch.count = args[8]!
          batch.player.count = 0
          if (batch.planes) batch.planes.count = batch.planes.held
          args[8] = args[9] = 0
        }
        paint(...args)
      })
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
        for (const angle of [30, 120, 210, 300])
          for (const k of one ? [16, 12, 24] : [16]) {
            const render = (empty = false) => {
              omit = empty
              draw(game, { x, y, k, angle, alpha: 0, low: false })
              return readPixels(gl, 640, 360)
            }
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
            let body = 0,
              hidden = 0,
              face = 0,
              covered = 0,
              red = 0
            // 内部画面の原点は左下。植え替えで周りの影も変わるため、各配置で本人の有無の差分を取る。
            for (let v = 180 - 2 * k; v < 180 + 6 * k; v++)
              for (let u = 320 - 4 * k; u < 320 + 4 * k; u++) {
                const i = v * 640 + u,
                  c = near[i]!
                if (c !== bare[i] && (c & 255) > 140 && (c & 255) > ((c >> 8) & 255) * 1.65) red++
                const dy = v - 179.5
                if (
                  Math.abs(u - 319.5) > k * 0.43 ||
                  dy < k * 0.38 ||
                  dy > k * 1.8 ||
                  free[i] === ground[i]
                )
                  continue
                const masked = c === alone[i] || (c & 0xffffff) === 0x85d4ff
                body++
                if (masked) hidden++
                if (dy < k * 1.11) continue
                face++
                if (masked) covered++
              }
            shots.push({ id, angle, k, body, hidden, face, covered, red, png })
          }
      }
      return shots
    }, single)
    console.table(
      views.map(({ id, angle, k, body, hidden, face, covered, red }) => ({
        id,
        angle,
        k,
        body,
        hidden,
        face,
        covered,
        red,
      })),
    )
    await Promise.all(
      views.map(({ id, k, angle, png }) =>
        writeFile(
          info.outputPath((single ? k + '-' : id) + angle + '.png'),
          Buffer.from(png, 'base64'),
        ),
      ),
    )
    expect(views).toHaveLength(single ? 12 : 24)
    for (const { id, k, angle, body, hidden, face, covered, red } of views) {
      const key = id + ' ' + angle + '°・' + k + ' px/m'
      if (single) expect(red, key).toBeGreaterThanOrEqual(6)
      expect(face, key).toBeGreaterThan(24)
      expect(body, key).toBeGreaterThan(face)
      expect(covered, key).toBeLessThanOrEqual(face * 0.05)
      expect(hidden, key).toBeLessThanOrEqual(body * 0.05)
    }
  })
