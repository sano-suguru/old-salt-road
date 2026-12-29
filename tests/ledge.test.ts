import { describe, expect, it } from 'vitest'
import { hourOf } from '../src/sim/state.ts'
import { succeed } from '../src/sim/story.ts'
import { swingMost } from '../src/sim/doors.ts'
import { drop, stackOf } from '../src/sim/bag.ts'
import { offers } from '../src/sim/offers.ts'
import { partOf } from '../src/world/site.ts'
import { Router } from '../src/world/route.ts'
import { at, go, run, use, village } from './sim-arena.ts'

// 都の南の城壁の上。町の側には手すりがない。
function above() {
  const g = village(),
    { hero } = g.state
  Object.assign(hero, { layer: 0, x: 925, y: 417.6 })
  hero.z = g.space.stand(0, hero.x, hero.y, 30)
  return g
}
describe('高い所の縁', () => {
  it('歩いている間は、落ちれば傷つく高さの縁で止まる', () => {
    const g = above(),
      { hero } = g.state,
      z = hero.z
    run(g, 90, () => ((hero.hp = 100), { my: -1, mx: 0.1 }))
    expect(hero.z).toBeCloseTo(z, 0)
  })
  it('台と階段の継ぎ目を斜めに歩いても、縁から落ちない', () => {
    const g = village(),
      { hero } = g.state
    for (const seat of g.site.seats) g.state.spent[seat.id] = 1
    // 森の門番の家の前の台から、下り階段の口の脇へ歩く。
    for (let k = 0; k < 12; k++) {
      const x = 1320.4 + k * 0.05
      Object.assign(hero, { layer: 0, x, y: 396.6, z: g.space.stand(0, x, 396.6, 7.6) })
      run(g, 60, go(1.3 + (k % 4) * 0.1))
    }
    expect(hero.hp).toBe(100)
  })
  it.each([
    ['弱く押されてよろめいた', 4.8, false],
    ['大きな敵に弾き飛ばされた', 7.2, true],
  ])('%s時に縁から落ちるか', (_, push, falls) => {
    const g = above(),
      { hero } = g.state,
      z = hero.z
    run(g, 40, { my: -1 })
    hero.stagger = 20
    hero.vy = -push
    run(g, 30)
    expect(hero.z < z - 3).toBe(falls)
  })
  it('走って進むと、飛び下りて傷つく', () => {
    const g = above(),
      { hero } = g.state,
      z = hero.z
    run(g, 90, { my: -1, mx: 0.1, run: true })
    expect(hero.z).toBeLessThan(z - 3)
    expect(hero.hp).toBeLessThan(100)
  })
})
describe('渡し場の桟橋', () => {
  it('歩いても縁から落ちず、岸の浅瀬から床の下へは潜れない', () => {
    const g = village(),
      { hero } = g.state
    Object.assign(hero, { layer: 0, x: 100, y: 318.2, z: 0.85 })
    run(g, 60, { my: 1 })
    expect(hero.z).toBeCloseTo(0.85, 1)
    Object.assign(hero, { x: 100.5, y: 321, z: g.space.ground(0, 100.5, 321) })
    run(g, 60, { my: -1 })
    expect(hero.y).toBeGreaterThan(319.4)
  })
})
describe('桟橋の縁', () => {
  it.each([
    ['渡し場', 93, 104, 316, 321],
    ['沼', 737, 757, 578, 584],
  ])('%sの桟橋を斜めに歩き続けても、水へ踏み外さない', (_, x0, x1, y0, y1) => {
    const g = village(),
      { hero } = g.state,
      wet: string[] = []
    let tried = 0
    for (let x = x0; x <= x1; x += 1.5)
      for (let y = y0; y <= y1; y += 1.5) {
        const deck = g.space.stand(0, x, y, 5.6),
          water = g.space.water(0, x, y)
        const over = deck > water + 0.1 && water - g.space.ground(0, x, y) > 0.4
        if (!over || !g.space.free(0, x, y, deck, 0.3)) continue
        for (let a = 0; a < 8; a++) {
          tried++
          Object.assign(hero, { layer: 0, x, y, z: deck, vx: 0, vy: 0, vz: 0, hp: 100 })
          g.active = []
          run(g, 50, go((a * Math.PI) / 4 + 0.2))
          const at2 = g.space.water(0, hero.x, hero.y)
          if (hero.z < deck - 0.45 && at2 > hero.z + 0.4) wet.push(`${x},${y} ${a}`)
        }
      }
    expect(tried).toBeGreaterThan(20)
    expect(wet).toEqual([])
  })
})
describe('階段', () => {
  it('途中から横へ歩いても、踏み外さない', () => {
    const g = village(),
      { hero } = g.state
    const item = g.site.items.find((i) => i.part === 'shedB')!,
      f = partOf(item.part).floors!.find((v) => Math.abs(v.rise ?? 0) > 2)!
    const x = item.x + f.x * Math.cos(item.turn) - f.y * Math.sin(item.turn),
      y = item.y + f.x * Math.sin(item.turn) + f.y * Math.cos(item.turn)
    const way = item.turn + (f.turn ?? 0)
    for (const side of [-1, 1]) {
      Object.assign(hero, { layer: 0, x, y })
      hero.z = g.space.stand(0, x, y, item.z + f.z + 0.2)
      const z = hero.z
      run(g, 60, () => ({
        mx: -Math.sin(way) * side,
        my: Math.cos(way) * side,
      }))
      expect(Math.abs(hero.z - z)).toBeLessThan(0.7)
    }
  })
})
describe('次の主人公が着く時刻', () => {
  it.each([
    [21, 30],
    [3, 6],
    [10, 17],
    [18, 30],
  ])('%i時に倒れると、%i時に着く', (died, comes) => {
    const g = village()
    g.state.time = 48 + died
    g.state.hero.dead = g.tick
    succeed(g, 'hunter', { ...at(g), turn: 0 })
    expect(g.state.time).toBe(48 + comes)
    expect([6, 17]).toContain(hourOf(g.state))
  })
})
function ashore(been: string[]) {
  const g = village(),
    p = g.site.passages.find((o) => o.hours)!
  for (const id of been) g.set(`been/${id}`)
  Object.assign(g.state.hero, { layer: 0, x: 100.6, y: 318.4, z: p.a.z + 0.4 })
  run(g, 5)
  return { g, list: offers(g).filter((o) => o.act === 'pass') }
}
describe('渡し場の舟', () => {
  it('誰も訪れていない土地の岸へは回れない', () => {
    expect(ashore([]).list).toEqual([])
  })
  it('行き先のない初日も、舟のそばでは、何の舟かを調べられる', () => {
    const { g } = ashore([])
    for (const [x, y] of [
      [100, 317.8],
      [101.6, 317.6],
      [102, 315.6],
    ] as const) {
      Object.assign(g.state.hero, { x, y, z: g.space.stand(0, x, y, 1) })
      expect(
        offers(g).map((o) => o.text),
        `${x}, ${y}`,
      ).toContain('小舟を見る')
    }
  })
  it('桟橋に落ちている物は、遠くにあっても舟より先に出る', () => {
    const { g } = ashore(['city', 'forest']),
      h = g.state.hero
    drop(g, stackOf('bow'), { layer: h.layer, x: h.x - Math.cos(h.facing) * 1.1, y: h.y, z: h.z })
    const acts = offers(g).map((o) => o.act)
    expect(acts).toContain('pick')
    expect(acts.indexOf('pick')).toBeLessThan(acts.indexOf('pass'))
  })
  it('訪れた土地の岸へ、1時間で回る。岸から戻る舟はない', () => {
    const { g, list } = ashore(['city', 'fortress', 'forest', 'mine', 'flower', 'marsh', 'field'])
    expect(list).toHaveLength(7)
    for (const o of list) {
      const p = g.site.passages.find((v) => v.id === o.target)!,
        { hero } = g.state,
        then = g.state.time
      Object.assign(hero, { layer: 0, x: 100.6, y: 318.4, z: p.a.z + 0.4, hp: 100 })
      use(g, 'pass', p.id, 'a')
      expect(g.state.time - then).toBeGreaterThan(0.99)
      expect(hero.x).toBeCloseTo(p.b.x, 1)
      // 岸は乾いていて、内陸へ歩き出せる。
      expect(g.space.depth(hero)).toBeLessThan(0.1)
      const from = { x: hero.x, y: hero.y }
      expect(offers(g).some((v) => v.act === 'pass')).toBe(false)
      run(g, 60, () => ((hero.hp = 100), { mx: Math.cos(p.b.turn), my: Math.sin(p.b.turn) }))
      expect(Math.hypot(hero.x - from.x, hero.y - from.y), p.name).toBeGreaterThan(2.5)
    }
  })
})
describe('舟の乗り口', () => {
  // 画面の左と左上へ歩くと、桟橋の上か、脇の浅瀬に出る。
  it.each([Math.PI, Math.PI + 0.26])('岸から %f の向きへ歩くうちに、舟に乗れる', (way) => {
    const g = village()
    g.set('been/fortress')
    Object.assign(g.state.hero, { x: 110.5, y: 318.4, z: g.space.stand(0, 110.5, 318.4, 5) })
    let met = false
    run(g, 300, go(way), () => (met ||= offers(g).some((o) => o.act === 'pass')))
    expect(met).toBe(true)
  })
  it('着いた所でも、桟橋のどこでも、脇の砂浜でも、舟を選べる', () => {
    const g = village(),
      start = g.site.posts.find((p) => p.use === 'start')!
    g.set('been/fortress')
    for (const [x, y] of [
      [start.x, start.y],
      [97, 318.4],
      [100, 317.8],
      [103.5, 318.4],
      [103, 320.4],
      [102, 315.6],
    ] as const) {
      Object.assign(g.state.hero, { x, y, z: g.space.stand(0, x, y, 1) })
      expect(
        offers(g).some((o) => o.act === 'pass'),
        `${x}, ${y}`,
      ).toBe(true)
    }
  })
  it('城塞の下の岩場から、翼竜の縄張りに入らずに、頭蓋の下への割れ目に着く', () => {
    const g = village(),
      { hero } = g.state,
      from = g.site.passages.find((p) => p.id.endsWith('shore/fortress'))!.b,
      to = g.site.passages.find((p) => p.name === '崖の割れ目')!.a,
      way = new Router(g.space).find(from, to, {
        r: 0.28,
        tall: 1.7,
        climb: true,
        vault: true,
        most: 60000,
        within: 1.5,
      })!
    expect(Math.hypot(way.at(-1)!.x - to.x, way.at(-1)!.y - to.y)).toBeLessThan(2.3)
    g.state.time = 36
    Object.assign(hero, from)
    for (const p of way) {
      Object.assign(hero, { x: p.x, y: p.y, z: p.z, hp: 100 })
      run(g, 8)
    }
    expect(g.state.foes.filter((f) => f.kind === 'wyvern' && f.mind === 'chase')).toEqual([])
  })
})
describe('広い門', () => {
  it('開いた扉の横に立っても閉められる', () => {
    const g = village(),
      { hero } = g.state
    const d = g.site.doors.find((v) => v.house?.name === '門' && v.open)!,
      leaf = d.turn - swingMost
    // 扉の先から、少し離れた所。口の中央までは2 mを超える。
    const x = d.x + Math.cos(leaf) * d.w + Math.sin(leaf) * 0.6,
      y = d.y + Math.sin(leaf) * d.w - Math.cos(leaf) * 0.6
    Object.assign(hero, { layer: 0, x, y, z: g.space.stand(0, x, y, d.z) })
    expect(offers(g).map((o) => o.text)).toContain('門を閉める')
  })
})
describe('狭い口の角', () => {
  it('角に掛かって止まった時は、空いている側へ寄って通る', () => {
    const g = village(),
      { hero } = g.state
    const layer = g.site.survey.caves.findIndex((c) => c.plan.id === 'field-ossuary') + 1
    // 裏の上がり口から、楔の下へ続く細い通路。口より右の壁に向かって歩き出す。
    Object.assign(hero, { layer, x: 576.6, y: 815, z: g.space.ground(layer, 576.6, 815) })
    run(g, 150, { my: -1, mx: 0.6 })
    expect(hero.y).toBeLessThan(810)
  })
  it('開いた口のない壁では、横へ動かない', () => {
    const g = village(),
      { hero } = g.state
    const layer = g.site.survey.caves.findIndex((c) => c.plan.id === 'field-ossuary') + 1
    Object.assign(hero, { layer, x: 575, y: 816, z: g.space.ground(layer, 575, 816) })
    run(g, 90, { my: 1 })
    expect(hero.x).toBeCloseTo(575, 1)
  })
})
