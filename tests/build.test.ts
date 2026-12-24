import { targets } from '../src/game/simulation'
import { actions } from '../src/game/life'
import { it, expect } from 'vitest'
import { savedVillage } from './saveFixture'
import { blocked, nearby } from '../src/world/space'
import { mapVersion } from '../src/world/district'
import { pos, type Game, type Prop, type Kind } from '../src/game/model'
import { collapse, construct, maintenance, preview } from '../src/game/build'
import { advanceItems, equip, recipes, stack, swap, transfer, work } from '../src/game/items'
import { kit } from './journey'
import { breakPart } from '../src/game/strikes'
import { parse } from '../src/save/check'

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

it('二本の支柱を順に壊すと0.8秒後に一度だけ落下し、箱を同じIDのまま退避', () => {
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
  expect(g.until).toBe(roof.falls)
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
  expect(preview(g, 'wall', { ...at, x: at.x + 2 }, 0).error).toBe('もう少し近づく')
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
it('運んだ板2枚を置いた格子で床を敷き、完成した床だけを保存する', () => {
  const g = site()
  const p = g.player
  equip(g, 'start-mallet')
  p.items.push({ ...stack('lumber', 'plank', 2), slot: 'hand' })
  const at = { ...g.spawn, x: 511.5, y: 1510.5 }
  Object.assign(p, at)
  transfer(g, 'lumber', null)
  p.x--
  equip(g, 'start-mallet')
  expect(preview(g, 'floor', at, 0)).toMatchObject({ error: '', hint: '板×2　置いた束を使う' })
  construct(g, 'floor', at, 0)
  advance(g, 40)
  advanceItems(g, true)
  expect(g.notice).toBe('作業を中断した　床を作る')
  expect(g.props[0]?.items[0]?.count).toBe(2)
  construct(g, 'floor', at, 0)
  advance(g, 119)
  expect(g.props[0]?.items[0]?.count).toBe(2)
  advance(g, 1)
  expect(parse(JSON.stringify(g)).props.map((b) => b.kind)).toEqual(['floor'])
})

function planks(g: Game, x: number, count = 2) {
  const bag = prop(g, 'bag', x, 0)
  bag.w = bag.h = 0.3
  bag.items = [stack('lumber-' + bag.id, 'plank', count)]
  return bag
}

it('木壁に重なる板二束を使い切る。余る1枚や別の荷は埋めない', () => {
  const g = site()
  const floor = prop(g, 'floor', 1.5, 0.5)
  const a = planks(g, 1.3)
  const b = planks(g, 1.7)
  expect(preview(g, 'wall', floor, 0).error).toContain('重なる')
  b.items[0]!.count = 1
  a.items.push(stack('cord', 'rope'))
  expect(preview(g, 'wall', floor, 0).error).toContain('重なる')
  a.items.pop()
  expect(preview(g, 'wall', floor, 0).error).toBe('')
  construct(g, 'wall', floor, 0)
  advance(g)
  expect(g.props.map((p) => p.kind)).toEqual(['floor', 'wall'])
  expect(g.player.items.some((s) => s.item === 'nail')).toBe(false)
})

it('木箱の新設で使える板も、移設では残るので塞げない', () => {
  const g = site()
  const floor = prop(g, 'floor', 1.5, 0.5)
  const box = prop(g, 'crate', -1, 0)
  planks(g, 1.5).y = floor.y
  g.player.x += 0.25
  expect(preview(g, 'crate', floor, 0, box).error).toContain('重なる')
  expect(preview(g, 'crate', floor, 0).error).toBe('')
})

it.each(['新設', '建て直し'])('%sの途中、戸口に新しい束が置かれても別の予約で埋めない', (kind) => {
  const g = site()
  const floor = prop(g, 'floor', 1.5, 0.5)
  const outside = planks(g, 2.7)
  const door = prop(g, 'door', 1.5, 0)
  door.h = 0.2
  door.hp = 0
  if (kind === '新設') construct(g, 'door', floor, 0)
  else
    maintenance(g, door)
      .find((m) => m.name.includes('新しく付ける'))!
      .start()
  expect(work(g), g.notice).toBeDefined()
  advance(g, 119)
  // 4 m格子の境界を越えた隣の束より、新しい束が先に見つかる。
  const inside = planks(g, 1.5)
  advance(g, 1)
  expect(g.props.some((b) => b.kind === 'door' && b.hp > 0)).toBe(false)
  expect([inside, outside].map((b) => b.items[0]?.count)).toEqual([2, 2])
  expect(g.player.items.find((s) => s.item === 'nail')?.count).toBe(4)
})

it('作業中に先に見つかる別の束が増えても、床に重なる元の束を使う', () => {
  const g = site()
  const at = { ...g.spawn, x: 512.5, y: 1510.5 }
  g.player.x += 1.5
  const before = planks(g, 2.5)
  construct(g, 'floor', at, 0)
  expect(work(g), g.notice).toBeDefined()
  const after = planks(g, 1.3)
  advance(g)
  expect(g.props).not.toContain(before)
  expect(after.items[0]?.count).toBe(2)
  expect(g.props.at(-1)?.kind).toBe('floor')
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
  expect(maintenance(g, wall).some((a) => a.name.includes('上限超過 15'))).toBe(true)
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

it('空箱だけを回して移す。作業中の預け入れや保存で中身と位置を失わない', () => {
  const g = site()
  const floor = prop(g, 'floor', 0.5, 0.5)
  const box = prop(g, 'crate', -1.5, 0.5)
  box.w = 1.5
  box.h = 0.8
  box.house = '古家'
  g.houses.push({ id: box.house, ...pos(box), name: '農家', w: 3, h: 4 })
  box.items = [stack('stock', 'shield')]
  const previous = pos(box)
  g.player.x -= 0.4
  swap(g)
  const contents = structuredClone(g.player.items)
  const move = () => maintenance(g, box).find((a) => a.move === 'crate')
  expect(move()).toBeUndefined()
  expect(preview(g, 'crate', floor, 1, box).error).toContain('中身')
  box.items = []
  expect(move()).toBeDefined()
  expect(preview(g, 'crate', floor, 1, box).b).toMatchObject({ w: 0.8, h: 1.5 })
  construct(g, 'crate', floor, 1, box)
  expect(work(g)?.total, g.notice).toBe(180)
  advance(g, 179)
  expect(parse(JSON.stringify(g)).props.at(-1)).toMatchObject(previous)
  box.items = [stack('stock', 'shield')]
  advance(g, 1)
  expect(box).toMatchObject(previous)
  expect(box.items[0]?.item).toBe('shield')
  box.items = []
  construct(g, 'crate', floor, 1, box)
  advance(g, 180)
  expect(box).toMatchObject({ ...pos(floor), w: 0.8, h: 1.5, hp: 40 })
  expect(box.house).toBeUndefined()
  expect(mapVersion(g, box)).toBeGreaterThan(0)
  expect(mapVersion(g, previous)).toBeGreaterThan(0)
  expect(blocked(g, previous)).toBe(false)
  expect(blocked(g, box)).toBe(true)
  expect(nearby(g, box, 0)).toContain(box)
  expect(g.player.items).toEqual(contents)
  expect(parse(JSON.stringify(g)).props.filter((p) => p.id === box.id)).toEqual([box])
})

it('屋根だけに支持点を添え、寝具、炉、木箱の費用と所要時間を確定前に示す', () => {
  const g = site()
  const floor = prop(g, 'floor', 1.5, 0.5)
  g.player.x += 0.5
  g.player.y += 0.5
  const post = prop(g, 'post', 1, 0)
  post.w = post.h = 0.18
  const expected = {
    bed: '藁束×1　布×2',
    crate: '板×2　釘×4',
    hearth: '石×6　薪×1　雨ざらし',
    roof: '板×2　支えが弱い',
  }
  for (const part of ['bed', 'crate', 'hearth', 'roof'] as const)
    expect(preview(g, part, floor, 0)).toMatchObject({ error: '', hint: expected[part] })
})

it('火や干し肉を確認してから炉を移す。雨ざらしを設置前に示し、火打ち道具は炉に残す', () => {
  const g = site()
  const floor = prop(g, 'floor', 0.5, 0.5)
  const hearth = prop(g, 'hearth', -1.5, 0.5)
  hearth.items = [stack('tool', 'flint')]
  g.player.x -= 0.6
  hearth.fuel = g.time + 30
  const check = () => preview(g, 'hearth', floor, 0, hearth)
  expect(check().error).toContain('火')
  hearth.fuel = 0
  hearth.stage = 1000
  expect(check().error).toContain('干し')
  delete hearth.stage
  expect(check().hint).toContain('雨ざらし')
  prop(g, 'roof', 0.5, 0.5)
  expect(check().hint).toContain('屋根の下')
  construct(g, 'hearth', floor, 0, hearth)
  expect(work(g)?.total, g.notice).toBe(300)
  advance(g, 300)
  expect(pos(hearth)).toEqual(pos(floor))
  expect(
    parse(JSON.stringify(g))
      .props.flatMap((b) => b.items)
      .map((i) => i.id),
  ).toEqual(['tool'])
})

it('雨の当たる寝具を移す時も乾いた床が必要で、帰還先はIDのまま移る', () => {
  const g = site()
  const floor = prop(g, 'floor', 0.5, 0.5)
  const bed = prop(g, 'bed', -1.5, 0.5)
  g.player.bed = bed.id
  g.player.x -= 0.6
  g.weather = '雨'
  expect(preview(g, 'bed', floor, 0, bed).error).toContain('濡れ')
  prop(g, 'roof', 0.5, 0.5)
  construct(g, 'bed', floor, 0, bed)
  advance(g, 180)
  expect(pos(bed)).toEqual(pos(floor))
  expect(g.player.bed).toBe(bed.id)
})

it('屋根の中央だけに触れる柱は支点にならず、落下する屋根を避けて斜めの床へ箱を残す', () => {
  const g = site()
  const roof = prop(g, 'roof', 0, 0)
  const post = prop(g, 'post', 0, 0)
  post.w = post.h = 0.18
  roof.supports = [post.id]
  const box = prop(g, 'crate', 0, 0)
  box.items = [stack('stock', 'shield')]
  prop(g, 'floor', 1, 0)
  const adjacent = prop(g, 'roof', 1, 0)
  adjacent.falls = 30
  const safe = prop(g, 'floor', 1, 1)
  collapse(g)
  expect(roof.falls).toBe(24)
  post.hp = 0
  g.tick = 24
  collapse(g)
  expect(pos(box)).toEqual(pos(safe))
  expect(box.items[0]?.id).toBe('stock')
})

it('手斧での木壁解体も4秒で、作業完了時のみ耐久を1消費する', () => {
  const g = site()
  swap(g)
  const wall = prop(g, 'wall', 0, 1)
  wall.h = 0.15
  const axe = () => g.player.items.find((s) => s.item === 'axe')!
  const initial = axe().wear
  maintenance(g, wall)
    .find((a) => a.name.includes('手斧'))!
    .start()
  expect(work(g)?.total).toBe(120)
  advance(g, 119)
  advanceItems(g, true)
  expect(axe().wear).toBe(initial)
  expect(wall.hp).toBe(40)
  perform(g, wall, '手斧')
  expect(axe().wear).toBe(initial - 1)
  expect(wall.hp).toBe(0)
  expect(g.props.flatMap((p) => p.items).map((s) => s.item)).toEqual(['plank'])
})

it('戸板を割り、同じ格子に新しい戸を建てたら今の戸を閉めて眠れる', () => {
  const g = site()
  const bed = prop(g, 'bed', -1, 0)
  const floor = prop(g, 'floor', 0.5, 0.5)
  const old = prop(g, 'door', 0.5, 1)
  old.name = '板戸'
  old.h = 0.15
  perform(g, old, '板戸を外す')
  recipes(g)
    .find((a) => a.name.startsWith('薪×2'))!
    .start()
  advance(g)
  const sleep = () => actions(g, bed)[0]!.start()
  sleep()
  expect(g.player.rest).toBe(0)
  prop(g, 'bag', 0, 0).items.push(stack('boards', 'plank', 2))
  construct(g, 'door', floor, 2)
  expect(work(g), g.notice).toBeDefined()
  advance(g)
  const door = g.props.find((b) => b.kind === 'door' && b.hp > 0)!
  expect(pos(door)).toEqual(pos(old))
  expect(door.id).not.toBe(old.id)
  door.open = true
  expect(targets(g).filter((b) => b.kind === 'door')).toEqual([door])
  sleep()
  expect(g.player.rest).toBe(0)
  door.open = false
  sleep()
  expect(g.player.rest, g.notice).toBe(4500)
})
