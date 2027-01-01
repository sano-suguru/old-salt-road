import { describe, expect, it } from 'vitest'
import { rng } from '../src/core/rng.ts'
import { load, stackOf } from '../src/sim/bag.ts'
import { allItems, isItem, itemOf } from '../src/sim/data/items.ts'
import { recipes } from '../src/sim/data/recipes.ts'
import type { Game } from '../src/sim/game.ts'
import { mendWith } from '../src/sim/gear.ts'
import { bleeding, harmHero, wound } from '../src/sim/hurt.ts'
import type { Command } from '../src/sim/input.ts'
import { apply } from '../src/sim/step.ts'
import type { Stack } from '../src/sim/state.ts'
import { hints } from '../src/ui/hints.ts'
import type { Site } from '../src/world/site.ts'
import { arena, at, bagAt, calm, carry, mid, order, run, use, type Arena } from './sim-arena.ts'

// 持ち物の出し入れ、装備、製作、修理。物が増えも消えもしない事を中心に確かめる。
const chest: Arena = {
  lay: (s: Site) => {
    s.store('c', '箱', { layer: 0, x: mid.x + 1, y: mid.y, z: 0 }, { fixed: ['bread*2', 'rope'] })
  },
}
// 世界にある物を、種類ごとに数える。
function census(g: Game) {
  const { hero } = g.state,
    out: Record<string, number> = {}
  const add = (s: Stack | undefined) => {
    if (s) out[s.id] = (out[s.id] ?? 0) + s.n
  }
  for (const s of [...hero.bag, hero.right, hero.left, hero.back]) add(s)
  for (const s of Object.values(hero.wear)) add(s)
  for (const d of g.state.drops) add(d.stack)
  for (const list of Object.values(g.state.stores)) for (const s of list) add(s)
  return out
}

describe('持ち物', () => {
  it.each(['knight', 'headsman', 'hunter', 'robber'] as const)(
    '%sが、どんな順で持ち替え、置き、拾い、しまっても、物は増えも消えもしない',
    (cls) => {
      for (let seed = 1; seed < 9; seed++) {
        const g = arena({ ...chest, cls }),
          r = rng(seed, 'gear')
        const box = g.site.stores[0]!.id
        use(g, 'store', box)
        carry(
          g,
          'greataxe',
          'shield',
          'lantern',
          'sword',
          'arrow*9',
          'mail',
          'helm',
          'bread*3',
          'flint',
          'hook',
        )
        order(g, { do: 'take', store: box, index: 0, n: 1 })
        const all = census(g)
        for (let t = 0; t < 120; t++) {
          const { hero } = g.state,
            index = r.int(hero.bag.length + 1),
            n = 1 + r.int(4),
            hand = r.pick(['right', 'left', 'back'] as const)
          const c: Command = r.pick([
            { do: 'equip', index },
            { do: 'equip', index, hand },
            {
              do: 'unequip',
              slot: r.pick(['right', 'left', 'back', 'body', 'head', 'feet'] as const),
            },
            { do: 'swap' },
            { do: 'light' },
            { do: 'ground' },
            { do: 'drop', index, n },
            { do: 'put', store: box, index, n },
            { do: 'take', store: box, index: r.int(5), n },
            { do: 'use', act: 'pick', target: String(r.pick(g.state.drops)?.id ?? 0) },
          ] satisfies Command[])
          calm(g)
          // 画面を開いて止めている間と、動いている間の両方で行う。
          if (r() < 0.5) apply(g, c)
          else order(g, c, 1)
          expect(census(g), `種${seed} ${t}回目 ${JSON.stringify(c)}`).toEqual(all)
        }
      }
    },
  )
  it('両手の武器を持つと、盾は消えずに荷へ戻る', () => {
    const g = arena()
    carry(g, 'greataxe')
    order(g, { do: 'equip', index: 0 })
    expect(g.state.hero.right?.id).toBe('greataxe')
    expect(g.state.hero.left).toBeUndefined()
    expect(g.state.hero.bag.map((s) => s.id).toSorted()).toEqual(['shield', 'sword'])
  })
  it('遠くの箱からは、物を取り出せない', () => {
    const g = arena(chest),
      box = g.site.stores[0]!.id
    use(g, 'store', box)
    carry(g)
    g.state.hero.x -= 10
    order(g, { do: 'take', store: box, index: 0, n: 1 })
    expect(g.state.hero.bag).toEqual([])
  })
  it('持っている数より多くは、取り出せも置けもしない', () => {
    const g = arena(chest)
    carry(g, 'bread*2')
    order(g, { do: 'drop', index: 0, n: 5 })
    order(g, { do: 'drop', index: 0, n: -1 })
    order(g, { do: 'drop', index: 0, n: 0 })
    expect(g.state.hero.bag.map((s) => s.n)).toEqual([2])
  })
  it('武器、防具、荷はすべて重さに数える', () => {
    const g = arena()
    const heavy = load(g.state.hero)
    carry(g)
    const bare = load(g.state.hero)
    expect(bare).toBeLessThan(heavy)
    delete g.state.hero.wear.body
    expect(load(g.state.hero)).toBeLessThan(bare)
  })
})

