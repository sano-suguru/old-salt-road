import { description, label, loadError, mass, stack } from './catalog'
import {
  distance,
  notify,
  pos,
  sound,
  uid,
  type Game,
  type Pos,
  type Prop,
  type Stack,
} from './model'
import { addProp, barrier, gap, nearby } from '../world/space'

export function accessible(g: Game, prop: Prop) {
  const p = g.player
  if (gap(p, prop) > 1.5 || (prop.hp <= 0 && prop.kind !== 'cart' && prop.kind !== 'boat'))
    return false
  const obstacle = barrier(g, p, prop, 'sight')
  return !obstacle || obstacle === prop
}
function reject(g: Game, reason: string) {
  notify(g, reason)
  return false
}

function clone(items: Stack[]) {
  return items.map((s) => (s.expires ? { ...s, expires: [...s.expires] } : { ...s }))
}
// 同じ束の傷んだ分は廃棄を選ぶまで残す。飲食と加工は期限の近い順。
export function usable(s: Stack, time: number) {
  return s.expires?.findIndex((until) => until > time) ?? 0
}
export function remove(items: Stack[], s: Stack, n: number, index = 0) {
  s.count -= n
  s.expires?.splice(index, n)
  if (s.count === 0) items.splice(items.indexOf(s), 1)
}
function insert(items: Stack[], s: Stack, player: boolean) {
  const info = description(s.item)
  if (info.limit > 1) {
    for (const target of items) {
      if (target.item !== s.item || target.count === info.limit) continue
      const n = Math.min(s.count, info.limit - target.count)
      target.count += n
      s.count -= n
      if (target.expires && s.expires) target.expires.push(...s.expires.splice(0, n))
      target.expires?.sort((a, b) => a - b)
      if (!s.count) return
    }
  }
  if (player) {
    if (info.bulky) s.slot = 'hand'
    else if (info.long) {
      if (!items.some((i) => i.slot === 'back')) s.slot = 'back'
      else if (info.slot && !items.some((i) => i.slot === info.slot)) s.slot = info.slot
    }
  }
  items.push(s)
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
    const cart = container.kind === 'cart'
    if (mass(items) > (cart ? 60000 : 100000))
      return cart ? '荷車の上限は60 kgだ' : '舟の上限は100 kgだ'
    if (items.length > (cart ? 16 : 24)) return '荷台に空きがない'
  }
  if (container.kind === 'crate' && items.length > 12) return '木箱に空きがない'
  return ''
}

export function transfer(g: Game, id: string, container: Prop | null, count?: number): void {
  const p = g.player
  if (container?.name === '巻き上げ場' && container.ready) {
    notify(g, '運搬中は箱に触れられない')
    return
  }
  if (container && !accessible(g, container)) {
    notify(g, '収納のそばで扱う')
    return
  }
  if (container?.kind === 'boat' && container.dock && distance(container, container.dock) > 1.5) {
    notify(g, '荷物は接岸してから')
    return
  }
  const carrying = clone(p.items)
  const storage = clone(container?.items ?? [])
  const depositing = carrying.some((i) => i.id === id)
  const source = depositing ? carrying : storage
  const target = depositing ? storage : carrying
  const original = source.find((i) => i.id === id)
  if (!original) {
    notify(g, 'その品はもうない')
    return
  }
  const n = count ?? original.count
  if (!Number.isInteger(n) || n < 1 || n > original.count) {
    notify(g, '数量を確かめてほしい')
    return
  }
  const split = n < original.count
  const moved = { ...original, count: n }
  delete moved.slot
  if (original.expires) moved.expires = original.expires.slice(0, n)
  if (split) moved.id = 'new-' + (g.serial + 1)
  remove(source, original, n)
  // 空の袋を選んだ時だけ背負い替え。元の袋は同じ収納に戻す。
  if (!depositing && description(moved.item).slot === 'bag') {
    const old = carrying.find((s) => s.slot === 'bag')
    if (old) {
      carrying.splice(carrying.indexOf(old), 1)
      delete old.slot
      storage.push(old)
    }
    moved.slot = 'bag'
  }
  insert(target, moved, !depositing)
  const err = carryingError(g, carrying) || (container && storageError(container, storage))
  if (err) {
    notify(g, err)
    return
  }
  if (split) g.serial++
  p.items = carrying
  if (container) container.items = storage
  else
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
  notify(g, label(original.item) + '×' + n + (depositing ? 'を置いた' : 'を取った'))
}

