import { siegeAnchors, siegeHole, siegeSlack, siegeStays } from '../../../art/forms/siege.ts'
import type { Fall } from '../../fall.ts'
import type { Pulse } from '../../pulse.ts'
import type { Site } from '../../site.ts'

// 丘へ進む途中で、溝の手前の柔らかい土に前の足が沈み、傾いて止まった攻城塔。
const tower = { x: 551.6, y: 719.1, turn: 1 } as const
const up = '!fall/siege',
  down = 'fell/siege'
const along = (u: number, v: number): [number, number] => {
  const c = Math.cos(tower.turn),
    s = Math.sin(tower.turn)
  return [tower.x + u * c - v * s, tower.y + u * s + v * c]
}
// 倒れた塔が溝を跨ぐ所。
const [cx, cy] = along(7.6, 0)
export const crossing = { x: cx, y: cy } as const
// 頂が坑道の天井を破る所。
const [hx, hy] = along(siegeHole, 0)
export const breach = { x: hx, y: hy, turn: tower.turn } as const
export function siege(s: Site) {
  s.put('siegeBase', tower.x, tower.y, { turn: tower.turn, when: '!fell/siege' })
  s.put('siegeStand', tower.x, tower.y, { turn: tower.turn, when: up })
  s.put('siegeCore', tower.x, tower.y, { turn: tower.turn, when: up })
  s.put('siegeFallen', tower.x, tower.y, { turn: tower.turn, when: down })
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
  s.post('towerRope', 'sign', '綱に結んだ布', spot(-6.4, -2.6), {
    text: '布の一枚に「引かせてごめんなさい」とある。裏にも、同じ事が小さな字で詰めて書いてある。',
    reach: 2,
  })
  s.post('towerPost', 'sign', '柱の彫り字', spot(-2.6, 1.9), {
    text: '「白い岩の丘に着けば休めると、隊長は言った」とある。横に日数を数えた傷が九つあり、十はない。',
    reach: 1.8,
    when: up,
  })
  s.put('cargo', ...along(-2.1, -3), { turn: tower.turn + 0.35 })
  s.store('tower', '攻城塔の荷', spot(-2.4, -2.2), {
    fixed: ['rope', 'plank*2', 'mail'],
    reach: 2.2,
  })
  // 芯の綱を根元で切ると、傾きを支える物がなくなる。
  s.post('towerCore', 'act', '塔の芯の綱', spot(-2.5, 0.5), {
    reach: 1.9,
    when: up,
    data: {
      verb: '根元で綱を切る',
      tool: ['hatchet', 'greataxe', 'saw'],
      time: 130,
      sound: 'chop',
      loud: 15,
      sets: { towerCut: 1 },
    },
  })
  s.put('siegeSnapped', ...along(3.4, 4.6), { turn: tower.turn + 0.3 })
}
export const siegeFall: Fall = {
  id: 'siege',
  ...tower,
  warn: 2.8,
  drop: 1.6,
  settle: 0.4,
  stays: siegeStays.map(([foot, head]) => ({ foot, head, slack: siegeSlack })),
  pieces: ['siegeStand', 'siegeCoreCut', 'siegeBridge'].map((part) => ({
    part,
    axis: [1.7, -0.5],
    tilt: 1.24,
    go: [0, 1.04],
  })),
  rest: ['siegeFallen'],
  shards: [
    ['wreckShield', 12.2, 3.9, 0.7],
    ['wreckShield', 10.9, -4.3, 2.2],
    ['wreckFloor', 2.9, -5, 0.4],
    ['wreckFloor', 15.6, 2.8, 1.3],
    ['wreckFloor', 12.4, -3.1, -0.5, 1.1],
    ['wreckFloor', 1.6, 3.3, 2.6, 0.9],
    ['wreckRail', 14.9, -3.6, 0.9],
    ['wreckRail', 5.2, 4.9, 2],
    ['wreckCord', 16.6, 0.5, 0.2, 1.1],
    ['wreckCord', 0.2, -4.4, 1.7],
    ['wreckBone', 17.2, -2.2, 0.5],
    ['wreckBone', 11.2, 5.9, 2.4, 0.9],
    ['wreckChips', 3.8, 3.1, 0.3],
    ['wreckChips', 11.7, 2, 1.2, 1.1],
    ['wreckChips', 13.1, -5.2, 2],
    ['wreckChips', 16.2, 4.7, 3.1],
    ['wreckChips', 18.6, 0.9, 4],
    ['wreckChips', 5.4, -5.6, 5, 1.1],
  ],
  dust: [0.98, 0.85, 0.66],
  hit: { from: 0.6, to: 14.6, half: 2.4 },
  when: ['towerCut', 'stake/field'],
  near: 12,
  fire: 2.4,
  warned: '塔がきしみ、溝の方へ傾き始めた。離れないと下敷きになる',
  told: '塔が溝を跨いで倒れ、頂が地面を突き抜けた。下に、掘った穴がある',
  opened: '倒れた塔の下に、穴が開いた',
  under: {
    flag: 'sapDug',
    warned: '土が崩れ、真上で塔がきしみ始めた',
    told: '塔の頂が天井を突き破った。瓦礫の間から、外の光が差している',
    opened: '崩れた天井から、外の光が差している',
  },
}
export const siegePulse: readonly Pulse[] = [
  {
    parts: [0, 1, 2, 3].map((i) => `siegePull${i}`),
    x: tower.x,
    y: tower.y,
    turn: tower.turn,
    when: up,
  },
]
