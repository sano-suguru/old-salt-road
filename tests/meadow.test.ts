import { stack } from '../src/game/catalog'
import { equip } from '../src/game/inventory'
import { expect, test } from 'vitest'
import { distance, pos, type Game } from '../src/game/model'
import { start, step } from '../src/game/simulation'
import { preview } from '../src/game/build'
import { fleeHare, thicket } from '../src/game/hare'
import { actions } from '../src/game/life'
import { advanceVillage } from '../src/game/village'
import { parse } from '../src/save/check'
import { reach } from '../src/ui/interact'
import { inspect, signName } from '../src/ui/clues'
import { blocked, nearby } from '../src/world/space'
import { at } from '../src/world/terrain'
import { projection } from '../src/view/projection'
import { meadow } from '../src/world/meadow'
import { generate } from '../src/world/land'
import { valley518 } from './valleyFixture'

test('村の四つの巣で八方向から8 mに近づくと、幹を避け下草まで逃げる', () => {
  const g = start(valley518(), 518, '弓兵')
  const rabbits = g.actors.filter((a) => a.id.startsWith('D-hare'))
  expect(rabbits).toHaveLength(4)
  for (const hare of rabbits) {
    const nest = nearby(g, hare, 0).find((b) => b.name === '兎の巣')!
    expect(distance(hare.home, nest)).toBe(0)
    const trees = nearby(g, hare, 12).filter((b) => b.kind === 'tree')
    expect(trees.length).toBeGreaterThanOrEqual(3)
    for (const tree of trees.filter((t) => t.id.startsWith('D-copse-'))) {
      const target = thicket(tree)
      for (const angle of [30, 120, 210, 300]) {
        const screen = projection(angle, 16).project(target.x - tree.x, target.y - tree.y, 0)
        expect(Math.abs(screen.x)).toBeGreaterThan(8)
      }
    }
    for (let side = 0; side < 8; side++) {
      const a = structuredClone(hare)
      const angle = (side * Math.PI) / 4
      Object.assign(g.player, at(a.x + Math.cos(angle) * 8.01, a.y + Math.sin(angle) * 8.01))
      fleeHare(g, a, distance(g.player, a))
      expect(a.moving).toBe(false)
      Object.assign(g.player, at(a.x + Math.cos(angle) * 8, a.y + Math.sin(angle) * 8))
      fleeHare(g, a, 8)
      expect(a.target).toBeDefined()
      for (g.tick = 1; g.tick <= 70; g.tick++) {
        fleeHare(g, a, distance(g.player, a))
        if (blocked(g, a, 0.16)) throw Error(a.id + 'が幹を通過')
      }
      expect(a.moving).toBe(false)
      expect(
        trees.some((t) => distance(a, thicket(t)) < 0.125),
        a.id + ' ' + side,
      ).toBe(true)
    }
  }
})

const rabbit = (g: Game) => g.actors.find((a) => a.id === 'D-hare1')!

test('巣で仕留め、歩いて近づくと獲物と巣の両方を調べられる', () => {
  const g = start(valley518(), 518, '弓兵')
  const a = rabbit(g)
  const aim = pos(a.home)
  Object.assign(g.player, at(aim.x - 8.5, aim.y))
  const still = { x: 0, y: 0, run: false, attack: false, guard: false, push: false, aim }
  for (let tick = 0; tick < 32; tick++)
    step(g, { ...still, guard: tick <= 17, attack: tick === 17 })
  expect(a.hp).toBe(0)
  expect(distance(a, aim)).toBe(0)
  expect(g.player.items.find((i) => i.item === 'arrow')?.count).toBe(5)
  for (let i = 0; i < 105; i++) step(g, { ...still, x: 1 })
  const near = reach(g)
  expect(near[0]).toBe(a)
  expect(near[1]?.name).toBe('兎の巣')
  actions(g, a)[0]!.start()
  for (let i = 0; i < 180; i++) step(g, still)
  expect(g.player.items.find((i) => i.item === 'raw')?.count).toBe(2)
  expect(reach(g)[0]?.name).toBe('兎の巣')
})

