import { blades, toolFor, toolLabel, finishWithTool, sameTool, toolNote } from './tools'
import { torchPoint } from './torch'
import { contact, extinguish } from './contacts'
import { burning, defaultQuick, description, label, quickBinding, stack } from './catalog'
import { condition, effort } from './wording'
import {
  accessible,
  equip,
  exchange,
  exchangePlan,
  samePayment,
  reserve,
  transfer,
  remove,
  usable,
  oldestUsable,
  type Cost,
} from './inventory'
import {
  distance,
  notify,
  pos,
  sound,
  uid,
  type Game,
  type Prop,
  type Pos,
  type Stack,
} from './model'
import { propRevision } from '../world/space'
import { covered } from '../world/rain'
import { water } from '../world/terrain'
export {
  label,
  stack,
  capacity,
  slots,
  mass,
  kit,
  isBulky,
  validStack,
  validLoadout,
} from './catalog'
export { equip, swap, transfer, fill, exchange } from './inventory'

// 予約は保存しない。死亡、離脱、読込時は未確定の出力も消える。
type Order = { name: string; left: number; total: number; at: Pos; complete: (end: number) => void }
const orders = new WeakMap<Game, Order>()
export function work(g: Game) {
  return orders.get(g)
}
export function cancelWork(g: Game) {
  orders.delete(g)
}
export function begin(g: Game, name: string, seconds: number, complete: (end: number) => void) {
  if (orders.has(g) || g.player.rest > 0 || g.player.hp <= 0) {
    notify(g, '今は別の作業ができない')
    return false
  }
  const total = Math.max(1, Math.round(seconds * 30))
  orders.set(g, { name, left: total, total, at: pos(g.player), complete })
  notify(g, name)
  return true
}
function raining(g: Game, p: Pos) {
  return g.weather === '雨' && !covered(g, p)
}
function torchInRain(g: Game) {
  // 舟では両手で櫂を握り、向きと無関係に乗員の位置で雨を受ける。
  return g.weather === '雨' && !covered(g, g.player.ride ? g.player : torchPoint(g))
}
const ovens = new WeakMap<Game, { revision: number; list: Prop[] }>()
function hearths(g: Game) {
  const cache = ovens.get(g)
  if (cache?.revision === propRevision(g)) return cache.list
  const list = g.props.filter((b) => b.kind === 'hearth')
  ovens.set(g, { revision: propRevision(g), list })
  return list
}
export function advanceItems(g: Game, interrupted: boolean, end = g.time) {
  const p = g.player
  const action = orders.get(g)
  if (action) {
    if (interrupted || p.hp <= 0 || distance(p, action.at) > 0.001) {
      cancelWork(g)
      notify(g, '作業を中断した　' + action.name)
    } else if (--action.left <= 0) {
      cancelWork(g)
      action.complete(end)
    }
  }
  advanceFire(g, end)
}
export function advanceFire(g: Game, end: number) {
  const p = g.player
  for (const s of p.items) {
    if (!s.litUntil) continue
    if (s.litUntil <= end || s.slot !== 'off' || torchInRain(g)) {
      extinguish(g, s)
      notify(g, label(s.item) + 'が消えた')
      if (s.item !== 'torch' && !s.wear) p.items = p.items.filter((i) => i !== s)
    }
  }
  for (const h of hearths(g)) {
    if (!h.fuel || h.hp <= 0) continue
    // 雨の中で屋根が崩れた tick は、干し肉を直前の時刻までしか乾かせない。
    // 作業の後で降り始めた雨は、既にこの tick の終わりまで進めてから再判定する。
    const wet = raining(g, h)
    if (h.stage && h.ready !== undefined) {
      const through = Math.min(wet ? g.time : end, h.fuel)
      h.stage -= Math.max(0, through - h.ready)
      h.ready = end
      if (h.stage <= 0.00001) {
        h.items.push(stack(uid(g), 'meat', 1, through))
        delete h.stage
        delete h.ready
      }
    }
    if (h.fuel <= end || wet) {
      h.fuel = 0
      contact(g, 'smoke', h, 0.69, 0)
    }
  }
}
// 火をつけられる物を持っているか、燃えている火のそばにいるか。
export function flame(g: Game) {
  const p = g.player
  return (
    !!toolFor(g, 'flint') ||
    p.items.some((s) => s.litUntil && s.litUntil > g.time) ||
    hearths(g).some((h) => h.hp > 0 && (h.fuel ?? 0) > g.time && accessible(g, h))
  )
}
function wash(g: Game, s: Stack) {
  begin(g, '噛み傷を洗う', 5, () => {
    const p = g.player
    const current = p.items.find((i) => i.id === s.id)
    const flask = p.items.find((i) => i.item === 'flask' && i.water && !i.dirty)
    if (!current || !flask || p.bite === undefined) {
      notify(g, '手当てを中断した')
      return
    }
    flask.water!--
    remove(p.items, current, 1)
    delete p.bite
    p.bleeding = false
    p.bleedTicks = 0
    notify(g, '傷を洗って巻いた')
  })
}
function heal(g: Game, s: Stack): void {
  const p = g.player
  if (p.bite !== undefined && !p.bleeding) {
    if (p.items.some((i) => i.item === 'flask' && i.water && !i.dirty)) wash(g, s)
    else notify(g, '噛み傷を洗う水がない')
    return
  }
  const bandage = s.item === 'bandage'
  if (!p.bleeding && (!bandage || p.hp >= 100)) {
    notify(g, bandage ? '手当てする傷がない' : '出血していない')
    return
  }
  begin(g, label(s.item) + 'で手当て', 3, (): void => {
    const current = p.items.find((i) => i.id === s.id)
    if (!current || (!p.bleeding && (!bandage || p.hp >= 100))) {
      notify(g, '手当てを中断した')
      return
    }
    remove(p.items, current, 1)
    p.bleeding = false
    p.bleedTicks = 0
    if (bandage) p.hp = Math.min(100, p.hp + 5)
    notify(g, '傷を巻いた')
  })
}
// 食品と手当ては品目で使う。耐久や中身の違う装備・革袋は選んだ現物を登録する。
// 既存の登録欄と初期設定は従来の品目指定のまま読む。
export function registerQuick(g: Game, index: number, id: string) {
  const s = g.player.items.find((row) => row.id === id)
  if (!s || !Number.isInteger(index) || index < 0 || index >= defaultQuick.length) return
  // 初版の空の一覧は、実際に登録するまで保存内容を変えない。
  if (g.quick.length === 0) {
    g.quick = defaultQuick.map(() => '')
    delete g.quickRefs
  }
  g.quick[index] = s.item
  const refs = (g.quickRefs ??= g.quick.map(() => null))
  refs[index] = quickBinding(s.item) === 'id' ? s.id : null
}

