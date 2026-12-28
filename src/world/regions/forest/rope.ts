import type { Pulse } from '../../pulse.ts'
import { things } from '../../lay/outside.ts'
import type { Site } from '../../site.ts'

// 縄ない場。吊り村の綱は、すべてここで撚った。
const walk = { x: 1288, y: 396.4, turn: 0.45, long: 11.4 } as const
const along = (u: number, v: number): [number, number] => [
  walk.x + u * Math.cos(walk.turn) - v * Math.sin(walk.turn),
  walk.y + u * Math.sin(walk.turn) + v * Math.cos(walk.turn),
]
export function ropewalk(s: Site) {
  const { turn, long } = walk
  s.put('ropeRack', walk.x, walk.y, { turn })
  const [ex, ey] = along(long, 0)
  s.put('ropeFoot', ex, ey, { turn, z: s.ground(walk.x, walk.y) })
  things(s, [
    ['lampNiche', ...along(3.2, -3), turn],
    ['offering', ...along(1.9, 2.4), 0.3],
    ['candles', ...along(2.2, 1.7), 0.5, { lit: true }],
    ['ropeCoil', ...along(9.6, 1.6), 0.4],
    ['ropeCoil', ...along(10.4, 2.3), 1.4],
    ['ropeCoil', ...along(9.2, -1.6), 2.2],
    ['basket', ...along(2.6, -1.7), 0.6],
    ['bucket', ...along(1.8, -2.2), 0],
    ['stool', ...along(5, 1.3), 0.2],
    ['bench', ...along(6.6, -1.8), turn + 0.05],
  ])
  s.post('rope/comb', 'sign', '骨の櫛', s.at(...along(1.4, 0.9)), {
    text: '歯の根元に「濡らしてから、毛先から」とある。隣に、小さく「痛がっている気がする」と彫ってある。',
    reach: 1.9,
  })
  s.post('rope/line', 'sign', '撚りかけの綱', s.at(...along(7.6, 0.4)), {
    text: '札が下がっている。「橋の分。いただく前に、必ず謝ること」。裏は、謝った回数を数える線で埋まっている。',
    reach: 1.9,
  })
}
export const ropePulse: readonly Pulse[] = [
  { parts: [0, 1, 2].map((i) => `ropeSpan${i}`), x: walk.x, y: walk.y, turn: walk.turn },
  {
    parts: ['ropeStone'],
    x: along(walk.long, 0)[0],
    y: along(walk.long, 0)[1],
    base: walk,
    up: 2.92,
    hang: 2.9,
    turn: walk.turn,
    twist: 0.9,
    lift: 0.1,
    sway: [0.03, 0.02],
  },
]
