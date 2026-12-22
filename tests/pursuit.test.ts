import { expect, test } from 'vitest'
import { distance, pos, sound, type Game, type Actor, type Prop } from '../src/game/model'
import { start, step } from '../src/game/simulation'
import { parse } from '../src/save/check'
import { at, water } from '../src/world/terrain'
import { blocked } from '../src/world/space'

function actor(name: string, id: string, x: number, y: number): Actor {
  const home = at(x, y)
  return { name, id, home, ...home, angle: 0, hp: 60, items: [] }
}
function field(actors: Actor[], x: number, y: number, props: Prop[] = []) {
  return start({ spawn: at(x, y), actors, props, houses: [], roads: [] }, 518, '従士')
}
function tick(g: Game, n = 1) {
  for (let i = 0; i < n; i++)
    step(g, { aim: g.player, run: false, push: false, attack: false, guard: false, x: 0, y: 0 })
}
test('08D　夜明け、視線の通る袋小路から退いてから3秒で人に戻る。日中は寝床を守るためにも攻撃しない', () => {
  const wolf = actor('人狼', 'wolf2', 459, 454)
  wolf.combat = { beast: true, quarry: 'player' }
  wolf.target = at(460, 454)
  wolf.search = 180
  const wall: Prop = {
    ...at(458.4, 454),
    id: 'wall',
    kind: 'wall',
    name: '壁',
    w: 0.2,
    h: 3,
    hp: 60,
    items: [],
  }
  const g = field([wolf], 460, 454, [wall])
  g.time = 6 * 3600
  tick(g)
  expect(wolf.windup).toBeFalsy()
  expect(wolf.combat.quarry).toBeUndefined()
  expect(wolf.y).not.toBe(454)
  for (let i = 0; i < 60 && !wolf.windup; i++) {
    tick(g)
    expect(blocked(g, wolf)).toBe(false)
  }
  expect(wolf.windup).toBe(90)
  expect(distance(wolf, g.player)).toBeGreaterThanOrEqual(4)
  expect(wolf.combat.special).toBe('shift')
  const rest = pos(wolf)
  tick(g, 41)
  const copy = parse(JSON.stringify(g))
  for (const run of [g, copy]) {
    const a = run.actors[0]!
    tick(run, 48)
    expect(a.combat?.beast).toBe(true)
    tick(run)
    expect(a.combat?.beast).toBe(false)
    tick(run, 50)
    expect(distance(rest, a)).toBeLessThan(0.25)
    expect(run.player.hp).toBe(100)
    Object.assign(run.player, at(474, 452))
    tick(run, 70)
    expect(distance(a.home, a)).toBeLessThan(0.16)
    run.time = 19 * 3600
    tick(run, 95)
    expect(a.combat?.beast).toBe(true)
    expect(a.id).toBe(wolf.id)
  }
  expect(copy).toEqual(g)
})
test('08G　同じ獣道を歩く猟犬が、堰のトロールを見たときだけ丸木橋へ引き返す', () => {
  for (const alive of [true, false]) {
    const dog = actor('死んだ猟犬', 'dog2', 444.5, 460)
    dog.combat = { trail: 2 }
    dog.angle = Math.PI / 2
    const troll = actor('トロール', 'troll0', 444.5, 477)
    if (!alive) troll.hp = 0
    const g = field([dog, troll], 465, 454)
    let crossing
    for (let i = 0; i < 252 && !crossing; i++) {
      tick(g)
      crossing = water(dog.x, dog.y, g.template, g.generatorVersion)
    }
    expect(crossing).toBe(alive ? 'bridge' : 'ford')
  }
})
test('08D　負傷したトロールは餌場の中心から浅瀬へ退く', () => {
  const troll = actor('トロール', 'troll2', 444.45, 475.5)
  troll.hp = 45
  const g = field([troll], 445, 474)
  tick(g, 95)
  expect(water(troll.x, troll.y, g.template, g.generatorVersion)).toBe('ford')
  expect(troll.windup).toBeFalsy()
  expect(g.player.hp).toBe(100)
})
test('08G　翼をたたむ間にも蹄を聞き、柱を選ぶ。着地の硬直を保ち、折れた柱に登らない', () => {
  const statue = actor('ガーゴイル', 'statue2', 1466, 1531)
  statue.combat = { flight: { phase: 'land', route: 0, progress: 0 } }
  statue.cooldown = 54
  const post: Prop = {
    ...at(1467, 1531),
    name: '柱',
    kind: 'post',
    id: 'post',
    hp: 60,
    w: 0.4,
    h: 0.4,
    items: [],
  }
  const other = { ...post, id: 'other', y: 1533 }
  const g = field([statue], 1475, 1531, [post, other])
  sound(g, at(1458, 1530), '蹄が地面を掻く', 12)
  tick(g)
  expect(statue.combat.mount).toBe(post.id)
  expect(statue.combat.flight?.awakeUntil).toBe(g.tick + 90)
  expect(statue.cooldown).toBe(53)
  expect(statue.moving).toBeFalsy()
  const copy = parse(JSON.stringify(g))
  for (const run of [g, copy]) {
    run.props[0]!.hp = 0
    const a = run.actors[0]!
    tick(run, 53)
    expect(a.cooldown).toBe(0)
    expect(pos(a)).toEqual(a.home)
    tick(run)
    expect(a.combat?.mount).toBe(other.id)
    expect(a.moving).toBe(true)
  }
  expect(copy).toEqual(g)
})
