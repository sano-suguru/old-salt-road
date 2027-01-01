import { describe, expect, test } from 'vitest'
import { Order } from '../src/app/order.ts'
import { toward, turns } from '../src/core/math.ts'
import type { Thing } from '../src/render/stage.ts'
import { fallen } from '../src/sim/bosses/congregation.ts'
import { foeOf } from '../src/sim/data/foes.ts'
import { start } from '../src/sim/foes/blow.ts'
import { Game } from '../src/sim/game.ts'
import { offers } from '../src/sim/offers.ts'
import { newState, rate } from '../src/sim/state.ts'
import { apply, begin } from '../src/sim/step.ts'
import { describe as caption } from '../src/sound/captions.ts'
import { objects } from '../src/view/objects.ts'
import { build } from '../src/world/build.ts'
import { chip, drain, flood } from '../src/world/regions/marsh/land.ts'
import { bagAt, carry, forked, hunting, order, put, reload, run, use } from './sim-arena.ts'
import { fixedSite, unreached } from './world-walk.ts'

type Start = { x: number; y: number; z?: number; time?: number; wild?: boolean }
function marsh(o: Start) {
  const site = fixedSite(),
    state = newState(1, 'knight', { layer: 0, x: o.x, y: o.y, z: o.z ?? 0, turn: 0 })
  state.time = o.time ?? 36
  state.night.day = 1
  state.beat.next = 1e6
  state.weather = { kind: 'clear', until: 1e6, last: 'clear', since: 0, wind: 0.2 }
  // 仕掛けだけを確かめる時は、配置した敵を出さない。
  if (!o.wild) for (const s of site.seats) state.spent[s.id] = 1
  const g = new Game(state, site)
  begin(g, true)
  g.state.hero.z = g.space.stand(0, o.x, o.y, o.z ?? 99, 0.4)
  return g
}
const level = (g: Game) => g.state.levels[flood.name] ?? flood.high
const empty = (g: Game) => {
  g.set('marshLow')
  run(g, 900, {}, () => g.flag('marshDry') > 0)
}
const fill = (g: Game) => {
  g.set('marshLow', 0)
  run(g, 900, {}, () => level(g) === flood.high)
}
// 表示されている行動を、文で選んで終わりまで行う。
const act = (g: Game, name: string) => {
  const o = offers(g).find((v) => v.text === name)
  expect(o, name).toBeDefined()
  use(g, o!.act, o!.target, o!.data)
}
const text = (g: Game) => offers(g).map((v) => v.text)

const boss = (g: Game) => g.state.foes.find((f) => f.kind === 'congregation')!
const meet = (o: Partial<Start> = {}) => {
  const g = marsh({ x: 749.5, y: 567.6, z: 5.5, ...o })
  g.state.spent = Object.fromEntries(
    Object.entries(g.state.spent).filter(([k]) => k !== 'foe/marsh/congregation'),
  )
  run(g, 16)
  return g
}
const angry = (g: Game) => {
  const h = g.state.hero
  Object.assign(boss(g), {
    mind: 'chase',
    aware: 1,
    target: 'hero',
    seen: { layer: 0, x: h.x, y: h.y, z: h.z, t: g.tick },
  })
}

