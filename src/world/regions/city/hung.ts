import { hungAt, ribBreak } from '../../../art/forms/city-rib.ts'
import type { Fall } from '../../fall.ts'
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
// 東の端の柱。ほかの柱から外れて城壁の外まで伸び、先に吊った家がある。
const east = { x: 1022.5, y: 383, turn: -0.314 } as const
const along = (u: number, v: number): [number, number] => {
  const c = Math.cos(east.turn),
    s = Math.sin(east.turn)
  return [east.x + u * c - v * s, east.y + u * s + v * c]
}
const [homeX, homeY] = along(hungAt.u, hungAt.v)
export const ribFall: Fall = {
  id: 'rib',
  ...east,
  warn: 3,
  drop: 1.1,
  pieces: [
    { part: 'ribTop', axis: ribBreak, tilt: 0.5, go: [1, -3.4] },
    {
      part: 'hungE',
      at: [hungAt.u, hungAt.v, high - floor - under],
      axis: [0, hungAt.top - high + floor + under],
      tilt: -0.34,
      go: [0.6, -6.4],
    },
  ],
  rest: ['ribFallen', 'cityWallBreach'],
  shards: [
    ['wreckFloor', 3.2, -5.6, 0.4],
    ['wreckFloor', 9.5, -3.4, 1.9],
    ['wreckRail', 2.6, -2.6, 2.4],
    ['wreckRail', 9.6, 5.1, 0.6],
    ['wreckCord', 8.2, -5.2, 0.3],
    ['wreckCord', 4.2, 4.9, 2.8],
    ['wreckBone', 6.8, 5.4, 0.7, 1.3],
    ['wreckBone', 17.4, -3.2, 2.1, 1.2],
    ['wreckBone', 2.9, 4, 1.3],
    ['wreckChips', 1.7, -3.6, 1, 1.2],
    ['wreckChips', 7.7, 4.4, 0.3, 1.3],
    ['wreckChips', 10.2, -0.6, 2.4],
    ['wreckChips', 15.4, -1.7, 4, 1.2],
    ['wreckChips', 19.8, 1, 3],
    ['wreckChips', 18.6, -5.2, 5, 0.9],
    ['wreckShield', 15.6, -4.9, 1.1, 0.8],
  ],
  dust: [1.9, 1.6, 1.2],
  hit: { from: 2, to: 21, half: 2.8 },
  when: ['stake/mine'],
  near: 12,
  warned: '頭の上で柱が鳴り、吊った家が傾き始めた。離れないと下敷きになる',
  told: '柱が折れ、吊った家ごと城壁の上へ落ちた。壁が外まで崩れている',
  opened: '柱が落ちた所で、城壁が崩れた',
}
export const hungPulse: readonly Pulse[] = [
  {
    parts: ['hungE'],
    x: homeX,
    y: homeY,
    z: floor + hungAt.top,
    hang: floor + hungAt.top - high + under,
    turn: east.turn,
    lift: 0.07,
    sway: [0.012, 0.016],
    when: '!fall/rib',
  },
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
  s.put('ribStump', east.x, east.y, { turn: east.turn })
  s.put('ribTop', east.x, east.y, { turn: east.turn, when: '!fall/rib' })
  s.put('ribFallen', east.x, east.y, { turn: east.turn, when: 'fell/rib' })
  s.post('rib/wall', 'sign', '落ちた家の壁板', s.at(...along(3.7, -3.4)), {
    text: '「綱が鳴らなくなったら、夜のうちに下りる」。その下に、下りた人の名が三つある。四つ目は書きかけになっている。',
    reach: 2,
    when: 'fell/rib',
  })
  s.put('bundle', ...along(7, -4.9), { turn: 0.9, when: 'fell/rib' })
  s.store('rib', '落ちた家の荷', s.at(...along(7, -4.9)), {
    fixed: ['rope', 'bandage', 'cloth*2', 'coin*9'],
    reach: 2.2,
    when: 'fell/rib',
  })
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
