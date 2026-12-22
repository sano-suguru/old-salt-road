import { expect, test } from 'vitest'
import { distance, pos, type Actor, type Game } from '../src/game/model'
import { start, step } from '../src/game/simulation'
import { parse } from '../src/save/check'
import { addProp } from '../src/world/space'
import { at } from '../src/world/terrain'
import { listen } from '../src/view/audio'
import { footfalls } from '../src/view/footfalls'

function dog(id: string, x: number, y = 1510): Actor {
  const home = at(x, y)
  return { ...home, home, id, name: '死んだ猟犬', hp: 30, items: [], angle: x < 520 ? 0 : Math.PI }
}
function yard(actors = [dog('m7', 510), dog('m8', 530)]) {
  const g = start({ spawn: at(520, 1510), actors, props: [], roads: [], houses: [] }, 518, '従士')
  g.time = 14 * 3600
  return g
}
function tick(g: Game, n = 1) {
  for (let i = 0; i < n; i++)
    step(g, { x: 0, y: 0, aim: g.player, run: false, attack: false, guard: false, push: false })
}
const calls = (g: Game) => g.noises.filter((n) => n.name === '吠え声')
test('08C　20 m離れた一組。先に発見した側だけが吠え、後から見つけた側が横へ出る', () => {
  for (const reverse of [false, true]) {
    const a = dog('m7', 510),
      b = dog('m8', 530)
    const g = yard(reverse ? [b, a] : [a, b])
    tick(g)
    expect(calls(g)).toMatchObject([{ x: 530, radius: 18 }])
    expect(b.target).toEqual(pos(g.player))
    const copy = parse(JSON.stringify(g))
    for (const run of [g, copy]) {
      tick(run)
      expect(calls(run)).toHaveLength(1)
      const follower = run.actors.find((v) => v.id === 'm7')!
      expect(follower.combat?.quarry).toBe('player')
      expect(distance(follower.target!, run.player)).toBeCloseTo(3)
      tick(run, 38)
      const lead = run.actors.find((v) => v.id === 'm8')!
      expect(lead.y).toBe(1510)
      expect(Math.abs(follower.y - 1510)).toBeGreaterThan(0.9)
    }
    expect(copy).toEqual(g)
  }
})

test('08C　横の点が壁なら逆側へ。相方が倒れた後は同じ追跡で吠え直さず正面へ', () => {
  const g = yard()
  addProp(g, {
    ...at(520, 1513),
    id: 'post',
    name: '石柱',
    kind: 'stone',
    w: 1,
    h: 1,
    hp: 60,
    items: [],
  })
  tick(g, 2)
  const a = g.actors[0]!,
    b = g.actors[1]!
  expect(a.target).toEqual(at(520, 1507))
  b.hp = 0
  tick(g, 4)
  expect(a.target).toEqual(pos(g.player))
  expect(calls(g)).toHaveLength(1)
})

test('08C　見失った直後の再発見と、捜索を終えてからの次の出会い', () => {
  const g = yard()
  tick(g, 2)
  g.player.floor = -1
  tick(g, 10)
  g.player.floor = 0
  tick(g, 4)
  expect(calls(g).filter((n) => n.tick > 2)).toHaveLength(0)
  g.player.floor = -1
  tick(g, 360)
  for (const a of g.actors) {
    expect(a.search).toBe(0)
    expect(distance(a, a.home)).toBeLessThan(0.12)
    a.angle = a.x < 520 ? 0 : Math.PI
  }
  const copy = parse(JSON.stringify(g))
  for (const run of [g, copy]) {
    run.player.floor = 0
    tick(run, 3)
    expect(calls(run)).toHaveLength(1)
  }
  expect(copy).toEqual(g)
})

test('08C　二組の先頭はそれぞれ独立。片方を失っても別の組から補充しない', () => {
  const a = dog('m7', 514),
    b = dog('m8', 526),
    d = dog('d2', 526, 1512)
  const g = yard([a, b, dog('d1', 514, 1512), d])
  b.hp = 0
  tick(g, 4)
  expect(calls(g)).toHaveLength(2)
  expect(a.target).toEqual(g.spawn)
  expect(d.combat?.quarry).toBe('player')
})

