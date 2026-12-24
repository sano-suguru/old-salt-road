// 重量はグラム、期限はゲーム内の時間で指定する。装備できるスロットと収納の可否を区別する。
import design from '../../data/design.json' with { type: 'json' }
import type { Job, Slot, Stack } from './model'

// 受け渡し、積み荷の表示、読込で同じ上限を使う。
export const crateSlots = 12
export const integrity = 60
export const cargoLimits = {
  cart: { grams: 60000, slots: 16 },
  boat: { grams: 100000, slots: 24 },
} as const

type Guard = { arc: number; cost: number }
type Item = {
  name: string
  grams: number
  limit: number
  wear: number
  armor?: number
  guard?: Guard
  slot?: Slot
  long?: boolean
  both?: boolean
  bulky?: boolean
  hours?: number
  food?: number
}
function defineItem(name: string, grams: number, limit = 1, details: Partial<Item> = {}): Item {
  return { name, grams, limit, wear: -1, ...details }
}
const carried = { slot: 'hand', bulky: true, both: true } as const
const catalog: Record<string, Item> = Object.create(null)
for (const w of design.weapons) {
  catalog[w.id] = defineItem(w.name, w.massG, 1, {
    slot: 'hand',
    long: !['knife', 'sling'].includes(w.id),
    both: w.hands === 2,
    wear: w.durability,
  })
}
Object.assign(catalog, {
  shield: defineItem('木盾', 3200, 1, {
    slot: 'off',
    long: true,
    wear: 40,
    guard: { arc: 120, cost: 20 },
  }),
  buckler: defineItem('小盾', 1400, 1, {
    slot: 'off',
    long: true,
    wear: 28,
    guard: { arc: 80, cost: 24 },
  }),
  arrow: defineItem('矢', 40, 12),
  bolt: defineItem('太矢', 70, 8),
  coat: defineItem('厚い上着', 3500, 1, { slot: 'armor', armor: 3 }),
  leather: defineItem('革の胴着', 2300, 1, { slot: 'armor', wear: 40, armor: 2 }),
  mail: defineItem('鎖帷子', 7000, 1, { slot: 'armor', wear: 70, armor: 7 }),
  helmet: defineItem('鉄兜', 1600, 1, { slot: 'head', wear: 45, armor: 2 }),
  cloth: defineItem('布', 100, 4),
  clean: defineItem('清潔な布', 100, 4),
  bandage: defineItem('包帯', 100, 4),
  bread: defineItem('パン', 300, 3, { hours: 48, food: 25 }),
  meat: defineItem('干し肉', 200, 3, { hours: 168, food: 35 }),
  flask: defineItem('革袋', 200),
  pot: defineItem('鍋', 1000),
  plank: defineItem('板', 2000, 2, carried),
  nail: defineItem('釘', 20, 20),
  linen: defineItem('麻服', 500, 1, { slot: 'body' }),
  shoes: defineItem('靴', 400, 1, { slot: 'feet' }),
  rough: defineItem('粗衣', 300, 1, { slot: 'body' }),
  bag: defineItem('肩袋', 600, 1, { slot: 'bag' }),
  pack: defineItem('丈夫な袋', 1000, 1, { slot: 'bag' }),
  mallet: defineItem('金槌', 800, 1, { slot: 'hand' }),
  sledge: defineItem('大槌', 4000, 1, { slot: 'hand', both: true, long: true }),
  log: defineItem('丸太', 5000, 1, carried),
  panel: defineItem('戸板', 4000, 1, carried),
  branch: defineItem('枝', 200, 4),
  stone: defineItem('石', 400, 4),
  straw: defineItem('藁束', 500, 4),
  wood: defineItem('薪', 600, 4),
  flint: defineItem('火打ち道具', 150),
  apple: defineItem('リンゴ', 150, 4, { food: 10 }),
  torch: defineItem('松明', 500, 1, { slot: 'off' }),
  // 施療院の炉まで携える一本。日々の灯や見送りには使えない。
  wax: defineItem('最後の蜜蝋', 400),
  // 蜜蝋は一本で三人を見送るか、一晩の灯になる。脂の蝋燭では誰も見送れない。
  candle: defineItem('蜜蝋の蝋燭', 200, 1, { slot: 'off', wear: 3 }),
  tallow: defineItem('脂の蝋燭', 200, 1, { slot: 'off', wear: 2 }),
  salve: defineItem('膏薬', 150, 2),
  splint: defineItem('添え木', 300, 2),
  whetstone: defineItem('砥石', 300),
  key: defineItem('鍵', 50),
  rope: defineItem('縄', 400, 4),
  wheel: defineItem('車輪', 3000, 1, carried),
  iron: defineItem('鉄片', 250, 8),
  grain: defineItem('穀物', 200, 8),
  flour: defineItem('粉', 200, 8, { hours: 72 }),
  raw: defineItem('生肉', 300, 3, { hours: 12 }),
  roast: defineItem('焼き肉', 300, 3, { hours: 36, food: 30 }),
  fish: defineItem('魚', 350, 3, { hours: 12 }),
  cooked: defineItem('焼き魚', 350, 3, { hours: 36, food: 22 }),
  crudeStaff: defineItem('粗い杖', 1000, 1, { slot: 'hand', both: true, long: true, wear: 5 }),
  crudeKnife: defineItem('欠けた小刀', 350, 1, { slot: 'hand', wear: 5 }),
  crudeMallet: defineItem('木の金槌', 800, 1, { slot: 'hand', wear: 5 }),
})

