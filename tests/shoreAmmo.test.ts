import { expect, test } from 'vitest'
import { label, stack } from '../src/game/catalog'
import { transfer } from '../src/game/inventory'
import { pos } from '../src/game/model'
import { start, step } from '../src/game/simulation'
import { parse } from '../src/save/check'
import { blocked } from '../src/world/space'
import { at, water } from '../src/world/terrain'
import { reach } from '../src/ui/interact'

// 07B。運河の岸に沿って斜めに放つ。射線直下の最後の乾いた地面には
// 木箱があるため、歩いて拾える場所はその手前で終わる。
for (const [item, ammo, ticks, range] of [
  ['bow', 'arrow', 24, 18],
  ['longbow', 'arrow', 38, 28],
  ['crossbow', 'bolt', 107, 24],
  ['javelin', 'javelin', 18, 12],
  ['sling', 'stone', 21, 14],
] as const)
  test('07B ' + label(item) + 'の飛翔中に再開。運河の音と拾える岸は別の場所', () => {
    const spawn = at(1800, 1613)
    let g = start(
      {
        spawn,
        actors: [],
        houses: [],
        roads: [],
        props: [
          {
            ...at(1803.4, 1613.5),
            kind: 'crate',
            id: 'bank',
            name: '木箱',
            w: 1.2,
            h: 1,
            hp: 40,
            items: [],
          },
        ],
      },
      518,
      '工兵',
    )
    const throwing = item === 'javelin'
    g.player.items = [
      { ...stack('pack', 'bag'), slot: 'bag' },
      { ...stack('weapon', item), slot: 'hand' },
      ...(throwing ? [] : [stack('round', ammo)]),
    ]
    const dx = Math.sqrt(15) / 4
    const hit = at(spawn.x + range * dx, spawn.y + range / 4)
    const input = { x: 0, y: 0, run: false, guard: true, attack: false, push: false, aim: hit }
    for (let i = 0; i < ticks; i++) step(g, input)
    step(g, { ...input, attack: true })
    for (let i = 0; i < 9; i++) step(g, { ...input, guard: false, x: -1 })
    expect(g.shots).toHaveLength(1)
    const shot = g.shots[0]!
    expect(water(shot.x, shot.y)).toBe('canal')
    const original = g
    g = parse(JSON.stringify(original))
    for (let i = 0; i < 16; i++) {
      step(g, { ...input, guard: false, x: -1 })
      step(original, { ...input, guard: false, x: -1 })
    }
    expect(g.shots).toHaveLength(0)
    expect(g.props).toEqual(original.props)
    const noise = g.noises.find((n) => n.name === (item === 'sling' ? '石の着水音' : '着弾'))!
    expect(noise.x).toBeCloseTo(hit.x)
    expect(noise.y).toBeCloseTo(hit.y)
    const bags = g.props.filter((b) => b.kind === 'bag')
    if (item === 'sling') {
      expect(bags).toHaveLength(0)
      return
    }
    expect(bags).toHaveLength(1)
    const bag = bags[0]!
    expect(blocked(g, bag), JSON.stringify(pos(bag))).toBe(false)
    expect(bag.x).toBeGreaterThan(1802.4)
    expect(bag.x).toBeLessThanOrEqual(1802.5)
    expect(bag.y).toBeCloseTo(1613 + (bag.x - 1800) / Math.sqrt(15))
    for (let i = 0; i < 50; i++) step(g, { ...input, guard: false, x: 1 })
    expect(reach(g)).toContain(bag)
    const round = bag.items[0]!
    transfer(g, round.id, bag)
    expect(g.props.some((b) => b.kind === 'bag')).toBe(false)
    expect(g.player.items.filter((s) => s.item === ammo)).toHaveLength(1)
    if (throwing) expect(round).toMatchObject({ id: 'weapon', wear: 24 })
  })
