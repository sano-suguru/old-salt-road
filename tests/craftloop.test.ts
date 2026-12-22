import { expect, test } from 'vitest'
import { recipes, stack, work } from '../src/game/items'
import { actions } from '../src/game/life'
import type { Game, Prop } from '../src/game/model'
import { step } from '../src/game/simulation'
import { parse } from '../src/save/check'
import { subjects } from '../src/ui/interact'
import { savedVillage } from './saveFixture'

function kitchen() {
  const g = savedVillage()
  const h = g.props[0]!
  h.x++
  h.kind = 'hearth'
  h.name = '炉'
  h.fuel = g.time + 7200
  h.items = []
  g.props.push({ ...h, name: '屋根', kind: 'roof', id: 'roof', items: [] })
  g.actors = []
  g.player.items.push(stack('raw', 'raw', 1, g.time), stack('wood', 'wood', 2))
  return { g, h }
}
function run(g: Game, ticks: number) {
  const idle = { x: 0, y: 0, run: false, attack: false, push: false, guard: false, aim: g.spawn }
  for (let i = 0; i < ticks; i++) step(g, idle)
}
function choose(g: Game, h: Prop, title: string) {
  const option = recipes(g, h).find((o) => o.name.startsWith(title))
  expect(option, title).toBeDefined()
  option!.start()
}

test('09A・10　焼いている生肉を別の手仕事が使わず、焼き上がった時刻から期限を数える', () => {
  const { g, h } = kitchen()
  choose(g, h, '焼き肉')
  run(g, 90)
  choose(g, h, '肉を干す')
  expect(h.stage).toBeUndefined()
  expect(work(g)?.left).toBe(90)
  run(g, 90)
  expect(g.player.items.find((s) => s.item === 'roast')?.expires).toEqual([g.time + 36 * 3600])
  expect(g.player.items.find((s) => s.item === 'wood')?.count).toBe(2)
})
test('09A・10　ちょうど焼き上がる時刻に期限切れになる生肉を消費しない', () => {
  const { g, h } = kitchen()
  const raw = g.player.items.find((s) => s.item === 'raw')!
  raw.expires = [g.time + 144]
  choose(g, h, '焼き肉')
  run(g, 180)
  expect(g.time).toBe(raw.expires[0])
  expect(g.player.items).toContainEqual(raw)
  expect(g.player.items.some((s) => s.item === 'roast')).toBe(false)
})
test('08J・10　16時の停止直前と同時でふいごの加工を区別する', () => {
  for (const extra of [1, 0]) {
    const { g, h } = kitchen()
    g.time = 16 * 3600 - 192 - extra * 0.8
    h.kind = 'facility'
    h.name = 'ふいご'
    g.props.push({
      ...h,
      id: 'intake',
      name: '取水板',
      open: true,
      ready: g.time - 1800,
      items: [],
    })
    g.player.items.push(stack('iron', 'iron'))
    actions(g, h)[0]!.start()
    expect(work(g)?.left, g.notice).toBe(240)
    run(g, 240)
    const count = (item: string) => g.player.items.find((s) => s.item === item)?.count ?? 0
    expect([count('iron'), count('nail')]).toEqual(extra ? [0, 12] : [1, 0])
  }
})
test('09A　薪を足しても読み直しても、乾燥開始からちょうど作中2時間で一つ取り出せる', () => {
  const { g, h } = kitchen()
  choose(g, h, '肉を干す')
  run(g, 4380)
  choose(g, h, '薪を足す')
  run(g, 120)
  expect(h.stage).toBeCloseTo(3600)
  const restored = parse(JSON.stringify(g))
  const oven = restored.props[0]!
  run(restored, 4499)
  expect(oven.items).toHaveLength(0)
  run(restored, 1)
  expect(oven.items[0]?.expires).toEqual([restored.time + 168 * 3600])
  expect(oven.stage).toBeUndefined()
  choose(restored, oven, '干し肉を取る')
  run(restored, 1)
  expect(oven.items).toHaveLength(0)
  expect(restored.player.items.filter((s) => s.item === 'meat')).toHaveLength(1)
})
test('10・18　火がちょうど尽きると焼き肉はできず、材料を減らさずに作業を終える', () => {
  const { g, h } = kitchen()
  h.fuel = g.time + 144
  choose(g, h, '焼き肉')
  run(g, 180)
  expect(work(g)).toBeUndefined()
  expect(h.fuel).toBe(0)
  expect(g.player.items.some((s) => s.item === 'raw')).toBe(true)
  expect(g.player.items.some((s) => s.item === 'roast')).toBe(false)
})
test('09A・18　雨で消えた間は肉の乾燥を止め、読み直してから薪を一つ使って再開する', () => {
  const { g, h } = kitchen()
  choose(g, h, '肉を干す')
  run(g, 60)
  g.weather = '雨'
  g.props[1]!.hp = 0
  run(g, 1)
  expect(h.fuel).toBe(0)
  const left = h.stage!
  const restored = parse(JSON.stringify(g))
  const oven = restored.props[0]!
  run(restored, 90)
  choose(restored, oven, '炉に火')
  expect(work(restored)).toBeUndefined()
  expect(subjects(restored, [oven], 30)[0]).toContain('火を起こしてあと120分')
  restored.weather = '晴れ'
  choose(restored, oven, '炉に火')
  run(restored, 120)
  expect(oven.stage).toBe(left)
  expect(subjects(restored, [oven], 30)[0]).toContain('干し肉は')
  expect(oven.fuel).toBe(restored.time + 7200)
  expect(restored.player.items.find((s) => s.item === 'wood')).toBeUndefined()
  run(restored, 10)
  expect(oven.stage).toBeCloseTo(left - 8)
})

