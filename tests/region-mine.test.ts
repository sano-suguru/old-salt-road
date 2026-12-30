import { expect, test } from 'vitest'
import { digger, golm } from '../src/sim/bosses/golm.ts'
import { foeOf } from '../src/sim/data/foes.ts'
import type { Game } from '../src/sim/game.ts'
import { offers } from '../src/sim/offers.ts'
import { classes, rate, type ClassId } from '../src/sim/state.ts'
import { cage, props } from '../src/world/regions/mine/deep.ts'
import { arena, carry, forked, put, reload, run, use, village } from './sim-arena.ts'
import { stroll, unreached } from './world-walk.ts'
import { strokes } from '../src/world/lay/outside.ts'

type Cave = 'mine-upper' | 'mine-deep'
const layer = (g: Game, id: Cave) => g.site.survey.caves.findIndex((c) => c.plan.id === id) + 1
function mine(id: Cave, x: number, y: number) {
  const g = village()
  carry(g)
  move(g, id, x, y)
  run(g, 2)
  return g
}
function move(g: Game, id: Cave, x: number, y: number, up = 0) {
  const l = layer(g, id)
  Object.assign(g.state.hero, { layer: l, x, y, z: g.space.ground(l, x, y) + up, vx: 0, vy: 0 })
  g.active = []
}
// 主人公を傷つけずに、巨人の動きだけを見る。
const heal = (g: Game) => {
  g.state.hero.hp = 100
  g.state.hero.wounds = []
  delete g.state.hero.dead
}
const id = (g: Game, name: string) => g.site.posts.find((p) => p.id.endsWith(`mine/${name}`))!.id
const stone = (g: Game, x: number, y: number) =>
  g.sound('hit', { layer: g.state.hero.layer, x, y, z: -17 }, 13, { by: '' })
const [prop] = props

test('地上と地下のすべての物へ、仕掛けの前でも後でも歩いて行ける', () => {
  const g = village()
  const flags = ['mineFall', 'mineCage', 'mineProp1', 'mineProp2', 'mineProp3', 'mineBreach']
  const after = flags.map((k) => `fell/${k}`)
  try {
    expect(unreached(g.site, [], 'mine')).toEqual([])
    expect(
      unreached(
        g.site,
        [...flags, ...after, 'minePump', 'mineLift', 'mineSong', 'stake/mine'],
        'mine',
      ),
    ).toEqual([])
  } finally {
    g.site.on = () => false
  }
})

test('坑夫長の足が止まると一度だけ息が漏れ、逆へ踏み出す時だけ擦れる', () => {
  const g = arena(),
    f = put(g, 'golm', 6, 0)
  const tread = (speed: number, ticks: number) => {
    g.cues.length = 0
    for (let i = 0; i < ticks; i++) {
      f.vx = speed
      f.vy = 0
      golm(g, f, foeOf(f.kind), { sees: false, target: undefined, d: 6, heard: false })
    }
    return g.cues.map((c) => c.name)
  }
  expect(tread(0, 30)).toEqual([])
  expect(tread(-2, 24)).toEqual(['step'])
  expect(tread(0, 30)).toEqual(['breath'])
  expect(tread(-2, 24)).toEqual(['step'])
  expect(tread(2, 24)).toEqual(['drag', 'step'])
  expect(g.state.noises).toEqual([])
})
test('巨人は投げた石の音へ歩き、綱を引いた支柱の下敷きになる', () => {
  const g = mine('mine-deep', prop.rope[0], prop.rope[1])
  const f = digger(g)!
  Object.assign(f, { x: prop.x + 4, y: prop.y + 1.5 })
  run(g, 5, { crouch: true })
  stone(g, prop.x, prop.y + 0.6)
  run(g, 12 * rate, { crouch: true }, () => Math.hypot(f.x - prop.x, f.y - prop.y) < 2.2)
  expect(Math.hypot(f.x - prop.x, f.y - prop.y)).toBeLessThan(2.3)
  expect(f.mind).not.toBe('chase')
  const { hp } = f
  use(g, 'deed', id(g, prop.id))
  run(g, 3, { crouch: true })
  // 天井の石が落ちてくるまでは、まだ潰れない。
  expect(f.form['pinned']).toBeUndefined()
  run(g, 14, { crouch: true })
  expect(f.form['pinned']).toBe(1)
  expect(f.hp).toBeLessThan(hp - 100)
  // 保存して読み直しても、挟まったまま。
  const back = digger(reload(g))!
  expect(back.form['pinned']).toBe(1)
  run(g, 21 * rate, { crouch: true }, () => !f.form['pinned'])
  expect(f.form['pinned']).toBeUndefined()
  expect(f.form['open']).toBe(0)
})

