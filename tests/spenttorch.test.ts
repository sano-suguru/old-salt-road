import { test, expect } from 'vitest'
import {
  advanceItems,
  equip,
  registerQuick,
  stack,
  transfer,
  use,
  useQuick,
} from '../src/game/items'
import type { Game } from '../src/game/model'
import { respawn, step } from '../src/game/simulation'
import { parse } from '../src/save/check'
import { subject } from '../src/ui/interact'
import { torchMinutes, torchState } from '../src/ui/torch'
import { figure } from '../src/view/figures'
import { goods, Loads } from '../src/view/goods'
import { Paint } from '../src/view/paint'
import { savedVillage } from './saveFixture'

function night() {
  const g = savedVillage()
  g.player.items.push(stack('pine', 'torch'), stack('cedar', 'torch'))
  g.quick = ['flask', 'bread', 'clean', 'bandage']
  registerQuick(g, 0, 'cedar')
  g.time = 22 * 3600 + 43.2
  useQuick(g, 0)
  return g
}

function state(g: Game, id: string) {
  const s = g.player.items.find((item) => item.id === id)!
  expect(s, g.notice).toBeDefined()
  return [torchState(s, g.time), torchMinutes(s, g.time)]
}

test('24補　点灯から1時間。保存しても残り時間と登録した現物を維持し、別の一本を勝手に使わない', () => {
  const g = night()
  expect(state(g, 'pine')).toEqual(['新品', 0])
  expect(state(g, 'cedar')).toEqual(['点灯中', 60])
  g.time += 59.2
  expect(state(g, 'cedar')).toEqual(['点灯中', 60])
  const resumed = parse(JSON.stringify(g))
  resumed.time += 0.8
  expect(state(resumed, 'cedar')).toEqual(['点灯中', 59])
  resumed.time += 3539.2
  advanceItems(resumed, false)
  expect(state(resumed, 'cedar')).toEqual(['点灯中', 1])
  resumed.time += 0.8
  advanceItems(resumed, false)
  expect(state(resumed, 'cedar')).toEqual(['使用済み', 0])
  useQuick(resumed, 0)
  expect(resumed.notice).toBe('新しい松明が要る')
  expect(state(resumed, 'pine')).toEqual(['新品', 0])
  registerQuick(resumed, 0, 'pine')
  useQuick(resumed, 0)
  expect(state(resumed, 'pine')).toEqual(['点灯中', 60])
})

for (const how of ['雨', '外す', '消す', '収納', '死亡'])
  test('24補 ' + how + 'で消えた松明を再読込し、新品と同時に手元へ戻す', () => {
    const g = night()
    if (how === '雨') {
      g.weather = '雨'
      advanceItems(g, false)
    }
    if (how === '外す') equip(g, 'cedar')
    if (how === '消す') use(g, 'cedar')
    if (how === '収納') transfer(g, 'cedar', g.props[0]!)
    if (how === '死亡') {
      // 試験用の棚が再出発地点に重なっているので、ここでは屋外で死亡する。
      g.props = []
      Object.assign(g.player, { hp: 1, bleeding: true, bleedTicks: 89 })
      step(g, { aim: g.spawn, x: 0, y: 0, run: false, push: false, attack: false, guard: false })
      expect(g.player.hp).toBe(0)
    }
    const resumed = parse(JSON.stringify(g))
    if (how === '死亡') {
      const bag = resumed.props.find((b) => b.name === '死亡袋')!
      expect(subject(bag)).toBe('死亡袋')
      respawn(resumed, '工兵')
      transfer(resumed, 'pine', bag)
      transfer(resumed, 'cedar', bag)
    }
    if (how === '収納') transfer(resumed, 'cedar', resumed.props[0]!)
    expect(state(resumed, 'pine')).toEqual(['新品', 0])
    expect(state(resumed, 'cedar')).toEqual(['使用済み', 0])
    useQuick(resumed, 0)
    expect(resumed.notice).toBe('新しい松明が要る')
  })

test('24補　手に持った先端と床の二本。使った方の灰を区別し、点灯中の一本だけに光源を置く', () => {
  const g = night()
  const p = new Paint()
  const start = () => p.start({ ...g.player, angle: 30, k: 16, low: false, alpha: 0 }, 0)
  const image = () => p.data.slice(0, p.count * 28)
  function hand() {
    start()
    figure(p, g, g.player, false)
    return image()
  }
  hand()
  expect(p.used).toBe(1)
  useQuick(g, 0)
  const dark = hand()
  expect(p.used).toBe(0)
  equip(g, 'pine')
  expect(hand()).not.toEqual(dark)
  expect(p.used).toBe(0)
  const loads = new Loads()
  const floor = ['cedar', 'pine'].map((id) => {
    transfer(g, id, null)
    const bag = g.props.at(-1)!
    expect(subject(bag)).toContain(id === 'pine' ? '新品' : '使用済み')
    start()
    expect(goods(p, bag)).toBe(true)
    loads.add(bag)
    return image()
  })
  expect(floor[0]).not.toEqual(floor[1])
  start()
  loads.draw(p)
  expect(image().length).toBeGreaterThan(Math.max(...floor.map((f) => f.length)))
})
