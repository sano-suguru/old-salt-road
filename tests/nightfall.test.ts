import { generatorVersion } from '../src/world/version'
import { describe, expect, test } from 'vitest'
import { actions } from '../src/game/life'
import design from '../data/design.json' with { type: 'json' }
import { stack } from '../src/game/catalog'
import { use, work } from '../src/game/items'
import { maintenance } from '../src/game/build'
import { chore, tolerance, toll } from '../src/game/habits'
import { ajar, canPeek, shoveTicks, swingTicks } from '../src/game/hinges'
import { day, dawn, dusk, hourOf, hush } from '../src/game/hours'
import { leaks, lures, warded } from '../src/game/lures'
import { murmurs } from '../src/game/murmur'
import { distance, sound, type Actor, type Game, type Pos, type Prop } from '../src/game/model'
import { door, start, step, type Controls } from '../src/game/simulation'
import { advanceDead, strangers } from '../src/game/wake'
import { festerTicks, injure } from '../src/game/wounds'
import { parse } from '../src/save/check'
import { strike, warning } from '../src/view/audio'
import { closeUp, opening } from '../src/view/cut'
import { whisper } from '../src/view/whispers'
import { inside } from '../src/world/space'
import type { Land } from '../src/game/model'

// 起伏のない草地。敵と家を試験ごとに置く。
const field = { x: 400, y: 2000, floor: 0 }
function meadow(props: Prop[] = [], houses: Land['houses'] = []): Land {
  return {
    generatorVersion,
    template: 0,
    actors: [],
    props,
    houses,
    roads: [
      {
        cart: true,
        points: [
          { ...field, x: field.x - 70 },
          { ...field, x: field.x + 70 },
        ],
      },
    ],
    spawn: { ...field },
  }
}
function begin(time: number, land = meadow()): Game {
  const g = start(structuredClone(land), 518, '従士')
  g.time = time
  return g
}
const idle = (g: Game, more: Partial<Controls> = {}): Controls => ({
  x: 0,
  y: 0,
  run: false,
  attack: false,
  push: false,
  guard: false,
  aim: { ...g.player, x: g.player.x + 1 },
  ...more,
})
function run(g: Game, ticks: number, more: Partial<Controls> = {}) {
  for (let i = 0; i < ticks; i++) step(g, idle(g, more))
}
function dead(id: string, at: Pos, name = '歩く死者', hp = 60): Actor {
  return { id, name, hp, ...at, home: { ...at }, angle: 0, items: [] }
}
const by = (x: number, y = 0): Pos => ({ x: field.x + x, y: field.y + y, floor: 0 })

const lured = (lit: boolean) => {
  const g = begin(22 * 3600)
  const torch = stack('light', 'torch')
  torch.slot = 'off'
  if (lit) torch.litUntil = g.time + 3600
  g.player.items = g.player.items.filter((s) => s.slot !== 'off')
  g.player.items.push(torch)
  const a = dead('far-1', by(20))
  a.angle = 0
  g.actors.push(a)
  run(g, 420)
  return distance(a, g.player)
}
const siege = (kind: 'hearth' | 'candle', crowd?: number[], at = by(0, 1.5)) => {
  const land = hut()
  land.props.push({
    id: 'light',
    kind,
    name: kind,
    ...at,
    w: 0.4,
    h: 0.4,
    hp: 100,
    items: [],
    fuel: day + 5 * 3600,
    stage: kind === 'candle' ? 1 : 0,
  })
  const g = begin(21 * 3600, land)
  g.player.hp = 100
  if (crowd) g.actors.push(...crowd.map((x, i) => dead('s-' + i, by(x, 9))))
  else g.actors.push(dead('s-1', by(9)), dead('s-2', by(-9)))
  expect(leaks(g, g.houses[0]!)).toBe(true)
  expect(lures(g).length).toBeGreaterThan(0)
  const parts = g.props.filter((p) => p.id === 'door' || p.id === 'window')
  const before = parts.reduce((n, p) => n + p.hp, 0)
  for (let i = 0; i < 1500; i++) {
    if (!crowd && parts.some((p) => p.hp <= 0)) break
    step(g, idle(g))
  }
  return { g, lost: before - parts.reduce((n, p) => n + p.hp, 0) }
}
const limped = (leg: boolean) => {
  const g = begin(12 * 3600)
  if (leg) g.player.leg = 5000
  run(g, 60, { x: 1, run: true })
  return distance(g.player, field)
}
const heal = (splint: boolean) => {
  const g = begin(12 * 3600)
  g.player.leg = 900
  if (splint) g.player.splint = 'leg'
  run(g, 300)
  return 900 - g.player.leg
}
function corpse(g: Game, id = 'c-1', at = by(40)) {
  const a = dead(id, at, '歩く死者', 0)
  a.diedAt = g.time
  g.actors.push(a)
  return a
}
// 作中の時刻だけを進めて、死者の一巡を調べる。
function pass(g: Game, hours: number) {
  const until = g.time + hours * 3600
  while (g.time < until) {
    g.tick += 30
    g.time += 24
    advanceDead(g)
  }
}
const night = (n: number) => (n - 1) * day + dusk

