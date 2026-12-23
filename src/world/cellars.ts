import { stack } from '../game/catalog'
import { distance, type Kind, type Land, type Pos, type Prop } from '../game/model'
import { InvalidLayout } from './alternative'
import { worldRoll } from './random'
import { at } from './terrain'
import { barrier, blocked, gap, nearby } from './space'
import { cellarVersion } from './version'

type Point = [x: number, y: number]
type Lot = [item: string, count: number]
type Store = {
  home: string
  goods: string
  reserve?: 'rope' | 'mallet'
  work: Lot
  alternate?: Lot
  extras: [item: string, count: number, weight: number][]
}
const stores: Record<string, Store> = {
  A: {
    reserve: 'rope',
    work: ['torch', 1],
    home: 'A-h0',
    goods: 'wood',
    extras: [
      ['flint', 1, 1],
      ['nail', 4, 2],
      ['plank', 1, 5],
    ],
  },
  B: {
    reserve: 'mallet',
    work: ['cloth', 2],
    alternate: ['iron', 2],
    home: 'B-h2',
    goods: 'bolt',
    extras: [
      ['bandage', 1, 2],
      ['cloth', 1, 4],
      ['whetstone', 1, 1],
    ],
  },
  C: {
    work: ['nail', 2],
    alternate: ['torch', 1],
    home: 'C-h1',
    goods: 'iron',
    extras: [
      ['nail', 4, 4],
      ['torch', 1, 2],
      ['whetstone', 1, 1],
    ],
  },
  E: {
    reserve: 'mallet',
    work: ['nail', 4],
    home: 'E-h2',
    goods: 'grain',
    extras: [
      ['cloth', 1, 2],
      ['meat', 1, 1],
      ['rope', 1, 3],
    ],
  },
  F: {
    work: ['grain', 1],
    home: 'F-h0',
    goods: 'rope',
    extras: [
      ['cloth', 1, 2],
      ['nail', 3, 3],
      ['plank', 1, 1],
    ],
  },
}

// 既存の木箱は遠征中に寄れる場所に残す。奥の収納には地上の被害と仕事を反映する。
function stock(g: Land, area: string, seed: number, box: Prop) {
  const spec = stores[area]!
  const history = g.houses.find((h) => h.id === spec.home)?.history
  const roll = (purpose: string) =>
    worldRoll(seed, {
      version: cellarVersion,
      regionId: area,
      placeId: box.id,
      purpose,
      index: 0,
    })
  const count = history === 'raid' || area === 'F' ? 1 : 2
  box.items.push(stack(box.id + '-base', spec.goods, count))
  if (roll('remaining') >= (history === 'raid' ? 0.18 : history === 'moved' ? 0.45 : 0.88)) return
  let value = roll('cargo') * spec.extras.reduce((sum, e) => sum + e[2], 0)
  for (const [item, amount, weight] of spec.extras) {
    value -= weight
    if (value < 0) {
      box.items.push(stack(box.id + '-spare', item, amount))
      return
    }
  }
}

// 止血用の布は手前。作業の道具を一つだけ奥へ回し、クプファー鉱山と水門の
// 修理に使う金槌と縄は今までの箱とIDを保つ。新しい一束は奥の積荷と重ねない。
function kits(cache: Prop, store: Prop, spec: Store) {
  for (const [slot, item] of ['clean', 'mallet', 'rope'].entries()) {
    if (item === spec.reserve) store.items.push(stack(store.id + '-reserve', item))
    else cache.items.push(stack(cache.id + '-i' + slot, item))
  }
  const [item, count] =
    spec.alternate && store.items.some((s) => s.item === spec.work[0]) ? spec.alternate : spec.work
  cache.items.push(stack(cache.id + '-work', item, count))
}

