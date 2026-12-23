import { extinguish } from './contacts'
import { landing } from './dock'
import {
  capacity,
  cargoLimits,
  crateSlots,
  description,
  label,
  loadError,
  mass,
  slots,
  stack,
} from './catalog'
import { notify, pos, sound, uid, type Game, type Pos, type Prop, type Stack } from './model'
import { addProp, barrier, clearBag, fireBarrier, gap, nearby } from '../world/space'

// 粉屋で壁が壊れると、枠の中心と落ちた板が堰の東端に重なる。
// 室内から端に手を伸ばせる。堰越しの操作や移動・射線は変えない。
export function handBarrier(g: Game, b: Prop) {
  if (b.kind === 'hearth') return fireBarrier(g, g.player, b)
  const obstacle = barrier(g, g.player, b, 'sight')
  if (
    obstacle?.id === 'D-lane-weir' &&
    (b.kind === 'wall' || b.kind === 'bag') &&
    g.player.x > b.x &&
    b.x === obstacle.x + obstacle.w / 2
  )
    return undefined
  return obstacle
}

export function accessible(g: Game, prop: Prop) {
  const p = g.player
  if (gap(p, prop) > 1.5 || (prop.hp <= 0 && prop.kind !== 'cart' && prop.kind !== 'boat'))
    return false
  const obstacle = handBarrier(g, prop)
  return !obstacle || obstacle === prop
}

function clone(items: Stack[]) {
  return items.map((s) => (s.expires ? { ...s, expires: [...s.expires] } : { ...s }))
}
// 同じ束の傷んだ分は廃棄を選ぶまで残す。飲食と加工は期限の近い順。
export function usable(s: Stack, time: number) {
  return s.expires?.findIndex((until) => until > time) ?? 0
}
function firstPortion(pools: Stack[][], item: string, time: number) {
  let first: { stack: Stack; i: number; index: number } | undefined
  let deadline = Infinity
  // 同じ期限なら手元を優先。期限のない資材も元の順で使う。
  for (const [i, items] of pools.entries())
    for (const s of items) {
      if (s.item !== item || (item === 'linen' && s.slot)) continue
      if (!s.expires) return { stack: s, i, index: 0 }
      const index = usable(s, time)
      if (index >= 0 && s.expires[index]! < deadline) {
        first = { stack: s, i, index }
        deadline = s.expires[index]!
      }
    }
  return first
}
export function oldestUsable(items: Stack[], item: string, time: number, selected?: Stack) {
  // 期限が同じなら、持ち物で選んだ束を先に使う。
  return firstPortion(selected ? [[selected], items] : [items], item, time)?.stack
}
export function remove(items: Stack[], s: Stack, n: number, index = 0) {
  s.count -= n
  s.expires?.splice(index, n)
  if (s.count === 0) items.splice(items.indexOf(s), 1)
}
type Destination = { id?: string; item: string; slot?: Stack['slot']; count: number }
function insert(items: Stack[], s: Stack, player: boolean, destinations?: Destination[]) {
  const info = description(s.item)
  if (info.limit > 1) {
    for (const target of items) {
      if (target.item !== s.item || target.count === info.limit) continue
      const n = Math.min(s.count, info.limit - target.count)
      destinations?.push({ id: target.id, item: s.item, slot: target.slot, count: n })
      target.count += n
      s.count -= n
      if (target.expires && s.expires) target.expires.push(...s.expires.splice(0, n))
      target.expires?.sort((a, b) => a - b)
      if (!s.count) return undefined
    }
  }
  if (player) {
    if (info.bulky) s.slot = 'hand'
    else if (info.long) {
      if (!items.some((i) => i.slot === 'back')) s.slot = 'back'
      else if (info.slot && !items.some((i) => i.slot === info.slot)) s.slot = info.slot
    }
  }
  destinations?.push({ item: s.item, slot: s.slot, count: s.count })
  items.push(s)
  return s.slot
}
function carryingError(g: Game, items: Stack[]) {
  if (
    g.player.ride &&
    items.some((s) => s.slot === 'hand' || s.slot === 'off') &&
    g.props.some((b) => b.id === g.player.ride && b.kind === 'cart')
  )
    return '荷車を放してから手に持つ'
  if (items.some((s) => s.slot === 'back' && description(s.item).bulky))
    return '大物を置く必要がある'
  return loadError(items)
}
function storageError(container: Prop, items: Stack[]) {
  if (container.kind === 'cart' || container.kind === 'boat') {
    const limit = cargoLimits[container.kind]
    if (mass(items) > limit.grams) return container.name + 'の上限は' + limit.grams / 1000 + ' kgだ'
    if (items.length > limit.slots) return '荷台に空きがない'
  }
  if (container.kind === 'crate' && items.length > crateSlots) return '木箱に空きがない'
  return ''
}

