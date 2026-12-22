import { isPatch, patchStrength } from '../world/masonry'
import { changed } from '../world/district'
import { salvage } from './salvage'
import { roofFall } from './flight'
import { wound } from './strikes'
import { begin, exchange, label } from './items'
import { distance, notify, sound, uid, type Game, type Pos, type Prop, type Stack } from './model'
import {
  addProp,
  barrier,
  gap,
  inside,
  nearby,
  blocked,
  invalidate,
  clearBag,
  propRevision,
} from '../world/space'
import { accessible, exchangePlan } from './inventory'
import { water } from '../world/terrain'

type Cost = Record<string, number>
type Plan = { name: string; cost: Cost; hp: number; seconds?: number }
export const plans = {
  floor: { name: '床', cost: { plank: 2 }, hp: 60 },
  post: { name: '支柱', cost: { log: 1 }, hp: 60 },
  wall: { name: '木壁', cost: { plank: 3, nail: 4 }, hp: 60 },
  door: { name: '板戸', cost: { plank: 2, nail: 2 }, hp: 40 },
  roof: { name: '屋根', cost: { plank: 2 }, hp: 60 },
  crate: { name: '木箱', cost: { plank: 2, nail: 4 }, hp: 40, seconds: 6 },
  hearth: { name: '炉', cost: { stone: 6, wood: 1 }, hp: 60, seconds: 10 },
  bed: { name: '寝具', cost: { straw: 1, cloth: 2 }, hp: 20, seconds: 6 },
} satisfies Record<string, Plan>
export type Part = keyof typeof plans
export function costText(part: Part) {
  return Object.entries(plans[part].cost)
    .map(([id, n]) => label(id) + '×' + n)
    .join('　')
}
function hammer(g: Game) {
  return g.player.items.find(
    (s) => s.slot === 'hand' && (s.item === 'mallet' || s.item === 'crudeMallet') && s.wear !== 0,
  )
}
// 厩・石庇・軒の梁は1m格子より広い。足元を囲む柱を調べ、柱の増設時だけ列挙し直す。
const beams = new WeakMap<Prop, { revision: number; posts: Prop[] }>()
function supports(g: Game, b: Prop) {
  if (b.id.startsWith('roost-')) {
    let entry = beams.get(b)
    if (!entry || entry.revision !== propRevision(g)) {
      const posts = nearby(g, b, Math.hypot(b.w, b.h) / 2).filter(
        (p) => p.kind === 'post' && gap(p, b) === 0,
      )
      entry = { revision: propRevision(g), posts }
      beams.set(b, entry)
    }
    const live = entry.posts.filter((p) => p.hp > 0)
    return live.length > 4 ? live.slice(0, 4) : live
  }
  return nearby(g, b, 0.74)
    .filter(
      (p) =>
        p.hp > 0 &&
        (p.kind === 'post' || p.kind === 'wall' || (p.kind === 'stone' && p.house)) &&
        Math.abs(p.x - b.x) <= 0.51 &&
        Math.abs(p.y - b.y) <= 0.51,
    )
    .slice(0, 4)
}
export function preview(g: Game, part: Part, at: Pos, turn: number) {
  const plan = plans[part]
  const edge = part === 'wall' || part === 'door'
  const x = Math.floor(at.x),
    y = Math.floor(at.y)
  const b: Prop = {
    x: x + 0.5,
    y: y + 0.5,
    floor: at.floor,
    id: '',
    kind: part,
    name: plan.name,
    w: 1,
    h: 1,
    hp: plan.hp,
    items: [],
  }
  if (edge) {
    if (turn % 2) {
      b.x = x + (turn === 1 ? 1 : 0)
      b.w = 0.15
    } else {
      b.y = y + (turn === 2 ? 1 : 0)
      b.h = 0.15
    }
  } else if (part === 'post') {
    b.x = x + (turn === 1 || turn === 2 ? 1 : 0)
    b.y = y + (turn >= 2 ? 1 : 0)
    b.w = b.h = 0.18
  }
  const close = nearby(g, b, 1.6).filter((p) => p.hp > 0)
  if (part === 'roof') b.supports = supports(g, b).map((p) => p.id)
  const room = inside(g, b)
  const platform = room || close.some((p) => p.kind === 'floor' && gap(b, p) === 0)
  if (room) b.house = room.id
  function reason() {
    if (distance(g.player, b) > 1.5) return '1.5 m 以内に近づく'
    if (
      b.x < 1 ||
      b.y < 1 ||
      b.x > 3071 ||
      b.y > 2047 ||
      (b.floor === 0 &&
        [-0.5, 0, 0.5].some((dx) =>
          [-0.5, 0, 0.5].some((dy) =>
            water(b.x + b.w * dx, b.y + b.h * dy, g.template, g.generatorVersion),
          ),
        ))
    )
      return '水面や谷の外には置けない'
    if (barrier(g, g.player, b, 'sight') && part !== 'roof') return '壁の向こうには届かない'
    if (part !== 'floor' && !platform) return '床の上に置く'
    if (part === 'floor' && platform) return '既に床がある'
    if (part === 'roof' && (!b.supports?.length || room))
      return room ? '既に屋根がある' : '屋根の角に支柱か壁が必要'
    if (
      part === 'bed' &&
      !room &&
      g.weather === '雨' &&
      !close.some((p) => p.kind === 'roof' && gap(b, p) === 0)
    )
      return '床が濡れている'
    if (
      part !== 'roof' &&
      part !== 'floor' &&
      [g.player, ...g.actors].some((p) => p.hp > 0 && gap(p, b) < 0.32)
    )
      return '足元が塞がる'
    for (const p of close) {
      if (p.kind === 'stairs' || (p.kind === 'door' && p.house && gap(b, p) < 1))
        return '出入口を塞いでしまう'
      if (
        p.kind === 'floor' ||
        (part === 'roof') !== (p.kind === 'roof') ||
        (p.kind === 'bag' && !p.items.length)
      )
        continue
      // 柱と壁の端同士は同じ格子点で接合できる。重なる二本や交差は不可。
      const otherEdge = p.kind === 'wall' || p.kind === 'door'
      if ((edge || part === 'post') && (otherEdge || p.kind === 'post')) {
        const dx = Math.abs(b.x - p.x),
          dy = Math.abs(b.y - p.y)
        if (
          (edge && otherEdge && dx === 0.5 && dy === 0.5) ||
          ((edge || otherEdge) && dx + dy === 0.5)
        )
          continue
      }
      if (
        Math.abs(p.x - b.x) < (p.w + b.w) / 2 - 0.01 &&
        Math.abs(p.y - b.y) < (p.h + b.h) / 2 - 0.01
      )
        return p.name + 'に重なる'
    }
    if (part !== 'bed' && !hammer(g)) return '手に金槌を持つ'
    return ''
  }
  return { b, error: reason() }
}
export function construct(g: Game, part: Part, at: Pos, turn: number) {
  const plan: Plan = plans[part]
  function check() {
    const { b, error } = preview(g, part, at, turn)
    if (error) {
      notify(g, error)
      return undefined
    }
    return b
  }
  const proposed = check()
  if (!proposed || !exchange(g, plan.cost, {}, true, true, undefined, proposed)) return
  begin(g, plan.name + 'を作る', plan.seconds ?? 4, () => {
    const b = check()
    if (!b || !exchange(g, plan.cost, {}, false, true, undefined, b)) return
    const tool = hammer(g)
    if (part !== 'bed' && tool?.item === 'crudeMallet') tool.wear--
    b.id = uid(g)
    addProp(g, b)
    changed(g, b)
    sound(g, b, '木を打つ', 9)
    notify(g, b.name + 'を設置した')
  })
}
// 地形の全数走査を毎tick繰り返さない。破損後の部材も配列には残る。
const roofs = new WeakMap<Game, { revision: number; list: Prop[] }>()
function activeRoofs(g: Game) {
  const cached = roofs.get(g)
  if (cached?.revision === propRevision(g)) return cached.list
  const list = g.props.filter((b) => b.kind === 'roof' && b.hp > 0)
  roofs.set(g, { revision: propRevision(g), list })
  return list
}
function rescue(g: Game, roof: Prop) {
  for (const b of nearby(g, roof, Math.max(0.7, Math.hypot(roof.w, roof.h) / 2))) {
    if (
      b.hp <= 0 ||
      !(b.kind === 'crate' || (b.kind === 'bag' && b.items.length)) ||
      gap(b, roof) > 0.01
    )
      continue
    // 運び出せない場合も中身とIDは元の座標に保持する。
    for (let d = 1; d <= 4; d++) {
      const candidates = [
        [-d, 0],
        [d, 0],
        [0, d],
        [0, -d],
      ] as const
      const target = candidates
        .map(([x, y]) => ({ x: b.x + x, y: b.y + y, floor: b.floor }))
        .find(
          (p) =>
            !blocked(g, p, Math.max(b.w, b.h) / 2) &&
            (inside(g, p) || nearby(g, p, 0).some((t) => t.hp > 0 && t.kind === 'floor')) &&
            ![g.player, ...g.actors].some((a) => a.hp > 0 && distance(a, p) < 1) &&
            !nearby(g, p, 0.45).some(
              (t) => t.hp > 0 && ['stairs', 'door', 'crate', 'bed', 'bag'].includes(t.kind),
            ),
        )
      if (target) {
        if (b.kind === 'crate') changed(g, b)
        Object.assign(b, target)
        if (b.kind === 'crate') changed(g, b)
        invalidate(g)
        break
      }
    }
  }
}
export function collapse(g: Game) {
  for (const b of activeRoofs(g)) {
    if (b.hp <= 0 || (!b.supports && !b.id.startsWith('roost-'))) continue
    if (b.falls === undefined) {
      b.supports = supports(g, b).map((p) => p.id)
      if (!b.supports.length) {
        b.falls = g.tick + 24
        sound(g, b, '梁が軋む', 9)
        if (distance(g.player, b) < 4) notify(g, '屋根が落ちる！')
      }
    } else if (b.falls <= g.tick) {
      b.hp = 0
      changed(g, b)
      for (const a of [g.player, ...g.actors])
        if (a.hp > 0 && gap(a, b) < 0.3) {
          if ('job' in a) {
            a.hp = Math.max(0, a.hp - 20)
            a.hit = 6
          } else if (!a.z) wound(g, a, 20)
          else roofFall(g, a, b.id)
        }
      rescue(g, b)
      sound(g, b, '屋根が落ちる', 22)
    }
  }
}

