import { test, expect } from 'vitest'
import { checkChurch } from '../src/world/church'
import { valley518 } from './valleyFixture'
import { blocked, barrier, gap } from '../src/world/space'
import { start, step } from './journey'
import { actions } from '../src/game/life'
import { active } from '../src/game/activity'
import { load, nodeLimit } from '../src/game/limits'
import { pos, distance, type Game } from '../src/game/model'
import { parse } from '../src/save/check'
import { wound, breakPart } from '../src/game/strikes'
import { choices, reach } from '../src/ui/interact'
import { stack, transfer } from '../src/game/items'

const village = valley518()
const world = () => start(structuredClone(village), 518, '従士')
const part = (g: Game, id: string) => g.props.find((b) => b.id === 'D-' + id)!
const actor = (g: Game, id: string) => g.actors.find((b) => b.id === id)!
const rest = (g: Game, n: number) => {
  const still = {
    x: 0,
    y: 0,
    attack: false,
    guard: false,
    push: false,
    run: false,
    aim: pos(g.player),
  }
  for (let i = 0; i < n; i++) step(g, still)
}
function ring(g: Game, id: string) {
  const bell = part(g, id)
  Object.assign(g.player, pos(bell))
  actions(g, bell)
    .find((a) => a.name === '鐘を鳴らす')!
    .start()
}
test('納骨堂で鐘を引くと巨人と死者が格子に並び、地上の死者が正門へ歩く。途中から読込んでも元の場所に戻る', () => {
  const g = world()
  ring(g, 'chime')
  rest(g, 1)
  const listeners = ['m3', 'D-dead1', 'D-dead23', 'D-dead24', 'D-dead25', 'D-dead26']
  for (const id of listeners) expect(actor(g, id).search, id).toBe(360)
  rest(g, 80)
  const saved = parse(JSON.stringify(g))
  for (const run of [g, saved]) {
    rest(run, 220)
    const bars = part(run, 'bars'),
      giant = actor(run, 'm3'),
      upper = actor(run, 'D-dead1')
    expect(upper.floor).toBe(0)
    expect(
      gap(
        upper,
        run.props.find((b) => b.name === '教会の正門')!,
      ),
    ).toBeLessThan(1.2)
    expect(run.props.find((b) => b.name === '教会の正門')!.hp).toBe(40)
    expect(gap(giant, bars)).toBeGreaterThanOrEqual(0.8)
    expect(gap(giant, bars)).toBeLessThan(1.1)
    const lower = listeners.filter((id) => id !== 'D-dead1').map((id) => actor(run, id))
    for (const a of lower) {
      expect(a.floor).toBe(-1)
      expect(gap(a, bars)).toBeLessThan(1.1)
      for (const b of lower) if (a !== b) expect(distance(a, b)).toBeGreaterThan(0.6)
      expect(barrier(run, a, run.player, 'shot')).toBe(bars)
      expect(barrier(run, run.player, a)).toBe(bars)
    }
    expect(run.player.hp).toBe(100)
    rest(run, 399)
    for (const id of listeners) {
      const a = actor(run, id)
      expect(distance(a, a.home), id).toBeLessThan(0.13)
      expect(a.search).toBe(0)
    }
  }
  expect(g.actors).toEqual(saved.actors)
}, 30000)
test('夕方の鐘は別階と72 m圏外の死者にも届く。遠くの戸は壊さない', () => {
  const g = world()
  g.time = 19 * 3600 - 0.8
  const front = g.props.find((b) => b.name === '教会の正門')!
  expect(distance(g.player, front)).toBeGreaterThan(72)
  rest(g, 2)
  expect(actor(g, 'm3').search).toBe(360)
  rest(g, 240)
  expect(actor(g, 'm3').search).toBe(360)
  // 人型は立ち止まって教会を向き、鐘の場所までは歩かない。
  const upper = actor(g, 'D-dead1')
  expect(upper.search).toBe(0)
  expect(pos(upper)).toEqual(upper.home)
  expect(Math.cos(upper.angle - Math.atan2(front.y - upper.y, front.x - upper.x))).toBeGreaterThan(
    0.8,
  )
  expect(front.hp).toBe(40)
  expect(gap(actor(g, 'm3'), part(g, 'bars'))).toBeLessThan(1.1)
})
test('巨人は狭い回廊へ入れず、視認した相手から小鐘に逸れない', () => {
  const g = world()
  const giant = actor(g, 'm3')
  const passage = { x: 587, y: 1503.15, floor: -1 }
  expect(blocked(g, passage, 0.3)).toBe(false)
  expect(blocked(g, passage, 0.8)).toBe(true)
  ring(g, 'chime')
  Object.assign(g.player, { x: 596, y: 1499 })
  giant.angle = 0
  rest(g, 1)
  expect(giant.target).toEqual(pos(g.player))
  expect(giant.combat?.quarry).toBe(g.player.id)
})
test('墓地の食屍鬼が食事中でも遺品を回収でき、再読込しても食べ直さない', () => {
  const g = world(),
    ghoul = actor(g, 'm1'),
    corpse = actor(g, 'D-dead1')
  Object.assign(corpse, pos(ghoul))
  corpse.items = [stack('last-cloth', 'cloth')]
  wound(g, corpse, corpse.hp)
  Object.assign(g.player, { x: ghoul.x - 16, y: ghoul.y })
  rest(g, 4)
  expect(ghoul.combat?.feast).toBeGreaterThan(110)
  const saved = parse(JSON.stringify(g))
  for (const run of [g, saved]) {
    const dead = actor(run, corpse.id)
    Object.assign(run.player, { ...pos(dead), x: dead.x - 0.7 })
    expect(reach(run)).toContain(dead)
    choices(run, dead, (b) => transfer(run, 'last-cloth', b))[0]!.start()
    expect(dead.items).toHaveLength(0)
    expect(run.player.items.filter((i) => i.item === 'cloth')).toHaveLength(1)
    Object.assign(run.player, { x: dead.x - 16 })
    rest(run, 135)
    expect(dead.combat?.eaten).toBe(true)
    const giant = actor(run, 'm3')
    expect(pos(giant)).toEqual(pos(giant.home))
    expect(giant.search ?? 0).toBe(0)
    expect(actor(run, 'm1').combat?.feast).toBe(0)
  }
})
test('予備庫の戸を壊したときは鍵の照合を終了し、板を一度だけ残す', () => {
  const g = world()
  const store = part(g, 'store')
  expect(store.keyId).toBe('D-store-key')
  breakPart(g, store, 40)
  breakPart(g, store, 40)
  const loaded = parse(JSON.stringify(g))
  expect(part(loaded, 'store').keyId).toBeUndefined()
  expect(loaded.props.filter((b) => b.kind === 'bag' && distance(b, store) === 0)).toHaveLength(1)
})