describe('水位', () => {
  test('別のゲームで水を抜いても、水位と旗は変わらない', () => {
    const here = { x: 749.5, y: 567.6, z: 5.5 },
      first = marsh(here),
      second = marsh(here)
    empty(second)
    expect(first.site.on('marshDry')).toBe(false)
    expect(second.site.on('marshDry')).toBe(true)
    expect(first.space.water(0, here.x, here.y)).toBe(Math.fround(flood.high))
    expect(second.space.water(0, here.x, here.y)).toBe(Math.fround(flood.low))
  })
  test('水を抜いた後も、底の道、家の中、暗渠まで行き止まりがない', () => {
    const site = fixedSite()
    site.survey.land.levels[flood.name] = flood.low
    site.survey.land.levels[drain.name] = drain.low
    site.survey.land.refill()
    expect(unreached(site, ['marshLow', 'marshEbb', 'marshDry'], 'marsh')).toEqual([])
  })
  test('巻き上げ機で水が少しずつ引き、もう一度使うと元に戻る', () => {
    const g = marsh({ x: 801.6, y: 558.7, z: 8 })
    act(g, '巻き上げ機を回して、水を抜く')
    expect(g.flag('marshLow')).toBe(1)
    run(g, 150)
    expect(level(g)).toBeLessThan(flood.high)
    expect(level(g)).toBeGreaterThan(flood.low)
    expect(g.flag('marshDry')).toBe(0)
    run(g, 600)
    expect(level(g)).toBe(flood.low)
    expect(g.flag('marshDry')).toBe(1)
    expect(g.space.depth({ layer: 0, x: 762, y: 562.4, z: 2.5 })).toBe(0)
    expect(g.state.foes.length).toBeGreaterThan(5)
    g.state.foes = []
    act(g, '歯止めを外して、水門を閉じる')
    expect(g.flag('marshDry')).toBe(0)
    run(g, 800)
    expect(level(g)).toBe(flood.high)
    expect(g.space.water(0, 804, 573)).toBeLessThan(0)
  })
  test('途中で保存して読み込んでも、水面と舟の高さが続く', () => {
    const g = marsh({ x: 801.6, y: 558.7, z: 8 })
    g.set('marshLow')
    run(g, 200)
    const saved = structuredClone(g.state),
      again = new Game(saved, build(1))
    expect(again.space.water(0, 770, 575)).toBeCloseTo(level(g), 5)
    run(again, 600)
    const boat = again.state.vehicles.find((v) => v.kind === 'boat' && v.x > 700)!
    expect(boat.z).toBeLessThan(4)
    expect(level(again)).toBe(flood.low)
  })
  test('楔は、水を抜いた後の身廊で打てる', () => {
    const g = marsh({ x: 756.4, y: 547.2, z: 1.7 })
    expect(text(g).some((t) => t.includes('大槌'))).toBe(false)
    empty(g)
    g.state.hero.hp = 100
    Object.assign(g.state.hero, { x: 756.4, y: 547.2, z: 1.7 })
    expect(text(g).some((t) => t.includes('大槌'))).toBe(true)
  })
})
const home = (named: boolean) => {
  const g = marsh({ x: 756.4, y: 547.2, z: 1.7 })
  empty(g)
  Object.assign(g.state.hero, { x: 756.4, y: 547.2, z: 1.7, hp: 100 })
  if (named) g.set('marshNamed')
  g.state.stakes.push('marsh')
  run(g, 180, () => ((g.state.hero.hp = 100), {}))
  return g.state.foes.filter((f) => f.passing).length
}
describe('楔の後', () => {
  test('打ち終えると、沈んだ者たちが礼拝堂へ帰ってくる', () => {
    expect(home(false)).toBeGreaterThanOrEqual(12)
  })
  test('名を読み上げた後なら、誰も帰ってこない', () => {
    expect(home(true)).toBe(0)
  })
})
describe('沼の会衆', () => {
  test('桟橋の上の相手へ寄って打ち、水から上がらない', () => {
    const g = meet()
    angry(g)
    const log = run(
      g,
      900,
      () => ((g.state.hero.breath = 100), {}),
      () => g.state.hero.hp < 90,
    )
    expect(log.cues.some((c) => c.name === 'heave')).toBe(true)
    expect(g.state.hero.hp).toBeLessThan(90)
    expect(g.space.water(0, boss(g).x, boss(g).y)).toBeCloseTo(flood.high, 3)
  })
  test('戦いの途中で保存しても、続きが変わらない', () => {
    const g = meet()
    angry(g)
    run(g, 140, () => ((g.state.hero.breath = 100), {}))
    expect(boss(g).act ?? boss(g).mind).toBeDefined()
    const [again, whole] = forked(g, 300, () => ({ mx: 0.6, my: 0.2 }))
    expect(again).toEqual(whole)
  })
  test('桟橋の上から斬れ、振り下ろしは走り抜ければ当たらない', () => {
    const face = (moves: boolean) => {
      const g = meet({ x: 749.5, y: 567.6, z: 5.5 }),
        h = g.state.hero,
        f = boss(g)
      Object.assign(f, { x: 751.5, y: 564.2, facing: toward(f, h) })
      const slam = foeOf(f.kind).blows[0]!
      start(g, f, slam)
      const { hp } = h
      run(g, slam.beat[0] + slam.beat[1], () => (moves ? { mx: -1, my: 0, run: true } : {}))
      return hp - h.hp
    }
    expect(face(false)).toBeGreaterThan(10)
    expect(face(true)).toBe(0)
    const g = meet({ x: 749.5, y: 567.6, z: 5.5 }),
      f = boss(g)
    Object.assign(f, { x: 750.6, y: 565.2 })
    const { hp } = f
    run(g, 40, () => ({ attack: true, aimed: true, aim: toward(g.state.hero, f) }))
    expect(f.hp).toBeLessThan(hp)
  })
  test('棟の上には届かず、代わりに溺死者を呼ぶ', () => {
    const g = meet({ x: 762.35, y: 569, z: 8.2 })
    angry(g)
    const log = run(g, 500)
    expect(g.state.hero.hp).toBeGreaterThan(95)
    expect(log.cues.some((c) => c.name === 'shriek')).toBe(true)
  })
  test('水が引くと、残りの体力に応じた数へ分かれ、全員倒すと終わる', () => {
    const g = meet({ x: 801.6, y: 558.7, z: 8 }),
      b = boss(g)
    b.hp = 450
    empty(g)
    run(g, 90)
    expect(b.hidden).toBe(true)
    const parts = g.state.foes.filter((f) => f.form['part'])
    expect(parts).toHaveLength(6)
    for (const f of parts) Object.assign(f, { hp: 0, dead: g.tick })
    run(g, 2)
    expect(g.flag('congregationDown')).toBe(1)
  })
  test('分かれた者は、桟橋の上の相手を足の下で重ならずに取り囲む', () => {
    const g = meet({ x: 749, y: 567.6, z: 5.6 }),
      h = g.state.hero
    angry(g)
    g.set('marshLow')
    run(g, 780, () => ((h.hp = 100), delete h.held, {}))
    const near = g.state.foes.filter(
      (f) => f.form['part'] && Math.hypot(f.x - h.x, f.y - h.y) < 6 && f.z < h.z - 2,
    )
    expect(near.length).toBeGreaterThan(8)
    const under = near.filter((f) => Math.hypot(f.x - h.x, f.y - h.y) < 1.2)
    expect(under.length).toBeLessThan(3)
  })
  test('分かれた者を残して水を戻すと、残りの数だけの体力で集まり直す', () => {
    const g = meet({ x: 801.6, y: 558.7, z: 8 }),
      b = boss(g)
    empty(g)
    run(g, 90)
    const parts = g.state.foes.filter((f) => f.form['part'])
    expect(parts).toHaveLength(12)
    for (const f of parts.slice(0, 8)) Object.assign(f, { hp: 0, dead: g.tick })
    fill(g)
    run(g, 2)
    expect(b.hidden).toBeUndefined()
    expect(b.hp).toBeCloseTo(300, 0)
    expect(g.state.foes.some((f) => f.form['part'] && f.dead === undefined)).toBe(false)
  })
  test('名簿の名を読み上げると、戦わずに静まる', () => {
    const g = marsh({ x: 762.6, y: 546.1, z: 8.4 })
    expect(offers(g).find((o) => o.text.includes('名を読み上げる'))?.why).toBeTruthy()
    order(g, { do: 'use', act: 'read', target: 'note/marsh/roll' })
    expect(g.flag('marshRoll')).toBe(1)
    act(g, '205人の名を読み上げる')
    expect(g.flag('marshNamed')).toBe(1)
    Object.assign(g.state.hero, { x: 749.5, y: 567.6, z: 5.45 })
    const f = put(g, 'congregation', 2, -4, { z: 2.5 })
    Object.assign(f, { mind: 'chase', aware: 1, target: 'hero' })
    const d = put(g, 'drowned', 3, 2)
    Object.assign(d, { mind: 'chase', aware: 1, target: 'hero' })
    const w = put(g, 'walker', -3, 2)
    Object.assign(w, { mind: 'chase', aware: 1, target: 'hero' })
    run(g, 400)
    expect(g.state.hero.hp).toBeGreaterThan(95)
    expect(f.mind).toBe('idle')
  })
  test('舟に乗っていると、下から返されて水へ落ちる', () => {
    const g = meet({ x: 749, y: 564, z: 5.1 }),
      v = g.state.vehicles.find((o) => o.kind === 'boat' && o.x > 700)!
    Object.assign(v, { x: 749, y: 564, z: 5.1 })
    g.state.hero.boat = v.id
    angry(g)
    run(g, 600, {}, () => !g.state.hero.boat)
    expect(g.state.hero.boat).toBeUndefined()
  })
})
const chased = (x: number, y: number, z: number) => {
  const g = meet({ x, y, z })
  angry(g)
  return g
}
describe('礼拝堂の壁', () => {
  test('礼拝堂へ逃げ込むと、2秒以上の予告の後に西の壁が破れ、元に戻らない', () => {
    const g = chased(754, 545, 5.1),
      h = g.state.hero
    let began = 0
    const log = run(g, 60 * 30, {}, () => {
      if (!began && boss(g).act?.name === 'ram') began = g.tick
      // 予告の間は、まだ手が届かない。
      if (!g.flag('chapelBroken')) expect(h.hp).toBeGreaterThan(90)
      return g.flag('chapelBroken') > 0
    })
    expect(g.flag('chapelBroken')).toBe(1)
    expect(g.tick - began).toBeGreaterThan(60)
    expect(log.said).toContain('西の壁が軋み、石の隙間から水が噴き出した')
    expect(log.cues.some((c) => c.name === 'crack')).toBe(true)
    // 壁際にいても、一度では倒れない。
    expect(h.hp).toBeLessThan(95)
    expect(h.hp).toBeGreaterThan(50)
    const next = new Game(structuredClone(g.state), g.site)
    begin(next, false)
    expect(next.space.free(0, 752.6, 545, flood.high, 0.6, 1.7)).toBe(true)
  })
  test('奥か塔へ離れていれば無傷で、塔の上には破った後も手が届かない', () => {
    const g = chased(762.6, 546.1, 8.4),
      { hero } = g.state
    run(g, 60 * 30, {}, () => g.flag('chapelBroken') > 0)
    expect(g.flag('chapelBroken')).toBe(1)
    run(g, 20 * 30)
    expect(hero.hp).toBeGreaterThan(95)
  })
  test('破れた口は舟で通れ、破れる前は通れない', () => {
    for (const broken of [0, 1]) {
      const g = marsh({ x: 746, y: 545, z: 5.1 }),
        v = g.state.vehicles.find((o) => o.kind === 'boat' && o.x > 700)!
      if (broken) g.set('chapelBroken')
      Object.assign(v, { x: 746, y: 545, z: 5.1, turn: 0, v: 0 })
      g.state.hero.boat = v.id
      run(g, 9 * 30, { mx: 1 })
      expect(v.x > 754, String(broken)).toBe(broken > 0)
      const out = { x: v.x, y: v.y }
      expect(g.site.room({ layer: 0, ...out, z: 5.3 }) !== undefined).toBe(broken > 0)
    }
  })
  test('水を抜いた後も、破れた口から歩いて出入りでき、行き止まりを作らない', () => {
    const site = fixedSite()
    site.survey.land.levels[flood.name] = flood.low
    site.survey.land.levels[drain.name] = drain.low
    site.survey.land.refill()
    const flags = ['marshLow', 'marshEbb', 'marshDry', 'chapelBroken']
    expect(unreached(site, flags, 'marsh')).toEqual([])
    const g = marsh({ x: 749, y: 545 })
    g.set('chapelBroken')
    empty(g)
    Object.assign(g.state.hero, { x: 749, y: 545, z: g.space.stand(0, 749, 545, 3) })
    run(g, 5 * 30, { mx: 1 })
    expect(g.state.hero.x).toBeGreaterThan(752.8)
  })
})
describe('舟から上がる', () => {
  // 敵が近いと1件だけを表示する。沖で先頭だった物が残ると、岸で上がれることが分からない。
  test.each([true, false])('沖から岸へ着くと、上がる操作が先頭に来る(敵が迫る: %s)', (pressed) => {
    const g = marsh({ x: 746, y: 545, z: 5.1 }),
      boat = g.state.vehicles.find((o) => o.kind === 'boat' && o.x > 700)!,
      { hero } = g.state,
      from = { x: boat.x, y: boat.y }
    hero.boat = boat.id
    let near = 0
    for (let k = 0; k < 16; k++) {
      const ranks = new Order(),
        list = (d: number) => {
          const x = from.x + Math.cos((k * Math.PI) / 8) * d,
            y = from.y + Math.sin((k * Math.PI) / 8) * d
          if (g.space.depth({ layer: 0, x, y, z: g.space.ground(0, x, y) }) < 0.5) return []
          Object.assign(boat, { x, y })
          Object.assign(hero, { x, y, z: boat.z })
          return ranks.arrange(offers(g), hero, pressed)
        }
      for (let d = 14; d >= 0; d -= 0.5) {
        const now = list(d),
          land = now.find((o) => o.act === 'land' && !o.why)
        if (!land) continue
        near++
        expect(now[0]!.act, `${k}/${d}`).toBe('land')
      }
    }
    expect(near).toBeGreaterThan(10)
  })
})
describe('深い水', () => {
  test('楔は戸口の外からは打てない', () => {
    const g = marsh({ x: 756.4, y: 547.6, z: 0.6 })
    empty(g)
    expect(offers(g).some((o) => o.act === 'drive')).toBe(true)
    for (let x = 750; x < 764; x += 0.5)
      for (let y = 541; y < 554; y += 0.5) {
        Object.assign(g.state.hero, { x, y, z: g.space.stand(0, x, y, 1.6) })
        if (offers(g).some((o) => o.act === 'drive'))
          expect(g.site.room(g.state.hero)?.name).toBe('身廊')
      }
  })
  test('屋根の橋の角へ斜めに進んでも引っかからず、縁に沿って塔の方へ進む', () => {
    const g = marsh({ x: 762.35, y: 562, z: 7.73 }),
      { hero } = g.state
    run(g, 200, () => ((hero.hp = 100), { mx: 0.26, my: -0.97 }))
    expect(hero.y).toBeLessThan(554)
    expect(hero.z).toBeGreaterThan(7)
  })
  test('落ちても溺れきる前に桟橋へ上がれ、息が尽きるまで浮いていると傷つく', () => {
    const g = marsh({ x: 751, y: 583, z: 5.5 })
    Object.assign(g.state.hero, { x: 751, y: 582.6, z: 4 })
    run(g, 200, { mx: 0, my: -1 }, () => g.state.hero.z > 5.3)
    expect(g.state.hero.z).toBeGreaterThan(5.3)
    Object.assign(g.state.hero, { x: 768, y: 575, z: 4, hp: 100, breath: 100 })
    run(g, 1200, {}, () => g.state.hero.hp < 90)
    expect(g.state.hero.hp).toBeLessThan(90)
  })
  test('追う溺死者は水面まで浮き、桟橋の上の足首を掴む', () => {
    const g = marsh({ x: 751, y: 580.7, z: 5.5 })
    const f = put(g, 'drowned', 0, 4, { z: 2.5 })
    Object.assign(f, {
      mind: 'chase',
      aware: 1,
      target: 'hero',
      seen: { layer: 0, x: 751, y: 580.7, z: 5.45, t: g.tick },
    })
    run(g, 900, {}, () => !!g.state.hero.held || g.state.hero.hp < 95)
    expect(f.z).toBeGreaterThan(3.4)
    expect(!!g.state.hero.held).toBe(true)
    // 振りほどかなければ、水の中へ引きずり落とされる。
    run(g, 200, {}, () => g.state.hero.z < 5)
    expect(g.state.hero.z).toBeLessThan(5)
  })
})

