import { layout } from './layouts'
import { crateSlots, description, stack } from '../game/catalog'
import { region, type House, type Kind, type Prop } from '../game/model'
import { crossings } from './terrain'
import { depthOf, frontWidth, lotPoint, sideways, streetPoint } from './frontage'

type Draw = (id: string, purpose: string, index?: number) => number
type Put = (kind: Kind, name: string, x: number, y: number, w: number, h: number) => Prop
type Condition = NonNullable<House['history']>

// 収納そのものに入る品と、この家で使っていた品は別に絞る。
// 住人が去った後にプレイヤーが収納する品には適用しない。
const accepts: Record<string, string[]> = {
  食器棚: [
    'pot',
    'flask',
    'knife',
    'bread',
    'apple',
    'meat',
    'grain',
    'fish',
    'flour',
    'cloth',
    'clean',
  ],
  寝箱: ['cloth', 'linen', 'shoes', 'coat', 'leather', 'bag', 'clean'],
  薬棚: ['cloth', 'clean', 'pot'],
  道具棚: [
    'flint',
    'nail',
    'whetstone',
    'mallet',
    'iron',
    'rope',
    'axe',
    'staff',
    'sledge',
    'hammer',
    'crossbow',
    'bolt',
    'knife',
    'javelin',
  ],
  武器架: [
    'club',
    'bow',
    'arrow',
    'leather',
    'poleaxe',
    'mail',
    'greatsword',
    'longbow',
    'bill',
    'buckler',
    'helmet',
    'sword',
    'shield',
    'bolt',
    'mace',
    'spear',
    'sling',
    'javelin',
    'whetstone',
    'crossbow',
    'staff',
  ],
  薪置き: ['wood', 'straw', 'branch', 'plank', 'torch', 'flint'],
  旅袋: [
    'bag',
    'pack',
    'flask',
    'bread',
    'meat',
    'apple',
    'flint',
    'cloth',
    'torch',
    'rope',
    'arrow',
    'bolt',
  ],
  木箱: [
    'wheel',
    'rope',
    'nail',
    'plank',
    'wood',
    'straw',
    'grain',
    'iron',
    'pot',
    'flour',
    'flask',
    'pack',
    'torch',
    'bag',
    'cloth',
    'leather',
    'fish',
    'mallet',
  ],
}

