import { expect, test } from 'vitest'
import { usable } from '../src/game/inventory'
import { actions, harvestHint } from '../src/game/life'
import { advanceFire, use } from '../src/game/items'
import { stack } from '../src/game/catalog'
import { distance, pos, remains, type Game } from '../src/game/model'
import { start, step } from '../src/game/simulation'
import { wound } from '../src/game/strikes'
import { parse } from '../src/save/check'
import { valley518 } from './valleyFixture'

// 作中の期限の前後だけを進める。時刻は開始からの固定更新数で再現し、
// 「現在の浮動小数点時刻から期限までの秒数を引く」式は期待値に使わない。
const land = valley518()
function sample(...ids: string[]) {
  const actors = land.actors.filter((a) => ids.includes(a.id))
  const props = land.props.filter(
    (b) =>
      b.kind === 'cart' || actors.some((a) => Math.abs(a.x - b.x) < 32 && Math.abs(a.y - b.y) < 32),
  )
  return start(structuredClone({ ...land, actors, props }), 518, '工兵')
}
const actor = (g: Game, id: string) => g.actors.find((a) => a.id === id)!
function clock(g: Game, tick: number) {
  g.tick = tick
  g.time = (252000 + tick * 4) / 5
}
function wait(g: Game, n = 1) {
  for (let i = 0; i < n; i++)
    step(g, { x: 0, y: 0, aim: g.player, guard: false, attack: false, push: false, run: false })
}
function replay(g: Game, run: (g: Game) => void) {
  const copy = parse(JSON.stringify(g))
  run(g)
  run(copy)
  expect(JSON.stringify(g) === JSON.stringify(copy)).toBe(true)
}

test('09A　巣の外で捕獲した兎が36時間ちょうどで一度だけ戻る', () => {
  const id = land.actors.find((a) => a.name === '兎' && a.x < 1024 && a.y < 1024)!.id
  const g = sample(id)
  clock(g, 1)
  const hare = actor(g, id)
  hare.x += 2
  wound(g, hare, hare.hp)
  clock(g, 162000)
  expect(hare.hp).toBe(0)
  replay(g, (run) => {
    wait(run)
    expect(run.time).toBe(180000.8)
    const next = actor(run, id)
    expect(next.hp).toBe(12)
    expect(pos(next)).toEqual(next.home)
    wait(run)
    expect(run.actors).toHaveLength(1)
  })
})
test('16　死体が消える48時間と持ち物が包みになる瞬間が一致する', () => {
  const g = sample('D-dead2')
  clock(g, 48682)
  expect(g.time).toBe(89345.6)
  const dead = actor(g, 'D-dead2')
  dead.items = [stack('rag', 'cloth')]
  wound(g, dead, dead.hp)
  clock(g, g.tick + 216000 - 1)
  expect(remains(g, dead)).toBe(true)
  replay(g, (run) => {
    wait(run)
    const body = actor(run, dead.id)
    expect(run.time).toBe(262145.6)
    expect(remains(run, body)).toBe(false)
    expect(body.items).toHaveLength(0)
    const id = run.serial
    wait(run)
    expect(run.props.filter((p) => p.name === '古い包み').map((p) => p.items)).toEqual([
      [stack('rag', 'cloth')],
    ])
    expect(run.serial).toBe(id)
  })
})

