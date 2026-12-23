import { expect, it } from 'vitest'
import { footing, listen, restoreAudio, silence } from '../src/view/audio'
import { savedVillage } from './saveFixture'
import { sound } from '../src/game/model'
import { respawn, step } from '../src/game/simulation'
import { parse } from '../src/save/check'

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

it('11・20A 再出発では死亡前の字幕と未再生の一打を持ち越さない。新しい音は同じ刻でも聞く', () => {
  const g = savedVillage()
  g.player.x += 45
  sound(g, g.player, '屋根が落ちる', 22)
  expect(listen(g, 30, 0, 0)).toContain('屋根が落ちる')
  silence()
  sound(g, { ...g.spawn, x: g.spawn.x + 2 }, '小鐘', 32)
  g.player.hp = 0
  const history = g.noises.map((n) => ({ ...n, prior: true }))
  // 倒れた後にすぐ選び直す場合と、死亡時の自動保存を読み直した場合。
  g.props = []
  for (const copy of [g, parse(JSON.stringify(g))]) {
    if (copy !== g) restoreAudio(copy, 30)
    respawn(copy, '工兵')
    expect(copy.player.hp).toBe(100)
    restoreAudio(copy, 30, 'respawn')
    expect(listen(copy, 30, 0, 0)).toBe('')
    expect(copy.noises).toEqual(history)
    const loaded = parse(JSON.stringify(copy))
    restoreAudio(loaded, 30)
    expect(listen(loaded, 30, 0, 0)).toBe('')
    sound(loaded, { ...loaded.spawn, x: loaded.spawn.x - 2 }, '小鐘', 32)
    expect(listen(loaded, 30, 0, 0)).toBe('左奥・小鐘')
    silence()
    expect(listen(loaded, 30, 0, 0)).toBe('左奥・小鐘')
    const again = parse(JSON.stringify(loaded))
    restoreAudio(again, 30)
    expect(listen(again, 30, 0, 0)).toBe('左奥・小鐘')
  }
})

it('08・11 再出発後も死亡時の鐘に死者が向かい、30刻を過ぎれば履歴から消える', () => {
  const g = savedVillage()
  g.props = []
  g.player.hp = 0
  g.player.x += 45
  const walker = g.actors[0]!
  Object.assign(walker, { x: g.spawn.x + 20, hp: 40 })
  walker.home = { ...g.spawn, x: walker.x }
  sound(g, { ...g.spawn, x: g.spawn.x + 22 }, '小鐘', 32)
  respawn(g, '工兵')
  expect(g.player.x).toBe(g.spawn.x)
  const loaded = parse(JSON.stringify(g))
  const idle = {
    x: 0,
    y: 0,
    attack: false,
    guard: false,
    aim: loaded.spawn,
    run: false,
    push: false,
  }
  step(loaded, idle)
  expect(loaded.actors[0]!.target).toMatchObject({ x: g.spawn.x + 22 })
  expect(loaded.actors[0]!.search).toBeGreaterThan(350)
  for (let i = 1; i <= 30; i++) step(loaded, idle)
  expect(loaded.noises.filter((n) => n.prior)).toEqual([])
})