// 横付けした舟や陸の荷車に積み替える場合は、乗っている舟の接岸も必要。
export function cargoError(g: Game, container: Prop | null) {
  if (container && container.kind !== 'boat' && container.kind !== 'cart') return ''
  if (container?.kind === 'boat' && !landing(g, container)) return '荷物は接岸してから'
  const p = g.player
  if (!p.ride || p.ride === container?.id) return ''
  const ride = nearby(g, p, 1.5).find((b) => b.id === p.ride)
  if (ride?.kind !== 'boat') return ''
  if (!container) return '舟の荷台に積むか、桟橋に降りて置く'
  return landing(g, ride) ? '' : '荷物は接岸してから'
}

// 表示と確定の直前に同じ検査を通す。予測中は通番や通知も書き換えない。
export function transferPlan(
  g: Game,
  id: string,
  container: Prop | null,
  count?: number,
  freshOnly = false,
) {
  const p = g.player
  if (container?.name === '巻き上げ場' && container.ready) {
    return { error: '運搬中は箱に触れられない' }
  }
  if (container && !accessible(g, container)) {
    return { error: '収納のそばで扱う' }
  }
  const docking = cargoError(g, container)
  if (docking) return { error: docking }
  const carrying = clone(p.items)
  const storage = clone(container?.items ?? [])
  const depositing = carrying.some((i) => i.id === id)
  const source = depositing ? carrying : storage
  const target = depositing ? storage : carrying
  const original = source.find((i) => i.id === id)
  if (!original) {
    return { error: 'その品はもうない' }
  }
  if (container?.kind === 'hearth' && original.item === 'flint') {
    return {
      error: depositing ? '炉を調べて火打ち道具を固定する' : '備え付けの火打ち道具は取り外せない',
    }
  }
  // 分ける直前にも期限を判定し直す。選んだ数に足りなければ傷んだ分で補わない。
  const offset = freshOnly ? usable(original, g.time) : 0
  const n = count ?? original.count - offset
  if (freshOnly && (offset < 0 || offset + n > original.count))
    return { error: '期限内の分が足りない' }
  if (!Number.isInteger(n) || n < 1 || n > original.count) {
    return { error: '数量を確かめてほしい' }
  }
  const split = n < original.count
  const moved = { ...original, count: n }
  delete moved.slot
  if (original.expires) moved.expires = original.expires.slice(offset, offset + n)
  if (split) moved.id = 'new-' + (g.serial + 1)
  remove(source, original, n, offset)
  const info = description(moved.item)
  if (depositing && original.slot === 'bag' && slots(carrying))
    return { error: '中身を出してから袋を外す' }
  // 空の袋を選んだ時だけ背負い替え。元の袋は同じ収納に戻す。
  if (!depositing && info.slot === 'bag') {
    const old = carrying.find((s) => s.slot === 'bag')
    if (old) {
      carrying.splice(carrying.indexOf(old), 1)
      delete old.slot
      storage.push(old)
    }
    moved.slot = 'bag'
  }
  // 小刀などは袋を優先する。入らない時だけ、確認してから空いた主手に取る。
  // 手仕事や交換の出力先は変えない。両手の空きと荷車は通常の装備検査を通す。
  if (
    !depositing &&
    info.slot === 'hand' &&
    !info.long &&
    !info.bulky &&
    slots(carrying) >= capacity(carrying)
  ) {
    if (carrying.some((s) => s.slot === 'hand'))
      return { error: capacity(carrying) ? '主手と袋に空きがない' : '主手を空けるか肩袋を背負う' }
    moved.slot = 'hand'
  }
  const slot = insert(target, moved, !depositing)
  const error = carryingError(g, carrying) || (container ? storageError(container, storage) : '')
  return { error, carrying, storage, split, n, original, depositing, slot }
}

export function checkGrip(g: Game) {
  const c = g.player.combat
  if (!c) return
  const p = g.player
  const id = p.ride ? undefined : p.items.find((s) => s.slot === 'hand')?.id
  // 振りかぶりの残りを持ち替えた武器に移さない。戻りの時計は進め続ける。
  if (c.swing && c.swing.id !== id) {
    delete c.swing
    p.windup = 0
  }
  if (p.ride || c.draw !== id) c.aim = 0
  if (p.ride) p.guard = false
}

