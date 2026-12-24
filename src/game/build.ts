import { inWay } from './clearance'
import { rise, scarp } from '../world/elevation'
import { isPatch, patchStrength } from '../world/masonry'
import { changed, mapVersion } from '../world/district'
import { covered } from '../world/rain'
import { blocksExit } from './refuge'
import { adjacent, innerSide, postWidth, wallWidth } from './hut'
import { salvage } from './salvage'
import { roofFall } from './flight'
import { contact } from './contacts'
import { wound } from './strikes'
import { begin, label } from './items'
import { toolLabel, sameTool, finishWithTool, toolNote } from './tools'
import {
  distance,
  pos,
  notify,
  sound,
  uid,
  type Game,
  type Pos,
  type Prop,
  type Stack,
} from './model'
import {
  addProp,
  barrier,
  cartInWay,
  solid,
  gap,
  inside,
  nearby,
  blocked,
  invalidate,
  relocate,
  clearBag,
  propRevision,
  roofLayout,
} from '../world/space'
import { accessible, exchangePlan, handBarrier, reserve } from './inventory'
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
const seconds = (plan: Plan) => plan.seconds ?? 4
export function costText(part: Part) {
  return Object.entries(plans[part].cost)
    .map(([id, n]) => label(id) + '×' + n)
    .join('　')
}
function handTool(g: Game, allowAxe = false) {
  return g.player.items.find(
    (s) =>
      s.slot === 'hand' &&
      (s.item === 'mallet' || s.item === 'crudeMallet' || (allowAxe && s.item === 'axe')) &&
      s.wear !== 0,
  )
}
// 荷の中に工具があれば、探しに行かずに持ち替えるよう伝える。
function wanting(g: Game, allowAxe: boolean) {
  const carried = g.player.items.some(
    (s) =>
      (s.item === 'mallet' || s.item === 'crudeMallet' || (allowAxe && s.item === 'axe')) &&
      s.wear !== 0,
  )
  const tool = allowAxe ? '金槌か手斧' : '金槌'
  return carried ? '荷の' + tool + 'を手に持ち替える' : '手に' + tool + 'を持つ'
}
// まだ壊れている支点も含め、位置だけで候補を決める。同じ部材が別IDで復旧し得る。
function touchesRoof(b: Prop, p: Prop) {
  if (b.id.startsWith('roost-')) return p.kind === 'post' && gap(p, b) === 0
  return (
    (p.kind === 'post' || p.kind === 'wall' || (p.kind === 'stone' && !!p.house)) &&
    Math.abs(Math.abs(p.x - b.x) - b.w / 2) <= p.w / 2 + 0.001 &&
    Math.abs(Math.abs(p.y - b.y) - b.h / 2) <= p.h / 2 + 0.001
  )
}
function braces(g: Game, b: Prop) {
  const radius = b.id.startsWith('roost-') ? Math.hypot(b.w, b.h) / 2 : 0.74
  return nearby(g, b, radius).filter((p) => touchesRoof(b, p))
}
function live(candidates: Prop[]) {
  return candidates.filter((p) => p.hp > 0).slice(0, 4)
}
type Furniture = 'crate' | 'hearth' | 'bed'
// 棺や祭壇も収納の仕組みを使っている。実際に運べる家具だけを選ぶ。
function furniture(b: Prop): Furniture | undefined {
  if (b.kind === 'bed' || (b.kind === 'hearth' && b.name !== '干し場')) return b.kind
  if (b.kind === 'crate' && !/祭壇|棺$|台$/.test(b.name)) return b.kind
  return undefined
}

function moveError(g: Game, b: Prop) {
  if (!accessible(g, b) || !nearby(g, g.player, 1.5).includes(b)) return '元の場所に手が届かない'
  if (g.player.ride) return '荷車や舟から離れて作業する'
  if (b.kind === 'hearth') {
    if ((b.fuel ?? 0) > g.time) return '火が残っている'
    if (b.stage) return '干し肉の完成待ち'
  }
  if (b.items.some((s) => b.kind !== 'hearth' || s.item !== 'flint')) return '中身を空にする'
  return ''
}
function needsTool(part: Part, moving?: Prop) {
  return part !== 'bed' && !(moving && part === 'crate')
}