describe('昼の死者', () => {
  test('離れて静かにしていれば襲わず、近づきすぎると振り向く', () => {
    const g = begin(12 * 3600)
    const a = dead('walk-1', by(5))
    a.angle = Math.PI
    g.actors.push(a)
    run(g, 300)
    expect(a.search ?? 0).toBe(0)
    expect(g.player.hp).toBe(100)
    Object.assign(g.player, by(2.8))
    run(g, 20)
    expect(a.search).toBeGreaterThan(0)
    expect(g.noises.some((n) => n.name === '首が鳴る') || a.target).toBeTruthy()
  })
  test('大きな音を立てると仕事をやめて調べに来る', () => {
    const g = begin(12 * 3600)
    const a = dead('walk-1', by(9))
    g.actors.push(a)
    run(g, 5)
    sound(g, g.player, '戸を突き開ける', 13)
    run(g, 2)
    expect(a.search).toBeGreaterThan(0)
  })
  test('死者の歩き方を真似てしゃがむと、振り向く間合いが半分より縮む', () => {
    const g = begin(12 * 3600)
    const a = dead('walk-1', by(3))
    a.angle = Math.PI
    const plain = tolerance(g, a, g.player)
    g.player.crouch = true
    const low = tolerance(g, a, g.player)
    g.player.mimic = true
    expect(tolerance(g, a, g.player)).toBeLessThan(plain / 2)
    expect(low).toBeLessThan(plain)
    g.player.running = true
    expect(tolerance(g, a, g.player)).toBeLessThan(plain / 2)
  })
  test('持ち場の近くにある物が、繰り返す仕事を決める', () => {
    const well: Prop = {
      id: 'well',
      kind: 'well',
      name: '井戸',
      ...by(12),
      w: 1.4,
      h: 1.4,
      hp: 100,
      items: [],
    }
    const g = begin(12 * 3600, meadow([well]))
    expect(chore(g, dead('w', by(10)))).toBe('queue')
    expect(chore(g, dead('g', by(10), '元衛兵'))).toBe('watch')
    expect(['sweep', 'till', 'haul']).toContain(chore(g, dead('x', by(-20))))
  })
})

describe('夕べの鐘と夜', () => {
  test('鐘が鳴ると止まって同じ方を向き、十秒後に夜の行動へ移る', () => {
    const g = begin(dusk)
    g.actors.push(dead('a-1', by(14)), dead('a-2', by(16, 6)))
    toll(g)
    expect(hourOf(g)).toBe('hush')
    run(g, 120)
    const [a, b] = g.actors
    expect(a!.x).toBe(by(14).x)
    expect(Math.abs(a!.angle - b!.angle)).toBeLessThan(0.1)
    g.time = dusk + hush
    expect(hourOf(g)).toBe('night')
    run(g, 600)
    expect(distance(a!, a!.home) + distance(b!, b!.home)).toBeGreaterThan(2)
  })
  test('手に灯りを持つと、暗がりにいる時より遠くから集まる', () => {
    expect(lured(true)).toBeLessThan(lured(false) - 4)
  })
  test('姿を見せる前の物音は敵を動かさず、聞き分けられる名前を持つ', () => {
    const g = begin(12 * 3600)
    g.actors.push(dead('m-1', by(8)), dead('m-2', by(9, 1)))
    const heard = new Set<string>()
    for (let i = 0; i < 300; i++) {
      step(g, idle(g))
      for (const n of g.noises) if (murmurs.has(n.name)) heard.add(n.name)
    }
    expect(heard).toEqual(new Set(['喉が鳴る']))
    expect(g.actors.every((a) => !a.search)).toBe(true)
  })
})

