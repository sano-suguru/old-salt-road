import { describe, expect, it } from 'vitest'
import { keysOf } from '../src/core/keys.ts'
import { bandArms, foes, type FoeKind } from '../src/sim/data/foes.ts'
import { describe as caption } from '../src/sound/captions.ts'
import { danger } from '../src/sound/recipes.ts'
import { arena, hunting, put, run } from './sim-arena.ts'

// 音を消していても、襲われる前に字幕で気づける。すべての敵を実際に戦わせて、傷を受けた時に遡って調べる。
const ahead = { least: 5, most: 100 }
describe('攻撃の前の字幕', () => {
  it('どの敵の攻撃も、当たる前に、向きの分かる危険な音の字幕が出ている', () => {
    const silent: string[] = [],
      landed: string[] = []
    const cast = keysOf(foes).flatMap((kind): { kind: FoeKind; who?: string }[] =>
      kind === 'deserter' ? Object.keys(bandArms).map((who) => ({ kind, who })) : [{ kind }],
    )
    for (const { kind, ...o } of cast) {
      if (!foes[kind].blows.length) continue
      const g = arena({ water: () => 0.2 }),
        h = g.state.hero
      const f = put(g, kind, 5, 0.5, { ...hunting(g), ...o })
      const heard: number[] = []
      let hits = 0
      for (let t = 0; t < 60 * 30; t++) {
        h.hp = 100
        h.wounds = []
        f.hp = Math.max(f.hp, foes[kind].hp * 0.4)
        const { cues } = run(g, 1)
        if (100 - h.hp > 2.5) {
          hits++
          const told = heard.some((v) => g.tick - v >= ahead.least && g.tick - v <= ahead.most)
          if (!told) silent.push(`${kind} ${f.act?.name ?? '-'} ${g.tick - (heard.at(-1) ?? 0)}`)
        }
        for (const c of cues)
          if (
            c.who === kind &&
            caption(c) &&
            danger(c) >= 0.3 &&
            Math.hypot(c.x - h.x, c.y - h.y) < 40
          )
            heard.push(g.tick)
      }
      if (hits) landed.push(kind)
    }
    // 小さな群れと、場所を選ぶボスは、ここでは大きな傷を負わせない。
    expect(landed.length).toBeGreaterThanOrEqual(25)
    expect([...new Set(silent)]).toEqual([])
  })
})
