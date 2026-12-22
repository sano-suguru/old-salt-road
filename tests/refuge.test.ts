import { expect, test } from 'vitest'
import { actions } from '../src/game/life'
import { maintenance } from '../src/game/build'
import { advanceItems, kit, stack, swap, work } from '../src/game/items'
import { respawn, targets } from '../src/game/simulation'
import { breakPart } from '../src/game/strikes'
import { pos, type Prop } from '../src/game/model'
import { parse } from '../src/save/check'
import { addProp, barrier, blocked } from '../src/world/space'
import { at } from '../src/world/terrain'
import { savedVillage } from './saveFixture'

function farmhouse() {
  const g = savedVillage()
  const h = { id: 'D-h0', ...at(511, 1502), w: 8, h: 7, name: '農家' }
  g.houses.push(h)
  g.player.items = kit('工兵')
  g.player.job = '工兵'
  swap(g)
  function part(kind: Prop['kind'], id: string, x: number, y: number, w: number, height: number) {
    const b: Prop = {
      kind,
      id,
      ...at(x, y),
      w,
      h: height,
      house: h.id,
      name: kind,
      hp: kind === 'wall' ? 60 : 40,
      items: [],
    }
    addProp(g, b)
    return b
  }
  g.props = []
  const bed = part('bed', 'bed', 511, 1502, 1.5, 0.8)
  const gate = part('door', 'front', 511, 1505.5, 1.4, 0.22)
  part('wall', 'left', 508.65, 1505.5, 3.3, 0.22)
  part('wall', 'right', 513.2, 1505.5, 3, 0.22)
  const end = part('wall', 'corner', 514.85, 1505.5, 0.3, 0.22)
  part('wall', 'north', 511, 1498.5, 8, 0.22)
  part('wall', 'west', 507, 1502, 0.22, 7)
  part('wall', 'east', 515, 1502, 0.22, 7)
  return { g, bed, gate, end, part }
}

test('壊れた端数幅の外壁を元の位置へ張り直す。開口から視線が通る間は寝られない', () => {
  const { g, bed, end, part } = farmhouse()
  const before = pos(end)
  breakPart(g, end, 60)
  breakPart(g, end, 60)
  expect(g.props.filter((b) => b.kind === 'bag')).toHaveLength(1)
  Object.assign(g.player, pos(bed))
  const rest = () =>
    actions(g, bed)
      .find((a) => a.name.includes('1時間休む'))!
      .start()
  rest()
  expect(g.player.rest).toBe(0)
  expect(g.notice).toContain('外壁')
  Object.assign(g.player, at(514.3, 1506.5))
  expect(targets(g)).toContain(end)
  const lower = at(514.85, 1506.5),
    upper = at(514.85, 1504.5)
  expect(barrier(g, lower, upper, 'sight')).toBeUndefined()
  const bag = part('bag', 'planks', 514.1, 1506.3, 0.4, 0.4)
  bag.items = [stack('two', 'plank', 2)]
  const action = maintenance(g, end).find((a) => a.name.includes('建て直す'))!
  action.start()
  expect(work(g), g.notice).toBeDefined()
  for (let i = 0; i < 120; i++) advanceItems(g, false)
  expect(pos(end)).toEqual(before)
  expect(end).toMatchObject({ hp: 60, w: 0.3, h: 0.22, house: 'D-h0' })
  expect(end.id).not.toBe('corner')
  expect(g.props.filter((b) => b.kind === 'bag')).toHaveLength(0)
  expect(barrier(g, lower, upper, 'sight')).toBe(end)
  expect(blocked(g, end)).toBe(true)
  const restored = parse(JSON.stringify(g))
  expect(restored.props.find((p) => p.id === end.id)?.hp).toBe(60)
  Object.assign(g.player, pos(bed))
  rest()
  expect(g.player.rest).toBeGreaterThan(0)
})

test('閉じた戸を開けられる寝室は帰還でき、施錠や家具による袋小路では井戸へ戻る', () => {
  for (const obstruction of ['none', 'lock', 'crate']) {
    const { g, gate, bed, part } = farmhouse()
    if (obstruction === 'lock') gate.barred = true
    if (obstruction === 'crate') part('crate', 'box', gate.x, gate.y - 1, 1.5, 1)
    g.player.bed = bed.id
    g.player.hp = 0
    respawn(g, '従士')
    expect(pos(g.player)).toEqual(pos(obstruction === 'none' ? bed : g.spawn))
    expect(g.player.bed).toBe(bed.id)
    expect(g.noises).toEqual([])
    expect(gate.open).toBeUndefined()
  }
})
