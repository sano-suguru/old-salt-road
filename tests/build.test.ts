import { it, expect } from 'vitest'
import { savedVillage } from './saveFixture'
import { collapse, construct, maintenance, preview } from '../src/game/build'
import { advanceItems, kit, recipes, stack, swap, work } from '../src/game/items'
import { breakPart } from '../src/game/strikes'
import { parse } from '../src/save/check'
import type { Game, Prop, Kind } from '../src/game/model'

function site() {
  const g = savedVillage()
  g.player.items = kit('工兵')
  g.player.job = '工兵'
  swap(g)
  g.props = []
  return g
}
function prop(g: Game, kind: Kind, x = 1, y = 0) {
  const b: Prop = {
    ...g.spawn,
    x: g.spawn.x + x,
    y: g.spawn.y + y,
    id: kind + '-' + g.props.length,
    kind,
    name: kind,
    w: 1,
    h: 1,
    hp: 40,
    items: [],
  }
  g.props.push(b)
  return b
}
function advance(g: Game, ticks = 120) {
  for (let i = 0; i < ticks; i++) {
    g.tick++
    advanceItems(g, false)
  }
}
function perform(g: Game, b: Prop, label: string) {
  const action = maintenance(g, b).find((a) => a.name.includes(label))
  expect(action, label).toBeDefined()
  action!.start()
  expect(work(g), g.notice).toBeDefined()
  advance(g)
}
function detach() {
  const g = site()
  const b = prop(g, 'door', 0, 1)
  b.h = 0.2
  b.hp = 28
  b.name = '板戸'
  perform(g, b, '板戸を外す')
  expect(b.hp).toBe(0)
  return g
}

it('B01 二本の支柱を順に壊すと0.8秒後に一度だけ落下し、箱を同じIDのまま退避', () => {
  const g = site()
  const roof = prop(g, 'roof', 0, 0)
  const a = prop(g, 'post', -0.5, -0.5)
  const b = prop(g, 'post', 0.5, 0.5)
  const crate = prop(g, 'crate', 0, 0)
  prop(g, 'floor', 2, 0)
  crate.items = [stack('stored', 'shield')]
  a.w = a.h = b.w = b.h = 0.15
  roof.supports = [a.id, b.id]
  g.actors[0]!.hp = 60
  a.hp = 0
  collapse(g)
  expect(roof.supports).toEqual([b.id])
  expect(roof.falls).toBeUndefined()
  expect(maintenance(g, b).some((m) => m.name.includes('屋根崩落'))).toBe(true)
  b.hp = 0
  collapse(g)
  expect(roof.falls).toBe(24)
  g.tick = 23
  collapse(g)
  expect(g.player.hp).toBe(100)
  const loaded = parse(JSON.stringify(g))
  loaded.tick++
  collapse(loaded)
  expect(loaded.player.hp).toBe(80)
  expect(loaded.actors[0]!.hp).toBe(40)
  const saved = loaded.props.find((p) => p.id === crate.id)!
  expect(saved.items).toEqual(crate.items)
  expect(saved.x).toBe(crate.x + 2)
  const again = parse(JSON.stringify(loaded))
  again.tick += 30
  collapse(again)
  expect(again.player.hp).toBe(80)
  expect(again.noises.filter((n) => n.name === '屋根が落ちる')).toHaveLength(1)
})
it('建設位置から1.5 mの資材を束から消費し、最後に工具と支持を再検査', () => {
  const g = site()
  const at = { ...g.spawn, x: g.spawn.x + 1.25, y: g.spawn.y + 0.25 }
  const material = prop(g, 'bag', 2.5, -0.5)
  material.w = material.h = 0.3
  material.items = [stack('planks', 'plank', 2), stack('further', 'plank')]
  prop(g, 'floor', 1.5, 0.5)
  expect(preview(g, 'wall', at, 0).error).toBe('')
  construct(g, 'wall', at, 0)
  advance(g, 119)
  expect(material.items).toHaveLength(2)
  swap(g)
  advance(g, 1)
  expect(material.items).toHaveLength(2)
  swap(g)
  construct(g, 'wall', at, 0)
  advance(g)
  expect(material.items).toHaveLength(0)
  expect(g.props).not.toContain(material)
  expect(g.player.items.some((s) => s.item === 'nail')).toBe(false)
  expect(g.props.at(-1)?.kind).toBe('wall')
  expect(preview(g, 'roof', at, 0).b.supports).toEqual([g.props.at(-1)?.id])
})
it('入口、足元、支持のない屋根、水面、再生地点に置けない', () => {
  const g = site()
  const floor = prop(g, 'floor', 0.5, 0.5)
  expect(preview(g, 'roof', floor, 0).error).toContain('支柱')
  expect(preview(g, 'crate', floor, 0).error).toContain('足元')
  g.player.x -= 0.8
  const stairs = prop(g, 'stairs', 0.5, 0.5)
  expect(preview(g, 'door', floor, 3).error).toContain('出入口')
  stairs.hp = 0
  const herbs = prop(g, 'grain', 0.5, 0.5)
  floor.hp = 0
  expect(preview(g, 'floor', floor, 0).error).toContain('重なる')
  herbs.hp = 0
  g.player.x = 561
  g.player.y = 1518
  expect(preview(g, 'floor', g.player, 0).error).toContain('水面')
})
it('外した戸板は保存後に元の枠へ戻せる。耐久を保存し、再び壊すと板を一度だけ落とす', () => {
  const g = parse(JSON.stringify(detach()))
  const b = g.props[0]!
  const id = b.id
  perform(g, b, '元の枠')
  expect(b.hp).toBe(28)
  expect(g.props).toEqual([b])
  expect(b.id).toBe(id)
  expect(g.props.flatMap((p) => p.items)).toEqual([])
  breakPart(g, b, 28)
  breakPart(g, b, 28)
  expect(g.props.flatMap((p) => p.items).map((s) => s.item)).toEqual(['plank'])
  expect(maintenance(g, b).some((a) => a.name.includes('元の枠'))).toBe(false)
})
it('戸板を割ると元のIDは使えず、薪と戸板の二重取得ができない', () => {
  const g = detach()
  const door = g.props[0]!
  const id = door.id
  recipes(g)
    .find((a) => a.name.startsWith('薪×2'))!
    .start()
  advance(g)
  expect(door.id).not.toBe(id)
  expect(maintenance(g, door).some((a) => a.name.includes('元の枠'))).toBe(false)
  expect(g.player.items.find((s) => s.item === 'wood')?.count).toBe(2)
  expect(g.props.flatMap((p) => p.items)).toEqual([])
})
it('開閉が変わった戸に板を打たない。窓の補強は耐久24、取り外すと板だけを回収', () => {
  const g = site()
  const door = prop(g, 'door', 1, 0)
  const materials = prop(g, 'bag', 0, 0.5)
  materials.items = [stack('boards', 'plank')]
  maintenance(g, door)
    .find((a) => a.name.includes('塞ぐ'))!
    .start()
  door.open = true
  advance(g)
  expect(materials.items).toHaveLength(1)
  const window = prop(g, 'window', -1, 0)
  perform(g, window, '塞ぐ')
  expect(window.barred).toBe(true)
  expect(window.hp).toBe(48)
  breakPart(g, window, 23)
  expect(window.barred).toBe(true)
  expect(window.hp).toBe(25)
  perform(g, window, '補強を外す')
  expect(window.barred).toBe(false)
  expect(window.hp).toBe(24)
  expect(g.player.items.find((s) => s.item === 'nail')?.count).toBe(2)
  expect(g.props.flatMap((p) => p.items).map((s) => s.item)).toEqual(['plank'])
})

