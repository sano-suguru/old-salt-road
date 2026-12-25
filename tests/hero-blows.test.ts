import { describe, expect, it } from 'vitest'
import { items, itemOf, type ItemId } from '../src/sim/data/items.ts'
import { middle } from '../src/sim/doors.ts'
import type { Game } from '../src/sim/game.ts'
import type { Input } from '../src/sim/input.ts'
import type { Foe } from '../src/sim/state.ts'
import { armOf } from '../src/sim/strike.ts'
import { keysOf } from '../src/core/keys.ts'
import { arena, dummy, floor, mid, put, raise, run, wall, type Arena } from './sim-arena.ts'

// 主人公の攻撃が、いつ、誰に当たるか。
const melee = keysOf(items).filter((id) => itemOf(id).weapon)
function armed(id: ItemId, o: Arena = {}) {
  const g = arena(o)
  g.state.hero.right = { id, n: 1, wear: 1 }
  delete g.state.hero.left
  return g
}
const swing = (kind: 'attack' | 'heavy', o: Partial<Input> = {}) => ({
  [kind]: true,
  aimed: true,
  aim: 0,
  ...o,
})
// 1回だけ振り、体力が減った tick を記録する。相手には、置いた姿勢を保たせる。
function strike(g: Game, f: Foe, kind: 'attack' | 'heavy' = 'heavy', o: Partial<Input> = {}) {
  const hits: number[] = []
  let hp = f.hp,
    act = 0
  const { x, y, facing, guard, aware } = f
  run(
    g,
    90,
    (t) => (t ? {} : swing(kind, o)),
    () => {
      if (f.hp < hp) hits.push(g.state.hero.act?.t ?? act)
      hp = f.hp
      act = g.state.hero.act?.t ?? act
      Object.assign(f, { x, y, facing, guard, aware, mind: 'idle' })
      return false
    },
  )
  return hits
}
const strong = { ...dummy(), hp: 1e6, aware: 0.9, guard: false }

const hurt = (open: boolean) => {
  const g = armed('sword', {
      lay: (s) => {
        s.door('a', mid.x + 0.8, mid.y, 0, { open })
      },
    }),
    f = put(g, 'walker', 1.4, 0, strong)
  strike(g, f, 'heavy')
  return f.hp < strong.hp
}

const spot = (a: number) => [1.3 * Math.cos(a), 1.3 * Math.sin(a)] as const
const weary = (broken: boolean) => {
  const g = armed('sword'),
    f = put(g, 'troll', 1.5, 0, strong)
  if (broken) g.state.hero.wounds.push({ kind: 'break', part: 'arm', grade: 1, since: 0, rot: 0 })
  const [at] = strike(g, f)
  return { at: at!, harm: strong.hp - f.hp }
}

const halted = (id: ItemId) => {
  const g = armed(id),
    f = put(g, 'walker', 1, 0, strong)
  f.act = { name: 'grab', t: 0, beat: [200, 4, 20], struck: [], aim: Math.PI }
  strike(g, f, 'attack')
  return f.act?.beat[0]
}

const cutUnseen = (aware: number) => {
  const g = armed('sword'),
    f = put(g, 'walker', 1.2, 0, { ...strong, facing: 0, aware })
  strike(g, f)
  return strong.hp - f.hp
}

const cutShield = (turn: number, guard: boolean) => {
  const g = armed('sword'),
    f = put(g, 'armored', 1.2, 0, { ...strong, facing: turn, guard })
  strike(g, f)
  return strong.hp - f.hp
}

const cutAt = (turn: number, height: number) => {
  const g = armed('mace'),
    f = put(g, 'armored', 1.2, 0, { ...strong, facing: turn })
  strike(g, f, 'heavy', { height })
  return strong.hp - f.hp
}