function wall(id: string, kind: Prop['kind'], x: number, y: number, w: number, h: number): Prop {
  return { id, kind, name: kind, ...by(x, y), w, h, hp: 100, items: [], house: 'hut' }
}
// 六メートル四方の家。東に戸、西に窓がある。
function hut(): Land {
  const west = { ...wall('window', 'window', -3, 0, 0.3, 2), hp: 24 }
  return meadow(
    [
      wall('n', 'wall', 0, -3, 6.3, 0.3),
      wall('s', 'wall', 0, 3, 6.3, 0.3),
      wall('e1', 'wall', 3, -1.85, 0.3, 2.3),
      wall('e2', 'wall', 3, 1.85, 0.3, 2.3),
      { ...wall('door', 'door', 3, 0, 0.3, 1.4), hp: 50, open: false },
      wall('w1', 'wall', -3, -2, 0.3, 2),
      wall('w2', 'wall', -3, 2, 0.3, 2),
      west,
    ],
    [{ id: 'hut', name: '農家', ...field, w: 6, h: 6 }],
  )
}

describe('戸と窓', () => {
  test('戸はゆっくり開き、開き切るまで通れない。押し開けると早く、音が遠くへ届く', () => {
    const g = begin(12 * 3600, hut())
    Object.assign(g.player, by(2.2))
    const leaf = g.props.find((p) => p.id === 'door')!
    door(g, leaf)
    expect(leaf.open).toBe(false)
    run(g, Math.floor(swingTicks / 2))
    expect(ajar(g, leaf)).toBeGreaterThan(0.3)
    expect(ajar(g, leaf)).toBeLessThan(0.7)
    expect(leaf.open).toBe(false)
    const copy = parse(JSON.stringify(g))
    run(g, swingTicks)
    run(copy, swingTicks)
    expect(leaf.open).toBe(true)
    expect(copy.props.find((p) => p.id === 'door')!.open).toBe(true)
    door(g, leaf)
    expect(leaf.open).toBe(false)
    g.player.running = true
    door(g, leaf)
    expect(g.noises.at(-1)!.radius).toBeGreaterThan(10)
    run(g, shoveTicks + 1)
    expect(leaf.open).toBe(true)
  })
  test('閉じた戸の前で覗くと、指一本ぶんだけ開き、離れると閉じる', () => {
    const g = begin(12 * 3600, hut())
    Object.assign(g.player, by(2.2))
    const leaf = g.props.find((p) => p.id === 'door')!
    run(g, 2, { peek: true })
    expect(ajar(g, leaf)).toBeCloseTo(0.2)
    expect(leaf.open).toBe(false)
    run(g, 2)
    expect(ajar(g, leaf)).toBe(0)
  })
  test('開いた戸口と板のない窓からも、音を立てずに覗ける。塞いだ窓からは覗けない', () => {
    const g = begin(12 * 3600, hut())
    const leaf = g.props.find((p) => p.id === 'door')!
    const pane = g.props.find((p) => p.id === 'window')!
    leaf.open = true
    Object.assign(g.player, by(3.6), { angle: Math.PI })
    const heard = g.noises.length
    run(g, 2, { peek: true })
    expect(g.player.peek).toBe('door')
    Object.assign(g.player, by(-3.6), { angle: 0 })
    run(g, 2, { peek: true })
    expect(g.player.peek).toBe('window')
    expect(g.noises.slice(heard).filter((n) => n.name === '戸が軋む')).toHaveLength(0)
    pane.barred = true
    run(g, 2, { peek: true })
    expect(g.player.peek).toBeUndefined()
  })
  test('金槌を持たずに戸を塞ごうとすると、要る道具を先に示し、荷にあれば持ち替えを促す', () => {
    const g = begin(12 * 3600, hut())
    const leaf = g.props.find((p) => p.id === 'door')!
    Object.assign(g.player, by(2.2), { angle: 0 })
    g.player.items = g.player.items.filter((s) => s.item !== 'mallet')
    const board = () => maintenance(g, leaf).find((o) => o.name.startsWith('塞ぐ'))!
    expect(board().name).toContain('手に金槌が要る')
    board().start()
    expect(g.notice).toBe('手に金槌を持つ')
    g.player.items.push(stack('spare', 'mallet'))
    board().start()
    expect(g.notice).toBe('荷の金槌を手に持ち替える')
    for (const s of g.player.items) if (s.slot === 'hand') delete s.slot
    g.player.items.at(-1)!.slot = 'hand'
    expect(board().name).not.toContain('要る')
  })
  test('覗く間と、開いた戸口の正面に立つ間だけ、家の中を見せる', () => {
    const g = begin(12 * 3600, hut())
    const leaf = g.props.find((p) => p.id === 'door')!
    Object.assign(g.player, by(3.6), { angle: Math.PI })
    expect(opening(g)).toBeUndefined()
    expect(closeUp(g)).toBe(false)
    expect(canPeek(leaf)).toBe(true)
    run(g, 2, { peek: true, aim: by(0) })
    expect(closeUp(g)).toBe(true)
    const slit = opening(g)!
    expect(slit.room?.id).toBe('hut')
    expect(Math.cos(slit.angle)).toBeCloseTo(-1)
    // 目は蝶番と反対の、開いた側へ寄せる。
    expect(slit.y).toBeGreaterThan(leaf.y + 0.4)
    run(g, 2, { aim: by(0) })
    expect(opening(g)).toBeUndefined()
    expect(closeUp(g)).toBe(false)
    leaf.open = true
    expect(opening(g)?.room?.id).toBe('hut')
    expect(closeUp(g)).toBe(false)
    expect(canPeek(leaf)).toBe(false)
    g.player.angle = 0
    expect(opening(g)).toBeUndefined()
    // 中から外を見る時は、外の家を切り開かない。
    Object.assign(g.player, by(2.4), { angle: 0 })
    expect(opening(g)?.room).toBeUndefined()
  })
  test('板のない窓から灯りが漏れ、夜の死者が戸か窓を破って入る。弔いの灯があれば踏み込まない', () => {
    expect(siege('hearth').lost).toBeGreaterThan(20)
    const calm = siege('candle')
    expect(warded(calm.g, calm.g.houses[0]!)).toBe(true)
    expect(calm.lost).toBe(0)
  })
  test('弔いの灯は、部屋のどの隅に置いても死者を外に留める', () => {
    const { w, h } = hut().houses[0]!
    for (const [u, v] of [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ] as const) {
      const calm = siege('candle', undefined, by(u * (w / 2 - 0.4), v * (h / 2 - 0.4)))
      expect(warded(calm.g, calm.g.houses[0]!)).toBe(true)
      expect(calm.lost).toBe(0)
    }
  })
  test('四体が同時に戸口へ着いても押し合って止まらず、戸か窓を破って中まで入る', () => {
    const { g } = siege('hearth', [-1.5, -0.5, 0.5, 1.5])
    const room = g.houses[0]!
    expect(g.props.some((b) => (b.kind === 'door' || b.kind === 'window') && b.hp <= 0)).toBe(true)
    expect(g.actors.filter((a) => a.hp > 0 && inside(g, a)?.id === room.id).length).toBeGreaterThan(
      1,
    )
  })
  test('破れた窓の両脇に二体が並んでも、一体ずつ中へ入る', () => {
    const stuck: string[] = []
    for (const [u, v] of [
      [0.31, -0.49],
      [0.4, -0.4],
      [0.49, -0.31],
      [0.45, -0.45],
      [0.3, -0.3],
    ] as const) {
      const land = hut()
      // 農家の窓と同じ、一人がやっと通る幅にする。
      for (const p of land.props)
        if (p.id === 'w1' || p.id === 'w2')
          Object.assign(p, { w: 0.22, h: 2.5, y: p.y + (p.id === 'w1' ? 0.25 : -0.25) })
      const pane = land.props.find((p) => p.id === 'window')!
      Object.assign(pane, { h: 1, w: 0.22, hp: 0 })
      const g = begin(22 * 3600, land)
      const out = Math.sign(pane.x - field.x)
      const at = (d: number, off: number) => ({ x: pane.x + out * d, y: pane.y + off, floor: 0 })
      Object.assign(g.player, at(-3, 1))
      g.actors.push(dead('s-1', at(0.42, u)), dead('s-2', at(0.43, v)), dead('s-3', at(1.3, 0)))
      for (const a of g.actors) a.angle = Math.atan2(0, -out)
      let entered = 0
      for (let i = 0; i < 300; i++) {
        g.player.hp = 100
        step(g, idle(g))
        entered = Math.max(
          entered,
          g.actors.filter((a) => a.hp > 0 && inside(g, a)?.id === 'hut').length,
        )
      }
      if (entered < 2) stuck.push(u + ',' + v + ':' + entered)
    }
    expect(stuck).toEqual([])
  })
})

