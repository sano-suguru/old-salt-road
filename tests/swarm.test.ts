import { describe, expect, it } from 'vitest'
import { busOf } from '../src/sound/index.ts'
import { muffled } from '../src/sound/mixer.ts'
import { recipe } from '../src/sound/recipes.ts'
import { settle, swarmed, veiled } from '../src/view/swarm.ts'
import { arena, press, put, run } from './sim-arena.ts'

// 肉蝿にまとわりつかれた時の、画面と音。
const beset = () => {
  const g = arena()
  put(g, 'flies', 2.5, 0)
  run(g, 90)
  return g
}
const bus = (name: 'buzz' | 'growl' | 'open') => {
  const cue = { name, x: 0, y: 0, z: 0, loud: 9 }
  return busOf(cue, recipe(cue))
}

describe('肉蝿の群れ', () => {
  it('まとわりつくと視界と音が塞がり、止まっている群れや死んだ群れは塞がない', () => {
    const g = beset()
    expect(swarmed(g)).toBeGreaterThan(0.6)
    expect(veiled(18, swarmed(g))).toBeLessThan(9)
    const [f] = g.active
    f!.form['settled'] = 1
    expect(swarmed(g)).toBe(0)
    f!.form['settled'] = 0
    f!.dead = 0
    expect(swarmed(g)).toBe(0)
  })
  it('腕で払うと、しばらく晴れる', () => {
    const g = beset()
    press(g, { shove: true })
    run(g, 60)
    expect(swarmed(g)).toBeLessThan(0.1)
    run(g, 150)
    expect(swarmed(g)).toBeGreaterThan(0.5)
  })
  it('離れた後は、塞がる時よりゆっくり晴れて元の見え方に戻る', () => {
    expect(settle(0, 1, 0.1)).toBeGreaterThan(1 - settle(1, 0, 0.1))
    expect(veiled(18, 0)).toBe(18)
  })
  it('羽音と画面の音は、こもらせない', () => {
    expect([bus('buzz'), bus('growl'), bus('open')]).toEqual(['swarm', 'danger', 'screen'])
    expect(muffled(0)).toBeGreaterThan(15000)
    expect(muffled(1)).toBeLessThan(500)
  })
})