export function cellars(land: Land, area: string, center: Pos, seed: number, cache: Prop) {
  const place = (x: number, y: number) => at(center.x + x, center.y + y, -1)
  function put(id: string, kind: Kind, name: string, x: number, y: number, w: number, h: number) {
    const p: Prop = {
      ...place(x, y),
      id: 'cellar-' + area + '-' + id,
      name,
      kind,
      w,
      h,
      hp: kind === 'door' ? 40 : kind === 'post' ? 60 : 1,
      items: [],
    }
    land.props.push(p)
    return p
  }
  const cover = (id: string, name: string, x: number, y: number, w: number, h: number) =>
    put(id, 'stone', name, x, y, w, h)
  const trace = (id: string, name: string, x: number, y: number) =>
    put(id + '-trace', 'sign', name, x, y, 0.65, 0.48)
  function store(name: string, x: number, y: number) {
    const box = put('store', 'crate', name, x, y, 1.36, 0.92)
    stock(land, area, seed, box)
    kits(cache, box, stores[area]!)
  }
  // 最初の二枚の間仕切りを短くし、後ろの退路や看守の通路を作る。
  if (area !== 'E') {
    for (const side of [-1]) {
      const divider = land.props.findLast(
        (p) =>
          p.kind === 'stone' &&
          p.floor === -1 &&
          p.x === center.x + side * 4 &&
          Math.abs(p.y - center.y) === 3,
      )
      if (!divider) throw new InvalidLayout(area + 'の地下の間仕切りがない')
      divider.h = area === 'F' ? 1.2 : area === 'A' ? 3 : 3.5
      divider.y = center.y + (area === 'F' ? 0.45 : area === 'A' ? 1.5 : side * 1.75)
      if (area === 'C') {
        divider.id = 'cellar-C-rib' + side
        divider.w = 1.48
        divider.name = '坑道の岩盤'
      }
    }
  }
  switch (area) {
    case 'A':
      cover('charcoal', '炭俵の山', -7.25, 1.6, 3.6, 1.8)
      cover('timber', '板材の束', 7.5, 1.7, 4.2, 1.26)
      cover('planks', '板材の束', -7, -4.2, 4.8, 1.1)
      for (const x of [-3, 3]) put('pier' + x, 'post', '梁受けの柱', x, -3.1, 0.38, 0.38)
      trace('saw', '鋸目に黒い粉が詰まっている', -8.4, -2.6)
      trace('sled', '炭俵を引きずった跡が坂へ続く', 9.2, 0.35)
      store('炭箱', 0, 1.75)
      break
    case 'B':
      // 折れた格子の脇から向こう側に回れる。音は格子越しに届く。
      for (const s of [-1, 1]) {
        cover('end' + s, '監房の格子', s * 10, s * 3.95, 0.28, 3.6)
        for (const side of [-1, 1])
          cover('bars' + s + '-' + side, '監房の格子', s * 7 + side * 1.875, s * 2, 2.25, 0.26)
        put('cell' + s, 'door', '監房の戸', s * 7, s * 2, 1.5, 0.22).open = false
      }
      trace('cuffs', '足枷が壁に繋がれたままだ', -9.18, -4.6)
      trace('days', '敷石に七本ずつ傷を刻んである', 8.2, 3.55)
      store('看守の長持', -2, 4.4)
      break
    case 'C':
      cover('vein', '坑道の岩盤', -9.7, -3.18, 4.3, 2.2)
      cover('seam', '坑道の岩盤', 6.3, 2.05, 2.35, 1.7)
      for (const s of [-1, 1]) put('brace' + s, 'post', '坑道の支柱', s * 8.8, -s * 3, 0.38, 0.38)
      trace('pick', '柄の折れたつるはし', -8.5, 2.05)
      trace('meal', '鉱滓の上に木椀と匙が残る', -1.9, -4.18)
      store('鉱石箱', 1.65, 3.15)
      break
    case 'E':
      // 中央の荷運び通路と、積荷の陰を縫う壁際の通路。横木は酒場側だけに残す。
      cover('casks', '荷樽の列', -6.6, -2.52, 5.2, 1.58)
      cover('sacks', '麻袋の山', -5.25, 2.4, 3.45, 1.72)
      cover('salt', '麻袋の山', -1, -1.98, 2.6, 1.03)
      cover('kegs', '荷樽の列', 0.78, 2.31, 3.1, 1.17)
      cover('pier', '麻袋の山', 9.2, 2.35, 3.1, 1.62)
      trace('seal', '割れた封蝋に、指の跡が残っている。蝋にしては柔らかい', -2.9, -1.25)
      trace('spill', '樽から漏れた酒の染みが黒ずんでいる', -8.4, -1.07)
      store('荷樽', 9, -4)
      break
    case 'F':
      // 水路には石の縁。鎖の前、中央、下流側の三か所だけ南北へ渡れる。
      for (const [index, [start, end]] of (
        [
          [-11, -7.75],
          [-3.25, -1],
          [1, 3.25],
          [6.75, 11],
        ] as const
      ).entries())
        cover('sluice' + index, '点検水路', (start + end) / 2, 2.4, end - start, 1.4)
      trace('level', '水位を示す刻みが緑青に埋まっている', 0, 1.28)
      trace('boots', '濡れた長靴が鎖の脇に脱ぎ捨ててある', -6.33, 2.8)
      store('船具箱', 8, -4)
      break
  }
}

