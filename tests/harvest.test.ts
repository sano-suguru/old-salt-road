import { expect, test } from 'vitest'
import { actions, harvestHint } from '../src/game/life'
import { start } from './journey'
import { at } from '../src/world/terrain'
import { advanceItems, recipes, transfer, use, work } from '../src/game/items'
import { parse } from '../src/save/check'
import type { Prop } from '../src/game/model'
import { blocked } from '../src/world/space'
import { choices, reach, subjects } from '../src/ui/interact'
import { valley518 } from './sharedValley'

test('次に採れる頃合いを示す。日をまたいで一覧を押しても二重に採らない', () => {
  const g = start(valley518(), 518, '従士')
  const tree = g.props.find((p) => p.id === 'D-town-9')!
  Object.assign(g.player, at(tree.x + 1.1, tree.y))
  g.time = 86400 - 30
  expect(harvestHint(g, tree)).toBeUndefined()
  actions(g, tree)[0]!.start()
  const note = actions(g, tree)[0]!
  expect(note.name).toBe('リンゴの木　次に採れるのは数日先')
  g.time += 61
  note.start()
  expect(harvestHint(g, tree)).toBe('リンゴの木　次に採れるのは数日先')
  g.time += 24 * 3600
  expect(harvestHint(g, tree)).toBe('リンゴの木　次に採れるのは明日')
  g.time += 24 * 3600
  expect(harvestHint(g, tree)).toBe('リンゴの木　次に採れるのは今日のうち')
  expect(g.player.items.find((s) => s.item === 'apple')?.count).toBe(1)
  g.time = tree.ready! - 0.01
  expect(harvestHint(g, tree)).toBe('リンゴの木　次に採れるのはもうすぐ')
  g.time = tree.ready!
  expect(harvestHint(g, tree)).toBeUndefined()
  note.start()
  expect(g.notice).toContain('もう一度調べよう')
  expect(g.player.items.find((s) => s.item === 'apple')?.count).toBe(1)
  expect(actions(g, tree)[0]!.name).toBe('リンゴを採る')
})

test('同名の石だけに画面基準の向きを付け、回しても対象の順番は変えない', () => {
  const g = start(valley518(), 518, '従士')
  const stone = g.props.find((p) => p.kind === 'rock')!
  const well = g.props.find((p) => p.name === '湧水')!
  const place = (x: number, y: number) => ({ ...stone, x: g.player.x + x, y: g.player.y + y })
  const list = [well, place(1, 0), place(0, -1), place(0, 0)]
  expect(subjects(g, list.slice(0, 2), 30)).toEqual(['湧水', '石'])
  expect(subjects(g, list, 30)).toEqual(['湧水', '石　右', '石　右奥', '石　足元'])
  expect(subjects(g, list, 120)).toEqual(['湧水', '石　左手前', '石　右', '石　足元'])
  expect(subjects(g, list, 210)).toEqual(['湧水', '石　左', '石　左手前', '石　足元'])
  expect(subjects(g, list, 300)).toEqual(['湧水', '石　右奥', '石　左', '石　足元'])
})

test('種518の穂を播き、水車を修理し、二作続けて同じ炉でパンを焼く', () => {
  const g = start(valley518(), 518, '工兵')
  const p = g.player
  const count = (name: string) => p.items.reduce((n, s) => n + (s.item === name ? s.count : 0), 0)
  const field = g.props.find((b) => b.id === 'D-lane-field0')!
  const grain = g.props.find((b) => b.kind === 'grain' && b.id.startsWith('D-'))!
  const wheel = g.props.find((b) => b.name === '水車')!
  const fire = g.props.find((b) => b.kind === 'hearth' && b.house === 'D-h0')!
  const well = g.props.find((b) => b.kind === 'well' && b.id.startsWith('D-'))!
  // 移動と成長待ちは省く。歩けて実際に一覧に出る側から、初期支給品と現地の資源だけを使う。
  function visit(b: Prop) {
    for (let i = 0; i < 8; i++) {
      Object.assign(p, {
        x: b.x + 1.25 * Math.cos((i * Math.PI) / 4),
        y: b.y + 1.25 * Math.sin((i * Math.PI) / 4),
      })
      if (!blocked(g, p) && reach(g).includes(b)) return
    }
    throw Error('手が届かない ' + b.id)
  }
  function act(b: Prop, title: string) {
    expect(reach(g).includes(b), b.id).toBe(true)
    const o = choices(g, b, () => {}).find((action) => action.name.includes(title))
    expect(o, title).toBeDefined()
    o!.start()
  }
  function finish(ticks: number) {
    expect(work(g)?.left, g.notice).toBe(ticks)
    for (let i = 0; i < ticks; i++) {
      ++g.tick
      const end = Math.round(g.time * 5 + 4) / 5
      advanceItems(g, false, end)
      g.time = end
    }
  }
  for (const [index, product] of ['板×1　材料 戸板', '薪×2　材料 戸板'].entries()) {
    const door = g.props.find(
      (b) =>
        b.kind === 'door' &&
        b.house?.startsWith('D-') &&
        b.house !== 'D-h0' &&
        b.name === '板戸' &&
        !b.barred &&
        b.hp > 0,
    )!
    visit(door)
    act(door, '戸を外す')
    finish(120)
    if (!index) transfer(g, 'start-axe', null)
    recipes(g)
      .find((o) => o.name.startsWith(product))!
      .start()
    finish(120)
    if (!index) {
      expect(count('plank')).toBe(1)
      visit(wheel)
      act(wheel, '水車を直す')
      finish(240)
      expect(wheel.stage).toBe(1)
      expect(count('plank')).toBe(0)
      expect(count('nail')).toBe(2)
    }
  }
  visit(grain)
  actions(g, grain)[0]!.start()
  expect(count('grain')).toBe(1)
  for (let i = 0; i < 2; i++) {
    visit(well)
    act(well, '革袋に水をくむ')
    visit(field)
    act(field, '播く')
    act(field, '水をやる')
    expect(field.ready).toBe(g.time + 172800)
    g.tick += 216000
    g.time = field.ready!
    advanceItems(g, false)
    act(field, '収穫')
    expect(count('grain')).toBe(i + 4)
    visit(wheel)
    act(wheel, '粉2')
    expect(wheel.ready).toBe(g.time + 600)
    g.tick += 750
    g.time = wheel.ready!
    act(wheel, '取り出す')
    const flour = g.props.at(-1)!
    transfer(g, flour.items[0]!.id, flour)
    expect(count('flour'), g.notice).toBe(2)
    visit(fire)
    act(fire, '火を起こす')
    finish(120)
    for (let j = 0; j < 2; j++) {
      const food = count('bread')
      act(fire, 'パン×1')
      finish(240)
      expect(count('bread'), g.notice).toBe(food + 1)
      p.food = 50
      use(g, p.items.find((s) => s.item === 'bread')!.id)
      expect(p.food).toBe(75)
    }
    expect(count('flour')).toBe(0)
    expect(count('wood')).toBe(1 - i)
  }
  expect(parse(JSON.stringify(g)).player.items).toEqual(p.items)
})