describe('起き上がりと弔い', () => {
  test('弔わない体は後の夜に一度だけ起き上がり、二度目に倒れるともう動かない', () => {
    const g = begin(12 * 3600)
    const a = corpse(g)
    pass(g, 20)
    expect(a.hp).toBeGreaterThan(0)
    expect(a.risen).toBe(true)
    a.hp = 0
    a.diedAt = g.time
    pass(g, 60)
    expect(a.hp).toBe(0)
  })
  test('倒れたその晩には起き上がらない', () => {
    const g = begin(dusk + 3600)
    const a = corpse(g)
    pass(g, 8)
    expect(a.hp).toBe(0)
    pass(g, 24)
    expect(a.hp).toBeGreaterThan(0)
  })
  test('見ている前ではその場で手をついて起き、見ていなければ朝には消えている', () => {
    const seen = begin(night(2) + 1800)
    const a = corpse(seen, 'c-1', by(4))
    a.home = by(30)
    a.diedAt = 12 * 3600
    pass(seen, 9)
    expect(distance(a, by(4))).toBe(0)
    const away = begin(night(2) + 1800)
    const b = corpse(away, 'c-1', by(50))
    b.home = by(60)
    b.diedAt = 12 * 3600
    pass(away, 9)
    expect(distance(b, by(50))).toBeGreaterThan(5)
  })
  test('蜜蝋の灯で見送るか焼いた体は起き上がらない', () => {
    for (const way of ['蜜蝋の灯', '薪をくべて']) {
      const g = begin(12 * 3600)
      const a = corpse(g, 'c-1', by(1))
      g.player.items.push(stack('fuel', 'wood', 2))
      const choice = actions(g, a).find((c) => c.name.includes(way))!
      expect(choice.disabled ?? false, choice.detail).toBe(false)
      choice.start()
      for (let i = 0; i < 400 && work(g); i++) step(g, idle(g))
      expect(a.vigil ?? a.pyre, way).toBeGreaterThan(g.time)
      pass(g, 2)
      expect(a.laid).toBe(way === '蜜蝋の灯' ? 'candle' : 'ash')
      pass(g, 40)
      expect(a.hp).toBe(0)
    }
  })
  test('同じ世界を読み直しても、起き上がる時刻と流れ着く数が同じになる', () => {
    const g = begin(day + 12 * 3600)
    corpse(g)
    corpse(g, 'c-2', by(50, 8))
    pass(g, 9)
    const copy = parse(JSON.stringify(g))
    pass(g, 40)
    pass(copy, 40)
    expect(JSON.stringify(copy.actors)).toBe(JSON.stringify(g.actors))
  })
  test('流れ着く死者は二日目の夜から増え、上限を超えない', () => {
    const g = begin(12 * 3600)
    const count = () => g.actors.filter((a) => a.id.startsWith('in-') && a.hp > 0).length
    pass(g, 17)
    expect(count()).toBe(0)
    pass(g, 24)
    expect(count()).toBeGreaterThan(0)
    pass(g, 24 * 28)
    expect(count()).toBeGreaterThan(10)
    expect(count()).toBeLessThanOrEqual(strangers)
    for (const a of g.actors) expect(distance(a, g.player)).toBeGreaterThanOrEqual(46)
  })
})