function panel(
  g: Game,
  b: Prop,
): { owner: Stack[]; index: number; bag: Prop | undefined } | undefined {
  if (!b.stage) return undefined
  const bundles = nearby(g, b, 1.5).filter((p) => p.kind === 'bag' && accessible(g, p))
  for (const bag of [undefined, ...bundles]) {
    const owner = bag?.items ?? g.player.items
    const index = owner.findIndex((s) => s.item === 'panel' && s.frame === b.id)
    if (index >= 0) return { owner, index, bag }
  }
  return undefined
}

const halfX = (v: Prop) => (v.kind !== 'post' && v.w > v.h ? v.w / 2 : 0)
const halfY = (v: Prop) => (v.kind !== 'post' && v.h > v.w ? v.h / 2 : 0)
// 通常格子に合わない外壁は既存の端と厚みを使う。直角に交わる端同士と、
// 端に立つ支柱は重複扱いしない。開口に置かれた収納・人・残る荷物は埋めない。
function vacant(g: Game, b: Prop, cost: Cost, restorePanel: boolean) {
  if ([g.player, ...g.actors].some((a) => a.hp > 0 && !('z' in a && a.z) && gap(a, b) < 0.32))
    return false
  const plan = exchangePlan(g, cost, {}, true, undefined, b)
  for (const p of nearby(g, b, Math.hypot(b.w, b.h) / 2)) {
    if (p === b || p.hp <= 0 || p.kind === 'floor' || p.kind === 'roof') continue
    const dx = Math.abs(b.x - p.x),
      dy = Math.abs(b.y - p.y)
    if (dx >= (p.w + b.w) / 2 - 0.001 || dy >= (p.h + b.h) / 2 - 0.001) continue
    if (p.kind === 'bag') {
      if (restorePanel && p.items.length === 1 && panel(g, b)?.bag === p) continue
      const index = plan.sources?.indexOf(p) ?? -1
      if (index >= 0 && !plan.storage?.[index]?.length) continue
      if (plan.error) continue
    }
    if (['door', 'wall', 'window', 'post'].includes(p.kind)) {
      if (
        (b.kind !== 'post' || p.kind !== 'post') &&
        Math.abs(dx - halfX(p) - halfX(b)) < 0.001 &&
        Math.abs(dy - halfY(p) - halfY(b)) < 0.001
      )
        continue
    }
    return false
  }
  return true
}

