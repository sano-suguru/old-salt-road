import { respawn } from '../src/game/simulation'
import { changed } from '../src/world/district'
import { cutHut } from '../src/view/cut'
import { Paint } from '../src/view/paint'
import { reach } from '../src/ui/interact'
import { expect, it } from 'vitest'
import { collapse, construct, maintenance, preview, type Part } from '../src/game/build'
import { advanceItems, stack, swap, work } from '../src/game/items'
import { kit } from './journey'
import { actions } from '../src/game/life'
import { pos, uid, type Game, type Prop } from '../src/game/model'
import { parse } from '../src/save/check'
import { addProp } from '../src/world/space'
import { savedVillage } from './saveFixture'

function site() {
  const g = savedVillage()
  g.props = []
  g.player.items = kit('工兵')
  g.player.job = '工兵'
  swap(g)
  return g
}
const cell = (x: number, y: number) => ({ x: 509.5 + x, y: 1509.5 + y, floor: 0 })
function put(g: Game, part: Part, x: number, y: number, turn = 0) {
  if (part !== 'bed' && part !== 'crate') Object.assign(g.player, cell(x, y))
  const { b, error } = preview(g, part, cell(x, y), turn)
  expect(error, part).toBe('')
  b.id = uid(g)
  addProp(g, b)
  return b
}
function build(g: Game, width = 3) {
  let door: Prop | undefined
  for (let x = 0; x < width; x++)
    for (let y = 0; y < 3; y++) {
      put(g, 'floor', x, y)
      if (!x) put(g, 'wall', x, y, 3)
      if (x === width - 1) put(g, 'wall', x, y, 1)
      if (!y) put(g, 'wall', x, y)
      if (y === 2) {
        if (x === width - 2) door = put(g, 'door', x, y, 2)
        else put(g, 'wall', x, y, 2)
      }
    }
  Object.assign(g.player, cell(1, 1))
  return door!
}
function finish(g: Game, ticks: number) {
  expect(work(g)?.total, g.notice).toBe(ticks)
  for (let i = 0; i < ticks; i++) advanceItems(g, false)
}
function sleep(g: Game, bed: Prop) {
  actions(g, bed)[0]!.start()
  const result = g.notice
  g.player.rest = 0
  return result
}

it('3×3の壁際に寝具・炉・箱。柱の隣も使えるが入口と既存の家具を塞げない', () => {
  const g = site()
  build(g)
  const post = put(g, 'post', 0, 0)
  expect(reach(g)).toContain(post)
  Object.assign(g.player, cell(1, 1))
  g.player.items.push(stack(uid(g), 'straw'), stack(uid(g), 'cloth', 2))
  construct(g, 'bed', cell(0, 0), 0)
  finish(g, 180)
  expect(g.props.at(-1)?.kind).toBe('bed')
  expect(g.player.items.some((s) => s.item === 'cloth' || s.item === 'straw')).toBe(false)
  put(g, 'crate', 0, 1)
  expect(preview(g, 'hearth', cell(0, 1), 0).error).toContain('木箱')
  expect(preview(g, 'hearth', cell(1, 2), 0).error).toContain('板戸')
  expect(preview(g, 'hearth', cell(1, 0), 0).error).toBe('')
})

it('戸の内側からだけ補強を外せる。増床で縁側を作っても、古い保存を読み直しても変わらない', () => {
  const g = site()
  const door = build(g)
  // 金槌を手に持ったまま、足元から板を一枚使う。
  const boards = stack(uid(g), 'plank')
  addProp(g, {
    ...cell(1, 1),
    kind: 'bag',
    name: '置いた荷',
    w: 0.4,
    h: 0.4,
    hp: 1,
    items: [boards],
    id: uid(g),
  })
  maintenance(g, door)
    .find((o) => o.name.includes('塞ぐ'))!
    .start()
  finish(g, 120)
  expect(door.hp).toBe(64)
  const undo = (w: Game) =>
    maintenance(
      w,
      w.props.find((b) => b.id === door.id)!,
    ).find((o) => o.name.includes('補強を外す'))
  expect(undo(g)).toBeDefined()
  Object.assign(g.player, cell(1, 3))
  expect(undo(g)).toBeUndefined()
  put(g, 'floor', 1, 3)
  const loaded = parse(JSON.stringify(g))
  expect(undo(loaded)).toBeUndefined()
  Object.assign(loaded.player, cell(1, 2))
  undo(loaded)!.start()
  finish(loaded, 120)
  expect(loaded.props.find((b) => b.id === door.id)?.barred).toBe(false)
  expect(loaded.props.flatMap((b) => b.items).map((s) => s.item)).toEqual(['plank'])
})

it('隣棟の開いた戸ではなく、6mを超えた自室の戸と破損した外壁で休息を判断する', () => {
  const g = site()
  const door = build(g, 9)
  put(g, 'floor', 0, 4)
  const other = put(g, 'door', 0, 4, 2)
  other.open = true
  Object.assign(g.player, cell(1, 1))
  const bed = put(g, 'bed', 0, 1)
  expect(sleep(g, bed)).toBe('身を横たえた')
  other.open = false
  door.open = true
  expect(sleep(g, bed)).toBe('戸が開いている')
  door.open = false
  const wall = g.props.find((b) => b.kind === 'wall' && b.y === 1509)!
  wall.hp = 0
  expect(sleep(g, bed)).toBe('外壁に穴が開いている')
  Object.assign(g.player, cell(1, 0))
  expect(sleep(g, bed)).toBe('外壁に穴が開いている')
  put(g, 'wall', 0, 0)
  expect(sleep(g, bed)).toBe('身を横たえた')
})