describe('傷と心', () => {
  test('噛み傷は半日で膿み、清潔な布と水で洗えば膿まない', () => {
    const g = begin(12 * 3600)
    const a = dead('b', by(1))
    for (let i = 0; i < 60 && g.player.bite === undefined; i++) {
      g.tick++
      injure(g, a, 10, false)
    }
    expect(g.player.bite).toBeDefined()
    const other = parse(JSON.stringify(g))
    g.player.bite = festerTicks - 2
    run(g, 3)
    expect(g.player.fester).toBe(true)
    const cloth = other.player.items.find((s) => s.item === 'clean')!
    use(other, cloth.id)
    for (let i = 0; i < 300 && work(other); i++) step(other, idle(other))
    expect(other.player.bite).toBeUndefined()
    expect(other.player.fester).toBeUndefined()
  })
  test('脚の骨折は走れず遅くなり、添え木で三倍早くつく', () => {
    expect(limped(true)).toBeLessThan(limped(false) * 0.4)
    expect(heal(true)).toBe(300)
    expect(heal(false)).toBe(100)
  })
  test('疲れて暗闇にいると怯えが募り、灯りのそばで薄れる。体力は減らない', () => {
    const g = begin(23 * 3600)
    g.player.tired = 80
    run(g, 6000)
    const fear = g.player.dread!
    expect(fear).toBeGreaterThan(5)
    expect(g.player.hp).toBe(100)
    const torch = stack('light', 'torch')
    torch.slot = 'off'
    torch.litUntil = g.time + 7200
    g.player.items = g.player.items.filter((s) => s.slot !== 'off')
    g.player.items.push(torch)
    run(g, 1500)
    expect(g.player.dread!).toBeLessThan(fear)
  })
  test('夜明けには持ち場へ戻る', () => {
    const g = begin(day + dawn - 60)
    const a = dead('h-1', by(90))
    Object.assign(a, by(70))
    a.home = by(90)
    g.actors.push(a)
    run(g, 120)
    expect(distance(a, a.home)).toBeLessThan(21)
  })
})

