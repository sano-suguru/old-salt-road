import { describe, expect, it } from 'vitest'
import { sleepRate } from '../src/sim/clock.ts'
import { keysOf } from '../src/core/keys.ts'
import { foeOf, foes } from '../src/sim/data/foes.ts'
import { gather } from '../src/sim/foes/index.ts'
import type { Game } from '../src/sim/game.ts'
import { die } from '../src/sim/hurt.ts'
import { offers, through } from '../src/sim/offers.ts'
import { folkIds, hourTicks, isNight, rate, type Foe, type FolkId } from '../src/sim/state.ts'
import { succeed } from '../src/sim/story.ts'
import { fell } from '../src/sim/strike.ts'
import {
  arena,
  at,
  calm,
  carry,
  dummy,
  mid,
  order,
  put,
  reload,
  run,
  use,
  wall,
} from './sim-arena.ts'
import { fixedSite } from './world-walk.ts'

// 昼と夜の移り変わり、鼓動、起き上がり、流入。
// 眠っている時と同じ速さで時間だけを進める。眠らないので、途中で起こされない。
const quick = (sleepRate - 1) / hourTicks
function wait(g: Game, to: number, each: () => void = () => {}) {
  while (g.state.time < to) {
    run(g, 1)
    g.state.time += quick
    calm(g)
    if (g.state.hero.dead === undefined) g.state.hero.hp = 100
    each()
  }
}
// 夕方の少し前から始まる、何もない土地。
const dusk = (time = 18.9) => arena({ time, sky: true })
const corpse = (g: Game, x: number, o: Partial<Foe> = {}) => {
  const f = put(g, 'walker', x, 0, dummy(o))
  fell(g, f, 0, 'hero')
  return f
}

const walked = (time: number) => {
  const g = arena({ time }),
    f = put(g, 'walker', 25, 0)
  let far = 0
  run(g, 1200, {}, () => {
    far = Math.max(far, Math.hypot(f.x - f.home.x, f.y - f.home.y))
    return false
  })
  return far
}

describe('重なった遺体', () => {
  it('近い方を調べ終えていても、まだ調べていない遺体を調べられる', () => {
    const g = arena()
    g.state.hero.left = { id: 'torch', n: 1, loaded: true }
    const near = corpse(g, 0.31),
      far = corpse(g, 1.5)
    Object.assign(near, { searched: true, stock: [] })
    expect(offers(g).find((o) => o.act === 'body')?.target).toBe(far.id)
    Object.assign(far, { searched: true, stock: [] })
    expect(offers(g).find((o) => o.act === 'burnBody')?.target).toBe(near.id)
  })
})
describe('鼓動', () => {
  it('夕方の最初の鼓動は一晩に一度だけ鳴り、夜の間は鼓動が続き、昼は止む', () => {
    const g = dusk()
    const first: number[] = [],
      beats: number[] = []
    wait(g, 24 + 24 + 21, () => {
      for (const c of g.cues)
        if (c.name === 'heartbeat') {
          const h = g.state.time % 24
          beats.push(h)
          if (c.stuff === 'first') first.push(g.state.time)
        }
    })
    expect(first.map((t) => Math.floor(t))).toEqual([19, 24 + 19, 48 + 19])
    expect(beats.filter((h) => h > 5.7 && h < 18.9)).toEqual([])
    expect(beats.length).toBeGreaterThan(20)
  })
  it('夕方の鼓動をまたいで保存しても、最初の鼓動は二度鳴らない', () => {
    let g = dusk()
    let n = 0
    const listen = () => {
      n += g.cues.filter((c) => c.name === 'heartbeat' && c.stuff === 'first').length
    }
    wait(g, 19.02, listen)
    g = reload(g)
    wait(g, 21, listen)
    expect(n).toBe(1)
  })
  it('最初の鼓動で、死者は手を止めて都の方角を向く', () => {
    const g = dusk(18.99)
    const list = [0, 1, 2].map((i) => put(g, 'walker', 12 + i * 2, i * 3, { facing: i * 2 }))
    run(g, 110)
    expect(Math.max(...list.map((f) => Math.hypot(f.vx, f.vy)))).toBeLessThan(0.1)
    for (const f of list)
      expect(Math.cos(f.facing - list[0]!.facing), `${f.id}の向き`).toBeGreaterThan(0.95)
  })
  it('夜になると、持ち場の死者が歩き出す', () => {
    expect(walked(36)).toBeLessThan(0.7)
    expect(walked(46)).toBeGreaterThan(4)
  })
})

