// 各棟の正面または一つ目の階段から始める。時間と生物を止め、
// 実際の移動・操作判定で奥の収納と別の出口までを調べる。
import { advanceItems, transfer, work } from '../src/game/items'
import { swung } from './journey'
import { breakPart } from '../src/game/strikes'
import { type Game, type House, type Pos, type Prop, distance, pos } from '../src/game/model'
import { choices, reach } from '../src/ui/interact'
import { barrier, blocked, inside, move, nearby } from '../src/world/space'
import { forward, fromLot, lotPoint } from '../src/world/frontage'
import { covered } from '../src/world/rain'
import { at } from '../src/world/terrain'
import { exitFrom } from '../src/world/district'

type RecordView = (label: string, angle: number) => void

function check(ok: unknown, message: string) {
  if (!ok) throw Error(message)
}
function walk(g: Game, to: Pos) {
  const p = g.player
  move(g, p, to.x - p.x, to.y - p.y)
  if (distance(p, to) > 0.00001 || blocked(g, p))
    throw Error('通行不能 ' + JSON.stringify({ to, from: pos(p) }))
}
function offers(g: Game, b: Prop, open: (p: Prop) => void = () => {}) {
  check(reach(g).includes(b), b.id + 'を選べない')
  const options = choices(g, b, open)
  check(options.length, b.name + 'を使えない')
  return options
}
function use(g: Game, b: Prop, name: string) {
  const option = offers(g, b).find((o) => o.name.includes(name))
  if (!option) throw Error(b.id + ' ' + name)
  option.start()
  swung(g)
}
const key = (x: number, y: number) => Math.round(x * 2) + Math.round(y * 2) * 8192
// 今いる部屋から出ず、0.5 m格子で操作点まで進む。選んだ経路はさらに
// 主人公の半径のまま実際の移動と同じ0.15 m以下の刻みで歩いて確かめる。
function approach(g: Game, target: Prop | House, room?: House) {
  const origin = pos(g.player)
  const queue = [origin],
    prev = new Map<Pos, Pos>()
  const visited = new Set([key(origin.x, origin.y)])
  for (const here of queue) {
    const d = distance(here, target)
    if (d < ('kind' in target ? 1.45 : 0.01)) {
      const obstruction = barrier(g, here, target, 'sight')
      if (!obstruction || obstruction === target) {
        const path: Pos[] = []
        for (let next: Pos | undefined = here; next; next = prev.get(next)) path.push(next)
        for (const p of path.toReversed()) walk(g, p)
        return
      }
    }
    for (const [dx, dy] of [
      [0.5, 0],
      [-0.5, 0],
      [0, 0.5],
      [0, -0.5],
    ] as const) {
      const next = at(here.x + dx, here.y + dy, here.floor)
      const address = key(next.x, next.y)
      if (visited.has(address)) continue
      visited.add(address)
      if (distance(next, origin) > 60 || blocked(g, next) || (room && inside(g, next) !== room))
        continue
      prev.set(next, here)
      queue.push(next)
    }
  }
  throw Error(target.id + ' ' + target.name + 'に届かない ' + JSON.stringify(origin))
}
function inspect(g: Game, b: Prop, room?: House) {
  approach(g, b, room)
  let opened: Prop | undefined
  const ops = offers(g, b, (p) => {
    opened = p
  })
  if (b.kind === 'shelf' || b.kind === 'crate' || b.name === '巻き上げ場') {
    ops.find((o) => o.name === '中身を見る')!.start()
    check(opened === b, b.id + 'の収納先')
    if (b.id === 'D-keeper') transfer(g, 'D-store-key', b)
  }
}

export function furnishing(b: Prop) {
  return ['shelf', 'crate', 'hearth', 'well', 'bed', 'loom', 'bell', 'facility'].includes(b.kind)
}

