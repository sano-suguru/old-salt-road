import { describe, expect, it } from 'vitest'
import { stackOf } from '../src/sim/bag.ts'
import { consume, tend } from '../src/sim/body.ts'
import type { Game } from '../src/sim/game.ts'
import { wound } from '../src/sim/hurt.ts'
import { stageOf } from '../src/sim/state.ts'
import { arena, calm, carry, order, run } from './sim-arena.ts'

// 神の血を使う度に体が変わる。軽いうちは戻せるが、最後の段階は戻らない。
const drink = (g: Game, n = 1) => {
  for (let i = 0; i < n; i++) {
    carry(g, 'bloodVial')
    order(g, { do: 'consume', index: 0 })
    run(g, 60, {}, () => !g.state.hero.act)
  }
}
const at = (vein: number) => {
  const g = arena()
  calm(g)
  g.state.hero.vein = vein
  return g
}

const left = (tonic: boolean) => {
  const g = at(50)
  if (tonic) {
    carry(g, 'tonic')
    order(g, { do: 'consume', index: 0 })
  }
  for (let i = 0; i < 1000; i++) {
    calm(g)
    tend(g, 0.01)
  }
  return g.state.hero.vein
}

const fed = (vein: number) => {
  let sum = 0
  for (let i = 0; i < 30; i++) {
    const g = at(vein)
    g.state.seed = i
    g.state.hero.food = 30
    g.state.hero.bag = [stackOf('bread', 1, g.state.time)]
    consume(g, 0)
    sum += g.state.hero.food
  }
  return sum
}

describe('神の血', () => {
  it('神の血の瓶は、体力を戻し、切り傷と骨折を治す', () => {
    const g = arena(),
      { hero } = g.state
    calm(g)
    hero.hp = 30
    wound(g, 'cut', 'arm', 0.6)
    wound(g, 'break', 'leg', 0.4)
    drink(g)
    expect(hero.hp).toBeGreaterThan(80)
    expect(hero.wounds).toEqual([])
    expect(g.state.used.blood).toBe(1)
  })
  it('使うたびに段階が進み、進む時に言葉で知らせる', () => {
    const g = arena(),
      { hero } = g.state
    calm(g)
    const stages: number[] = []
    for (let i = 0; i < 6; i++) {
      carry(g, 'bloodVial')
      const old = stageOf(hero.vein),
        log = order(g, { do: 'consume', index: 0 }, 60),
        now = stageOf(hero.vein)
      stages.push(now)
      // 傷が塞がる知らせのほかに、体の変わり目の知らせが出る。
      if (now > old) expect(log.said.length).toBeGreaterThan(1)
    }
    expect(stages).toEqual(stages.toSorted((a, b) => a - b))
    expect(stages.at(-1)).toBe(4)
  })
  it('段階が進むほど、食べ物を受け付けなくなる', () => {
    expect(fed(90)).toBeLessThan(fed(50))
    expect(fed(50)).toBeLessThan(fed(0))
  })
  it('使わずにいれば薄れ、薬を飲めば早く薄れる', () => {
    expect(left(false)).toBeLessThan(50)
    expect(left(true)).toBeLessThan(left(false) - 15)
  })
  it('最後の段階に達すると、薬でも時間でも元へ戻らない', () => {
    const g = at(80)
    drink(g)
    expect(stageOf(g.state.hero.vein)).toBe(4)
    carry(g, 'tonic*3')
    for (let i = 0; i < 3; i++) order(g, { do: 'consume', index: 0 }, 60)
    for (let i = 0; i < 5000; i++) {
      calm(g)
      tend(g, 0.01)
    }
    expect(stageOf(g.state.hero.vein)).toBe(4)
  })
})