// 台を置き、灯りをともして、作れる場所にする。
const shop = (at_: string | undefined) =>
  arena({
    time: 36,
    lay: (s) => {
      if (at_) s.post('w', at_, '作業場', { layer: 0, x: mid.x + 1, y: mid.y, z: 0 }, {})
    },
  })

const make = (g: Game, id: string) => {
  order(g, { do: 'make', recipe: id })
  return run(g, 1500, {}, () => !g.state.hero.task)
}

describe('製作と修理', () => {
  it('材料と道具がそろえば作れて、材料は書いてある数だけ減る', () => {
    // 火を使わない物は、どこでも、または作業台で作れる。
    const list = recipes.filter((r) => !r.at || r.at === 'bench')
    expect(list.length).toBeGreaterThan(0)
    for (const r of list) {
      const g = shop(r.at)
      delete g.state.hero.right
      delete g.state.hero.left
      delete g.state.hero.back
      carry(
        g,
        ...r.needs.map(([id, n]) => stackOf(id, n + 1, g.state.time)),
        ...(r.tools?.slice(0, 1) ?? []),
      )
      const old = census(g)
      make(g, r.id)
      const now = census(g)
      const want = { ...old }
      for (const [id, n] of r.needs) want[id] = want[id]! - n
      want[r.gives[0]] = (want[r.gives[0]] ?? 0) + r.gives[1]
      expect(now, r.id).toEqual(want)
    }
  })
  it('材料が足りない時は作れず、減りもせず、理由が分かる', () => {
    for (const r of recipes) {
      const g = shop(r.at)
      carry(g)
      const log = order(g, { do: 'make', recipe: r.id }, 5)
      expect(g.state.hero.task, r.id).toBeUndefined()
      expect(g.state.hero.bag, r.id).toEqual([])
      if (!r.at || r.at === 'bench') expect(log.said.length, r.id).toBeGreaterThan(0)
    }
  })
  it('設備の要る物は、設備のない所では作れない', () => {
    for (const r of recipes.filter((v) => v.at)) {
      const g = arena()
      carry(g, ...r.needs.map(([id, n]) => stackOf(id, n)), ...(r.tools?.slice(0, 1) ?? []))
      make(g, r.id)
      expect(bagAt(g, r.needs[0]![0]), r.id).toBeGreaterThanOrEqual(0)
    }
  })
  it('最後の包帯を巻いても血が残れば、手で押さえられることと、その鍵を知らせる', () => {
    const g = arena(),
      { hero } = g.state,
      told = () => hints.filter((h) => h.id === 'press' && h.when!(g)).length
    for (const part of ['arm', 'body', 'leg'] as const) wound(g, 'cut', part, 0.6)
    carry(g, 'bandage*2')
    const dress = () => order(g, { do: 'quick', slot: 1 }, 100).said
    expect(dress()).toContain('血が止まった。ほかの傷からは、まだ流れている')
    expect(told()).toBe(0)
    expect(dress()).toContain('血が止まった。ほかの傷は、手で押さえるしかない')
    expect(told()).toBe(1)
    // 包帯を巻いた時の鍵では、済んだことにしない。
    expect(hints.find((h) => h.id === 'press')!.by).toBeUndefined()
    const before = bleeding(hero)
    order(g, { do: 'quick', slot: 1 }, 130)
    expect(bleeding(hero)).toBeLessThan(before * 0.5)
  })
  it('作っている途中でやめると、材料は残る', () => {
    const g = arena()
    carry(g, 'cloth*2')
    order(g, { do: 'make', recipe: 'bandage' }, 10)
    expect(g.state.hero.task).toBeDefined()
    order(g, { do: 'stop' }, 200)
    expect(census(g)['cloth']).toBe(2)
    expect(bagAt(g, 'bandage')).toBe(-1)
  })
  it('傷んだ武器は、手入れで切れ味が戻る', () => {
    const g = arena(),
      { hero } = g.state
    hero.right!.wear = 0.2
    carry(g, ...mendWith(hero.right!).map(([id, n]) => stackOf(id, n)))
    order(g, { do: 'fix', slot: 'right' })
    run(g, 400, {}, () => !hero.task)
    expect(hero.right!.wear).toBeGreaterThan(0.4)
    expect(hero.bag).toEqual([])
  })
  it.each([
    ['left', 'shield'],
    ['body', 'mail'],
  ] as const)('傷んだ%s（%s）も、手入れで直り、受ける傷が減る', (slot, id) => {
    const g = arena(),
      { hero } = g.state,
      worn = { id, n: 1, wear: 0.1 }
    if (slot === 'left') hero.left = worn
    else hero.wear = { body: worn }
    const harm = () => {
      Object.assign(hero, { hp: 100, breath: 100, guard: slot === 'left', facing: 0, wounds: [] })
      harmHero(g, { harm: 40, how: 'slash', by: 'walker', from: Math.PI })
      return 100 - hero.hp
    }
    const bare = harm()
    worn.wear = 0.1
    Object.assign(hero, { guard: false, wounds: [], hp: 100, stagger: 0 })
    carry(g, ...mendWith(worn).map(([need, n]) => stackOf(need, n)))
    order(g, { do: 'fix', slot })
    run(g, 600, {}, () => !hero.task)
    expect(worn.wear).toBeGreaterThan(0.4)
    expect(hero.bag).toEqual([])
    if (slot === 'body') expect(harm()).toBeLessThan(bare * 0.9)
  })
  it('手入れを途中でやめると、材料は残る', () => {
    const g = arena(),
      { hero } = g.state
    hero.right!.wear = 0.2
    const need = mendWith(hero.right!)
    carry(g, ...need.map(([id, n]) => stackOf(id, n)))
    order(g, { do: 'fix', slot: 'right' }, 10)
    order(g, { do: 'stop' }, 5)
    expect(hero.right!.wear).toBeLessThan(0.3)
    for (const [id, n] of need) expect(census(g)[id], id).toBe(n)
  })
  it('傷む物は、どれも手入れの材料が決まっている', () => {
    for (const id of allItems()) {
      const d = itemOf(id)
      if (!d.weapon && !d.shield && !d.wear) continue
      const need = mendWith(stackOf(id))
      expect(need.length, id).toBeGreaterThan(0)
      for (const [part] of need) expect(isItem(part), `${id}に${part}`).toBe(true)
    }
  })
})

