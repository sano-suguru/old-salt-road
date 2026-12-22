import { expect, test } from 'vitest'
import { stack } from '../src/game/catalog'
import { distance, pos, sound, type Actor, type Game, type Prop } from '../src/game/model'
import { start, step } from '../src/game/simulation'
import { parse } from '../src/save/check'
import { barrier, blocked } from '../src/world/space'
import { at, water } from '../src/world/terrain'

function actor(name: string, x = 510, id = 'foe2'): Actor {
  const home = at(x, 1510)
  return { ...home, home, id, name, angle: 0, hp: 60, items: [] }
}
function prop(kind: Prop['kind'], x: number, name = '戸', id = 'door'): Prop {
  return { ...at(x, 1510), kind, name, id, w: 0.2, h: 1.2, hp: 60, items: [] }
}
function scene(a: Actor, props: Prop[] = [], x = 520) {
  return start({ spawn: at(x, 1510), actors: [a], props, houses: [], roads: [] }, 518, '従士')
}
function tick(g: Game, n = 1) {
  for (let i = 0; i < n; i++)
    step(g, { aim: g.spawn, attack: false, guard: false, push: false, run: false, x: 0, y: 0 })
}
function saved(g: Game) {
  return parse(JSON.stringify(g))
}

test('08　伏せた歩く死者と元衛兵は3mの小音を聞くまで起きない。起立の36tickは追加の音や保存で延びない', () => {
  for (const name of ['歩く死者', '元衛兵']) {
    const a = actor(name)
    a.combat = { prone: true }
    a.angle = Math.PI
    const g = scene(a, [], 512)
    sound(g, at(513.01, 1510), '鐘', 32)
    sound(g, g.player, 'しゃがむ', 1)
    tick(g, 20)
    expect(a.combat.rising).toBeUndefined()
    expect(a.target).toBeUndefined()
    sound(g, at(513, 1510), '足音', 4)
    sound(g, at(513.01, 1510), '鐘', 32)
    tick(g)
    expect(a.combat.rising).toBe(36)
    expect(a.angle).toBe(Math.PI)
    tick(g, 17)
    const copy = saved(g)
    for (const run of [g, copy]) {
      const b = run.actors[0]!
      sound(run, run.player, '足音', 4)
      tick(run, 18)
      expect(b.combat?.rising).toBe(1)
      expect(b.combat?.prone).toBe(true)
      expect(pos(b)).toEqual(b.home)
      tick(run)
      expect(b.combat?.prone).toBeUndefined()
      tick(run, 4)
      expect(b.x).toBeGreaterThan(b.home.x)
    }
    expect(copy).toEqual(g)
    a.combat.prone = true
    a.combat.rising = 37
    expect(() => saved(g)).toThrow()
  }
})
test('08　45cmの支柱の下は這う個体だけが直進し、低すぎる開口では別の道を取る', () => {
  for (const height of [44, 45]) {
    const a = actor('這う死者')
    const beam = { ...prop('stone', 511, '支柱の隙間'), stage: height }
    const g = scene(a, [beam], 512.7)
    expect(blocked(g, beam)).toBe(true)
    expect(barrier(g, a, g.player)).toBe(beam)
    expect(blocked(g, beam, 0.3, true)).toBe(height === 44)
    tick(g, 50)
    if (height === 45) {
      expect(a.x).toBeGreaterThan(511.4)
      expect(a.y).toBe(a.home.y)
      tick(g, 24)
      expect(g.player.snare).toBeGreaterThan(0)
    } else expect(a.x).toBeLessThan(511)
  }
})
test('08I　死亡袋、旧い包み、壁裏の魚を残し、手前の束から新鮮な一尾だけ。8秒後に岸を離れ30秒間は戻らない', () => {
  const a = actor('トロール')
  const bags = ['死亡袋', '古い包み', '置いた荷', '置いた荷'].map((name, i) => {
    const b = prop('bag', [510.1, 510.2, 510.65, 509.5][i]!, name, 'bag' + i)
    b.items = [stack('fish' + i, 'fish', 2)]
    return b
  })
  const wall = prop('stone', 510.5, '石壁')
  const g = scene(a, [wall, ...bags])
  const bait = bags[3]!
  const expired = stack('old', 'fish', 1, 0)
  const mixed = stack('mixed', 'fish', 3)
  mixed.expires = [g.time - 1, g.time + 600, g.time + 7200]
  bait.items = [expired, mixed]
  tick(g)
  expect(a.combat?.feast).toBe(240)
  expect(mixed.expires).toEqual([50399, 57600])
  expect(expired.count).toBe(1)
  for (const b of bags.slice(0, 3)) expect(b.items[0]?.count).toBe(2)
  tick(g, 239)
  expect(pos(a)).toEqual(a.home)
  tick(g)
  expect(distance(a, bait)).toBeGreaterThan(0.5)
  expect(a.combat?.ignoreFood).toBe(g.tick + 900)
  tick(g, 899)
  expect(distance(a, bait)).toBeGreaterThan(2)
  expect(mixed.count).toBe(2)
  tick(g, 100)
  expect(mixed.count).toBe(1)
})
test('08I　自分を殴った侵入者を魚より先に狙う。範囲外の追跡先を物音で更新しない', () => {
  const a = actor('トロール')
  const bag = prop('bag', 510.2, '置いた荷')
  bag.items = [stack('fish', 'fish', 2)]
  const g = scene(a, [bag], 511.2)
  a.combat = { aggressor: g.player.id }
  a.hit = 6
  tick(g)
  expect(a.combat.quarry).toBe(g.player.id)
  expect(bag.items[0]?.count).toBe(2)
  const b = actor('歩く死者')
  const field = scene(b, [], 556)
  b.x = 540
  sound(field, at(542, 1510), '足音', 4)
  sound(field, at(542.1, 1510), '鐘', 32)
  tick(field)
  expect(b.target).toEqual(at(542, 1510))
  tick(field, 40)
  sound(field, at(544, 1510), '鐘', 32)
  tick(field, 160)
  expect(b.x).toBeLessThan(542)
  expect(b.target).toBeUndefined()
})
test('08B　突進が同じ一歩で戸と体に届く時は先着だけ。保存を挟んでも二重に当たらない', () => {
  for (const first of ['body', 'door', 'wall', 'cart']) {
    const a = actor('首のない軍馬')
    a.combat = { dash: 10 }
    const d = prop('door', 510.9)
    const parts = [d]
    if (first === 'wall' || first === 'cart') parts.push(prop(first, 510.8, first, 'front'))
    const g = scene(a, parts)
    // 戸の端を基準に、手前と奥の二通り。身体を戸の中心線に置くと
    // 壁にめり込んだ状態になるので、0.4m横で衝突時刻をずらす。
    const v = actor(
      '歩く死者',
      510 + Math.sqrt(0.9 ** 2 - 0.4 ** 2) + (first === 'body' ? 0.1 : 0.22),
      'human0',
    )
    v.y += 0.4
    v.home.y += 0.4
    d.y -= d.h / 2
    v.stun = 10
    g.actors.push(v)
    const copy = saved(g)
    for (const run of [g, copy]) {
      tick(run)
      expect(run.actors[0]?.combat?.dash).toBeUndefined()
      expect(run.actors[0]?.x).toBeCloseTo(first === 'door' ? 510.2 : 510.1, 6)
      expect(run.actors[0]?.cooldown).toBe(60)
      const after = saved(run)
      tick(after, 4)
      expect(after.props[0]?.hp).toBe(first === 'door' ? 20 : 60)
      if (first === 'cart') expect(after.props[1]?.hp).toBe(40)
      expect(after.actors[1]?.hp).toBe(first === 'body' ? 30 : 60)
      expect(after.actors[1]?.combat?.aggressor).toBe(first === 'body' ? a.id : undefined)
    }
    expect(copy).toEqual(g)
  }
})
test('08A・C・D　振りかぶった後の戸や柱。体への貫通、遮蔽の裏への二重損傷を防ぐ', () => {
  for (const [name, damage] of [
    ['トロール', 24],
    ['納骨堂の巨人', 48],
    ['黒騎士', 0],
  ] as const) {
    const a = actor(name)
    const door = prop('door', 511.3)
    const rear = prop('door', 511.65, '奥', 'rear')
    door.open = true
    const g = scene(a, [rear, door], 512)
    a.combat = { victim: g.player.id }
    a.windup = 2
    tick(g)
    if (name === '黒騎士') {
      door.kind = 'post'
      g.player.x = 520
    }
    door.open = false
    tick(g)
    expect(g.player.hp).toBe(100)
    expect(door.hp).toBe(60 - damage)
    expect(rear.hp).toBe(60)
    if (name === '黒騎士') expect(a.cooldown).toBe(60)
  }
})
test('08G　犬は浅瀬のトロールを見ると足を止めて丸木橋で渡る。途中の保存で引き返さない', () => {
  const dog = actor('死んだ猟犬')
  Object.assign(dog, at(444.5, 471), { home: at(444.5, 460), angle: Math.PI / 2 })
  const troll = actor('トロール', 510, 'bank')
  Object.assign(troll, at(444.5, 477), { home: at(444.5, 477) })
  const g = scene(dog)
  Object.assign(g.player, at(445, 474))
  g.actors.push(troll)
  tick(g)
  expect(dog.cooldown).toBe(9)
  expect(pos(dog)).toEqual(at(444.5, 471))
  tick(g, 89)
  expect(water(dog.x, dog.y, g.template, g.generatorVersion)).toBe('bridge')
  const copy = saved(g)
  for (const run of [g, copy]) {
    tick(run, 55)
    expect(run.actors[0]?.x).toBeLessThan(435)
    expect(run.actors[0]?.hp).toBe(60)
  }
  expect(copy).toEqual(g)
})
test('08G　人狼は犬に袋小路へ追い詰められた時だけ一度反撃する', () => {
  for (const closed of [true, false]) {
    const wolf = actor('人狼')
    Object.assign(wolf, at(459, 454), { home: at(459, 454), combat: { beast: true } })
    const dog = actor('死んだ猟犬', 510, 'dog')
    Object.assign(dog, at(459.95, 454), { home: at(459.95, 454), stun: 100 })
    const sides = [-1, 1].map((side) =>
      Object.assign(prop('wall', 459, '壁', 'wall' + side), {
        y: 454 + 0.45 * side,
        w: 4,
        h: 0.2,
      }),
    )
    const rear = { ...prop('door', 458.55), y: 454, open: !closed }
    const g = scene(wolf, [rear, ...sides])
    g.actors.push(dog)
    Object.assign(g.player, at(459, 460))
    g.time = 72000
    sound(g, dog, '吠え声', 18)
    tick(g)
    expect(!!wolf.combat?.countered).toBe(closed)
    const restored = saved(g)
    tick(restored, 86)
    expect(restored.actors[1]?.hp).toBe(closed ? 38 : 60)
  }
})

