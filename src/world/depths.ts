import { stack } from '../game/catalog'
import type { Kind, Land, Pos, Prop } from '../game/model'
import { worldRoll } from './random'
import { at, centre } from './terrain'
import { cellarVersion } from './version'

// 地下の奥。一文字を1 m四方とし、広間の壁に開けた二か所の口から出入りする。
// 広間を仕切る戸は出口側からだけ開くので、最初の一度は奥を通り、帰りは戸を抜けて短く戻れる。
//   # 岩盤  + 戸  L 鍵の掛かった戸  W 内側に横木のある戸  ! その横木
//   k 鍵の箱  s 施錠した部屋の箱  c 木箱  h 棚  b 寝台  t 台  p 柱
//   O 部屋の中心にある設備  x 遺体  n 痕跡  * 消えかけた蝋燭
const plans: Record<string, string[]> = {
  A: [
    '############################',
    '########............########',
    '#.....##............##.....#',
    '#..s..##............##..k..#',
    '#.....##......O.....++.....#',
    '#.....##.........n..++.....#',
    '###LL###............########',
    '#......#............########',
    '#..c...#.*..............####',
    '#......+................####',
    '#......+............##..####',
    '#......##############......#',
    '#......##..........##......#',
    '#..n...##..c.......##..p...#',
    '#..#####........x.......*..#',
    '#..#####...................#',
    '#..#####..........#######..#',
    '#..######################..#',
  ],
  B: [
    '############################',
    '#....#....#....#....########',
    '#.b..#....#.b..#.k..##.....#',
    '#...n#..x.#....#....##.t...#',
    '##++###++###++###++###.....#',
    '#.....................+....#',
    '#.....................+....#',
    '#.*.....................*..#',
    '#..#####..#############....#',
    '#..#####..#############....#',
    '#..##............########..#',
    '#..##............########..#',
    '#..##.....O......#...s.##..#',
    '#..##............L.....##..#',
    '#..##..n......*..L.....##..#',
    '#..##............#...c.##..#',
    '#..######################..#',
    '#..######################..#',
  ],
  C: [
    '############################',
    '######.....#################',
    '####........####......######',
    '###..........##...k....#####',
    '###....O.....##........#####',
    '###...........#..####..#####',
    '####..............###..#####',
    '######............###..#####',
    '####....####..#######..#####',
    '###....######..######......#',
    '##.*..########...########..#',
    '##...###########......n##..#',
    '#...#####...#######....##..#',
    '#..#####..s..L..........#..#',
    '#..#####.....L.....x...##..#',
    '#..######...#######...###..#',
    '#..######################..#',
    '#..######################..#',
  ],
  D: [
    '##############################',
    '##########...........#########',
    '##########...........####....#',
    '##########...........####..s.#',
    'W......*......O......L.......#',
    'W.!...........n......L.......#',
    '##########...........####....#',
    '##########....x......#########',
    '##############..##############',
    '##############..##############',
    '#########.............########',
    '#########..t....t..n..###....#',
    '#########.............+...h..#',
    '#########..t..x.t.....+......#',
    '#########*............###..k.#',
    '#########.............########',
    '###########..#################',
    '####.........................#',
    '####b..b..b..b..b..b..b..b...#',
    '+......................*.....#',
    '+............................#',
    '####b..b..b..b..b..b..b..b.n.#',
    '####.........................#',
    '##############################',
  ],
  E: [
    '############################',
    '#........#........#........#',
    '#.h.h.h..#..c.....#..h..h..#',
    '#........#........#........#',
    '#........+........+......k.#',
    '#..t.....+........+........#',
    '#.....n..####..####........#',
    '####..#######..####...*....#',
    '####..#######..##########..#',
    '#.....####........#######..#',
    '#.*...####........#######..#',
    '#..######....O....#....##..#',
    '#..######.........L..s.##..#',
    '#..######..x..n...L....##..#',
    '#..######.........#..c.##..#',
    '#..######################..#',
    '#..######################..#',
    '#..######################..#',
  ],
  F: [
    '############################',
    '#....#~~~~~~~~~~~~~~~#.....#',
    '#....+...............+..k..#',
    '#.c..+...............+.....#',
    '#....#..~~~~~..~~~~~.#..n..#',
    '##..##..~~~~~..~~~~~.###..##',
    '##..##..~~~~~..~~~~~.###..##',
    '#....#...............##...##',
    '#.*..#.....x..........#..###',
    '#..###~~~~~~~~~~~~~~~##..###',
    '#..####################..###',
    '#..####...........#####....#',
    '#..####.....O.....#....##..#',
    '#........n........L..s.##..#',
    '#.................L....##..#',
    '#..####.....*.....#..c.##..#',
    '#..######################..#',
    '#..######################..#',
  ],
}
// 入口の広間の位置（集落の中心からの相対値）。地上の入口も同じ座標に置く。
export const halls: Record<string, readonly [number, number]> = {
  A: [-28, -15],
  B: [-14, 3],
  C: [14, -15],
  D: [78, -15],
  E: [0, 68],
  F: [-28, 34],
}
// 広間の北の壁に下端を合わせる。施療院だけは納骨堂の東の壁に接する。
export function wing(area: string) {
  const rows = plans[area]!
  const { x, y } = centre(area),
    [u, v] = halls[area]!
  const corner =
    area === 'D' ? { x: x + 96, y: y - 27 } : { x: x + u - 14, y: y + v - 6 - rows.length }
  return { ...corner, rows }
}
export type Wing = ReturnType<typeof wing>
export const solid = (rows: string[], i: number, j: number) => (rows[j]?.[i] ?? '#') === '#'

