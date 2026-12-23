import { distance, pos, type Land, type Pos, type Prop } from '../src/game/model'
import { barrier, blocked, inside } from '../src/world/space'
import { at } from '../src/world/terrain'

const cell = 0.5
const body = 0.36
const steps = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
] as const

function clear(g: Land, a: Pos, b: Pos, avoid: Pos[], berth: number) {
  const n = Math.ceil(distance(a, b) / 0.15)
  for (let i = 1; i <= n; i++) {
    const p = at(a.x + ((b.x - a.x) * i) / n, a.y + ((b.y - a.y) * i) / n, a.floor)
    if (blocked(g, p, body) || avoid.some((q) => distance(p, q) < berth)) return false
  }
  return true
}

const key = (i: number, j: number) => (i + 2048) * 4096 + j + 2048

// 閉じた戸と壁を避けて歩ける道筋を、曲がり角だけにして返す。
// avoid に渡した相手からは berth 以上離れる。
export function plan(g: Land, from: Pos, to: Pos, avoid: Pos[] = [], berth = 0): Pos[] {
  const point = (i: number, j: number) => at(from.x + i * cell, from.y + j * cell, from.floor)
  type Node = { i: number; j: number; cost: number; rank: number; back?: Node }
  const heap: Node[] = []
  const push = (n: Node) => {
    let k = heap.push(n) - 1
    while (k) {
      const up = (k - 1) >> 1
      if (heap[up]!.rank <= n.rank) break
      heap[k] = heap[up]!
      k = up
    }
    heap[k] = n
  }
  const pop = () => {
    const top = heap[0]!
    const last = heap.pop()!
    if (!heap.length) return top
    let k = 0
    for (;;) {
      let next = 2 * k + 1
      if (next >= heap.length) break
      if (next + 1 < heap.length && heap[next + 1]!.rank < heap[next]!.rank) next++
      if (heap[next]!.rank >= last.rank) break
      heap[k] = heap[next]!
      k = next
    }
    heap[k] = last
    return top
  }
  const best = new Map<number, number>([[key(0, 0), 0]])
  const limit = distance(from, to) * 2 + 60
  push({ i: 0, j: 0, cost: 0, rank: 0 })
  while (heap.length) {
    const n = pop()
    if (n.cost > best.get(key(n.i, n.j))!) continue
    const here = point(n.i, n.j)
    if (distance(here, to) < cell && clear(g, here, to, avoid, berth)) {
      const raw = [pos(to)]
      for (let v: Node | undefined = n; v; v = v.back) raw.push(point(v.i, v.j))
      raw.reverse()
      const path: Pos[] = []
      for (let k = 0; k < raw.length - 1;) {
        let far = Math.min(raw.length - 1, k + 40)
        while (far > k + 1 && !clear(g, raw[k]!, raw[far]!, avoid, berth)) far--
        path.push(raw[far]!)
        k = far
      }
      return path
    }
    for (const [dx, dy] of steps) {
      const i = n.i + dx,
        j = n.j + dy
      const p = point(i, j)
      const cost = n.cost + cell * (dx && dy ? Math.SQRT2 : 1)
      if (cost > limit || cost >= (best.get(key(i, j)) ?? Infinity)) continue
      if (!clear(g, here, p, avoid, berth)) continue
      best.set(key(i, j), cost)
      push({ i, j, cost, rank: cost + distance(p, to), back: n })
    }
  }
  throw Error('道がない ' + JSON.stringify([pos(from), pos(to)]))
}

// 物の周りで、手が届き体の入る所。
export function around(g: Land, b: Prop, r: number) {
  const spots: Pos[] = []
  for (const extra of [0, 0.2, 0.4])
    for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI) / 8
      const x = Math.cos(a) * (b.w / 2 + r + extra - 0.4),
        y = Math.sin(a) * (b.h / 2 + r + extra - 0.4)
      const p = at(b.x + x, b.y + y, b.floor)
      const wall = barrier(g, p, b, 'sight')
      if (!blocked(g, p, body) && (!wall || wall === b)) spots.push(p)
    }
  return spots
}
// 歩く手順を省く時の立ち位置。家の中の物なら、同じ部屋の側に立つ。
export function stand(g: Land, b: Prop, r = 0.9, ok?: (p: Pos) => boolean): Pos {
  const room = inside(g, b)
  const spots = around(g, b, r).filter((p) => (!b.house || inside(g, p) === room) && (!ok || ok(p)))
  if (!spots.length) throw Error('前に立てない ' + b.id)
  return spots.reduce((a, p) => (distance(p, room ?? b) < distance(a, room ?? b) ? p : a))
}
// 物の前で操作できる立ち位置。from から歩いて着ける所を選び、戸の向こう側は除く。
export function beside(g: Land, b: Prop, from: Pos, r = 1.1): Pos {
  const spots = around(g, b, r).filter((p) => {
    const room = inside(g, p)
    return !room || room === inside(g, from) || room.id !== b.house || b.kind !== 'door'
  })
  spots.sort((p, q) => distance(p, from) - distance(q, from))
  for (const p of spots) {
    try {
      plan(g, from, p)
      return p
    } catch {
      // 裏側にしか立てない所は選ばない。
    }
  }
  throw Error('前に立てない ' + b.id)
}