it('外壁の補修と屋根崩落後の木箱の退避にも壁際の床を使う', () => {
  const g = site()
  build(g)
  const box = put(g, 'crate', 0, 1)
  box.items.push(stack(uid(g), 'shield'))
  const wall = g.props.find((b) => b.kind === 'wall' && b.x === 509 && b.y === 1510.5)!
  wall.hp = 0
  const boards = [stack(uid(g), 'plank', 2), stack(uid(g), 'plank')]
  addProp(g, {
    ...cell(1, 1),
    kind: 'bag',
    name: '置いた荷',
    w: 0.4,
    h: 0.4,
    hp: 1,
    items: boards,
    id: uid(g),
  })
  maintenance(g, wall)
    .find((o) => o.name.includes('建て直す'))!
    .start()
  finish(g, 120)
  expect(wall.hp).toBe(60)
  const roof = put(g, 'roof', 0, 1)
  Object.assign(g.player, cell(1, 1))
  roof.falls = 1
  g.tick = 1
  collapse(g)
  expect([cell(0, 0), cell(0, 2)]).toContainEqual(pos(box))
  expect(box.items[0]?.item).toBe('shield')
})
it('回転すると手前だけが下がる。床をつないでも仕切りの反対側は別室', () => {
  const g = site()
  const door = build(g)
  const roof = put(g, 'roof', 0, 0)
  put(g, 'floor', 1, 3)
  const second = put(g, 'wall', 1, 3, 2)
  const porch = put(g, 'roof', 1, 3)
  Object.assign(g.player, cell(1, 1))
  const draw = (angle: number) => {
    const cut = new Set<string>()
    const p = new Paint()
    p.sin = Math.sin((angle * Math.PI) / 180)
    p.cos = Math.cos((angle * Math.PI) / 180)
    cutHut(g, p, cut)
    return cut
  }
  for (const angle of [30, 120, 210, 300]) {
    const cut = draw(angle)
    expect(cut.has(door.id)).toBe(angle === 30 || angle === 300)
    expect(cut.has(roof.id)).toBe(true)
    expect(cut.has(second.id)).toBe(false)
    expect(cut.has(porch.id)).toBe(false)
  }
  Object.assign(g.player, cell(1, 3))
  expect(draw(30).has(porch.id)).toBe(true)
  expect(draw(30).has(roof.id)).toBe(false)
})

it('床を敷けない地下の既設扉は、従来の保存からも補強を外せる', () => {
  const g = site()
  g.player.floor = -1
  const door: Prop = {
    ...pos(g.player),
    x: g.player.x + 1,
    id: 'E-cellar-9',
    name: '地下の戸',
    kind: 'door',
    w: 0.3,
    h: 1.4,
    hp: 64,
    items: [],
    barred: true,
    reinforced: true,
  }
  addProp(g, door)
  const loaded = parse(JSON.stringify(g))
  const frame = loaded.props[0]!
  maintenance(loaded, frame)
    .find((o) => o.name === '補強を外す')!
    .start()
  finish(loaded, 120)
  expect(frame.barred).toBe(false)
  expect(frame.hp).toBe(40)
})

it.each([10, 28])('%imの長屋の反対端を屋外とみなさず、壁で最後の出口を塞がせない', (width) => {
  const g = site()
  const door = build(g, width)
  const x = width - 2
  g.player.bed = put(g, 'bed', 0, 1).id
  door.hp = 0
  Object.assign(g.player, cell(x, 3))
  expect(preview(g, 'door', cell(x, 2), 2).error).toBe('')
  expect(preview(g, 'wall', cell(x, 2), 2).error).toContain('退路')
})

it('土の中庭を抜けて最後の出口を探し、柱の間を岩が塞ぐと帰還を避ける', () => {
  const g = site()
  g.spawn = cell(-4, 2)
  // 22×5m、床は外周の一列だけ。東西の中央に1mずつ開ける。
  for (let x = 0; x < 22; x++) {
    for (let y = 0; y < 5; y++) if (!x || x === 21 || !y || y === 4) put(g, 'floor', x, y)
    put(g, 'wall', x, 0)
    put(g, 'wall', x, 4, 2)
  }
  for (const y of [0, 1, 3, 4]) {
    put(g, 'wall', 0, y, 3)
    put(g, 'wall', 21, y, 1)
  }
  put(g, 'post', 0, 2)
  put(g, 'post', 0, 2, 3)
  Object.assign(g.player, cell(1, 1))
  const bed = put(g, 'bed', 0, 1)
  g.player.bed = bed.id
  Object.assign(g.player, cell(22, 2))
  const east = () => preview(g, 'wall', cell(21, 2), 1)
  // 西側の柱の間は82cm。東側を閉じても外へ出られる。
  expect(east().error).toBe('')
  const stone: Prop = {
    ...cell(0, 2),
    x: 509,
    w: 0.3,
    h: 0.3,
    hp: 1,
    items: [],
    kind: 'stone',
    id: 'rock',
    name: '岩',
  }
  addProp(g, stone)
  expect(preview(g, 'door', cell(21, 2), 1).error).toBe('')
  const wall = east()
  expect(wall.error).toContain('退路')
  addProp(g, { ...wall.b, id: uid(g) })
  g.player.hp = 0
  respawn(g, '従士')
  expect(pos(g.player)).toEqual(g.spawn)
  stone.hp = 0
  changed(g, stone)
  g.player.hp = 0
  respawn(g, '工兵')
  expect(pos(g.player)).toEqual(pos(bed))
})