describe('灯り', () => {
  it('火種がなければ松明はつかず、理由が分かる', () => {
    const g = arena({ cls: 'hunter' })
    const { hero } = g.state
    delete hero.right
    carry(g, 'torch')
    const log = order(g, { do: 'light' })
    expect(log.said.length).toBeGreaterThan(0)
    expect(log.said.length).toBeGreaterThan(0)
    carry(g, 'torch', 'flint')
    order(g, { do: 'light' })
    expect(hero.left?.loaded).toBe(true)
  })
  it('灯りのために外した盾は、灯りをしまうか置くと、手に戻る', () => {
    const g = arena({ time: 46 })
    carry(g, 'torch*2', 'flint')
    expect(g.state.hero.left?.id).toBe('shield')
    order(g, { do: 'light' })
    expect(g.state.hero.left?.id).toBe('torch')
    order(g, { do: 'light' })
    run(g, 2)
    expect(g.state.hero.left?.id).toBe('shield')
    order(g, { do: 'light' })
    order(g, { do: 'ground' }, 5)
    run(g, 60)
    expect(g.state.hero.left?.id).toBe('shield')
    // 自分で外した盾は戻さない。
    order(g, { do: 'unequip', slot: 'left' })
    run(g, 2)
    expect(g.state.hero.left).toBeUndefined()
  })
  it('両手の武器を持ったままでも、火をつけて地面に置ける。置いた灯りは辺りを照らし、やがて燃え尽きる', () => {
    const g = arena({ cls: 'headsman', time: 46 })
    order(g, { do: 'ground' }, 5)
    expect(g.state.hero.right?.id).toBe('greataxe')
    const spot = at(g)
    expect(g.lamps.some((l) => Math.hypot(l.x - spot.x, l.y - spot.y) < 2)).toBe(true)
    g.state.drops[0]!.stack.wear = 0.001
    run(g, 200)
    expect(g.state.drops).toEqual([])
  })
  it('持って歩く松明は燃え尽き、次の1本は火をつけ直すまで暗い', () => {
    const g = arena({ time: 46 })
    order(g, { do: 'unequip', slot: 'left' })
    carry(g, 'torch*2', 'flint')
    order(g, { do: 'light' })
    g.state.hero.left!.wear = 0.0001
    const log = run(g, 60)
    expect(log.cues.some((c) => c.name === 'douse')).toBe(true)
    expect(g.state.hero.left?.loaded).toBe(false)
    expect(census(g)['torch']).toBe(1)
  })
  it('武器を振っている間に持ち替えを押しても、振り終えた後に持ち替わる', () => {
    const g = arena({ time: 36 }),
      { hero } = g.state
    calm(g)
    hero.back = { id: 'knife', n: 1, wear: 1 }
    const was = hero.right!.id
    run(g, 2, { attack: true })
    expect(hero.act).toBeDefined()
    order(g, { do: 'swap' })
    expect(hero.right!.id).toBe(was)
    run(g, 50)
    expect(hero.right!.id).toBe('knife')
    expect(hero.back?.id).toBe(was)
  })
})
