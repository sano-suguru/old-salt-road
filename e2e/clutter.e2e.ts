import { expect, test } from '@playwright/test'
import { screen } from '../src/render/shaders/common.ts'
import { clutter } from '../src/render/shaders/light.ts'

test('輪郭は斑な背景でだけ強まり、主人公の色では変わらない', async ({ page }) => {
  await page.route('**/__clutter', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<!doctype html><body></body>' }),
  )
  await page.goto('/__clutter')
  const levels = await page.evaluate(
    async ({ file, vertex, fragment }) => {
      const { Kit }: typeof import('../src/render/gl.ts') = await import(file)
      const side = 96,
        gl = document.createElement('canvas').getContext('webgl2', { antialias: false })!,
        kit = new Kit(gl),
        p = kit.program('斑', vertex, fragment),
        out = kit.target([kit.plane('cluttered', gl.RGBA8, 1, 1)]),
        dots = new Uint8Array(side * side * 4)
      kit.plane('albedo', gl.RGBA8, side, side)
      gl.uniform3f(p.at('sunColor'), 1, 1, 1)
      gl.uniform1f(p.at('day'), 1)
      gl.uniform3f(p.at('subject'), side / 2, side / 2, 24)
      gl.disable(gl.DITHER)
      gl.viewport(0, 0, 1, 1)
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
      gl.enable(gl.BLEND)
      const level = (light: number, dark: number, hero: number, ease: number) => {
        for (let i = 0; i < side * side; i++) {
          const x = i % side,
            y = Math.floor(i / side),
            self = Math.abs(x - side / 2) < 8 && Math.abs(y - side / 2) < 22,
            tone = self ? hero : ((x >> 2) + (y >> 2)) & 1 ? light : dark
          dots.set([tone, tone, tone, self ? 129 : 1], i * 4)
        }
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, side, side, gl.RGBA, gl.UNSIGNED_BYTE, dots)
        gl.uniform1f(p.at('ease'), ease)
        gl.bindFramebuffer(gl.FRAMEBUFFER, out)
        gl.drawArrays(gl.TRIANGLES, 0, 3)
        const got = new Uint8Array(4)
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, got)
        return got[0]! / 255
      }
      return {
        flat: level(120, 120, 250, 1),
        mottled: level(190, 60, 120, 1),
        // 傷を受けて白く光る間も、暗い服でも、同じ値になる。
        struck: level(190, 60, 255, 1),
        dressed: level(190, 60, 10, 1),
        // 一様な所へ出ても、1コマでは消えない。
        leaving: level(120, 120, 120, 0.1),
        error: gl.getError(),
      }
    },
    { file: '/src/render/gl.ts', vertex: screen, fragment: clutter },
  )
  expect(levels.error).toBe(0)
  expect(levels.flat).toBe(0)
  expect(levels.mottled).toBeGreaterThan(0.9)
  expect(levels.struck).toBe(levels.mottled)
  expect(levels.dressed).toBe(levels.mottled)
  expect(levels.leaving).toBeCloseTo(levels.mottled * 0.9, 1)
})
