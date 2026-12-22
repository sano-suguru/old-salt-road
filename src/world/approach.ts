import { InvalidLayout } from './alternative'
import { distance, type Land, type Pos, type Prop } from '../game/model'
import { at } from './terrain'
import { blocked, gap, barrier, nearby, relocate } from './space'

class Blockage extends InvalidLayout {
  point: Pos
  constructor(name: string, point: Pos) {
    super(name + 'の経路が塞がっています')
    this.point = point
  }
}
class MissingKey extends InvalidLayout {}

// 村側の分岐から対岸まで、共通の狭路を通らない二本を別々に検査する。
export function path(g: Land, name: string, points: Pos[], radius = 0.3) {
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]!,
      b = points[i]!
    const n = Math.ceil(distance(a, b) * 2)
    for (let j = 0; j <= n; j++) {
      const p = at(a.x + ((b.x - a.x) * j) / n, a.y + ((b.y - a.y) * j) / n, a.floor)
      if (blocked(g, p, radius)) throw new Blockage(name, p)
    }
  }
}
export function crossings(g: Land) {
  path(g, '石橋', [g.spawn, at(588, 1510), at(588, 1508)])
  path(g, '浅瀬', [
    g.spawn,
    at(513, 1511),
    at(513, 1527),
    at(553, 1527),
    at(553, 1540),
    at(568, 1540),
    at(568, 1527),
    at(602, 1527),
    at(602, 1508),
  ])
}

// 教会一帯だけの0.5 m通行格子。実際に歩ける床を幅優先で塗り、
// 収納の中心に乗れなくても、その手前から操作できるかを照合する。
function reachable(g: Land, start: Pos) {
  const x0 = 580,
    y0 = 1485,
    stride = 55,
    size = stride * 51
  const cells = new Uint8Array(size)
  const queue = new Uint16Array(size)
  const cell = (x: number, y: number) => 2 * (x - x0) + 2 * (y - y0) * stride
  const point = (i: number) =>
    at(x0 + (i % stride) / 2, y0 + Math.floor(i / stride) / 2, start.floor)
  let tail = 0
  const add = (i: number) => {
    if (i < 0 || i >= size || cells[i]) return
    cells[i] = 1
    if (!blocked(g, point(i))) {
      cells[i] = 2
      queue[tail++] = i
    }
  }
  add(cell(start.x, start.y))
  for (let head = 0; head < tail; head++) {
    const i = queue[head]!
    if (i % stride) add(i - 1)
    if (i % stride < stride - 1) add(i + 1)
    add(i - stride)
    add(i + stride)
  }
  function reaches(p: Pos) {
    return p.floor === start.floor && p.x >= x0 && p.x <= 607 && cells[cell(p.x, p.y)] === 2
  }
  function canUse(b: Prop) {
    if (!b.hp || b.floor !== start.floor) return false
    for (let x = Math.ceil(2 * b.x - b.w - 3) / 2; x <= b.x + b.w / 2 + 1.5; x += 0.5) {
      for (let y = Math.ceil(2 * b.y - b.h - 3) / 2; y <= b.y + b.h / 2 + 1.5; y += 0.5) {
        const p = at(x, y, b.floor)
        if (!reaches(p) || gap(p, b) > 1.5) continue
        const wall = barrier(g, p, b, 'sight')
        if (!wall || wall === b) return true
      }
    }
    return false
  }
  return { reaches, canUse }
}