// 退路は複数区画・別階を通る。戸や壁の変化、追加、帰還先や立ち位置の
// 変更で破棄し、作業開始時・完了時はプレビューを信用せず再検査する。
const lastPath = new WeakMap<Game, { key: string; blocked: boolean }>()
function obstructs(g: Game, b: Prop, moving: Prop | undefined, commit: boolean) {
  if (commit) return blocksExit(g, b, moving)
  const p = g.player
  const key = [
    mapVersion(g),
    propRevision(g),
    p.x,
    p.y,
    p.bed,
    b.floor,
    b.kind,
    b.x,
    b.y,
    b.w,
    b.h,
    moving?.id,
  ].join('/')
  const previous = lastPath.get(g)
  if (previous?.key === key) return previous.blocked
  const result = blocksExit(g, b, moving)
  lastPath.set(g, { key, blocked: result })
  return result
}

type Payment = ReturnType<typeof exchangePlan>
function emptied(plan: Payment, bag: Prop) {
  const index = plan.sources?.indexOf(bag) ?? -1
  return !plan.error && index >= 0 && plan.storage?.[index]?.length === 0
}

// 移すときも、確定までは元の位置・所有物・衝突を一切変えない。
export function preview(
  g: Game,
  part: Part,
  at: Pos,
  turn: number,
  moving?: Prop,
  commit = false,
  inspect?: () => Payment,
) {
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
      b.w = wallWidth
    } else {
      b.y = y + (turn === 2 ? 1 : 0)
      b.h = wallWidth
    }
  } else if (part === 'post') {
    b.x = x + (turn === 1 || turn === 2 ? 1 : 0)
    b.y = y + (turn >= 2 ? 1 : 0)
    b.w = b.h = postWidth
  }
  if (moving) {
    b.w = turn % 2 ? moving.h : moving.w
    b.h = turn % 2 ? moving.w : moving.h
    b.name = moving.name
    b.hp = moving.hp
  }
  const close = nearby(g, b, 1.6).filter((p) => p.hp > 0 && p !== moving)
  if (part === 'roof') b.supports = live(braces(g, b)).map((p) => p.id)
  const room = inside(g, b)
  const platform = room || close.some((p) => p.kind === 'floor' && gap(b, p) === 0)
  if (room) b.house = room.id
  let payment: Payment | undefined
  function reason() {
    if (moving) {
      if (furniture(moving) !== part) return '動かせない設備だ'
      const error = moveError(g, moving)
      if (error) return error
      if (distance(moving, b) < 0.001 && b.w === moving.w) return '移す場所を選ぶ'
    }
    if (distance(g.player, b) > 1.5) return 'もう少し近づく'
    if (
      b.x < 1 ||
      b.y < 1 ||
      b.x > 3071 ||
      b.y > 2047 ||
      (b.floor === 0 &&
        [-0.5, 0, 0.5].some((dx) =>
          [-0.5, 0, 0.5].some((dy) => water(b.x + b.w * dx, b.y + b.h * dy, g.template)),
        ))
    )
      return '水面や谷の外には置けない'
    if (
      !b.floor &&
      (close.some(
        (p) =>
          scarp(p) &&
          Math.abs(p.x - b.x) < (p.w + b.w) / 2 &&
          Math.abs(p.y - b.y) < (p.h + b.h) / 2,
      ) ||
        [-0.5, 0.5].some((dx) =>
          [-0.5, 0.5].some(
            (dy) =>
              Math.abs(rise(g, b, { x: b.x + b.w * dx, y: b.y + b.h * dy, floor: 0 })) > 0.026,
          ),
        ))
    )
      return '傾きの急な場所には置けない'
    const obstacle = barrier(g, g.player, b, 'sight')
    if (obstacle && part !== 'roof' && !meetsPost(b, obstacle)) return '壁の向こうには届かない'
    if (part !== 'floor' && !platform) return '床の上に置く'
    if (part === 'floor' && platform) return '既に床がある'
    if (part === 'roof' && (!b.supports?.length || room))
      return room ? '既に屋根がある' : '屋根の角に支柱か壁が必要'
    if (part === 'bed' && g.weather === '雨' && !covered(g, b, close)) return '床が濡れている'
    if (part !== 'roof' && part !== 'floor' && inWay(g, b, 0.32)) return '足元が塞がる'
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
      if (!overlaps(p, b) || adjacent(p, b)) continue
      // 新設に使い切る束だけは工事場所に置ける。移設では何も消費しない。
      if (!moving && p.kind === 'bag') {
        payment ??= inspect?.() ?? exchangePlan(g, plan.cost, {}, true, undefined, b)
        if (emptied(payment, p)) continue
      }
      return p.name + 'に重なる'
    }
    if (solid(b, 'walk') && cartInWay(g, b)) return '荷車の退路を塞いでしまう'
    if (needsTool(part, moving) && !handTool(g)) return wanting(g, false)
    if (obstructs(g, b, moving, commit))
      return part === 'bed' ? '寝具から外へ出られない' : '退路を塞いでしまう'
    return ''
  }
  const error = reason()
  const cost = moving ? '移す' : costText(part) + (payment && !error ? '　置いた束を使う' : '')
  const rain = part === 'hearth' ? (covered(g, b, close) ? '　屋根の下' : '　雨ざらし') : ''
  const held = b.supports?.length
  const support = held === undefined ? '' : held > 1 ? '　しっかり支えられる' : '　支えが弱い'
  return { b, error, hint: cost + rain + support }
}
function place(g: Game, item: Prop, to: Prop) {
  changed(g, item)
  relocate(g, item, to)
  if (item.w !== to.w || item.h !== to.h) {
    item.w = to.w
    item.h = to.h
    invalidate(g)
  }
  const room = inside(g, item)
  if (room) item.house = room.id
  else delete item.house
  changed(g, item)
}

