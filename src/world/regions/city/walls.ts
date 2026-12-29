import type { Lay, Site } from '../../site.ts'

// 都の城壁。塔を角に置き、間を8 mの壁で埋める。外は部品の +y。
type Corner = readonly [x: number, y: number]
export const gates = {
  west: { x: 917, y: 315, turn: Math.PI - 0.326 },
  east: { x: 1029, y: 344.5, turn: -2.025 },
} as const
const west: Corner = [917, 315],
  east: Corner = [1029, 344.5]
const north: readonly Corner[] = [west, [946.4, 305], [992, 309.2], [1022.4, 331], east]
const south: readonly Corner[] = [
  east,
  [1036.6, 364],
  [1031.25, 402.2],
  [1001.2, 418.8],
  [955, 421.4],
  [910.5, 415.6],
  [901, 374],
  [902.8, 319.8],
  west,
]
const isGate = (c: Corner) => c === west || c === east
export function walls(s: Site) {
  const run = (
    id: string,
    ring: readonly Corner[],
    stairs: readonly string[],
    lost: readonly string[],
  ) => {
    for (let i = 0; i < ring.length - 1; i++) {
      const a = ring[i]!,
        b = ring[i + 1]!,
        far = Math.hypot(b[0] - a[0], b[1] - a[1]),
        ux = (b[0] - a[0]) / far,
        uy = (b[1] - a[1]) / far
      // 右回りに進むので、外は進む向きの左になる。
      const turn = Math.atan2(uy, ux) + Math.PI
      const from = isGate(a) ? 4 : 3,
        to = far - (isGate(b) ? 4 : 3),
        n = Math.max(1, Math.round((to - from) / 8))
      // 塔は手前の壁に揃うので、大きく曲がる角では、次の壁の端が塔の部屋へ食い込まないよう離す。
      const last = ring[i - 1],
        bend = last ? Math.atan2(uy, ux) - Math.atan2(a[1] - last[1], a[0] - last[0]) : 0,
        least = !isGate(a) && Math.abs(Math.sin(bend)) > 0.65 ? 8 : 0
      for (let k = 0; k < n; k++) {
        const u = Math.max(least, from + ((to - from) * (k + 0.5)) / n),
          key = `${id}${i}.${k}`
        if (lost.includes(key)) continue
        const x = a[0] + ux * u,
          y = a[1] + uy * u
        // 柱が落ちると、この一つが崩れて外へ抜けられる。
        if (key === 's1.1') {
          s.put('cityWall', x, y, { turn, when: '!fell/rib' })
          s.put('cityWallBreach', x, y, { turn, when: 'fell/rib' })
        } else s.put(stairs.includes(key) ? 'cityWallStair' : 'cityWall', x, y, { turn })
      }
    }
  }
  run('n', north, ['n1.1', 'n2.2'], [])
  run('s', south, ['s6.4'], ['s1.0', 's3.3'])
  // 角の塔は、手前の壁に向きを揃える。戸はその壁の側にあり、曲げると塞がる。
  const tower = (name: string, ring: readonly Corner[], i: number, o: Lay = {}) => {
    const a = ring[i - 1]!,
      b = ring[i]!
    return s.house('cityTower', name, b[0], b[1], {
      turn: Math.atan2(b[1] - a[1], b[0] - a[0]) + Math.PI,
      leaf: 'doorOld',
      ...o,
    })
  }
  const gate = (name: string, at: (typeof gates)['west' | 'east'], lit: boolean) => {
    // 門の口は屋根と壁に隠れやすいので、外の道の両脇で火を焚き、入る所を示す。
    for (const u of [-3.4, 3.4]) {
      const c = Math.cos(at.turn),
        n = Math.sin(at.turn)
      s.put('brazierIron', at.x + c * u - n * 6.5, at.y + n * u + c * 6.5, { lit: true })
    }
    return s.house('cityGate', name, at.x, at.y, {
      turn: at.turn,
      lit,
      doors: { 0: { open: true } },
    })
  }
  return {
    west: gate('西の門', gates.west, true),
    east: gate('東の門', gates.east, false),
    towers: [
      tower('北の見張り塔', north, 1, { lit: true }),
      tower('墓地の塔', north, 2),
      tower('東門の塔', north, 3),
      tower('崩れかけた塔', south, 1),
      tower('運河の塔', south, 2),
      tower('南の塔', south, 3),
      tower('染物の塔', south, 4),
      tower('泥の塔', south, 5),
      tower('西の塔', south, 6),
      tower('見捨てられた塔', south, 7),
    ],
  }
}
