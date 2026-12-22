import { inReach } from './clearance'
import { contact } from './airspace'
import { radius } from './impact'
import { traceStep } from '../world/footpath'
import { integrity } from './catalog'
import { landing } from './dock'
// 10B節。荷台のID・積荷・座標を一体で更新し、停止中には動かさない。
import { begin, label } from './items'
import { toolFor, toolLabel, sameTool, finishWithTool, toolNote } from './tools'
import { accessible, checkGrip, reserve } from './inventory'
import { distance, notify, occupied, pos, sound, type Game, type Pos, type Prop } from './model'
import { cartRadius, blocked, nearby, relocate } from '../world/space'
import { water } from '../world/terrain'

type Choice = { name: string; start: () => void }
const grip = (b: Pos, a: number) => ({
  x: b.x - Math.cos(a) * 1.25,
  y: b.y - Math.sin(a) * 1.25,
  floor: b.floor,
})

function disembark(g: Game, b: Prop): void {
  if (g.player.ride !== b.id) return
  if (b.kind === 'boat') {
    const land = landing(g, b)
    if (!land) {
      notify(g, '桟橋に寄せてから降りる')
      return
    }
    if (occupied(g, land)) {
      notify(g, '降り場に誰かいる。少し横に寄せる')
      return
    }
    Object.assign(g.player, land)
    traceStep(g.visited, land)
    b.dock = pos(b)
  }
  delete g.player.ride
  notify(g, b.kind === 'boat' ? '桟橋に降りた' : '荷車を放した')
}

// 握る場合も、手を放した状態から回す場合も、立っている側で取っ手に寄る。
// 途中で柱や人に当たったら乗り手も荷車も動かさない。
function handle(g: Game, b: Prop) {
  const p = g.player
  if (!b.hp) {
    notify(g, '車輪の取り替えが必要だ')
    return undefined
  }
  if (p.items.some((s) => s.slot === 'hand' || s.slot === 'off')) {
    notify(g, '両手を空けてから握る')
    return undefined
  }
  const a = Math.atan2(b.y - p.y, b.x - p.x)
  const at = grip(b, a)
  const n = Math.max(1, Math.ceil(distance(p, at) / 0.15))
  for (let i = 1; i <= n; i++) {
    const q = { x: p.x + ((at.x - p.x) * i) / n, y: p.y + ((at.y - p.y) * i) / n, floor: p.floor }
    if (blocked(g, q) || occupied(g, q)) {
      notify(g, '荷車の別の側に回り込む')
      return undefined
    }
  }
  return a
}

function turn(g: Game, b: Prop): void {
  const base = g.player.ride === b.id ? (b.angle ?? 0) : handle(g, b)
  if (base === undefined) return
  for (let n = 1; n <= 16; n++) {
    const at = grip(b, base + (n * Math.PI) / 32)
    if (blocked(g, at) || occupied(g, at)) {
      notify(g, '取っ手を回す空間が足りない')
      return
    }
  }
  b.angle = base + Math.PI / 2
  Object.assign(g.player, grip(b, b.angle))
  traceStep(g.visited, g.player)
  notify(g, '荷車の向きを変えた')
}

function board(g: Game, b: Prop): void {
  const p = g.player
  if (p.ride) {
    notify(g, '先に今の荷台から離れる')
    return
  }
  if (b.kind === 'cart') {
    const a = handle(g, b)
    if (a === undefined) return
    b.angle = a
    Object.assign(p, grip(b, a))
  } else {
    if (!landing(g, b)) {
      notify(g, '桟橋から乗り込む')
      return
    }
    b.dock = pos(b)
    Object.assign(p, pos(b))
  }
  traceStep(g.visited, p)
  p.ride = b.id
  checkGrip(g)
  notify(g, b.kind === 'boat' ? '舟に乗った。Spaceで止まる' : '荷車を握った。Spaceで放す')
}