export function construct(g: Game, part: Part, at: Pos, turn: number, moving?: Prop) {
  const plan: Plan = plans[part]
  const original = moving && pos(moving)
  function check(inspect?: () => Payment) {
    if (original && moving && distance(original, moving) !== 0) {
      notify(g, '作業中に位置が変わった')
      return undefined
    }
    const { b, error } = preview(g, part, at, turn, moving, true, inspect)
    if (error) {
      notify(g, error)
      return undefined
    }
    return b
  }
  const proposed = check()
  if (!proposed) return
  const hammer = () => (needsTool(part, moving) ? handTool(g) : undefined)
  const chosen = hammer()
  const payment = moving ? undefined : reserve(g, plan.cost, {}, true, undefined, proposed)
  const commit = moving ? () => true : payment
  if (!commit) return
  begin(g, moving ? moving.name + 'を移す' : plan.name + 'を作る', seconds(plan), () => {
    const b = check(payment?.inspect)
    if (!b || !finishWithTool(g, chosen, hammer(), commit)) return
    if (moving) place(g, moving, b)
    else {
      b.id = uid(g)
      addProp(g, b)
      changed(g, b)
    }
    sound(g, b, part === 'hearth' ? '石を積む' : '木を打つ', 9)
    notify(g, b.name + (moving ? 'を移した' : 'を設置した') + toolNote(g, chosen))
  })
}
type Span = { roof: Prop; candidates: Prop[] }
const roofs = new WeakMap<ReturnType<typeof roofLayout>, Span[]>()
function activeRoofs(g: Game) {
  const layout = roofLayout(g)
  const cached = roofs.get(layout)
  if (cached && !layout.added.length) return cached
  const list = cached ?? []
  // 最初は全域を登録。増築後は加えた支点に触れる屋根だけ格子順に戻す。
  for (const b of cached ? layout.added : g.props) {
    if (b.kind === 'roof') {
      if (b.hp > 0 && (b.supports || b.id.startsWith('roost-')))
        list.push({ roof: b, candidates: braces(g, b) })
    } else if (cached) {
      for (const span of list)
        if (b.floor === span.roof.floor && touchesRoof(span.roof, b))
          span.candidates = braces(g, span.roof)
    }
  }
  layout.added.length = 0
  roofs.set(layout, list)
  return list
}

