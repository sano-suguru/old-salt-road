import { expect, test } from 'vitest'
import { capacity, mass, slots, stack, validLoadout } from '../src/game/catalog'
import { exchangePlan, swap, transfer, transferPlan } from '../src/game/inventory'
import { use } from '../src/game/items'
import { distance, pos, type Game, type Prop, type Stack } from '../src/game/model'
import { respawn, start, step } from '../src/game/simulation'
import { parse } from '../src/save/check'
import { choices, reach } from '../src/ui/interact'
import { projection } from '../src/view/projection'
import { generateWithSurvey } from '../src/world/land'
import { savedVillage } from './saveFixture'

// 画面方位30°のまま、製品版と同じキーの組み合わせで進む。壁で止まった分は数えない。
function walk(g: Game, x: number, y: number, ticks: number) {
  const input = {
    ...projection(30, 16).unproject(x, y, 0),
    aim: g.spawn,
    run: false,
    attack: false,
    guard: false,
    push: false,
  }
  let metres = 0
  for (let i = 0; i < ticks; i++) {
    const from = pos(g.player)
    step(g, input)
    metres += distance(g.player, from)
  }
  return metres
}

test('G03　最遠例の種0を全職で歩き、井戸と農家の小刀・食料・布・寝台に手が届く', () => {
  const { land, metrics } = generateWithSurvey(0)
  for (const job of ['従士', '弓兵', '工兵', '修道騎士'] as const)
    for (const bag of [false, true]) {
      const g = start(structuredClone(land), 0, job)
      const p = g.player
      // 上着を先に、肩袋を最後に。支給品も世界に残したまま始める。
      for (const s of p.items.toReversed()) if (s.slot !== 'bag') transfer(g, s.id, null)
      if (!bag) transfer(g, 'start-bag', null)
      expect(p.items.map((s) => s.item)).toEqual(bag ? ['bag'] : [])
      expect(g.props.filter((b) => b.name === '置いた荷')).toHaveLength(bag ? 9 : 10)

      let shelf: Prop | undefined
      const interact = (id: string, name?: string) => {
        const t = reach(g)[0]!
        expect(t.id).toBe(id)
        const list = choices(g, t, (b) => {
          shelf = b
        })
        const action = name ? list.find((o) => o.name === name) : list[0]
        expect(action).toBeDefined()
        action!.start()
      }
      const well = walk(g, -1, -1, 40)
      const water = p.water
      interact(metrics.wellId)
      expect(p.water).toBeCloseTo(water + 25)
      walk(g, 0, 0, 4)
      const front = well + walk(g, 1, 0, 56)
      interact('D-h0-0')
      const inside = front + walk(g, 1, -1, 28)
      interact('D-h0-0')
      expect(g.props.find((b) => b.id === 'D-h0-0')!.open).toBe(false)
      const kitchen = inside + walk(g, 1, -1, 28) + walk(g, -1, -1, 24)
      interact(metrics.shelfId)
      expect(shelf?.id).toBe(metrics.shelfId)
      const box = shelf!
      const supplies = structuredClone(box.items)
      for (const item of ['bread', 'clean', 'cloth', 'knife']) {
        const s = supplies.find((row) => row.item === item)!
        transfer(g, s.id, box)
        if (bag || item === 'knife') {
          expect(box.items.some((row) => row.id === s.id)).toBe(false)
          expect(p.items.find((row) => row.id === s.id)).toEqual(bag ? s : { ...s, slot: 'hand' })
        } else {
          expect(g.notice).toContain('肩袋')
          expect(box.items).toEqual(supplies)
          expect(p.items).toHaveLength(0)
        }
      }
      if (bag) {
        const food = p.food
        use(g, p.items.find((s) => s.item === 'bread')!.id)
        expect(p.food).toBeCloseTo(food + 25)
      }
      const bed = kitchen + walk(g, 1, 0, 32)
      interact(metrics.bedId, '1時間休む')
      walk(g, 0, 0, 32)
      expect(p.rest).toBe(4500 - 32)
      expect(p.restBed).toBe(metrics.bedId)
      expect(p.hp).toBe(100)
      expect(g.tick).toBe(244)
      expect([well, front, kitchen, bed].map((m) => Number(m.toFixed(3)))).toEqual([
        2.933, 7.04, 12.907, 15.253,
      ])
    }
})