function changeSlot(g: Game, id: string, rotate: boolean): void {
  const items = clone(g.player.items)
  const s = items.find((i) => i.id === id)
  if (!s) {
    notify(g, '見当たらない')
    return
  }
  const info = description(s.item)
  if (!info.slot) {
    notify(g, '身に付けられない')
    return
  }
  if (info.bulky || info.slot === 'bag') {
    notify(g, '置くか、収納へ移す')
    return
  }
  if (s.slot === info.slot && !rotate) {
    if (info.long) s.slot = 'back'
    else delete s.slot
  } else {
    const fromBack = s.slot === 'back'
    const old = items.find((i) => i.slot === info.slot)
    if (old) {
      if ((fromBack && info.slot === 'hand') || description(old.item).long) old.slot = 'back'
      else delete old.slot
    }
    s.slot = info.slot
    const off = items.find((i) => i.slot === 'off')
    if (info.slot === 'hand' && info.both && off) {
      if (description(off.item).long) off.slot = 'back'
      else delete off.slot
    }
  }
  const err = carryingError(g, items)
  if (err) {
    notify(g, err)
    return
  }
  g.player.items = items
  notify(g, info.name + (s.slot === info.slot ? 'を装備した' : 'をしまった'))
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
    notify(g, label(carried.item) + 'を背に回した')
  } else changeSlot(g, carried.id, true)
}

export function fill(g: Game, dirty: boolean): void {
  const items = g.player.items
  const flask = items.find(
    (s) => s.item === 'flask' && (!s.water || (!dirty && !s.dirty && s.water < 4)),
  )
  if (!flask) {
    notify(g, '空の革袋が要る')
    return
  }
  // 汚水は鍋にかける一回分。飲み水と同じ袋に混ぜない。
  const amount = dirty ? 2 : 4
  if (mass(items) + (amount - (flask.water ?? 0)) * 250 > 26000) {
    notify(g, '水を汲むと26 kgを超える')
    return
  }
  flask.water = amount
  flask.dirty = dirty
  notify(g, dirty ? '汚水を二口汲んだ。鍋で沸かそう' : '革袋に水を満たした')
  sound(g, g.player, '水を汲む', 4)
}

export type Cost = Record<string, number>
// 手元と地面、荷台を複製して検査。成功しない限り通番も在庫も変えない。
export function exchange(
  g: Game,
  take: Cost,
  give: Cost,
  preview = false,
  nearbyBags = false,
  extra?: Prop,
  site?: Pos,
): boolean {
  const p = g.player
  const carrying = clone(p.items)
  const sources = nearbyBags
    ? nearby(g, site ?? p, 1.5).filter(
        (b) => b.kind === 'bag' && b.items.length && b.hp > 0 && !barrier(g, p, b, 'sight'),
      )
    : []
  if (extra && !sources.includes(extra)) {
    if (!accessible(g, extra)) return reject(g, '荷台が遠い')
    sources.push(extra)
  }
  const storage = sources.map((s) => clone(s.items))
  const pools = [carrying, ...storage]
  let serial = g.serial
  const retired: string[] = []
  for (const [item, amount] of Object.entries(take)) {
    if (!Number.isSafeInteger(amount) || amount <= 0) return reject(g, '材料の数を確かめてほしい')
    let remaining = amount
    for (const pool of pools) {
      if (item === 'water') {
        for (const s of pool) {
          if (s.item !== 'flask' || s.dirty || !s.water) continue
          const n = Math.min(remaining, s.water)
          s.water -= n
          remaining -= n
        }
      } else {
        while (remaining) {
          let oldest: Stack | undefined
          let index = 0
          for (const s of pool) {
            if (s.item !== item || (item === 'linen' && s.slot)) continue
            const first = usable(s, g.time)
            if (first < 0) continue
            if (!oldest || (s.expires && s.expires[first]! < oldest.expires![index]!)) {
              oldest = s
              index = first
            }
          }
          if (!oldest) break
          const n = oldest.expires ? 1 : Math.min(oldest.count, remaining)
          if (oldest.frame) retired.push(oldest.frame)
          remove(pool, oldest, n, index)
          remaining -= n
        }
      }
      if (!remaining) break
    }
    if (remaining) return reject(g, label(item) + 'があと' + remaining + '必要だ')
  }
  for (const [item, amount] of Object.entries(give)) {
    if (!Number.isSafeInteger(amount) || amount <= 0) return reject(g, '受け取る数を確かめてほしい')
    for (let n = amount; n > 0;) {
      const count = Math.min(n, description(item).limit)
      insert(carrying, stack('new-' + ++serial, item, count, g.time), true)
      n -= count
    }
  }
  const error = carryingError(g, carrying)
  if (error) return reject(g, error)
  if (!preview) {
    // 戸板を加工した時点で元の戸は再使用できない。空の枠だけを残す。
    for (const id of retired) {
      const frame = g.props.find((b) => b.id === id && b.kind === 'door' && !b.hp && b.stage)
      if (frame) {
        delete frame.stage
        frame.id = 'new-' + ++serial
      }
    }
    g.serial = serial
    p.items = carrying
    sources.forEach((b, i) => {
      b.items = storage[i]!
    })
  }
  return true
}