export function visit(g: Game, h: House, view: RecordView) {
  const p = g.player
  const props = nearby(g, h, 9).filter((b) => b.house === h.id || (!b.house && inside(g, b) === h))
  const front = props.find((b) => b.kind === 'door' && !b.barred)!
  const rear = props.find((b) => b.name === '裏木戸')
  // 坑夫宅は30度だとふいごの噴出口への視線で屋根が退く。戸を見通す反対側から比較。
  const angle = h.id === 'C-h2' ? 300 : forward(h) > 0 ? 30 : 210
  const door = fromLot(h, front)
  const outside = lotPoint(h, door.across, door.depth + 1.5)
  Object.assign(p, outside)
  check(!blocked(g, p) && !inside(g, p), h.id + 'の正面')
  view(h.id + '-front', angle)
  if (!front.open) use(g, front, '開ける')
  walk(g, h)
  check(inside(g, p) === h && covered(g, p), h.id + 'の室内')
  view(h.id + '-room', angle)
  const furnishings = props.filter(furnishing)
  check(
    furnishings.some((b) => b.kind === 'shelf' || b.kind === 'crate'),
    h.id + 'の収納',
  )
  for (const b of furnishings) inspect(g, b, h)
  approach(g, h, h)
  // 戸を破らずに全ての収納を確認してから、施錠された内室へ入る。
  const lock = props.find((b) => b.name === '内室の戸')
  if (lock) {
    check(blocked(g, lock) && !!lock.barred, lock.id + 'の施錠')
    const dx = lock.h > lock.w ? Math.sign(lock.x - h.x) : 0,
      dy = dx ? 0 : Math.sign(lock.y - h.y)
    walk(g, at(lock.x - dx, lock.y - dy))
    breakPart(g, lock, 40)
    walk(g, at(lock.x + dx, lock.y + dy))
    view(h.id + '-lock', angle)
    walk(g, h)
  }
  if (h.name === '教会') {
    const ward = g.houses.find((b) => b.name === '施療棟')!
    const arcade = at((h.x + ward.x) / 2, h.y)
    walk(g, arcade)
    check(covered(g, p) && !inside(g, p), '回廊')
    view(h.id + '-arcade', 30)
    walk(g, ward)
    check(inside(g, p) === ward, '施療棟の横口')
    walk(g, h)
  }
  if (rear) {
    const { across, depth } = fromLot(h, rear)
    walk(g, lotPoint(h, across, depth + 1))
    use(g, rear, '横木を抜く')
    use(g, rear, '開ける')
    walk(g, lotPoint(h, across, depth - 1.5))
    check(!inside(g, p), h.id + 'の裏口')
    view(h.id + '-rear', angle === 30 ? 210 : 30)
    walk(g, h)
  }
  walk(g, outside)
  return { front, furnishings }
}

export function through(g: Game, id: string, view: RecordView) {
  const p = g.player
  const furnishings: Prop[] = []
  const [left, right] = g.props.filter(
    (b) => b.id.startsWith(id + '-') && b.kind === 'stairs' && !b.floor,
  )
  if (!left || !right) throw Error(id + 'の入口')
  Object.assign(p, pos(left))
  // 鍵を拾えるよう、支給品を置いてから下りる。
  p.items = p.items.filter((s) => s.slot === 'bag' || s.item === 'key')
  for (const [from, to, angle] of [
    [left, right, 30],
    [right, left, 210],
  ] as const) {
    use(g, from, '通り抜ける')
    check(p.floor === -1 && distance(p, exitFrom(g, from)!) <= 1.5, from.name + 'に下りられない')
    view(from.id + '-below', angle)
    // 横木は片側からだけ外せ、戸の先に次の戸がある。手の届くものから順に開ける。
    const region = nearby(g, p, 40)
    const bars = region.filter((b) => b.kind === 'facility' && b.name.includes('横木'))
    const gates = region.filter((b) => b.kind === 'door' && b.hp)
    const reachable = (b: Prop) => {
      try {
        approach(g, b)
        return true
      } catch {
        return false
      }
    }
    for (let progress = true; progress;) {
      progress = false
      for (const bar of bars) {
        if (bar.open || !reachable(bar)) continue
        use(g, bar, '横木を抜く')
        if (work(g)) {
          check(work(g)!.left === 90, bar.name + 'の作業時間')
          for (let i = 0; i < 90; i++) advanceItems(g, false)
        }
        check(bar.open, '横木が残っている')
        progress = true
      }
      for (const b of gates) {
        if (b.open || !reachable(b)) continue
        const names = offers(g, b).map((o) => o.name)
        const open = names.find((name) => name.includes('開ける'))
        if (!open) continue
        use(g, b, open)
        if (!b.open) continue
        progress = true
      }
      for (const b of region.filter(furnishing)) {
        if (furnishings.includes(b) || !reachable(b)) continue
        inspect(g, b)
        // 錠の下りた戸の鍵は、同じ地下の棚か遺体にある。
        const latch = b.items.find((s) => s.item === 'key')
        if (latch) {
          transfer(g, latch.id, b)
          check(
            p.items.some((s) => s.id === latch.id),
            '鍵を持てない ' + g.notice,
          )
        }
        furnishings.push(b)
        progress = true
      }
    }
    const exit = exitFrom(g, to)!
    approach(g, exit)
    use(g, exit, '通り抜ける')
    check(!p.floor && distance(p, to) <= 1.5, to.name + 'の地上に出られない')
    view(to.id + '-above', angle)
  }
  return furnishings
}
