import { test, expect } from 'vitest'
import { advanceBell, weightHeight } from '../src/game/bell'
import { advanceLife, actions } from '../src/game/life'
import { start, door, stairs } from './journey'
import { advanceItems, fill, recipes, transfer, work } from '../src/game/items'
import { pos, sound, type Game } from '../src/game/model'
import { valley518 } from './sharedValley'
import { reach } from '../src/ui/interact'
import { discover } from '../src/world/travel'
import { blocked, move, inside } from '../src/world/space'
import { parse } from '../src/save/check'
import { listen } from '../src/view/audio'

const valley = valley518()
function church() {
  return start(structuredClone(valley), 518, '工兵')
}
function place(g: Game, id: string) {
  const p = g.props.find((b) => b.id === id)
  if (!p) throw new Error(id + 'が見つからない')
  return p
}
function stand(g: Game, x: number, y: number, floor = 0) {
  const at = { x, y, floor }
  expect(blocked(g, at), JSON.stringify(at)).toBe(false)
  Object.assign(g.player, at)
}
function operate(g: Game, id: string, name: string) {
  const action = actions(g, place(g, id)).find((a) => a.name.includes(name))
  if (!action) throw new Error(id + 'で「' + name + '」を選べない')
  action.start()
} // 主人公は村外れにいる。離れた人に届く音は、錘と小鐘の順序とは別に扱う。
const struck = (g: Game) => g.noises.filter((n) => n.name !== '遠い鐘')
function runBell(g: Game, count: number) {
  for (let i = 0; i < count; i++) {
    g.tick++
    g.time = (Math.round(g.time * 5) + 4) / 5
    advanceBell(g)
  }
}

test('鎖が三度鳴り、錘の落下中に保存しても格子下の小鐘は遅れず一度だけ鳴る', () => {
  const g = church()
  const bell = place(g, 'D-bell')
  g.time = 18.75 * 3600 - 0.8
  runBell(g, 46)
  expect(weightHeight(g, bell)).toBeCloseTo(0.5)
  runBell(g, 80)
  expect(weightHeight(g, bell)).toBe(1)
  expect(g.noises.filter((n) => n.name === '鎖が軋む' && n.floor === 0)).toHaveLength(3)
  runBell(g, 1000)
  expect(g.time).toBe(19 * 3600)
  expect(struck(g).at(-2)?.name).toBe('前庭の鐘')
  runBell(g, 120)
  expect(weightHeight(g, bell)).toBeCloseTo(0.5)
  const copy = parse(JSON.stringify(g))
  runBell(g, 121)
  runBell(copy, 121)
  expect(copy.noises).toEqual(g.noises)
  const [front, top, underground, echo] = struck(copy).slice(-4)
  expect(front).toMatchObject({ name: '前庭の鐘', radius: 32, floor: 0 })
  expect(top).toMatchObject({ name: '頭上の鐘', radius: 28, floor: -1 })
  expect(underground).toMatchObject({ name: '格子の小鐘', floor: -1 })
  expect(echo).toMatchObject({ name: '格子下の小鐘', radius: 29, floor: 0 })
  expect(underground!.tick - front!.tick).toBe(240)
  expect(weightHeight(copy, place(copy, 'D-bell'))).toBe(0)
})

test('留め具を抜いて巻き上げを止め、手動で鳴らす。二十秒以内には重ねられない', () => {
  const g = church()
  stand(g, 585, 1498)
  g.time = 18.75 * 3600 - 0.8
  runBell(g, 2)
  expect(weightHeight(g, place(g, 'D-bell'))).toBeGreaterThan(0)
  operate(g, 'D-bell', '抜く')
  expect(weightHeight(g, place(g, 'D-bell'))).toBe(0)
  runBell(g, 1400)
  expect(g.noises.some((n) => n.name.includes('鐘'))).toBe(false)
  const loaded = parse(JSON.stringify(g))
  loaded.time = 18.75 * 3600 + 86400 - 0.8
  runBell(loaded, 1400)
  expect(loaded.noises).toEqual(g.noises)
  operate(loaded, 'D-bell', '鳴らす')
  runBell(loaded, 599)
  operate(loaded, 'D-bell', '鳴らす')
  expect(loaded.noises.filter((n) => n.name === '前庭の鐘')).toHaveLength(1)
  runBell(loaded, 1)
  operate(loaded, 'D-bell', '鳴らす')
  expect(loaded.noises.filter((n) => n.name === '前庭の鐘')).toHaveLength(2)
})

