import { describe, expect, it } from 'vitest'
import { foeOf } from '../src/sim/data/foes.ts'
import { strikeHero } from '../src/sim/foes/blow.ts'
import { die, harmHero } from '../src/sim/hurt.ts'
import { succeed } from '../src/sim/story.ts'
import { arena, at, carry, order, put, run } from './sim-arena.ts'

const g0 = () => arena({ cls: 'knight' })
describe('動作の途中で押した持ち物', () => {
  it('武器を振り終えてから、包帯を巻き始める', () => {
    const g = g0(),
      { hero } = g.state
    carry(g, 'bandage*2')
    hero.quick[1] = 'bandage'
    hero.wounds.push({ kind: 'cut', part: 'arm', grade: 0.6, rot: 0, since: 0, dressed: false })
    run(g, 2, { attack: true })
    expect(hero.act?.name).toBe('slash')
    run(g, 1, { commands: [{ do: 'quick', slot: 1 }] })
    run(g, 45)
    expect(hero.task?.act).toBe('treat')
  })
  it('掴まれている間は、使えない理由を示す', () => {
    const g = g0(),
      { hero } = g.state,
      f = put(g, 'walker', 0.8, 0)
    carry(g, 'bandage*2')
    hero.held = { by: f.id, t: 0, pull: 100, full: 100 }
    order(g, { do: 'quick', slot: 1 })
    expect(g.news.some((n) => n.kind === 'say')).toBe(true)
  })
})
describe('死因', () => {
  it.each([
    ['walker', 'bite', '歩く死者に噛まれて倒れた'],
    ['fire', 'burn', '火に焼かれて倒れた'],
    ['water', 'drown', '息が続かず、溺れた'],
    ['bleed', 'cold', '傷の血が止まらず、倒れた'],
    ['valve', 'crush', '閉じる弁に挟まれて倒れた'],
  ] as const)('%s', (by, how, text) => {
    const g = g0()
    g.state.hero.hp = 1
    harmHero(g, { harm: 90, how, by })
    expect(g.state.hero.cause).toBe(text)
  })
  it('起き上がった前の主人公に倒された時は、そう書く', () => {
    const g = g0(),
      { hero } = g.state
    die(g, { by: 'fire' })
    succeed(g, 'knight', { ...at(g), turn: 0 })
    const f = g.state.foes.find((o) => o.who === hero.cls)!
    Object.assign(f, { x: g.state.hero.x + 0.8, y: g.state.hero.y })
    delete f.dead
    g.active = [f]
    g.state.hero.hp = 1
    strikeHero(
      g,
      f,
      foeOf(f.kind),
      foeOf(f.kind).blows.find((b) => !b.grip)!,
    )
    expect(g.state.hero.cause).toContain('起き上がった前の主人公に')
  })
})
