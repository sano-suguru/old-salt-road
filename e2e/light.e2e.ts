import { expect, test } from '@playwright/test'
import { cosB, sinB } from '../src/render/screen.ts'
import {
  lampLimit,
  mapMetres,
  mapScale,
  mapSide,
  rays,
  screen,
  shading,
  version,
} from '../src/render/shaders/common.ts'
import { light } from '../src/render/shaders/light.ts'

test.beforeEach(async ({ page }) => {
  await page.route('**/__light', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<!doctype html><body></body>' }),
  )
  await page.goto('/__light')
})

test('点光源だけの地上でも、水面の動きと雨に濡れた地面の色が通常の照明と一致する', async ({
  page,
}) => {
  const result = await page.evaluate(
    async ({ file, vertex, field, dry, rain, general, rows, columns, sin, cos }) => {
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
      // 水位0の海と、高い所にある静かな水。左端は浅瀬、下の4分の1は雨に濡れる陸地にする。
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          const at = y * w + x,
            z = x < w / 2 ? 0 : 1
          colour.set([44, 62, 73, 1], 4 * at)
          surface.set(y < h / 4 ? [128, 128, 255, 0] : [(x % (w / 2)) * 6, 0, 0, 150], 4 * at)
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
      const draw = (fragment: string, wet: number) => {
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
        gl.uniform1f(p.at('rainy'), wet)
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
      const actual = draw(field, 0),
        soaked = draw(rain, 1),
        land = (w * h) / 4
      const same = (frames: Uint32Array[], reference: string, wet: number) => {
        const expected = draw(reference, wet)
        return frames.every((pixels, i) => pixels.every((v, j) => v === expected[i]![j]))
      }
      const changed = (index: number, sea: boolean) =>
        actual[0]!.some((v, i) => i >= land && i % w < w / 2 === sea && v !== actual[index]![i])
      return {
        same: same(actual, dry, 0) && same(soaked, general, 1),
        wet: soaked[0]!.some((v, i) => i < land && v !== actual[0]![i]),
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
      rain: light('rain'),
      general: light('light'),
      rows: lampLimit + 2,
      columns: rays * 4,
      sin: sinB,
      cos: cosB,
    },
  )
  expect(result).toEqual({
    same: true,
    wet: true,
    moved: [true, true],
    lit: [true, true],
    error: 0,
  })
})

test('日影と天井の境目でも、周囲8点を順に調べた時と同じ画素を拾う', async ({ page }) => {
  // 市松模様の上を細かくずらしながら調べる。丸めで隣の画素を拾うと明暗が逆になる。
  const compare =
    version +
    shading +
    `
out vec4 color;
void main(){
 vec2 q=gl_FragCoord.xy+fract(gl_FragCoord.yx*vec2(.571,.43));
 vec2 p=(q-vec2(160.,90.))/vec2(5.1,3.1);
 vec2 up=p*${mapScale}/${mapSide}.+.5;
 float sun=0.,sky=0.;
 for(int i=0;i<8;i++){
  sun+=texture(sunDepth,up+ring[i]*.2/${mapMetres}.).r<.5?1.:0.;
  sky+=texture(skyDepth,up+ring[i]*1.25/${mapMetres}.).r<.5?1.:0.;
 }
 float want=(1.+floor(sun*7./8.+.5)+8.*floor(sky*15./8.+.5))/255.;
 float actual=layers(vec3(p,0.),vec3(0.,0.,1.),0.);
 color=vec4(actual,want,0.,1.);
}`
  const result = await page.evaluate(
    async ({ file, vertex, fragment, side }) => {
      const { Kit }: typeof import('../src/render/gl.ts') = await import(file)
      const canvas = document.createElement('canvas')
      canvas.width = 320
      canvas.height = 180
      const gl = canvas.getContext('webgl2', { antialias: false })!,
        kit = new Kit(gl),
        grid = new Uint8Array(side * side)
      for (let i = 0; i < grid.length; i++) grid[i] = ((i + Math.floor(i / side)) % 2) * 255
      for (const name of ['sunDepth', 'skyDepth'] as const) {
        kit.plane(name, gl.R8, side, side)
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, side, side, gl.RED, gl.UNSIGNED_BYTE, grid)
      }
      gl.disable(gl.DITHER)
      kit.program('日影と天井', vertex, fragment)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      const pixels = new Uint8Array(canvas.width * canvas.height * 4)
      gl.readPixels(0, 0, canvas.width, canvas.height, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
      let differences = 0
      const tones = new Set<number>()
      for (let i = 0; i < pixels.length; i += 4) {
        if (pixels[i] !== pixels[i + 1]) differences++
        tones.add(pixels[i]!)
      }
      return { differences, tones: tones.size, error: gl.getError() }
    },
    { file: '/src/render/gl.ts', vertex: screen, fragment: compare, side: mapSide },
  )
  expect(result.error).toBe(0)
  expect(result.tones).toBeGreaterThan(1)
  expect(result.differences).toBe(0)
})
