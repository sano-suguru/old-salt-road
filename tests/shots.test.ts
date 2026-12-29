import { describe, expect, it } from 'vitest'
import { count } from '../src/sim/bag.ts'
import { launch } from '../src/sim/strike.ts'
import type { Game } from '../src/sim/game.ts'
import type { Input } from '../src/sim/input.ts'
import {
  arena,
  bagAt,
  carry,
  dummy,
  floor,
  hunting,
  mid,
  press,
  put,
  raise,
  run,
  village,
  wall,
  type Arena,
} from './sim-arena.ts'

// 矢、太矢、投げる物。弾道の上で、最初に触れた物で止まる。
const tough = dummy({ hp: 1e5 })
function archer(o: Arena = {}, id: 'bow' | 'crossbow' = 'bow') {
  const g = arena({ cls: 'hunter', ...o })
  const ammo = id === 'bow' ? 'arrow' : 'bolt'
  g.state.hero.right = { id, n: 1, wear: 1, loaded: true }
  carry(g, `${ammo}*10`)
  return g
}
// 引ききってから放す。
function shoot(g: Game, o: Partial<Input> = {}, after = 60) {
  run(g, 27, { draw: true, aimed: true, aim: 0, ...o })
  run(g, after, { aimed: true, aim: 0, ...o })
}

const toss = (...bag: string[]) => {
  const g = arena()
  carry(g, 'firepot', ...bag)
  const f = put(g, 'walker', 5, 0, tough)
  press(g, {
    commands: [{ do: 'throw', index: 0 }],
    aimed: true,
    aim: 0,
    far: 5,
  })
  run(g, 90)
  return { left: count(g.state.hero.bag, 'firepot'), hurt: f.hp < 1e5 - 10 }
}

const hit = (lay?: Arena['lay']) => {
  const g = arena(lay ? { lay } : {}),
    { hero } = g.state,
    hits: number[] = []
  const p = { layer: 0, x: mid.x + 8, y: mid.y, z: 2 }
  launch(g, p, Math.PI, 'rock', {
    speed: 11,
    harm: 34,
    weight: 60,
    by: 'f0',
    to: { z: 0.8, d: 8 },
  })
  run(g, 90, {}, () => {
    if (hero.hurt === g.tick) hits.push(g.tick)
    return false
  })
  return hits.length
}

const harm = (ticks: number) => {
  const g = archer(),
    f = put(g, 'troll', 3, 0, tough)
  run(g, ticks, { draw: true, aimed: true, aim: 0 })
  run(g, 30, { aimed: true, aim: 0 })
  return 1e5 - f.hp
}

const hurt = (kind: string) => {
  const g = archer({ lay: (s) => s.wall(wall(5, 0, 0.1, 3, { z1: 1 })) }),
    f = put(g, kind, 5.7, 0, tough)
  shoot(g, { height: 1 })
  return f.hp < 1e5
}

