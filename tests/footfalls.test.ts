import { expect, test } from 'vitest'
import { type Actor, sound } from '../src/game/model'
import { step } from '../src/game/simulation'
import { listen } from '../src/view/audio'
import { footfalls } from '../src/view/footfalls'
import { night } from './journey'
import { savedVillage } from './saveFixture'

function yard() {
  const g = night(savedVillage())
  g.props = []
  const a = g.actors[0]!
  a.hp = 60
  a.x -= 6
  a.home = { ...g.spawn, x: a.x }
  return g
}

test('音を立てず接近する死者の歩み。30/60/120 fpsでAI・音履歴・字幕が一致する', () => {
  const control = yard()
  const input = {
    x: 0,
    y: 0,
    aim: control.player,
    run: false,
    guard: false,
    attack: false,
    push: false,
  }
  function run(repeats: number) {
    const g = yard()
    listen(g, 30, 0, 0)
    const words: string[] = []
    for (let i = 1; i <= 120; i++) {
      step(g, input)
      for (let j = 0; j < repeats; j++) {
        const word = listen(g, 30, 0, 0)
        if (j === 0) words.push(word)
        else expect(word).toBe(words[i - 1])
      }
    }
    return { g, words }
  }
  const plain = run(0)
  const heard = run(1)
  expect(heard.g).toEqual(plain.g)
  expect(heard.words).toContain('左奥・足を引きずる')
  expect(heard.words.some((w) => w.includes('呻き声'))).toBe(true)
  expect(run(2)).toEqual(heard)
  expect(run(4)).toEqual(heard)
})

test('消音中に振り向く。閉じた戸、静止、別階、姿勢、死亡、読込と予告を優先', () => {
  const g = yard()
  const a = g.actors[0]!
  a.moving = true
  g.tick = 17
  expect(listen(g, 30, 0, 0)).toBe('')
  g.tick++
  expect(listen(g, 30, 0, 0)).toBe('左奥・足を引きずる')
  expect(listen(g, 210, 0, 0)).toBe('右手前・足を引きずる')
  expect(listen(g, 210, 0, 0, true)).toBe('')
  const copy = structuredClone(g)
  expect(listen(copy, 30, 0, 0)).toBe('')
  expect(footfalls(g, 16)).toHaveLength(1)
  expect(footfalls(g, 18)).toHaveLength(0)
  expect(footfalls(g, 10)).toHaveLength(0)
  for (const patch of [
    { moving: false },
    { windup: 1 },
    { combat: { prone: true } },
    { floor: -1 },
    { hp: 0 },
  ]) {
    const other = structuredClone(g)
    Object.assign(other.actors[0]!, patch)
    expect(footfalls(other, 17)).toHaveLength(0)
  }
  const door = {
    ...g.spawn,
    x: g.spawn.x - 3,
    id: 'gate',
    name: '木戸',
    kind: 'door' as const,
    open: false,
    w: 0.2,
    h: 2,
    hp: 40,
    items: [],
  }
  g.props = [door]
  g.tick = 17
  listen(g, 30, 0, 0)
  g.tick++
  expect(listen(g, 30, 0, 0)).toBe('')
  door.open = true
  g.tick = 32
  listen(g, 30, 0, 0)
  g.tick++
  expect(listen(g, 30, 0, 0)).toBe('左奥・足を引きずる')
  sound(g, g.player, '翼を広げる', 12)
  expect(listen(g, 30, 0, 0, true)).toBe('頭上・翼を広げる')
  expect(g.noises).toHaveLength(1)
})

test('150体が動いても同時に調べる足音は三つ、単独の音は一つ。軍馬の蹄と構えを区別する', () => {
  const g = yard()
  const a = g.actors[0]!
  a.moving = true
  const group: Actor[] = Array.from({ length: 150 }, (_, i) => ({
    ...a,
    id: 'a' + i,
    x: a.x + i / 50,
  }))
  g.actors = group
  g.tick = 18
  expect(footfalls(g, 17).map((f) => f.walker.id)).toEqual(['a149', 'a148', 'a147'])
  g.actors = [a]
  a.name = '首のない軍馬'
  g.tick = 15
  expect(footfalls(g, 14)[0]?.event.name).toBe('蹄の音')
  a.moving = false
  a.combat = { dash: 10 }
  a.windup = 30
  g.tick = 6
  expect(footfalls(g, 5)).toHaveLength(0)
  a.windup = 0
  expect(footfalls(g, 5)[0]?.event.name).toBe('蹄の音')
  expect(g.noises).toEqual([])
})

test('元衛兵の具足、走る死者の駆け足。攻撃が始まったら足音を新たに加えない', () => {
  const g = yard()
  const a = g.actors[0]!
  a.moving = true
  a.name = '走る死者'
  a.combat = { runUntil: 90 }
  g.tick = 8
  listen(g, 30, 0, 0)
  g.tick++
  expect(listen(g, 30, 0, 0)).toBe('左奥・駆け足')
  a.name = '元衛兵'
  g.tick = 17
  listen(g, 30, 0, 0)
  g.tick++
  expect(listen(g, 30, 0, 0)).toBe('左奥・具足の音')
  g.tick = 32
  listen(g, 30, 0, 0)
  g.tick++
  sound(g, g.player, '翼をたたむ', 18)
  expect(listen(g, 30, 0, 0)).toBe('頭上・翼をたたむ')
  a.hp = 0
  g.tick += 49
  expect(listen(g, 30, 0, 0)).toBe('')
})

test('片足を引く歩調の長い一歩でも字幕が瞬かず、止まれば一歩で消える', () => {
  for (const name of ['元衛兵', '歩く死者', '走る死者'])
    for (const stride of [1, 2, 3, 4]) {
      const g = yard()
      const a = g.actors[0]!
      a.name = name
      a.moving = true
      g.tick = 28
      listen(g, 30, 0, 0)
      let last = 0,
        count = 0
      const text = name === '元衛兵' ? '具足の音' : '足を引きずる'
      for (; g.tick < 180;) {
        const before = g.tick
        g.tick += stride
        const steps = footfalls(g, before)
        if (steps.length) {
          last = g.tick
          count++
        }
        const words = listen(g, 30, 0, 0)
        expect(words, name + ' ' + g.tick + ' ' + stride).toEqual(last ? '左奥・' + text : '')
        if (last) expect(listen(g, 30, 0, 0, true)).toBe('')
      }
      expect(count).toBeGreaterThanOrEqual(9)
      a.moving = false
      g.tick = last + 18
      expect(listen(g, 30, 0, 0)).toBe('')
      expect(g.noises).toEqual([])
    }
})
