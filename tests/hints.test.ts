import { describe, expect, it } from 'vitest'
import { die, wound } from '../src/sim/hurt.ts'
import { rise } from '../src/sim/rise.ts'
import { hints, nextHint } from '../src/ui/hints.ts'
import { arena, carry, hunting, put, run, village } from './sim-arena.ts'

describe('初めての時だけ出す案内', () => {
  it('倒れて起き上がると、操作の説明より先に、袋の在りかを知らせる', () => {
    const g = village()
    g.state.tick = 5000
    g.state.used.kills = 3
    die(g, { by: 'walker' })
    rise(g)
    expect(g.state.sacks).toHaveLength(1)
    // 起き上がるまでは、何も出さない。
    expect(nextHint(g, true, ['choose'])).toBeUndefined()
    run(g, 200, {}, () => !g.state.hero.act)
    expect(nextHint(g, true, ['choose'])?.id).toBe('sack')
  })
  it('追われている間に、身を守る操作と鼓動の使い方を知らせる', () => {
    const g = arena()
    put(g, 'walker', 3, 0, hunting(g))
    put(g, 'walker', -3, 0, hunting(g))
    const told: string[] = []
    for (let i = 0; i < 9; i++) {
      const h = nextHint(g, false, [])
      if (!h) break
      expect(h.quiet, h.id).toBeUndefined()
      told.push(h.id)
      g.state.hints.push(h.id)
    }
    for (const id of ['attack', 'behind', 'guard', 'quell']) expect(told).toContain(id)
  })
  it('知らせた案内は間を置かずに出し、操作の説明は今の案内に譲る', () => {
    const g = arena()
    g.state.tick = 5000
    expect(nextHint(g, true, [], false)).toBeUndefined()
    wound(g, 'cut', 'arm', 0.5)
    expect(nextHint(g, true, ['choose', 'bleed'], false)?.id).toBe('bleed')
    expect(nextHint(g, true, ['choose'])?.id).toBe('choose')
    expect(nextHint(g, false, ['choose'])).toBeUndefined()
  })
  it('初めての手当ては、動くと中断することもキーと一緒に知らせる', () => {
    const g = arena(),
      h = g.state.hero
    const prompt = () => nextHint(g, false, ['bleed'])?.text
    wound(g, 'cut', 'arm', 0.5)
    expect(prompt()).toBe('{quick2} で手当てをする。動くと手が離れる')
    h.quick[1] = 'torch'
    expect(prompt()).toBeUndefined()
    h.wounds[0]!.dressed = true
    h.quick[1] = 'bandage'
    expect(prompt()).toBeUndefined()
  })
  it('敵が迫っている間に出す案内には、操作の説明を混ぜない', () => {
    for (const h of hints) if (h.lesson) expect(h.quiet, h.id).toBe(true)
  })
  it.each([
    ['bow', 'arrow', 'bolt'],
    ['crossbow', 'bolt', 'arrow'],
  ])('%s の案内は、手にした弓に合う矢がある時だけ出す', (id, ammo, wrong) => {
    const g = arena()
    g.state.hero.right = { id, n: 1, wear: 1 }
    put(g, 'walker', 10, 0, hunting(g))
    carry(g, wrong)
    expect(nextHint(g, false, [])?.id).not.toBe('shoot')
    carry(g, ammo)
    expect(nextHint(g, false, [])?.id).toBe('shoot')
    g.state.hero.right.wear = 0
    expect(nextHint(g, false, [])?.id).not.toBe('shoot')
    g.state.hero.right.wear = 1
    expect(nextHint(g, false, [])?.id).toBe('shoot')
    carry(g)
    expect(nextHint(g, false, [])?.id).not.toBe('shoot')
  })
})
