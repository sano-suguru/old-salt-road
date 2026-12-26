// oxlint-disable no-unsafe-type-assertion -- 点を集めるだけの代役を渡す。
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { Air } from '../src/render/air.ts'
import { foeOf } from '../src/sim/data/foes.ts'
import { start } from '../src/sim/foes/blow.ts'
import type { Game } from '../src/sim/game.ts'
import { ranges } from '../src/view/ranges.ts'
import { arena, hunting, put, run } from './sim-arena.ts'

type Dot = { x: number; y: number; tint: readonly number[] }
const dots = (g: Game, shown = true) => {
  const out: Dot[] = []
  const air = {
    put: (_: string, _p: number, x: number, y: number, _z: number, o: { tint: number[] }) =>
      out.push({ x, y, tint: o.tint }),
  }
  ranges(air as unknown as Air, g, () => shown)
  return out
}
// 決まった攻撃を始めた敵。
const swing = () => {
  const g = arena()
  const f = put(g, 'armored', 6, 0, hunting(g))
  const b = foeOf(f.kind).blows.find((v) => v.harm > 0 && !v.grip)!
  start(g, f, b)
  f.act!.aim = Math.PI
  return { g, f, b }
}

describe('攻撃範囲の表示', () => {
  it('予備動作の間は届く範囲を縁取り、当たる間は赤くし、終わると消える', () => {
    const { g, f, b } = swing()
    const early = dots(g)
    expect(early.length).toBeGreaterThan(8)
    const far = b.reach + (b.dash ?? 0)
    for (const d of early) expect(Math.hypot(d.x - f.x, d.y - f.y)).toBeLessThan(far + 0.01)
    expect(Math.max(...early.map((d) => Math.hypot(d.x - f.x, d.y - f.y)))).toBeCloseTo(far, 1)
    // 左を向いた攻撃は、左側だけを示す。
    expect(early.every((d) => d.x < f.x + 0.6)).toBe(true)
    run(g, 200, {}, () => !f.act || f.act.t >= f.act.beat[0])
    expect(dots(g)[0]!.tint).not.toEqual(early[0]!.tint)
    run(g, 200, {}, () => !f.act || f.act.t >= f.act.beat[0] + f.act.beat[1])
    expect(dots(g)).toEqual([])
  })
  it('見えていない敵の攻撃は示さない', () => {
    expect(dots(swing().g, false)).toEqual([])
  })
})
it('画面、音、設定は、敵の行動と命中の計算から参照されない', () => {
  const root = join(import.meta.dirname, '../src/sim')
  for (const f of readdirSync(root, { recursive: true, encoding: 'utf8' })) {
    if (!f.endsWith('.ts')) continue
    const from = [
      ...readFileSync(join(root, f), 'utf8').matchAll(/^import (?!type).*from '([^']+)'/gm),
    ]
    for (const [, path] of from) expect(path, f).not.toMatch(/\/(view|render|ui|app)\//)
  }
})
