import { expect, test } from '@playwright/test'
import type { Program } from '../src/render/gl.ts'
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
import { groundColor } from '../src/render/shaders/ground.ts'
import { light, seeing } from '../src/render/shaders/light.ts'
import { walls } from '../src/world/turf.ts'

test.beforeEach(async ({ page }) => {
  await page.route('**/__light', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<!doctype html><body></body>' }),
  )
  await page.goto('/__light')
})

test('点光源だけで描いた水面の動き、雨に濡れた地面、地下の霧が通常の照明と一致する', async ({
  page,
}) => {
  const result = await page.evaluate(
    async ({ file, vertex, points, dry, rain, general, rows, columns, sin, cos }) => {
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
      const point = kit.program('点光源', vertex, points),
        usual = kit.program('通常', vertex, dry),
        wetPoint = kit.program('雨の点光源', vertex, rain),
        all = kit.program('すべての効果', vertex, general)
      const draw = (p: Program, wet: number, cave = 0, mist = 0) => {
        gl.useProgram(p.p)
        gl.uniform4f(p.at('projection'), 1, 0, 24, 24 * sin)
        gl.uniform2f(p.at('extent'), w, h)
        // 霧が見える距離に置き、地下では天井の暗さが出る高さまで見上げる。
        gl.uniform4f(p.at('eye'), -5, 0, -7 * cave, 1 - cave)
        gl.uniform1i(p.at('cave'), cave)
        gl.uniform3f(p.at('fogColor'), 0.19, 0.2, 0.24)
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
          gl.uniform3f(p.at('mist'), mist, 0, seconds)
          gl.drawArrays(gl.TRIANGLES, 0, 3)
          const pixels = new Uint8Array(w * h * 4)
          gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
          return new Uint32Array(pixels.buffer)
        })
      }
      const actual = draw(point, 0),
        soaked = draw(wetPoint, 1),
        fog = draw(point, 0, 0, 0.5),
        under = draw(point, 0, 1, 0.15),
        land = (w * h) / 4
      const same = (frames: Uint32Array[], reference: Program, wet: number, cave = 0, mist = 0) => {
        const expected = draw(reference, wet, cave, mist)
        return frames.every((pixels, i) => pixels.every((v, j) => v === expected[i]![j]))
      }
      const changed = (index: number, sea: boolean) =>
        actual[0]!.some((v, i) => i >= land && i % w < w / 2 === sea && v !== actual[index]![i])
      return {
        same:
          same(actual, usual, 0) &&
          same(soaked, all, 1) &&
          same(fog, usual, 0, 0, 0.5) &&
          same(under, usual, 0, 1, 0.15),
        mist: fog[0]!.some((v, i) => v !== actual[0]![i]),
        wet: soaked[0]!.some((v, i) => i < land && v !== actual[0]![i]),
        moved: [changed(1, true), changed(1, false)],
        lit: [changed(2, true), changed(2, false)],
        error: gl.getError(),
      }
    },
    {
      file: '/src/render/gl.ts',
      vertex: screen,
      points: light('points'),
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
    mist: true,
    wet: true,
    moved: [true, true],
    lit: [true, true],
    error: 0,
  })
})