// 生きている先頭4つの順とIDを毎tick照合。耐久の更新通知には依存しない。
// 先頭が折れれば5つ目以降も支えになる。変化がない間は保存用配列を作り直さない。
function supported(b: Prop, candidates: Prop[]) {
  let n = 0
  for (const p of candidates) {
    if (p.hp <= 0) continue
    if (b.supports?.[n] !== p.id) {
      b.supports = live(candidates).map((other) => other.id)
      return true
    }
    if (++n === 4) break
  }
  if (b.supports?.length !== n) b.supports = b.supports?.slice(0, n) ?? []
  return n > 0
}
// 柱の中心は、接合する壁の端点そのもの。別の壁越しには届かない。
export function meetsPost(b: Prop, other: Prop) {
  return (
    b.kind === 'post' &&
    b.w === postWidth &&
    b.h === postWidth &&
    !other.house &&
    (other.kind === 'wall' || other.kind === 'door') &&
    Math.abs(b.x - other.x) === halfX(other) &&
    Math.abs(b.y - other.y) === halfY(other)
  )
}
function overlaps(a: Prop, b: Prop) {
  return (
    Math.abs(a.x - b.x) < (a.w + b.w) / 2 - 0.01 && Math.abs(a.y - b.y) < (a.h + b.h) / 2 - 0.01
  )
}
const fallDamage = 20
const fallRadius = 0.3
// 予告中に再出発する場合も、実際に落ちた時の当たり方で足場を選ぶ。
export function fallingOn(g: Game, p: Pos) {
  return nearby(g, p, fallRadius).some(
    (b) => b.kind === 'roof' && b.hp > 0 && b.falls !== undefined && gap(p, b) < fallRadius,
  )
}

// 退避先は斜めも含めて近い床から選ぶ。壁、足元、ほかの落下予定地や
// 寝具からの退路を避ける。安全な床がなければ元の座標にIDと中身を残す。
function rescue(g: Game, roof: Prop, b: Prop) {
  const floors = nearby(g, b, 4)
    .filter((p) => p.kind === 'floor' && p.hp > 0)
    .map(pos)
  if (inside(g, b)) {
    for (let x = -4; x <= 4; x++)
      for (let y = -4; y <= 4; y++) {
        if (x * x + y * y > 16) continue
        const p = { x: b.x + x, y: b.y + y, floor: b.floor }
        if (inside(g, p)) floors.push(p)
      }
  }
  floors.sort((a, c) => distance(a, b) - distance(c, b))
  for (const to of floors) {
    const moved = { ...b, ...to }
    if (
      overlaps(moved, roof) ||
      // 格子の壁際は厚みを差し引いて歩行可否を調べ、下で家具の全幅を照合する。
      blocked(
        g,
        to,
        b.kind === 'crate' && b.w === 1 && b.h === 1 ? (1 - postWidth) / 2 : Math.max(b.w, b.h) / 2,
      ) ||
      barrier(g, b, to, 'sight')
    )
      continue
    if (inWay(g, moved, 0.32)) continue
    if (
      nearby(g, to, 1.5).some(
        (p) =>
          p !== b &&
          p.hp > 0 &&
          p.kind !== 'floor' &&
          (p.kind !== 'roof' || p.falls) &&
          overlaps(p, moved) &&
          !adjacent(p, moved),
      )
    )
      continue
    if (b.kind === 'crate' && cartInWay(g, moved)) continue
    if (blocksExit(g, moved, b)) continue
    place(g, b, moved)
    break
  }
}