function endangered(g: Game, b: Prop) {
  return nearby(g, b, 1).filter((r) => {
    if (r.kind !== 'roof' || !r.hp || r.falls || (!r.supports && !r.id.startsWith('roost-')))
      return false
    const remaining = supports(g, r)
    return remaining.length === 1 && remaining[0] === b
  })
}
export function maintenance(g: Game, b: Prop) {
  const options: { name: string; start: () => void; risk?: Prop[] }[] = []
  const door = b.kind === 'door',
    window = b.kind === 'window'
  const indoors = () => inside(g, g.player)?.id === b.house
  const oldId = b.id,
    wasOpen = b.open,
    wasBarred = b.barred,
    wasFixed = b.reinforced
  const destroyed = b.hp <= 0
  function offer(
    name: string,
    cost: Cost,
    finish: () => void,
    needsHammer = true,
    available = () => true,
    risk?: Prop[],
  ) {
    const valid = () => {
      if (
        gap(g.player, b) > 1.5 ||
        b.hp <= 0 !== destroyed ||
        b.id !== oldId ||
        b.open !== wasOpen ||
        b.barred !== wasBarred ||
        b.reinforced !== wasFixed ||
        !g.props.includes(b) ||
        !available()
      ) {
        notify(g, '対象の状態か位置が変わった')
        return false
      }
      const obstacle = barrier(g, g.player, b, 'sight')
      if (obstacle && obstacle !== b) {
        notify(g, '壁の向こうには届かない')
        return false
      }
      if (needsHammer && !hammer(g)) {
        notify(g, '手に金槌を持つ')
        return false
      }
      if (destroyed && !vacant(g, b, cost, !needsHammer)) {
        notify(
          g,
          isPatch(b)
            ? '開口部が塞がっている'
            : door
              ? '戸口が塞がっている'
              : '建て直す場所が塞がっている',
        )
        return false
      }
      return true
    }
    options.push({
      name,
      ...(risk?.length ? { risk } : {}),
      start: () => {
        if (valid() && exchange(g, cost, {}, true, true, undefined, b))
          begin(g, name, 4, () => {
            if (!valid() || !exchange(g, cost, {}, false, true, undefined, b)) return
            const tool = hammer(g)
            if (needsHammer && tool?.item === 'crudeMallet') tool.wear--
            finish()
            changed(g, b)
            if (isPatch(b)) sound(g, g.player, '石を積む', 9)
            else sound(g, b, '板を打つ', 9)
            notify(g, name + '　完了')
          })
      },
    })
  }
  if (isPatch(b)) {
    const count = patchStrength - b.hp
    if (count > 0)
      offer(
        '石' + count + 'と金槌で補修　4秒',
        { stone: count },
        () => {
          b.hp = patchStrength
        },
        true,
        () => b.hp === patchStrength - count,
      )
    return options
  }
  if (destroyed) {
    if (b.kind === 'wall' || b.kind === 'post') {
      const part = b.kind
      offer(
        (part === 'wall' ? '木壁' : '支柱') + 'を建て直す　' + costText(part),
        plans[part].cost,
        () => {
          b.id = uid(g)
          b.hp = plans[part].hp
          delete b.salvaged
        },
      )
    }
    if (!door) return options
    const replace = (hp: number) => {
      b.hp = hp
      b.open = false
      b.barred = false
      delete b.reinforced
      delete b.salvaged
      delete b.stage
    }
    if (panel(g, b)) {
      offer(
        '戸板を元の枠に戻す',
        {},
        () => {
          const found = panel(g, b)!
          found.owner.splice(found.index, 1)
          if (found.bag) clearBag(g, found.bag)
          replace(b.stage!)
        },
        false,
        () => !!panel(g, b),
      )
    }
    offer('板戸を新設　板2・釘2', plans.door.cost, () => {
      b.id = uid(g)
      replace(plans.door.hp)
    })
    return options
  }
  if (door || window) {
    if (b.reinforced && indoors())
      offer(
        '補強を外す',
        {},
        () => {
          b.barred = false
          b.reinforced = false
          b.hp = door ? Math.max(1, b.hp - 24) : 24
          salvage(g, b, 'plank')
          delete b.salvaged
        },
        false,
        indoors,
      )
    else if (!b.open && !b.barred)
      offer('板と釘2で塞ぐ', { plank: 1, nail: 2 }, () => {
        b.reinforced = true
        b.barred = true
        // 窓枠24は通行判定用に残す。打撃で剥がれるのは板24だけ。
        b.hp = door ? b.hp + 24 : 48
      })
  }
  if (door || b.kind === 'wall') {
    const max = (door ? 40 : 60) + (b.reinforced ? 24 : 0)
    if (b.hp < max)
      offer(
        '板1で補修　+' + Math.min(20, max - b.hp),
        { plank: 1 },
        () => {
          b.hp = Math.min(max, b.hp + 20)
        },
        true,
        () => b.hp < max,
      )
  }
  if ((door && !b.barred) || b.kind === 'post' || b.kind === 'wall') {
    const risk = endangered(g, b)
    offer(
      (risk.length ? '屋根崩落　' : '') + b.name + 'を外す',
      {},
      () => {
        if (door) b.stage = b.hp
        b.hp = 0
        salvage(g, b, door ? 'panel' : b.kind === 'post' ? 'log' : 'plank')
      },
      !door,
      () => endangered(g, b).every((r) => risk.includes(r)),
      risk,
    )
  }
  return options
}
