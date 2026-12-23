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
          const { apart, readPixels } = await import('./frames.ts')
          const { pipeline } = await import('../src/view/pipeline.ts')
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
            k: low ? 20 : 24,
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
              make((frame) => {
                const { batch, background, lampCount } = frame
                if (background) {
                  builds++
                  faces += background.batch.count
                }
                people = batch.volumes.count
                lights = lampCount
                draw(frame)
              })
            const frame = view()
            let now = 0
            return {
              show() {
                // 視界から外れた敵が消え終わるまで、表示の時計だけを進める。
                const paint = fresh ? view() : frame
                for (let i = 0; i < 3; i++) paint(g, { ...c, now: (now += 2) })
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
            // 描き直さない側には、歩いて見た場所の記憶が残る。見えている範囲の絵は同じになる。
            const wrong = a.reduce((n, v, i) => n + Number(apart(v, b[i]!) > 7), 0)
            if (wrong > 200) throw Error(stage + ' ' + wrong)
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
      expect(data.after.lights).toBe(6)
    },
  )