test('09A・18　焼き上がる直前と同時に出血で倒れたら死亡袋にはどちらか一方だけが残る', () => {
  for (const done of [false, true]) {
    const { g, h } = kitchen()
    choose(g, h, '焼き肉')
    run(g, done ? 179 : 178)
    Object.assign(g.player, { hp: 1, bleeding: true, bleedTicks: 89 })
    run(g, 1)
    expect(g.player.hp).toBe(0)
    expect(work(g)).toBeUndefined()
    const bag = parse(JSON.stringify(g)).props.find((b) => b.name === '死亡袋')!
    expect(
      bag.items.filter((s) => s.item === 'raw' || s.item === 'roast').map((s) => s.item),
    ).toEqual([done ? 'roast' : 'raw'])
  }
})

test('09・18　雨が降り始めた瞬間に雨ざらしの炉が消え、火のそばの休息が止まる', () => {
  const { g, h } = kitchen()
  // 保存用の種518・生成版1では二日目22時に雨が降る。
  g.time = 46 * 3600 - 0.8
  g.props[1]!.hp = 0
  h.fuel = g.time + 3600
  g.player.items = g.player.items.filter((s) => s.item !== 'shield')
  const torch = stack('torch', 'torch')
  torch.slot = 'off'
  torch.litUntil = h.fuel
  g.player.items.push(torch)
  const bed: Prop = { ...h, ...g.spawn, kind: 'bed', id: 'bed', name: '寝具', items: [] }
  g.props.push(bed)
  actions(g, bed)[0]!.start()
  expect(g.player.restFire).toBe(true)
  run(g, 1)
  expect(g.weather).toBe('雨')
  expect(h.fuel).toBe(0)
  expect(torch.litUntil).toBe(0)
  expect(g.player.rest).toBe(0)
  expect(g.notice).toContain('火が消えた')
})