test('水門の小屋の石段には、横から入り込めない', () => {
  const g = marsh({ x: 806.4, y: 562 })
  // 石段の横から、段の高い所へ向かって歩く。
  Object.assign(g.state.hero, { x: 805.5, y: 561.4, z: g.space.ground(0, 805.5, 561.4) })
  let sunk = 0
  run(g, 60, () => {
    const { x, y, z } = g.state.hero
    if (x < 806 && Math.abs(y - 559.3) < 0.6) sunk = Math.max(sunk, g.space.stand(0, x, y, 99) - z)
    return { my: -1 }
  })
  expect(sunk).toBeLessThan(0.2)
  // 正面からは上がれる。
  Object.assign(g.state.hero, { x: 807.6, y: 559.3, z: g.space.ground(0, 807.6, 559.3) })
  run(g, 90, { mx: -1 })
  expect(g.state.hero.z - g.space.ground(0, 804, 559.3)).toBeGreaterThan(1)
})
test('網小屋の広い戸口は、戸と呼ぶ', () => {
  const g = marsh({ x: 717.5, y: 566.6 }),
    d = g.site.doors.find((v) => v.house?.name === '網小屋' && v.kind === 'gate')!
  Object.assign(g.state.hero, { x: d.x, y: d.y, z: g.space.stand(0, d.x, d.y, d.z + 0.4) })
  run(g, 1)
  const texts = offers(g).map((o) => o.text)
  expect(texts.some((v) => v.startsWith('戸を'))).toBe(true)
  expect(texts.some((v) => v.startsWith('門'))).toBe(false)
})

