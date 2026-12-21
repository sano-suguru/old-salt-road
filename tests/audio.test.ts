import { expect, it } from 'vitest'
import { listen, silence } from '../src/view/audio'
import { savedVillage } from './saveFixture'
import { sound } from '../src/game/model'

it('20A 消音中も翼と蹄の方向を残す。雨、足音、死者の群れに警告を流されない', () => {
  const g = savedVillage()
  g.weather = '雨'
  const left = { ...g.spawn, x: g.spawn.x - 10 },
    right = { ...g.spawn, x: g.spawn.x + 4 }
  sound(g, left, '翼をたたむ', 18)
  sound(g, right, '蹄が地面を掻く', 12)
  for (let i = 0; i < 60; i++) sound(g, right, '呻き声', 9)
  const before = structuredClone(g.noises)
  const first = listen(g, 30, 0, 0)
  expect(first).toContain('左奥・翼をたたむ')
  expect(first).toContain('右手前・蹄が地面を掻く')
  expect(g.noises).toEqual(before)
  g.tick = 9
  sound(g, g.player, '足音', 4)
  sound(g, left, '落水音', 12)
  expect(listen(g, 30, 0, 0)).toBe(first)
  silence()
  expect(listen(g, 210, 0, 0)).toContain('右手前・翼をたたむ')
  g.tick = 31
  expect(listen(g, 30, 0, 0)).toBe('左奥・翼をたたむ')
  g.tick = 49
  expect(listen(g, 30, 0, 0)).toBe('')
})

it('08E 石壁越しの羽音は地上だけに届き、真上からの予告を足元と取り違えない', () => {
  const g = savedVillage()
  g.props.push({
    ...g.props[0]!,
    id: 'wall',
    kind: 'wall',
    name: '石壁',
    x: g.spawn.x + 2,
    w: 0.3,
    h: 6,
  })
  const source = { ...g.spawn, x: g.spawn.x + 5 }
  sound(g, source, '石が擦れる', 9)
  expect(listen(g, 30, 0, 0)).toBe('')
  g.tick++
  sound(g, source, '大きな羽音', 22)
  expect(listen(g, 30, 0, 0)).toBe('右手前・大きな羽音')
  g.tick++
  sound(g, g.spawn, '翼を広げる', 12)
  expect(listen(g, 30, 0, 0)).toBe('頭上・翼を広げる')
  g.player.floor = -1
  g.tick++
  sound(g, source, '翼をたたむ', 18)
  expect(listen(g, 30, 0, 0)).toBe('')
})

it('08G 同じ町の二体が同時に開いた翼を両側に出し、離れた着地音は伝えない', () => {
  const g = savedVillage()
  for (const side of [-1, 1]) sound(g, { ...g.spawn, x: g.spawn.x + side * 7 }, '翼を広げる', 12)
  const caption = listen(g, 30, 0, 0)
  expect(caption).toContain('左奥・翼を広げる')
  expect(caption).toContain('右手前・翼を広げる')
  g.tick = 28
  sound(g, { ...g.spawn, x: g.spawn.x + 12.01 }, '石畳に着地', 12)
  expect(listen(g, 30, 0, 0)).toBe('')
  sound(g, { ...g.spawn, x: g.spawn.x + 12 }, '石畳に着地', 12)
  expect(listen(g, 30, 0, 0)).toBe('右手前・石畳に着地')
})

it('08D 同じ戸の向こうでも息と掛け金の届く距離が異なる', () => {
  const g = savedVillage()
  const door = {
    ...g.props[0]!,
    id: 'door',
    kind: 'door' as const,
    name: '裏戸',
    x: g.spawn.x + 0.4,
    w: 0.2,
    h: 2,
    open: false,
  }
  g.props.push(door)
  const out = { ...g.spawn, x: g.spawn.x + 0.9 }
  sound(g, out, '窓の外の息', 5)
  expect(listen(g, 30, 0, 0)).toBe('')
  sound(g, out, '掛け金が鳴る', 6)
  expect(listen(g, 30, 0, 0)).toContain('掛け金が鳴る')
  door.open = true
  g.tick += 30
  sound(g, out, '窓の外の息', 5)
  expect(listen(g, 30, 0, 0)).toContain('窓の外の息')
})

it('26A 予告の終盤で読み直しても翼の字幕を残し、音の履歴を新しく作らない', () => {
  const g = savedVillage()
  g.tick = 42
  g.actors = [
    {
      ...g.actors[0]!,
      x: g.spawn.x - 5,
      hp: 200,
      z: 6,
      windup: 6,
      name: 'ワイバーン',
      combat: { flight: { phase: 'warn', route: 2, progress: 0, attack: 0 } },
    },
  ]
  expect(listen(g, 30, 0, 0)).toBe('左奥・翼をたたむ')
  expect(g.noises).toEqual([])
  g.tick = 49
  expect(listen(g, 30, 0, 0)).toBe('')
})