function hunter() {
  const wolf = actor('人狼')
  const home = at(459, 460)
  Object.assign(wolf, home, { home, combat: { beast: true } })
  const g = scene(wolf)
  g.player.items = []
  Object.assign(g.player, at(460, 460))
  g.time = 72000
  return { g, wolf }
}

test.each([4, 21])(
  '08G・I　人狼が爪を振るう途中と戻り（%i tick）に聞いた声で一度だけ退く',
  (when) => {
    const { g, wolf } = hunter()
    tick(g, 1)
    expect(wolf.windup).toBe(17)
    tick(g, when - 1)
    sound(g, at(459, 459), '吠え声', 18)
    tick(g)
    const copy = saved(g)
    for (const run of [g, copy]) {
      const a = run.actors[0]!
      tick(run, 43 - run.tick)
      expect(run.player.hp).toBe(78)
      expect(a.cooldown).toBe(0)
      expect(pos(a)).toEqual(a.home)
      tick(run)
      expect(a.y).toBeLessThan(a.home.y)
      const until = run.tick + 90
      expect(a.combat?.retreat).toBe(until)
      sound(run, at(459, 459), '吠え声', 18)
      tick(run)
      expect(a.combat?.retreat).toBe(until)
    }
    expect(copy).toEqual(g)
  },
)

