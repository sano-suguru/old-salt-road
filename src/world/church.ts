// 正門から回廊を通って施療室へ。地下の通り抜けに鍵も討伐も要らない。
import { stack } from '../game/catalog'
import { distance, pos, type House, type Kind, type Land, type Prop } from '../game/model'
import { at } from './terrain'
import { InvalidLayout } from './alternative'

export const chapel = { x: 588, y: 1500, w: 11, h: 12 }
export const ward = { x: 602, y: 1500, w: 8, h: 10 }

export function church(g: Land, chapelHouse: House, wardHouse: House) {
  function put(
    id: string,
    kind: Kind,
    name: string,
    x: number,
    y: number,
    w = 0.8,
    h = 0.8,
    floor = 0,
  ) {
    const p: Prop = {
      id: 'D-' + id,
      kind,
      name,
      x,
      y,
      w,
      h,
      floor,
      hp: kind === 'door' ? 40 : kind === 'stone' ? 1 : 60,
      items: [],
    }
    if (!floor)
      for (const b of [chapelHouse, wardHouse]) {
        if (Math.abs(x - b.x) <= b.w / 2 && Math.abs(y - b.y) <= b.h / 2) p.house = b.id
      }
    g.props.push(p)
    return p
  }
  put('altar', 'crate', '祭壇', 588, 1495.5, 2.4, 0.95)
  const table = put('table', 'crate', 'パンを置く台', 591, 1503, 1.8, 0.85)
  table.items.push(stack('D-loaf', 'bread'))
  put('gutter', 'facility', '教会の雨樋', 590, 1506.5)
  put('basin', 'facility', '洗い場', 605, 1497)
  put('jug', 'well', '台所の水甕', 605, 1503.5)
  put('bed', 'bed', '簡易寝台', 604, 1501, 1.1, 1.8)
  put('stove', 'hearth', '台所の炉', 604.8, 1499)
  const keeper = put('keeper', 'shelf', '鍵番の棚', 600, 1503, 1.6, 0.65)
  const key = stack('D-store-key', 'key')
  keeper.items.push(key, { ...stack('D-skin', 'flask'), water: 1 })
  // 両棟の壁から渡した梁と柱に架かる既設の回廊。
  for (const x of [594, 597.5])
    for (const y of [1498.5, 1501.5]) {
      put('column-' + x + '-' + y, 'post', '回廊の柱', x, y, 0.3, 0.3)
    }
  put('cloister', 'roof', '回廊の屋根', 595.75, 1500, 4.5, 3)

  // 搬入口は外から木製ドアを割れる。内側の横木も同じ戸に作用する。
  put('hatch-back', 'stone', '石壁', 603, 1486.5, 3, 0.3)
  for (const x of [601.5, 604.5]) put('hatch-side-' + x, 'stone', '石壁', x, 1488, 0.3, 3)
  const hatch = put('hatch', 'door', '搬入口の板戸', 603, 1489.5, 3, 0.3)
  hatch.barred = true

  const below = (id: string, kind: Kind, name: string, x: number, y: number, w = 0.8, h = 0.8) =>
    put(id, kind, name, x, y, w, h, -1)
  for (const [id, name, x, y] of [
    ['tower', '鐘楼下の階段', 585, 1496.5],
    ['yard', '裏庭の搬入口', 603, 1488],
  ] as const) {
    const down = put(id, 'stairs', '納骨堂・' + name, x, y, 1.4, 1.4)
    const up = below(id + '-return', 'stairs', name + 'から地上へ', x, y, 1.4, 1.4)
    down.to = pos(up)
    up.to = pos(down)
  }
  below('bar', 'facility', '搬入口の横木', 601.5, 1488).to = pos(hatch)

  const bell = put('bell', 'bell', '前庭の鐘', 585, 1499)
  // 正門西の壁から前庭へ垂れた綱。音源と再使用時刻は尖塔下の仕掛けに一つだけ。
  put('cord', 'facility', '鐘楼の引き綱', 583.65, 1506.6, 0.5, 0.36).to = pos(bell)
  const grille = put('grille', 'facility', '鐘楼の格子', 586, 1499)
  const chime = below('chime', 'bell', '格子の小鐘', 585, 1499)
  bell.to = pos(chime)
  grille.to = pos(chime)
  chime.to = pos(grille)

  const stone = (id: string, x: number, y: number, w: number, h: number, name = '石壁') =>
    below(id, 'stone', name, x, y, w, h)
  stone('vault-end-580', 580, 1495, 0.5, 20)
  // 東は施療院の地下へ続く。南が入口、北が搬入口の脇へ戻る近道。
  for (const [i, [from, to]] of (
    [
      [1485, 1487],
      [1489, 1502],
      [1504, 1505],
    ] as const
  ).entries())
    stone('vault-end-606-' + i, 606, (from + to) / 2, 0.5, to - from)
  for (const y of [1485, 1505]) stone('vault-side-' + y, 593, y, 26, 0.5)
  // 階段を降りると鉄格子越しに広間。両端の隙間は人が通れて巨人が通れない。
  stone('bars', 587, 1499, 0.22, 7, '鉄格子')
  stone('bars-north', 587, 1489.6, 0.5, 9.2)
  stone('bars-south', 587, 1504.4, 0.5, 1.2)
  // 石柱の列に沿って南へ回ると広間を避けられる。
  for (const x of [590, 594, 598, 602]) {
    stone('pier-' + x, x, 1501, 0.9, 1.1, '石柱')
    stone('base-' + x, x, 1495, 0.9, 1.1, '石柱')
  }
  below('coffin', 'crate', '擦り傷のある棺', 591, 1492, 2.1, 0.9)
  below('coffin-empty', 'crate', '空の棺', 591, 1490, 2.1, 0.9)
  const cache = below('tools', 'crate', '棺の脇の道具箱', 589, 1492)
  for (const item of ['clean', 'mallet', 'rope']) cache.items.push(stack('D-tools-' + item, item))
  // 予備庫は通り抜けから分離する。唯一の鍵は地上の公開側の棚にある。
  for (const x of [594, 600]) stone('store-end-' + x, x, 1488, 0.3, 6)
  for (const x of [595.1, 598.9]) stone('store-front-' + x, x, 1491, 2.2, 0.3)
  const gate = below('store', 'door', '予備庫の戸', 597, 1491, 1.6, 0.26)
  gate.barred = true
  gate.keyId = key.id
  const chest = below('reserves', 'crate', '施療の備蓄', 597, 1487)
  chest.items.push(
    stack('D-wrap', 'bandage', 2),
    stack('D-band', 'linen'),
    stack('D-stone', 'whetstone'),
  )
}