test('巨人が墓地に出た配置、音が上下に抜けない配置を棄却する', () => {
  const yard = world()
  actor(yard, 'm3').floor = 0
  expect(() => checkChurch(yard)).toThrow('墓地')
  const tower = world()
  delete part(tower, 'grille').to
  expect(() => checkChurch(tower)).toThrow('格子')
})

test('閉じた正門の脇で引くと前庭の死者が向き直り、格子下の巨人が寄る', () => {
  const g = world()
  Object.assign(g.player, { x: 584.3, y: 1507.6 })
  const watcher = actor(g, 'D-dead1')
  const angle = watcher.angle
  const giant = actor(g, 'm3')
  const gate = g.props.find((b) => b.name === '教会の正門')!
  expect(gate.open).toBe(false)
  actions(g, part(g, 'cord'))[0]!.start()
  rest(g, 1)
  expect(watcher.angle).not.toBe(angle)
  expect(watcher.target).toEqual(pos(part(g, 'bell')))
  expect(watcher.search).toBe(360)
  expect(giant.search).toBe(360)
  expect(giant.target?.floor).toBe(-1)
  expect(gap(giant.target!, part(g, 'bars'))).toBeLessThan(1)
  rest(g, 100)
  expect(watcher.combat?.quarry).toBe(g.player.id)
  expect(g.player.hp).toBeLessThan(100)
  expect(giant.x).toBeLessThan(590)
  expect(gate.open).toBe(false)
})

test('奥まで巨人を誘い、横木を抜いて逃げても巨人が格子側の持ち場まで戻る', () => {
  const g = world()
  const p = g.player
  const giant = actor(g, 'm3')
  const bar = part(g, 'bar')
  const stairs = part(g, 'yard-return')
  // 主人公の出発位置だけ指定。石柱の列を東へ歩いてから北の搬入口へ。
  Object.assign(p, { x: 595, y: 1499, floor: -1 })
  function walk(x: number, y: number) {
    const aim = { x, y, floor: -1 }
    const end = g.tick + 200
    while (distance(p, aim) > 0.09 && g.tick < end && p.hp)
      step(g, { x: x - p.x, y: y - p.y, aim, attack: false, push: false, guard: false, run: false })
    expect(distance(p, aim)).toBeLessThanOrEqual(0.09)
  }
  walk(604, 1499)
  rest(g, 80)
  walk(604, 1488)
  walk(602.8, 1488)
  rest(g, 65)
  expect(giant.combat?.quarry).toBe(p.id)
  expect(distance(giant, giant.home)).toBeGreaterThan(12)
  expect(reach(g)).toContain(bar)
  choices(g, bar, () => {})
    .find((o) => o.name === '搬入口の横木を抜く')!
    .start()
  expect(bar.open).toBe(true)
  expect(reach(g)).toContain(stairs)
  choices(g, stairs, () => {})
    .find((o) => o.name === '通り抜ける')!
    .start()
  expect(p.floor).toBe(0)
  rest(g, 1)
  expect(giant.target).toEqual(pos(bar))
  expect(giant.search).toBe(180)
  rest(g, 179)
  expect(giant.search).toBe(1)
  expect(distance(giant, giant.home)).toBeGreaterThan(13)
  const saved = parse(JSON.stringify(g))
  for (const run of [g, saved]) {
    const a = actor(run, giant.id)
    rest(run, 1)
    expect(a.search).toBe(0)
    expect(a.target).toBeUndefined()
    let peak = 0,
      stride = 0
    for (let i = 0; i < 480; i++) {
      const before = pos(a)
      rest(run, 1)
      peak = Math.max(peak, load(run).nodes)
      stride = Math.max(stride, distance(a, before))
    }
    expect(stride).toBeLessThanOrEqual(1.2 / 30 + 1e-9)
    expect(peak).toBeLessThanOrEqual(nodeLimit)
    expect(distance(a, a.home)).toBeLessThan(0.12)
    expect(a.combat?.returnUntil).toBeUndefined()
    expect(active(a, run.player, [])).toBe(false)
  }
  expect(JSON.stringify(saved)).toBe(JSON.stringify(g))
})