test('巨人の突進を支柱へ誘っても、下敷きにできる', () => {
  const g = mine('mine-deep', prop.x + 5.5, prop.y)
  const f = digger(g)!
  Object.assign(f, { x: prop.x - 0.2 - 4.4, y: prop.y, facing: 0, mind: 'chase', aware: 1 })
  Object.assign(f, { target: 'hero' })
  const log = run(
    g,
    14 * rate,
    () => {
      heal(g)
      // 支柱の向こうで音を立て続ける。
      if (g.tick % 12 === 0)
        g.sound('step', { ...g.state.hero, x: prop.x + 5.5 }, 14, { by: 'hero' })
      return { crouch: true }
    },
    () => !!f.form['pinned'],
  )
  expect(f.form['pinned'], log.said.join()).toBe(1)
})

test('暗い坑道で横穴に入って動かなければ、巨人は前を通り過ぎる', () => {
  const g = mine('mine-deep', 1021, 499)
  move(g, 'mine-deep', 1031, 517.6)
  const { said } = run(g, 3)
  expect(said.join()).toContain('重い足音')
  move(g, 'mine-deep', 1034.4, 513)
  const f = digger(g)!
  let near = 99
  run(g, 60 * rate, () => {
    near = Math.min(near, Math.hypot(f.x - 1034.4, f.y - 513))
    return { crouch: true }
  })
  expect(near).toBeLessThan(6)
  expect(f.mind).toBe('idle')
  expect(g.state.hero.hp).toBeGreaterThan(95)
})

test('暗い坑道で走れば、巨人に見つかる', () => {
  const g = mine('mine-deep', 1040, 517)
  const f = digger(g)!
  Object.assign(f, { x: 1050, y: 511.6, z: g.space.ground(f.layer, 1050, 511.6) })
  run(
    g,
    8 * rate,
    (t) => {
      heal(g)
      return { mx: Math.floor(t / 20) % 2 ? 1 : -1, run: true }
    },
    () => f.mind === 'chase',
  )
  expect(f.mind).toBe('chase')
})

test('追われている途中で保存しても、続きが変わらない', () => {
  const g = mine('mine-deep', 1040, 517)
  const f = digger(g)!
  Object.assign(f, { x: 1050, y: 511.6, z: g.space.ground(f.layer, 1050, 511.6) })
  stone(g, 1042, 516)
  const flee = (t: number) => (heal(g), { mx: Math.floor(t / 20) % 2 ? 1 : -1, run: true })
  run(g, 8 * rate, flee, () => f.mind === 'chase')
  const [again, whole] = forked(g, 5 * rate, (h) => ((h.hp = 100), { mx: -1, run: true }))
  expect(again).toEqual(whole)
})

const cross = (crouch: boolean) => {
  const g = mine('mine-upper', 1015, 461)
  move(g, 'mine-upper', 1004, 461.1)
  run(
    g,
    24 * rate,
    () => (heal(g), { mx: 1, crouch, run: !crouch }),
    () => g.state.hero.x > 1023.4 || !!g.flag('mineFall'),
  )
  return g
}
test('三枚目の橋は、急いで渡ると落ち、しゃがんで渡れば持つ', () => {
  const slow = cross(true)
  run(slow, 6 * rate, { mx: 1, crouch: true }, () => slow.state.hero.x > 1023.4)
  expect(slow.flag('mineFall')).toBe(0)
  expect(slow.state.hero.x).toBeGreaterThan(1022)
  const fast = cross(false)
  expect(fast.flag('mineFall')).toBe(1)
  run(fast, 2 * rate)
  expect(fast.state.hero.z).toBeLessThan(-1.8)
  expect(fast.active.filter((f) => f.aware > 0.1).length).toBeGreaterThan(6)
})