// 一段が燃える時間。作中の秒数。
export const burning: Record<string, number> = { torch: 3600, candle: 14400, tallow: 5400 }
export function description(id: string): Item {
  const info = catalog[id]
  if (!info) throw new RangeError('未登録の品目 ' + id)
  return info
}
// 従士のスタミナ軽減は盾で通常攻撃を防いだ場合に限る。特殊攻撃には全クラス共通の消費量を使う。
export function guardCost(guard: Guard, job: Job) {
  return guard.cost - (job === '従士' ? 5 : 0)
}
export const defaultQuick = ['flask', 'bread', 'clean', 'bandage'] as const
// 現物を指定できるのは装備と革袋だけ。ほかは品目で登録する。
export function quickBinding(id: string) {
  const info = catalog[id]
  if (!info) return undefined
  return id === 'flask' || info.slot ? 'id' : 'type'
}
// 持ち物一覧の上から数えた場所。
export const bagPlace = (n: number) => '袋の' + n + '番目'
export function label(id: string) {
  return id === 'water' ? '飲用水' : (catalog[id]?.name ?? id)
}
export function stack(id: string, item: string, count = 1, time = 50400): Stack {
  const { wear, hours, limit } = description(item)
  if (!Number.isInteger(count) || count < 1 || count > limit)
    throw new RangeError('束の数量が不正です ' + item + ' ' + count)
  const s: Stack = { id, item, count, wear }
  if (hours) s.expires = Array<number>(count).fill(time + hours * 3600)
  if (item === 'flask') s.water = 0
  return s
}
export function validStack(s: Stack): boolean {
  const info = catalog[s.item]
  if (!info || !Number.isInteger(s.count) || s.count < 1 || s.count > info.limit) return false
  if (!Number.isInteger(s.wear) || s.wear > info.wear || s.wear < (info.wear < 0 ? -1 : 0))
    return false
  if (
    s.slot !== undefined &&
    s.slot !== info.slot &&
    !(s.slot === 'back' && !info.bulky && (info.slot === 'hand' || info.long))
  )
    return false
  if (
    s.frame !== undefined &&
    (s.item !== 'panel' || typeof s.frame !== 'string' || !s.frame.length || s.frame.length > 512)
  )
    return false
  if (s.item === 'flask') {
    if (
      !Number.isInteger(s.water) ||
      s.water! < 0 ||
      s.water! > 4 ||
      (s.dirty !== undefined && typeof s.dirty !== 'boolean')
    )
      return false
  } else if (s.water !== undefined || s.dirty !== undefined) return false
  if (s.loaded !== undefined && (s.item !== 'crossbow' || typeof s.loaded !== 'boolean'))
    return false
  if (
    s.litUntil !== undefined &&
    (!(s.item in burning) || !Number.isFinite(s.litUntil) || s.litUntil < 0)
  )
    return false
  return info.hours
    ? Array.isArray(s.expires) &&
        s.expires.length === s.count &&
        s.expires.every((t, i, a) => Number.isFinite(t) && t >= 0 && (i === 0 || t >= a[i - 1]!))
    : s.expires === undefined
}
export function mass(items: Stack[]) {
  return items.reduce(
    (sum, s) =>
      sum + description(s.item).grams * s.count + (s.water ?? 0) * 250 + (s.loaded ? 70 : 0),
    0,
  )
}
export function slots(items: Stack[]) {
  // 最後の蜜蝋は懐に入れて運ぶ。
  return items.filter((s) => !s.slot && s.item !== 'wax').length
}
export function capacity(items: Stack[]) {
  const bag = items.find((s) => s.slot === 'bag')
  return !bag ? 0 : bag.item === 'pack' ? 12 : 8
}
export function isBulky(items: Stack[]) {
  return items.some((s) => description(s.item).bulky)
}
export function loadError(items: Stack[]) {
  if (mass(items) > 26000) return '重すぎて背負えない'
  const equipped = items.filter((s) => s.slot)
  const used = new Set(equipped.map((s) => s.slot))
  if (used.size !== equipped.length) {
    if (equipped.filter((s) => s.slot === 'back').length > 1) return '背がふさがっている'
    if (equipped.filter((s) => s.slot === 'hand').length > 1) return '右手がふさがっている'
    return '装備欄が空いていない'
  }
  const both = items.find((s) => s.slot === 'hand' && description(s.item).both)
  if (both && used.has('off')) return label(both.item) + 'は両手が必要だ。左手には何も持てない'
  if (used.has('armor') && !used.has('body')) return '防具の下に麻服か粗衣が要る'
  for (const s of items) {
    if (s.slot) continue
    const info = description(s.item)
    if (info.bulky) return '両手がふさがっている'
    if (info.long) return '手と背がふさがっている'
    if (info.slot === 'bag') return '袋は袋に入らない'
  }
  if (slots(items) <= capacity(items)) return ''
  return used.has('bag') ? '袋に空きがない' : '肩袋か丈夫な袋が要る'
}
export function validLoadout(items: Stack[]) {
  return !loadError(items)
}

