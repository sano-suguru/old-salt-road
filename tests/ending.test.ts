import { expect, test } from 'vitest'
import { valley518 } from './sharedValley'
import { step } from './journey'
import * as simulation from '../src/game/simulation'
import { choices, reach } from '../src/ui/interact'
import { epilogue, undecided } from '../src/game/ending'
import { letters } from '../src/world/notes'
import { capacity, kit, slots } from '../src/game/catalog'
import { knows } from '../src/game/folk'
import { distance, pos, type Game, type Job } from '../src/game/model'
import { parse } from '../src/save/check'
import { stand } from './stroll'

const land = valley518()
const scene = () => simulation.start(structuredClone(land), 518, '従士')
function wait(g: Game, n: number) {
  for (let i = 0; i < n; i++)
    step(g, { x: 0, y: 0, run: false, attack: false, push: false, guard: false, aim: g.player })
}
const prop = (g: Game, id: string) => g.props.find((b) => b.id === id)!
function visit(g: Game, id: string) {
  const b = prop(g, id)
  Object.assign(g.player, stand(g, b))
  expect(reach(g)).toContain(b)
  return () => choices(g, b, () => {})
}
// 敵の来ない場所で、選択の効果だけを調べる。
function reached() {
  const g = scene()
  g.actors = g.actors.filter((a) => a.hp <= 0 || a.name === 'リーゼ')
  const menu = visit(g, 'under-D-n0')
  expect(menu().some((o) => o.name.includes('最後の蜜蝋'))).toBe(false)
  menu()
    .find((o) => o.name === '調べる')!
    .start()
  expect(knows(g, 'furnace')).toBe(true)
  return { g, menu }
}

test('最後の蜜蝋は最初の弔い人だけが持ち、袋の枠を使わず、倒れると遺体の側に残る', () => {
  for (const job of ['従士', '弓兵', '工兵', '修道騎士'] as Job[]) {
    expect(kit(job).filter((s) => s.item === 'wax')).toHaveLength(1)
    expect(slots(kit(job))).toBeLessThanOrEqual(capacity(kit(job)))
    expect(kit(job, true).some((s) => s.item === 'wax')).toBe(false)
  }
  const g = scene()
  g.actors = []
  g.player.hp = 0.01
  g.player.bleeding = true
  g.player.items = g.player.items.filter((s) => s.item !== 'clean')
  wait(g, 200)
  expect(g.player.hp).toBe(0)
  const bag = g.props.find((b) => b.name === '遺された荷')!
  expect(bag.items.some((s) => s.item === 'wax')).toBe(true)
  simulation.respawn(g, '弓兵')
  expect(g.player.items.some((s) => s.item === 'wax')).toBe(false)
})

test('炉を確かめる前は選べず、炉にともすと煙が止まり、同じ世界の生活が続く', () => {
  const { g, menu } = reached()
  expect(undecided(g)).toBe(true)
  const props = g.props.length
  menu()
    .find((o) => o.name.includes('炉の中の者たち'))!
    .start()
  wait(g, 241)
  expect(g.ending).toEqual({ choice: 'furnace' })
  expect(g.player.items.some((s) => s.item === 'wax')).toBe(false)
  expect(prop(g, 'under-D-heart').stage).toBe(1)
  expect(menu().some((o) => o.name.includes('最後の蜜蝋'))).toBe(false)
  const again = parse(JSON.stringify(g))
  const time = again.time
  wait(again, 30)
  expect(again.time).toBeGreaterThan(time)
  expect(again.props).toHaveLength(props)
  expect(knows(again, 'end-furnace')).toBe(true)
})

test('名前の残る遺体を見送ると起き上がらず、自分にともすと次の遺体は歩き出さない', () => {
  const { g } = reached()
  const mother = g.actors.find((a) => a.was === 'ティルの母')!
  Object.assign(g.player, pos(mother), { x: mother.x + 0.8 })
  choices(g, mother, () => {})
    .find((o) => o.name.startsWith('最後の蜜蝋で見送る'))!
    .start()
  wait(g, 241)
  expect(g.ending).toMatchObject({ choice: 'person', name: 'ティルの母' })
  expect(mother.laid).toBe('candle')
  // 結末の文章のとおり、灯は揺れずに一時間ともる。
  Object.assign(g.player, { x: mother.x + 0.4, y: mother.y })
  g.weather = '雨'
  wait(g, 60)
  expect(mother.vigil).toBeGreaterThan(g.time)

  const other = reached().g
  const bed = visit(other, 'under-D-n2')
  bed()
    .find((o) => o.name.includes('自分にともす'))!
    .start()
  wait(other, 241)
  expect(other.ending).toMatchObject({ choice: 'self' })
  other.player.hp = 0.01
  other.player.bleeding = true
  wait(other, 200)
  expect(other.actors.find((a) => a.name === '弔い人')).toMatchObject({ laid: 'candle', hp: 0 })
  simulation.respawn(other, '弓兵')
  expect(other.player.sealed).toBeUndefined()
})

test('結末の文章は選択ごとに異なり、煙の正体を言い切らない', () => {
  const pages = [
    epilogue({ choice: 'furnace' }),
    epilogue({ choice: 'person', name: 'リーゼ' }),
    epilogue({ choice: 'person', name: '納骨堂の巨人' }),
    epilogue({ choice: 'self' }),
  ].map((lines) => lines.join(''))
  expect(new Set(pages).size).toBe(4)
  for (const text of pages) expect(text).not.toMatch(/真相|正体|黒幕|蝋燭を作/)
})

test('エルゼの書き置きは九通。道沿いから地下まで読めて、読んだ順に関係なく記録に残る', () => {
  const g = scene()
  const ids = Object.keys(letters)
  expect(ids).toHaveLength(9)
  for (const id of ids) {
    const read = visit(g, id)()[0]!
    expect(read.name).toBe('読む')
    read.start()
    expect(g.notice).toBe(letters[id]![1])
    expect(knows(g, id)).toBe(true)
  }
  const last = prop(g, 'else-9')
  expect(distance(last, prop(g, 'under-D-n2'))).toBeLessThan(4)
  expect(letters['else-9']![1]).toMatch(/私は」$/)
})