export const cryptPositions = [
  at(589, 1499, -1),
  at(592, 1496.5, -1),
  at(597, 1498, -1),
  at(599, 1493, -1),
]

// 墓地に遺品が残っても、納骨堂の巨人に届くのは格子を通った音だけ。
export function checkChurch(g: Land) {
  const ghoul = g.actors.find((a) => a.id === 'm1')
  const giant = g.actors.find((a) => a.id === 'm3')
  const yard = g.props.filter((p) => p.kind === 'grave')
  if (
    !ghoul ||
    !giant ||
    ghoul.floor !== 0 ||
    giant.floor !== -1 ||
    yard.length !== 12 ||
    !yard.every((p) => p.floor === 0) ||
    !yard.some((p) => distance(p, ghoul) < 4)
  )
    throw new InvalidLayout('墓地と納骨堂の住処')
  const part = (id: string) => g.props.find((p) => p.id === 'D-' + id)
  const top = part('grille'),
    bell = part('bell'),
    chime = part('chime')
  if (
    !top?.to ||
    !bell?.to ||
    !chime?.to ||
    top.floor !== 0 ||
    chime.floor !== -1 ||
    distance(bell, top) > 1 ||
    distance(bell.to, chime) !== 0 ||
    distance(top.to, chime) !== 0 ||
    distance(chime.to, top) !== 0 ||
    distance(chime, giant) > 12
  )
    throw new InvalidLayout('鐘楼の格子と小鐘の接続')
}
