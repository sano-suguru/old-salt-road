// 10B節。荷台のID・積荷・座標を一体で更新し、停止中には動かさない。
import { begin, exchange, label } from './items'
import { accessible } from './inventory'
import { notify, pos, sound, type Game, type Pos, type Prop } from './model'
import { blocked, nearby, relocate } from '../world/space'
import { water } from '../world/terrain'

type Choice = { name: string; start: () => void }
const integrity = 60
const grip = (b: Pos, a: number) => ({
  x: b.x - Math.cos(a) * 1.25,
  y: b.y - Math.sin(a) * 1.25,
  floor: b.floor,
})

// 桟橋は北岸にあり、二艘が並べる幅まで接岸できる。
function landing(g: Game, b: Pos): Pos | undefined {
  const pier = nearby(g, b, 4).find(
    (p) => p.name === '桟橋' && Math.abs(p.x - b.x) <= 3 && b.y - p.y <= 1.5,
  )
  if (!pier) return undefined
  const at = { ...pos(b), y: pier.y }
  return blocked(g, at) ? undefined : at
}
function disembark(g: Game, b: Prop): void {
  if (b.kind === 'boat') {
    const land = landing(g, b)
    if (!land) {
      notify(g, '桟橋に寄せてから降りる')
      return
    }
    Object.assign(g.player, land)
    b.dock = pos(b)
  }
  delete g.player.ride
  notify(g, b.kind === 'boat' ? '桟橋に降りた' : '荷車を放した')
}

function turn(g: Game, b: Prop): void {
  const base = b.angle ?? 0
  // プレイヤーも手元の弧に沿って動く。角をすり抜ける回転は許さない。
  if (g.player.ride === b.id) {
    for (let n = 1; n <= 16; n++) {
      const at = grip(b, base + (n * Math.PI) / 32)
      if (blocked(g, at)) {
        notify(g, '取っ手を回す空間が足りない')
        return
      }
    }
    Object.assign(g.player, grip(b, base + Math.PI / 2))
  }
  b.angle = base + Math.PI / 2
  notify(g, '荷車の向きを変えた')
}

function board(g: Game, b: Prop): void {
  const p = g.player
  if (p.ride) {
    notify(g, '先に今の荷台から離れる')
    return
  }
  if (b.kind === 'cart') {
    if (!b.hp) {
      notify(g, '車輪の取り替えが必要だ')
      return
    }
    if (p.items.some((s) => s.slot === 'hand' || s.slot === 'off')) {
      notify(g, '両手を空けてから握る')
      return
    }
    const a = Math.atan2(b.y - p.y, b.x - p.x)
    const at = grip(b, a)
    if (blocked(g, at)) {
      notify(g, '荷車の別の側に回り込む')
      return
    }
    b.angle = a
    Object.assign(p, at)
  } else {
    if (!landing(g, b)) {
      notify(g, '桟橋から乗り込む')
      return
    }
    b.dock = pos(b)
    Object.assign(p, pos(b))
  }
  p.ride = b.id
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
  const tool = () =>
    g.player.items.find((s) => (s.item === 'mallet' || s.item === 'crudeMallet') && s.wear !== 0)
  function check(preview: boolean) {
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
    return exchange(g, cost, {}, preview, true, b)
  }
  return {
    name: name + '　' + materials + (first ? '・金槌' : '') + '　' + seconds + '秒',
    start(): void {
      if (!check(true)) return
      begin(g, name, seconds, () => {
        if (!check(false)) return
        const hammer = tool()
        if (first && hammer && hammer.wear > 0) hammer.wear--
        b.stage = 1
        b.hp = first || cart ? integrity : Math.min(integrity, b.hp + 20)
        sound(g, b, '木を打つ', 9)
        notify(g, b.name + 'を直した　耐久 ' + b.hp + ' / ' + integrity)
      })
    },
  }
}

export function transport(g: Game, b: Prop): Choice[] {
  if (b.kind !== 'boat' && b.kind !== 'cart') return []
  const riding = g.player.ride === b.id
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

function push(g: Game, b: Prop, next: Pos, at: Pos) {
  if (
    blocked(g, next, 0.9) ||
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
  return !nearby(g, next, 0.9).some((t) => t.kind === 'cart' && t !== b)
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