describe('飛び道具', () => {
  it('升をまたぐ視線は低い柵を通り、矢は柵の縁に当たる', () => {
    const fence = wall(2.75, 0, 0.25, 1, { look: false, z1: 1 }),
      back = wall(5, 0, 0.25, 2),
      g = arena({ lay: (s) => s.wall(back) })
    g.space.set('fence', { boxes: [fence] })
    const a = { x: mid.x, y: mid.y + 1, z: 1 },
      b = { ...a, x: mid.x + 8 },
      found = { box: back }
    expect(g.space.ray(0, a, b, 'fly', found)).toBe(2.5 / 8)
    expect(found.box).toBe(fence)
    expect(g.space.ray(0, a, b, 'sight', found)).toBe(4.75 / 8)
    expect(found.box).toBe(back)
    expect(g.space.ray(0, a, { ...b, y: a.y + 1e-10 }, 'fly')).toBe(2.5 / 8)
    expect(g.space.ray(0, a, { ...b, y: a.y + 1e-8 }, 'fly')).toBe(4.75 / 8)
  })
  it('真下を向くと床が壁より手前で矢を止め、壁の記録も消える', () => {
    const block = wall(0, 0, 0.5, 0.5, { z1: 1 }),
      g = arena({ lay: (s) => s.wall(block) })
    raise(g, floor(0, 0, 2))
    const found = { box: block }
    expect(g.space.ray(0, { ...mid, z: 4 }, { ...mid, z: 0 }, 'fly', found)).toBe(0.5)
    expect(found.box).toBeUndefined()
  })
  it('一直線に並んだ敵のうち、手前の1体だけに矢が当たる', () => {
    const g = archer(),
      a = put(g, 'walker', 6, 0, tough),
      b = put(g, 'walker', 8, 0, tough)
    shoot(g)
    expect(a.hp).toBeLessThan(1e5)
    expect(b.hp).toBe(1e5)
    expect(g.state.shots).toEqual([])
  })
  it('壁と閉じた戸の向こうへは届かない', () => {
    const lays: NonNullable<Arena['lay']>[] = [
      (s) => s.wall(wall(3, 0, 0.1, 3)),
      (s) => {
        s.door('a', mid.x + 3, mid.y, 0)
      },
    ]
    for (const lay of lays) {
      const g = archer({ lay }),
        f = put(g, 'walker', 5, 0, tough)
      shoot(g)
      expect(f.hp).toBe(1e5)
      expect(Math.max(...g.state.drops.map((d) => d.x), 0)).toBeLessThan(mid.x + 3.3)
    }
  })
  it('腰までの塀の陰にいる背の低い敵には当たらず、立っている敵には塀を越えて当たる', () => {
    expect(hurt('rat')).toBe(false)
    expect(hurt('walker')).toBe(true)
  })
  it('空を飛ぶ敵を狙うと、その高さへ飛んで当たる', () => {
    const g = archer(),
      f = put(g, 'harpy', 9, 0, { ...tough, aloft: 4 })
    shoot(g)
    expect(f.hp).toBeLessThan(1e5)
  })
  it('建てた床の上にいる敵には、真下から矢が通らない', () => {
    const g = archer()
    raise(g, floor(4, 0, 3, 3))
    const f = put(g, 'walker', 2, 0, { ...tough, z: 3 })
    expect(f.z).toBe(3)
    shoot(g)
    expect(f.hp).toBe(1e5)
  })
  it('下の階で投げ上げた物は、天井を抜けて上の階へ届かない', () => {
    const g = village(),
      { hero } = g.state
    let tried = 0
    // 同じ間取りの家は1軒だけ確かめる。
    const plans = new Map(g.site.houses.map((h) => [h.item.part, h]))
    for (const house of plans.values())
      for (const low of house.rooms) {
        const { layer } = house.item,
          up = house.rooms.find((r) => r.z > low.z + 1.8),
          z = up && g.space.stand(layer, low.cx, low.cy, up.z + 0.1)
        if (!up || z! < up.z - 0.3) continue
        tried++
        const p = { layer, x: low.cx, y: low.cy, z: low.z + 1.5 }
        Object.assign(hero, { layer, x: p.x + 1, y: p.y, z: low.z })
        launch(g, p, 0, 'pot', {
          speed: 1,
          harm: 0,
          weight: 0,
          by: 'hero',
          to: { z: low.z + 0.1, d: 1.4 },
        })
        let pot
        for (let i = 0; i < 90 && !pot; i++) pot = run(g, 1).cues.find((c) => c.name === 'pot')
        expect(pot, String(house.id)).toBeDefined()
        expect(pot?.z, `${house.name}の${low.name}`).toBeLessThan(up.z)
      }
    expect(tried).toBeGreaterThan(0)
  })
  it('1射で矢は1本だけ減り、矢がなければ射られない', () => {
    const g = archer(),
      { bag } = g.state.hero
    shoot(g)
    expect(count(bag, 'arrow')).toBe(9)
    carry(g)
    shoot(g)
    expect(g.state.shots).toEqual([])
  })
  it('引きが浅いと、引ききった時より浅くしか刺さらない', () => {
    expect(harm(14)).toBeGreaterThan(0)
    expect(harm(14)).toBeLessThan(harm(27))
  })
  it('弩は、放った後に巻き上げ直すまで次を射られない', () => {
    const g = archer({}, 'crossbow'),
      { hero } = g.state
    let shots = 0
    const times: number[] = []
    run(
      g,
      260,
      (t) => ({ draw: t % 14 !== 13, aimed: true, aim: 0 }),
      () => {
        const left = 10 - count(hero.bag, 'bolt')
        if (left > shots) times.push(g.tick)
        shots = left
        return false
      },
    )
    expect(times.length).toBeGreaterThan(1)
    expect(times[1]! - times[0]!).toBeGreaterThan(70)
  })
  it('敵の投げた岩は、主人公に一度だけ当たって止まり、壁の陰には届かない', () => {
    expect(hit()).toBe(1)
    expect(hit((s) => s.wall(wall(4, 0, 0.2, 3, { z1: 5 })))).toBe(0)
  })
  it('投げた敵は、自分の投げた物に当たらない', () => {
    const g = arena(),
      f = put(g, 'troll', 10, 0, hunting(g))
    f.act = { name: 'throw', t: 0, beat: [30, 3, 26], struck: [], aim: Math.PI }
    run(g, 60, { mx: 0, my: 1, run: true })
    expect(f.hp).toBeGreaterThanOrEqual(420)
  })
  it.each(['pot', 'stone', 'firepot'])(
    '%sを遠くへ投げると、落ちた音を聞いた敵が、主人公ではなくそこを調べる',
    (id) => {
      const g = arena()
      carry(g, id, 'flint')
      const f = put(g, 'hound', 4, 12, { facing: 0 })
      press(g, {
        commands: [{ do: 'throw', index: bagAt(g, id) }],
        aimed: true,
        aim: Math.PI / 2,
        far: 12,
      })
      run(g, 60)
      expect(f.seen).toBeDefined()
      expect(Math.hypot(f.seen!.x - mid.x, f.seen!.y - (mid.y + 12))).toBeLessThan(3)
    },
  )
  it('火の壺は、火種がなければ減らず、あれば敵を燃やす', () => {
    expect(toss()).toEqual({ left: 1, hurt: false })
    expect(toss('flint')).toEqual({ left: 0, hurt: true })
  })
})

describe('矢の残り', () => {
  it('減った分は矢筒の見た目で伝え、文は残り1本になった時だけ出す', () => {
    const g = archer()
    carry(g, 'arrow*5')
    const said: string[] = []
    for (let n = 0; n < 5; n++) {
      g.state.hero.breath = 100
      said.push(...run(g, 27, { draw: true, aimed: true, aim: 0 }).said)
      said.push(...run(g, 30, { aimed: true, aim: 0 }).said)
    }
    expect(said.filter((s) => s.includes('矢'))).toEqual(['矢は、あと1本'])
  })
})