test('屋根の下や壁の奥でも、水面の見え方は遮りを調べてから下限を適用した時と一致する', async ({
  page,
}) => {
  const compare =
    version +
    seeing +
    `
out vec4 color;
void main(){
 // 横に進むと遠くなり、縦に進むと屋根の覆う割合と壁の向きが変わる。
 int row=int(gl_FragCoord.y);
 float x=gl_FragCoord.x*.125,cover=float(row&15)/15.;
 vec3 p=(row<16)?vec3(x,0.,0.):row<32?vec3(0.,x,0.):vec3(-x,0.,0.);
 float least=.92*eye.w*(1.-cover);
 float uncut=seen(p,.075),actual=seen(p,.075,least);
 color=vec4(actual==max(least,uncut)?0.:1.,step(least,uncut),0.,1.);
}`
  const result = await page.evaluate(
    async ({ file, vertex, fragment, columns, rows }) => {
      const { Kit }: typeof import('../src/render/gl.ts') = await import(file)
      const w = 160,
        h = 48,
        canvas = document.createElement('canvas')
      canvas.width = w
      canvas.height = h
      const gl = canvas.getContext('webgl2', { antialias: false })!,
        kit = new Kit(gl)
      const reach = new Float32Array(columns * rows).fill(99)
      // 正面は開けた水面。左右は壁と葦にそれぞれ遮られる。
      reach.fill(4, (rows - 2) * columns + columns / 2, (rows - 2) * columns + (3 * columns) / 4)
      reach.fill(6, (rows - 1) * columns + columns / 4, (rows - 1) * columns + columns / 2)
      kit.plane('reach', gl.R32F, columns, rows)
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, columns, rows, gl.RED, gl.FLOAT, reach)
      const p = kit.program('水面の視界', vertex, fragment)
      gl.uniform4f(p.at('eye'), 0, 0, 0, 1)
      gl.uniform4f(p.at('gaze'), 1, 0, 0.6, 18)
      gl.disable(gl.DITHER)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      const pixels = new Uint8Array(w * h * 4)
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
      let differences = 0,
        visible = 0
      for (let i = 0; i < pixels.length; i += 4) {
        if (pixels[i]) differences++
        if (pixels[i + 1]) visible++
      }
      return { differences, both: visible > 0 && visible < w * h, error: gl.getError() }
    },
    {
      file: '/src/render/gl.ts',
      vertex: screen,
      fragment: compare,
      rows: lampLimit + 2,
      columns: rays * 4,
    },
  )
  expect(result).toEqual({ differences: 0, both: true, error: 0 })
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

test('水位によって手前の壁だけが水に沈み、さらに水位が上がると奥の壁も沈む', async ({ page }) => {
  // 左右の画素から、同じ高さの薄い壁と厚い壁へ視線を伸ばす。
  const raysFromAbove =
    version +
    `
out vec3 world;
void main(){
 vec2 p=vec2(gl_VertexID%2,gl_VertexID/2)*2.;
 world=vec3(2.25+25.*p.x,9.5,2.4);
 gl_Position=vec4(p*2.-1.,0.,1.);
}`
  const result = await page.evaluate(
    async ({ file, vertex, fragment, rock }) => {
      const { Kit }: typeof import('../src/render/gl.ts') = await import(file)
      const gl = document.createElement('canvas').getContext('webgl2', { antialias: false })!,
        kit = new Kit(gl),
        w = 24,
        h = 12,
        turf = new Uint8Array(w * h * 24 * 24 * 4)
      // 左の壁の手前は空いているため、地面の描画で上端を低く切る。
      for (let y = 0; y < h * 24; y++)
        for (let x = 0; x < w * 24; x++)
          if (x >= 14 * 24 || y >= 8 * 24) {
            const i = (y * w * 24 + x) * 4
            turf[i + 2] = 192
            turf[i + 3] = rock
          }
      kit.plane('swatch', gl.RGBA8, 256, 1)
      gl.texSubImage2D(
        gl.TEXTURE_2D,
        0,
        0,
        0,
        256,
        1,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        new Uint8Array(256 * 4).fill(64),
      )
      kit.plane('turf', gl.RGBA8, w * 24, h * 24)
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w * 24, h * 24, gl.RGBA, gl.UNSIGNED_BYTE, turf)
      kit.target([kit.plane('albedo', gl.RGBA8, 2, 1), kit.plane('bearing', gl.RGBA8, 2, 1)])
      kit.plane('base', gl.RG32F, w, h)
      const p = kit.program('壁と水面', vertex, fragment)
      gl.uniform4f(p.at('projection'), 0.8, -0.6, 1, 0.8)
      gl.uniform1i(p.at('limit'), 200)
      gl.uniform3f(p.at('plot'), 0, 0, 2)
      gl.viewport(0, 0, 2, 1)
      gl.disable(gl.DITHER)
      gl.readBuffer(gl.COLOR_ATTACHMENT1)
      const base = new Float32Array(w * h * 2)
      const pixels = new Uint8Array(8)
      const alpha = [-100, 0.9, 2.2].map((level) => {
        for (let i = 1; i < base.length; i += 2) base[i] = level
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, h, gl.RG, gl.FLOAT, base)
        gl.clear(gl.COLOR_BUFFER_BIT)
        gl.drawArrays(gl.TRIANGLES, 0, 3)
        gl.readPixels(0, 0, 2, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
        return [pixels[3], pixels[7]]
      })
      return { alpha, error: gl.getError() }
    },
    { file: '/src/render/gl.ts', vertex: raysFromAbove, fragment: groundColor, rock: walls.rock },
  )
  expect(result).toEqual({
    alpha: [
      [64, 64],
      [150, 64],
      [150, 150],
    ],
    error: 0,
  })
})