type Room = {
  rack: string
  // 保証武器のある最初の家だけ別の棚を使う。
  firstRack?: string
  entrance?: string
  store?: boolean
  fixed?: string[]
  food?: string[]
  tools?: string[]
  stock?: string[]
}
// 区画の最初の一棟では保証品を先取りする。教会と施療棟の残りはchurch.tsで配置。
const rooms: Record<string, Room> = {
  製材所: {
    rack: '道具棚',
    entrance: '薪置き',
    store: true,
    fixed: ['axe'],
    tools: ['mallet', 'whetstone'],
    stock: ['plank', 'wood', 'nail', 'flint'],
  },
  小屋: {
    rack: '道具棚',
    firstRack: '武器架',
    entrance: '薪置き',
    fixed: ['club'],
    stock: ['branch', 'wood', 'coat', 'flint'],
  },
  猟師宅: {
    rack: '武器架',
    entrance: '旅袋',
    fixed: ['bow', 'arrow', 'leather'],
    food: ['meat'],
    tools: ['whetstone'],
    stock: ['arrow', 'leather', 'flask'],
  },
  兵舎: {
    rack: '武器架',
    entrance: '旅袋',
    fixed: ['poleaxe', 'mail'],
    food: ['meat', 'bread'],
    tools: ['whetstone'],
    stock: ['arrow', 'bolt', 'coat', 'shoes'],
  },
  塔: {
    rack: '道具棚',
    firstRack: '武器架',
    entrance: '薪置き',
    fixed: ['greatsword'],
    stock: ['wood', 'torch', 'flint', 'coat'],
  },
  門楼: {
    rack: '武器架',
    entrance: '旅袋',
    fixed: ['longbow', 'arrow'],
    food: ['meat'],
    tools: ['whetstone'],
    stock: ['bolt', 'pack', 'torch'],
  },
  作業場: {
    rack: '道具棚',
    entrance: '木箱',
    store: true,
    tools: ['mallet', 'whetstone'],
    stock: ['iron', 'nail', 'wood', 'rope'],
  },
  炉屋: {
    rack: '道具棚',
    entrance: '薪置き',
    store: true,
    tools: ['mallet', 'flint'],
    stock: ['iron', 'wood', 'torch'],
  },
  工房: {
    rack: '道具棚',
    entrance: '木箱',
    store: true,
    fixed: ['hammer', 'whetstone'],
    tools: ['whetstone', 'mallet'],
    stock: ['iron', 'nail', 'wood'],
  },
  坑夫宅: {
    rack: '道具棚',
    entrance: '旅袋',
    fixed: ['javelin'],
    food: ['meat', 'bread'],
    tools: ['mallet'],
    stock: ['iron', 'torch', 'shoes', 'flask'],
  },
  農家: {
    rack: '食器棚',
    entrance: '旅袋',
    fixed: ['knife', 'bread', 'clean', 'cloth'],
    food: ['bread', 'apple', 'meat'],
    tools: ['knife'],
    stock: ['grain', 'pot', 'linen', 'cloth', 'wood'],
  },
  納屋: {
    rack: '道具棚',
    entrance: '薪置き',
    store: true,
    fixed: ['staff', 'axe', 'mallet', 'nail', 'plank', 'wood', 'straw', 'wheel', 'torch', 'pack'],
    tools: ['mallet', 'flint'],
    stock: ['wood', 'straw', 'plank', 'bag', 'grain'],
  },
  詰所: {
    rack: '武器架',
    entrance: '旅袋',
    fixed: ['sword', 'shield', 'bolt', 'arrow'],
    food: ['bread', 'meat'],
    tools: ['whetstone'],
    stock: ['arrow', 'bolt', 'pack'],
  },
  粉屋: {
    rack: '道具棚',
    entrance: '食器棚',
    store: true,
    fixed: ['sledge', 'grain', 'flour'],
    food: ['bread'],
    tools: ['mallet'],
    stock: ['grain', 'flour', 'cloth'],
  },
  教会: { rack: '武器架', fixed: ['mace'] },
  施療棟: { rack: '薬棚', fixed: ['clean', 'cloth', 'pot'] },
  家屋: {
    rack: '食器棚',
    entrance: '旅袋',
    food: ['bread', 'apple'],
    tools: ['knife'],
    stock: ['linen', 'coat', 'shoes', 'pot'],
  },
  店: {
    rack: '食器棚',
    entrance: '旅袋',
    store: true,
    food: ['apple', 'meat', 'bread'],
    tools: ['knife'],
    stock: ['cloth', 'flour', 'rope', 'pot'],
  },
  倉庫: {
    rack: '道具棚',
    entrance: '木箱',
    store: true,
    fixed: ['crossbow', 'bolt'],
    tools: ['mallet'],
    stock: ['rope', 'plank', 'iron', 'nail'],
  },
  渡守小屋: {
    rack: '道具棚',
    firstRack: '武器架',
    entrance: '旅袋',
    fixed: ['spear'],
    food: ['bread'],
    stock: ['flask', 'rope', 'torch'],
  },
  漁師宅: {
    rack: '道具棚',
    firstRack: '武器架',
    entrance: '食器棚',
    fixed: ['sling'],
    food: ['fish', 'meat'],
    tools: ['knife'],
    stock: ['grain', 'flask', 'pot', 'cloth'],
  },
  舟小屋: {
    rack: '道具棚',
    entrance: '木箱',
    store: true,
    tools: ['mallet'],
    stock: ['rope', 'plank', 'wood', 'nail'],
  },
}
const bundles: Record<string, number> = {
  arrow: 6,
  bolt: 4,
  plank: 2,
  nail: 8,
  cloth: 2,
  straw: 2,
  grain: 3,
  wood: 2,
}

export type Interior = {
  home: House
  shelf: Prop
  containers: Prop[]
  reserved: readonly string[]
  state: Condition
}
function supply(
  to: Prop,
  item: string,
  draw: Draw,
  state: Condition,
  guaranteed = false,
  count = bundles[item] ?? 1,
) {
  if (to.items.length >= crateSlots) throw new Error('初期の収納が満杯 ' + to.id)
  const s = stack(to.id + '-i' + to.items.length, item, count)
  // 略奪で残された刃物ほど使い込まれている。初動の小刀と公開施設の道具は新品。
  if (s.wear > 0 && to.house !== 'D-h0' && to.house !== 'D-h3') {
    const rest = state === 'raid' ? 0.2 : state === 'moved' ? 0.35 : 0.65
    s.wear = Math.ceil(
      s.wear * (Math.max(guaranteed ? 0.5 : 0, rest) + 0.29 * draw(to.id, 'wear-' + item)),
    )
  }
  to.items.push(s)
}

