import { expect, test } from 'vitest'
import { start, step } from '../src/game/simulation'
import { distance, pos, type Game, type Actor } from '../src/game/model'
import { parse } from '../src/save/check'
import { at } from '../src/world/terrain'
import { addProp } from '../src/world/space'
import { valley518 } from './valleyFixture'

function ticks(g: Game, count: number, x = 0, y = 0) {
  const idle = { x, y, aim: pos(g.player), attack: false, push: false, guard: false, run: false }
  for (let i = 0; i < count; i++) step(g, idle)
}

test('08E・I　西門で短弓を当て、街道で約40 mまで離れて戻っても昼の滑空を予約しない', () => {
  const land = valley518()
  land.actors = land.actors.filter((a) => a.id === 'm13')
  land.props = land.props.filter((b) => b.kind === 'cart' || distance(b, land.actors[0]!) <= 80)
  const g = start(land, 518, '弓兵')
  const a = g.actors[0]!
  const dir = (27 * Math.PI) / 180
  Object.assign(g.player, at(a.x + 13 * Math.cos(dir), a.y + 13 * Math.sin(dir)))
  const draw = {
    x: 0,
    y: 0,
    aim: { ...pos(a), z: 4.5 },
    attack: false,
    push: false,
    guard: true,
    run: false,
  }
  for (let i = 0; i < 22; i++) step(g, draw)
  step(g, { ...draw, attack: true })
  ticks(g, 40)
  expect(a.hp).toBe(20)
  expect(a.combat?.aggressor).toBe(g.player.id)
  ticks(g, 380, 1)
  expect(distance(a.home, g.player)).toBeGreaterThan(32)
  ticks(g, 600)
  const restored = parse(JSON.stringify(g))
  for (const run of [g, restored]) {
    const wing = run.actors[0]!
    ticks(run, 380, -1)
    ticks(run, 100, -Math.cos(dir), -Math.sin(dir))
    expect(distance(wing.home, run.player)).toBeLessThan(6)
    expect(wing.combat?.aggressor).toBeUndefined()
    expect(wing.combat?.flight?.phase).toBe('perch')
    expect(wing.windup).toBeFalsy()
    expect(run.noises.some((n) => n.name === '翼を広げる')).toBe(false)
  }
  expect(JSON.stringify(restored) === JSON.stringify(g)).toBe(true)
})

function actor(name: string, id: string, x: number): Actor {
  const home = at(x, 1510)
  return { ...home, home, name, id, hp: 60, angle: 0, items: [] }
}

function sky(wyvern = false, x = 515) {
  const wing = actor(wyvern ? 'ワイバーン' : 'ガーゴイル', 'm2', 510)
  wing.z = wyvern ? 6 : 3.5
  const passer = actor('車大工', 'E-resident', 512)
  const g = start(
    { spawn: at(x, 1510), houses: [], props: [], actors: [wing, passer], roads: [] },
    518,
    '従士',
  )
  return { g, wing, passer }
}

test('08E　昼に屋根や壁の後ろの加害者を見失っても、別の人へ反撃しない', () => {
  for (const obstacle of ['roof', 'wall', '遠方', '別階', '圏外'] as const) {
    const { g, wing } = sky()
    wing.combat = { aggressor: g.player.id }
    if (obstacle === '別階') g.player.floor = -1
    else if (obstacle === '圏外') g.player.x = 542.1
    else if (obstacle === '遠方') g.player.x = 518.5
    else
      addProp(g, {
        ...at(obstacle === 'wall' ? 514 : 515, 1510),
        kind: obstacle,
        id: 'cover',
        hp: 40,
        items: [],
        name: '遮蔽',
        w: 1,
        h: 2,
      })
    ticks(g, 1)
    expect(wing.windup, obstacle).toBeFalsy()
    if (obstacle === '別階' || obstacle === '圏外') expect(wing.combat.aggressor).toBeUndefined()
  }
})

test('08I　飛行中も加害者が最優先。夜の通行人は同距離なら固定IDで決める', () => {
  const { g, wing } = sky()
  wing.combat = { aggressor: g.player.id }
  ticks(g, 1)
  expect(wing.target).toEqual(pos(g.player))
  expect(wing.windup).toBe(27)
  const night = sky(false, 508)
  night.g.time = 21 * 3600
  ticks(night.g, 1)
  expect(night.wing.target).toEqual(night.passer.home)
})

test('08I　射程外で見失った相手の捜索は6秒。直前に読み戻しても延長しない', () => {
  const { g, wing } = sky(false, 522)
  wing.combat = { aggressor: g.player.id }
  ticks(g, 180)
  expect(wing.search).toBe(1)
  const restored = parse(JSON.stringify(g))
  for (const run of [g, restored]) {
    Object.assign(run.player, at(515, 1510))
    ticks(run, 6)
    expect(run.actors[0]!.combat?.aggressor).toBeUndefined()
    expect(run.actors[0]!.windup).toBeFalsy()
  }
  expect(restored).toEqual(g)
})

test('08E・I　北塔では加害者、巣の侵入者、露天の死体、通行人の順に確かめる', () => {
  for (const first of ['加害者', '巣', '死体', '生者', '鎧'] as const) {
    const { g, wing, passer } = sky(true, 519)
    const meal = actor('歩く死者', 'meal', 520)
    meal.hp = 0
    meal.combat = { death: g.time, eaten: first === '生者' }
    g.actors.push(meal)
    g.time = 15 * 3600
    if (first === '加害者') wing.combat = { aggressor: g.player.id }
    if (first === '鎧') {
      g.actors.push(actor('黒騎士', 'knight', 500))
      wing.combat = { aggressor: 'knight' }
    }
    if (!['加害者', '巣'].includes(first)) passer.x = 521
    ticks(g, 1)
    expect(wing.windup, first).toBe(48)
    const target = first === '巣' ? passer : first === '鎧' || first === '死体' ? meal : g.player
    expect(wing.target, first).toEqual(pos(target))
  }
})

test('08I　捜索終了と同時に次の被弾があれば古い相手と区別する', () => {
  const { g, wing } = sky()
  wing.combat = { aggressor: g.player.id, flight: { phase: 'cruise', route: 1, progress: 0 } }
  wing.search = 1
  wing.hit = 6
  ticks(g, 1)
  expect(wing.windup).toBe(27)
  expect(wing.target).toEqual(pos(g.player))
})

test('08E　北塔の死体へ向けた降下は、予告中に別の相手が攻撃しても曲げない', () => {
  const { g, wing, passer } = sky(true, 519)
  passer.x = 522
  const meal = actor('元衛兵', 'body', 500)
  meal.hp = 0
  g.time = 15 * 3600
  meal.combat = { death: g.time }
  g.actors.push(meal)
  ticks(g, 1)
  expect(wing.combat?.snack).toBe(meal.id)
  wing.combat!.aggressor = g.player.id
  wing.hit = 6
  const saved = parse(JSON.stringify(g))
  for (const state of [g, saved]) {
    ticks(state, 48)
    const w = state.actors[0]!
    expect(w.target).toEqual(meal.home)
    expect(w.combat?.flight?.phase).toBe('dive')
    ticks(state, 30)
    expect(distance(w, meal)).toBeLessThan(1e-6)
    expect(w.cooldown).toBe(90)
  }
  expect(saved).toEqual(g)
})