test('08G・21B　昼と10 mの外では吠え声を覚えず、夜明けや長い休止の後にも逃げ直さない', () => {
  for (const day of [false, true]) {
    const { g, wolf } = hunter()
    Object.assign(g.player, at(471, 460))
    sound(g, at(459, 449.99), '吠え声', 18)
    tick(g)
    expect(wolf.combat?.retreat).toBeUndefined()
    sound(g, at(wolf.x, wolf.y - 10), '吠え声', 18)
    tick(g)
    expect(wolf.combat?.retreat).toBe(g.tick + 90)
    if (day) {
      g.time = 86400 + 21600
      sound(g, at(459, 459), '吠え声', 18)
    } else {
      g.player.floor = -1
      tick(g, 170)
      g.player.floor = 0
    }
    const run = saved(g)
    tick(run)
    expect(run.actors[0]!.combat?.retreat).toBeUndefined()
  }
})

test('08G　変身を始める刻に届いた声は、変身後に一度だけ使う', () => {
  const { g, wolf } = hunter()
  wolf.combat = {}
  sound(g, at(459, 459), '吠え声', 18)
  tick(g)
  expect(wolf.windup).toBe(90)
  tick(g, 90)
  expect(wolf.combat?.beast).toBe(true)
  expect(pos(wolf)).toEqual(wolf.home)
  tick(g)
  expect(wolf.combat?.retreat).toBe(g.tick + 90)
  expect(wolf.y).toBeLessThan(wolf.home.y)
})