test('水面に近い地面ほど暗く濡れ、水は深いほど底の土の色が薄れる', async ({ page }) => {
  const ray =
    version +
    `
out vec3 world;
void main(){
 vec2 p=vec2(gl_VertexID%2,gl_VertexID/2)*2.;
 world=vec3(12.3,6.3,2.4);
 gl_Position=vec4(p*2.-1.,0.,1.);
}`
  const result = await page.evaluate(
    async ({ file, vertex, fragment }) => {
      const { Kit }: typeof import('../src/render/gl.ts') = await import(file)
      const gl = document.createElement('canvas').getContext('webgl2', { antialias: false })!,
        kit = new Kit(gl),
        w = 24,
        h = 12
      kit.plane('swatch', gl.RGBA8, 256, 1)
      // 底の土が分かるように、赤い地面だけを敷く。
      const red = new Uint8Array(256 * 4)
      for (let i = 0; i < red.length; i += 4) red.set([200, 40, 40, 64], i)
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 256, 1, gl.RGBA, gl.UNSIGNED_BYTE, red)
      kit.plane('turf', gl.RGBA8, w * 24, h * 24)
      kit.target([kit.plane('albedo', gl.RGBA8, 1, 1), kit.plane('bearing', gl.RGBA8, 1, 1)])
      kit.plane('base', gl.RG32F, w, h)
      const p = kit.program('水際', vertex, fragment)
      gl.uniform4f(p.at('projection'), 0.8, -0.6, 1, 0.8)
      gl.uniform1i(p.at('limit'), 200)
      gl.uniform3f(p.at('plot'), 0, 0, 2)
      gl.viewport(0, 0, 1, 1)
      gl.disable(gl.DITHER)
      const base = new Float32Array(w * h * 2),
        pixel = new Uint8Array(4)
      const [dry, far, near, shallow, deep] = [-100, -1, -0.02, 0.1, 1.5].map((level) => {
        for (let i = 1; i < base.length; i += 2) base[i] = level
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, h, gl.RG, gl.FLOAT, base)
        gl.clear(gl.COLOR_BUFFER_BIT)
        gl.drawArrays(gl.TRIANGLES, 0, 3)
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel)
        return pixel[0]!
      })
      return { dry, far, near, shallow, deep, error: gl.getError() }
    },
    { file: '/src/render/gl.ts', vertex: ray, fragment: groundColor },
  )
  expect(result.error).toBe(0)
  expect(result.dry).toBeGreaterThan(150)
  expect(result.far).toBe(result.dry)
  expect(result.near!).toBeLessThan(result.dry! * 0.85)
  expect(result.shallow!).toBeGreaterThan(result.deep! * 1.5)
})