// 数字キーと持ち物画面で、同じ品（特に飲める革袋）を指す。
export function quickItem(g: Game, index: number) {
  const type = g.quick[index]
  if (!type) return undefined
  const ref = g.quickRefs?.[index]
  const items = g.player.items
  // 登録食は束を指定しない。食べられる分がなければ傷んだ束を表示する。
  if (!ref && description(type).food && description(type).hours) {
    const first = oldestUsable(items, type, g.time)
    if (first) return first
  }
  // 初期設定の革袋では、最初の袋が空か汚水でも次の飲み水を探す。
  const drink =
    type === 'flask' && !ref && items.find((s) => s.item === type && s.water && !s.dirty)
  return drink || items.find((s) => s.item === type && (!ref || s.id === ref))
}

export function useQuick(g: Game, index: number) {
  const type = g.quick[index]
  if (!type) return
  const ref = g.quickRefs?.[index]
  const chosen = quickItem(g, index)
  if (chosen) use(g, chosen.id)
  else notify(g, (ref ? '選んだ' : '') + label(type) + 'を持っていない')
}

// 直接選ぶときは食べられる束に限る。その上で携行分のうち古い一食を示す。
export function mealPlan(g: Game, s: Stack) {
  if (!description(s.item).food || usable(s, g.time) < 0) return undefined
  const source = s.expires ? oldestUsable(g.player.items, s.item, g.time, s)! : s
  const index = usable(source, g.time)
  return { source, index, deadline: source.expires?.[index] }
}

