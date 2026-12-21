import { expect, it } from 'vitest'
import { start } from '../src/game/simulation'
import { generate } from '../src/world/land'
import { compose } from '../src/view/scene'
import { Figures, layers, sections } from '../src/view/slices'

it('断面は左右の脚から頭まで28層を1/16 mずつ積み、遠景も空の層を参照しない', () => {
  const table = sections()
  expect(layers).toBe(28)
  for (const stride of [1, 2]) {
    for (let i = 0; i < 38; i += stride) {
      const row = i < 10 ? i : i - 10,
        side = i >= 10 && i < 20 ? 1 : 0
      const at = row * 16 + side * 8
      expect(table[at + 2]).toBeGreaterThan(0)
      expect(table[at + 3]).toBeGreaterThan(0)
      if (row < 10) expect(Math.sign(table[at + 1]!)).toBe(side ? 1 : -1)
    }
  }
  const f = new Figures()
  for (let n = 0; n < 150; n++) f.add(n, 0, 0, 1, 1, 0, 1, 0, 1, 2, 3, 4, 5)
  expect(f.count).toBe(150)
  for (let n = 0; n < 150; n++) expect(f.data[n * 16]).toBe(n)
})
it('地上六地域で巨大な頂点や未定義の色をGPUへ送らない', () => {
  const g = start(generate(518), 518, '従士')
  const draw = compose((batch, _opaque, c, _light, _fog, _lamps, _time, background) => {
    expect(batch.player.count).toBe(1)
    for (const a of [background!, batch]) {
      for (let i = 0; i < a.count * 28; i += 7) {
        const data = a.data
        if (!(
          Math.abs(data[i]! - c.x) < 150 &&
          Math.abs(data[i + 1]! - c.y) < 150 &&
          Math.abs(data[i + 2]!) < 32 &&
          Number.isFinite(data[i + 3]! + data[i + 4]! + data[i + 5]! + data[i + 6]!)
        ))
          throw Error(`${c.x},${c.y} で頂点に異常 ${data.slice(i, i + 7).join(',')}`)
      }
    }
  })
  for (const [x, y] of [
    [467, 490],
    [1491, 380],
    [2502, 530],
    [510, 1510],
    [1564, 1530],
    [2552, 1585],
  ] as const) {
    Object.assign(g.player, { x, y })
    draw(g, { x, y, k: 12, angle: 210, low: false, alpha: 0 })
  }
}, 15000)