type Piece = readonly [kind: Kind, name: string, w: number, h: number]
const middle: Record<string, Piece> = {
  A: ['stone', '炭窯', 2.8, 2.8],
  B: ['stone', '切られた縄の山', 1.7, 1.3],
  C: ['stone', '冷えた大釜', 2.4, 2.4],
  D: ['stone', '地下の炉', 5.4, 3],
  E: ['stone', '証文の台', 2.6, 1.15],
  F: ['stone', '水門の巻胴', 2.2, 1.1],
}
const pieces: Record<string, Piece> = {
  k: ['crate', '小箱', 0.8, 0.6],
  s: ['crate', '鉄帯の箱', 1.3, 0.85],
  c: ['crate', '蓋の割れた箱', 1, 0.8],
  h: ['shelf', '棚', 1.6, 0.6],
  b: ['stone', '番号の寝台', 0.95, 1.8],
  t: ['stone', '解剖台', 2, 0.95],
  p: ['stone', '石柱', 0.9, 0.9],
}
// 見れば分かることだけを書く。答えは別の地域の痕跡と突き合わせて分かる。
export const readings: Record<string, readonly [name: string, text: string]> = {
  'under-A-n0': ['送り状', '炭の送り状の束。荷の行き先はどれも、施療院の地下'],
  'under-A-n1': ['麻袋', '炭の袋に混じって、番号の布が詰まった袋が一つ'],
  'under-A-x0': ['遺体', '炭で黒くなった指が、内側から扉を掻いた形で固まっている'],
  'under-B-n0': ['帳面', '「払えぬ者は、体で納める」。日付の横に体の重さが並ぶ'],
  'under-B-n1': ['梯子の跡', '真上は絞首台の落とし戸。床には荷車の轍が付いている'],
  'under-B-x0': ['遺体', '縄の跡がない。首に掛ける札だけを、両手で握っている'],
  'under-C-n0': ['蝋燭の型', '銅の型が割れている。一本の長さは、人の腕ほどある'],
  'under-C-x0': ['遺体', '坑夫の遺体。灯を持たず、壁に手を付けたまま座っている'],
  'under-D-n0': ['炉の口', '灰の中に番号の布の焦げた端。鉄の扉は、今も温かい'],
  'under-D-n1': ['壁の板', '脂を量った順に番号が並ぶ。最後の欄は、日付がおとといになっている'],
  'under-D-n2': ['番号の布', '四十一番の寝台だけ、布の結び目が新しい。寝床は空いている'],
  'under-D-x0': ['遺体', '修道服の遺体。足首を、長い鉤で引かれた跡がある'],
  'under-D-x1': ['遺体', '腕に二枚の番号。古い方の数字を、爪で消そうとしている'],
  'under-E-n0': ['証文の束', '買った日数の隣に、別の手で死んだ日が書き足してある'],
  'under-E-n1': ['封蝋', '教会の印。「ここに記す日数、主がお引き受けになる」'],
  'under-E-x0': ['遺体', '証文を何枚も服に縫い付けている。どれも日付が過ぎている'],
  'under-F-n0': ['壁の刻み', '流した遺体を数えた刻み。途中から線が重なり、数えられない'],
  'under-F-n1': ['水門の札', '「夜に戸を叩く音は、流木と記すこと」'],
  'under-F-x0': ['遺体', '水を吸った遺体。足に結んだ重しの縄が、切れている'],
}
const names: Record<string, string> = { E: '証文の棚', D: '薬棚' }
const rewards: Record<string, [string, number][]> = {
  A: [
    ['candle', 1],
    ['torch', 1],
    ['flint', 1],
  ],
  B: [
    ['candle', 1],
    ['bolt', 4],
    ['bandage', 1],
  ],
  C: [
    ['candle', 1],
    ['iron', 2],
    ['whetstone', 1],
  ],
  D: [
    ['candle', 1],
    ['salve', 2],
    ['clean', 2],
  ],
  E: [
    ['candle', 1],
    ['cloth', 2],
    ['bandage', 1],
  ],
  F: [
    ['candle', 1],
    ['rope', 1],
    ['meat', 1],
  ],
}
const scraps = ['cloth', 'nail', 'torch', 'bread', 'plank', 'tallow'] as const