const starter = ['wood', 'pot', 'straw', 'grain', 'flask']
export function guarantees(home: House, first: boolean): readonly string[] {
  const fixed =
    home.id.startsWith('E-') && home.name === '門楼'
      ? ['bill', 'buckler', 'helmet']
      : rooms[home.name]!.fixed
  const items = first ? (fixed ?? []) : []
  return home.id === 'D-h0' ? [...starter, ...items] : items
}

export function furnish(
  home: House,
  first: boolean,
  state: Condition,
  put: Put,
  draw: Draw,
  roll = draw(home.id, 'layout'),
): Interior {
  const { id, name } = home
  home.history = state
  const start = id === 'D-h0'
  const spec = rooms[name]!
  const side = start || !spec.entrance || draw(id, 'cupboard') < 0.5 ? 1 : -1
  // 間取りは間口7 m、奥行き7 mを基準に組む。広い家では壁際の家具を壁へ寄せる。
  const turned = sideways(home)
  const wide = spec.entrance ? Math.min(0.5, (frontWidth(home) - 7) / 2) : 0,
    deep = spec.entrance ? (depthOf(home) - 7) / 2 : 0
  function place(kind: Kind, label: string, x: number, y: number, w: number, h: number) {
    // 部屋の中央から手が届く範囲までしか離さない。
    const push = Math.abs(x) > 1.8 ? Math.max(0, Math.min(wide, 1.95 + w / 2 - Math.abs(x))) : 0
    const across = side * (x + Math.sign(x) * push),
      depth = y + (Math.abs(y) > 1.4 ? Math.sign(y) * deep : 0)
    const spot = lotPoint(home, across, depth)
    const p = put(kind, label, spot.x, spot.y, turned ? h : w, turned ? w : h)
    p.house = id
    return p
  }
  const plan = spec.entrance ? layout(home, !!spec.store, roll) : undefined
  const [x, y] = plan?.shelf ?? (name === '教会' ? [-4, 3] : [-2, -3.5])
  const rack = first ? (spec.firstRack ?? spec.rack) : spec.rack
  const shelf = place('shelf', rack, x, y, 1.5, 0.7)
  const containers = [shelf]
  if (spec.entrance && plan) {
    if (!plan.bed) containers.push(place('crate', '木箱', ...plan.chest, 1.6, 1.1))
    else {
      place('bed', '寝具', ...plan.bed, 1.1, 1.8)
      containers.push(place('crate', '寝箱', ...plan.chest, 1.18, 0.62))
    }
    place('hearth', '炉', ...plan.hearth, 1, 1)
    // 二つ目の寝台も必ず収納を置いた後。順番で決まる収納IDと中身を保つ。
    const bench = place(
      spec.entrance === '食器棚' ? 'shelf' : 'crate',
      start ? '木箱' : spec.entrance,
      ...plan.bench,
      1.5,
      0.86,
    )
    containers.push(bench)
    if (plan.bunk) place('bed', '寝具', ...plan.bunk, 1.1, 1.8)
  }
  const reserved = guarantees(home, first)
  for (const item of reserved) {
    const order = containers.length === 1 ? [shelf] : [shelf, containers[2]!, containers[1]!]
    const dest =
      start && starter.includes(item)
        ? containers[2]
        : order.find((p) => accepts[p.name]!.includes(item))
    if (!dest) throw new Error(name + 'に置けない保証品 ' + item)
    supply(dest, item, draw, state, true)
  }
  return { home, shelf, containers, reserved, state }
}

type Site = Pick<Interior, 'home' | 'containers' | 'reserved'>
type KindOfSupply = 'food' | 'tools' | 'stock'
type Ticket = {
  furniture: Prop[]
  state: Condition
  item: string
  rank: number
  amount: number
  order: number
  reserved: boolean
}
type Allowance = { fixed: number; total: number }
const sturdy = new Set(['pot', 'plank', 'cloth', 'linen', 'wood'])

function share(block: Site[], draw: Draw, kind: KindOfSupply) {
  const key = block[0]!.home.id
  const count =
    kind === 'tools'
      ? 1 + Math.floor(draw(key, 'budget-tools') * 2)
      : 4 + Math.floor(draw(key, 'budget-' + kind) * 4)
  const size = block.length
  // 農家四軒に4〜7食、工具1〜2個。端数を確率で足し、被害は食数に一度だけ反映。
  const units = (count * size) / 4
  if (kind === 'stock') return Math.round(units)
  const full =
    Math.floor(units) +
    Number(!Number.isInteger(units) && draw(key, 'budget-' + kind, 1) < units % 1)
  const raids = kind === 'food' ? block.filter((r) => r.home.history === 'raid').length : 0
  return Math.ceil((full * (2 * size - raids)) / (2 * size))
}

