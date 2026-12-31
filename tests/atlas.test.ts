import { expect, it } from 'vitest'
import { Atlas } from '../src/render/atlas.ts'
import type { Kit } from '../src/render/gl.ts'
import type { PartData, Quarry } from '../src/render/quarry.ts'

// 描画の命令は受け流し、置き場の出し入れだけを確かめる。
const gl = new Proxy({}, { get: () => () => ({}) })
// oxlint-disable-next-line typescript/no-unsafe-type-assertion -- 使う所だけの代わりを渡す。
const kit = { gl, texture: () => ({}) } as unknown as Kit
// 置き場の4割を占める部品。
const blocks = 8000
const part = (name: string): PartData => {
  const table = new Uint16Array(blocks * 6)
  for (let i = 0; i < blocks; i++) table.set([0, 0, 0, 16, 16, 16], i * 6)
  return { kind: 'part', name, origin: [0, 0, 0], table, data: new Uint8Array(0) }
}
// oxlint-disable-next-line typescript/no-unsafe-type-assertion -- 使う所だけの代わりを渡す。
const quarry = {
  part: (name: string, then: (d: PartData) => void) => (then(part(name)), true),
} as unknown as Quarry
const settle = (a: Atlas, names: string[]) => {
  for (let i = 0; i < 6; i++) {
    a.clock++
    for (const n of names) a.want(n)
    a.feed(1e6)
  }
}
it('場所を移った直後でも、前の場所の部品を空けて新しい建物を置く', () => {
  const a = new Atlas(kit, quarry, {})
  const here = ['村の家', '村の塔'],
    there = ['砦の壁', '砦の門']
  a.survey(new Map(here.map((n) => [n, 5])))
  settle(a, here)
  expect([...a.models.keys()]).toEqual(here)
  a.survey(new Map(there.map((n) => [n, 12])))
  settle(a, there)
  expect(there.every((n) => a.models.has(n))).toBe(true)
})

it('前の階だけで使う部品は転送途中の場所を空け、戻った時に頼み直せる', () => {
  const a = new Atlas(kit, quarry, {})
  a.want('家')
  a.feed(2)
  expect(a.full).toBeGreaterThan(0)
  a.changeLayer()
  a.feed(2)
  expect(a.full).toBe(0)
  expect(a.busy).toBe(0)
  settle(a, ['家'])
  expect(a.models.has('家')).toBe(true)
})

it('次の階でも使う部品は残りだけを転送する', () => {
  const a = new Atlas(kit, quarry, {})
  a.want('戸')
  a.feed(2)
  a.changeLayer()
  a.want('戸')
  a.feed((blocks - 1) * 2)
  expect(a.models.has('戸')).toBe(true)
})