it('11・26A 帰還先で聞こえる降下予告だけを残し、敵が構えを解けば消す', () => {
  const g = savedVillage()
  g.player.x += 50
  const wing = (x: number, id: string) => ({
    ...g.actors[0]!,
    x,
    id,
    hp: 200,
    z: 6,
    windup: 17,
    name: 'ワイバーン',
    combat: { flight: { phase: 'warn' as const, route: 2, progress: 0, attack: 0 } },
  })
  const near = wing(g.spawn.x - 14, 'near')
  g.actors = [near, wing(g.player.x + 14, 'far')]
  g.tick = 31
  expect(listen(g, 30, 0, 0, true)).toBe('右手前・翼をたたむ')
  g.player = { ...g.player, ...g.spawn }
  restoreAudio(g, 30, 'respawn')
  expect(listen(g, 30, 0, 0, true)).toBe('左奥・翼をたたむ')
  near.windup = 0
  expect(listen(g, 30, 0, 0)).toBe('')
  expect(g.noises).toEqual([])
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

it('20D 操作中も三体目の構えを捨てず、空いた表示枠で残りの予告と方向を知らせる', () => {
  const g = savedVillage()
  const giant = { ...g.actors[0]!, hp: 110, x: g.spawn.x + 3, name: '納骨堂の巨人', windup: 36 }
  g.actors = [giant]
  sound(g, giant, '籠が軋む', 9)
  sound(g, g.player, '頭が持ち上がる', 9)
  sound(g, g.player, '翼を広げる', 12)
  const before = structuredClone(g)
  const text = listen(g, 30, 0, 0, true)
  expect(text.split('　')).toHaveLength(2)
  expect(text).not.toContain('籠')
  expect(g).toEqual(before)
  g.tick = 29
  giant.windup = 7
  g.noises = []
  sound(g, g.player, '櫂の音', 8)
  expect(listen(g, 30, 0, 0, true)).toBe('右手前・籠が軋む')
  expect(listen(g, 210, 0, 0, true)).toBe('左奥・籠が軋む')
  giant.windup = 0
  expect(listen(g, 30, 0, 0, true)).toBe('')
  sound(g, g.player, '落水', 12)
  expect(listen(g, 30, 0, 0, true)).toBe('')
  expect(listen(g, 30, 0, 0)).toBe('足元・落水')
})

it.each([
  ['水馬', '水草が揺れる', 33],
  ['黒騎士', '甲冑が軋む', 30],
  ['トロール', '棒を振り上げる', 33],
] as const)(
  '20A %sの長い構えを履歴の有無にかかわらず残り時間だけ復元する',
  (name, voice, duration) => {
    for (const withNoise of [true, false]) {
      const g = savedVillage()
      const actor = { ...g.actors[0]!, x: g.player.x - 2, hp: 50, name, windup: 5 }
      g.actors = [actor]
      if (withNoise) sound(g, actor, voice, 9)
      g.tick = duration - 5
      const before = structuredClone(g)
      expect(listen(g, 30, 0, 0)).toBe('左奥・' + voice)
      expect(g).toEqual(before)
      g.tick = duration + 1
      expect(listen(g, 30, 0, 0)).toBe('')
    }
  },
)

it('20A 変身中の長い鎖の予告は石壁越しには復元せず、途切れたら消す', () => {
  const g = savedVillage()
  const actor = g.actors[0]!
  actor.hp = 25
  actor.name = '人狼'
  actor.windup = 46
  actor.combat = { special: 'shift' }
  actor.x += 3
  g.props.push({ ...g.props[0]!, id: 'wall', kind: 'wall', x: g.player.x + 1, h: 3 })
  g.tick = 44
  expect(listen(g, 30, 0, 0, true)).toBe('')
  const open = structuredClone(g)
  open.props.pop()
  expect(listen(open, 30, 0, 0, true)).toBe('右手前・鎖を引く')
  open.actors[0]!.hp = 0
  expect(listen(open, 30, 0, 0, true)).toBe('')
})

it('20D 足音は雨の土道と石橋、林の丸太橋、桟橋、建てた床を区別する', () => {
  const g = savedVillage()
  g.generatorVersion = 5
  g.props.push({ ...g.props[0]!, kind: 'sign', id: 'pier', name: '桟橋', x: 2501, y: 1613 })
  const floor = { ...g.props[0]!, id: 'floor', kind: 'floor' as const }
  g.props.push(floor)
  expect(footing(g, g.spawn)).toBe('wood')
  floor.hp = 0
  expect(footing(g, g.spawn)).toBe('earth')
  g.weather = '雨'
  expect(footing(g, g.spawn)).toBe('mud')
  expect(footing(g, { x: 561, y: 1510, floor: 0 })).toBe('stone')
  expect(footing(g, { x: 440, y: 468, floor: 0 })).toBe('wood')
  expect(footing(g, { x: 2503, y: 1612, floor: 0 })).toBe('wood')
  expect(footing(g, { ...g.spawn, floor: -1 })).toBe('stone')
})

it('06・08 水を踏んで進んでも足元の表示を保ち、戸や敵の方向を自分の水音で隠さない', () => {
  const g = savedVillage()
  const from = { ...g.player, x: g.player.x - 3 }
  sound(g, g.player, '水音', 4)
  g.tick += 3
  g.player.x += 0.42
  expect(listen(g, 30, 0, 0)).toBe('足元・水音')
  g.tick += 8
  g.player.x += 0.7
  expect(listen(g, 210, 0, 0)).toBe('足元・水音')
  sound(g, from, '戸を叩く', 9)
  g.tick++
  sound(g, g.player, '水音', 4)
  expect(listen(g, 30, 0, 0)).toBe('左奥・戸を叩く')
  sound(g, from, '鉄輪が鳴る', 9)
  sound(g, g.player, '水音', 4)
  expect(listen(g, 210, 0, 0, true)).toBe('右手前・鉄輪が鳴る')
})

it('06・20A　至近距離の攻撃の構えを足元の音と取り違えない', () => {
  const g = savedVillage()
  sound(g, { ...g.player, y: g.player.y - 0.6 }, '呻き声', 9)
  expect(listen(g, 0, 0, 0)).toBe('奥・呻き声')
  expect(listen(g, 180, 0, 0)).toBe('手前・呻き声')
})

it('04・18 休息中も単発音を同じ長さで読める。聞き直し、視点の回転、途中の起床で延びない', () => {
  for (const wake of [0, 13, 46]) {
    const g = savedVillage()
    g.player.rest = wake ? 4500 : 0
    sound(g, { ...g.spawn, x: g.spawn.x - 4 }, '前庭の鐘', 32)
    const before = structuredClone(g.noises)
    for (let i = 0; i <= 46; i++) {
      expect(listen(g, 30, 0, 0)).toBe('左奥・前庭の鐘')
      expect(listen(g, 210, 0, 0)).toBe('右手前・前庭の鐘')
      if (i === wake) g.player.rest = 0
      g.tick += g.player.rest ? 8 : 1
    }
    expect(listen(g, 30, 0, 0)).toBe('')
    expect(g.noises).toEqual(before)
  }
})

it('18・20A 早送りの途中の小鐘は鳴った時から数え、攻撃予告は構えの長さを保つ', () => {
  const g = savedVillage()
  g.player.rest = 4500
  listen(g, 30, 0, 0)
  g.tick = 1
  sound(g, g.player, '格子下の小鐘', 29)
  for (let i = 8; i <= 368; i += 8) {
    g.tick = i
    expect(listen(g, 30, 0, 0)).toBe('格子下の小鐘')
  }
  g.tick = 376
  expect(listen(g, 30, 0, 0)).toBe('')
  sound(g, g.player, '翼をたたむ', 18)
  for (let i = 0; i <= 48; i += 8) {
    expect(listen(g, 30, 0, 0)).toContain('翼をたたむ')
    g.tick += 8
  }
  expect(listen(g, 30, 0, 0)).toBe('')
})