test('巣を離れた兎の解体と保存。建築で再生を止めず36時間と40 mを待つ', () => {
  let g = start(valley518(), 518, '工兵')
  g.player.items.push(stack('tool', 'knife'))
  const a = rabbit(g)
  const home = pos(a.home)
  Object.assign(a, { x: home.x + 2, hp: 0, diedAt: g.time })
  Object.assign(g.player, at(home.x + 1, home.y))
  expect(reach(g)[0]).toBe(a)
  expect(reach(g).some((v) => v.name === '兎の巣')).toBe(true)
  const dress = actions(g, a)[0]!
  expect(dress.name).toContain('捌く')
  dress.start()
  for (let i = 0; i < 180; i++)
    step(g, { x: 0, y: 0, aim: home, run: false, attack: false, push: false, guard: false })
  expect(g.player.items.find((s) => s.item === 'raw')?.count).toBe(2)
  expect(a.harvestedAt).toBe(g.time)
  equip(g, 'start-mallet')
  Object.assign(g.player, home)
  for (const dx of [-0.5, 0.5])
    for (const dy of [-0.5, 0.5])
      expect(preview(g, 'floor', at(home.x + dx, home.y + dy), 0).error).toContain('兎の巣')
  g.player.x++
  expect(preview(g, 'floor', at(home.x + 1, home.y), 0).error).toBe('')
  g = parse(JSON.stringify(g))
  Object.assign(g.player, at(home.x + 42, home.y))
  g.time += 36 * 3600 - 1
  advanceVillage(g)
  expect(rabbit(g).hp).toBe(0)
  g.time++
  for (const dx of [-39.99, 41.99]) {
    g.player.x = home.x + dx
    advanceVillage(g)
    expect(rabbit(g).hp).toBe(0)
  }
  g.player.x = home.x + 42
  g.player.guard = true
  advanceVillage(g)
  expect(rabbit(g).hp).toBe(0)
  g.player.guard = false
  advanceVillage(g)
  expect(rabbit(g)).toMatchObject({ ...home, hp: 12 })
  expect(rabbit(g).harvestedAt).toBeUndefined()
})

test('河岸の畦に七株目を足さず、井戸から南に残した六株へ案内する', () => {
  const g = start(generate(4), 4, '従士')
  expect(g.template).toBe(0)
  const note = g.props.find((b) => b.id === 'D-lane-note')!
  Object.assign(g.player, at(553, 1497.7))
  expect(blocked(g, g.player)).toBe(false)
  expect(reach(g)).toContain(note)
  expect(signName(note)).toBe('麦穂の立て札')
  expect(inspect(g, note)).toContain('井戸の南')
  const well = g.props.find((b) => b.id === 'D-town-0')!
  const crop = g.props.filter((b) => b.kind === 'grain')
  expect(crop).toHaveLength(6)
  for (const p of crop) {
    expect(p.y).toBeGreaterThan(well.y)
    expect(distance(well, p)).toBeLessThan(11)
    Object.assign(g.player, pos(p))
    expect(reach(g)).toContain(p)
    actions(g, p)[0]!.start()
    expect(p.ready).toBe(g.time + 86400)
  }
})

test('楡が別の個体に重なったら一本だけ寄せ、巣の位置もほかの木も動かさない', () => {
  const g = valley518()
  const old = g.props.filter((b) => b.id.startsWith('D-copse-'))
  const first = old[0]!
  g.props = g.props.filter((b) => !b.id.startsWith('D-copse-') && !b.id.startsWith('hunt-den-D-'))
  Object.assign(g.actors[0]!, pos(first))
  meadow(g, 518)
  expect(g.repairs?.at(-1)).toContain(first.id)
  const planted = g.props.filter((b) => b.id.startsWith('D-copse-'))
  expect(distance(planted[0]!, first)).toBeGreaterThanOrEqual(0.8)
  expect(planted.slice(1)).toEqual(old.slice(1))
})

test('生成版18の河岸道で採っていた穂は、新版での保存再開後もそこで実る', () => {
  const g = start(generate(4), 4, '弓兵')
  // 旧版の確定地図を再現。新版の札と巣・茂みがない。
  g.generatorVersion = 18
  g.props = g.props.filter((b) => !b.id.startsWith('D-copse-') && !b.id.startsWith('hunt-den-D-'))
  const crop = g.props.find((b) => b.id === 'D-lane-note')!
  Object.assign(crop, { kind: 'grain', id: 'D-lane-wheat', name: '穀物の穂' })
  Object.assign(g.player, pos(crop))
  const resumed = parse(JSON.stringify(g))
  const old = reach(resumed)[0]!
  expect(old.id).toBe(crop.id)
  actions(resumed, old)[0]!.start()
  const next = parse(JSON.stringify(resumed))
  expect(next.generatorVersion).toBe(18)
  expect(next.props.find((b) => b.id === crop.id)?.ready).toBe(g.time + 86400)
  expect(next.props.filter((b) => b.name === '兎の巣')).toHaveLength(4)
  expect(next.props.filter((b) => b.kind === 'grain')).toHaveLength(7)
})