const near = (fire: boolean) => {
  const g = arena({ time: 46, sky: false }),
    f = corpse(g, -20)
  if (fire) f.burning = 1e6
  const list = [0, 1, 2, 3, 4].map((i) => put(g, 'walker', -20, 16 + i * 1.5))
  let least = 99
  run(g, 1800, {}, () => {
    for (const o of list) least = Math.min(least, Math.hypot(o.x - f.x, o.y - f.y))
    return false
  })
  return least
}

// 次の夜の終わりまで待ち、起き上がった回数を数える。
const rises = (g: Game, f: Foe, to: number) => {
  let n = 0,
    down = true
  wait(g, to, () => {
    if (down && f.dead === undefined) {
      n++
      down = false
      fell(g, f, 0, 'hero')
      down = true
    }
  })
  return n
}

describe('起き上がり', () => {
  it('朝に倒した死者は、次の夜に一度だけ起き上がり、その後は起き上がらない', () => {
    const g = dusk(8)
    const f = corpse(g, 5)
    expect(rises(g, f, 18.9)).toBe(0)
    expect(rises(g, f, 30)).toBe(1)
    expect(rises(g, f, 54)).toBe(0)
  })
  it.each(keysOf(foes).filter((k) => foeOf(k).rises && k !== 'walker'))(
    '%s も、次の夜に一度だけ起き上がる',
    (kind) => {
      const g = dusk(8),
        f = put(g, kind, 5, 0, dummy())
      run(g, 10)
      fell(g, f, 0, 'hero')
      expect(rises(g, f, 30), '最初の夜').toBe(1)
      expect(rises(g, f, 54), '次の夜').toBe(0)
    },
  )
  it('午後に倒した死者も、その日の夜に起き上がる', () => {
    const g = dusk(14)
    const f = corpse(g, 5)
    expect(rises(g, f, 30)).toBe(1)
  })
  it('夜に倒した死者は、同じ夜には起き上がらず、次の夜に起き上がる', () => {
    const g = dusk(22)
    const f = corpse(g, 5)
    expect(rises(g, f, 29.7)).toBe(0)
    expect(rises(g, f, 54)).toBe(1)
  })
  it('胸に釘を打つか焼いた死者は、起き上がらない', () => {
    for (const act of ['nail', 'burnBody']) {
      const g = dusk(9),
        f = corpse(g, 1)
      carry(g, 'hammer', 'nails*3', 'flint', 'wood')
      use(g, act, f.id)
      const left = g.state.hero.bag.map((s) => s.id)
      expect(left).not.toContain(act === 'nail' ? 'nails' : 'wood')
      expect(rises(g, f, 30), act).toBe(0)
    }
  })
  it('遺体を焼く光に、夜の死者が寄ってくる', () => {
    expect(near(true)).toBeLessThan(near(false))
  })
  it('獣は起き上がらない', () => {
    const g = dusk(9),
      f = put(g, 'hound', 5, 0, dummy())
    fell(g, f, 0, 'hero')
    expect(rises(g, f, 30)).toBe(0)
  })
  it('同じ所で何人倒れても、前の主人公は一人しか起き上がらない。倒せば、次の夜に別の一人が起きる', () => {
    const g = dusk(9)
    for (const x of [0, 3, 6]) {
      Object.assign(g.state.hero, { x: mid.x + x, y: mid.y })
      die(g, { by: 'walker' })
      run(g, 200)
      succeed(g, 'hunter', { ...at(g), x: mid.x - 45, turn: 0 })
      g.state.time = 9
    }
    const own = () => g.state.foes.filter((f) => f.who)
    const up = () => own().filter((f) => f.dead === undefined)
    const steady = () => up().forEach((f) => (f.form['fixed'] = 1))
    expect(own()).toHaveLength(3)
    wait(g, 30, steady)
    expect(up()).toHaveLength(1)
    const first = up()[0]!
    fell(g, first, 0, 'hero')
    wait(g, 54, steady)
    expect(up()).toHaveLength(1)
    expect(up()[0]).not.toBe(first)
  })
  it('前の主人公の遺体は次の夜に起き上がり、倒すと持ち物を取り戻せる', () => {
    const g = dusk(9),
      { hero } = g.state
    const had = [hero.right!.id, ...hero.bag.map((s) => s.id)]
    die(g, { by: 'walker' })
    run(g, 200)
    succeed(g, 'hunter', { ...at(g), x: mid.x + 8, turn: 0 })
    const f = g.state.foes.find((o) => o.who === 'knight')!
    expect(f, '前の主人公の遺体').toBeDefined()
    wait(g, 30, () => {
      if (f.dead === undefined) f.form['fixed'] = 1
    })
    expect(f.risen, '起き上がった').toBeGreaterThan(0)
    if (f.dead === undefined) fell(g, f, 0, 'hero')
    const left = [...(f.stock ?? []), ...g.state.drops.map((d) => d.stack)].map((s) => s.id)
    for (const id of had) expect(left).toContain(id)
  })
})