// 食屍鬼とワイバーンの思考の位相が、2時間ちょうどと重なる固定更新を選ぶ。
// 18節の戦闘は時計を進める前に確定する。
function feeding(wing: boolean, left: number) {
  const g = wing ? sample('m12', 'B-dead0') : sample('m1', 'D-dead2')
  const eater = actor(g, wing ? 'm12' : 'm1'),
    body = actor(g, wing ? 'B-dead0' : 'D-dead2')
  if (wing) {
    Object.assign(eater, { x: 1480, y: 390, z: 6 })
    Object.assign(body, { x: 1480, y: 394 })
    Object.assign(g.player, { x: 1475, y: 403 })
  } else {
    Object.assign(body, { x: eater.x, y: eater.y - 0.3 })
    Object.assign(g.player, { x: eater.x - 16, y: eater.y })
  }
  const due = wing ? 2558441 : 18928
  clock(g, due - 9000 + left)
  wound(g, body, body.hp)
  delete body.hit
  clock(g, due)
  return g
}
test.each([false, true])('08I　2時間直前にだけ死体を狙える（飛行中 %s）', (wing) => {
  for (const left of [1, 0, -1]) {
    const g = feeding(wing, left)
    replay(g, (run) => {
      wait(run)
      const a = actor(run, wing ? 'm12' : 'm1')
      expect(a.combat?.snack).toBe(left > 0 ? (wing ? 'B-dead0' : 'D-dead2') : undefined)
    })
  }
})
test('08I　予告中に2時間を迎えても降下の針路は維持し、着地してから食べ始めない', () => {
  const g = feeding(true, 1)
  wait(g)
  expect(actor(g, 'm12').combat?.snack).toBe('B-dead0')
  replay(g, (run) => {
    const a = actor(run, 'm12')
    wait(run, 64)
    expect(a.z).toBe(0)
    expect(distance(a, actor(run, 'B-dead0'))).toBeLessThan(0.01)
    expect(a.cooldown).toBeGreaterThan(0)
    expect(a.combat?.snack).toBeUndefined()
    expect(a.combat?.feast).toBeFalsy()
  })
})
test('16　休止中の食屍鬼は古い包みを調べ続けない', () => {
  const g = feeding(false, 3)
  const a = actor(g, 'm1'),
    dead = actor(g, 'D-dead2')
  dead.y = a.y - 1.5
  wait(g)
  expect(a.combat?.snack).toBe(dead.id)
  expect(a.combat?.feast).toBeFalsy()
  g.player.x = 400
  dead.items = []
  clock(g, 18928 - 9000 + 3 + 216000 - 1)
  replay(g, (run) => {
    wait(run)
    expect(remains(run, actor(run, dead.id))).toBe(false)
    expect(actor(run, a.id).combat?.snack).toBeUndefined()
    expect(actor(run, a.id).target).toBeUndefined()
  })
})

test('09A・24　畑、魚籠、再生する資源を期限の直前に保存してから収穫する', () => {
  for (const [kind, hours, item, count] of [
    ['fish', 4, 'fish', 2],
    ['field', 48, 'grain', 4],
    ['apple', 24, 'apple', 1],
    ['grain', 24, 'grain', 1],
    ['branch', 12, 'branch', 1],
    ['rock', 12, 'stone', 1],
    ['straw', 24, 'straw', 1],
    ['log', 48, 'log', 1],
    ['scrap', 48, 'iron', 2],
  ] as const) {
    const g = sample()
    const source = structuredClone(
      land.props.find(
        (b) => b.kind === kind && b.name !== '流木' && b.hp > 0 && !b.ready && !b.stage,
      )!,
    )
    g.props.push(source)
    Object.assign(g.player, pos(source))
    g.player.items = [{ ...stack('sack', 'pack'), slot: 'bag' }]
    if (kind === 'field' || kind === 'fish') g.player.items.push(stack('seed', 'grain'))
    if (kind === 'field') g.weather = '雨'
    clock(g, 48682)
    actions(g, source)[0]!.start()
    g.player.items = g.player.items.filter((s) => s.slot === 'bag')
    const due = g.tick + hours * 4500
    clock(g, due - 1)
    expect(harvestHint(g, source), kind + ' ' + g.notice).toBeDefined()
    replay(g, (run) => {
      wait(run)
      const p = run.props.find((b) => b.id === source.id)!
      expect(p.ready, kind).toBe(run.time)
      expect(harvestHint(run, p)).toBeUndefined()
      actions(run, p)[0]!.start()
      expect(run.player.items.find((s) => s.item === item)?.count, kind + ' ' + run.notice).toBe(
        count,
      )
    })
  }
})

