import { describe, expect, it } from 'vitest'
import { count } from '../src/sim/bag.ts'
import type { Game } from '../src/sim/game.ts'
import { die } from '../src/sim/hurt.ts'
import { regionAt } from '../src/sim/map.ts'
import { offers } from '../src/sim/offers.ts'
import { rise, toll } from '../src/sim/rise.ts'
import { classes, stageOf } from '../src/sim/state.ts'
import { roads } from '../src/world/chart.ts'
import { curved } from '../src/world/land.ts'
import { wakeOf, wakes } from '../src/world/regions/wakes.ts'
import type { Pos } from '../src/world/site.ts'
import { regionNames } from '../src/ui/words.ts'
import { arena, at, calm, carry, mid, reload, run, use, village } from './sim-arena.ts'

const fallen = (g: Game) => {
  run(g, 2)
  die(g, { by: 'walker' })
  run(g, 100)
  rise(g)
  return g
}
const awake = (g: Game) => run(g, 200, {}, () => !g.state.hero.act)

describe('倒れた後', () => {
  it.each([
    [21, 30],
    [3, 6],
    [10, 17],
    [18, 30],
  ])('%i時に倒れると、%i時に目を覚ます', (died, wakes_) => {
    const g = arena({ time: 48 + died })
    g.state.hero.dead = g.tick
    rise(g)
    expect(g.state.time).toBe(48 + wakes_)
  })
  it.each(classes)('%sは同じ人のまま、手の物と着ている物を持って起き上がる', (cls) => {
    const g = arena({ cls }),
      old = structuredClone(g.state.hero)
    fallen(g)
    const { hero } = g.state
    expect(hero.cls).toBe(cls)
    expect([hero.right?.id, hero.left?.id, hero.back?.id]).toEqual([
      old.right?.id,
      old.left?.id,
      old.back?.id,
    ])
    expect(Object.keys(hero.wear)).toEqual(Object.keys(old.wear))
    expect(hero.quick).toEqual(old.quick)
    expect([hero.hp, hero.wounds]).toEqual([100, []])
    expect(g.state.drops).toEqual([])
    expect(g.state.foes).toEqual([])
  })
  it('袋は倒れた所に残り、1回の行動で全部戻る', () => {
    const g = arena()
    carry(g, 'bread*2', 'bandage*3', 'ring')
    fallen(g)
    expect(g.state.hero.bag).toEqual([])
    const [sack] = g.state.sacks
    expect(Math.hypot(sack!.x - mid.x, sack!.y - mid.y)).toBeLessThan(1)
    awake(g)
    Object.assign(g.state.hero, { x: mid.x + 0.6, y: mid.y })
    run(g, 1)
    expect(offers(g)[0]!.act).toBe('sack')
    use(g, 'sack', String(sack!.id))
    const { bag } = g.state.hero
    expect(['bread', 'bandage', 'ring'].map((id) => count(bag, id))).toEqual([2, 3, 1])
    expect(g.state.sacks).toEqual([])
  })
  it('拾う前にまた倒れても、前の袋は消えない。保存しても残る', () => {
    let g = arena()
    carry(g, 'ring')
    fallen(g)
    awake(g)
    Object.assign(g.state.hero, { x: mid.x + 30, y: mid.y })
    carry(g, 'bread')
    fallen(g)
    // 何も持たずに倒れた時は、空の袋を残さない。
    awake(g)
    fallen(g)
    g = reload(g)
    expect(g.state.sacks.map((s) => s.load.map((v) => v.id))).toEqual([['ring'], ['bread']])
  })
  it('倒れたまま保存しても、開き直して起き上がれば、手の物が戻る', () => {
    const g = arena()
    run(g, 2)
    die(g, { by: 'walker' })
    run(g, 5)
    const next = reload(g)
    rise(next)
    expect(next.state.hero.right?.id).toBe('sword')
    expect(next.state.hero.left?.id).toBe('shield')
  })
  it('体の変化は少し進むが、倒れるだけでは最後の段階に届かず、時間がたてば引く', () => {
    const g = arena()
    const first = g.state.hero.vein
    fallen(g)
    expect(g.state.hero.vein - first).toBeCloseTo(toll.vein, 0)
    for (let i = 0; i < 20; i++) fallen(g)
    expect(g.state.hero.vein).toBeLessThanOrEqual(toll.most)
    expect(stageOf(g.state.hero.vein)).toBe(3)
    expect(g.state.hero.scar).toBe(0)
    const most = g.state.hero.vein
    awake(g)
    g.state.time += 20
    run(g, 60)
    expect(g.state.hero.vein).toBeLessThanOrEqual(most)
    // 血を飲んで先へ進んでいた体は、倒れても戻らない。
    g.state.hero.vein = 92
    fallen(g)
    expect(g.state.hero.vein).toBeGreaterThan(91)
  })
  it('深い水で倒れても、袋は歩いて取れる岸に残る', () => {
    const g = arena({
      height: (x) => (x > mid.x + 3 ? -3 : 0),
      water: (x) => (x > mid.x + 3 ? 0 : undefined),
    })
    carry(g, 'ring')
    run(g, 200, { mx: 1 }, () => g.state.hero.x > mid.x + 6)
    fallen(g)
    const [sack] = g.state.sacks
    expect(sack!.x).toBeLessThan(mid.x + 4)
    expect(g.space.depth(sack!)).toBeLessThan(0.5)
  })
  it('飢えて倒れても、歩き出せるだけは回復している', () => {
    const g = arena()
    Object.assign(g.state.hero, { food: 0, drink: 0, warm: 5, tired: 98 })
    fallen(g)
    awake(g)
    const { x } = g.state.hero
    run(g, 60, { mx: 1, run: true })
    expect(g.state.hero.x - x).toBeGreaterThan(4)
    expect(g.state.hero.hp).toBe(100)
  })
})