export function depths(land: Land, area: string, seed: number) {
  const { x: left, y: top, rows } = wing(area)
  const added: Prop[] = []
  function put(id: string, [kind, name, w, h]: Piece, x: number, y: number) {
    const b: Prop = {
      ...at(left + x, top + y, -1),
      id: `under-${area}-${id}`,
      kind,
      name,
      w,
      h,
      hp: kind === 'door' ? 40 : kind === 'shelf' ? 60 : 1,
      items: [],
    }
    added.push(b)
    return b
  }
  // 歩ける升に接した岩盤だけを、大きな長方形へまとめる。
  const width = rows[0]!.length
  const wall = rows.map((row, j) =>
    Array.from({ length: width }, (_, i) => {
      if (row[i] !== '#') return false
      for (let v = -1; v <= 1; v++)
        for (let u = -1; u <= 1; u++) if (!solid(rows, i + u, j + v)) return true
      return false
    }),
  )
  for (let j = 0, n = 0; j < rows.length; j++)
    for (let i = 0; i < width; i++) {
      if (!wall[j]![i]) continue
      let w = 1,
        h = 1
      while (wall[j]![i + w]) w++
      while (wall[j + h] && wall[j + h]!.slice(i, i + w).every(Boolean)) h++
      for (let v = 0; v < h; v++) wall[j + v]!.fill(false, i, i + w)
      put('wall' + n++, ['stone', '石壁', w, h], i + w / 2, j + h / 2)
    }
  const count: Record<string, number> = {}
  let key = '',
    exit: Prop | undefined
  const locks: Prop[] = []
  for (const [j, row] of rows.entries())
    for (const [i, c] of row.split('').entries()) {
      if (c === '#' || c === '.' || c === '*') continue
      const n = count[c] ?? 0
      const x = i + 0.5,
        y = j + 0.5
      if (c === '~') {
        // 流れは横に長い一つの溝として置く。
        if (row[i - 1] === '~' || rows[j - 1]?.[i] === '~') continue
        let w = 1,
          h = 1
        while (row[i + w] === '~') w++
        while (rows[j + h]?.[i] === '~') h++
        put('water' + n, ['stone', '点検水路', w, h], i + w / 2, j + h / 2)
      } else if ('+LW'.includes(c)) {
        if (row[i - 1] === c || rows[j - 1]?.[i] === c) continue
        const across = row[i + 1] === c
        const door = put(
          'door' + c + n,
          ['door', c === '+' ? '板戸' : c === 'L' ? '錠の下りた戸' : '炉の裏戸', 2, 0.26],
          across ? i + 1 : x,
          across ? y : j + 1,
        )
        if (!across) [door.w, door.h] = [door.h, door.w]
        if (c === '+') door.open = worldRoll(seed, purpose(area, door.id, 'ajar')) < 0.45
        else door.barred = true
        if (c === 'L') locks.push(door)
        if (c === 'W') exit = door
      } else if (c === '!') {
        put('bar', ['facility', '通路の横木', 0.9, 0.6], x, y)
      } else if (c === 'n' || c === 'x') {
        const [name] = readings[`under-${area}-${c}${n}`]!
        put(c + n, ['sign', name, c === 'x' ? 1.5 : 0.7, c === 'x' ? 0.7 : 0.55], x, y)
      } else if (c === 'O') put('heart', middle[area]!, x, y)
      else {
        const [kind, name, w, h] = pieces[c]!
        const b = put(c + n, [kind, c === 'h' ? (names[area] ?? name) : name, w, h], x, y)
        if (c === 'k') {
          key = b.id + '-key'
          b.items.push(stack(key, 'key'))
        }
        if (c === 's')
          b.items.push(
            ...rewards[area]!.map(([item, amount], k) => stack(`${b.id}-i${k}`, item, amount)),
          )
        if (c === 'c' || c === 'h') {
          const roll = worldRoll(seed, purpose(area, b.id, 'scrap'))
          const item =
            c === 'h' && area === 'D'
              ? roll < 0.5
                ? 'salve'
                : 'clean'
              : scraps[Math.floor(roll * 9)]
          if (item) b.items.push(stack(b.id + '-i0', item))
        }
      }
      count[c] = n + 1
    }
  for (const door of locks) door.keyId = key
  const bar = added.find((b) => b.id === `under-${area}-bar`)
  if (bar && exit) bar.to = at(exit.x, exit.y, -1)
  land.props.push(...added)
}
const purpose = (regionId: string, placeId: string, use: string) => ({
  version: cellarVersion,
  regionId,
  placeId,
  purpose: use,
  index: 0,
})

// 蝋燭の残る場所。灯りは描画だけで、休める灯や敵を呼ぶ灯には数えない。
export function stubs(area: string) {
  const { x, y, rows } = wing(area)
  return rows.flatMap((row, j) =>
    row.split('').flatMap((c, i) => (c === '*' ? [{ x: x + i + 0.5, y: y + j + 0.5 }] : [])),
  )
}
// 奥へ居着く死者の位置。壁や設備のある升と、両端の口の近くを避ける。
export function haunt(area: string, roll: number): Pos {
  const { x, y, rows } = wing(area)
  const free = rows.flatMap((row, j) =>
    row.split('').flatMap((c, i) => {
      if (c !== '.' || j > rows.length - 5) return []
      for (let v = -1; v <= 1; v++)
        for (let u = -1; u <= 1; u++) if (!'.~*'.includes(rows[j + v]?.[i + u] ?? '#')) return []
      return [at(x + i + 0.5, y + j + 0.5, -1)]
    }),
  )
  return free[Math.floor(roll * free.length)]!
}
