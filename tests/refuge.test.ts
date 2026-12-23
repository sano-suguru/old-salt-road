import { expect, test } from 'vitest'
import { actions } from '../src/game/life'
import { maintenance, preview } from '../src/game/build'
import { advanceItems, stack, swap, work } from '../src/game/items'
import { kit } from './journey'
import { respawn, targets } from '../src/game/simulation'
import { breakPart } from '../src/game/strikes'
import { pos, type Prop } from '../src/game/model'
import { parse } from '../src/save/check'
import { addProp, barrier, blocked } from '../src/world/space'
import { at } from '../src/world/terrain'
import { changed } from '../src/world/district'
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

test('戸口に直接重ならなくても、選んだ寝具から唯一の通路を塞ぐ木箱を事前に拒む', () => {
  const { g, bed, part } = farmhouse()
  const wall = part('wall', 'divider-left', 509, 1503.5, 4, 0.2)
  part('wall', 'divider-right', 513.5, 1503.5, 3, 0.2)
  g.player.bed = bed.id
  Object.assign(g.player, at(511.5, 1504.5))
  const site = at(511.5, 1503.5)
  expect(preview(g, 'crate', site, 0).error).toContain('退路')
  wall.hp = 0
  changed(g, wall)
  expect(preview(g, 'crate', site, 0).error).toBe('')
  wall.hp = 60
  changed(g, wall)
  expect(preview(g, 'crate', site, 0).error).toContain('退路')
  expect(preview(g, 'door', site, 0).error).toBe('')
})

test('地下の寝具は階段の相手側がない場合や地上で袋小路になる場合も避ける', () => {
  for (const route of ['none', 'lock', 'free']) {
    const { g, gate, part } = farmhouse()
    g.generatorVersion = 2
    const stair = part('stairs', 'below', 511, 1503, 1, 1)
    stair.floor = -1
    stair.to = at(511, 1503)
    const bed = part('bed', 'underground', 511, 1500, 1, 1)
    bed.floor = -1
    if (route !== 'none') part('stairs', 'above', 511, 1503, 1, 1).to = pos(stair)
    if (route === 'lock') gate.barred = true
    g.player.bed = bed.id
    g.player.hp = 0
    respawn(g, '従士')
    expect(pos(g.player), route).toEqual(pos(route === 'free' ? bed : g.spawn))
  }
})

test('地下の帰還先から地上へ出た後の唯一の通路も木箱で塞げない', () => {
  const { g, part, gate } = farmhouse()
  g.generatorVersion = 2
  const bottom = part('stairs', 'down', 511, 1500, 1, 1)
  bottom.floor = -1
  bottom.to = at(511, 1500)
  part('stairs', 'up', 511, 1500, 1, 1).to = pos(bottom)
  const bed = part('bed', 'below', 511, 1501, 1, 1)
  bed.floor = -1
  g.player.bed = bed.id
  part('wall', 'left-hall', 509, 1503.5, 4, 0.2)
  part('wall', 'right-hall', 513.5, 1503.5, 3, 0.2)
  Object.assign(g.player, at(511.5, 1504.5))
  const site = at(511.5, 1503.5)
  expect(preview(g, 'crate', site, 0).error).toContain('退路')
  expect(preview(g, 'door', site, 0).error).toBe('')
  expect(gate.open).toBeUndefined()
  g.player.hp = 0
  respawn(g, '工兵')
  expect(pos(g.player)).toEqual(pos(bed))
})