// 倒れた時に近くの敵がいると結果が揺れるので、配置の敵は出さない。
const island = () => {
  const g = village('knight', false)
  for (const s of g.site.seats) g.state.spent[s.id] = 1
  g.state.night.waves = []
  return g
}
const lands = [...Object.keys(wakes), 'heart']
describe('目を覚ます所', () => {
  it('地図に名前のある土地のすべてにある', () => {
    expect(new Set([...lands, 'road'])).toEqual(new Set(Object.keys(regionNames)))
  })
  it('乾いた平らな所で、街道まで歩いて出られる', () => {
    const g = island(),
      line = roads.flatMap((r) => curved(r.path, 2))
    for (const [id, list] of Object.entries(wakes))
      for (const p of list) {
        const z = g.space.ground(0, p.x, p.y),
          from = { layer: 0, x: p.x, y: p.y, z }
        expect(g.space.stand(0, p.x, p.y, z + 0.3), `${id} 足元`).toBeCloseTo(z, 1)
        expect(g.space.free(0, p.x, p.y, z, 0.3), `${id} 隙間`).toBe(true)
        expect(g.space.depth(from), `${id} 水`).toBeLessThan(0.05)
        const road = line.toSorted(
          (a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y),
        )[0]!
        const to = { layer: 0, ...road, z: g.space.ground(0, road.x, road.y) }
        if (Math.hypot(p.x - to.x, p.y - to.y) < 1.5) continue
        const end = g.router
          .find(from, to, { r: 0.28, tall: 1.7, climb: false, most: 9000, within: 1.5 })
          ?.at(-1)
        expect(end, `${id} 道`).toBeDefined()
        expect(Math.hypot(end!.x - to.x, end!.y - to.y), `${id} 道`).toBeLessThan(2.5)
      }
  })
})
describe('どの土地のどこで倒れても', () => {
  // その土地の置き場、使う所、敵のいる所と、地下の口。どれも歩いて着けることは reach のテストで確かめている。
  const spots = (g: Game, id: string) => {
    const own = (p: Pos & { id: string }) =>
      p.id.split('/')[1] === id && g.site.shown(p as { when?: string })
    const all: (Pos & { id: string })[] = [
      ...g.site.stores,
      ...g.site.posts.filter((p) => p.use !== 'parade'),
      ...g.site.seats.filter((s) => !s.id.includes('/afloat/')),
      ...g.site.passages.flatMap((p) => [
        { ...p.a, id: p.id },
        { ...p.b, id: p.id },
      ]),
    ].filter(own)
    return all.filter((_, i) => i % Math.max(1, Math.floor(all.length / 40)) === 0)
  }
  it.each(lands)('%s で起き上がり、袋を取り戻せる', (id) => {
    const g = island(),
      list = spots(g, id),
      bad: string[] = []
    expect(list.length).toBeGreaterThan(5)
    for (const p of list) {
      // 物の隣の、立てる所へ行く。
      const h = g.state.hero
      let ok = false
      for (let r = 0; r < 2.4 && !ok; r += 0.3)
        for (let k = 0; k < 12 && !ok; k++) {
          const x = p.x + Math.cos((k * Math.PI) / 6) * r,
            y = p.y + Math.sin((k * Math.PI) / 6) * r,
            z = g.space.stand(p.layer, x, y, p.z + 0.3)
          if (Math.abs(z - p.z) > 1 || !g.space.free(p.layer, x, y, z, 0.3)) continue
          Object.assign(h, { layer: p.layer, x, y, z })
          ok = true
        }
      if (!ok) continue
      delete h.act
      delete h.trod
      g.state.sacks = []
      g.state.foes = []
      carry(g, 'ring', 'bread*2')
      calm(g)
      run(g, 1)
      die(g, { by: 'walker' })
      run(g, 30)
      const land = regionAt(g),
        died = at(g)
      rise(g)
      const now = g.state.hero,
        [sack] = g.state.sacks
      const to = wakeOf(g.site, land, died)
      if (Math.hypot(now.x - to.x, now.y - to.y) > 0.1) bad.push(`${p.id} 起きた所が違う`)
      if (land !== 'road' && land !== 'heart' && now.layer) bad.push(`${p.id} 地下で起きた`)
      if (!sack) {
        bad.push(`${p.id} 袋がない`)
        continue
      }
      // 倒れた所から手が届く。水の中で倒れた時は、残った岸から拾う。
      delete now.act
      const { layer, x, y, z } = g.space.depth(died) > 0.5 ? sack : died
      Object.assign(now, { layer, x, y, z })
      run(g, 1)
      if (!offers(g).some((o) => o.act === 'sack' && !o.why)) {
        bad.push(
          `${p.id} 袋に手が届かない (${sack.x - died.x}, ${sack.y - died.y}, ${sack.z - died.z})`,
        )
        continue
      }
      use(g, 'sack', String(sack.id))
      if (count(g.state.hero.bag, 'ring') !== 1) bad.push(`${p.id} 中身が戻らない`)
    }
    expect(bad).toEqual([])
  })
})
it('床が抜けると、上に残した袋も下へ落ちて、手が届く', () => {
  const g = arena()
  g.state.sacks = [{ id: 1, layer: 0, x: mid.x + 4, y: mid.y, z: 4, load: [{ id: 'ring', n: 1 }] }]
  run(g, 100)
  expect(g.state.sacks[0]!.z).toBeCloseTo(0, 1)
})
it('30回倒れても、起き上がるたびに体は動き、同じ世界を歩ける', () => {
  const g = island()
  let { time } = g.state
  for (let i = 0; i < 30; i++) {
    die(g, { by: 'walker' })
    run(g, 5)
    rise(g)
    awake(g)
    expect(g.state.time).toBeGreaterThan(time)
    time = g.state.time
    expect(g.state.hero.hp).toBe(100)
    const from = at(g)
    let far = 0
    for (let k = 0; k < 8 && far < 2; k++) {
      Object.assign(g.state.hero, from)
      run(g, 40, { mx: Math.cos((k * Math.PI) / 4), my: Math.sin((k * Math.PI) / 4) })
      far = Math.hypot(g.state.hero.x - from.x, g.state.hero.y - from.y)
    }
    expect(far, `${i}回目`).toBeGreaterThan(2)
  }
  expect(() => reload(g)).not.toThrow()
})
