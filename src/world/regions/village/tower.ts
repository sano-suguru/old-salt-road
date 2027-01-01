import type { Pulse } from '../../pulse.ts'

// 血を汲む塔の位置。
export const tower = { x: 458.62, y: 224.5 } as const
// 塔の足元の、血を汲む口。
export const tap = { layer: 0, x: 458.95, y: 228.35, z: 11 } as const
// 二つの袋は互い違いにふくらみ、鐘は綱を引かれない間もわずかに揺れる。
const sac = (side: -1 | 1): Pulse => ({
  parts: ['towerSac'],
  base: tower,
  when: '!closed',
  x: tower.x + side * 1.75,
  y: tower.y - side * 0.1,
  up: 13.1,
  turn: side + 1,
  size: 0.9,
  swell: 0.2,
  late: side > 0,
  sway: [0, 0.02],
})
export const towerPulse: readonly Pulse[] = [
  sac(-1),
  sac(1),
  {
    parts: ['towerBell'],
    base: tower,
    when: '!closed',
    x: tower.x + 0.1,
    y: tower.y + 1.72,
    up: 12.7,
    turn: 0,
    sway: [0.05, 0.03],
  },
]
// 塔から出た管が通る点。塔の骨から始まり、8 mごとに柱を立て、最後の柱で袋の灯りになる。
type Run = readonly [x: number, y: number][]
const lines: readonly { from: readonly [number, number]; ways: readonly number[] }[] = [
  // 広場へ下りる線
  { from: [456.78, 227.5], ways: [2.66, 2.85] },
  // 南の家並みへ渡る線
  { from: [461.1, 226.98], ways: [1.98, 2.45] },
]
const long = 8
// 西の家並みへ延びていた線。血が届かなくなって久しい。
export const dry: Run = [
  [427.2, 234.6],
  [419.26, 233.6],
  [411.28, 234.1],
  [403.6, 236.3],
]
export const runs: readonly Run[] = lines.map(({ from, ways }) => {
  const all: [number, number][] = [[from[0], from[1]]]
  for (const a of ways) {
    const [x, y] = all[all.length - 1]!
    all.push([x + Math.cos(a) * long, y + Math.sin(a) * long])
  }
  return all
})