export function transfer(
  g: Game,
  id: string,
  container: Prop | null,
  count?: number,
  freshOnly = false,
): void {
  const plan = transferPlan(g, id, container, count, freshOnly)
  if (plan.error || !plan.carrying) {
    notify(g, plan.error)
    return
  }
  const { split, n, original, depositing, storage } = plan
  const p = g.player
  // 副手から外れた瞬間に消す。試着・容量検査の間は元の束に触れない。
  if (depositing && original.litUntil) {
    const stored = storage.find((s) => s.id === original.id)
    if (stored) extinguish(g, stored)
  }
  if (split) g.serial++
  p.items = plan.carrying
  checkGrip(g)
  if (container) {
    container.items = storage
    clearBag(g, container)
  } else
    addProp(g, {
      ...pos(p),
      id: uid(g),
      kind: 'bag',
      name: '置いた荷',
      hp: 1,
      w: 0.35,
      h: 0.35,
      items: storage,
    })
  notify(
    g,
    label(original.item) +
      '×' +
      n +
      (!depositing ? 'を取った' : container ? 'を預けた' : 'を置いた'),
  )
}

export function outfit(g: Game, id: string, rotate = false) {
  const items = clone(g.player.items)
  const s = items.find((i) => i.id === id)
  if (!s) {
    return { error: '見当たらない' }
  }
  const info = description(s.item)
  if (!info.slot) {
    return { error: '身に付けられない' }
  }
  if (info.bulky || info.slot === 'bag') {
    return { error: '置くか、収納へ移す' }
  }
  if (s.slot === info.slot && !rotate) {
    if (info.long) s.slot = 'back'
    else delete s.slot
  } else {
    const fromBack = s.slot === 'back'
    const old = items.find((i) => i.slot === info.slot)
    const off = info.slot === 'hand' && info.both ? items.find((i) => i.slot === 'off') : undefined
    const shield = off && description(off.item).long
    if (fromBack && info.slot === 'off') {
      // 背から盾を取る時は両手武器だけを背に回し、片手武器は主手に残す。
      const hand = items.find((i) => i.slot === 'hand')
      if (hand && description(hand.item).both) hand.slot = 'back'
    }
    if (old) {
      // 背から弓を抜く時は盾を先に背負う。小刀なら袋へ、長物なら交換できない。
      const long = description(old.item).long
      if (shield && long) return { error: '主手の長物と盾を同時に背負えない' }
      if ((fromBack && info.slot === 'hand' && !shield) || long) old.slot = 'back'
      else delete old.slot
    }
    s.slot = info.slot
    if (off) {
      if (shield) off.slot = 'back'
      else delete off.slot
    }
  }
  return {
    items,
    error: carryingError(g, items),
    notice: info.name + (s.slot === info.slot ? 'を装備した' : 'をしまった'),
  }
}
function changeSlot(g: Game, id: string, rotate: boolean): void {
  const result = outfit(g, id, rotate)
  if (result.error || !result.items) {
    notify(g, result.error)
    return
  }
  for (const s of result.items) if (s.litUntil && s.slot !== 'off') extinguish(g, s)
  g.player.items = result.items
  checkGrip(g)
  notify(g, result.notice)
}
export function equip(g: Game, id: string) {
  changeSlot(g, id, false)
}
export function swap(g: Game): void {
  const carried =
    g.player.items.find((i) => i.slot === 'back') ?? g.player.items.find((i) => i.slot === 'hand')
  if (!carried) {
    notify(g, '手にも背にも武器がない')
    return
  }
  if (carried.slot === 'hand') {
    if (description(carried.item).bulky) {
      notify(g, '大物を置く必要がある')
      return
    }
    carried.slot = 'back'
    checkGrip(g)
    notify(g, label(carried.item) + 'を背に回した')
  } else changeSlot(g, carried.id, true)
}

// 川では空の革袋に鍋一回分。井戸で汚水を流すのは選んだ一つだけ。
export function refill(items: Stack[], dirty: boolean, discard?: string) {
  const amount = dirty ? 2 : 4
  const weight = mass(items)
  const available = items.filter(
    (s) =>
      s.item === 'flask' &&
      (discard !== undefined
        ? !dirty && s.id === discard && !!s.dirty && !!s.water
        : !s.water || (!dirty && !s.dirty && s.water < amount)),
  )
  const after = (s: Stack) => weight + (amount - (s.water ?? 0)) * 250
  // 空の袋には1 kg要るが、三口残った袋なら0.25 kgで満ちる。
  const flask = available.find((s) => after(s) <= 26000) ?? available[0]
  const slot = flask && items.filter((s) => !s.slot).indexOf(flask) + 1
  const replace = !dirty && !flask && discard === undefined && items.some((s) => s.dirty && s.water)
  let error = ''
  if (!flask) {
    if (discard !== undefined) error = '革袋の中身が変わった'
    else if (replace) error = '汚水の入れ替えは操作一覧から'
    else if (!dirty && items.some((s) => s.item === 'flask')) error = '革袋は満杯だ'
    else error = '空の革袋が要る'
  } else if (after(flask) > 26000) error = '水をくむと26 kgを超える'
  return {
    id: flask?.id,
    water: flask?.water,
    slot,
    discard,
    replace,
    amount,
    error,
    weight: flask ? after(flask) : weight,
  }
}