// 先に保証分を品目ごとに予約し、残りを家の状態で配る前に品目別の総量を決める。
// 同じ品を置ける家具が多い家も候補一つ。抽選の鍵は既存の家と品目の組を保つ。
export function allotments(block: Site[], draw: Draw) {
  const budget = new Map<string, Allowance>()
  const choices: Ticket[] = []
  for (const room of block)
    for (const item of room.reserved) {
      const fixed = (budget.get(item)?.fixed ?? 0) + (bundles[item] ?? 1)
      budget.set(item, { fixed, total: fixed })
    }
  const spec = rooms[block[0]!.home.name]!
  if (block.length === 1 && block[0]!.home.id === 'D-h0') return { budget, choices }
  for (const kind of ['food', 'tools', 'stock'] as const) {
    const pool = spec[kind]
    if (!pool) continue
    const stock = kind === 'stock'
    const fishing = pool.includes('fish')
    const portions = kind === 'food' && (pool.length === 1 || fishing)
    let count = share(block, draw, kind)
    // 食数と工具数は保証分も合わせた個数。矢束や薪などは同じ品の予算だけを充てる。
    if (!stock)
      count = Math.max(0, count - pool.reduce((n, item) => n + (budget.get(item)?.fixed ?? 0), 0))
    if (!count) continue
    const tickets: Ticket[] = []
    for (const { home, containers, reserved: items } of block) {
      for (const item of pool) {
        const reserved = items.includes(item)
        if (reserved && !stock) continue
        if (!reserved && home.id === 'D-h0') continue
        const furniture = containers.filter((p) => accepts[p.name]!.includes(item))
        if (!furniture.length) continue
        let rank = -Math.log(1 - draw(home.id, 'stock-' + item))
        // 家の状態にかかわらず残りやすい資材を4、携帯品を3とする。
        if (stock && sturdy.has(item)) rank *= 3 / 4
        const ticket = {
          furniture,
          state: home.history!,
          item,
          rank,
          amount: bundles[item] ?? 1,
          reserved,
          order: stock ? 2 : kind === 'tools' ? 1 : 0,
        }
        if (fishing && item === 'meat') {
          // 旅の干し肉は食数に余裕がある区画に一食まで。魚の半分の重み。
          if (count >= 3) tickets.push({ ...ticket, rank: rank * 2 })
          continue
        }
        tickets.push(ticket)
        if (portions)
          for (let i = 1; i < description(item).limit; i++) {
            rank -= Math.log(1 - draw(home.id, 'stock-' + item, i))
            tickets.push({ ...ticket, rank })
          }
      }
    }
    if (!tickets.length) continue
    tickets.sort((a, b) => a.rank - b.rank)
    const requested = new Map<string, number>()
    for (const { item, amount } of tickets) {
      if (!count) break
      if (fishing && item === 'meat' && requested.has(item)) continue
      const n = Math.min(amount, count)
      requested.set(item, (requested.get(item) ?? 0) + n)
      count -= n
    }
    if (count) throw new Error('品目の候補が足りない ' + block[0]!.home.id)
    for (const [item, n] of requested) {
      const fixed = budget.get(item)?.fixed ?? 0
      budget.set(item, { fixed, total: stock ? Math.max(n, fixed) : fixed + n })
    }
    choices.push(...tickets.filter((t) => !t.reserved && requested.has(t.item)))
  }
  return { budget, choices }
}