function repair(g: Game, b: Prop): Choice {
  const first = !b.stage,
    cart = b.kind === 'cart'
  const cost: Record<string, number> = first
    ? cart
      ? { wheel: 1, plank: 2, nail: 4 }
      : { plank: 2, rope: 1 }
    : cart
      ? { wheel: 1 }
      : { plank: 1 }
  const seconds = cart ? 12 : 10
  const name = first ? b.name + 'を直す' : cart ? '車輪を替える' : '船底を直す'
  const materials = Object.entries(cost)
    .map(([id, n]) => label(id) + '×' + n)
    .join('・')
  const tool = () => (first ? toolFor(g, 'mallet') : undefined)
  const shown = tool()
  function check() {
    if (
      !accessible(g, b) ||
      b.hp >= integrity ||
      Boolean(b.stage) === first ||
      (!cart && !landing(g, b))
    ) {
      notify(g, cart ? '車輪のそばで作業する' : '桟橋で作業する')
      return false
    }
    if (first && !tool()) {
      notify(g, '金槌が必要だ')
      return false
    }
    return true
  }
  return {
    name:
      name +
      '　' +
      materials +
      (shown ? '・' + toolLabel(g, shown) : first ? '・金槌' : '') +
      '　' +
      seconds +
      '秒',
    start(): void {
      if (!check() || !sameTool(g, shown, tool())) return
      const commit = reserve(g, cost, {}, true, b)
      if (!commit) return
      begin(g, name, seconds, () => {
        if (!check() || !finishWithTool(g, shown, tool(), commit)) return
        b.stage = 1
        b.hp = first || cart ? integrity : Math.min(integrity, b.hp + 20)
        sound(g, b, '木を打つ', 9)
        notify(g, b.name + 'を直した　耐久 ' + b.hp + ' / ' + integrity + toolNote(g, shown))
      })
    },
  }
}

export function transport(g: Game, b: Prop): Choice[] {
  if (b.kind !== 'boat' && b.kind !== 'cart') return []
  const riding = g.player.ride === b.id
  if (g.player.ride && !riding) return []
  const options: Choice[] = []
  if (b.stage) {
    if (riding)
      options.push({
        name: b.kind === 'boat' ? '桟橋に降りる' : '荷車を放す',
        start: () => disembark(g, b),
      })
    else if (!g.player.ride && (b.hp > 0 || b.kind === 'boat'))
      options.push({
        name: b.kind === 'boat' ? '舟に乗る' : '荷車を握る',
        start: () => board(g, b),
      })
    if (b.kind === 'cart') options.push({ name: '荷車を回す', start: () => turn(g, b) })
  }
  if (!b.stage || b.hp < integrity) options.push(repair(g, b))
  return options.map((action) => ({
    name: action.name,
    start(): void {
      if (!accessible(g, b)) {
        notify(g, '荷台から離れている')
        return
      }
      action.start()
    },
  }))
}

function sail(g: Game, b: Prop, next: Pos) {
  const canal = (dx: number, dy: number) =>
    water(next.x + dx, next.y + dy, g.template, g.generatorVersion) === 'canal'
  if (!canal(-b.w / 2, -b.h / 2) || !canal(b.w / 2, b.h / 2)) return false
  const near = nearby(g, next, 12)
  if (
    near.some(
      (p) =>
        p.name === '堤ハンドル' &&
        !p.open &&
        Math.abs(next.x - p.x) < b.w / 2 &&
        Math.abs(next.x - p.x) < Math.abs(b.x - p.x),
    )
  ) {
    notify(g, '水門が閉じている。堤のハンドルを調べる')
    return false
  }
  if (
    near.some(
      (p) =>
        p !== b &&
        p.kind === 'boat' &&
        Math.abs(p.x - next.x) < b.w &&
        Math.abs(p.y - next.y) < b.h,
    )
  )
    return false
  if (
    b.hp &&
    near.some(
      (p) =>
        p.name === '流木' &&
        Math.abs(p.x - next.x) < (b.w + p.w) / 2 &&
        Math.abs(p.y - next.y) < (b.h + p.h) / 2,
    )
  ) {
    if (b.bump === undefined || g.tick - b.bump >= 60) {
      b.hp = Math.max(0, b.hp - 10)
      sound(g, b, b.hp ? '流木に衝突' : '船底から浸水', 10)
      notify(
        g,
        b.hp ? '船底を擦った　耐久 ' + b.hp + ' / ' + integrity : '浸水した。手で漕いで桟橋へ戻る',
      )
    }
    b.bump = g.tick
  }
  if (landing(g, next)) b.dock = pos(next)
  return true
}

