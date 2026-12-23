import { writeFile } from 'node:fs/promises'
import { expect } from '@playwright/test'
import { test } from './turn'

for (const lightMode of [false, true])
  test(
    '雨天の教会で敵150体と着弾した矢の描画結果を比較し、再構築の回数を検証する　' +
      (lightMode ? '軽量' : '通常'),
    async ({ page }, info) => {
      await page.goto('/e2e/frames.ts')
      const data = await page.evaluate(
        async ({ low, prior }) => {
          const { valley518 } = await import('../tests/valleyFixture.ts')
          const { start, step } = await import('../src/game/simulation.ts')
          const { crowd, advance } = await import('./crowds.ts')
          const { addProp } = await import('../src/world/space.ts')
          const { stack } = await import('../src/game/catalog.ts')
          const { pos, uid } = await import('../src/game/model.ts')
          const { Motion } = await import('../src/view/motion.ts')
          const { readPixels } = await import('./frames.ts')
          const { pipeline } = await import('../src/view/batch.ts')
          const { compose } = await import('../src/view/scene.ts')
          const path = '/coverage/line/scene.ts'
          const previous: typeof compose = prior
            ? (await import(/* @vite-ignore */ path)).compose
            : compose
          const g = start(valley518(), 518, '従士')
          const scene = crowd(g, 'siege')
          g.weather = '雨'
          g.time = 21 * 3600
          const motion = new Motion()
          function next(guard: boolean) {
            motion.capture(g)
            advance(scene)
            step(g, {
              x: 0,
              y: 0,
              aim: { ...pos(g.player), x: g.player.x + 1 },
              attack: false,
              guard,
              push: false,
              run: false,
            })
          }
          for (let i = 0; i < 48; i++) next(false)
          const c = {
            ...pos(g.player),
            k: low ? 12 : 16,
            angle: low ? 210 : 30,
            alpha: 0.5,
            low,
            motion,
          }
          function screen(make: typeof compose, fresh: boolean) {
            const canvas = document.createElement('canvas')
            canvas.width = 640
            canvas.height = 360
            const gl = canvas.getContext('webgl2', {
              antialias: false,
              preserveDrawingBuffer: true,
            })!
            const draw = pipeline(gl)
            let builds = 0,
              faces = 0,
              lights = 0,
              people = 0
            const view = () =>
              make((...args) => {
                const [batch, , , , , lamps, , bg] = args
                if (bg) {
                  builds++
                  faces += bg.count
                }
                people = batch.people.count + batch.distant.count
                lights = lamps.filter((v, i) => i % 4 === 3 && v !== 0).length
                draw(...args)
              })
            const frame = view()
            return {
              show() {
                if (fresh) view()(g, c)
                else frame(g, c)
                return readPixels(gl, 640, 360)
              },
              summary() {
                return { builds, faces, people, lights }
              },
              image() {
                return canvas.toDataURL().split(',')[1]!
              },
            }
          }
          const same = screen(compose, false)
          const base = screen(previous, !prior)
          const images = []
          let pixels = 0
          for (const stage of ['接近', '矢', '構え']) {
            if (stage === '矢')
              addProp(g, {
                ...pos(g.player),
                x: g.player.x - 0.82,
                id: uid(g),
                kind: 'bag',
                name: '矢',
                items: [stack(uid(g), 'arrow')],
                w: 0.2,
                h: 0.2,
                hp: 1,
              })
            if (stage === '構え') next(true)
            const a = base.show(),
              b = same.show()
            const at = a.findIndex((v, i) => b[i] !== v)
            if (at !== -1) throw Error([stage, at % 640, 359 - Math.floor(at / 640)].join(' '))
            pixels += a.length
            if (stage === '矢') images.push(base.image(), same.image())
          }
          return { before: base.summary(), after: same.summary(), pixels, images }
        },
        { low: lightMode, prior: process.env.OSR_DRAWLINE === '1' },
      )
      await Promise.all(
        data.images.map((img, i) =>
          writeFile(info.outputPath((i ? 'after' : 'before') + '.png'), Buffer.from(img, 'base64')),
        ),
      )
      console.log(data.before, data.after, data.pixels)
      expect(data.after.people).toBeGreaterThan(100)
      expect(data.after.builds).toBeLessThan(data.before.builds)
      expect(data.after.lights).toBe(lightMode ? 3 : 6)
    },
  )
