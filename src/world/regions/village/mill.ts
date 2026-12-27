import { verge } from '../../lay/wayside.ts'
import type { Site } from '../../site.ts'

// 水車の輪の中心。回っている間は、画面の側が毎コマ描く。
export const wheel = { x: 394.7, y: 306.65, z: 6.6 }
// 荷の綱の両端。村の南の門の内側と、畑の先の道端を結ぶ。
export const hoist = ['near', 'far'] as const
export function millworks(s: Site) {
  s.put('millWheel', wheel.x, wheel.y, { z: wheel.z, when: '!millOn' })
  const spot = s.at(392.4, 307.6)
  s.post('mill/fix', 'act', '止まった水車', spot, {
    when: '!millFixed',
    reach: 2.2,
    data: {
      verb: '割れた羽根を取り替え、水車を直す',
      time: 210,
      tool: ['hammer'],
      need: [
        ['plank', 3],
        ['nails', 6],
        ['rope', 1],
      ],
      sets: { millFixed: 1 },
      sound: 'creak',
      loud: 18,
      say: '羽根が水をつかんだ。小屋の中で、杵が落ち始めた',
    },
  })
  // 血で回すと、直す材料がいらない。乾くと止まり、音が遠くまで届く。
  s.post('mill/blood', 'act', '水車の軸', spot, {
    when: '!millFixed&!millBlood',
    reach: 2.2,
    data: {
      verb: '軸の溝に神の血を注ぐ',
      time: 40,
      again: true,
      need: [['bloodVial', 1]],
      sets: { millBlood: 1 },
      vein: 4,
      sound: 'ember',
      loud: 12,
      say: '割れた輪が、流れに逆らって回り出した。軋む音が、谷に響いている',
    },
  })
  s.post('mill/grind', 'act', '杵と臼', s.at(396.4, 303.9), {
    reach: 1.9,
    data: {
      verb: '麦を搗いて粉にする',
      time: 70,
      again: true,
      if: 'millOn',
      deny: '水車が止まっていて、杵が動かない',
      need: [['grain', 3]],
      gives: ['flour*3'],
      sound: 'wheel',
      loud: 8,
    },
  })
  const v = verge(s, 'village-field', 0.34),
    ends = [s.at(418.4, 279.6), v.at(0, -4.4)]
  hoist.forEach((id, i) => {
    const p = ends[i]!
    s.put('chainPost', p.x, p.y, { turn: 0.4 })
    s.put('winch', p.x + 1.3, p.y + 0.4, { turn: 0.3 })
    s.put('trenchPlank', p.x, p.y + 1.9, { turn: 0.2 })
    s.post(`hoist/${id}`, 'act', '荷の綱', s.at(p.x + 0.4, p.y + 1), {
      reach: 2.2,
      data: {
        verb: i ? '荷車を綱に掛け、村へ送る' : '荷車を綱に掛け、道の先へ送る',
        time: 50,
        again: true,
        if: 'millOn',
        deny: '水車が止まっていて、綱が動かない',
        sets: { hoist: i ? 2 : 1 },
      },
    })
  })
  // 綱を渡した杭が、道の脇に続く。
  for (const u of [0.12, 0.16, 0.2, 0.24, 0.28, 0.31])
    verge(s, 'village-field', u).put('chainPost', 0, -4.2, 0.4)
}
