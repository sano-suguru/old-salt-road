import { expect, it } from 'vitest'
import { buildingPrompt, choices } from '../src/ui/interact'
import { preview } from '../src/game/build'
import { stack } from '../src/game/catalog'
import { accessible, transfer } from '../src/game/inventory'
import { pos, type Prop } from '../src/game/model'
import { pinned } from '../src/game/pins'
import { door } from '../src/game/simulation'
import { breakPart, projectiles } from '../src/game/strikes'
import { parse } from '../src/save/check'
import { addProp, nearby } from '../src/world/space'
import { generatorVersion } from '../src/world/version'
import { savedVillage } from './saveFixture'

it('20C　戸の両面に留まる矢と投槍は、読み込み後にも蝶番で回り、回収位置と一致する', () => {
  for (const vertical of [false, true])
    for (const side of [-1, 1])
      for (const item of ['crossbow', 'bow', 'javelin']) {
        const g = savedVillage()
        const player = g.player
        const d: Prop = {
          ...pos(player),
          kind: 'door',
          id: 'gate',
          name: '戸',
          w: vertical ? 0.22 : 1.4,
          h: vertical ? 1.4 : 0.22,
          hp: 40,
          items: [],
        }
        g.props = [d]
        const dx = vertical ? side : 0,
          dy = vertical ? 0 : side
        player.x -= dx
        player.y -= dy
        player.items = [{ ...stack('pack', 'bag'), slot: 'bag' }]
        g.shots = [
          {
            ...pos(player),
            item,
            dx: dx * 0.96,
            dy: dy * 0.96,
            dz: 0.28,
            z: 1.28,
            range: 9,
            ...(item === 'javelin' ? { cargo: stack('test', 'javelin') } : {}),
          },
        ]
        projectiles(g)
        projectiles(g)
        const bag = g.props[1]!
        expect(g.shots.length).toBe(0)
        const prompt =
          item === 'javelin' ? '投槍を調べる' : (item === 'crossbow' ? '太矢' : '矢') + 'を引き抜く'
        expect(buildingPrompt(g, bag, false)).toBe(prompt)
        expect(buildingPrompt(g, bag, true)).toBe(bag.name + 'を調べる')
        expect(choices(g, bag, () => {})[0]!.name).toBe(
          item === 'javelin' ? '中身を見る' : '引き抜く',
        )
        const closed = pinned(g, bag)!
        expect(closed.x).toBeCloseTo(d.x - 0.11 * dx)
        expect(closed.y).toBeCloseTo(d.y - 0.11 * dy)
        expect(bag.shaft).toBeCloseTo(1.28 + (0.28 * 0.89) / 0.96)
        expect(closed.pitch).toBeCloseTo(Math.asin(0.28))
        const original = pos(bag)
        door(g, d)
        expect(d.open).toBe(true)
        const h = parse(JSON.stringify(g))
        const arrow = h.props[1]!
        const open = pinned(h, arrow)!
        expect(open.angle).toBeCloseTo(closed.angle - Math.PI / 2)
        expect(open.x).toBeCloseTo(d.x + (vertical ? 0.7 : -0.7) - dy * 0.0675)
        expect(open.y).toBeCloseTo(d.y - 0.7 + dx * 0.0675)
        expect(nearby(h, open, 0.01)).toContain(arrow)
        door(h, h.props[0]!)
        expect(arrow.x).toBeCloseTo(original.x)
        expect(arrow.y).toBeCloseTo(original.y)
        expect(accessible(h, arrow)).toBe(true)
        transfer(h, arrow.items[0]!.id, arrow)
        expect(h.props).toHaveLength(1)
        expect(h.player.items).toHaveLength(2)
      }
})

it('20C　木壁の破損で軸は足元へ落ち、同じ矢を一度だけ回収できる', () => {
  const g = savedVillage()
  const wall: Prop = {
    ...pos(g.player),
    x: g.player.x + 1,
    kind: 'wall',
    id: 'wall',
    name: '木壁',
    w: 0.22,
    h: 1,
    hp: 60,
    items: [],
  }
  g.props = [wall]
  g.shots = [{ ...pos(g.player), dx: 1, dy: 0, item: 'bow', range: 18 }]
  projectiles(g)
  const bag = g.props[1]!
  expect(bag.pin?.face).toBe(wall.id)
  breakPart(g, wall, 60)
  expect(bag.shaft).toBeCloseTo(0.13)
  expect(bag.pin).toBeUndefined()
  expect(bag.items).toHaveLength(1)
})

it('20C・23　谷の北端と東端で戸の木口に射た矢は開いたまま保存でき、閉じれば元の位置に戻る', () => {
  for (const east of [false, true]) {
    const g = savedVillage()
    g.generatorVersion = generatorVersion
    g.player.items = [{ ...stack('hammer', 'mallet'), slot: 'hand' }]
    const site = { x: east ? 3070.5 : 10.5, y: east ? 10.5 : 1.5, floor: 0 }
    const hand = east ? { x: 3070, y: 10.5 } : { x: 10.5, y: 2 }
    Object.assign(g.player, hand)
    for (const part of ['floor', 'door'] as const) {
      const { b, error } = preview(g, part, site, east ? 1 : 0)
      expect(error).toBe('')
      addProp(g, { ...b, id: part })
    }
    const gate = g.props.find((b) => b.kind === 'door')!
    const line = east ? { dx: 0, dy: -1 } : { dx: -1, dy: 0 }
    Object.assign(g.player, { x: gate.x - line.dx * 2, y: gate.y - line.dy * 2 })
    g.shots = [{ ...pos(g.player), ...line, item: 'bow', range: 10 }]
    for (let i = 0; i < 5; i++) projectiles(g)
    const bag = g.props.find((b) => b.pin)!
    expect(bag.pin?.face).toBe(gate.id)
    const original = pos(bag)
    Object.assign(g.player, hand)
    door(g, gate)
    expect(gate.open).toBe(true)
    const restored = parse(JSON.stringify(g))
    const arrow = restored.props.find((b) => b.id === bag.id)!
    const tip = pinned(restored, arrow)!
    expect(east ? tip.x : tip.y).toBe(east ? 3072 : 0)
    door(
      restored,
      restored.props.find((b) => b.id === gate.id)!,
    )
    expect(pos(arrow)).toEqual(original)
  }
})