test('汲み上げ機を直すと水が引き、音が巨人を貯蔵庫へ呼ぶ', () => {
  const g = mine('mine-deep', 1037.4, 479.8)
  const l = g.state.hero.layer,
    f = digger(g)!
  carry(g, 'hammer', 'scrap*2', 'rope')
  expect(g.space.depth({ layer: l, x: 1050, y: 486, z: -17.3 })).toBeGreaterThan(1.5)
  g.state.foes = g.state.foes.filter((o) => o.kind === 'golm')
  use(g, 'deed', id(g, 'pump'))
  expect(g.space.depth({ layer: l, x: 1050, y: 486, z: -17.3 })).toBe(0)
  move(g, 'mine-deep', 1007, 487)
  run(g, 45 * rate, () => {
    heal(g)
    return { crouch: true }
  })
  expect(Math.hypot(f.x - 1037.4, f.y - 479)).toBeLessThan(9)
  run(g, 70 * rate, () => (heal(g), { crouch: true }))
  expect(g.flag('mineRev')).toBe(0)
})

function drive(g: Game) {
  for (let i = 0; i < strokes + 2 && !g.flag('stake/mine'); i++) {
    heal(g)
    use(g, 'drive', id(g, 'stake'))
  }
}
test('歌で巨人を壁へ呼べば、倒さずに楔を打てる', () => {
  const g = mine('mine-deep', 1083, 514.6)
  const f = digger(g)!
  use(g, 'deed', id(g, 'wall'))
  run(g, 2)
  expect(f.form['lull']).toBeGreaterThan(g.tick)
  move(g, 'mine-deep', 1070, 496)
  run(g, 20 * rate, { crouch: true })
  expect(Math.hypot(f.x - 1081.6, f.y - 513.4)).toBeLessThan(2.5)
  move(g, 'mine-deep', 1067, 482.4)
  g.state.foes = g.state.foes.filter((o) => o.kind !== 'leech')
  drive(g)
  expect(g.flag('stake/mine')).toBe(1)
  expect(g.flag('mineBreach')).toBe(0)
  expect(f.dead).toBeUndefined()
  // 打ち終えると、巨人は追うのをやめる。
  run(g, 30 * rate)
  expect(f.mind).toBe('idle')
  expect(digger(reload(g))!.form['wrath']).toBeUndefined()
})

test('巨人を放っておくと、楔の音を聞いて瓦礫を崩しに来る', () => {
  const g = mine('mine-deep', 1067, 482.4)
  const f = digger(g)!
  g.state.foes = g.state.foes.filter((o) => o.kind !== 'leech')
  let said = ''
  for (let i = 0; i < 3; i++) said += use(g, 'drive', id(g, 'stake')).said.join()
  said += run(
    g,
    40 * rate,
    () => {
      heal(g)
      if (g.tick % 60 === 0) g.sound('step', g.state.hero, 12, { by: 'hero' })
      return { crouch: true }
    },
    () => !!g.flag('mineBreach') && f.y < 487,
  ).said.join()
  expect(said).toContain('瓦礫')
  expect(g.flag('mineBreach')).toBe(1)
  expect(f.y).toBeLessThan(489)
})

