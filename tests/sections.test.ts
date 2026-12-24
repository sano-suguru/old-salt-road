import { savedVillage } from './saveFixture'
import { onSurface } from '../src/game/pins'
import { prop } from '../src/view/props'
import { expect, it } from 'vitest'
import { carve, imprint, type Model } from '../src/view/sections'
import {
  cask,
  chest,
  doorLeaf,
  cupboardBody,
  carriedWheel,
  spare,
  marker,
  pier,
  lintel,
} from '../src/view/woodwork'
import { Paint } from '../src/view/paint'
import { atlas, Racks } from '../src/view/volume'
import { extent, parts } from './parts'

const models = [
  cask(false, false),
  cask(true, false),
  cask(false, true),
  chest(1.6, 1.1, false),
  chest(1.18, 0.62, true),
  cupboardBody(1.5, 0.7, false),
  cupboardBody(1.5, 0.7, true),
  doorLeaf(1.4, false),
  doorLeaf(2, true),
  pier(0.38, 0.38, 2.44),
  lintel,
  marker(false, 0.69),
  marker(true, 0.13),
  spare,
  carriedWheel,
]

it('断面は床から始まり、軸と一画素以上の余白を全層で共有する', () => {
  for (const model of models) {
    const { w, d, axis, layers, bounds } = model
    expect(axis).toEqual([w / 2, d / 2, 0])
    expect(model.ground).toBe(layers[0])
    expect(
      model.heights.every((z, i) => z === 1 + layers.findLastIndex((layer) => !!layer[i])),
    ).toBe(true)
    expect(bounds.top).toBe(layers.length / 16)
    for (const layer of layers) {
      expect(layer.length).toBe(w * d)
      expect(layer.some(Boolean)).toBe(true)
      expect(
        layer.some((c, i) => !!c && (i < w || i >= w * (d - 1) || i % w === 0 || i % w === w - 1)),
      ).toBe(false)
    }
  }
  const cross = marker(false, 0.63)
  expect(cross.heights.some((z, i) => z > 0 && !cross.ground[i])).toBe(true)
  expect(() => carve(2, 2, 3, (_x, _y, z) => (z === 1 ? 0 : 0xffffff))).toThrow('断面が空')
})

it('家具と戸の投影前の幅、奥行き、支柱の高さは通行・射線判定から半層以内', () => {
  const cases: [Model, number, number][] = [
    [chest(1.18, 0.62, true), 1.18, 0.62],
    [chest(1.6, 1.1, false), 1.6, 1.1],
    [cupboardBody(1.5, 0.7, false), 1.5, 0.7],
    [doorLeaf(1.4, false), 1.4, 0.22],
    [doorLeaf(2, false), 2, 0.22],
    [pier(0.38, 0.38, 2.44), 0.38, 0.38],
    [marker(true, 0.2), 0.65, 0.45],
  ]
  for (const [{ bounds }, w, h] of cases) {
    expect(Math.abs(bounds.w - w)).toBeLessThanOrEqual(1 / 32 + 1e-8)
    expect(Math.abs(bounds.h - h)).toBeLessThanOrEqual(1 / 32 + 1e-8)
    expect(bounds.x).toBe(-bounds.w / 2)
    expect(bounds.y).toBe(-bounds.h / 2)
  }
  expect(
    Math.abs(pier(0.38, 0.38, 2.44).bounds.top + 0.04 + lintel.bounds.top - 2.74),
  ).toBeLessThan(1 / 32)
  expect(doorLeaf(1.4, false)).toBe(doorLeaf(1.4, false))
})

it('車輪の軸を横へ倒すと荷箱の上の予備車輪に重なる', () => {
  for (let z = 0; z < 15; z++)
    for (let y = 0; y < 15; y++)
      for (let x = 0; x < 4; x++) {
        if (
          carriedWheel.layers[z]![x + 1 + (y + 1) * carriedWheel.w] !==
          spare.layers[x]![y + 1 + (z + 1) * spare.w]
        )
          throw Error([x, y, z].join('/'))
      }
})

it('小物を置く位置、向き、寸法合わせを画素の中心で確かめる', () => {
  const p = new Paint()
  for (const model of models) {
    p.start({ x: 24, y: -10, k: 24, angle: 30, low: false, alpha: 0 }, 0)
    imprint(p, model, 24, -10, 0.25)
    imprint(p, model, 24, -10, 0.25, Math.PI / 2)
    const [plain, turned] = parts(p.volumes)
    const a = extent(plain!),
      b = extent(turned!)
    const { bounds } = model
    const half = 1 / 32
    expect(a.low[0]).toBeCloseTo(24 + bounds.x + half, 4)
    expect(a.high[0]).toBeCloseTo(24 + bounds.x + bounds.w - half, 4)
    expect(a.low[1]).toBeCloseTo(-10 + bounds.y + half, 4)
    expect(a.low[2]).toBeCloseTo(0.25 + half, 4)
    expect(a.high[2]).toBeCloseTo(0.25 + bounds.top - half, 4)
    // 90度回すと、幅が奥行きになる。
    expect(b.high[1] - b.low[1]).toBeCloseTo(a.high[0] - a.low[0], 4)
    expect(b.high[0] - b.low[0]).toBeCloseTo(a.high[1] - a.low[1], 4)
  }
  p.start({ x: 0, y: 0, k: 24, angle: 30, low: false, alpha: 0 }, 0)
  imprint(p, pier(0.38, 0.38, 2.44), 0, 0, 0, 0, { w: 0.5, h: 0.25, top: 2 })
  const { low, high } = extent(parts(p.volumes)[0]!)
  expect(high[2] + low[2]).toBeCloseTo(2, 4)
  expect(high[0] - low[0]).toBeGreaterThan(1.8 * (high[1] - low[1]))
})

