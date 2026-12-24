import { contacts } from '../src/game/contacts'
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
import { torchState } from '../src/ui/torch'
import { feet, figure } from '../src/view/figures'
import { goods, Loads } from '../src/view/goods'
import { Paint } from '../src/view/paint'
import { picture } from './parts'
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
  // 言葉の段階と、点いている残りの分の両方を調べる。
  return [torchState(s, g.time), Math.max(0, Math.ceil(((s.litUntil ?? 0) - g.time) / 60))]
}

test('点灯から1時間。保存しても残り時間と登録した現物を維持し、別の一本を勝手に使わない', () => {
  const g = night()
  expect(state(g, 'pine')).toEqual(['乾いている', 0])
  expect(state(g, 'cedar')).toEqual(['燃えている', 60])
  g.time += 59.2
  expect(state(g, 'cedar')).toEqual(['燃えている', 60])
  const resumed = parse(JSON.stringify(g))
  resumed.time += 0.8
  expect(state(resumed, 'cedar')).toEqual(['燃えている', 59])
  resumed.time += 3539.2
  advanceItems(resumed, false)
  expect(state(resumed, 'cedar')).toEqual(['消えかけ', 1])
  resumed.time += 0.8
  advanceItems(resumed, false)
  expect(state(resumed, 'cedar')).toEqual(['燃えさし', 0])
  useQuick(resumed, 0)
  expect(resumed.notice).toBe('新しい松明が要る')
  expect(state(resumed, 'pine')).toEqual(['乾いている', 0])
  registerQuick(resumed, 0, 'pine')
  useQuick(resumed, 0)
  expect(state(resumed, 'pine')).toEqual(['燃えている', 60])
})

for (const how of ['雨', '外す', '消す', '収納', '死亡'])
  test(how + 'で消えた松明を再読込し、新品と同時に手元へ戻す', () => {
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
      const bag = resumed.props.find((b) => b.name === '遺された荷')!
      expect(subject(bag)).toBe('遺された荷')
      respawn(resumed, '工兵')
      transfer(resumed, 'pine', bag)
      transfer(resumed, 'cedar', bag)
    }
    if (how === '収納') transfer(resumed, 'cedar', resumed.props[0]!)
    expect(state(resumed, 'pine')).toEqual(['乾いている', 0])
    expect(state(resumed, 'cedar')).toEqual(['燃えさし', 0])
    useQuick(resumed, 0)
    expect(resumed.notice).toBe('新しい松明が要る')
  })

test('手に持った先端と床の二本。使った方の灰を区別し、点灯中の一本だけに光源を置く', () => {
  const g = night()
  const p = new Paint()
  const start = () => p.start({ ...g.player, angle: 30, k: 24, low: false, alpha: 0 }, 0)
  const image = () => picture(p)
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
    expect(subject(bag)).toContain(id === 'pine' ? '乾いている' : '燃えさし')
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

test.each([0, 1, 2, 3])(
  '方位 %i で屋根の下の松明を点火し、ロード後に手を雨に出した場合だけ消火する',
  (turn) => {
    const g = savedVillage()
    const p = g.player
    const angle = (turn * Math.PI) / 2
    const x = Math.sin(angle)
    const y = -Math.cos(angle)
    // 足元は屋根の外10 cm。左手は軒の下、右手は雨の中に出ている。
    g.props = [
      {
        ...g.props[0]!,
        id: 'roof',
        kind: 'roof',
        name: '屋根',
        items: [],
        x: p.x + x * 0.6,
        y: p.y + y * 0.6,
      },
    ]
    p.angle = angle
    p.crouch = turn % 2 === 1
    g.weather = '雨'
    p.items.push(stack('pine', 'torch'))
    registerQuick(g, 0, 'pine')
    useQuick(g, 0)
    expect(state(g, 'pine')).toEqual(['燃えている', 60])
    expect(p.items.find((s) => s.slot === 'hand')?.item).toBe('sword')
    expect(p.items.find((s) => s.slot === 'back')?.item).toBe('shield')
    const loaded = parse(JSON.stringify(g))
    const q = loaded.player
    const aim = { ...q, x: q.x - y, y: q.y + x }
    const idle = { x: 0, y: 0, guard: false, run: false, attack: false, push: false }
    step(loaded, { ...idle, aim })
    expect(q.wet).toBeGreaterThan(0)
    expect(state(loaded, 'pine')).toEqual(['燃えている', 60])
    expect(contacts(loaded)).toHaveLength(0)
    const paint = new Paint()
    const draw = () => {
      paint.start({ ...q, k: 24, angle: 30, low: false, alpha: 0 }, loaded.tick / 30)
      figure(paint, loaded, q, false)
    }
    draw()
    const at = feet(paint, q.x, q.y)
    expect(paint.used).toBe(1)
    expect(paint.lamps[0]).toBeCloseTo(at.x - y * 0.23 + x * 0.34, 3)
    expect(paint.lamps[1]).toBeCloseTo(at.y + x * 0.23 + y * 0.34, 3)
    const z = paint.lamps[2]!
    expect(z).toBeCloseTo(q.crouch ? 1.206 : 1.525)
    // 足はそのまま、向きを反転して左手も雨の中へ。
    step(loaded, { ...idle, aim: { ...q, x: q.x + y, y: q.y - x } })
    expect(state(loaded, 'pine')).toEqual(['燃えさし', 0])
    const [smoke] = contacts(loaded)
    expect(smoke?.material).toBe('smoke')
    expect(smoke?.x).toBeCloseTo(q.x + y * 0.23 - x * 0.34)
    expect(smoke?.y).toBeCloseTo(q.y - x * 0.23 - y * 0.34)
    expect(smoke?.z).toBeCloseTo(z)
    draw()
    expect(paint.used).toBe(0)
    step(loaded, { ...idle, aim })
    expect(contacts(loaded)).toHaveLength(1)
    expect(state(parse(JSON.stringify(loaded)), 'pine')).toEqual(['燃えさし', 0])
  },
)

test('雨に突き出した芯は点火できず、新品のまま盾も外さない', () => {
  const g = savedVillage()
  const p = g.player
  g.props = [{ ...g.props[0]!, id: 'roof', kind: 'roof', name: '屋根', items: [], y: p.y + 0.4 }]
  p.items.push(stack('pine', 'torch'))
  g.weather = '雨'
  use(g, 'pine')
  expect(state(g, 'pine')).toEqual(['乾いている', 0])
  expect(p.items.find((s) => s.slot === 'off')?.item).toBe('shield')
  expect(g.notice).toContain('雨')
  g.weather = '晴れ'
  use(g, 'pine')
  expect(state(g, 'pine')).toEqual(['燃えている', 60])
  g.weather = '雨'
  advanceItems(g, false)
  expect(state(g, 'pine')).toEqual(['燃えさし', 0])
  expect(contacts(g)).toHaveLength(1)
})