test('09A・24　食材も保存食も期限の刻に傷み、旧データの小数の端数を切り捨てない', () => {
  const g = sample()
  // 収穫の時刻をずらし、全ての品を同じ刻に失効させる。
  g.player.items = [{ ...stack('sack', 'pack'), slot: 'bag' }]
  const due = 900002
  for (const [food, hours] of [
    ['raw', 12],
    ['fish', 12],
    ['roast', 36],
    ['cooked', 36],
    ['bread', 48],
    ['meat', 168],
    ['flour', 72],
  ] as const) {
    clock(g, due - hours * 4500)
    const s = stack('stored-' + food, food, 2, g.time)
    s.expires![1]! += 0.03
    g.player.items.push(s)
  }
  clock(g, due - 1)
  const deadlines = g.player.items.filter((s) => s.expires).map((s) => s.expires!.slice())
  for (const s of g.player.items) if (s.expires) expect(usable(s, g.time), s.item).toBe(0)
  replay(g, (run) => {
    const food = run.player.items.filter((s) => s.expires)
    expect(food.map((s) => s.expires)).toEqual(deadlines)
    wait(run)
    for (const s of food) expect(usable(s, run.time), s.item).toBe(1)
    wait(run)
    for (const s of food) expect(usable(s, run.time), s.item).toBe(-1)
  })
})

test('24　松明と炉の火は期限で切れ、干し肉はその瞬間に一つだけ完成する', () => {
  const g = sample()
  const oven = structuredClone(land.props.find((b) => b.kind === 'hearth')!)
  g.props.push(oven)
  const due = 18928
  clock(g, due - 9000)
  Object.assign(oven, { items: [], fuel: g.time + 7200, ready: g.time, stage: 7200 })
  clock(g, due - 4500)
  g.player.items = [{ ...stack('light', 'torch'), slot: 'off' }]
  use(g, 'light')
  clock(g, due - 1)
  advanceFire(g, g.time)
  expect(g.player.items[0]!.litUntil).toBeGreaterThan(g.time)
  expect(oven.stage).toBeCloseTo(0.8)
  expect(oven.items).toHaveLength(0)
  replay(g, (run) => {
    wait(run)
    const h = run.props.find((p) => p.id === oven.id)!
    expect(h.fuel).toBe(0)
    expect(run.player.items[0]!.litUntil).toBe(0)
    expect(h.items).toEqual([stack('new-1', 'meat', 1, run.time)])
    wait(run)
    expect(h.items).toHaveLength(1)
    expect(run.serial).toBe(1)
  })
})

test('23　保存済みの捕獲や解体が1/5秒の格子から外れていれば本来の期限まで待つ', () => {
  const id = land.actors.find((a) => a.name === '兎' && a.y < 1024)!.id
  const g = sample(id)
  const hare = actor(g, id)
  clock(g, 1)
  wound(g, hare, hare.hp)
  hare.harvestedAt = g.time + 144.03
  clock(g, 162000 + 180)
  replay(g, (run) => {
    wait(run)
    expect(actor(run, id).hp).toBe(0)
    wait(run)
    expect(actor(run, id).hp).toBe(12)
  })
})

test('08I　期限の直前に食べ始めた食屍鬼は保存を挟んでも4秒の食事を終える', () => {
  const g = feeding(false, 1)
  wait(g)
  expect(actor(g, 'm1').combat?.feast).toBe(120)
  replay(g, (run) => {
    wait(run, 119)
    const eater = actor(run, 'm1'),
      body = actor(run, 'D-dead2')
    expect(body.combat?.eaten).toBeFalsy()
    expect(eater.combat?.feast).toBe(1)
    wait(run)
    expect(body.combat?.eaten).toBe(true)
    expect(eater.combat?.snack).toBeUndefined()
  })
})

test('23　古い死亡時刻の端数を餌にも包みにもそのまま使う', () => {
  const g = feeding(false, 0)
  const dead = actor(g, 'D-dead2')
  dead.diedAt = dead.diedAt! + 0.03
  dead.combat!.death = dead.diedAt
  dead.items = [stack('rag', 'cloth')]
  replay(g, (run) => {
    wait(run)
    expect(actor(run, 'm1').combat?.snack).toBe(dead.id)
    wait(run, 120)
  })
  clock(g, 18928 - 9000 + 216000 - 1)
  replay(g, (run) => {
    wait(run)
    expect(remains(run, actor(run, dead.id))).toBe(true)
    wait(run)
    expect(remains(run, actor(run, dead.id))).toBe(false)
    expect(run.props.filter((b) => b.name === '古い包み')).toHaveLength(1)
  })
})