export function use(g: Game, id: string, shown?: ReturnType<typeof mealPlan>): void {
  const p = g.player
  const s = p.items.find((i) => i.id === id)
  if (!s) {
    notify(g, '見当たらない')
    return
  }
  if (s.item === 'flask') {
    if (!s.water) {
      notify(g, '革袋が空だ')
      return
    }
    if (s.dirty) {
      notify(g, '濁り水は鍋で沸かしてから')
      return
    }
    if (p.water >= 100) {
      notify(g, '喉は渇いていない')
      return
    }
    s.water--
    p.water = Math.min(100, p.water + 25)
    notify(g, '水を一口飲んだ')
    return
  }
  if (s.item === 'clean' || s.item === 'bandage') {
    heal(g, s)
    return
  }
  if (s.item === 'candle' || s.item === 'tallow') {
    if (s.litUntil && s.litUntil > g.time) {
      extinguish(g, s)
      if (!s.wear) p.items = p.items.filter((i) => i !== s)
      notify(g, label(s.item) + 'を吹き消した')
      return
    }
    if (torchInRain(g)) {
      notify(g, '雨の下では火がつかない')
      return
    }
    if (!flame(g)) {
      notify(g, '火打ち道具か、火のそばが要る')
      return
    }
    if (s.slot !== 'off') equip(g, id)
    const held = p.items.find((i) => i.id === id && i.slot === 'off')
    if (held) {
      held.litUntil = g.time + held.wear * burning[held.item]!
      notify(g, label(s.item) + 'に火をともした')
    }
    return
  }
  if (s.item === 'salve') {
    if (!p.fester) notify(g, '膏薬を塗る傷がない')
    else
      begin(g, '傷に膏薬を塗る', 5, () => {
        const current = p.items.find((i) => i.id === s.id)
        if (!current || !p.fester) return
        remove(p.items, current, 1)
        delete p.fester
        notify(g, '熱が引いていく')
      })
    return
  }
  if (s.item === 'splint') {
    const limb =
      p.leg && p.splint !== 'leg' ? 'leg' : p.arm && p.splint !== 'arm' ? 'arm' : undefined
    if (!limb) notify(g, '添え木を当てる骨がない')
    else
      begin(g, '添え木を当てる', 8, () => {
        const current = p.items.find((i) => i.id === s.id)
        if (!current || !p[limb]) return
        remove(p.items, current, 1)
        p.splint = limb
        notify(g, '骨を固定した')
      })
    return
  }
  if (s.item === 'torch') {
    if (s.litUntil && s.litUntil > g.time) {
      extinguish(g, s)
      notify(g, '松明を消した')
      return
    }
    if (s.litUntil !== undefined) {
      notify(g, '新しい松明が要る')
      return
    }
    if (torchInRain(g)) {
      notify(g, '雨の下では火がつかない')
      return
    }
    if (s.slot !== 'off') equip(g, id)
    const torch = p.items.find((i) => i.id === id && i.slot === 'off')
    if (torch) {
      torch.litUntil = g.time + 3600
      notify(g, '松明に火を点けた')
    }
    return
  }
  const info = description(s.item)
  if (usable(s, g.time) < 0) {
    notify(g, '傷んでいる。畑で捨てられる')
    return
  }
  if (info.food) {
    const meal = mealPlan(g, s)!
    if (shown && (shown.source.id !== meal.source.id || shown.deadline !== meal.deadline)) {
      notify(g, '食べる分が変わった。選び直そう')
      return
    }
    if (p.food >= 100) {
      notify(g, '腹はいっぱいだ')
      return
    }
    p.food = Math.min(100, p.food + info.food)
    remove(p.items, meal.source, 1, meal.index)
    notify(g, info.name + 'を食べた')
    return
  }
  if (s.item === 'raw' || s.item === 'fish') {
    notify(g, '炉で焼いてから食べる')
    return
  }
  equip(g, id)
}
type Recipe = {
  output: Cost
  take: Cost
  seconds: number
  tool?: string
  fire?: boolean
  target?: string
  name?: string
}
const basics: Recipe[] = [
  { take: { branch: 2, stone: 1 }, output: { wood: 1 }, seconds: 4 },
  { take: { branch: 3 }, output: { crudeStaff: 1 }, seconds: 4 },
  { take: { stone: 2, branch: 1 }, output: { crudeKnife: 1 }, seconds: 4 },
  { take: { branch: 2, stone: 2 }, output: { crudeMallet: 1 }, seconds: 5 },
  { take: { linen: 1 }, output: { cloth: 3 }, tool: 'blade', seconds: 3 },
  { take: { straw: 2 }, output: { rope: 1 }, seconds: 5 },
  { take: { panel: 1 }, output: { wood: 2 }, seconds: 4 },
  { take: { panel: 1 }, output: { plank: 1 }, seconds: 4 },
  { take: { plank: 1 }, output: { wood: 1 }, seconds: 4 },
  { take: { log: 1 }, output: { plank: 2 }, tool: 'axe', seconds: 6 },
  { take: { plank: 2, iron: 1 }, output: { wheel: 1 }, tool: 'mallet', seconds: 10 },
  { take: { branch: 2, iron: 1 }, output: { arrow: 4 }, tool: 'knife', seconds: 6 },
  { take: { branch: 2, iron: 1 }, output: { bolt: 3 }, tool: 'knife', seconds: 6 },
  { take: { branch: 2, cloth: 1 }, output: { splint: 1 }, seconds: 5 },
]
const cooking: Recipe[] = [
  { take: { raw: 1 }, output: { roast: 1 }, seconds: 6, fire: true },
  { take: { fish: 1 }, output: { cooked: 1 }, seconds: 6, fire: true },
  { take: { flour: 1, water: 1 }, output: { bread: 1 }, seconds: 8, fire: true },
  { take: { iron: 1 }, output: { nail: 8 }, seconds: 8, tool: 'mallet', fire: true },
]
function repairedWear(s: Stack) {
  return Math.min(description(s.item).wear, s.wear + 20)
}
function repair(s: Stack): Recipe {
  const item = s.item
  const plan: Recipe = {
    target: s.id,
    take: { plank: 1 },
    tool: 'mallet',
    output: {},
    seconds: 6,
    name: label(item) + 'を直す',
  }
  if (['mail', 'helmet'].includes(item)) plan.take = { iron: 2 }
  else if (['leather', 'sling', ...blades, 'spear', 'bill', 'javelin'].includes(item)) {
    delete plan.tool
    plan.take =
      item === 'leather'
        ? { cloth: 2, rope: 1 }
        : item === 'sling'
          ? { cloth: 1 }
          : { whetstone: 1 }
  }
  return plan
}
function cost(c: Cost) {
  return Object.entries(c)
    .map(([id, n]) => label(id) + '×' + n)
    .join('・')
}
function timing(seconds: number) {
  const text = effort(seconds)
  return text && '　' + text
}
function flowing(g: Game) {
  const p = g.player
  if (p.floor !== 0) return false
  for (let i = 0; i < 8; i++) {
    const w = water(
      p.x + Math.cos((i * Math.PI) / 4) * 1.5,
      p.y + Math.sin((i * Math.PI) / 4) * 1.5,
      g.template,
    )
    if (w === 'river' || w === 'ford') return true
  }
  return false
}
type Choice = { name: string; start: () => void }
// 火のそばで、手元より先に足元の食材を使う場合は選ぶ前に示す。
// 期限切れや取り出しで支払元が変わったら、勝手に新しい方を使わない。
function ingredients(g: Game, take: Cost, give: Cost) {
  const current = () => exchangePlan(g, take, give, true).booking?.parts
  const parts = current()
  const part = parts?.find((s) => s.owner !== g.player.id && s.expires !== undefined)
  return {
    source: part ? '（足元の' + label(part.item) + '）' : '',
    confirm() {
      if (samePayment(parts, current())) return true
      notify(g, '使える食材が変わった。選び直そう')
      return false
    },
  }
}
function craft(g: Game, r: Recipe, h?: Prop) {
  const second =
    r.target && g.player.items.some((s) => s.id === r.target && s.item === 'crudeMallet')
  const toolName = second ? '別の金槌' : r.tool === 'blade' ? '刃物' : r.tool ? label(r.tool) : ''
  const currentTool = () => (r.tool ? toolFor(g, r.tool, r.target) : undefined)
  const shownTool = currentTool()
  const title = r.name ?? cost(r.output)
  const perishable =
    h && Object.keys(r.take).some((item) => item !== 'water' && description(item).hours)
  const food = perishable ? ingredients(g, r.take, r.output) : undefined
  const name =
    title +
    '　材料 ' +
    cost(r.take) +
    (food?.source ?? '') +
    (toolName ? '・' + (shownTool ? toolLabel(g, shownTool) : toolName) : '') +
    timing(r.seconds)
  function check(at = g.time) {
    if (h && !accessible(g, h)) return '設備から離れた'
    // 屋根の崩落は作業完了より先、炉の消火は後。雨ざらしなら湯沸かしと同じく材料を残す。
    if (r.fire && h && raining(g, h))
      return at > g.time ? '雨で火が消えた　材料は残った' : '雨にさらされた炉は使えない'
    if (r.fire && (h?.fuel ?? 0) <= at) return '火を起こす必要がある'
    if (r.tool && !currentTool()) return toolName + 'が要る'
    if (
      r.target &&
      !g.player.items.some((s) => s.id === r.target && s.wear < description(s.item).wear)
    )
      return '直す品が見当たらない'
    if (r.output.whetstone && !flowing(g)) return '沢で石を研ぐ'
    return ''
  }
  return {
    name,
    // 手仕事一覧でのみ必要量と不足数を計算する。作業開始時は再検査する。
    inspect: () => {
      const plan = exchangePlan(g, r.take, r.output, true)
      const materials = Object.entries(r.take).map(([id, amount]) => ({
        name: id === 'linen' ? '予備の麻服' : label(id),
        amount,
        lack: plan.missing[id] ?? 0,
      }))
      const tool = currentTool()
      if (r.tool && !tool) materials.push({ name: toolName, amount: 1, lack: 1 })
      const blocking = work(g) ? '作業中' : g.player.rest ? '休息中' : ''
      const target = r.target ? g.player.items.find((s) => s.id === r.target) : undefined
      return {
        tool: tool && toolLabel(g, tool),
        icon: Object.keys(r.output)[0] ?? target?.item,
        target: target && {
          id: target.id,
          slot: target.slot,
          state: condition(target),
        },
        title,
        seconds: r.seconds,
        materials,
        error: blocking || check() || plan.error,
      }
    },
    start: (): void => {
      const reason = check()
      if (reason) {
        notify(g, reason)
        return
      }
      if (food && !food.confirm()) return
      const chosen = currentTool()
      if (shownTool && !sameTool(g, shownTool, chosen)) return
      const commit = reserve(g, r.take, r.output)
      if (!commit) return
      begin(g, title, r.seconds, (end): void => {
        const invalid = check(end)
        if (invalid) {
          notify(g, invalid)
          return
        }
        if (!finishWithTool(g, chosen, currentTool(), () => commit(end))) return
        const target = g.player.items.find((s) => s.id === r.target)
        if (target) target.wear = repairedWear(target)
        notify(g, title + '　できた' + toolNote(g, chosen))
      })
    },
  }
}
function fireChoices(g: Game, h: Prop): Choice[] {
  const options: Choice[] = []
  const lit = (at = g.time) => (h.fuel ?? 0) > at
  const valid = () => accessible(g, h) && !raining(g, h)
  const fixed = () => h.items.some((s) => s.item === 'flint')
  const strike = (at = g.time) => lit(at) || fixed() || !!toolFor(g, 'flint')
  const dry = () => h.stage === undefined && covered(g, h)
  const stoke = (meat: boolean, pay: () => boolean, at = g.time): void => {
    if (work(g) || g.player.rest || g.player.hp <= 0) {
      notify(g, '今は手がふさがっている')
      return
    }
    if (!valid()) {
      notify(g, '雨にさらされた炉は使えない')
      return
    }
    if (!strike(at) || (meat && !lit(at))) {
      notify(g, meat ? '火が消えた' : '火打ち道具が必要だ')
      return
    }
    if (meat && !dry()) {
      notify(g, '干し肉を作るには屋根のある空いた炉が必要だ')
      return
    }
    if (!pay()) return
    // 再点火では冷えていた時間を飛ばす。燃焼中の継ぎ足しでは直前の乾燥時刻を残す。
    if (h.stage && !h.fuel) h.ready = at
    h.fuel = Math.max(at, h.fuel ?? 0) + 7200
    if (meat) {
      h.stage = 7200
      h.ready = at
    }
    sound(g, h, '薪がはぜる', 4)
    notify(g, meat ? '肉を干し始めた' : '炉に薪をくべた')
  }
  const alight = lit()
  options.push({
    name:
      (alight ? '薪を足す' : '炉に火を起こす') +
      '　薪×1' +
      (alight ? '' : fixed() ? '・備え付けの火打ち道具' : '・火打ち道具') +
      (covered(g, h) ? '' : '　雨ざらし'),
    start: (): void => {
      if (!valid()) {
        notify(g, '雨にさらされた炉は使えない')
        return
      }
      if (lit() !== alight) {
        notify(g, '炉の火が変わった。操作を選び直そう')
        return
      }
      if (!strike()) {
        notify(g, '火打ち道具を持つか、備え付けの炉を探そう')
        return
      }
      const pay = reserve(g, { wood: 1 }, {})
      if (pay) begin(g, '炉に薪をくべる', 4, (end) => stoke(false, pay, end))
    },
  })
  if (!fixed() && toolFor(g, 'flint')) {
    options.push({
      name: '火打ち道具を炉に固定する（取り外せない）',
      start() {
        const flint = toolFor(g, 'flint')
        if (
          !flint ||
          fixed() ||
          !accessible(g, h) ||
          work(g) ||
          g.player.rest ||
          g.player.hp <= 0
        ) {
          notify(g, '火打ち道具を取り付けられない')
          return
        }
        g.player.items.splice(g.player.items.indexOf(flint), 1)
        h.items.push(flint)
        notify(g, '火打ち道具を炉に取り付けた。次からは薪だけでいい')
      },
    })
  }
  if (lit() && dry()) {
    const take = { raw: 1, wood: 1 }
    const food = ingredients(g, take, {})
    options.push({
      name: '肉を干す　生肉×1・薪×1　火のそばでしばらく' + food.source,
      start: () => {
        if (food.confirm()) stoke(true, () => exchange(g, take, {}, false, true))
      },
    })
  }
  for (const s of h.items.filter((held) => held.item === 'meat')) {
    options.push({ name: '干し肉を取る', start: () => transfer(g, s.id, h) })
  }
  if (!lit()) return options
  if (g.player.fester)
    options.push({
      name: '焼いた鉄で膿んだ傷を断つ',
      start: () => {
        begin(g, '傷を焼く', 6, (end) => {
          const p = g.player
          if (!p.fester || !lit(end)) return
          delete p.fester
          p.hp = Math.max(1, p.hp - 18)
          sound(g, p, '押し殺した悲鳴', 9)
          notify(g, '肉の焼ける匂いがした。熱は引くだろう')
        })
      },
    })
  const boilable = (id?: string, at = g.time) =>
    valid() &&
    lit(at) &&
    toolFor(g, 'pot') &&
    g.player.items.find((s) => (!id || s.id === id) && s.dirty && s.water === 2)
  options.push({
    name: '濁り水を沸かす　鍋　長くかかる',
    start: (): void => {
      const flask = boilable()
      if (!flask) {
        notify(g, '鍋と、濁り水の入った革袋が要る')
        return
      }
      begin(g, '濁り水を沸かす', 12, (end): void => {
        const s = boilable(flask.id, end)
        if (!s) {
          notify(g, '湯を沸かせなかった')
          return
        }
        s.dirty = false
        notify(g, '飲める水になった')
      })
    },
  })
  return [...options, ...cooking.map((r) => craft(g, r, h))]
}
export function recipes(g: Game): ReturnType<typeof craft>[]
export function recipes(g: Game, prop?: Prop): Choice[]
export function recipes(g: Game, prop?: Prop): Choice[] {
  if (prop) {
    const choices = prop.kind === 'hearth' ? fireChoices(g, prop) : []
    if ((prop.kind === 'hearth' && (prop.fuel ?? 0) > g.time) || prop.name.includes('洗い場')) {
      choices.push(
        craft(
          g,
          {
            take: { cloth: 1, water: 1 },
            output: { clean: 1 },
            tool: 'pot',
            seconds: 8,
            fire: prop.kind === 'hearth',
          },
          prop,
        ),
      )
    }
    if (prop.kind === 'field') {
      for (const s of g.player.items) {
        if (s.expires && s.expires[0]! <= g.time)
          choices.push({
            name: '傷んだ' + label(s.item) + 'を捨てる',
            start: (): void => {
              const current = g.player.items.find((i) => i.id === s.id)
              if (accessible(g, prop) && current?.expires && current.expires[0]! <= g.time) {
                remove(g.player.items, current, 1)
                notify(g, '畑に埋めた')
              }
            },
          })
      }
    }
    return choices
  }
  const repairs = g.player.items
    .filter((s) => !burning[s.item] && s.wear < description(s.item).wear)
    .map(repair)
  const plans = [...repairs, ...basics]
  if (flowing(g)) plans.push({ take: { stone: 2 }, output: { whetstone: 1 }, seconds: 6 })
  return plans.map((r) => craft(g, r))
}