// §10B。車幅の半分と相手の半径を足して、この一歩の途中まで調べる。
// 最初から重なる記録は、さらに食い込む向きだけ止めて退路を残す。
function crosses(from: Pos, to: Pos, other: Pos, r: number) {
  const approach = (to.x - from.x) * (other.x - from.x) + (to.y - from.y) * (other.y - from.y)
  return approach > 1e-12 && contact(from, to, other, r - 1e-9) <= 1
}

// 先に車と押し手が動き、次に人が歩く。同じ荷車に逆から近づく一歩にも適用。
export function cartInPath(g: Game, from: Pos, to: Pos, r: number) {
  const p = g.player
  // 押し手から車軸までの1.25 m、半幅0.7 m、最大半径0.8 mと歩幅に余裕を持たせる。
  if (
    !p.ride ||
    from.floor !== p.floor ||
    Math.abs(from.x - p.x) > 3.2 ||
    Math.abs(from.y - p.y) > 3.2
  )
    return undefined
  const cart = nearby(g, p, 1.5).find((t) => t.id === p.ride && t.kind === 'cart')
  return cart && crosses(from, to, cart, cart.w / 2 + r) ? cart : undefined
}

function runsInto(g: Game, b: Prop, next: Pos, at: Pos) {
  // 押し手は車軸の1.25m後ろ。両者の一歩と間合いを含む2mに候補を絞る。
  return g.actors.some(
    (a) =>
      Math.abs(a.x - b.x) < 2 &&
      Math.abs(a.y - b.y) < 2 &&
      a.floor === b.floor &&
      inReach(a, 0) &&
      (crosses(b, next, a, b.w / 2 + radius(a)) || crosses(g.player, at, a, 0.55)),
  )
}

function push(g: Game, b: Prop, next: Pos, at: Pos) {
  if (
    blocked(g, next, cartRadius) ||
    blocked(g, at) ||
    water(next.x, next.y, g.template, g.generatorVersion) === 'ford'
  )
    return false
  // 肩幅で通れる路地でも車輪の両側に余裕が必要。
  for (const side of [-0.7, 0.7]) {
    const tile = water(
      next.x + side * Math.sin(b.angle ?? 0),
      next.y - side * Math.cos(b.angle ?? 0),
      g.template,
      g.generatorVersion,
    )
    if (tile && tile !== 'bridge') return false
  }
  return !nearby(g, next, cartRadius).some((t) => t.kind === 'cart' && t !== b)
}

export function drive(g: Game, dx: number, dy: number, brake: boolean) {
  const p = g.player
  const b = nearby(g, p, 1.5).find((t) => t.id === p.ride)
  if (!b) {
    delete p.ride
    return
  }
  const boat = b.kind === 'boat'
  if (!boat && (brake || !b.hp)) {
    disembark(g, b)
    return
  }
  if (brake || (!dx && !dy)) return
  const step = (boat ? (b.hp ? 3 : 0.75) : 1.65) / 30
  const next = { x: b.x + dx * step, y: b.y + dy * step, floor: b.floor }
  const at = boat ? next : grip(next, b.angle ?? 0)
  if (!boat && runsInto(g, b, next, at)) {
    notify(g, '通り道に誰かいる')
    return
  }
  if (boat ? !sail(g, b, next) : !push(g, b, next, at)) {
    if (!boat) notify(g, '幅が足りない。後ろへ引くか向きを変える')
    return
  }
  if (boat) b.angle = Math.atan2(dy, dx)
  relocate(g, b, next)
  Object.assign(p, at)
  if (g.tick % 15 === 0) sound(g, b, boat ? '櫂の音' : '車輪の軋み', boat ? 10 : 8)
}

export function wreck(g: Game): Pos {
  const p = g.player
  const b = g.props.find((t) => t.id === p.ride)
  delete p.ride
  if (!b?.dock || b.kind !== 'boat') return pos(p)
  relocate(g, b, b.dock)
  return landing(g, b) ?? { ...b.dock, y: b.dock.y - 1 }
}