function partition(kind: 'door' | 'wall') {
  const { g, h } = kitchen()
  Object.assign(g.player, { wet: 95, cold: 20, drying: 0 })
  g.weather = '雨'
  for (const b of g.props) b.x = g.player.x + 1.85
  const screen: Prop = {
    ...g.spawn,
    x: g.player.x + 0.9,
    w: 0.2,
    h: 1,
    items: [],
    kind,
    name: kind === 'wall' ? '壁' : '戸',
    id: 'divider',
    hp: 40,
  }
  g.props.push(screen)
  return { g, h, screen }
}

test('09・11B　閉めた戸で火が遮られれば、暖も料理も不可。開けると焼き上がり、10分で冷えが解ける', () => {
  const { g, h, screen } = partition('door')
  choose(g, h, '焼き肉')
  expect(work(g)).toBeUndefined()
  run(g, 750)
  expect(g.player.wet).toBe(100)
  expect(g.player.cold).toBe(770)
  expect(g.player.drying).toBe(0)
  screen.open = true
  choose(g, h, '焼き肉')
  run(g, 749)
  expect(g.player.items.some((s) => s.item === 'roast')).toBe(true)
  expect(g.player.drying).toBe(749)
  expect(g.player.cold).toBeGreaterThan(0)
  const shut = parse(JSON.stringify(g))
  shut.props.find((b) => b.id === screen.id)!.open = false
  run(shut, 1)
  expect(shut.player.drying).toBe(0)
  expect(shut.player.cold).toBeGreaterThan(0)
  const resumed = parse(JSON.stringify(g))
  run(g, 1)
  run(resumed, 1)
  expect(resumed).toEqual(g)
  expect(g.player.wet).toBeCloseTo(90)
  expect(g.player.cold).toBe(0)
})

test.each([false, true])(
  '09　壁を壊して寝具に暖が届いた時だけ、消火で目が覚める（破損 %s）',
  (broken) => {
    const { g, h, screen } = partition('wall')
    if (broken) screen.hp = 0
    const bed: Prop = {
      ...g.spawn,
      id: 'mat',
      kind: 'bed',
      name: '寝具',
      w: 1,
      h: 1,
      hp: 30,
      items: [],
    }
    g.props.push(bed, { ...g.props[1]!, ...g.spawn, id: 'sleep-cover' })
    h.fuel = g.time + 1.6
    actions(g, bed)[0]!.start()
    expect(g.player.restFire).toBe(broken)
    const runAgain = parse(JSON.stringify(g))
    run(runAgain, 1)
    expect(runAgain.player.wet).toBeCloseTo(95 - (broken ? 60 : 20) / 4500, 8)
    run(runAgain, 1)
    expect(runAgain.player.rest).toBe(broken ? 0 : 4498)
    if (broken) expect(runAgain.notice).toContain('火が消えた')
  },
)

test('11B　炉の縁から2 mなら暖を取れる。手の届く範囲は変えない', () => {
  const { g, h } = kitchen()
  Object.assign(g.player, { wet: 95, cold: 20 })
  for (const b of g.props) b.x = g.player.x + 2 + b.w / 2
  choose(g, h, '焼き肉')
  expect(work(g)).toBeUndefined()
  run(g, 1)
  expect(g.player.drying).toBe(1)
  g.player.x -= 0.001
  run(g, 1)
  expect(g.player.drying).toBe(0)
})

test('09・23　旧記録で壁越しの火を頼りにした休息は、炉を消さず一度だけ中断する', () => {
  const { g, h } = partition('wall')
  g.props.push({ ...g.props[1]!, ...g.spawn, id: 'sleep-cover' })
  Object.assign(g.player, { rest: 90, restFire: true })
  const resumed = parse(JSON.stringify(g))
  run(resumed, 1)
  expect(resumed.player.rest).toBe(0)
  expect(resumed.player.restFire).toBeUndefined()
  expect(resumed.notice).toContain('炉の暖が届かなくなった')
  expect(resumed.props.find((p) => p.id === h.id)!.fuel).toBeGreaterThan(resumed.time)
  run(resumed, 1)
  expect(resumed.player.rest).toBe(0)
})