it('資材の袋と屋根が同時に入れ替わっても柱の破損を検出する', () => {
  const g = site()
  const floor = prop(g, 'floor', 0.5, 0.5)
  const post = prop(g, 'post', 1, 1)
  post.w = post.h = 0.18
  const materials = prop(g, 'bag', 1, 0)
  materials.items = [stack('boards', 'plank', 2)]
  collapse(g)
  construct(g, 'roof', floor, 0)
  advance(g)
  const roof = g.props.at(-1)!
  expect(roof.kind, g.notice).toBe('roof')
  expect(g.props).toHaveLength(3)
  post.hp = 0
  collapse(g)
  expect(roof.falls).toBe(g.tick + 24)
})

it('4秒の補修は上限分だけ回復し、資材や耐久を重複して消費しない', () => {
  const g = site()
  const wall = prop(g, 'wall', 0, 1)
  wall.w = 0.3
  wall.h = 0.22
  wall.hp = 55
  const materials = prop(g, 'bag', 0, -0.25)
  materials.items = [stack('boards', 'plank', 2)]
  perform(g, wall, '補修　+5')
  expect(wall.hp).toBe(60)
  expect(maintenance(g, wall).some((a) => a.name.includes('補修'))).toBe(false)
  expect(materials.items[0]?.count).toBe(1)
})
it('支柱を抜く前に支持が失われる屋根だけを示す。操作中の別の柱の破損で対象が増えたら解体を止める', () => {
  const g = site()
  const post = prop(g, 'post', 0, 1)
  const other = prop(g, 'post', -1, 1)
  post.w = post.h = other.w = other.h = 0.18
  const right = prop(g, 'roof', 0.5, 1.5)
  const left = prop(g, 'roof', -0.5, 1.5)
  right.supports = [post.id]
  left.supports = [post.id, other.id]
  const remove = maintenance(g, post).find((a) => a.name.includes('屋根崩落'))!
  expect(remove.risk).toEqual([right])
  remove.start()
  advance(g, 119)
  other.hp = 0
  advance(g, 1)
  expect(post.hp).toBeGreaterThan(0)
  expect(g.props.every((p) => p.kind !== 'bag')).toBe(true)
  expect(maintenance(g, post).find((a) => a.risk)?.risk).toHaveLength(2)
})
it('新しい支柱には別のIDが付き、屋根の支点となる。柱に人が重なったら再設置を止める', () => {
  const g = site()
  const post = prop(g, 'post', 0, 1)
  post.w = post.h = 0.18
  const id = post.id
  perform(g, post, '外す')
  const roof = prop(g, 'roof', 0.5, 1.5)
  roof.supports = []
  const rebuild = maintenance(g, post).find((a) => a.name.includes('建て直す'))!
  rebuild.start()
  advance(g, 119)
  Object.assign(g.actors[0]!, { x: post.x, y: post.y, hp: 60 })
  advance(g, 1)
  expect(post.hp).toBe(0)
  expect(g.props.some((p) => p.items[0]?.item === 'log')).toBe(true)
  g.actors[0]!.hp = 0
  perform(g, post, '建て直す')
  expect(post.id).not.toBe(id)
  expect(post.hp).toBe(60)
  collapse(g)
  expect(roof.supports).toEqual([post.id])
  expect(g.props.some((b) => b.kind === 'bag')).toBe(false)
})