export function fill(g: Game, dirty: boolean, shown?: ReturnType<typeof refill>): void {
  const now = refill(g.player.items, dirty, shown?.discard)
  const { id, amount, error } = now
  if (error || shown?.error) {
    notify(g, error || shown!.error)
    return
  }
  const flask = g.player.items.find((s) => s.id === id)
  if (
    !flask ||
    (shown &&
      (shown.id !== id ||
        shown.slot !== now.slot ||
        shown.amount !== amount ||
        shown.water !== now.water ||
        shown.weight !== now.weight))
  ) {
    notify(g, '荷が変わった。選び直そう')
    return
  }
  flask.water = amount
  flask.dirty = dirty
  notify(g, dirty ? '汚水を二口汲んだ。鍋で沸かそう' : '革袋に水を満たした')
  sound(g, g.player, '水を汲む', 4)
}

export type Cost = Record<string, number>
export type Portion = {
  owner: string
  id: string
  item: string
  count: number
  expires?: number | undefined
}
type Booking = { parts: Portion[]; destinations: Destination[] }

// 一覧を開いてから決めるまでに歩いたり、同じ束の先頭だけが傷んだりする。
// 受け渡す分だけを比較し、使わない予備や袋の並びには依存しない。
export function samePayment(shown: Portion[] | undefined, current: Portion[] | undefined) {
  if (!shown || !current) return shown === current
  return (
    shown.length === current.length &&
    shown.every((a, i) => {
      const b = current[i]!
      return (
        a.owner === b.owner &&
        a.id === b.id &&
        a.item === b.item &&
        a.count === b.count &&
        a.expires === b.expires
      )
    })
  )
}

// 完了時に別の束を選び直さない。食材は同じ束の期限まで、飲み水は革袋と口数まで照合する。
function withdraw(pool: Stack[] | undefined, part: Portion, time: number, retired: string[]) {
  const s = pool?.find((row) => row.id === part.id)
  if (!pool || !s) return false
  if (part.item === 'water') {
    if (s.item !== 'flask' || s.dirty || !s.water || s.water < part.count) return false
    s.water -= part.count
  } else {
    if (s.item !== part.item || s.count < part.count || (s.item === 'linen' && s.slot)) return false
    const index = part.expires === undefined ? 0 : (s.expires?.indexOf(part.expires) ?? -1)
    if (index < 0 || (part.expires !== undefined && part.expires <= time)) return false
    if (s.frame) retired.push(s.frame)
    remove(pool, s, part.count, index)
  }
  return true
}
function samePlace(a: Destination, b: Destination | undefined) {
  return !!b && a.item === b.item && a.id === b.id && a.slot === b.slot && a.count === b.count
}

// 手元と地面、荷台を複製して検査。成功しない限り通番も在庫も変えない。
export function exchangePlan(
  g: Game,
  take: Cost,
  give: Cost,
  nearbyBags = false,
  extra?: Prop,
  site?: Pos,
) {
  return planExchange(g, take, give, nearbyBags, extra, site)
}