test('08C　接触前後で読み直しても2頭の接触間隔を15 tick以上空け、1回だけ噛む', () => {
  const g = yard([dog('m7', 519), dog('m8', 521)])
  g.player.items = []
  const hits: number[] = []
  let run = g
  for (let i = 1; i <= 123; i++) {
    const hp = g.player.hp
    tick(g)
    if (run !== g) tick(run)
    if (g.player.hp < hp) {
      hits.push(i)
      expect(hp - g.player.hp).toBeCloseTo(12)
    }
    if (run !== g) expect(run).toEqual(g)
    if (g.actors.some((a) => a.windup === 1 || a.cooldown === 33)) run = parse(JSON.stringify(g))
  }
  expect(hits.length).toBeGreaterThanOrEqual(4)
  for (let i = 1; i < hits.length; i++) expect(hits[i]! - hits[i - 1]!).toBeGreaterThanOrEqual(15)
})

test('08C　両方に吠えた印のある旧記録でも、再び吠えず小さいIDの側が正面から追う', () => {
  const g = yard()
  tick(g, 2)
  for (const a of g.actors) a.combat!.barked = true
  const copy = parse(JSON.stringify(g))
  tick(copy, 7)
  expect(calls(copy).some((n) => n.tick > 2)).toBe(false)
  expect(copy.actors[0]!.target).toEqual(copy.spawn)
  expect(distance(copy.actors[1]!.target!, copy.spawn)).toBeCloseTo(3)
})

test('08C　走る鉄輪は2頭の接地から一つだけ聞かせ、消音中の字幕と予告を分ける', () => {
  const control = yard()
  tick(control, 142)
  const g = yard()
  listen(g, 30, 0, 0)
  const heard: string[] = []
  const contacts: number[] = []
  for (let i = 1; i <= 142; i++) {
    tick(g)
    const contact = footfalls(g, g.tick - 1)
    if (contact.length === 2) contacts.push(i)
    const word = listen(g, 30, 0, 0)
    if (i <= 80 && contact.length) heard.push(word)
    for (let j = 0; j < 3; j++) expect(listen(g, 30, 0, 0)).toBe(word)
    if (g.actors.some((a) => a.windup)) {
      expect(word).toContain('鉄輪が鳴る')
      expect(word).not.toContain('首輪の音')
    }
  }
  expect(contacts.slice(0, 5)).toEqual([18, 33, 48, 63, 78])
  expect(heard).toEqual([
    '左奥・首輪の音',
    '右手前・首輪の音',
    '左奥・首輪の音',
    '右手前・首輪の音',
    '左・首輪の音',
  ])
  expect(g).toEqual(control)
})

test('20A　16 m以内の鉄輪だけが届き、閉じた戸の向こうと倒れた犬は静かになる', () => {
  const g = yard([dog('m7', 505)])
  const a = g.actors[0]!
  a.moving = true
  g.tick = 17
  listen(g, 30, 0, 0)
  g.tick++
  expect(listen(g, 30, 0, 0)).toBe('左奥・首輪の音')
  expect(listen(g, 210, 0, 0)).toBe('右手前・首輪の音')
  expect(listen(g, 210, 0, 0, true)).toBe('')
  const copy = parse(JSON.stringify(g))
  expect(listen(copy, 30, 0, 0)).toBe('')
  addProp(copy, {
    ...at(512, 1510),
    id: 'gate',
    kind: 'door',
    name: '戸',
    w: 0.3,
    h: 2,
    hp: 40,
    items: [],
  })
  copy.tick = 32
  listen(copy, 30, 0, 0)
  copy.tick++
  expect(listen(copy, 30, 0, 0)).toBe('')
  expect(footfalls(copy, 32)).toHaveLength(1)
  a.x = 503
  expect(footfalls(g, 17)).toHaveLength(0)
  a.x = 505
  for (const patch of [{ moving: false }, { windup: 10 }, { floor: -1 }, { hp: 0 }]) {
    const other = structuredClone(g)
    Object.assign(other.actors[0]!, patch)
    expect(footfalls(other, 17)).toHaveLength(0)
  }
})

test('08C　別の格子で吠えても、見えず聞こえない相方は獲物を知らない', () => {
  const g = yard()
  const a = g.actors[0]!
  a.angle = Math.PI
  tick(g, 2)
  expect(calls(g)).toHaveLength(1)
  expect(a.combat?.quarry).toBeUndefined()
  expect(a.target).not.toEqual(pos(g.player))
})