describe('主人公の攻撃', () => {
  it.each(melee)('%sを一度振っても、同じ敵には一度しか当たらない', (id) => {
    for (const kind of ['attack', 'heavy'] as const) {
      const g = armed(id),
        f = put(g, 'troll', 1.5, 0, strong)
      expect(strike(g, f, kind), kind).toHaveLength(1)
    }
  })
  it.each(melee)('%sは、振りかぶっている間と戻す間には当たらない', (id) => {
    const g = armed(id),
      { heavy } = armOf(g.state.hero),
      f = put(g, 'troll', 1.5, 0, strong)
    const [at] = strike(g, f)
    expect(at).toBeGreaterThanOrEqual(heavy.beat[0])
    expect(at).toBeLessThanOrEqual(heavy.beat[0] + heavy.beat[1])
  })
  it('届かない所と、背中の側の敵には当たらない', () => {
    for (const [x, y] of [
      [3.2, 0],
      [-1.1, 0],
      [0, 1.4],
    ] as const) {
      const g = armed('sword'),
        f = put(g, 'walker', x, y, strong)
      strike(g, f)
      expect(f.hp, `${x},${y}`).toBe(strong.hp)
    }
  })
  it('横に広く振ると、左右に離れた2体の両方に当たる', () => {
    for (const side of [1, -1]) {
      const g = armed('sword'),
        a = put(g, 'walker', 0.9, 0.95 * side, strong),
        b = put(g, 'walker', 1, -0.95 * side, strong)
      strike(g, a, 'attack')
      expect([a.hp < strong.hp, b.hp < strong.hp]).toEqual([true, true])
    }
  })
  it.each(['sword', 'greataxe', 'mace'] as const)(
    '%sが1体に当たっても、刃の通る所にいるもう1体が助かることはない',
    (id) => {
      const turns = [-0.9, -0.5, 0.5, 0.9]
      const alone = turns.filter((a) => {
        const g = armed(id),
          f = put(g, 'walker', ...spot(a), strong)
        return strike(g, f, 'attack').length
      })
      expect(alone.length).toBeGreaterThan(1)
      for (const a of alone)
        for (const b of alone) {
          if (Math.abs(a - b) < 0.6) continue
          const g = armed(id),
            f = put(g, 'walker', ...spot(a), strong),
            o = put(g, 'walker', ...spot(b), strong)
          strike(g, f, 'attack')
          expect([f.hp < strong.hp, o.hp < strong.hp], `${a}と${b}`).toEqual([true, true])
        }
    },
  )
  it('壁の向こうの敵には当たらない', () => {
    const g = armed('sword', { lay: (s) => s.wall(wall(0.8, 0, 0.05, 3)) }),
      f = put(g, 'walker', 1.4, 0, strong)
    strike(g, f)
    expect(f.hp).toBe(strong.hp)
  })
  it('閉じた戸の向こうには当たらず、開けた戸の向こうには当たる', () => {
    expect(hurt(false)).toBe(false)
    expect(hurt(true)).toBe(true)
  })
  it('上の階の床と、頭より高く飛ぶ敵には当たらない', () => {
    const g = armed('sword')
    raise(g, floor(1.6, 0, 3, 0.9))
    const up = put(g, 'walker', 1.4, 0, { ...strong, z: 3 })
    expect(up.z).toBe(3)
    strike(g, up)
    expect(up.hp).toBe(strong.hp)
    const h = armed('sword'),
      bird = put(h, 'harpy', 1.2, 0, { ...strong, aloft: 4 })
    strike(h, bird)
    expect(bird.hp).toBe(strong.hp)
  })
  it('降りてきた鳥には、剣が届く', () => {
    const g = armed('sword'),
      f = put(g, 'harpy', 1.2, 0, { ...strong, aloft: 1 })
    strike(g, f)
    expect(f.hp).toBeLessThan(strong.hp)
  })
  it('背中と膝の弱い敵は、正面より背中と膝から打つ方が深く傷つく', () => {
    const front = cutAt(Math.PI, 0)
    expect(front).toBeGreaterThan(0)
    expect(cutAt(0, 0)).toBeGreaterThan(front)
    expect(cutAt(Math.PI, -1)).toBeGreaterThan(front)
  })
  it('盾を構えた敵の正面には通りにくく、背中には通る', () => {
    expect(cutShield(Math.PI, true)).toBeLessThan(cutShield(Math.PI, false) * 0.3)
    expect(cutShield(0, true)).toBe(cutShield(0, false))
  })
  it('気づいていない敵への不意打ちは、気づいた敵より深く入る', () => {
    expect(cutUnseen(0)).toBeGreaterThan(cutUnseen(1))
  })
  it('大斧は、掴もうとする死者をよろめかせて止める。小刀では止まらない', () => {
    expect(halted('greataxe')).not.toBe(200)
    expect(halted('knife')).toBe(200)
  })
  it('武器は敵に当てると傷み、使い切ると折れて素手になる', () => {
    const g = armed('sword'),
      { hero } = g.state,
      f = put(g, 'troll', 1.2, 0, strong)
    const blow = () => {
      const { hp } = f
      Object.assign(hero, { x: mid.x, y: mid.y })
      strike(g, f)
      return hp - f.hp
    }
    blow()
    expect(hero.right!.wear).toBeLessThan(1)
    hero.right!.wear = 0.001
    const last = blow(),
      fists = blow()
    expect(fists).toBeLessThan(last)
    expect(fists).toBeGreaterThan(0)
  })
  it('空振りでは武器が傷まない', () => {
    const g = armed('sword')
    run(g, 60, (t) => (t ? {} : swing('heavy')))
    expect(g.state.hero.right!.wear).toBe(1)
  })
  it('息が切れると振れない', () => {
    const g = armed('greataxe'),
      f = put(g, 'troll', 1.5, 0, strong)
    g.state.hero.breath = 1
    run(g, 1, swing('heavy'))
    expect(g.state.hero.act).toBeUndefined()
    expect(f.hp).toBe(strong.hp)
  })
  it('腕を折ると、振り下ろすまでが遅くなり、浅くしか入らない', () => {
    expect(weary(true).at).toBeGreaterThan(weary(false).at)
    expect(weary(true).harm).toBeLessThan(weary(false).harm)
  })
  it('戸を斬り続けると壊れて、通れるようになる', () => {
    const g = armed('greataxe', {
        lay: (s) => {
          s.door('a', mid.x + 1.2, mid.y, 0)
        },
      }),
      p = middle(g.site.doors[0]!)
    for (let i = 0; i < 12; i++) {
      g.state.hero.breath = 100
      run(g, 60, (t) => (t ? {} : swing('heavy')))
    }
    expect(g.space.ray(0, { x: mid.x, y: mid.y, z: 1 }, { ...p, x: p.x + 1, z: 1 })).toBe(1)
  })
})