const comers = (g: Game) => g.state.foes.filter((f) => f.passing).length

// 夜の種類をそろえて、同じ夜に来る数を比べる。
const raid = (go: (g: Game, t: number) => void) => {
  const g = arena({ time: 45, sky: true })
  g.state.night = {
    day: 1,
    kind: 'horde',
    waves: [
      { at: 45.02, kind: 'horde', n: 6, from: 1 },
      { at: 45.2, kind: 'few', n: 2, from: 3 },
    ],
    guard: [],
  }
  let t = 0,
    most = 0
  const seen = new Set<string>()
  while (g.state.time < 45.4) {
    go(g, t++)
    run(g, 1)
    calm(g)
    g.state.hero.hp = 100
    delete g.state.hero.held
    for (const f of g.state.foes) if (f.passing) seen.add(f.id)
    most = Math.max(most, comers(g))
  }
  return seen.size
}

describe('流入', () => {
  it('短い移動を往復しても、夜に流れてくる数は増えない', () => {
    const still = raid(() => {})
    expect(still).toBe(8)
    expect(
      raid((g, t) => {
        g.state.hero.x = mid.x + (Math.floor(t / 60) % 2 ? 40 : 0)
      }),
    ).toBeLessThanOrEqual(still)
  })
  it('保存と読み込みを繰り返しても、夜に流れてくる数は増えない', () => {
    let g = arena({ time: 45, sky: true })
    g.state.night = {
      day: 1,
      kind: 'horde',
      waves: [{ at: 45.02, kind: 'horde', n: 6, from: 1 }],
      guard: [],
    }
    for (let i = 0; i < 12; i++) {
      run(g, 30)
      g.state.hero.hp = 100
      g = reload(g)
    }
    expect(comers(g)).toBe(6)
  })
  it('流れてくる者は、目の前ではなく遠くに現れる', () => {
    const g = arena({ time: 45, sky: true })
    g.state.night.day = 1
    g.state.night.waves = [{ at: 45.01, kind: 'horde', n: 8, from: 2 }]
    run(g, 60, {}, () => comers(g) > 0)
    const list = g.state.foes.filter((f) => f.passing)
    expect(list.length).toBeGreaterThan(0)
    for (const f of list) expect(Math.hypot(f.x - mid.x, f.y - mid.y)).toBeGreaterThan(30)
  })
  it('始めたその日の夜にも、敵が来る夜の予定が立つ', () => {
    // どの主人公も17時に始まる。
    const g = dusk(17)
    wait(g, 20)
    expect(g.state.night.day).toBe(0)
    expect(g.state.night.waves.length).toBeGreaterThan(0)
  })
  it('夕方に次の主人公へ替わっても、その夜の予定が立つ', () => {
    const g = dusk(38)
    die(g, { by: 'walker' })
    run(g, 200)
    succeed(g, 'hunter', { ...at(g), turn: 0 })
    const { time } = g.state
    wait(g, Math.floor(time / 24) * 24 + 20)
    expect(isNight(g.state)).toBe(true)
    expect(g.state.night.day).toBe(Math.floor((g.state.time - 12) / 24))
  })
  it('10夜の間に、静かな夜、少数の夜、大群の夜が、続かずに混ざる', () => {
    const g = dusk(14.99),
      kinds: string[] = []
    for (let d = 0; d < 10; d++) {
      g.state.time = d * 24 + 14.99
      run(g, 60)
      g.state.night.waves = []
      kinds.push(g.state.night.kind)
    }
    expect(new Set(kinds)).toEqual(new Set(['quiet', 'few', 'horde']))
    // 最初の夜は少数にする決まりがあるので、2夜目から比べる。
    for (let i = 1; i < kinds.length; i++) expect(kinds[i], kinds.join()).not.toBe(kinds[i - 1])
  })
  it('敵は74 m以内で出現し、62 m未満で距離と同距離の識別子順に動く', () => {
    const g = arena()
    const seat = (id: string, x: number, y = 0) =>
      g.site.seat(id, 'walker', { layer: 0, x: mid.x + x, y: mid.y + y, z: 0 }).id
    const edge = seat('edge', -74)
    seat('outside', 0, 74.01)
    seat('diagonal', 55, 55)
    const asleep = seat('asleep', 62),
      far = seat('far', 0, -61.99),
      left = seat('left', -5),
      right = seat('right', 3, 4)
    gather(g)
    expect(g.state.foes.map((f) => f.seat)).toEqual([edge, asleep, far, left, right])
    expect(g.active.map((f) => f.seat)).toEqual([left, right, far])
  })
  it('同じ升で距離と旗が変わった時も、隣の升や別の層に移った時も、新たな配置を拾う', () => {
    const g = arena(),
      { hero } = g.state
    const seat = (id: string, x: number, layer = 0, when?: string) =>
      g.site.seat(id, 'walker', { layer, x, y: mid.y, z: 0 }, when ? { when } : {}).id
    const edge = seat('edge', 275),
      hidden = seat('hidden', 211, 0, 'open'),
      next = seat('next', 283),
      below = seat('below', 211, 1)
    gather(g)
    expect(g.state.foes).toEqual([])
    hero.x = 201
    g.set('open')
    gather(g)
    expect(g.state.foes.map((f) => f.seat)).toEqual([edge, hidden])
    hero.x = 209
    gather(g)
    expect(g.state.foes.map((f) => f.seat)).toEqual([edge, hidden, next])
    hero.layer = 1
    gather(g)
    expect(g.active.map((f) => f.seat)).toEqual([below])
  })
  it('一度に動く敵の数には上限があり、保存した直後も変わらない', () => {
    const g = arena({ time: 36 })
    for (let i = 0; i < 70; i++) put(g, 'walker', 20 + (i % 10) * 1.5, Math.floor(i / 10) * 1.5)
    run(g, 30)
    const n = g.active.filter((f) => f.dead === undefined).length
    expect(n).toBeLessThan(70)
    expect(n).toBeGreaterThan(20)
    expect(reload(g).active.length).toBe(n)
  })
  it('朝になると、夜に流れてきた者は遠くから順に去り、増え続けない', () => {
    const g = arena({ time: 45, sky: true })
    g.state.night.day = 1
    g.state.night.waves = [{ at: 45.01, kind: 'horde', n: 8, from: 2 }]
    run(g, 60)
    expect(comers(g)).toBeGreaterThan(0)
    g.state.hero.x = mid.x - 90
    g.state.time = 55
    run(g, 200)
    expect(comers(g)).toBe(0)
  })
})

