import type { Fall } from '../../fall.ts'
import type { Pulse } from '../../pulse.ts'
import type { Site } from '../../site.ts'
import { seat, socket } from './land.ts'

// 眼を船の灯りにした塔。眼が閉じるか楔を打つと、綱が止まり、上の灯りも消える。
const lit = '!fortressShut&!stake/fortress'
const turn = socket.face
const c = Math.cos(turn),
  s1 = Math.sin(turn)
const from = (u: number, v: number) => ({
  x: socket.x + u * c - v * s1,
  y: socket.y + u * s1 + v * c,
})
const lamp = { ...from(-7.5, 0), up: 12.6, turn }
export const lampPulse: readonly Pulse[] = [
  { parts: [0, 1, 2].map((i) => `eyeLamp${i}`), ...lamp, base: socket, swell: 0.04, when: lit },
  { parts: [0, 1, 2].map((i) => `eyePull${i}`), ...seat, base: socket, turn, when: lit },
]
export const lampFall: Fall = {
  id: 'lamp',
  x: socket.x,
  y: socket.y,
  turn,
  warn: 3,
  drop: 1.3,
  pieces: [
    { part: 'eyeTowerTop', axis: [-6.2, 8], tilt: 1.45, go: [6.4, -7.2] },
    // 灯りは骨の輪から外れ、先へ飛ぶ。
    { part: 'eyeLampOut', at: [-7.5, 0, 12.6], axis: [1.3, -4.6], tilt: 1.45, go: [12.6, -9.6] },
  ],
  rest: ['eyeStump', 'eyeFallen', 'eyeLampBroken'],
  shards: [
    ['wreckBone', 9.4, 3.4, 2, 0.9],
    ['wreckBone', 4.4, -4.3, 0.6],
    ['wreckBone', 16.4, -1.9, 1.1, 0.8],
    ['wreckCord', 7.2, 4.8, 0.9],
    ['wreckCord', -1.4, -4.1, 2.2],
    ['wreckCord', 12.9, 4.2, 4, 0.9],
    ['wreckChips', 1, 4.4, 0.4],
    ['wreckChips', 6.4, -4.4, 1.7, 1.2],
    ['wreckChips', 10.4, 0.6, 3],
    ['wreckChips', 13.4, -3.6, 5, 1.1],
    ['wreckChips', 17.4, 0.9, 2.4],
    ['wreckChips', 16.2, 4.3, 0.9],
  ],
  dust: [2, 1.65, 1.2],
  hit: { from: -2.5, to: 13, half: 2.8 },
  when: ['stake/fortress'],
  near: 12,
  warned: '灯りの塔がきしみ、広間の方へ傾き始めた。離れないと下敷きになる',
  told: '塔の上半分が広間へ落ち、転がった灯りが白い杭の列を砕いた。そこから中庭へ出られる',
  opened: '白い杭が砕け、中庭への道が開いた',
}
export function lighthouse(s: Site) {
  s.put('eyeTower', socket.x, socket.y, { turn, when: '!fell/lamp' })
  s.put('eyeTowerTop', socket.x, socket.y, { turn, when: '!fall/lamp' })
  s.put('eyeStump', socket.x, socket.y, { turn, when: 'fell/lamp' })
  s.put('eyeFallen', socket.x, socket.y, { turn, when: 'fell/lamp' })
  const { x, y, up } = lamp
  s.put('eyeDrip', x, y, { turn, up: up - 1, when: lit })
  s.put('eyeLampOut', x, y, { turn, up, when: 'stake/fortress&!fall/lamp' })
  s.put('eyeLampOut', x, y, { turn, up, when: 'fortressShut&!stake/fortress' })
  const foot = from(-8.6, 12.2)
  s.put('offering', foot.x, foot.y, { turn: 0.4 })
  s.post('lamp', 'sign', '柱に彫った字', s.at(foot.x, foot.y), {
    text: '「沖の船のために、まぶたを借りる。嵐の夜だけ」。下に別の手で「毎晩」と彫り足してある。',
    reach: 2.2,
  })
  const line = from(-3.9, -2.6)
  s.post('pull', 'sign', '眼へ下りる綱', s.at(line.x, line.y), {
    text: '結んだ布の一枚に「痛くないように、油を塗りました」。日付は、二百年前だ。',
    reach: 1.7,
    when: '!fell/lamp',
  })
  // 口の外まで転がった灯り。
  const shell = from(14.6, 2.3)
  s.put('eyeLampBroken', shell.x, shell.y, { turn: turn - 0.5, when: 'fell/lamp' })
  const chip = from(14.4, 0.6)
  s.post('shell', 'sign', '割れた灯り', s.at(chip.x, chip.y), {
    text: 'まぶたの内側に細い字が彫ってある。「冬に消したら、三隻が戻らなかった。それからは消していない」',
    reach: 2,
    when: 'fell/lamp',
  })
}