function planExchange(
  g: Game,
  take: Cost,
  give: Cost,
  nearbyBags: boolean,
  extra?: Prop,
  site?: Pos,
  booking?: Booking,
  at = g.time,
) {
  const missing: Cost = {}
  const p = g.player
  const carrying = clone(p.items)
  const sources = nearbyBags
    ? nearby(g, site ?? p, 1.5).filter(
        (b) => b.kind === 'bag' && b.items.length && b.hp > 0 && !handBarrier(g, b),
      )
    : []
  if (extra && !sources.includes(extra)) {
    if (!accessible(g, extra)) return { error: '荷台が遠い', missing }
    sources.push(extra)
  }
  const storage = sources.map((s) => clone(s.items))
  const pools = [carrying, ...storage]
  let serial = g.serial
  const retired: string[] = []
  const parts: Portion[] = []
  if (booking) {
    for (const part of booking.parts) {
      const pool =
        part.owner === p.id ? carrying : storage[sources.findIndex((b) => b.id === part.owner)]
      if (!withdraw(pool, part, at, retired))
        return { error: '取り分けた材料がないか、傷んでいる', missing }
    }
  } else {
    for (const [item, amount] of Object.entries(take)) {
      if (!Number.isSafeInteger(amount) || amount <= 0)
        return { error: '材料の数を確かめてほしい', missing }
      let remaining = amount
      if (item === 'water') {
        for (const [i, pool] of pools.entries()) {
          const owner = i === 0 ? p.id : sources[i - 1]!.id
          for (const s of pool) {
            if (s.item !== 'flask' || s.dirty || !s.water) continue
            const n = Math.min(remaining, s.water)
            parts.push({ owner, id: s.id, item, count: n })
            s.water -= n
            remaining -= n
            if (!remaining) break
          }
          if (!remaining) break
        }
      } else {
        while (remaining) {
          const choice = firstPortion(pools, item, at)
          if (!choice) break
          const { stack: s, i, index } = choice
          const owner = i === 0 ? p.id : sources[i - 1]!.id
          const n = s.expires ? 1 : Math.min(s.count, remaining)
          parts.push({ owner, id: s.id, item, count: n, expires: s.expires?.[index] })
          if (s.frame) retired.push(s.frame)
          remove(pools[i]!, s, n, index)
          remaining -= n
        }
      }
      if (remaining) missing[item] = remaining
    }
  }
  const destinations: Destination[] = []
  const unavailable = Object.keys(missing)
  if (unavailable.length)
    return {
      missing,
      error: unavailable.map((id) => label(id) + 'があと' + missing[id]).join('、') + '必要だ',
    }
  for (const [item, amount] of Object.entries(give)) {
    if (!Number.isSafeInteger(amount) || amount <= 0)
      return { error: '受け取る数を確かめてほしい', missing }
    for (let n = amount; n > 0;) {
      const count = Math.min(n, description(item).limit)
      insert(carrying, stack('new-' + ++serial, item, count, at), true, destinations)
      n -= count
    }
  }
  if (
    booking &&
    (destinations.length !== booking.destinations.length ||
      destinations.some((d, i) => !samePlace(d, booking.destinations[i])))
  )
    return { error: '作った品の置き場所が変わった', missing }
  const error = carryingError(g, carrying)
  return {
    error,
    missing,
    carrying,
    serial,
    sources,
    retired,
    storage,
    booking: { parts, destinations },
  }
}

export function exchange(
  g: Game,
  take: Cost,
  give: Cost,
  preview = false,
  nearbyBags = false,
  extra?: Prop,
  site?: Pos,
): boolean {
  return apply(g, exchangePlan(g, take, give, nearbyBags, extra, site), preview)
}

// 予約は作業の完了関数だけが持つ。開始時点の在庫や通番を復元せず、現在の在庫の複製に一度だけ反映する。
export function reserve(
  g: Game,
  take: Cost,
  give: Cost,
  nearbyBags = true,
  extra?: Prop,
  site?: Pos,
) {
  const initial = exchangePlan(g, take, give, nearbyBags, extra, site)
  if (initial.error || !initial.booking) {
    notify(g, initial.error)
    return undefined
  }
  const booking = initial.booking
  // 工事中に束が増減しても、重なりの判定と支払いで同じ予約を使う。
  const inspect = (at = g.time) => planExchange(g, take, give, nearbyBags, extra, site, booking, at)
  let ended = false
  function commit(at = g.time) {
    if (ended) return false
    ended = true
    return apply(g, inspect(at), false)
  }
  commit.inspect = inspect
  return commit
}

function apply(g: Game, plan: ReturnType<typeof exchangePlan>, preview: boolean) {
  if (plan.error || !plan.carrying) {
    notify(g, plan.error)
    return false
  }
  if (!preview) {
    const { retired, carrying, sources, storage } = plan
    let serial = plan.serial
    // 戸板を加工した時点で元の戸は再使用できない。空の枠だけを残す。
    for (const id of retired) {
      const frame = g.props.find((b) => b.id === id && b.kind === 'door' && !b.hp && b.stage)
      if (frame) {
        delete frame.stage
        frame.id = 'new-' + ++serial
      }
    }
    g.serial = serial
    g.player.items = carrying
    sources.forEach((b, i) => {
      b.items = storage[i]!
      clearBag(g, b)
    })
  }
  return true
}