it('開閉前後で縦戸と横戸の両面が矢の先に接する', () => {
  const g = savedVillage()
  const gate = g.props[0]!
  gate.kind = 'door'
  gate.name = '板戸'
  const p = new Paint()
  for (const vertical of [false, true])
    for (const open of [false, true])
      for (const [span, depth] of [
        [1, 0.15],
        [1.4, 0.22],
        [2.6, 0.3],
      ] as const) {
        Object.assign(gate, { open, w: vertical ? depth : span, h: vertical ? span : depth })
        p.start({ ...g.player, k: 24, low: false, angle: 30, alpha: 0 }, 0)
        prop(p, g, gate, undefined, false)
        // 柱と楣を除き、戸板だけを比べる。
        const leaf = parts(p.volumes)
          .map((part) => ({ part, box: extent(part) }))
          .find(({ part }) => part.model === doorLeaf(span, false).volume)!.box
        const axis = vertical !== open ? 0 : 1
        for (const s of [-1, 1]) {
          const side = (s * depth) / 2
          const at = onSurface(gate, vertical ? side : 0, vertical ? 0 : side)
          const plane = axis ? at.y : at.x
          const face = s > 0 ? leaf.high[axis] : leaf.low[axis]
          const other = s > 0 ? leaf.low[axis] : leaf.high[axis]
          // 画素の中心は面から半画素だけ内側にある。開くと表裏が入れ替わる戸もある。
          expect(Math.min(Math.abs(face - plane), Math.abs(other - plane))).toBeLessThan(0.04)
        }
        expect(leaf.high[1 - axis]! - leaf.low[1 - axis]!).toBeGreaterThan(span * 0.9)
      }
})

it('断面の配列は一画素の余白を含む領域を重ねず、入りきらない時は知らせる', () => {
  const racks = new Racks()
  const placed: number[][] = []
  const sizes = [
    [34, 22, 40],
    [18, 18, 38],
    [120, 90, 20],
    [12, 6, 8],
    [70, 64, 40],
    [16, 16, 41],
  ] as const
  for (let i = 0; i < 400; i++) {
    const [w, d, h] = sizes[i % sizes.length]!
    const at = racks.place(w, d, h)
    if (!at) continue
    const [x, y, z] = at
    expect(x + w).toBeLessThanOrEqual(atlas.w)
    expect(y + d).toBeLessThanOrEqual(atlas.d)
    expect(z + h).toBeLessThanOrEqual(atlas.h)
    for (const q of placed)
      if (
        x < q[0]! + q[3]! &&
        q[0]! < x + w &&
        y < q[1]! + q[4]! &&
        q[1]! < y + d &&
        z < q[2]! + q[5]! &&
        q[2]! < z + h
      )
        throw Error('配置が重なる ' + [x, y, z, w, d, h, ...q].join())
    placed.push([x, y, z, w, d, h])
  }
  expect(placed.length).toBeGreaterThan(30)
  expect(new Racks().place(atlas.w, atlas.d, atlas.h)).toEqual([0, 0, 0])
  expect(() => racks.place(atlas.w + 1, 4, 4)).toThrow('大きすぎます')
})

it('露出した面だけに向きを付け、内側と空の画素には余分な値を残さない', () => {
  for (const { volume: v } of models) {
    const row = v.w * v.d
    let faces = 0
    for (let i = 0; i < v.w * v.d * v.h; i++) {
      const solid = v.colors[i * 4 + 3]!
      const n = [0, 1, 2].map((j) => v.normals[i * 4 + j]!)
      if (!solid) {
        expect(n).toEqual([0, 0, 0])
        continue
      }
      const open = [1, -1, v.w, -v.w, row, -row].some(
        (d) => i + d < 0 || i + d >= v.w * v.d * v.h || !v.colors[(i + d) * 4 + 3],
      )
      if (!open) expect(n).toEqual([0, 0, 0])
      else if (n.some((c) => Math.abs(c - 128) > 60)) faces++
    }
    expect(faces).toBeGreaterThan(0)
  }
})

it('段を積む高さが尽きても、空いている段へ小さい断面を置く', () => {
  const racks = new Racks()
  expect(racks.place(8, 22, 52)).toBeDefined()
  expect(racks.place(12, 20, 28)).toEqual([0, 0, 52])
  for (let i = 0; i < 40; i++) expect(racks.place(12, 14, 4)).toBeDefined()
  expect(racks.place(8, 8, 60)).toBeUndefined()
})