const told = (setup: (g: Game) => void) => {
  const g = marsh({ x: 755, y: 562 })
  setup(g)
  g.news.length = 0
  fallen(g)
  expect(g.flag('congregationDown')).toBe(1)
  return g.news.some((n) => 'text' in n && n.text.includes('水の中の影'))
}
test('水の中の影が静まった知らせは、沼で倒した時だけ出す', () => {
  expect(told(() => {})).toBe(true)
  expect(told((g) => (g.state.ending = 'stop'))).toBe(false)
  expect(told((g) => (g.state.hero.layer = 11))).toBe(false)
})

const house = (g: Game) => g.site.houses.find((h) => h.name === '網小屋')!
// 家の中心へ向かって歩く。
const enter = (g: Game, crouch: boolean) => {
  const h = g.state.hero,
    to = house(g).item
  run(
    g,
    420,
    () => {
      const a = toward(h, to)
      return { mx: Math.cos(a), my: Math.sin(a), crouch }
    },
    () => Math.hypot(h.x - to.x, h.y - to.y) < 0.8,
  )
  return Math.hypot(h.x - to.x, h.y - to.y)
}
describe('高床の家の床下', () => {
  test('どの向きから歩いても、床に体が突き抜けない', () => {
    let steps = 0
    for (let k = 0; k < 12; k++) {
      const a = (k * Math.PI) / 6,
        g = marsh({ x: 717.5 + 7 * Math.cos(a), y: 566.6 + 7 * Math.sin(a), z: 0 }),
        h = g.state.hero
      let stuck = 0
      run(g, 240, () => {
        const way = toward(h, house(g).item)
        // 入った次の tick には、かがんでいる。
        stuck = g.space.beneath(h, { ...h, z: h.z + 1.4 }) && !h.crouch ? stuck + 1 : 0
        expect(stuck, `${k}`).toBeLessThan(2)
        steps++
        return { mx: Math.cos(way), my: Math.sin(way) }
      })
    }
    expect(steps).toBe(12 * 240)
  })
  test('立ったままでは入れない。かがめば入れて、中では立ち上がれない', () => {
    const g = marsh({ x: 711.5, y: 566.6, z: 0 })
    expect(enter(g, false)).toBeGreaterThan(2.5)
    expect(enter(g, true)).toBeLessThan(0.8)
    expect(g.state.hero.z).toBeLessThan(house(g).rooms[0]!.z - 0.8)
    run(g, 10)
    expect(g.state.hero.crouch).toBe(true)
  })
  test('床の上にある戸、箱、落とし戸には、床下から手が届かない', () => {
    const g = marsh({ x: 717.5, y: 566.6, z: 0 }),
      h = g.state.hero,
      base = house(g).item
    let above = 0
    for (let dx = -2.4; dx <= 2.4; dx += 0.6)
      for (let dy = -1.4; dy <= 1.4; dy += 0.7) {
        const x = base.x + dx,
          y = base.y + dy,
          z = g.space.ground(0, x, y)
        Object.assign(h, { x, y, z })
        expect(text(g), `${dx} ${dy}`).toEqual([])
        h.z = g.space.stand(0, x, y, z + 2)
        above += offers(g).length
      }
    expect(above).toBeGreaterThan(5)
  })
})