export function checkCellars(g: Land) {
  for (const area of Object.keys(stores)) checkRoom(g, area)
}
function checkRoom(g: Land, area: string) {
  const prefix = area + '-cellar-'
  const cache = g.props.find(
    (p) => p.floor === -1 && p.kind === 'crate' && p.name === '木箱' && p.id.startsWith(prefix),
  )
  if (!cache || cache.kind !== 'crate' || cache.floor !== -1)
    throw new InvalidLayout(area + 'の地下の木箱がない')
  const point = ([x, y]: Point) => at(cache.x + x, cache.y + 4 + y, -1)
  const room = nearby(g, point([0, 0]), 16)
  // 石壁の隅同士は重ねられる。踊り場、戸の開口、収納と設備には物を重ねない。
  for (const p of room) {
    if (!['crate', 'door', 'stairs', 'facility', 'sign'].includes(p.kind)) continue
    const clash = room.find(
      (q) =>
        q !== p &&
        Math.abs(q.x - p.x) < (q.w + p.w) / 2 - 1e-6 &&
        Math.abs(q.y - p.y) < (q.h + p.h) / 2 - 1e-6,
    )
    if (clash) throw new InvalidLayout(area + 'の地下で' + p.name + 'と' + clash.name + 'が重なる')
  }
  const left: Point = [-11, 0],
    right: Point = [11, 0]
  for (const entry of [left, right]) {
    const landing = point(entry)
    const step = room.find((p) => p.kind === 'stairs' && !distance(p, landing))
    const above = step?.to
    const back =
      above &&
      nearby(g, above, 0).find((p) => p.kind === 'stairs' && p.to && !distance(p.to, landing))
    if (
      !step?.hp ||
      !above ||
      above.floor !== 0 ||
      !back?.hp ||
      distance(back, above) > 0 ||
      step.barred ||
      back.barred ||
      blocked(g, landing, 0.75) ||
      blocked(g, above)
    )
      throw new InvalidLayout(area + 'の踊り場が塞がっています')
  }
  // 小数座標の通路を0.25 m以下に分割して、プレイヤーと死者の半径0.3 mに余裕を持たせる。
  function walk(...points: Point[]) {
    let from = point(points[0]!)
    for (const coords of points.slice(1)) {
      const to = point(coords)
      const n = Math.ceil(distance(from, to) * 4)
      for (let tick = 0; tick <= n; tick++) {
        const p = at(
          from.x + ((to.x - from.x) * tick) / n,
          from.y + ((to.y - from.y) * tick) / n,
          -1,
        )
        if (blocked(g, p, 0.4))
          throw new InvalidLayout(area + 'の地下で通行不能 ' + p.x + ',' + p.y)
      }
      from = to
    }
    return from
  }
  function use(name: string, ...route: Point[]) {
    const to = walk(...route)
    const target = room.find((p) => p.name === name)
    if (!target?.hp || gap(to, target) > 1.5 || barrier(g, to, target, 'sight'))
      throw new InvalidLayout(name + 'を使えない')
    return target
  }
  function inspect(id: string, ...route: Point[]) {
    const p = room.find((q) => q.id === 'cellar-' + area + '-' + id + '-trace')
    if (!p?.hp) throw new InvalidLayout(area + 'の地下の生活痕がない')
    walk(...route, [p.x - cache!.x, p.y - cache!.y - 4])
  }
  const doors = room.filter((b) => b.kind === 'door')
  const before = doors.map((d) => d.open)
  try {
    if (area === 'E') {
      const lever = use('地下倉の横木', left, [3, 0])
      const gate = doors.find((p) => p.name === '酒場の戸')
      if (!gate?.barred || gate.open || distance(gate, lever) > 3)
        throw new InvalidLayout('酒場の横木がない')
      gate.open = true
    } else {
      const gate = doors.find((p) => p.name === '仕切り戸')
      if (!gate?.barred || gate.open) throw new InvalidLayout(area + 'の仕切り戸がない')
      // 横木には出口側から手が届く。外せば広間を通り抜けられる。
      const pass = gate.y - cache.y - 4
      use('通路の横木', right, [7, pass], [6.4, pass])
      gate.open = true
    }
    if (area === 'A' || area === 'F') walk(left, [-6, -1.5], [8, -1.5], right)
    if (area === 'B' || area === 'C') walk(left, [-2, 2], [2, -2], [7, -2], right)
    switch (area) {
      case 'A':
        walk(left, [-11, 4.55], [3, 4.55])
        walk(right, [11, 4.55], [5, 4.55])
        use('木箱', left, [-6, -1.5], [0, -1.5], [0, -2.9])
        inspect('saw', left)
        inspect('sled', right)
        use('炭箱', left, [-6, -1.5], [0, -1.5], [0, 0.65])
        break
      case 'B': {
        const cells = doors.filter((d) => d.name === '監房の戸')
        if (cells.length !== 2) throw new InvalidLayout('監房の戸が不足')
        for (const door of cells) {
          if (!door.hp || door.barred || door.keyId)
            throw new InvalidLayout('監房の戸を開けられない')
          door.open = true
        }
        walk(left, [-7, -1], [-7, -4.8], [-2, -4.8], [-2, -1.3], [2, 1.3], [2, 4.8])
        walk(right, [7, 1], [7, 4.8])
        use('木箱', right, [7, -2], [2, -2], [0, -2.9])
        inspect('cuffs', left, [-7, -1], [-7, -4.8])
        inspect('days', right, [7, 1], [7, 4.8])
        use('看守の長持', left, [-2, 2], [-2, 3.3])
        break
      }
      case 'C':
        walk(left, [-11, 4.85], [3, 4.85])
        walk(right, [11, 4.85], [5, 4.85])
        use('木箱', left, [-2, 2], [1, -3])
        walk([1, -3], [2, -2], [7, -2], right)
        inspect('pick', left)
        inspect('meal', left, [-2, 2], [1, -3], [-1.9, -3])
        use('鉱石箱', left, [-11, 4.85], [1.65, 4.85], [1.65, 4.15])
        use('巻き上げ場', right, [11, 3])
        break
      case 'E':
        walk(left, right)
        walk(left, [-12, 0], [-12, -5], [1, -5], [3, 0], right)
        walk(left, [-12, 0], [-11, 5], [-1, 5], [4, 4], [3, 0], right)
        use('木箱', left, [-12, 0], [-12, -5], [0, -5])
        inspect('seal', left, [-2.9, 0])
        inspect('spill', left)
        use('荷樽', right, [9, -2.9])
        break
      case 'F':
        use('点検廊の鎖', left, [-5, 2])
        walk([-5, 2], [-6, 0], [-6, -1.5], [0, -2.8], [2.6, -1.5], [7, -1.5], right)
        walk(left, [-12, 0], [-12, 4.45], [3, 4.45])
        walk(right, [12, 0], [12, 4.45], [5.3, 4.45])
        use('木箱', left, [-6, -1.5], [0, -2.8])
        inspect('boots', left, [-5, 2])
        inspect('level', left, [-6, -1.5], [0, -1.5])
        for (const x of [-5, 0, 5]) walk([x, 0], [x, 4.45])
        use('船具箱', right, [8, -2.9])
        break
    }
  } finally {
    for (const [i, d] of doors.entries()) {
      const state = before[i]
      if (state === undefined) delete d.open
      else d.open = state
    }
  }
}