export function checkChurch(g: Land) {
  const front = at(588, 1508)
  const parish = [...nearby(g, at(593, 1497), 21), ...nearby(g, at(593, 1497, -1), 20)]
  const find = (id: string) => {
    const p = parish.find((b) => b.id === id)
    if (!p) throw new InvalidLayout('教会の部材が不足 ' + id)
    return p
  }
  const cord = find('D-cord')
  const gate = parish.find((p) => p.name === '教会の正門')
  if (
    !gate ||
    cord.house ||
    cord.floor ||
    cord.y <= gate.y ||
    !cord.to ||
    distance(cord.to, find('D-bell'))
  )
    throw new InvalidLayout('前庭の引き綱が鐘楼に通じていません')
  path(g, '前庭の引き綱', [front, at(cord.x, front.y), cord])
  const doors = parish.filter((p) => p.kind === 'door')
  const unlocked = doors.filter((p) => !p.barred && !p.keyId)
  const opened = new Map<Prop, boolean | undefined>()
  function open(p: Prop) {
    if (!opened.has(p)) opened.set(p, p.open)
    p.open = true
  }
  try {
    for (const door of unlocked) open(door)
    const entry = find('D-tower'),
      exit = find('D-yard')
    const stair = find('D-tower-return'),
      ramp = find('D-yard-return')
    for (const [above, below] of [
      [entry, stair],
      [exit, ramp],
    ] as const) {
      if (
        !above.to ||
        !below.to ||
        distance(above.to, below) ||
        distance(below.to, above) ||
        above.barred ||
        below.barred
      )
        throw new InvalidLayout('納骨堂の階段がつながっていません')
    }
    const publicRooms = reachable(g, front)
    if (
      !publicRooms.reaches(entry) ||
      !['D-basin', 'D-bed', 'D-jug', 'D-keeper'].every((id) => publicRooms.canUse(find(id)))
    )
      throw new InvalidLayout('教会か施療室に入れません')
    path(g, '回廊', [at(588, 1500), at(602, 1500)])
    const crypt = reachable(g, stair)
    if (!crypt.reaches(ramp) || !crypt.canUse(find('D-bar')) || !crypt.canUse(find('D-tools')))
      throw new InvalidLayout('納骨堂の退路が塞がっています')
    // 横木を外せば地上の小屋から裏庭へ出られる。鐘の作動や鍵には依存しない。
    const hatch = find('D-hatch')
    const lever = find('D-bar')
    if (!lever.to || distance(lever.to, hatch) !== 0)
      throw new InvalidLayout('搬入口の横木が外せません')
    open(hatch)
    path(g, '搬入口', [exit, at(603, 1492)])
    const ward = find('D-basin').house
    const rear = doors.find((p) => p.name === '裏木戸' && p.house === ward)
    if (!rear || !publicRooms.canUse(rear)) throw new InvalidLayout('施療室の横木が外せません')
    open(rear)
    path(g, '裏庭', [at(602, 1500), at(602, 1492), at(603, 1492)])

    // 鍵は収納へ手が届いた時点でのみ取得できる。自分の施錠室にある鍵は無効。
    const locks = doors.filter((d) => d.keyId)
    let above = publicRooms,
      below = crypt
    while (locks.length) {
      const usable = (p: Prop) => (p.floor < 0 ? below.canUse(p) : above.canUse(p))
      const keys = new Set(
        parish
          .filter((p) => p.items.some((s) => s.item === 'key') && usable(p))
          .flatMap((p) => p.items.filter((s) => s.item === 'key').map((s) => s.id)),
      )
      const next = locks.findIndex((p) => keys.has(p.keyId!) && usable(p))
      if (next === -1) throw new MissingKey('鍵か錠が到達不能です')
      const door = locks.splice(next, 1)[0]!
      open(door)
      if (door.floor < 0) below = reachable(g, stair)
      else above = reachable(g, front)
    }
    if (!below.canUse(find('D-reserves'))) throw new InvalidLayout('予備庫を開けられません')
  } finally {
    for (const [door, value] of opened) {
      if (value === undefined) delete door.open
      else door.open = value
    }
  }
}

// 生成中だけ使う。戸の内側に残った唯一の鍵と、渡河路を塞ぐ倒木は
// 対象のIDと中身を保って予約した場所へ戻す。三巡を超えて変更しない。
export function secureApproach(g: Land) {
  for (let pass = 0; ; pass++) {
    try {
      crossings(g)
      checkChurch(g)
      return
    } catch (error) {
      if (pass >= 3) throw error
      if (error instanceof Blockage) {
        const tree = nearby(g, error.point, 0.3).find((p) => p.kind === 'tree' && p.hp > 0)
        const bank = at(552, 1545)
        if (!tree || blocked(g, bank, Math.max(tree.w, tree.h) / 2)) throw error
        relocate(g, tree, bank)
        g.repairs?.push(tree.id + ' を西岸へ戻した')
      } else if (error instanceof MissingKey) {
        const lock = g.props.find((p) => p.id === 'D-store')
        const shelf = g.props.find((p) => p.id === 'D-keeper')
        const holdsKey = (p: Prop) => p.items.some((s) => s.item === 'key' && s.id === lock?.keyId)
        const source = g.props.find(holdsKey)
        if (!source || !shelf || source === shelf) throw error
        const i = source.items.findIndex((s) => s.id === lock?.keyId)
        shelf.items.push(...source.items.splice(i, 1))
        g.repairs?.push('予備庫の鍵を鍵番の棚へ戻した')
      } else throw error
    }
  }
}
