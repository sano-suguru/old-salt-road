import { expect, test } from 'vitest'
import { collapse, construct, maintenance, preview } from '../src/game/build'
import { stack, transfer, work } from '../src/game/items'
import { kit } from './journey'
import { actions } from '../src/game/life'
import { pos, uid, type Game, type Prop } from '../src/game/model'
import { respawn, step, targets } from '../src/game/simulation'
import { parse } from '../src/save/check'
import { addProp } from '../src/world/space'
import { leanTo } from './leanTo'
import { savedVillage } from './saveFixture'

function shelter() {
  const g = savedVillage()
  g.props = []
  g.actors = []
  g.player.job = '工兵'
  g.player.items = kit(g.player.job)
  const site = leanTo(g)
  designate(g, site.bed)
  return { ...site, g }
}

function designate(g: Game, bed: Prop) {
  actions(g, bed)
    .find((a) => a.name.includes('帰還先'))!
    .start()
  expect(g.player.bed).toBe(bed.id)
}

function saved(g: Game) {
  return parse(JSON.stringify(g))
}

function warning() {
  const site = shelter()
  const { g, post, roof, idle } = site
  maintenance(g, post)
    .find((a) => a.name.includes('屋根崩落'))!
    .start()
  expect(work(g)?.left, g.notice).toBe(120)
  for (let i = 0; i < 121; i++) step(g, idle)
  expect(roof.falls).toBe(g.tick + 24)
  return site
}

test('崩落予告中は本人も寝具も無傷。別の階と隣の寝具は残り、休息から起きる', () => {
  const { g, idle, roof, bed } = warning()
  const other = { ...bed, id: uid(g), x: bed.x + 1 }
  const below = { ...bed, id: uid(g), floor: -1 }
  addProp(g, other)
  addProp(g, below)
  actions(g, bed)
    .find((a) => a.name === 'うたた寝する')!
    .start()
  for (let i = 0; i < 23; i++) step(g, idle)
  expect(g.player.rest).toBe(4500 - 23)
  expect(g.player.hp).toBe(100)
  expect(bed.hp).toBe(20)
  const loaded = saved(g)
  step(loaded, idle)
  const found = (part: Prop) => loaded.props.find((p) => p.id === part.id)!
  expect(loaded.player.rest).toBe(0)
  expect(loaded.player.restBed).toBeUndefined()
  expect(loaded.player.bed).toBe(bed.id)
  expect(found(roof).hp).toBe(0)
  expect(found(bed).hp).toBe(0)
  expect(found(other).hp).toBe(20)
  expect(found(below).hp).toBe(20)
  expect(targets(loaded)).not.toContain(found(bed))
})

test('寝具と開始点の両方に落下予告が掛かるときも安全な位置で再出発', () => {
  const { g, idle, roof, bed } = warning()
  const above = { ...roof, ...g.spawn, id: uid(g) }
  addProp(g, above)
  Object.assign(g.player, { hp: 1, bleeding: true, bleedTicks: 89 })
  step(g, idle)
  expect(g.player.hp).toBe(0)
  const loaded = saved(g)
  respawn(loaded, '従士')
  expect(loaded.player.bed).toBe(bed.id)
  expect(pos(loaded.player)).not.toEqual(g.spawn)
  expect(pos(loaded.player)).not.toEqual(pos(bed))
  for (let i = 0; i < 23; i++) step(loaded, idle)
  expect(loaded.player.hp).toBe(100)
  expect(loaded.props.filter((p) => p.kind === 'roof' && p.hp)).toHaveLength(0)
})

test('帰還時に住人が立っている寝具は避ける。空けば同じ寝具を使える', () => {
  const { g, bed } = shelter()
  const helper = {
    ...pos(bed),
    id: uid(g),
    name: 'ベルタ',
    hp: 60,
    items: [],
    angle: 0,
    home: pos(bed),
  }
  g.actors.push(helper)
  g.player.hp = 0
  respawn(g, '従士')
  expect(pos(g.player)).toEqual(g.spawn)
  expect(g.player.bed).toBe(bed.id)
  helper.x += 1
  g.player.hp = 0
  respawn(g, '弓兵')
  expect(pos(g.player)).toEqual(pos(bed))
})

