import type { Pulse } from '../../pulse.ts'
import type { Site } from '../../site.ts'
import { floor } from './ground.ts'

// 街をまたぐ白い柱の位置、向き、大きさ。
const ribs = [
  [950.6, 384, 0.06, 1.12],
  [963, 385.6, -0.05, 1.05],
  [977.4, 370.6, 0.04, 1.2],
  [989.4, 367.6, 0.02, 1.24],
  [1003.6, 366.4, -0.08, 1.12],
  [1021, 386, -0.1, 1.1],
  [936.4, 373, 0.12, 1],
  [923.6, 377.6, 0.16, 1.1],
] as const
// 柱から吊った床の高さ。どの床も、通りの上で揃える。
const high = floor + 6.3
// 部品の下端から床までの高さ。
const under = 2
const hung = [
  { part: 'hungA', x: 952.93, y: 371.49, top: 13.62, turn: 0.27 },
  { part: 'hungB', x: 963.99, y: 374.56, top: 12.44, turn: 0.27 },
  { part: 'hungC', x: 979.65, y: 360.2, top: 13.07, turn: -0.28 },
  { part: 'hungD', x: 991.51, y: 356.81, top: 13.5, turn: -0.28 },
] as const
// 吊った家から隣へ渡る板。
const bridges = [
  { part: 'hungBridgeA', from: hung[0], out: 1.75 },
  { part: 'hungBridgeB', from: hung[2], out: 1.75 },
] as const
// 途中で止まった荷の台と、下げたままの綱。人の頭の上から目の高さまで下りる。
// tall は部品の下端から柱の中心まで。
const low = [
  { part: 'hungLoad', x: 964.17, y: 379.26, top: 9.1, tall: 8.05, turn: 0.5 },
  { part: 'hungLoad', x: 979.22, y: 364.66, top: 9.25, tall: 8.05, turn: -0.3 },
  { part: 'hungLines', x: 952.41, y: 378.49, top: 8.63, tall: 7.6, turn: 0.1 },
  { part: 'hungLines', x: 991.06, y: 362, top: 8.95, tall: 7.6, turn: 0 },
] as const
export const hungPulse: readonly Pulse[] = [
  ...hung.map(({ part, x, y, top, turn }, i) => ({
    parts: [part],
    x,
    y,
    z: floor + top,
    hang: floor + top - high + under,
    turn,
    lift: 0.07,
    late: i % 2 > 0,
    sway: [0.012, 0.016] as const,
  })),
  ...low.map(({ part, x, y, top, tall, turn }, i) => ({
    parts: [part],
    x,
    y,
    z: floor + top,
    hang: tall,
    turn,
    late: i % 2 > 0,
    lift: 0.06,
    sway: [0.022, 0.026] as const,
  })),
  ...bridges.map(({ part, from, out }) => ({
    parts: [part],
    x: from.x + Math.cos(from.turn) * out,
    y: from.y + Math.sin(from.turn) * out,
    z: high - under,
    turn: from.turn,
    lift: 0.05,
    sway: [0, 0.03] as const,
  })),
]
export function district(s: Site) {
  for (const [x, y, turn, size] of ribs) s.put('rib0', x, y, { turn, size })
  for (const [x, y, turn, size] of ribs.slice(0, 4)) s.put('ribVein', x, y, { turn, size })
  s.post('rib', 'sign', '白い柱', s.at(977.6, 372), {
    text: '石ではない。筋が一方向に走り、欠けた所に細かい穴がある。根元に「削った者は、手首を切り落とす」と彫ってある。',
    reach: 2,
  })
  // 吊った家へ上がる縄梯子は、上から引き上げてある。
  s.post('hung', 'sign', '柱に結んだ札', s.at(951.4, 385.6), {
    text: '「上の家、空きなし」。札の裏には「綱が鳴っても驚かないこと。鳴らない夜は、すぐ下りること」とある。',
    reach: 1.8,
  })
  s.post('hung/cloth', 'sign', '柱の根元の布', s.at(990.6, 369.2), {
    text: '「釘を打って申し訳ありません。冬の間だけ、上に住まわせてください」。二十年前の日付がある。',
    reach: 1.8,
  })
}
