import { Paint } from '../src/view/paint'
import { furniture } from '../src/view/furniture'
import { expect, it } from 'vitest'
import { valley518 } from './valleyFixture'
import { distribute, furnish } from '../src/world/interiors'
import { blocked, gap, barrier, nearby } from '../src/world/space'
import { fromLot, lotPoint } from '../src/world/frontage'
import { validStack } from '../src/game/catalog'
import { type House, type Prop } from '../src/game/model'
import { at } from '../src/world/terrain'
import { unit } from '../src/world/random'
import { start } from './journey'
import { parse } from '../src/save/check'

function farms(seed: number, condition: NonNullable<House['history']>, reverse = false) {
  const draw = (id: string, purpose: string) => unit(seed, id + '/' + purpose)
  const homes = Array.from({ length: 4 }, (_, i) => {
    const id = 'D-h' + i
    const h = { id, name: '農家', ...at(500 + i * 14, 1518), w: 7, h: 7 }
    let n = 0
    return furnish(
      h,
      i === 0,
      condition,
      (kind, name, x, y, w, height) => ({
        id: id + '-' + n++,
        kind,
        name,
        ...at(x, y),
        w,
        h: height,
        hp: 1,
        items: [],
      }),
      draw,
    )
  })
  if (reverse) for (const room of homes) room.containers.reverse()
  distribute(reverse ? homes.toReversed() : homes, draw)
  if (reverse) for (const room of homes) room.containers.reverse()
  return homes.flatMap((room) => room.containers.flatMap((b) => b.items))
}

const meals = (items: ReturnType<typeof farms>) =>
  items.reduce((n, s) => n + (['apple', 'bread', 'meat'].includes(s.item) ? s.count : 0), 0)

it('建物と家具候補を同時に逆順にしても農家4棟の保証分も予算に含み、荒らされた区画は食数を半分に切り上げる', () => {
  const counts = new Set<number>()
  for (let seed = 0; seed < 24; seed++) {
    const intact = farms(seed, 'intact')
    const tools = intact.filter((s) => s.item === 'knife')
    expect(tools.length).toBeGreaterThanOrEqual(1)
    expect(tools.length).toBeLessThanOrEqual(2)
    expect(intact).toEqual(farms(seed, 'intact', true))
    counts.add(meals(intact))
    expect(meals(farms(seed, 'raid'))).toBe(Math.ceil(meals(intact) / 2))
  }
  expect(counts).toEqual(new Set([4, 5, 6, 7]))
})

it('144棟の収納は戸の軸線から手が届き、被害・残数・摩耗を保存。従来の家の履歴なしでも読める', () => {
  const g = start(valley518(), 518, '従士')
  const types = new Set<string>()
  for (const h of g.houses) {
    const props = nearby(g, h, 8).filter((b) => b.house === h.id)
    const door = props.find((b) => b.kind === 'door' && !b.barred)!
    expect(door.hp === 0).toBe(h.history === 'raid')
    const storage = props.filter((b) => b.kind === 'shelf' || b.kind === 'crate')
    expect(storage.length).toBeGreaterThan(0)
    for (const b of storage) {
      types.add(b.name)
      expect(b.items.length).toBeLessThanOrEqual(12)
      expect(b.items.every(validStack)).toBe(true)
      if (['教会', '施療棟'].includes(h.name)) continue
      // 正面から中央に入り、左右の操作点まで0.5m間隔で調べる。
      const { across, depth } = fromLot(h, b)
      const end = lotPoint(h, 0.5 * Math.sign(across), Math.round(depth * 2) / 2)
      for (const p of [lotPoint(h, 0, Math.round(depth * 2) / 2), end])
        expect(blocked(g, p), b.id).toBe(false)
      expect(gap(end, b), b.id).toBeLessThanOrEqual(1.5)
      expect(barrier(g, end, b, 'sight')).toBeUndefined()
      if (b.name === '食器棚')
        expect(b.items.some((s) => ['shield', 'mail', 'arrow', 'bolt'].includes(s.item))).toBe(
          false,
        )
    }
  }
  for (const kind of ['食器棚', '寝箱', '薬棚', '道具棚', '武器架', '薪置き', '旅袋', '木箱'])
    expect(types.has(kind)).toBe(true)
  const shelf = g.props.find((b) => b.name === '武器架' && b.house === 'D-h5')!
  const sword = shelf.items.find((s) => s.item === 'sword')!
  expect(sword.wear).toBeGreaterThan(0)
  expect(sword.wear).toBeLessThan(80)
  shelf.items.splice(
    shelf.items.findIndex((s) => s.item === 'shield'),
    1,
  )
  delete g.houses[0]!.history
  const restored = parse(JSON.stringify(g))
  expect(restored.houses).toEqual(g.houses)
  expect(restored.props.find((b) => b.id === shelf.id)?.items).toEqual(shelf.items)
  expect(() =>
    parse(JSON.stringify(g).replace('"history":"raid"', '"history":"invalid"')),
  ).toThrow()
})

it('被害の痕跡と収納の現物を描き、持ち出した剣や積み直した木箱を取り違えない', () => {
  const g = valley518()
  const p = new Paint()
  const home = g.houses.find((h) => h.id === 'D-h5')!
  const b = g.props.find((t) => t.house === home.id && t.name === '武器架')!
  const draw = (prop: Prop, house: House, angle: number) => {
    p.start({ x: house.x, y: house.y, k: 24, alpha: 0, angle, low: false }, 0)
    furniture(p, prop, house)
    return p.data.slice(0, p.count * 28)
  }
  for (const angle of [30, 120, 210, 300]) {
    const full = draw(b, home, angle)
    expect(full.every(Number.isFinite)).toBe(true)
    expect(
      draw({ ...b, items: b.items.filter((i) => i.item !== 'sword') }, home, angle).length,
    ).toBeLessThan(full.length)
    const kept = draw(b, { ...home, history: 'intact' }, angle)
    for (const history of ['raid', 'moved'] as const)
      expect(draw(b, { ...home, history }, angle).length).toBeGreaterThan(kept.length)
  }
  const farm = g.houses.find((h) => h.id === 'D-h0')!
  const table = g.props.find((t) => t.house === farm.id && t.name === '木箱')!
  const box = draw({ ...table, id: 'player-built' }, farm, 30)
  expect(box.length).toBeLessThan(draw(table, farm, 30).length)
  expect(draw({ ...table, id: 'player-built' }, { ...farm, history: 'raid' }, 30)).toEqual(box)
})