function stock(item: string, carried: Stack[] = []) {
  const g = savedVillage()
  g.player.items = carried
  const shelf = g.props[0]!
  shelf.x++
  shelf.items = [stack('found', item)]
  return { g, shelf }
}
function load(bag: string, n: number): Stack[] {
  return [
    { ...stack('pouch', bag), slot: 'bag' },
    ...Array.from({ length: n }, (_, i) => stack('pot' + i, 'pot')),
  ]
}
test('06・10・24A　袋の最終枠まで優先し、満杯か袋なしの時だけ小物を主手へ。長物と大物は従来の欄', () => {
  for (const item of ['knife', 'crudeKnife', 'mallet', 'crudeMallet', 'sling', 'sword', 'plank']) {
    for (const carried of [[], load('bag', 7), load('bag', 8), load('pack', 12)]) {
      const { g, shelf } = stock(item, carried)
      const before = structuredClone(g)
      const plan = transferPlan(g, 'found', shelf)
      const slot =
        item === 'sword'
          ? 'back'
          : item === 'plank' || slots(carried) === capacity(carried)
            ? 'hand'
            : undefined
      expect(plan.error).toBe('')
      expect(plan.slot).toBe(slot)
      expect(g).toEqual(before)
      transfer(g, 'found', shelf)
      expect(g.player.items).toEqual(plan.carrying)
      expect(g.player.items.find((s) => s.id === 'found')?.slot).toBe(slot)
      expect(validLoadout(g.player.items)).toBe(true)
      expect(shelf.items).toHaveLength(0)
      transfer(g, 'found', shelf)
      expect(shelf.items).toEqual(before.props[0]!.items)
      expect(g.player.items).toEqual(carried)
    }
  }
})

function blocked(item: string, carried: Stack[], reason: string) {
  const { g, shelf } = stock(item, carried)
  const before = structuredClone(g)
  expect(transferPlan(g, 'found', shelf).error).toContain(reason)
  transfer(g, 'found', shelf)
  expect(g.notice).toContain(reason)
  expect(g.player.items).toEqual(before.player.items)
  expect(shelf.items).toEqual(before.props[0]!.items)
  expect(g.serial).toBe(before.serial)
}
test('10　主手を奪わない。小盾と小刀を持てても投石紐には両手、荷車では両手を空けておく', () => {
  const hand = { ...stack('sword', 'sword'), slot: 'hand' } as const
  const off = { ...stack('guard', 'buckler'), slot: 'off' } as const
  blocked('knife', [hand], '主手を空けるか肩袋を背負う')
  blocked('knife', [...load('bag', 8), hand], '主手と袋に空きがない')
  blocked('sling', [off], '両手が必要')
  const { g, shelf } = stock('knife', [off])
  transfer(g, 'found', shelf)
  expect(g.player.items).toEqual([off, { ...stack('found', 'knife'), slot: 'hand' }])
  swap(g)
  expect(g.player.items[1]!.slot).toBe('back')
  swap(g)
  expect(g.player.items[1]!.slot).toBe('hand')

  const { g: riding, shelf: cart } = stock('knife')
  cart.kind = 'cart'
  riding.player.ride = cart.id
  transfer(riding, 'found', cart)
  expect(riding.notice).toContain('荷車を放して')
  expect(cart.items).toHaveLength(1)
  expect(riding.player.items).toHaveLength(0)
  expect(exchangePlan(stock('knife').g, {}, { crudeKnife: 1 }).error).toContain('肩袋')
})

test('10　満杯の肩袋を外せず、手に取る重さも26 kgまで', () => {
  const heavy = load('bag', 4)
  for (let i = 0; i < 3; i++) heavy.push(stack('mail' + i, 'mail'))
  blocked('knife', [...heavy, stack('cloth', 'cloth')], '26 kg')
  const { g, shelf } = stock('knife', [...heavy, stack('key', 'key')])
  expect(mass(g.player.items)).toBe(25650)
  expect(transferPlan(g, 'pouch', null).error).toContain('中身')
  transfer(g, 'found', shelf)
  expect(mass(g.player.items)).toBe(26000)
  expect(g.player.items.at(-1)?.slot).toBe('hand')
})

test('11・23　主手のまま倒れ、職を変えて肩袋を置いた後も元の一本を死亡袋から回収できる', () => {
  const { g, shelf } = stock('knife')
  shelf.items[0]!.wear = 17
  transfer(g, 'found', shelf)
  Object.assign(g.player, { hp: 1, bleeding: true, bleedTicks: 89 })
  walk(g, 0, 0, 1)
  const next = parse(JSON.stringify(g))
  const death = next.props.find((b) => b.name === '死亡袋')!
  const blade = { ...stack('found', 'knife'), wear: 17 }
  expect(death.items).toEqual([blade])
  respawn(next, '工兵')
  expect(next.player.items.map((s) => s.item)).toEqual(['rough', 'bag'])
  transfer(next, next.player.items.find((s) => s.slot === 'bag')!.id, null)
  transfer(next, 'found', death)
  const after = parse(JSON.stringify(next))
  expect(after.player.items.filter((s) => s.item === 'knife')).toEqual([{ ...blade, slot: 'hand' }])
  expect(after.props.some((b) => b.items.some((s) => s.id === 'found'))).toBe(false)
  expect(after.props.some((b) => b.name === '死亡袋' && b.hp)).toBe(false)
})
