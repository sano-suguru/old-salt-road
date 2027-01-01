import { expect, test } from '@playwright/test'
import { cosB, sinB } from '../src/render/screen.ts'
import { lampLimit, rays, screen } from '../src/render/shaders/common.ts'
import { light } from '../src/render/shaders/light.ts'

test('地上で点光源だけを使う時も、水面の色と動きが通常の照明と一致する', async ({ page }) => {
  await page.route('**/__light', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<!doctype html><body></body>' }),
  )
  await page.goto('/__light')
  const result = await page.evaluate(
    async ({ file, vertex, field, dry, rows, columns, sin, cos }) => {
      const { Kit }: typeof import('../src/render/gl.ts') = await import(file)
      const w = 64,
        h = 32,
        canvas = document.createElement('canvas')
      canvas.width = w
      canvas.height = h
      const gl = canvas.getContext('webgl2', { antialias: false })!,
        kit = new Kit(gl),
        colour = new Uint8Array(w * h * 4),
        surface = new Uint8Array(w * h * 4),
        depth = new Float32Array(w * h)
      // 水位0の海と、高い所にある静かな水。どちらも左端は浅瀬にする。
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          const at = y * w + x,
            z = x < w / 2 ? 0 : 1
          colour.set([44, 62, 73, 1], 4 * at)
          surface.set([(x % (w / 2)) * 6, 0, 0, 150], 4 * at)
          depth[at] = 0.5 - (z + ((h / 2 - y - 0.5) / 24) * cos) / sin / 16384
        }
      for (const name of ['albedo', 'bearing'] as const) {
        kit.plane(name, gl.RGBA8, w, h)
        gl.texSubImage2D(
          gl.TEXTURE_2D,
          0,
          0,
          0,
          w,
          h,
          gl.RGBA,
          gl.UNSIGNED_BYTE,
          name === 'albedo' ? colour : surface,
        )
      }
      kit.plane('depth', gl.R32F, w, h)
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, h, gl.RED, gl.FLOAT, depth)
      kit.plane('reach', gl.R32F, columns, rows)
      gl.texSubImage2D(
        gl.TEXTURE_2D,
        0,
        0,
        0,
        columns,
        rows,
        gl.RED,
        gl.FLOAT,
        new Float32Array(columns * rows).fill(99),
      )
      for (const key of ['memory', 'cluttered', 'moving'] as const) kit.plane(key, gl.RGBA8, 1, 1)
      gl.disable(gl.DITHER)
      const draw = (fragment: string) => {
        const p = kit.program('照明', vertex, fragment)
        gl.uniform4f(p.at('projection'), 1, 0, 24, 24 * sin)
        gl.uniform2f(p.at('extent'), w, h)
        gl.uniform4f(p.at('eye'), 0, 0, 0, 1)
        gl.uniform4f(p.at('gaze'), 1, 0, 0.6, 18)
        gl.uniform4f(p.at('chart'), -32, -32, 64, 0)
        gl.uniform3f(p.at('moveAt'), 999, 999, 1)
        gl.uniform3f(p.at('sunColor'), 1, 1, 1)
        gl.uniform3f(p.at('skyColor'), 0.5, 0.6, 0.7)
        gl.uniform1f(p.at('day'), 1)
        gl.uniform1i(p.at('lampCount'), 1)
        gl.uniform4f(p.at('lamps'), 0, 1, 2, 1)
        gl.uniform4f(p.at('hues'), 1, 0.8, 0.5, 5)
        gl.uniform3f(p.at('storeys'), -3, 3, 0)
        return [2, 3, 2].map((seconds, i) => {
          if (i === 2) gl.uniform1i(p.at('lampCount'), 0)
          gl.uniform3f(p.at('mist'), 0, 0, seconds)
          gl.drawArrays(gl.TRIANGLES, 0, 3)
          const pixels = new Uint8Array(w * h * 4)
          gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
          return new Uint32Array(pixels.buffer)
        })
      }
      const expected = draw(dry),
        actual = draw(field)
      const changed = (index: number, sea: boolean) =>
        actual[0]!.some((v, i) => i % w < w / 2 === sea && v !== actual[index]![i])
      return {
        same: actual.every((pixels, i) => pixels.every((v, j) => v === expected[i]![j])),
        moved: [changed(1, true), changed(1, false)],
        lit: [changed(2, true), changed(2, false)],
        error: gl.getError(),
      }
    },
    {
      file: '/src/render/gl.ts',
      vertex: screen,
      field: light('field'),
      dry: light('dry'),
      rows: lampLimit + 2,
      columns: rays * 4,
      sin: sinB,
      cos: cosB,
    },
  )
  expect(result).toEqual({ same: true, moved: [true, true], lit: [true, true], error: 0 })
})