test('夜の屋外では、火の届かない暗い所だけが青く沈み、血の赤と地下は変わらない', async ({
  page,
}) => {
  const result = await page.evaluate(
    async ({ file, vertex, fragment, rows, columns, sin }) => {
      const { Kit }: typeof import('../src/render/gl.ts') = await import(file)
      // 暗い灰色、明るい灰色、暗い赤の地面を並べる。
      const tones = [
          [20, 20, 20, 1],
          [255, 255, 255, 1],
          [60, 8, 8, 1],
        ],
        w = tones.length,
        gl = document.createElement('canvas').getContext('webgl2', { antialias: false })!,
        kit = new Kit(gl)
      gl.getExtension('EXT_color_buffer_float')
      for (const name of ['albedo', 'bearing'] as const) {
        kit.plane(name, gl.RGBA8, w, 1)
        const texels = new Uint8Array(
          name === 'albedo' ? tones.flat() : tones.flatMap(() => [128, 128, 255, 0]),
        )
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, 1, gl.RGBA, gl.UNSIGNED_BYTE, texels)
      }
      kit.plane('depth', gl.R32F, w, 1)
      const depth = new Float32Array(w).fill(0.5)
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, 1, gl.RED, gl.FLOAT, depth)
      kit.plane('reach', gl.R32F, columns, rows)
      const reach = new Float32Array(columns * rows).fill(99)
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, columns, rows, gl.RED, gl.FLOAT, reach)
      for (const key of ['memory', 'cluttered', 'moving'] as const) kit.plane(key, gl.RGBA8, 1, 1)
      kit.target([kit.plane('picture', gl.RGBA32F, w, 1)])
      gl.viewport(0, 0, w, 1)
      const p = kit.program('照明', vertex, fragment)
      gl.useProgram(p.p)
      gl.uniform4f(p.at('projection'), 1, 0, 24, 24 * sin)
      gl.uniform2f(p.at('extent'), w, 1)
      // 目が慣れる足元の明るさが混じらないように、6 m離れて見る。
      gl.uniform4f(p.at('eye'), -6, 0, 0, 1)
      gl.uniform4f(p.at('gaze'), 1, 0, 0.6, 18)
      gl.uniform4f(p.at('chart'), -32, -32, 64, 0)
      gl.uniform3f(p.at('moveAt'), 999, 999, 1)
      gl.uniform3f(p.at('skyColor'), 0.5, 0.5, 0.5)
      gl.uniform4f(p.at('lamps'), 0, 0.5, 1, 1)
      gl.uniform4f(p.at('hues'), 1, 1, 1, 5)
      gl.uniform3f(p.at('storeys'), -3, 3, 0)
      // 青が赤の何倍かを返す。
      const draw = (day: number, cave: number, lamps: number) => {
        gl.uniform1f(p.at('day'), day)
        gl.uniform1i(p.at('cave'), cave)
        gl.uniform1i(p.at('lampCount'), lamps)
        gl.drawArrays(gl.TRIANGLES, 0, 3)
        const pixels = new Float32Array(w * 4)
        gl.readPixels(0, 0, w, 1, gl.RGBA, gl.FLOAT, pixels)
        return tones.map((_, i) => pixels[i * 4 + 2]! / pixels[i * 4]!)
      }
      return {
        night: draw(0, 0, 0),
        fire: draw(0, 0, 1),
        day: draw(1, 0, 0),
        cave: draw(0, 1, 0),
        error: gl.getError(),
      }
    },
    {
      file: '/src/render/gl.ts',
      vertex: screen,
      fragment: light('light'),
      rows: lampLimit + 2,
      columns: rays * 4,
      sin: sinB,
    },
  )
  const { night, fire, day, cave, error } = result
  expect(error).toBe(0)
  expect(night[0]).toBeGreaterThan(1.6)
  expect(night[1]).toBeCloseTo(1, 2)
  expect(night[2]).toBeCloseTo(day[2]!, 2)
  // 火は黒い地面も明るい地面も同じ色に照らす。
  expect(fire[0]).toBeCloseTo(fire[1]!, 2)
  for (const grey of [day[0], day[1], cave[0], cave[1]]) expect(grey).toBeCloseTo(1, 2)
})