// 綱を引いた所に立ち、支柱か籠の下にいる巨人を下敷きにする。
const traps = [...props, { id: 'mineCage', ...cage, rope: [1025, 494.2] }] as const
function topple(p: (typeof traps)[number], cls: ClassId = 'knight') {
  const g = village(cls)
  move(g, 'mine-deep', p.rope[0], p.rope[1])
  run(g, 2)
  g.state.foes = g.state.foes.filter((o) => o.kind === 'golm')
  const f = digger(g)!
  Object.assign(f, { x: p.x, y: p.y, z: g.space.ground(g.state.hero.layer, p.x, p.y) })
  g.set(p.id, 1)
  run(
    g,
    2 * rate,
    () => (heal(g), { crouch: true }),
    () => !!f.form['pinned'],
  )
  expect(f.form['pinned'], p.id).toBe(1)
  return { g, f }
}
test('どの支柱や籠で下敷きにしても、歩いて楔まで行き、巨人が来る前に打ち終えられる', () => {
  for (const p of traps) {
    const { g } = topple(p),
      { hero } = g.state,
      to = { layer: hero.layer, x: 1067, y: 482.4, z: g.space.ground(hero.layer, 1067, 482.4) },
      way = stroll(g.router, hero, to)
    expect(way, p.id).toBeDefined()
    // 立って歩く速さは、秒速2.35 m。
    run(g, Math.ceil((way! / 2.35) * rate), () => (heal(g), { crouch: true }))
    move(g, 'mine-deep', to.x, to.y)
    drive(g)
    expect(g.flag('stake/mine'), p.id).toBe(1)
    expect(g.flag('mineBreach'), p.id).toBe(0)
  }
})
test('下敷きにした巨人の胴を強打し続けても、籠を使う処刑人のほかは1回で倒し切れない', () => {
  const tries = classes.flatMap((cls) => [traps[0], traps[3]].map((p) => ({ cls, p })))
  for (const { cls, p } of tries) {
    // 籠は1回しか落とせず、傷も深いので、大斧なら倒し切れる。
    if (cls === 'headsman' && p.id === 'mineCage') continue
    const { g, f } = topple(p, cls),
      { hero } = g.state,
      { hp } = f
    run(
      g,
      40 * rate,
      (t) => {
        heal(g)
        const aim = Math.atan2(f.y - hero.y, f.x - hero.x),
          bow = cls === 'hunter',
          i = { aim, aimed: true, far: Math.hypot(f.x - hero.x, f.y - hero.y) }
        if (i.far > (bow ? 7 : 2.4))
          return { ...i, mx: Math.cos(aim), my: Math.sin(aim), run: true }
        // 弓は32 tick 引いて放つ。
        if (bow) return { ...i, draw: t % 45 < 32, attack: t % 45 === 32 }
        return { ...i, heavy: !hero.act && hero.breath > 25 }
      },
      () => !f.form['pinned'] || f.dead !== undefined,
    )
    expect(f.dead, `${cls} ${p.id}`).toBeUndefined()
    expect(f.form['pinned'], `${cls} ${p.id}`).toBeUndefined()
    // 攻撃は当たっている。
    expect(f.hp, `${cls} ${p.id}`).toBeLessThan(hp - 200)
  }
})

test('巨人は傷が深くなると、岩を投げ、突進の間を詰める', () => {
  const [calmer, wilder] = [1, 0.45].map((share) => {
    const g = mine('mine-deep', 1064, 502)
    const f = digger(g)!,
      { hero } = g.state
    // 下敷きになると傷に関わらず岩を投げるので、支柱は先に倒しておく。
    g.state.foes = []
    for (const p of props) g.set(p.id, 1)
    run(g, 2 * rate, () => (heal(g), {}))
    Object.assign(hero, { x: 1064, y: 502, z: g.space.ground(hero.layer, 1064, 502) })
    g.state.foes = [f]
    const from = { x: hero.x, y: hero.y }
    // 巨人と主人公の間を遮る物がない、広い所を選ぶ。
    const spots: { x: number; y: number }[] = []
    for (let k = 0; k < 24; k++) {
      const p = {
        x: from.x + Math.cos((k * Math.PI) / 12) * 9,
        y: from.y + Math.sin((k * Math.PI) / 12) * 9,
      }
      const z = g.space.ground(hero.layer, p.x, p.y)
      if (Math.abs(z - hero.z) < 0.6 && g.space.free(hero.layer, p.x, p.y, z, 1.2, 2.5))
        if (
          g.space.ray(hero.layer, { x: hero.x, y: hero.y, z: hero.z + 1.2 }, { ...p, z: z + 1.6 }) >
          0.97
        )
          spots.push(p)
    }
    expect(spots.length).toBeGreaterThan(0)
    f.hp *= share
    const began: Record<string, number> = {}
    const rams: number[] = []
    let was = ''
    run(g, 60 * rate, (t) => {
      heal(g)
      // 近づかれたら、また離れた所から始める。
      if (t % (3 * rate) === 0) {
        Object.assign(hero, { ...from, vx: 0, vy: 0 })
        const p = spots[(t / (3 * rate)) % spots.length]!
        Object.assign(f, { ...p, layer: hero.layer, z: g.space.ground(hero.layer, p.x, p.y) })
        delete f.act
        delete f.form['ram']
        delete f.form['charge']
      }
      if (t % 10 === 0) stone(g, hero.x, hero.y)
      const name = f.act?.name ?? ''
      if (name && name !== was) {
        began[name] = (began[name] ?? 0) + 1
        if (name === 'charge') rams.push(t)
      }
      was = name
      return {}
    })
    const gap = Math.min(...rams.slice(1).map((t, i) => t - rams[i]!))
    expect(f.form['pinnedBefore']).toBeUndefined()
    return { began, gap, phase: f.form['phase'] }
  })
  expect(calmer!.began['charge']).toBeGreaterThan(0)
  expect(calmer!.began['hurl']).toBeUndefined()
  expect(wilder!.phase).toBe(2)
  expect(wilder!.began['hurl']).toBeGreaterThan(0)
  expect(wilder!.gap).toBeLessThan(calmer!.gap)
})

