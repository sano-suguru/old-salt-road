import { expect, test } from 'vitest'
import { stack } from '../src/game/catalog'
import { fight } from '../src/game/combat'
import { type Actor, type Game } from '../src/game/model'
import { start } from '../src/game/simulation'
import { parse } from '../src/save/check'
import { addProp } from '../src/world/space'
import { at } from '../src/world/terrain'

// 住民も警告の間だけ留まる場合と、そのまま引き下がる場合を分ける。
function wait(g: Game, n: number) {
  for (let i = 0; i < n; i++) {
    g.tick++
    fight(g, { aim: g.player, attack: false, push: false, guard: false })
  }
}
function actor(label: string, id: string, x: number): Actor {
  const home = at(x, 1510)
  return { ...home, home, name: label, id, hp: 60, angle: 0, items: [] }
}
function field(name: string) {
  const troll = actor('トロール', 'troll2', 510)
  const human = actor(name, 'worker', 511.25)
  const g = start(
    { spawn: at(518, 1510), actors: [troll, human], props: [], houses: [], roads: [] },
    518,
    '従士',
  )
  return { g, troll, human }
}

test('08D・H　生身の住民には初手で2秒警告し、居残ったときだけ棒を振り上げる', () => {
  for (const name of ['炭焼き', '車大工', '渡守']) {
    const { g, troll, human } = field(name)
    wait(g, 1)
    expect(troll.windup, name).toBe(60)
    expect(troll.combat?.special).toBe('warn')
    expect(troll.combat?.quarry).toBe(human.id)
    wait(g, 59)
    expect(troll.windup).toBe(1)
    const copy = parse(JSON.stringify(g))
    for (const run of [g, copy]) {
      const foe = run.actors[0]!,
        worker = run.actors[1]!
      wait(run, 4)
      expect(foe.windup).toBe(33)
      expect(worker.hp).toBe(60)
      wait(run, 33)
      expect(worker.hp).toBe(32)
      expect(run.noises.filter((s) => s.name === '棒が地面を叩く')).toHaveLength(1)
    }
    expect(copy).toEqual(g)
  }
})

test('08D　警告した相手が引いたら、代わりに現れた別人にも警告する', () => {
  const { g, troll, human } = field('炭焼き')
  wait(g, 1)
  human.x = 519
  g.player.x = 511.25
  wait(g, 63)
  expect(troll.combat?.quarry).toBe(g.player.id)
  expect(troll.combat?.special).toBe('warn')
  expect(troll.windup).toBe(60)
  g.player.x = 518
  wait(g, 110)
  expect(g.player.hp).toBe(100)
  expect(human.hp).toBe(60)
  expect(troll.combat?.quarry).toBeUndefined()
  expect(g.noises.filter((s) => s.name === '棒が地面を叩く')).toHaveLength(2)
})

test('08D・I　死者には直ちに振りかぶる。確定した薙ぎ払いの途中に割り込めば人にも当たる', () => {
  const { g, troll } = field('歩く死者')
  wait(g, 1)
  expect(troll.windup).toBe(33)
  expect(troll.combat?.special).toBeUndefined()
  g.player.x = 510.75
  wait(g, 33)
  expect(g.player.hp).toBeLessThan(100)
})

test('08D・I　餌場の境は6 m。魚を置いて通れるが、先に殴れば本人へ警告する', () => {
  const boundary = field('渡守')
  boundary.human.x = 516.01
  wait(boundary.g, 4)
  expect(boundary.troll.windup).toBeFalsy()
  boundary.human.x = 516
  wait(boundary.g, 3)
  expect(boundary.troll.combat?.special).toBe('warn')
  for (const hit of [false, true]) {
    const { g, troll, human } = field('渡守')
    const fish = stack('bait', 'fish', 2)
    addProp(g, {
      ...at(510.3, 1510),
      kind: 'bag',
      name: '置いた荷',
      items: [fish],
      id: 'fish',
      hp: 1,
      w: 0.2,
      h: 0.2,
    })
    if (hit) {
      g.player.x = 512.5
      troll.combat = { aggressor: g.player.id }
      troll.hit = 6
    }
    wait(g, 1)
    expect(fish.count).toBe(hit ? 2 : 1)
    expect(troll.combat?.quarry).toBe(hit ? g.player.id : undefined)
    expect(troll.combat?.special).toBe(hit ? 'warn' : undefined)
    expect(human.hp).toBe(60)
  }
})
