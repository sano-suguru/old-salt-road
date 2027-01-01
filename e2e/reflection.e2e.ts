import { expect, test } from '@playwright/test'
import { H, sinB, W } from '../src/render/screen.ts'
import { screen } from '../src/render/shaders/common.ts'
import { highest as heightPass, rows as blockRows, trim } from '../src/render/shaders/post.ts'

test('水面には手前の像を映し、探索の端と画面の外には映さない', async ({ page }) => {
  await page.route('**/__water', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<!doctype html><body></body>' }),
  )
  await page.goto('/__water')
  const result = await page.evaluate(
    async ({ file, vertex, fragment, w, h, sin, highest, rows }) => {
      const { Kit }: typeof import('../src/render/gl.ts') = await import(file)
      const canvas = document.createElement('canvas')
      canvas.width = w
      canvas.height = h
      const gl = canvas.getContext('webgl2', { antialias: false })!,
        kit = new Kit(gl),
        range = kit.program('像の高さ', vertex, highest),
        p = kit.program('反射', vertex, fragment),
        colour = new Uint8Array(w * h * 4),
        surface = new Uint8Array(w * h * 4),
        depth = new Float32Array(w * h).fill(1)
      // 各列の下端が水面。像を赤と青で区別する。奥行きは水面を0として置く。
      const water = (x: number, y: number) => {
        const k = y * w + x
        depth[k] = 0.5
        surface[k * 4 + 3] = 150
        return (i: number, z: number, blue = false) => {
          const at = k + i * w
          depth[at] = 0.5 - z / 16384
          colour[at * 4 + (blue ? 2 : 0)] = 255
        }
      }
      const front = water(0, 0),
        back = water(1, 0),
        cross = water(2, 0)
      // 5行目と6行目がともに候補。奥行きの差が0.02以下なら先を残す。
      front(5, -0.13)
      front(6, -0.05, true)
      back(5, -0.11)
      back(6, -0.1, true)
      // 許容幅の外にある連続する2画素の間を反射線が横切る。
      cross(5, -0.2)
      cross(6, 0.01, true)
      water(3, 0)(111, -1.68)
      water(4, 0)(112, -1.7, true)
      water(5, 0)(1, 0)
      water(6, h - 8)(7, -0.1)
      water(7, h - 2)(1, 0)
      // 区間をまたいで反射線を横切る。次の区間の先頭にだけ青い像が映る。
      const edge = water(8, 0)
      edge(15, -0.15)
      edge(16, -0.32, true)
      // 探索を始める2行目で、反射線からのずれが1.6画素の内側と外側にある。
      water(9, 3)(2, -0.1, true)
      water(10, rows - 1)(2, -0.104)
      // 同じ区間で最も手前の点より、奥の高い点が水に映る。
      const far = water(11, 0)
      far(32, -0.57)
      far(45, -0.68, true)
      gl.disable(gl.DITHER)
      kit.plane('depth', gl.R32F, w, h)
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, h, gl.RED, gl.FLOAT, depth)
      for (const key of ['picture', 'bearing', 'albedo'] as const) {
        kit.plane(key, gl.RGBA8, w, h)
        if (key !== 'albedo')
          gl.texSubImage2D(
            gl.TEXTURE_2D,
            0,
            0,
            0,
            w,
            h,
            gl.RGBA,
            gl.UNSIGNED_BYTE,
            key === 'picture' ? colour : surface,
          )
      }
      const blocks = Math.ceil(h / rows)
      kit.target([kit.plane('highest', gl.R32UI, w, blocks)])
      gl.useProgram(range.p)
      gl.uniform4f(range.at('projection'), 1, 0, 24, 24 * sin)
      gl.viewport(0, 0, w, blocks)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      gl.bindFramebuffer(gl.FRAMEBUFFER, null)
      gl.viewport(0, 0, w, h)
      gl.useProgram(p.p)
      gl.uniform4f(p.at('projection'), 1, 0, 24, 24 * sin)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      const pixels = new Uint8Array(4)
      const read = (x: number, y: number) => {
        gl.readPixels(x, y, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
        return [pixels[0], pixels[1], pixels[2]]
      }
      const rgb = [
        ...Array.from({ length: 6 }, (_, x) => read(x, 0)),
        read(6, h - 8),
        read(7, h - 2),
        read(8, 0),
      ]
      return {
        rgb,
        boundary: [read(9, 3), read(10, rows - 1)],
        high: read(11, 0),
        error: gl.getError(),
      }
    },
    {
      file: '/src/render/gl.ts',
      vertex: screen,
      fragment: trim(false),
      w: W,
      h: H,
      sin: sinB,
      highest: heightPass,
      rows: blockRows,
    },
  )
  const red = [147, 0, 0],
    blue = [0, 0, 184],
    black = [0, 0, 0]
  expect(result.error).toBe(0)
  expect(result.rgb).toEqual([blue, red, blue, red, black, black, red, black, blue])
  expect(result.boundary).toEqual([blue, black])
  expect(result.high).toEqual(blue)
})