const deaths = (guard: boolean) => {
  let n = 0
  for (let seed = 1; seed < 80; seed++) {
    const g = morning(seed, guard ? ['liese'] : [])
    wait(g, 53.65)
    if (lost(g).includes('liese')) n++
  }
  return n
}

const lost = (g: Game) => folkIds.filter((id) => !g.state.folk[id].alive)

// 補強も守りもない家に二人がいるまま、大群の夜を過ごす。
function morning(seed: number, guard: FolkId[] = []) {
  const g = arena({ time: 53, sky: true })
  g.state.seed = seed
  g.set('dawn', 1)
  g.state.night = { day: 1, kind: 'horde', waves: [], guard }
  return g
}

describe('住民の夜', () => {
  it('一晩に失う住民は多くても一人で、朝のうちに決まる', () => {
    let some = 0
    for (let seed = 1; seed < 25; seed++) {
      const g = morning(seed)
      wait(g, 53.7)
      const early = lost(g)
      expect(early.length).toBeLessThanOrEqual(1)
      some += early.length
      // 昼に、もう一度抽選しない。
      g.state.time = 59.98
      wait(g, 60.05)
      expect(lost(g), `種${seed}`).toEqual(early)
    }
    expect(some).toBeGreaterThan(0)
  })
  it('朝に決めた今夜の守りが、夜まで残る', () => {
    const g = morning(3)
    wait(g, 54)
    const id = (['liese', 'till'] as const).find((i) => g.state.folk[i].alive)!
    order(g, { do: 'guard', who: id })
    expect(g.state.night.guard).toEqual([id])
    g.state.time = 59.98
    wait(g, 60.05)
    g.state.time = 68
    wait(g, 68.05)
    expect(g.state.night.guard).toEqual([id])
  })
  it('守りに付けた住民は、付けない時より失いにくい', () => {
    expect(deaths(true)).toBeLessThan(deaths(false))
  })
  it('守りに付けられるのは一人だけで、死んだ者は付けられない', () => {
    const g = morning(1)
    g.state.folk.liese.alive = false
    for (const who of ['liese', 'till', 'jost'] as const) order(g, { do: 'guard', who })
    expect(g.state.night.guard).toEqual(['till'])
  })
  it('失った住民は本人と分かる死者になる。ただしティルは敵にならない', () => {
    let till = false,
      other = false
    for (let seed = 1; seed < 400 && !(till && other); seed++) {
      const g = morning(seed)
      wait(g, 53.65)
      const [id] = lost(g)
      if (!id) continue
      const f = g.state.foes.find((o) => o.who === id)
      if (id === 'till') {
        till = true
        expect(f).toBeUndefined()
        expect(g.state.foes).toEqual([])
      } else {
        other = true
        expect(f, id).toBeDefined()
        expect(f?.dead).toBeUndefined()
        expect(foeOf(f!.kind).size).toBe('human')
      }
    }
    expect([till, other]).toEqual([true, true])
  })
})

