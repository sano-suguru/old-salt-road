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
export function lighthouse(s: Site) {
  s.put('eyeTower', socket.x, socket.y, { turn })
  const { x, y, up } = lamp
  s.put('eyeDrip', x, y, { turn, up: up - 1, when: lit })
  s.put('eyeLampOut', x, y, { turn, up, when: 'stake/fortress' })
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
  })
}
