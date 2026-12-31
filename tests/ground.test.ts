import { expect, it } from 'vitest'
import type { Kit } from '../src/render/gl.ts'
import { Ground } from '../src/render/ground.ts'
import type { Quarry } from '../src/render/quarry.ts'
import { ringMetres as side } from '../src/render/shaders/common.ts'
import type { Survey } from '../src/world/survey.ts'
import { plot } from '../src/world/turf.ts'

const turf: Quarry['turf'] = (_layer, _x, _y, then) =>
  then({ kind: 'turf', id: 0, data: new Uint8Array(), tall: 0 })

it('高さと水位をまとめて送り、区画を入れ替えても環の反対側を上書きしない', () => {
  const image = new Float32Array(side * side * 2)
  let count = 0
  // WebGL に送った長方形を受け取り、テクスチャに書き込む。
  const write = (
    _: number,
    _level: number,
    x: number,
    y: number,
    w: number,
    h: number,
    _format: number,
    _type: number,
    data: Float32Array | Uint8Array,
  ) => {
    if (!(data instanceof Float32Array)) return
    if (x < 0 || y < 0 || x + w > side || y + h > side || data.length < w * h * 2)
      throw Error('範囲外')
    for (let j = 0; j < h; j++)
      image.set(data.subarray(j * w * 2, (j + 1) * w * 2), ((y + j) * side + x) * 2)
    count++
  }
  const gl = new Proxy({}, { get: (_, key) => (key === 'texSubImage2D' ? write : () => ({})) })
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- テクスチャに送る命令だけを調べる。
  const kit = { gl, plane: () => ({}) } as unknown as Kit
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- 待たずに区画が届く。
  const ground = new Ground(kit, { turf, room: 1 } as unknown as Quarry)
  const land = {
    height: (x: number, y: number) => x * 1000 + y + 0.25,
    water: (x: number, y: number) => x - y * 1000 + 0.5,
  }
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- 地上と地下で異なる値を送る。
  ground.world({ land, caves: [{ height: land.water, water: land.height }] } as unknown as Survey)
  const move = (x: number, y: number, layer: number) => {
    ground.update(layer, x + side / 2, y + side / 2, 64)
    const want = new Float32Array(image.length)
    for (let j = y; j < y + side; j++)
      for (let i = x; i < x + side; i++) {
        const h = land.height(i, j),
          w = land.water(i, j)
        want.set(layer ? [w, h] : [h, w], ((j & (side - 1)) * side + (i & (side - 1))) * 2)
      }
    expect(image).toEqual(want)
  }
  expect(ground.progress(32, 32, 19)).toEqual({ left: 36, all: 36 })
  expect(ground.progress(36, 36, 19)).toEqual({ left: 25, all: 25 })
  move(0, 0, 0)
  expect(ground.progress(32, 32, 19)).toEqual({ left: 0, all: 36 })
  expect(count).toBeLessThanOrEqual(9 * (side / plot) ** 2)
  move(plot, -plot, 0)
  move(-plot, plot, 0)
  move(0, 0, 1)
})

it('通路を選んだ時だけ、次の描画を待たずに移動先の区画を一度ずつ頼む', () => {
  const gl = new Proxy({}, { get: () => () => ({}) })
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- 描画命令は受け流す。
  const kit = { gl, plane: () => ({}) } as unknown as Kit
  const asked: string[] = []
  const request: Quarry['turf'] = (l, x, y) => asked.push(`${l}/${x}/${y}`)
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- 先の依頼を処理している間の窓口。
  const ground = new Ground(kit, { turf: request, room: 0 } as unknown as Quarry)
  ground.foresee(1, 32, 32, 19)
  expect(asked).toHaveLength(0)
  ground.foresee(1, 32, 32, 19, true)
  ground.foresee(1, 32, 32, 19, true)
  expect(asked).toHaveLength(36)
  expect(new Set(asked).size).toBe(36)
  expect(asked).toContain('1/32/32')
})