export function kit(job: Job, respawn = false): Stack[] {
  const items: Stack[] = []
  function add(item: string, slot?: Slot, count = 1) {
    const s = stack('start-' + item, item, count)
    if (slot) s.slot = slot
    if (item === 'flask') s.water = 1
    // 旅の間に使い込んだ得物。最初の晩を越えるまでに、次の一本を探す。
    if (slot === 'hand') s.wear = Math.ceil(s.wear * 0.12)
    items.push(s)
  }
  add(respawn ? 'rough' : 'linen', 'body')
  add('bag', 'bag')
  if (respawn) return items
  add('shoes', 'feet')
  add('wax')
  for (const item of ['clean', 'flask', 'bread', 'flint', 'candle']) add(item)
  switch (job) {
    case '従士':
      add('sword', 'hand')
      add('shield', 'off')
      add('coat', 'armor')
      break
    case '弓兵':
      add('bow', 'hand')
      add('arrow', undefined, 6)
      break
    case '工兵':
      add('axe', 'hand')
      add('mallet', 'back')
      add('nail', undefined, 4)
      add('rope')
      break
    case '修道騎士':
      add('mace', 'hand')
      add('bandage', undefined, 2)
      add('coat', 'armor')
      break
  }
  // 弔い人に預けられる蜜蝋は、一人を見送る分しかない。
  for (const s of items) if (s.item === 'candle') s.wear = job === '修道騎士' ? 2 : 1
  if (!validLoadout(items)) throw new RangeError('初期装備を運べない ' + job)
  return items
}