test('鍵と食料を寝具から床へ。遺された荷と別に保存し、壊れた寝具の位置で一度だけ作り直す', () => {
  const { g, bed, idle, at, from } = warning()
  // 旧記録で家具の中に品があった場合も、鍵と期限をそのまま救う。
  const key = stack(uid(g), 'key')
  const bread = stack(uid(g), 'bread', 1, g.time)
  bed.items.push(key, bread)
  addProp(g, { ...bed, x: bed.x + 4, id: uid(g), kind: 'door', items: [], keyId: key.id })
  addProp(g, { ...bed, y: bed.y + 1, id: uid(g), kind: 'floor', items: [] })
  addProp(g, { ...bed, y: bed.y + 2, id: uid(g), kind: 'floor', items: [] })
  for (let i = 0; i < 24; i++) step(g, idle)
  expect(bed.hp).toBe(0)
  expect(bed.items).toEqual([])
  Object.assign(g.player, { hp: 1, bleeding: true, bleedTicks: 89 })
  step(g, idle)
  const loaded = saved(g)
  respawn(loaded, '従士')
  expect(pos(loaded.player)).toEqual(g.spawn)
  expect(loaded.player.bed).toBe(bed.id)
  expect(loaded.player.items.map((s) => s.item)).toEqual(['rough', 'bag'])
  expect(loaded.notice).toContain('寝具')
  const goods = loaded.props.find((p) => p.items.some((s) => s.id === key.id))!
  expect(goods.kind).toBe('bag')
  expect(goods.y).toBeGreaterThan(bed.y)
  expect(goods.items).toEqual([key, bread])
  const lost = loaded.props.find((p) => p.name === '遺された荷')!
  expect(pos(lost)).toEqual(from)
  const axe = lost.items.find((s) => s.item === 'axe')!
  for (const item of ['cloth', 'straw', 'axe'])
    transfer(loaded, lost.items.find((s) => s.item === item)!.id, lost)
  for (let i = 0; i < 9; i++) step(loaded, { ...idle, x: 1, y: 1 })
  step(loaded, idle)
  expect(preview(loaded, 'bed', at, 0).error).toBe('')
  construct(loaded, 'bed', at, 0)
  expect(work(loaded)?.left, loaded.notice).toBe(180)
  for (let i = 0; i < 180; i++) step(loaded, idle)
  const next = loaded.props.find((p) => p.kind === 'bed' && p.hp > 0)!
  expect(pos(next)).toEqual(at)
  expect(next.id).not.toBe(bed.id)
  expect(loaded.player.bed).toBe(bed.id)
  expect(loaded.player.items.find((s) => s.item === 'axe')).toMatchObject(axe)
  expect(loaded.player.items.map((s) => s.item)).toEqual(['rough', 'bag', 'axe'])
  designate(loaded, next)
  Object.assign(loaded.player, { hp: 1, bleeding: true, bleedTicks: 89 })
  step(loaded, idle)
  const fresh = saved(loaded)
  respawn(fresh, '弓兵')
  expect(fresh.player.bed).toBe(next.id)
  expect(pos(fresh.player)).toEqual(at)
  expect(
    fresh.props
      .flatMap((p) => p.items)
      .filter((s) => s.id === axe.id || s.id === key.id || s.id === bread.id),
  ).toHaveLength(3)
  expect(fresh.props.find((p) => p.id === next.id)?.hp).toBe(20)
})

test('丈夫な寝具には一度だけ20。崩落後の記録を再開しても重ねて減らない', () => {
  const { g, bed, roof } = warning()
  bed.hp = 40
  g.tick = roof.falls!
  collapse(g)
  expect(bed.hp).toBe(20)
  const resumed = saved(g)
  resumed.tick++
  collapse(resumed)
  expect(resumed.props.find((p) => p.id === bed.id)?.hp).toBe(20)
})