// 追われている途中で遠くへ離れ、しばらくして戻る。
const parted = (seconds: number, mind: Foe['mind'] = 'chase') => {
  const g = arena({ time: 46 }),
    f = put(g, 'walker', 6, 0)
  const { home } = f
  Object.assign(f, { mind, aware: mind === 'chase' ? 1 : 0, x: f.x - 3 })
  run(g, 20)
  const x = f.x
  Object.assign(g.state.hero, { x: mid.x + 300 })
  run(g, seconds * 30)
  Object.assign(g.state.hero, { x: mid.x - 40 })
  run(g, 1)
  return { f, home, x }
}
describe('追跡と移動', () => {
  it('長く離れていれば、追っていた死者は持ち場へ戻っている。すぐ戻れば、まだ探している', () => {
    const long = parted(60)
    expect(long.f.mind).not.toBe('chase')
    expect(long.f.x).toBeCloseTo(long.home.x, 0)
    const short = parted(10)
    expect(Math.abs(short.f.x - short.x)).toBeLessThan(1.5)
  })
  it('夜に歩き回っていた死者も、長く離れた後は、集まった所に残らない', () => {
    const { f, home } = parted(60, 'wander')
    expect(f.x).toBeCloseTo(home.x, 0)
  })
  it.each(['chase', 'wander'] as const)(
    '次の主人公がすぐに戻っても、倒れた所に敵は溜まっていない(%s)',
    (mind) => {
      const g = arena({ time: 46 }),
        f = put(g, 'walker', 6, 0)
      const { home } = f
      Object.assign(f, { mind, aware: mind === 'chase' ? 1 : 0, x: f.x - 3 })
      run(g, 20)
      die(g, { by: '' })
      succeed(g, 'knight', { ...at(g), x: mid.x - 40, turn: 0 })
      run(g, 1)
      expect(f.x).toBeCloseTo(home.x, 0)
    },
  )
  it('追って別の階へ来た死者は、諦めたら元の階の持ち場へ戻る', () => {
    const g = arena(),
      f = put(g, 'walker', 6, 0)
    f.home = { ...f.home, layer: 3, z: 11 }
    f.mind = 'wary'
    f.form['lately'] = g.state.time - 2
    run(g, 16)
    expect([f.layer, f.x, f.z]).toEqual([3, f.home.x, 11])
    expect(g.active).not.toContain(f)
  })
  it('戸口を抜けても、追っていた死者は少し遅れてついて来て、増えも減りもしない', () => {
    const g = arena({
      time: 46,
      lay: (s) => {
        s.pass('gate', '門', { layer: 0, x: 201, y: 900, z: 0 }, { layer: 0, x: 300, y: 900, z: 0 })
      },
    })
    const f = put(g, 'walker', 3, 0, { mind: 'chase', aware: 1, target: 'hero' })
    f.seen = { ...at(g), t: g.tick }
    through(g, g.site.passages[0]!.id, 'a')
    expect(g.state.hero.x).toBe(300)
    // 息を整えて先へ進める間がある。
    run(g, 90)
    expect(f.x).toBeLessThan(290)
    run(g, 300, {}, () => f.x > 290)
    expect(f.x).toBeGreaterThan(290)
    expect(g.state.foes).toHaveLength(1)
  })
  it('地下の出入口は、地図と文では行動でなく場所の名で呼ぶ', () => {
    const names = fixedSite()
      .passages.filter((p) => p.a.layer || p.b.layer)
      .map((p) => p.place ?? p.name)
    expect(names.length).toBeGreaterThan(30)
    expect(names.filter((n) => /[うくぐすつぬぶむる]$/.test(n))).toEqual([])
  })
  it('着いた所に死者が集まっていても、動き出せるようになるまでは掴まれない', () => {
    const g = arena({
      time: 46,
      lay: (s) => {
        s.pass('gate', '門', { layer: 0, x: 201, y: 900, z: 0 }, { layer: 0, x: 300, y: 900, z: 0 })
      },
    })
    for (const [x, y] of [
      [101, 0],
      [100, 1],
      [100, -1],
    ] as const)
      put(g, 'walker', x, y, { mind: 'chase', aware: 1, target: 'hero' })
    through(g, g.site.passages[0]!.id, 'a')
    const h = g.state.hero
    run(g, 1.8 * rate, {}, () => !!h.held)
    expect(h.held).toBeUndefined()
    run(g, 10 * rate, {}, () => !!h.held)
    expect(h.held).toBeDefined()
  })
  it('起き上がる途中で倒しても、立った姿で残らない', () => {
    for (const kind of keysOf(foes)) {
      const g = arena(),
        f = put(g, kind, 6, 0)
      f.rise = 0.5
      fell(g, f, 0, 'hero')
      expect(f.rise, kind).toBeUndefined()
    }
  })
  it('出入口をついて来た者は居場所を知らず、離れてしゃがんでいれば襲ってこない', () => {
    const g = arena({
        time: 46,
        lay: (s) => {
          s.pass(
            'gate',
            '門',
            { layer: 0, x: 201, y: 900, z: 0 },
            { layer: 0, x: 300, y: 900, z: 0 },
          )
          s.wall(wall(107, 0, 0.2, 3))
        },
      }),
      h = g.state.hero,
      f = put(g, 'walker', 3, 0, { mind: 'chase', aware: 1, target: 'hero' })
    f.seen = { ...at(g), t: g.tick }
    through(g, g.site.passages[0]!.id, 'a')
    // 板壁の裏へ回って、傷の手当てをする。
    Object.assign(h, { x: 309, y: 900 })
    run(g, 10 * rate, { crouch: true })
    expect(f.x).toBeGreaterThan(290)
    expect(f.mind).not.toBe('chase')
    expect(h.hp).toBe(100)
  })
})
