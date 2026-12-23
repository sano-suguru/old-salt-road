import type { Land, Pos } from '../game/model'
import { distance } from '../game/model'
import { InvalidLayout } from './alternative'
import { depthOf, lotPoint } from './frontage'
import { barrier, blocked, inside, nearby } from './space'
import { at, water } from './terrain'

// 先に旅立った弔い人エルゼが残した荷札と書き置き。後のものほど役目を疑う。
export const letters: Record<string, readonly [name: string, text: string]> = {
  'else-1': [
    '書き置き',
    '「司祭は留守。鐘だけが鳴る。蜜蝋は渡せないまま、待つことにした。残りは九本。エルゼ」',
  ],
  'else-2': ['荷札', '「道の遺体に一本使った。正しいことをしたと思う。残りは八本。エルゼ」'],
  'else-3': ['書き置き', '「巣箱を十七開けた。どれも空。蝋は、もうどこからも来ない。残りは六本」'],
  'else-4': [
    '荷札',
    '「関の帳面に、遺体の重さが書いてある。葬るために、重さが要るだろうか。残りは五本」',
  ],
  'else-5': ['書き置き', '「丘の蝋燭は、どれも妙に柔らかい。ここに眠る人たちは、眠っていない」'],
  'else-6': ['荷札', '「聖堂で証文を読んだ。守られるのは灯ではなく、日付だった。残りは三本」'],
  'else-7': ['書き置き', '「釜の底に、指輪が一つ残っていた。私は、何を届けに来たのだろう」'],
  'else-8': [
    '荷札',
    '「渡し場の男は、沈めた数を言えた。私は、見送った数を言えなくなった。残りは一本」',
  ],
  'else-9': ['書き置き', '「四十一番が空いている。布はまだ新しい。ここまで来て、私は」'],
}

const slot = (g: Land, id: string) => {
  const h = g.houses.find((b) => b.id === id)!
  return lotPoint(h, 1.9, depthOf(h) / 2 + 1.2)
}
const near = (g: Land, id: string) => {
  const b = g.props.find((p) => p.id === id)
  if (!b) throw new InvalidLayout('書き置きの目印がない ' + id)
  return b
}
export function notes(g: Land) {
  const wood = g.props
    .filter((b) => b.kind === 'tree' && !b.floor && distance(b, at(480, 490)) > 28)
    .toSorted((a, b) => distance(a, at(480, 490)) - distance(b, at(480, 490)))[0]
  const spots: Record<string, Pos | undefined> = {
    'else-1': slot(g, 'D-h3'),
    'else-2': near(g, 'road-DA-2-trace'),
    'else-3': wood,
    'else-4': slot(g, 'B-h0'),
    'else-5': at(1234, 1452),
    'else-6': at(1586, 1500),
    'else-7': slot(g, 'C-h14'),
    'else-8': at(2538.4, 1611.4),
    'else-9': near(g, 'under-D-n2'),
  }
  for (const [id, spot] of Object.entries(spots)) {
    if (!spot) throw new InvalidLayout('書き置きの目印がない ' + id)
    const room = inside(g, spot)
    let place: Pos | undefined
    for (let i = 2; i < 240 && !place; i++) {
      const r = Math.sqrt(i) * 0.4
      const p = at(spot.x + Math.cos(i * 2.4) * r, spot.y + Math.sin(i * 2.4) * r, spot.floor)
      if (
        blocked(g, p, 0.42) ||
        inside(g, p) !== room ||
        (!p.floor && water(p.x, p.y, g.template)) ||
        nearby(g, p, 1.2).some(
          (b) => b.hp > 0 && b.kind !== 'wall' && b.kind !== 'stone' && distance(b, p) < 1.1,
        ) ||
        g.actors.some((a) => distance(a, p) < 1.5) ||
        (p.floor < 0 && barrier(g, spot, p, 'sight'))
      )
        continue
      place = p
    }
    if (!place) throw new InvalidLayout('書き置きを置けない ' + id)
    g.props.push({
      ...place,
      id,
      kind: 'sign',
      name: letters[id]![0],
      w: 0.4,
      h: 0.4,
      hp: 60,
      items: [],
    })
  }
}