test('夕べの鐘は村外れの家まで届き、方向を字幕で示す。遠い鐘に死者は集まらない', () => {
  const g = church()
  expect(Math.hypot(g.spawn.x - 585, g.spawn.y - 1499)).toBeGreaterThan(60)
  g.time = 18.75 * 3600 - 0.8
  runBell(g, 1400)
  const far = g.noises.filter((n) => n.name === '遠い鐘')
  expect(far).toHaveLength(1)
  expect(far[0]).toMatchObject({ floor: 0, faint: true })
  expect(parse(JSON.stringify(g)).noises).toEqual(g.noises)
  g.tick = far[0]!.tick + 1
  expect(listen(g, 30, 0, 0)).toMatch(/・遠い鐘$/)
  // 鐘のそばでは前庭の鐘だけが聞こえ、地下へは届かない。
  for (const floor of [0, -1]) {
    const near = church()
    Object.assign(near.player, { x: 585, y: 1498, floor })
    near.time = 18.75 * 3600 - 0.8
    runBell(near, 1400)
    expect(near.noises.some((n) => n.name === '前庭の鐘')).toBe(true)
    expect(near.noises.some((n) => n.name === '遠い鐘')).toBe(false)
  }
})

test('格子は音だけを一度通す。階を移ると前の階の字幕を消す', () => {
  const g = church()
  stand(g, 585, 1498)
  sound(g, place(g, 'D-chime'), '戸を叩く', 9)
  expect(g.noises).toHaveLength(2)
  expect(g.noises[1]).toMatchObject({ name: '戸を叩く', floor: 0, radius: 6, x: 586, y: 1499 })
  expect(listen(g, 30, 0, 0)).toContain('戸を叩く')
  stand(g, 585, 1498, -1)
  expect(listen(g, 30, 0, 0)).toBe('')
  sound(g, place(g, 'D-chime'), '小さな足音', 2)
  sound(g, place(g, 'D-bar'), '横木', 6)
  expect(g.noises).toHaveLength(4)
})

test('鐘を壊しても、納骨堂から横木を外して裏庭へ戻れる', () => {
  const g = church()
  stand(g, 585, 1498)
  operate(g, 'D-bell', '吊り木')
  for (let i = 0; i < 120; i++) advanceItems(g, false)
  expect(place(g, 'D-bell').hp).toBe(0)
  expect(g.player.items.find((i) => i.item === 'axe')?.wear).toBe(49)
  stairs(g, place(g, 'D-tower'))
  expect(g.player.floor).toBe(-1)
  stand(g, 602, 1488, -1)
  operate(g, 'D-bar', '横木')
  const loaded = parse(JSON.stringify(g))
  stairs(loaded, place(loaded, 'D-yard-return'))
  expect(loaded.player.floor).toBe(0)
  expect(place(loaded, 'D-hatch').open).toBe(true)
  expect(blocked(loaded, { x: 603, y: 1489.5, floor: 0 })).toBe(false)
})

test('施療室の薬棚と水甕を使い、洗い場で布一枚を処理。裏木戸の横木は内側から', () => {
  const g = church()
  const shelf = g.props.find((b) => b.name === '薬棚' && b.house === place(g, 'D-basin').house)!
  stand(g, 600, 1497.5)
  for (const id of ['pot', 'cloth']) transfer(g, shelf.items.find((i) => i.item === id)!.id, shelf)
  stand(g, 604, 1503.5)
  fill(g, false)
  expect(g.player.items.find((i) => i.item === 'flask')?.water).toBe(4)
  operate(g, 'D-jug', '飲む')
  expect(g.player.water).toBe(90)
  stand(g, 605, 1497)
  const wash = recipes(g, place(g, 'D-basin')).find((r) => r.name.includes('清潔な布'))!
  wash.start()
  expect(work(g)?.left).toBe(240)
  for (let i = 0; i < 240; i++) advanceItems(g, false)
  expect(g.player.items.find((i) => i.item === 'flask')?.water).toBe(3)
  expect(g.player.items.find((i) => i.item === 'clean')?.count).toBe(2)
  expect(g.player.items.some((i) => i.item === 'pot')).toBe(true)
  const rear = g.props.find((b) => b.name === '裏木戸' && b.house === shelf.house)!
  stand(g, 602, 1494)
  expect(actions(g, rear).some((a) => a.name.includes('抜く'))).toBe(false)
  stand(g, 602, 1496)
  operate(g, rear.id, '横木を抜く')
  door(g, rear)
  expect(rear.open).toBe(true)
})

