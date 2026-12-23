import { expect, test } from 'vitest'
import { centre } from '../src/world/terrain'
import { distantObject, hunted, lull, objects, place, scene } from '../src/view/ambience'
import { savedVillage } from './saveFixture'

const night = 22 * 3600
// 止んでいる区切りを避け、通常の環境音で比べる。
function village(time = 13 * 3600) {
  const g = savedVillage()
  g.time = time
  while (lull(g)) g.tick += 1500
  return g
}
const sum = (mix: object) => Object.values(mix).reduce((a: number, b: number) => a + b, 0)

test('場所で主な環境音を替え、地下と屋内では外の風を引く', () => {
  const g = village()
  expect(place(g)).toBe('town')
  expect(place({ ...g, player: { ...g.player, floor: -1 } })).toBe('under')
  expect(place({ ...g, player: { ...g.player, ...centre('A') } })).toBe('wood')
  expect(place({ ...g, player: { ...g.player, ...centre('F') } })).toBe('marsh')
  expect(place({ ...g, player: { ...g.player, ...centre('B') } })).toBe('open')
  const at = (where: Parameters<typeof scene>[1]) => scene(g, where, where === 'inside', false)
  expect(at('wood').windWood).toBeGreaterThan(at('open').windWood)
  expect(at('town').windTown).toBeGreaterThan(at('inside').windTown * 3)
  expect(at('marsh').marsh).toBeGreaterThan(0)
  expect(at('inside').room).toBeGreaterThan(0)
  expect(at('under').cave).toBeGreaterThan(0)
  expect(at('under').windOpen + at('under').windTown + at('under').fire).toBe(0)
})

test('鐘の後は風が止んで不協和音だけが残り、夜明けには消える', () => {
  const day = scene(village(), 'town', false, false)
  const dark = scene(village(night), 'town', false, false)
  const still = village(19 * 3600 + 60)
  still.tolled = 19 * 3600
  const hush = scene(still, 'town', false, false)
  expect(hush.windTown).toBeLessThan(day.windTown / 3)
  expect(hush.dread).toBeGreaterThan(dark.dread * 1.5)
  expect(dark.dread).toBeGreaterThan(day.dread * 2)
  const morning = scene(village(6 * 3600), 'town', false, false)
  expect(morning.dread + morning.strain).toBe(0)
  // 風まで止む区切りが、時々ある。
  const quiet = village(night)
  while (!lull(quiet)) quiet.tick += 1500
  expect(sum(scene(quiet, 'town', false, false))).toBeLessThan(sum(dark) * 0.65)
})

test('追われている間だけ緊張の層を足し、雨は屋根と地下で遮る', () => {
  const g = village(night)
  const at = { ...g.player, x: g.player.x + 8 }
  g.actors = [
    {
      x: at.x,
      y: at.y,
      floor: 0,
      home: at,
      hp: 60,
      items: [],
      angle: 0,
      id: 'a1',
      name: '歩く死者',
    },
  ]
  expect(hunted(g)).toBe(false)
  g.actors[0]!.combat = { quarry: g.player.id }
  expect(hunted(g)).toBe(true)
  g.actors[0]!.floor = -1
  expect(hunted(g)).toBe(false)
  expect(scene(g, 'town', false, false).pulse).toBe(0)
  expect(scene(g, 'town', false, true).pulse).toBeGreaterThan(0)
  g.weather = '雨'
  expect(scene(g, 'town', false, false).rain).toBeGreaterThan(0)
  expect(scene(g, 'town', true, false).rain).toBe(0)
  expect(scene(g, 'town', true, false).roof).toBeGreaterThan(0)
  const deep = scene(g, 'under', true, false)
  expect(deep.rain + deep.roof).toBe(0)
})

test('遠くの物音は間を空けて鳴り、同じ時刻なら同じで、状態を変えない', () => {
  const g = village()
  const before = JSON.stringify(g)
  const heard: string[] = []
  const turns: number[] = []
  for (let tick = g.tick + 1; tick < g.tick + 9000; tick++) {
    const event = distantObject({ ...g, tick }, 'town', false, tick - 1)
    if (!event) continue
    expect(distantObject({ ...g, tick }, 'town', false, tick - 1)).toEqual(event)
    expect(Math.abs(event.pan)).toBeLessThan(1)
    heard.push(event.sound[0])
    turns.push(tick)
  }
  // 8倍速の休息では、同じ区切りを越えても鳴らさない。
  for (const tick of turns)
    expect(distantObject({ ...g, tick }, 'town', false, tick - 32)).toBe(undefined)
  expect(JSON.stringify(g)).toBe(before)
  // 五分で8回以上、30回以下。間隔は十秒より短くならない。
  expect(heard.length).toBeGreaterThanOrEqual(8)
  expect(heard.length).toBeLessThanOrEqual(30)
  expect(Math.min(...turns.slice(1).map((t, i) => t - turns[i]!))).toBeGreaterThanOrEqual(300)
  expect(new Set(heard).size).toBeGreaterThan(2)
  for (const sounds of Object.values(objects)) expect(sounds.length).toBeGreaterThan(2)
})