function hitFloor(g: Game, roof: Prop) {
  for (const b of nearby(g, roof, Math.hypot(roof.w, roof.h) / 2)) {
    if (!b.hp || !overlaps(b, roof)) continue
    if (b.kind === 'crate' || (b.kind === 'bag' && b.items.length)) {
      rescue(g, roof, b)
    } else if (b.kind === 'bed') {
      b.hp = Math.max(0, b.hp - fallDamage)
      changed(g, b)
      // 寝具に荷のある記録でも、壊れた家具の中に品を残さない。
      if (!b.hp && b.items.length) {
        const bag: Prop = {
          ...pos(b),
          id: uid(g),
          kind: 'bag',
          name: '寝具の荷',
          hp: 1,
          w: 0.5,
          h: 0.5,
          items: b.items,
        }
        b.items = []
        addProp(g, bag)
        rescue(g, roof, bag)
      }
    }
  }
}
export function collapse(g: Game) {
  for (const { roof: b, candidates } of activeRoofs(g)) {
    if (b.hp <= 0) continue
    if (b.falls === undefined) {
      if (!supported(b, candidates)) {
        b.falls = g.tick + 24
        sound(g, b, '梁が軋む', 9)
        if (distance(g.player, b) < 4) {
          notify(g, '屋根が落ちる！')
          g.until = b.falls
        }
      }
    } else if (b.falls <= g.tick) {
      b.hp = 0
      changed(g, b)
      for (const a of [g.player, ...g.actors])
        if (a.hp > 0 && gap(a, b) < fallRadius) {
          if ('job' in a) {
            a.hp = Math.max(0, a.hp - fallDamage)
            a.hit = 6
          } else if (!a.z) wound(g, a, fallDamage)
          else roofFall(g, a, b.id)
        }
      // 落下と同じtickで一度だけ。読込時に瓦をもう一度跳ね上げない。
      contact(g, b.id.startsWith('roost-') && b.name !== '厩' ? 'stone' : 'wood', b, 0.27, 0, b)
      hitFloor(g, b)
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

// 既設の仕切りと堰は、外壁の側面に直角に突き当たる。
// 木壁は建て直すとIDが変わるので、家屋と端の位置で確かめる。
function abuts(wall: Prop, end: Prop, dx: number, dy: number) {
  return (
    wall.kind === 'wall' &&
    wall.h > wall.w &&
    wall.house &&
    end.w > end.h &&
    Math.abs(dx - end.w / 2) < 0.001 &&
    dy + end.h / 2 <= wall.h / 2 + 0.001 &&
    ((end.kind === 'wall' && end.name === '内室の仕切り' && end.house === wall.house) ||
      (wall.house === 'D-h6' && end.kind === 'stone' && end.id === 'D-lane-weir'))
  )
}

// 通常格子に合わない外壁は既存の端と厚みを使う。直角に交わる端同士と、
// 端に立つ支柱は重複扱いしない。開口に置かれた収納・人・残る荷物は埋めない。
function vacant(g: Game, b: Prop, cost: Cost, restorePanel: boolean, inspect?: () => Payment) {
  if (cartInWay(g, b)) return false
  if (inWay(g, b, 0.32)) return false
  const plan = inspect?.() ?? exchangePlan(g, cost, {}, true, undefined, b)
  for (const p of nearby(g, b, Math.hypot(b.w, b.h) / 2)) {
    if (p === b || p.hp <= 0 || p.kind === 'floor' || p.kind === 'roof') continue
    const dx = Math.abs(b.x - p.x),
      dy = Math.abs(b.y - p.y)
    if (dx >= (p.w + b.w) / 2 - 0.001 || dy >= (p.h + b.h) / 2 - 0.001) continue
    if (adjacent(p, b)) continue
    if (p.kind === 'bag') {
      if (restorePanel && p.items.length === 1 && panel(g, b)?.bag === p) continue
      if (plan.error || emptied(plan, p)) continue
    }
    if (abuts(b, p, dx, dy) || abuts(p, b, dx, dy)) continue
    // 教会の雨樋の操作範囲は左右の壁の厚みに1cmずつ掛かる。
    if (
      p.kind === 'facility' &&
      p.id === 'D-gutter' &&
      b.kind === 'wall' &&
      b.house === 'D-h3' &&
      dx === b.w / 2 &&
      dy === 0.5 &&
      dy >= (b.h + p.h) / 2 - 0.011
    )
      continue
    const jamb =
      b.kind === 'door' &&
      b.name === '搬入口の板戸' &&
      p.kind === 'stone' &&
      p.name === '石壁' &&
      p.h > p.w &&
      p.w === b.h
    if (jamb || ['door', 'wall', 'window', 'post'].includes(p.kind)) {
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
    const remaining = live(braces(g, r))
    return remaining.length === 1 && remaining[0] === b
  })
}
// 内と外が別の家屋IDにならない戸。建て直すとIDが変わっても向きは残る。
function innerFace(g: Game, b: Prop) {
  const p = g.player
  if (p.floor !== b.floor) return false
  if (b.house) {
    const house = inside(g, p)
    if (house?.id !== b.house) return false
    return b.name !== '内室の戸' || (p.x - b.x) * (b.x - house.x) > 0
  }
  if (b.kind === 'door' && Math.min(b.w, b.h) === wallWidth && Math.max(b.w, b.h) === 1)
    return innerSide(g, b)
  switch (b.name) {
    case '橋番の板戸':
    case '城門':
    case '搬入口の板戸':
    case '予備庫の戸':
      return p.y < b.y
    case '酒場の戸':
      return p.x < b.x
    case '仕切り戸':
    case '炉の裏戸':
      return p.x > b.x
    case '監房の戸': {
      // 地下牢は通路の両側に向かい合う。階段から遠い側が房内。
      const stairs = nearby(g, b, 5).find((t) => t.kind === 'stairs')
      return !!stairs && (p.y - b.y) * (b.y - stairs.y) > 0
    }
    default:
      return !inside(g, p)
  }
}
export function maintenance(g: Game, b: Prop) {
  const options: { name: string; start: () => void; risk?: Prop[]; move?: Furniture }[] = []
  const door = b.kind === 'door',
    window = b.kind === 'window'
  const indoors = () => innerFace(g, b)
  const oldId = b.id,
    wasOpen = b.open,
    wasBarred = b.barred,
    wasFixed = b.reinforced
  const destroyed = b.hp <= 0
  function offer(
    name: string,
    cost: Cost,
    finish: () => void,
    tool: boolean | 'timber' = true,
    available = () => true,
    risk?: Prop[],
  ) {
    const current = () => (tool ? handTool(g, tool === 'timber') : undefined)
    const chosen = current()
    const title =
      chosen && chosen.wear > 0
        ? name + '　' + toolLabel(g, chosen)
        : tool && !chosen
          ? name + '　手に' + (tool === 'timber' ? '金槌か手斧' : '金槌') + 'が要る'
          : name
    const valid = (inspect?: () => Payment) => {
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
      const obstacle = handBarrier(g, b)
      if (obstacle && obstacle !== b && !meetsPost(b, obstacle)) {
        notify(g, '壁の向こうには届かない')
        return false
      }
      if (tool && !current()) {
        notify(g, wanting(g, tool === 'timber'))
        return false
      }
      if (destroyed && !vacant(g, b, cost, !tool, inspect)) {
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
      if (destroyed && blocksExit(g, { ...b, hp: 1 }, b)) {
        notify(g, '退路を塞いでしまう')
        return false
      }
      return true
    }
    options.push({
      name: title,
      ...(risk?.length ? { risk } : {}),
      start: () => {
        if (!valid() || !sameTool(g, chosen, current())) return
        const commit = reserve(g, cost, {}, true, undefined, b)
        if (commit)
          begin(g, title, 4, () => {
            if (!valid(commit.inspect) || !finishWithTool(g, chosen, current(), commit)) return
            finish()
            changed(g, b)
            if (isPatch(b)) sound(g, g.player, '石を積む', 9)
            else sound(g, b, '板を打つ', 9)
            notify(g, name + '　できた' + toolNote(g, chosen))
          })
      },
    })
  }
  if (isPatch(b)) {
    const count = patchStrength - b.hp
    if (count > 0)
      offer(
        '石×' + count + 'と金槌で直す',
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
    offer('板戸を新しく付ける　板×2・釘×2', plans.door.cost, () => {
      b.id = uid(g)
      replace(plans.door.hp)
    })
    return options
  }
  const part = furniture(b)
  if (part) {
    const error = moveError(g, b)
    const action = b.name + 'を移す'
    options.push(
      error
        ? { name: action + '　' + error, start: () => notify(g, error) }
        : {
            name: action + (needsTool(part, b) ? '　金槌' : ''),
            move: part,
            start: () => notify(g, 'ホイールで回転、左で確定、右で取消'),
          },
    )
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
      offer('塞ぐ　板×1・釘×2', { plank: 1, nail: 2 }, () => {
        b.reinforced = true
        b.barred = true
        // 窓枠24は通行判定用に残す。打撃で剥がれるのは板24だけ。
        b.hp = door ? b.hp + 24 : 48
      })
  }
  if (door || b.kind === 'wall') {
    const max = (door ? 40 : 60) + (b.reinforced ? 24 : 0)
    const lost = max - b.hp
    if (lost > 0)
      offer(
        '板1で補修　+' + Math.min(20, lost) + (lost < 20 ? '（上限超過 ' + (20 - lost) + '）' : ''),
        { plank: 1 },
        () => {
          b.hp = Math.min(max, b.hp + 20)
        },
        true,
        () => b.hp === max - lost,
      )
  }
  if ((door && !b.barred) || b.kind === 'post' || b.kind === 'wall') {
    const risk = endangered(g, b)
    offer(
      (risk.length ? '屋根崩落　' : '') + b.name + 'を外す' + (door ? '' : '　金槌か手斧'),
      {},
      () => {
        if (door) b.stage = b.hp
        b.hp = 0
        salvage(g, b, door ? 'panel' : b.kind === 'post' ? 'log' : 'plank')
      },
      door ? false : 'timber',
      () => endangered(g, b).every((r) => risk.includes(r)),
      risk,
    )
  }
  return options
}
