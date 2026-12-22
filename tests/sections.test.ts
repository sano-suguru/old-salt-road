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

it('19 断面は床から始まり、軸と一画素以上の余白を全層で共有する', () => {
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

it('19 家具と戸の投影前の幅、奥行き、支柱の高さは通行・射線判定から半層以内', () => {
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

it('19 車輪の軸を横へ倒すと荷箱の上の予備車輪に重なる', () => {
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

// 各ボクセルから見える三方の面積を、同色の矩形にまとめた後の面積と照合。
it('19 四方位の輪郭と各層の接合、隠れた面の除去', () => {
  const p = new Paint()
  for (const model of models) {
    const { layers, w } = model
    for (const angle of [30, 120, 210, 300]) {
      p.start({ x: 24, y: -10, k: 24, angle, low: false, alpha: 0 }, 0)
      imprint(p, model, 24, -10, 0)
      const dx = p.sin > 0 ? 1 : -1,
        dy = p.cos > 0 ? w : -w
      const area = [0, 0, 0],
        reference = [0, 0, 0]
      for (const [i, layer] of layers.entries())
        for (let j = 0; j < layer.length; j++) {
          if (!layer[j]) continue
          if (!layer[j + dx]) reference[0]!++
          if (!layer[j + dy]) reference[1]!++
          if (!layers[i + 1]?.[j]) reference[2]!++
        }
      for (let i = 0; i < p.count * 28; i += 28) {
        const size = [0, 1, 2].map((j) => Math.abs(p.data[i + j + 21]! - p.data[i + j]!) * 16)
        const normal = size.indexOf(0)
        area[normal]! += size.reduce((n, m) => n * (m || 1), 1)
      }
      expect(area).toEqual(reference)
      expect(p.count).toBeLessThan(reference[0]! + reference[1]! + reference[2]!)
    }
  }
})

it('19・20C 開閉前後で縦戸と横戸の両面が矢の先に接する', () => {
  const g = savedVillage()
  const gate = g.props[0]!
  gate.kind = 'door'
  gate.name = '板戸'
  // 柱・楣の箱を除き、板戸の描画面だけを照合する。
  class Leaf extends Paint {
    override box() {}
  }
  const p = new Leaf()
  for (const vertical of [false, true])
    for (const open of [false, true]) {
      for (const [span, depth] of [
        [1, 0.15],
        [1.4, 0.22],
        [2.6, 0.3],
      ] as const) {
        Object.assign(gate, { open, w: vertical ? depth : span, h: vertical ? span : depth })
        for (const angle of [30, 120, 210, 300]) {
          p.start({ ...g.player, k: 16, low: false, angle, alpha: 0 }, 0)
          prop(p, g, gate, undefined, false)
          const axis = vertical !== open ? 0 : 1
          const sign = Math.sign(axis ? p.cos : p.sin)
          const side = ((open && !vertical ? sign : open ? -sign : sign) * depth) / 2
          const at = onSurface(gate, vertical ? side : 0, vertical ? 0 : side)
          const plane = axis ? at.y : at.x
          let area = 0
          for (let i = 0; i < p.count * 28; i += 28) {
            const v = p.data[i + axis]!,
              u = p.data[i + 21 + axis]!
            if (Math.abs(plane - v) > 0.0002 || v !== u) continue
            area += Math.abs(
              (p.data[i + 1 - axis]! - p.data[i + 22 - axis]!) * (p.data[i + 2]! - p.data[i + 23]!),
            )
          }
          expect(area).toBeCloseTo(span * 2.08, 3)
        }
      }
    }
})
