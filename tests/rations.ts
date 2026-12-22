import assert from 'node:assert/strict'
import { crateSlots, validStack } from '../src/game/catalog'
import type { House, Land, Prop } from '../src/game/model'
import { allotments, guarantees, stockBlocks } from '../src/world/interiors'
import { worldRoll } from '../src/world/random'
import { furnitureVersion } from '../src/world/version'

// 14。生の魚も一食。粉と穀物、教会の救済品、手荷物や地下の備蓄は別。
const kitchens = new Set([
  '猟師宅',
  '兵舎',
  '門楼',
  '坑夫宅',
  '農家',
  '詰所',
  '粉屋',
  '家屋',
  '店',
  '渡守小屋',
  '漁師宅',
])
const hours = new Map([
  ['bread', 48],
  ['fish', 12],
  ['meat', 168],
  ['apple', 0],
])

// 最初の一棟には地域の保証武器。他の家ではその仕事で使える道具だけが奥の棚に入る。
const workrooms = new Map<string, readonly [string, string]>([
  ['小屋', ['club', 'flint']],
  ['塔', ['greatsword', 'flint']],
  ['漁師宅', ['sling', 'knife']],
  ['渡守小屋', ['spear', 'rope']],
] as const)

export function checkRations(g: Land, seed: number) {
  let spares = 0
  const containers = new Map<string, Prop[]>()
  const storages = new Map<string, Set<string>>()
  const groups = new Map<string, { home: House }[]>()
  const meals = new Map<string, number>()
  const fronts = new Map<string, number>()
  const fisher = new Set<string>()
  const dried = new Set<string>()
  for (const home of g.houses) {
    if (home.name === '教会' || home.name === '施療棟') continue
    const key = home.id[0] + home.name
    const group = groups.get(key) ?? []
    group.push({ home })
    groups.set(key, group)
    if (home.name === '漁師宅') fisher.add(home.id)
  }
  for (const b of g.props) {
    if (b.kind === 'door' && b.house && !b.barred) fronts.set(b.house, b.y)
    const owner = b.id.endsWith('-fuel') ? b.id.slice(0, -5) : b.house
    if (!owner || b.floor || (b.kind !== 'crate' && b.kind !== 'shelf')) continue
    assert(b.items.length <= crateSlots, b.id)
    const shelves = containers.get(owner) ?? []
    shelves.push(b)
    containers.set(owner, shelves)
    const items = storages.get(owner) ?? new Set<string>()
    storages.set(owner, items)
    for (const s of b.items) {
      assert(!items.has(s.item) && validStack(s), s.id)
      items.add(s.item)
      if (s.item === 'bandage') {
        assert(owner.startsWith('D-'), b.id)
        spares += s.count
      }
      const duration = hours.get(s.item)
      if (duration === undefined) continue
      if (duration)
        assert(
          s.expires?.every((t) => t === 50400 + duration * 3600),
          s.id,
        )
      if (fisher.has(owner)) {
        assert.equal(b.name, '食器棚')
        assert(s.item === 'fish' || s.item === 'meat')
        if (s.item === 'meat') {
          assert.equal(s.count, 1)
          dried.add(owner)
        }
      }
      meals.set(owner, (meals.get(owner) ?? 0) + s.count)
    }
  }
  assert.equal(spares, 1, '予備の包帯')
  const work: Record<string, number> = {}
  for (const group of groups.values()) {
    // 生成時の一棟目は地域内の通番の最小値。家や収納の列挙順とは独立に調べる。
    const first = group.reduce((a, b) =>
      Number(a.home.id.slice(3)) < Number(b.home.id.slice(3)) ? a : b,
    ).home
    const workshop = workrooms.get(first.name)
    if (workshop) {
      const [weapon, item] = workshop
      work[first.name] = 0
      for (const { home } of group) {
        const racks = containers
          .get(home.id)!
          .filter((b) => b.kind === 'shelf' && b.name !== '食器棚')
        assert.equal(racks.length, 1, home.id)
        const b = racks[0]!
        if (home === first) {
          assert(b.name === '武器架' && b.items.some((i) => i.item === weapon), home.id)
        } else {
          assert(b.name === '道具棚' && b.items.every((i) => i.item === item), home.id)
          if (b.items.length) work[first.name]!++
        }
      }
    }
    for (const block of stockBlocks(group)) {
      const placeId = block[0]!.home.id
      // 地割りを使わず実際の戸が面する通りを比べる。
      assert(block.length <= 4)
      const lane = (h: House) => {
        const y = fronts.get(h.id)!
        return y + 4.5 * Math.sign(y - h.y)
      }
      for (const { home: a } of block)
        for (const { home: b } of block) {
          if (placeId.startsWith('D-')) assert.equal(a.x < 561, b.x < 561, '対岸と共有 ' + placeId)
          const across = Math.abs(lane(a) - lane(b))
          assert(across <= 34 && across + Math.abs(a.x - b.x) <= 64, '備蓄が遠い ' + placeId)
        }
      // 14・16A。家具の中身から予算を逆算せず、確定した地割り・用途・種から再計算する。
      const sites = block.map(({ home }) => ({
        home,
        reserved: guarantees(home, home === first),
        containers: containers.get(home.id)!,
      }))
      const { budget: plan } = allotments(sites, (id, purpose, index = 0) =>
        worldRoll(g.layoutSeed ?? seed, {
          version: furnitureVersion,
          regionId: id[0]!,
          placeId: id,
          purpose,
          index,
        }),
      )
      const amounts = new Map<string, number>()
      for (const room of sites) {
        for (const item of room.reserved)
          assert(storages.get(room.home.id)?.has(item), '保証品 ' + room.home.id + ' ' + item)
        for (const b of room.containers)
          for (const s of b.items) {
            if (s.item === 'bandage') continue
            assert(plan.has(s.item), '予算外 ' + b.id + ' ' + s.item)
            amounts.set(s.item, (amounts.get(s.item) ?? 0) + s.count)
          }
      }
      for (const [item, { fixed, total }] of plan) {
        assert(total >= fixed, '保証不足 ' + placeId + ' ' + item)
        assert.equal(
          amounts.get(item) ?? 0,
          total,
          (hours.has(item) ? '食数 ' : '品目別予算 ') + placeId + ' ' + item,
        )
      }
      if (!kitchens.has(block[0]!.home.name)) continue
      const budget = (purpose: string, min: number, span: number) => {
        const roll = (index: number) =>
          worldRoll(g.layoutSeed ?? seed, {
            version: furnitureVersion,
            regionId: placeId[0]!,
            placeId,
            purpose,
            index,
          })
        const quarters = (min + Math.floor(roll(0) * span)) * block.length
        if (purpose === 'budget-stock') return Math.round(quarters / 4)
        return Math.floor(quarters / 4) + Number(4 * roll(1) < quarters % 4)
      }
      const full = budget('budget-food', 4, 4)
      const shares = block.reduce((n, { home }) => n + (home.history === 'raid' ? 1 : 2), 0)
      const total = block.reduce((n, { home }) => n + (meals.get(home.id) ?? 0), 0)
      const start = block.some(({ home }) => home.id === 'D-h0')
      assert.equal(
        total,
        start && block.length === 1 ? 1 : Math.ceil((full * shares) / (2 * block.length)),
        '食数 ' + placeId,
      )
      if (block[0]!.home.name === '農家') {
        // 14。追加した屋外収納も含め、品目ごとの保証分を除いた支給は同じ区画枠の内側。
        let ordinary = 0
        for (const { home, containers: shelves } of sites) {
          if (home.id !== 'D-h0')
            for (const b of shelves)
              for (const s of b.items)
                if (['pot', 'linen', 'wood', 'grain', 'cloth'].includes(s.item)) ordinary += s.count
          const rack = shelves.filter((b) => !b.house)
          assert.equal(rack.length, 1, home.id)
          const pile = rack[0]!
          assert(pile.kind === 'crate' && pile.name === '薪置き' && pile.hp > 0, pile.id)
          assert(
            pile.items.every((s) => s.item === 'wood' && s.count <= 2),
            pile.id,
          )
          assert.equal(
            pile.y,
            home.y - Math.sign(fronts.get(home.id)! - home.y) * (home.h / 2 + 0.5),
          )
          assert(
            pile.x + pile.w / 2 <= home.x - 1 && pile.x - pile.w / 2 > home.x - home.w / 2,
            pile.id,
          )
          if (home.id === 'D-h0') assert.equal(pile.items.length, 0, pile.id)
        }
        const general = budget('budget-stock', 4, 4)
        if (start) assert(ordinary <= general, placeId)
        else assert.equal(ordinary, general, placeId)
        const tools = block.filter(({ home }) => storages.get(home.id)?.has('knife')).length
        assert.equal(
          tools,
          Math.max(Number(start), budget('budget-tools', 1, 2)),
          '工具 ' + placeId,
        )
      }
      if (fisher.has(placeId))
        assert(block.filter(({ home }) => dried.has(home.id)).length <= (total >= 3 ? 1 : 0))
    }
  }
  return work
}
