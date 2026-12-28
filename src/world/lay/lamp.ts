import type { Site } from '../site.ts'

// 血の灯り。袋を切り取ると旗 id が立ち、その街灯は消えたままになる。
export function lamp(s: Site, id: string, x: number, y: number, turn: number, old = false) {
  s.put(old ? 'lampOld' : 'lampBlood', x, y, { turn, when: `!${id}` })
  s.put(old ? 'lampOldEmpty' : 'lampEmpty', x, y, { turn, when: id })
  s.post(id, 'act', '血の灯り', s.at(x, y), {
    when: `!${id}`,
    reach: 1.3,
    data: {
      verb: '灯りの袋を切り取る',
      time: 50,
      gives: ['bloodVial'],
      sets: { [id]: 1 },
      sound: 'glass',
      loud: 5,
      say: '袋を切ると、通りのここだけが暗くなった',
    },
  })
}
// 灯りにつながれた点灯夫。灯りの足元から歩き始める。
export function keeper(s: Site, id: string, x: number, y: number, way: number) {
  s.seat(
    `${id}/keeper`,
    'lamplighter',
    { ...s.at(x + Math.cos(way) * 1.6, y + Math.sin(way) * 1.6), turn: way },
    { when: `!${id}`, lamp: id, fed: { x, y }, drops: ['bloodVial'] },
  )
}