test('打ち終えた後に殴れば、巨人はまた襲ってくる', () => {
  const g = mine('mine-deep', 1064, 502)
  const f = digger(g)!
  g.set('stake/mine', 1)
  run(g, 10 * rate, () => (heal(g), {}))
  expect(f.mind).toBe('idle')
  Object.assign(f, { hurt: g.tick, aware: 1, mind: 'notice', target: 'hero' })
  f.form['last'] = 1
  Object.assign(f, { seen: { ...g.state.hero, t: g.tick } })
  run(g, 5)
  expect(f.form['wrath']).toBe(1)
  expect(f.mind).toBe('chase')
})

test('坑夫の札は、昇降機も汲み上げ機も直さずに四枚集まる', () => {
  const g = village()
  const tags = g.site.stores.filter(
    (s) => s.id.includes('/mine/') && s.fixed?.some((v) => v.startsWith('minersTag')),
  )
  expect(tags.length).toBeGreaterThanOrEqual(4)
})

test('交代の鐘を鳴らすと、作業場の死者が鐘へ集まる', () => {
  const g = village()
  Object.assign(g.state.hero, { ...g.site.at(1008.8, 504.4) })
  g.active = []
  run(g, 2)
  const bell = g.site.posts.find((p) => p.id.endsWith('mine/bell'))!
  const near = () =>
    g.state.foes.filter((f) => !f.layer && Math.hypot(f.x - bell.x, f.y - bell.y) < 9).length
  const before = near()
  use(g, 'deed', bell.id)
  Object.assign(g.state.hero, { ...g.site.at(1022, 524) })
  run(g, 20 * rate, () => (heal(g), { crouch: true }))
  expect(near()).toBeGreaterThan(before + 3)
})

test('監督の机の鍵で火薬庫が開き、巻き上げ機を直すと昇降機で底へ下りられる', () => {
  const g = village()
  const door = g.site.doors.find((d) => d.lock === 'powderKey')!
  Object.assign(g.state.hero, { ...g.site.at(door.x, door.y - 0.8) })
  g.active = []
  carry(g)
  expect(offers(g).some((o) => o.act === 'unlock' && o.target === door.id)).toBe(false)
  const desk = g.site.stores.find((s) => s.name === '監督の机')!
  expect(desk.fixed).toContain('powderKey')
  carry(g, 'powderKey')
  use(g, 'unlock', door.id)
  expect(offers(g).some((o) => o.act === 'door' && o.target === door.id)).toBe(true)
  const lift = g.site.passages.find((p) => p.id.endsWith('mine/lift'))!
  Object.assign(g.state.hero, { ...g.site.at(1021, 499.4) })
  expect(offers(g).some((o) => o.act === 'pass' && o.target === lift.id)).toBe(false)
  carry(g, 'hammer', 'rope*2', 'scrap')
  use(g, 'deed', id(g, 'lift'))
  use(g, 'pass', lift.id)
  run(g, 3 * rate)
  expect(g.state.hero.layer).toBe(layer(g, 'mine-deep'))
})

test('汲み上げ機の後、巨人は狭い坑道の途中で足踏みせずに、音のした所まで来る', () => {
  const g = mine('mine-deep', 1040, 478),
    f = digger(g)!,
    { hero } = g.state
  g.set('minePump', 1)
  g.flood('mineSump', -18.2)
  Object.assign(f, { x: 1060, y: 498 })
  const noise = () => g.sound('step', hero, 20, { by: 'hero' })
  let still = 0,
    worst = 0
  for (let t = 0; t < 25 * rate; t++) {
    heal(g)
    if (t % rate === 0) noise()
    const { x, y } = f
    run(g, 1, { crouch: true })
    still =
      Math.hypot(f.vx, f.vy) > 0.4 && Math.hypot(f.x - x, f.y - y) * rate < 0.1 ? still + 1 : 0
    worst = Math.max(worst, still)
  }
  expect(worst).toBeLessThan(rate)
  expect(Math.hypot(f.x - hero.x, f.y - hero.y)).toBeLessThan(8)
})