const brokenEnd = (g: Game) => {
  const out: Thing[] = []
  objects(g, out, () => true, 0)
  return out.find((p) => p.part === 'plank' && Math.abs(p.x - chip.x) < 1)
}
describe('葦の原の板道', () => {
  const west = { x: 758.6, y: 611.55, z: 5 },
    east = { ...west, x: 762.6 },
    fix = { do: 'use', act: 'deed', target: 'act/marsh/boardwalk' } as const,
    offer = (g: Game) => offers(g).find((o) => o.target === fix.target),
    ready = ['hammer', 'plank*4', 'nails*8']
  test('夜に板切れが一度だけ落ち、近くの鬼火が主人公ではなく着水点へ向かう', () => {
    const g = marsh(west)
    expect(run(g, 60).cues.some((c) => c.name === 'splash')).toBe(false)
    expect(brokenEnd(g)).toMatchObject({ x: chip.x, y: chip.y, z: chip.z })
    g.state.time = 46
    const near = put(g, 'wisp', -7, -1),
      far = put(g, 'wisp', 18, 0)
    expect(run(g, 24).cues.some((c) => c.name === 'creak')).toBe(true)
    expect(near.goal).toBeUndefined()
    const loaded = reload(g)
    run(g, 7)
    expect(brokenEnd(g)!.z).toBeLessThan(chip.z)
    const log = run(g, 4)
    expect(log.cues).toContainEqual(
      expect.objectContaining({
        name: 'splash',
        x: chip.splash.x,
        y: chip.splash.y,
        z: expect.closeTo(g.space.water(0, chip.splash.x, chip.splash.y), 5),
      }),
    )
    expect(caption(log.cues.find((c) => c.name === 'splash')!)).toBe('水しぶきの音')
    expect(run(loaded, 11).cues.filter((c) => c.name === 'splash')).toEqual(
      log.cues.filter((c) => c.name === 'splash'),
    )
    expect(near.goal).toBeUndefined()
    run(g, 4)
    expect(brokenEnd(g)).toBeUndefined()
    expect(near.goal).toMatchObject(chip.splash)
    expect(near.form['yours']).toBeUndefined()
    expect(far.goal).toBeUndefined()
    expect(run(reload(g), 90).cues.some((c) => c.name === 'splash')).toBe(false)
  })
  test('昼に直した板道では、夜になっても板切れが落ちない', () => {
    const g = marsh(east)
    carry(g, ...ready)
    use(g, fix.act, fix.target)
    g.state.time = 46
    expect(brokenEnd(g)).toBeUndefined()
    expect(run(g, 90).cues.some((c) => c.name === 'splash' || c.name === 'creak')).toBe(false)
  })
  test('道具と材料がそろうまで、両端で足りない物を知らせる', () => {
    for (const end of [west, east]) {
      const g = marsh(end)
      for (const [missing, ...items] of [
        ['金槌', 'plank*4', 'nails*8'],
        ['板', 'hammer', 'plank*3', 'nails*8'],
        ['釘', 'hammer', 'plank*4', 'nails*7'],
      ] as const) {
        carry(g, ...items)
        expect(offer(g)?.why).toContain(missing)
        order(g, fix)
        expect(g.state.hero.task).toBeUndefined()
      }
      carry(g, ...ready)
      expect(offer(g)?.text).toMatch(/板道.*板4枚.*釘8本/)
      expect(offer(g)?.why).toBeUndefined()
    }
  })
  test('踏み出した勢いで板道から離れたら、作業と釘の音はその場で止まる', () => {
    const g = marsh({ ...west, x: 757.83 })
    carry(g, ...ready)
    g.state.hero.vx = -2.35
    expect(offer(g)?.why).toBeUndefined()
    expect(offer(g)?.text).toContain('板道を直す')
    const log = order(g, fix, 28)
    expect(offer(g)).toBeUndefined()
    expect(g.state.hero.task).toBeUndefined()
    expect(log.said.join('')).toContain('手が届かない')
    expect(log.cues.some((c) => c.name === 'nail')).toBe(false)
    expect(g.flag('marshWalk')).toBe(0)
    expect(g.state.hero.bag.map((s) => s.n)).toEqual([1, 4, 8])
  })
  test('どちらから直しても、釘8本の音は最後まで金槌を振る位置から聞こえる', () => {
    for (const end of [west, east]) {
      const g = marsh(end)
      carry(g, ...ready)
      const log = order(g, fix, 181)
      expect(g.flag('marshWalk')).toBe(1)
      expect(g.state.hero.progress?.text).toBe('沼の板道は、つながったままだ')
      const hits = log.cues.filter((c) => c.name === 'nail')
      expect(hits).toHaveLength(8)
      for (const hit of hits) expect(hit).toMatchObject({ ...end, loud: 17, stuff: 'wood' })
    }
  })
  test('釘を打つ音に鬼火が寄る。作業を中断しても板と釘は手元に残る', () => {
    const g = marsh({ ...west, time: 46 }),
      fire = put(g, 'wisp', 11, -2)
    carry(g, ...ready)
    const bag = structuredClone(g.state.hero.bag)
    order(g, fix)
    expect(fire.goal).toBeUndefined()
    const log = run(g, 50)
    expect(log.cues.filter((c) => c.name === 'nail').length).toBeGreaterThan(1)
    expect(fire.goal).toMatchObject(west)
    expect(g.state.hero.task?.target).toBe(fix.target)
    run(g, 1, { mx: -1 })
    expect(g.state.hero.task).toBeUndefined()
    expect(g.state.hero.bag).toEqual(bag)
    expect(g.state.hero.progress).toBeUndefined()
    expect(g.flag('marshWalk')).toBe(0)
  })
  test.each([
    ['匂い袋を投げる', { do: 'quick', slot: 0 }, 'throw'],
    ['鉤を投げる', { do: 'cast' }, 'cast'],
    ['刃に血を塗る', { do: 'coat', index: 0 }, 'coat'],
  ] as const)('%sと、修復が中断し釘の音も止まる', (_, command, action) => {
    const g = marsh(west),
      h = g.state.hero
    carry(g, 'bloodVial', ...ready, 'lure')
    h.quick[0] = 'lure'
    h.left = { id: 'hook', n: 1 }
    h.right = { id: 'sword', n: 1, wear: 1 }
    order(g, fix, 34)
    const log = order(g, command)
    expect(h.act?.name).toBe(action)
    expect(h.task).toBeUndefined()
    expect([...log.cues, ...run(g, 180).cues].some((c) => c.name === 'nail')).toBe(false)
    expect(g.flag('marshWalk')).toBe(0)
    expect(offer(g)).toBeDefined()
    expect(offer(g)?.why).toBeUndefined()
  })
  test.each([
    ['神の血を飲む', 'bloodVial', 'drink'],
    ['血抜きの薬を飲む', 'tonic', 'drink'],
    ['水を飲む', 'waterskin', 'drink'],
    ['黒パンを食べる', 'bread', 'eat'],
    ['薬草を噛む', 'herb', 'eat'],
  ] as const)('修復の残り1秒で%sと、板と釘が手元に残る', (_, id, action) => {
    const g = marsh(west),
      h = g.state.hero
    carry(g, ...ready, id)
    order(g, fix)
    const task = h.task!
    run(g, task.need - task.t - rate)
    expect(h.task?.t).toBe(task.need - rate)

    apply(g, { do: 'consume', index: bagAt(g, id) })
    expect(h.act?.name).toBe(action)
    expect(run(g, rate * 2).cues.some((c) => c.name === 'nail')).toBe(false)
    expect(h.task).toBeUndefined()
    expect(g.flag('marshWalk')).toBe(0)
    expect(h.bag.map((s) => [s.id, s.n])).toEqual([
      ['hammer', 1],
      ['plank', 4],
      ['nails', 8],
    ])
  })
  test.each([
    ['金槌', 'hammer', apply],
    ['板', 'plank', order],
    ['釘', 'nails', apply],
  ] as const)('%sを置いて数が足りなくなると修復と釘打ちが止まる', (name, id, send) => {
    const g = marsh(west),
      h = g.state.hero
    carry(g, ...ready)
    order(g, fix, 34)
    const progress = h.task!.t
    send(g, { do: 'drop', index: bagAt(g, id), n: 1 })
    const bag = structuredClone(h.bag)
    expect(h.task).toBeUndefined()
    expect(offer(g)?.why).toContain(name)
    expect(run(g, 180).cues.some((c) => c.name === 'nail')).toBe(false)
    expect(h.heave?.t).toBe(progress)
    expect(h.bag).toEqual(bag)
    expect(g.flag('marshWalk')).toBe(0)
  })
  test('余分な釘を置く、鉤なしで投げる、満腹で食べる操作をしても作業は進む', () => {
    const g = marsh(west)
    carry(g, 'hammer', 'plank*4', 'nails*9', 'bread')
    order(g, fix, 34)
    order(g, { do: 'drop', index: bagAt(g, 'nails'), n: 1 })
    g.state.hero.food = 100
    apply(g, { do: 'consume', index: bagAt(g, 'bread') })
    expect(g.news).toContainEqual({ kind: 'say', text: 'これ以上は食べられない' })
    order(g, { do: 'cast' }, 180)
    expect(g.flag('marshWalk')).toBe(1)
    expect(g.state.hero.bag.map((s) => s.id)).toEqual(['hammer', 'bread'])
  })
  test('直さずに浅瀬を渡ると濡れる。直すと、水門を開けても板を歩ける', () => {
    const g = marsh(west)
    g.state.hero.wet = 0
    run(g, 90, { mx: 1, run: true }, () => g.state.hero.x >= east.x)
    expect(g.state.hero.x).toBeGreaterThanOrEqual(east.x)
    expect(g.state.hero.wet).toBeGreaterThan(0)
    expect(g.flag('marshWalk')).toBe(0)
    carry(g, 'hammer', 'plank*8', 'nails*16')
    use(g, fix.act, fix.target)
    const loaded = reload(g)
    expect(offer(loaded)).toBeUndefined()
    order(loaded, fix)
    expect(loaded.state.hero.task).toBeUndefined()
    expect(loaded.state.hero.bag.map((s) => [s.id, s.n])).toEqual([
      ['hammer', 1],
      ['plank', 4],
      ['nails', 8],
    ])
    empty(loaded)
    expect(loaded.flag('marshDry')).toBe(1)
    const h = loaded.state.hero
    h.wet = 0
    run(
      loaded,
      120,
      () => {
        expect(loaded.space.depth(h)).toBe(0)
        return { mx: -1 }
      },
      () => h.x <= west.x,
    )
    expect(h.x).toBeLessThanOrEqual(west.x)
    expect(h.wet).toBe(0)
    run(loaded, 120, { mx: Math.cos(turns), my: -Math.sin(turns) }, () => h.x >= east.x)
    expect(h.x).toBeGreaterThanOrEqual(east.x)
    expect(h.wet).toBe(0)
  })
  test.each([
    ['夜に浅瀬を走ると、水音に鬼火が寄る', false],
    ['昼に直した板道を夜にしゃがんで渡ると、鬼火に聞きつけられない', true],
  ] as const)('%s', (_, repaired) => {
    const g = marsh(west)
    if (repaired) {
      carry(g, ...ready)
      use(g, fix.act, fix.target)
    }
    g.state.time = 46
    const fire = put(g, 'wisp', 14, -1.75)
    const log = run(
      g,
      180,
      { mx: 1, run: !repaired, crouch: repaired },
      () => g.state.hero.x >= east.x,
    )
    expect(g.state.hero.x).toBeGreaterThanOrEqual(east.x)
    expect(log.cues.some((c) => c.name === 'splash' && c.who === g.state.hero.cls)).toBe(!repaired)
    expect(!!fire.form['yours']).toBe(!repaired)
  })
  test('修復した板の両端が元の板道につながる', () => {
    const g = marsh({ x: 756.2, y: 610.6, z: 5.07 }),
      h = g.state.hero
    g.set('marshWalk')
    for (const to of [west, east, { x: 765.2, y: 612 }]) {
      run(
        g,
        80,
        () => {
          expect(g.space.depth(h)).toBe(0)
          const way = toward(h, to)
          return { mx: Math.cos(way), my: Math.sin(way) }
        },
        () => h.x >= to.x,
      )
      expect(h.x).toBeGreaterThanOrEqual(to.x)
    }
  })
  test('直すと敵の経路も水から板に変わり、死者が追って渡ってくる', () => {
    const g = marsh(west)
    const path = () => g.router.find({ layer: 0, ...east }, g.state.hero, foeOf('walker'))!
    expect(path().some((p) => p.z < 4.95)).toBe(true)
    carry(g, ...ready)
    use(g, fix.act, fix.target)
    const route = path()
    expect(route.at(-1)!.x).toBeLessThan(west.x + 0.6)
    expect(route.every((p) => p.z >= 5)).toBe(true)
    const f = put(g, 'walker', east.x - west.x, 0, hunting(g))
    run(
      g,
      240,
      () => {
        expect(g.space.depth(f)).toBe(0)
        return {}
      },
      () => f.x < west.x + 1.5,
    )
    expect(f.x).toBeLessThan(west.x + 1.5)
  })
})
