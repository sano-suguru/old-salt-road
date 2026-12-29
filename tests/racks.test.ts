// oxlint-disable no-unsafe-type-assertion -- 使う機能だけを持つ代役を、描画の型として渡す。
import { expect, it } from 'vitest'
import { bakeVolume, Volumes, type Volume } from '../src/body/core/volume.ts'
import { bodies, Cast } from '../src/body/index.ts'
import { Crowd, room } from '../src/render/crowd.ts'
import type { Kit } from '../src/render/gl.ts'

const stand = () => {
  const count = { sent: 0, drawn: 0 }
  const gl = new Proxy<Record<string, unknown>>(
    {
      texSubImage3D: () => count.sent++,
      drawArraysInstanced: (...a: number[]) => (count.drawn += a[3]!),
    },
    { get: (o, k: string) => o[k] ?? (() => ({})) },
  )
  return { count, crowd: new Crowd({ gl, texture: () => {} } as unknown as Kit, {}) }
}
const block = (w: number, d: number, h: number): Volume => ({
  w,
  d,
  h,
  unit: 0.04,
  pivot: [0, 0, 0],
  colors: new Uint8Array(0),
  normals: new Uint8Array(0),
})
const unit = [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]
const crowdOf = (...sizes: [number, number, number][]) => {
  const list = new Volumes()
  for (const s of sizes) list.put(block(...s), unit)
  return list
}
const pixel = (data: Uint8Array, i: number) => [...data.subarray(i * 4, i * 4 + 4)]
it('一画素の厚さの断面でも、縁と穴の周りで色と法線を保つ', () => {
  const ink = new Uint32Array(6).fill(0x39223344)
  ink[2] = 0
  const v = bakeVolume(1, 2, 3, 0.02, [1, 0, 0], ink)
  expect(pixel(v.colors, 0)).toEqual([34, 51, 68, 1])
  expect(pixel(v.colors, 2)).toEqual([0, 0, 0, 0])
  expect(Array.from(ink, (_, i) => pixel(v.normals, i))).toEqual([
    [128, 30, 47, 255],
    [128, 196, 21, 255],
    [0, 0, 0, 0],
    [128, 255, 128, 255],
    [128, 30, 209, 255],
    [128, 196, 235, 255],
  ])
  const cube = bakeVolume(3, 3, 3, 0.02, [0, 0, 0], new Uint32Array(27).fill(0x39223344))
  expect(pixel(cube.normals, 0)).toEqual([55, 55, 55, 255])
  expect(pixel(cube.normals, 13)).toEqual([0, 0, 0, 255])
  expect(pixel(cube.normals, 26)).toEqual([201, 201, 201, 255])
})
it('低い部位から順に現れても、置き場に収まる群れは2コマ目から送り直さない', () => {
  const { count, crowd } = stand(),
    low = Array.from({ length: 60 }, (_, i): [number, number, number] => [20, 20, 5 + (i % 32)]),
    list = crowdOf(...low, [38, 107, 40], [96, 10, 84], [152, 19, 52])
  crowd.draw(list)
  expect(count.drawn).toBe(63)
  count.sent = 0
  for (let i = 0; i < 5; i++) crowd.draw(list)
  expect(count.sent).toBe(0)
})
it('大小の混ざった群れが容積の半分を占めても、送り直さない', () => {
  const { count, crowd } = stand(),
    list = crowdOf(
      ...Array.from({ length: 300 }, (_, i): [number, number, number] => [
        12 + (i % 5) * 4,
        14 + (i % 7) * 3,
        12 + (i % 11) * 3,
      ]),
      ...Array.from({ length: 6 }, (): [number, number, number] => [150, 20, 50]),
    )
  crowd.draw(list)
  crowd.draw(list)
  count.sent = 0
  crowd.draw(list)
  expect(count.sent).toBe(0)
})
it('一度に収まらない量でも、分けてすべて描く', () => {
  const { count, crowd } = stand()
  crowd.draw(crowdOf(...Array.from({ length: 9 }, (): [number, number, number] => [200, 200, 60])))
  expect(count.drawn).toBe(9)
})
it('どの人物と敵の部品も、置き場に収まる大きさで彫る', () => {
  const large = Object.keys(bodies).flatMap((kind) =>
    Cast.models(kind, 1)
      .filter(([, v]) => v.w > room.w || v.d > room.d || v.h > room.h)
      .map(([name]) => `${kind}: ${name}`),
  )
  expect(large).toEqual([])
})