function provision(block: Interior[], draw: Draw) {
  const { budget, choices } = allotments(block, draw)
  const remaining = new Map<string, number>()
  for (const [item, { total, fixed }] of budget) remaining.set(item, total - fixed)
  // 被害で鍋や板の残りやすさを変えても、別の品目の総量は変えない。
  for (const t of choices) {
    t.rank /= t.state === 'intact' ? 12 : sturdy.has(t.item) ? 8 : t.state === 'moved' ? 3 : 1
  }
  choices.sort((a, b) => a.order - b.order || a.rank - b.rank)
  const shipments = new Map<Prop, Map<string, number>>()
  for (const { furniture, item, amount } of choices) {
    const left = remaining.get(item)!
    if (!left) continue
    const n = Math.min(amount, left)
    // 当選した品の置き場が複数あるときだけ、家具を抽選する。
    const index =
      furniture.length === 1
        ? 0
        : Math.floor(draw(furniture[0]!.house!, 'place-' + item) * furniture.length)
    const dest = furniture[index]!
    const packages = shipments.get(dest) ?? new Map<string, number>()
    packages.set(item, (packages.get(item) ?? 0) + n)
    shipments.set(dest, packages)
    remaining.set(item, left - n)
  }
  for (const { containers, state } of block)
    for (const dest of containers) {
      const goods = shipments.get(dest)
      if (goods) for (const [item, amount] of goods) supply(dest, item, draw, state, false, amount)
    }
}

// 家具IDは家ごとの共通接頭辞と10進の通番。桁数を先に比較して
// 9→10でも配置順を維持し、候補列の並びだけでは中身が変わらないようにする。
export function orderedContainers(room: Interior) {
  return room.containers.toSorted(
    (a, b) => a.id.length - b.id.length || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0),
  )
}

type Plot = { home: House }
const west = (h: House) => h.x < crossings[0]!.x
// 版13の家並み。既に近所同士で配っている棟を保ってから遠い棟を分ける。
function rowsOfFour<T extends Plot>(homes: T[]): T[][] {
  const rows = homes.toSorted((a, b) => a.home.y - b.home.y || a.home.x - b.home.x)
  if (homes.length <= 4) return [rows]
  const columns = homes.toSorted((a, b) => a.home.x - b.home.x || a.home.y - b.home.y)
  const cut = 4 * Math.ceil((homes.length - 1) / 8)
  function splitCost(group: T[]) {
    let cost = 0
    for (let i = 0; i < cut; i++) {
      const a = group[i]!.home
      for (let j = cut; j < group.length; j++) {
        const b = group[j]!.home
        if (a.y === b.y && Math.abs(a.x - b.x) < 16) cost += 64
      }
    }
    return cost
  }
  const width = columns.at(-1)!.home.x - columns[0]!.home.x
  const height = rows.at(-1)!.home.y - rows[0]!.home.y
  const order = width - splitCost(columns) > height * 1.5 - splitCost(rows) ? columns : rows
  return [...rowsOfFour(order.slice(0, cut)), ...rowsOfFour(order.slice(cut))]
}

// 玄関が出る通りを基準に、二つ隣の街路まで、東西と南北の合計で64 m以内。
// 片端から順に連結すると遠くの家が同居するため、全ての戸の組を比べる。
export function stockBlocks<T extends Plot>(homes: T[]): T[][] {
  if (!homes.length) return []
  const area = region(homes[0]!.home)
  function span(a: T[], b: T[]) {
    if (a.length + b.length > 4) return Infinity
    let far = 0
    for (const { home: p } of a)
      for (const { home: q } of b) {
        if (area === 'D' && west(p) !== west(q)) return Infinity
        const from = streetPoint(p),
          to = streetPoint(q)
        far = Math.max(far, Math.abs(from.x - to.x) + Math.abs(from.y - to.y))
      }
    return far
  }
  // 最も近い組からまとめる。端数を別の家並みと合わせるのも同じ条件。
  function join(groups: T[][]) {
    for (;;) {
      let best = Infinity,
        left = -1,
        right = -1
      for (let i = 0; i < groups.length; i++)
        for (let j = i + 1; j < groups.length; j++) {
          const d = span(groups[i]!, groups[j]!)
          if (d <= 64 && d < best) {
            best = d
            left = i
            right = j
          }
        }
      if (left < 0) break
      groups[left]!.push(...groups[right]!)
      groups.splice(right, 1)
    }
    for (const group of groups) group.sort((a, b) => a.home.y - b.home.y || a.home.x - b.home.x)
    return groups
  }
  return join(rowsOfFour(homes).flatMap((row) => join(row.map((h) => [h]))))
}

export function distribute(interiors: Interior[], draw: Draw) {
  const sorted = interiors.toSorted((a, b) => (a.home.id < b.home.id ? -1 : 1))
  const groups = new Map<string, Interior[]>()
  for (const room of sorted) {
    const key = room.home.id[0] + room.home.name
    const group = groups.get(key) ?? []
    group.push({ ...room, containers: orderedContainers(room) })
    groups.set(key, group)
  }
  for (const group of groups.values())
    for (const block of stockBlocks(group)) provision(block, draw)
}
