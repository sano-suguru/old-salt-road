import type { House, Lay, Site } from '../../site.ts'
import { gate, quarter, ring } from './land.ts'

// 城壁。角から右回りに部品をつなぐ。外は部品の +y。上の通路は、門楼の屋上と塔を通って一周する。
type Piece = 'wall' | 'stair' | 'broken' | 'round' | 'square' | 'gate'
const long: Record<Piece, number> = {
  wall: 8,
  stair: 8,
  broken: 8,
  round: 7.9,
  square: 6.2,
  gate: 10,
}
const names = {
  south1: '南東の塔',
  south5: '見習いの塔',
  west3: '西の塔',
  west5: '弓兵の塔',
  north3: '海の見張り塔',
  east2: '武具の塔',
  east4: '東の塔',
} as const
export type Tower = keyof typeof names
export type Towers = Record<Tower | 'gate', House>
export function walls(s: Site): Towers {
  const houses: Partial<Towers> = {}
  const { west, east, north, south } = ring
  const side = (
    id: string,
    from: readonly [number, number],
    to: readonly [number, number],
    list: readonly Piece[],
    o: Record<number, Lay & { doors?: Record<number, object> }> = {},
  ) => {
    const way = Math.atan2(to[1] - from[1], to[0] - from[0]),
      turn = way + Math.PI,
      c = Math.cos(way),
      n = Math.sin(way),
      far = Math.hypot(to[0] - from[0], to[1] - from[1]) - 4,
      // 部品の長さの端数は、継ぎ目へ均等に分ける。
      slack = (far - list.reduce((a, k) => a + long[k], 0)) / list.length
    let u = 2
    list.forEach((k, i) => {
      const at = u + (long[k] + slack) / 2,
        x = from[0] + c * at,
        y = from[1] + n * at
      u += long[k] + slack
      if (k === 'wall' || k === 'stair') s.put('curtainWall', x, y, { turn })
      if (k === 'stair') s.put('curtainStair', x, y, { turn })
      if (k === 'broken') s.put('curtainWallBroken', x, y, { turn })
      if (k !== 'round' && k !== 'square') return
      const name = `${id}${i}` as Tower
      // 丸い塔は左右が同じなので、地面の戸が城内へ開くように向きを返す。
      houses[name] =
        k === 'round'
          ? s.house('towerRound', names[name], x, y, { turn: way, ...o[i] })
          : s.house('towerSquare', names[name], x, y, { turn, ...o[i] })
    })
    // 角は、外の二面が +x と +y になる。
    s.put('curtainCorner', to[0], to[1], { turn: turn + quarter })
  }
  side(
    'south',
    [east, south],
    [west, south],
    ['stair', 'round', 'wall', 'gate', 'wall', 'square', 'stair', 'wall'],
    { 1: { lit: true }, 5: { doors: { 0: { bar: -1, hard: 160 } } } },
  )
  side(
    'west',
    [west, south],
    [west, north],
    ['wall', 'broken', 'wall', 'round', 'wall', 'square', 'wall'],
  )
  side(
    'north',
    [west, north],
    [east, north],
    ['wall', 'wall', 'stair', 'round', 'wall', 'wall', 'wall', 'wall'],
    { 3: { lit: true } },
  )
  side(
    'east',
    [east, north],
    [east, south],
    ['wall', 'wall', 'square', 'wall', 'round', 'wall', 'wall'],
  )
  houses.gate = s.house('gatehouse', '城門', gate.x, gate.y, {
    lit: true,
    doors: { 0: { open: true } },
  })
  return houses as Towers
}
