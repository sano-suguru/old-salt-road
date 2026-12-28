import { siegeAnchors } from '../../../art/forms/siege.ts'
import type { Pulse } from '../../pulse.ts'
import type { Site } from '../../site.ts'

// 丘へ進む途中で、爆ぜた窪みに足を取られて傾いた攻城塔。
const tower = { x: 540.4, y: 710.6, turn: -2.86 } as const
const along = (u: number, v: number): [number, number] => {
  const c = Math.cos(tower.turn),
    s = Math.sin(tower.turn)
  return [tower.x + u * c - v * s, tower.y + u * s + v * c]
}
export function siege(s: Site) {
  s.put('siegeStand', tower.x, tower.y, { turn: tower.turn })
  for (const [i, [u, v]] of siegeAnchors.entries()) {
    const [x, y] = along(u, v)
    s.put('siegePeg', x, y, {
      turn: tower.turn + Math.PI + (i ? 0.1 : -0.15),
      z: s.ground(tower.x, tower.y),
    })
  }
  // 使っていた者が残した物。芯の綱を切り開いた所に、布と花と詫びの言葉がある。
  const spot = (u: number, v: number) => s.at(...along(u, v))
  s.put('candles', ...along(-2.7, -2.3), { lit: true })
  s.put('offering', ...along(-3, 1.9), { turn: 0.6 })
  s.put('lampNiche', ...along(-5, 0.2), { turn: tower.turn + Math.PI / 2 })
  s.post('towerRope', 'sign', '綱に結んだ布', spot(-6.4, -2.6), {
    text: '布の一枚に「引かせてごめんなさい」とある。裏にも、同じ事が小さな字で詰めて書いてある。',
    reach: 2,
  })
  s.post('towerPost', 'sign', '柱の彫り字', spot(-2.6, 1.9), {
    text: '「丘に着いたら休ませる」とある。横に日数を数えた傷が九つあり、十はない。',
    reach: 1.8,
  })
  s.store('tower', '傾いた攻城塔', spot(-2.4, -2.2), {
    fixed: ['rope', 'plank*2', 'mail'],
    reach: 2.2,
  })
  s.put('siegeSnapped', ...along(7.4, 1.6), { turn: tower.turn + 0.3 })
}
export const siegePulse: readonly Pulse[] = [
  {
    parts: [0, 1, 2, 3].map((i) => `siegePull${i}`),
    x: tower.x,
    y: tower.y,
    turn: tower.turn,
  },
]
