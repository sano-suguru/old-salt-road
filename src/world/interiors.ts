import { layout } from './layouts'
import { crateSlots, description, stack } from '../game/catalog'
import { region, type House, type Kind, type Prop } from '../game/model'
import { centre, crossings } from './terrain'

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
    rack: '武器架',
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
    rack: '武器架',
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
    stock: ['grain', 'pot', 'linen', 'cloth'],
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
    rack: '武器架',
    entrance: '旅袋',
    fixed: ['spear'],
    food: ['bread'],
    stock: ['flask', 'rope', 'torch'],
  },
  漁師宅: {
    rack: '武器架',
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
  spec: Room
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

export function furnish(
  home: House,
  front: number,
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
  function place(kind: Kind, label: string, x: number, y: number, w: number, h: number) {
    const p = put(kind, label, home.x + side * x, home.y + front * y, w, h)
    p.house = id
    return p
  }
  const plan = spec.entrance ? layout(home, !!spec.store, roll) : undefined
  const [x, y] = plan?.shelf ?? (name === '教会' ? [-4, 3] : [-2, -3.5])
  const shelf = place('shelf', spec.rack, x, y, 1.5, 0.7)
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
    if (start)
      for (const item of ['wood', 'pot', 'straw', 'grain', 'flask'])
        supply(bench, item, draw, state, true)
  }
  if (first) {
    const fixed =
      id.startsWith('E-') && name === '門楼' ? ['bill', 'buckler', 'helmet'] : spec.fixed
    for (const item of fixed ?? []) {
      const placeOrder = containers.length === 1 ? [shelf] : [shelf, containers[2]!, containers[1]!]
      const dest = placeOrder.find((p) => accepts[p.name]!.includes(item))
      if (!dest) throw new Error(name + 'に置けない保証品 ' + item)
      supply(dest, item, draw, state, true)
    }
  }
  return { home, shelf, containers, spec, state }
}

type Choice = {
  dest: Prop
  item: string
  state: Condition
  priority: number
  weight: number
}

// 単品食では全戸に一つずつ配ると被害差が消える。家の重みで一食ずつ
// 順位を引き足し、同じ家・同じ品の当選分は期限を保った一束にする。
function portions(options: Choice[], count: number, draw: Draw, fishing: boolean) {
  const tickets = []
  const travel = fishing && count >= 3 ? options.find((o) => o.item === 'meat') : undefined
  for (const option of options) {
    const { dest, item, weight } = option
    // 漁師の旅支度。食器棚に残す干し肉は、一区画で最も優先度の高い一食まで。
    if (fishing && item === 'meat') {
      if (option === travel) tickets.push({ option, rank: option.priority * 2 })
      continue
    }
    let rank = option.priority
    tickets.push({ option, rank })
    for (let i = 1; i < description(item).limit; i++) {
      rank -= Math.log(1 - draw(dest.house!, 'stock-' + item, i)) / weight
      tickets.push({ option, rank })
    }
  }
  if (tickets.length < count) throw new Error('食料を置けない ' + options[0]?.dest.house)
  tickets.sort((a, b) => a.rank - b.rank)
  const servings = new Map<Choice, number>()
  for (const { option } of tickets.slice(0, count))
    servings.set(option, (servings.get(option) ?? 0) + 1)
  for (const [{ dest, item, state }, amount] of servings)
    supply(dest, item, draw, state, false, amount)
}

// 区画ごとに先に食数や道具の総数を決め、各収納の品目枠を重み付き非復元抽出する。
// 同じ用途でも鍵の掛かった建物や別の区画を介して予算を動かさない。
function provision(block: Interior[], draw: Draw, kind: 'food' | 'tools' | 'stock') {
  const pool = block[0]!.spec[kind]
  if (!pool) return
  const key = block[0]!.home.id
  const count =
    kind === 'tools'
      ? 1 + Math.floor(draw(key, 'budget-tools') * 2)
      : 4 + Math.floor(draw(key, 'budget-' + kind) * 4)
  const size = block.length
  // 一軒ごとに工具を切り上げず、四軒分の予算から端数の確率で一つ加える。
  // まとめて残る資材は最寄りの整数にし、食料は平時の食数を決めてから被害を引く。
  const share = (count * size) / 4
  let left = Math.round(share)
  if (kind !== 'stock' && !Number.isInteger(share))
    left = Math.floor(share) + Number(draw(key, 'budget-' + kind, 1) < share % 1)
  if (kind === 'food') {
    const raided = block.filter((r) => r.state === 'raid').length
    left = Math.ceil((left * (2 * size - raided)) / (2 * size))
  }
  const options = []
  for (const room of block) {
    const occupied = new Set<string>()
    for (const b of room.containers)
      for (const s of b.items)
        if (pool.includes(s.item)) {
          occupied.add(s.item)
          left -= s.count
        }
    if (room.home.id === 'D-h0') continue
    for (const item of pool) {
      if (occupied.has(item)) continue
      const sturdy = ['pot', 'plank', 'cloth', 'linen', 'wood'].includes(item)
      const weight = room.state === 'intact' ? 12 : sturdy ? 8 : room.state === 'moved' ? 3 : 1
      const furniture = room.containers.filter((p) => accepts[p.name]!.includes(item))
      if (!furniture.length) continue
      const dest = furniture[Math.floor(draw(room.home.id, 'place-' + item) * furniture.length)]!
      const priority = -Math.log(1 - draw(room.home.id, 'stock-' + item)) / weight
      options.push({ dest, item, priority, weight, state: room.state })
    }
  }
  options.sort((a, b) => a.priority - b.priority)
  const fishing = pool.includes('fish')
  if (kind === 'food' && left > 0 && (pool.length === 1 || fishing || left > options.length)) {
    portions(options, left, draw, fishing)
    return
  }
  for (const { dest, item, state } of options) {
    if (left <= 0) break
    const amount = Math.min(left, bundles[item] ?? 1)
    supply(dest, item, draw, state, false, amount)
    left -= amount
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
  const town = centre(area)
  const street = (h: House) => h.y - Math.sign(h.y - town.y) * 8
  function span(a: T[], b: T[]) {
    if (a.length + b.length > 4) return Infinity
    let far = 0
    for (const { home: p } of a)
      for (const { home: q } of b) {
        if (area === 'D' && west(p) !== west(q)) return Infinity
        const across = Math.abs(street(p) - street(q))
        if (across > 34) return Infinity
        far = Math.max(far, across + Math.abs(p.x - q.x))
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
    const group = groups.get(room.home.name) ?? []
    group.push({ ...room, containers: orderedContainers(room) })
    groups.set(room.home.name, group)
  }
  for (const group of groups.values()) {
    for (const block of stockBlocks(group)) {
      // 開始農家が単独なら既に保証の一食・小刀・生活資材がそろっている。
      if (block.length === 1 && block[0]!.home.id === 'D-h0') continue
      provision(block, draw, 'food')
      provision(block, draw, 'tools')
      provision(block, draw, 'stock')
    }
  }
}