test.each(['従士', '弓兵', '工兵', '修道騎士'] as const)(
  '%sは夕方に着き、壊れかけの得物を一本だけ持つ。中断保存もできる',
  (job) => {
    const g = begin(17 * 3600)
    const fresh = start(structuredClone(meadow()), 518, job)
    expect(fresh.time).toBe(g.time)
    const armed = fresh.player.items.filter((s) => design.weapons.some((w) => w.id === s.item))
    expect(armed).toHaveLength(1)
    expect(armed[0]!.wear).toBeLessThanOrEqual(10)
    expect(armed[0]!.wear).toBeGreaterThan(0)
    expect(parse(JSON.stringify(fresh)).player.items).toEqual(fresh.player.items)
  },
)

test('暗闇で疲れると背後から声が聞こえる。攻撃の前触れは使わず、世界と敵には残さない', () => {
  const g = begin(23 * 3600)
  g.player.dread = 100
  g.player.angle = 0
  const before = JSON.stringify(g)
  const heard = []
  for (g.tick = 1; g.tick < 9000; g.tick += 3) {
    const n = whisper(g, g.tick - 3)
    if (n) heard.push(n)
  }
  expect(heard.length).toBeGreaterThan(6)
  for (const n of heard) {
    expect(n.x).toBeLessThan(g.player.x)
    expect(warning.has(n.name) || strike.has(n.name) || murmurs.has(n.name)).toBe(false)
  }
  g.tick = 0
  expect(JSON.stringify(g)).toBe(before)
  g.player.dread = 20
  for (g.tick = 1; g.tick < 9000; g.tick += 3) expect(whisper(g, g.tick - 3)).toBeUndefined()
})