test('雨の回廊と樋。乾いた床で休み、軒下から落水位置を変える', () => {
  const g = church()
  stand(g, 595, 1500)
  g.weather = '雨'
  g.player.wet = 50
  advanceLife(g, false, false)
  expect(g.player.wet).toBeLessThan(50)
  stand(g, 590, 1507)
  const prior = g.noises.map((n) => ({ ...n }))
  operate(g, 'D-gutter', '鎖')
  // 教会と町では同じ tick に落ちる。列の末尾は町のままで、鎖を引いた一滴だけが移る。
  expect(g.noises.filter((n) => n.floor === 0 && n.y === 1506.5 && n.name === '落水')).toEqual([
    { name: '落水', x: 593, y: 1506.5, radius: 12, tick: g.tick, floor: 0 },
  ])
  expect(g.noises.filter((n) => n.y !== 1506.5)).toEqual(prior.filter((n) => n.y !== 1506.5))
  g.weather = '晴れ'
  const heard = structuredClone(g.noises)
  operate(g, 'D-gutter', '戻す')
  expect(g.noises).toEqual(heard)
})

test('前庭の綱と屋内の把手で同じ鐘を鳴らし、留め具と吊り木は屋内だけで扱う', () => {
  const g = church()
  const cord = place(g, 'D-cord')
  const bell = place(g, 'D-bell')
  expect(inside(g, bell)?.name).toBe('教会')
  expect(inside(g, cord)).toBeUndefined()
  expect(cord.to).toEqual(pos(bell))
  stand(g, 588, 1508)
  move(g, g.player, -3.7, -0.4)
  expect(g.player.x).toBeCloseTo(584.3)
  expect(g.player.y).toBeCloseTo(1507.6)
  expect(reach(g)[0]).toBe(cord)
  discover(g)
  expect(g.discoveries).toContain(cord.id)
  for (const b of ['D-bell', 'D-grille', 'D-chime', 'D-tower'])
    expect(g.discoveries).not.toContain(b)
  const pull = actions(g, cord)
  expect(pull.map((a) => a.name)).toEqual(['引き綱を引いて鐘を鳴らす'])
  stand(g, 584.3, 1505.5)
  expect(reach(g)).not.toContain(cord)
  pull[0]!.start()
  expect(g.noises).toHaveLength(0)
  stand(g, 584.3, 1507.6)
  pull[0]!.start()
  expect(g.noises).toMatchObject([
    { ...pos(bell), name: '前庭の鐘', radius: 32 },
    { ...pos(place(g, 'D-chime')), name: '頭上の鐘', radius: 28 },
  ])
  expect(cord.ready).toBeUndefined()
  expect(place(g, 'D-chime').ready).toBeUndefined()
  const loaded = parse(JSON.stringify(g))
  stand(loaded, 585, 1498)
  runBell(loaded, 599)
  operate(loaded, 'D-bell', '鳴らす')
  expect(loaded.notice).toContain('まだ鐘が揺れている')
  runBell(loaded, 1)
  operate(loaded, 'D-bell', '鳴らす')
  expect(loaded.noises.filter((n) => n.name === '前庭の鐘')).toHaveLength(2)
  operate(loaded, 'D-bell', '抜く')
  stand(loaded, 584.3, 1507.6)
  operate(loaded, 'D-cord', '鳴らす')
  expect(loaded.notice).toContain('まだ鐘が揺れている')
  runBell(loaded, 600)
  operate(loaded, 'D-cord', '鳴らす')
  expect(loaded.noises.filter((n) => n.name === '前庭の鐘')).toHaveLength(3)
  stand(loaded, 585, 1498)
  operate(loaded, 'D-bell', '吊り木')
  for (let i = 0; i < 120; i++) advanceItems(loaded, false)
  const broken = parse(JSON.stringify(loaded))
  stand(broken, 584.3, 1507.6)
  expect(actions(broken, place(broken, 'D-cord')).map((a) => a.name)).toEqual([
    '吊り木が折れ、綱はたるんでいる',
  ])
})
