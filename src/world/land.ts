import { dwelling, isFolk } from '../game/folk'
import { landmarks } from './landmarks'
import { scatter } from './alarms'
import { landingPaths, towShed, trails, watchHut } from './marsh'
import { tavernId, tavernSteps } from './tavern'
import { depthOf, frontWidth, lotPoint, sideways } from './frontage'
import { settle } from './settlement'
import { meadow } from './meadow'
import { connected, neighborhood } from './corners'
import { yards } from './market'
import { orchard, checkGatheringSites } from './orchards'
import { bluffs } from './bluffs'
import { rampart, checkRampart } from './rampart'
import { lanes, checkLanes } from './lanes'
import { clusters, checkClusters, gather } from './clusters'
import { masonry } from './masonry'
import { ambush, ambushRole, checkAmbush, sleepers, hide } from './ambush'
import { notes } from './notes'
import { shelters } from './shelter'
import { monuments } from './monuments'
import { ruins } from './ruins'
import { bridgehead, checkBridgehead, villageRole } from './bridgehead'
import { cellars, checkCellars } from './cellars'
import { depths, halls, haunt } from './depths'
import { inlets, checkInlets } from './inlets'
import { furnace, checkFurnace } from './furnace'
import { roost, checkRoost, towerRemains } from './roost'
import { hunt, checkHunt } from './hunt'
import { InvalidLayout, recordMove, surveyLayout } from './alternative'
import design from '../../data/design.json' with { type: 'json' }
import ecology from '../../data/ecology.json' with { type: 'json' }
import { stack } from '../game/catalog'
import {
  distance,
  pos,
  type Actor,
  type House,
  type Kind,
  type Land,
  type Pos,
  type Prop,
} from '../game/model'
import { pickSpareBandage, type StorageSlot } from './loot'
import { worldRoll } from './random'
import { at, centre, routes } from './terrain'
import { survey, checkPassages } from './survey'
import { secureApproach } from './approach'
import { blocked, inside } from './space'
import { checkChurch, chapel, ward, church, cryptPositions } from './church'
import { furnitureVersion, generatorVersion, layoutVersion, settlementVersion } from './version'
import { firstTraveller, populate } from './verge'
import { roadside } from './roadside'
import { checkRoadside } from './itinerary'
import { furnish, distribute, orderedContainers, type Interior } from './interiors'

export { generatorVersion }
// 地下の入口と、別の出口の名前。
const districts: Record<string, readonly [string, string]> = {
  A: ['作業階段', '搬出口'],
  B: ['番所', '排水路'],
  C: ['斜坑', '巻き上げ場の脇道'],
  D: ['鐘楼下の階段', '裏庭の搬入口'],
  E: ['酒場', '運河の荷揚げ口'],
  F: ['堤の扉', '下流の出口'],
}

type Draw = (placeId: string, purpose: string, index?: number) => number
function addItem(p: Prop | Actor, item: string, count = 1) {
  p.items.push(stack(p.id + '-i' + p.items.length, item, count))
}

function wallRing(h: House, doorWidth: number, put: Put) {
  // 外壁を一メートル単位に割る。戸口と窓枠には別の当たり判定を持たせる。
  // 間口の方向と奥行きの方向で組み、家の向きに合わせて置く。
  const width = frontWidth(h),
    depth = depthOf(h)
  function part(across: number, along: number, w: number, d: number, kind: Kind = 'wall') {
    const p = lotPoint(h, across, along)
    const turned = sideways(h)
    const b = put(
      kind,
      kind === 'door' ? '板戸' : kind === 'window' ? '窓' : '木壁',
      p.x,
      p.y,
      turned ? d : w,
      turned ? w : d,
    )
    b.house = h.id
    return b
  }
  const halfGap = doorWidth / 2
  const front = part(0, depth / 2, doorWidth, 0.22, 'door')
  front.open = false
  for (const side of [1, -1]) {
    const line = (side * depth) / 2
    if (side < 0) {
      if (
        h.tavern ||
        h.id === watchHut ||
        h.id === towShed ||
        ['農家', '猟師宅', '粉屋', '施療棟'].includes(h.name)
      ) {
        const back = part(0, line, doorWidth, 0.22, 'door')
        back.name = '裏木戸'
        back.barred = true
      } else part(0, line, doorWidth, 0.22)
    }
    for (const end of [-1, 1]) {
      for (let k = halfGap, n = 0; k < width / 2; k++, n++) {
        const size = Math.min(1, width / 2 - k)
        // 続き屋は両脇が塞がるため、窓を表と裏に開ける。
        const pane = !!h.row && n === 1 && end === side
        part(end * (k + size / 2), line, size, 0.22, pane ? 'window' : 'wall')
      }
    }
    for (let j = 0; j < depth; j++) {
      // 身廊と施療室から同じ屋根の下へ抜ける。回廊側の二面は中央が開いている。
      if (
        ((h.name === '教会' && side === 1) || (h.name === '施療棟' && side === -1)) &&
        j >= depth / 2 - 1 &&
        j < depth / 2 + 1
      )
        continue
      part(
        (side * width) / 2,
        -depth / 2 + j + 0.5,
        0.22,
        1,
        !h.row && j === Math.floor(depth / 2) ? 'window' : 'wall',
      )
    }
  }
  return front
}

// 地域の中心にある井戸と松明。土地ごとに広場の使い方が違う。
const middle: Record<string, readonly [well: [number, number], torch: [number, number]]> = {
  A: [
    [4, 3.4],
    [-2.6, -3],
  ],
  B: [
    [-3, -5.6],
    [3.6, 2.4],
  ],
  C: [
    [3.2, -5.4],
    [-3.6, 3],
  ],
  D: [
    [-4, -2],
    [-1, -3.5],
  ],
  E: [
    [5.6, 3.5],
    [-3.2, -3.4],
  ],
  F: [
    [2.8, 4.1],
    [-3.4, -2.9],
  ],
}
const health: Partial<Record<Kind, number>> = { door: 40, window: 24, wall: 60, post: 60 }
type Put = (
  kind: Kind,
  name: string,
  x: number,
  y: number,
  w?: number,
  h?: number,
  floor?: number,
) => Prop
function placeRegion(
  land: Land,
  area: string,
  seed: number,
  template: number,
  streets: Actor[],
  map?: Land,
) {
  const { x: cx, y: cy } = centre(area)
  const local = (x: number, y: number, floor = 0) => at(cx + x, cy + y, floor)
  const draw: Draw = (placeId, purpose, index = 0) =>
    worldRoll(seed, { version: settlementVersion, regionId: area, placeId, purpose, index })
  const rooms: Interior[] = []
  const furnishingDraw: Draw = (placeId, purpose, index = 0) =>
    worldRoll(seed, { version: furnitureVersion, regionId: area, placeId, purpose, index })
  const spec = design.regions.find((r) => r.id === area)!
  const entries = districts[area]!
  const { spring, spot } = orchard(area, seed)
  const grove = (['fruit', 'branch', 'rock'] as const).flatMap((kind) =>
    Array.from({ length: 8 }, (_, i) => spot(kind, i)),
  )
  const {
    lots,
    vacant,
    roads: streetPlan,
  } = settle(
    area,
    draw,
    template,
    { 教会: chapel, 施療棟: ward },
    {
      trails:
        area === 'F'
          ? trails().map((t) => t.map((p) => [p.x - cx, p.y - cy] as const))
          : area === 'D'
            ? [
                [
                  [28, 0],
                  [31, 3],
                  [42, 3],
                  [47, 1],
                ],
                [
                  [42, 3],
                  [43, 6],
                  [43, 30],
                ],
              ]
            : [],
      spots: [spring, ...grove],
    },
  )
  let section = 'town',
    serial = 0
  const put: Put = (kind, name, x, y, w = 0.8, h = 0.8, floor = 0) => {
    const p: Prop = {
      id: area + '-' + section + '-' + serial++,
      kind,
      name,
      x,
      y,
      w,
      h,
      floor,
      hp: health[kind] ?? 1,
      items: [],
    }
    land.props.push(p)
    return p
  }
  const mark: Put = (kind, name, x, y, w, h, floor) => put(kind, name, cx + x, cy + y, w, h, floor)
  const actors: Actor[] = []
  function inhabit(id: string, name: string, hp: number, start: Pos, angle = 0) {
    const a: Actor = { id, name, hp, ...pos(start), angle, home: pos(start), items: [] }
    actors.push(a)
    return a
  }
  const houses: House[] = [],
    bandages: StorageSlot[] = []
  const seen = new Set<string>()
  // 猟師宅は戸口を閉めて裏口の横木に回れる家を一軒確保する。
  const protectedDoor = (index: number) => area === 'A' && index === 2
  for (const [index, lot] of lots.entries()) {
    const h: House = {
      id: area + '-h' + index,
      name: lot.name,
      ...local(lot.x, lot.y),
      w: lot.w,
      h: lot.h,
      face: lot.face,
      reach: lot.reach,
    }
    if (lot.row) h.row = true
    if (h.id === tavernId) h.tavern = true
    houses.push(h)
  }
  const { index: centreIndex, neighbors } = neighborhood(
    seed,
    area,
    houses,
    draw('houses', 'raid'),
    map,
  )
  for (const [index, h] of houses.entries()) {
    const { name } = h
    section = 'h' + index
    serial = 0
    const first = !seen.has(name)
    seen.add(name)
    const start = area === 'D' && index === 0
    const publicHouse = name === '教会' || name === '施療棟'
    land.houses.push(h)
    const entrance = wallRing(h, publicHouse ? 2 : 1.4, put)
    if (name === '教会') entrance.name = '教会の正門'
    const isGate = area === 'B' && index === 0
    if (isGate) {
      // 門楼の横に荷車の通れる別の門を残す。
      entrance.name = '門楼の戸'
    }
    const nearby = neighbors.has(index)
    const roll = draw(section, 'damage') * 8
    const raid =
      !publicHouse &&
      !start &&
      !dwelling(h.id) &&
      !protectedDoor(index) &&
      (index === centreIndex || roll >= (nearby ? 3 : 7))
    const moved = !start && !dwelling(h.id) && !raid && roll >= (nearby ? 1 : 5)
    if (raid) {
      entrance.hp = 0
      entrance.open = true
    }
    const room = furnish(
      h,
      first,
      raid ? 'raid' : moved && !publicHouse ? 'moved' : 'intact',
      put,
      furnishingDraw,
      worldRoll(seed, {
        version: layoutVersion,
        regionId: area,
        placeId: h.id,
        purpose: 'layout',
        index: 0,
      }),
    )
    rooms.push(room)
    // 寝台のある襲われた家の半分は、家族が窓を内側から塞いで立てこもった。戸口は破られている。
    if (
      raid &&
      draw(h.id, 'nailed') < 0.5 &&
      land.props.some((b) => b.house === h.id && b.kind === 'bed')
    )
      for (const b of land.props)
        if (b.house === h.id && b.kind === 'window')
          Object.assign(b, { barred: true, reinforced: true, hp: 48 })
    if (area === 'D' && ['施療棟', '詰所', '農家', '納屋'].includes(name)) {
      const shelf =
        name === '施療棟'
          ? room.shelf
          : name === '納屋'
            ? orderedContainers(room)[1]!
            : orderedContainers(room).at(-1)!
      bandages.push({
        id: shelf.id,
        open: true,
        metres: distance(land.spawn, shelf),
        raided: raid,
        place:
          name === '施療棟'
            ? 'ward'
            : name === '詰所'
              ? 'guard'
              : name === '農家'
                ? 'house'
                : 'shed',
      })
    }
    if (name === '農家') {
      // 屋内の収納と予備包帯の候補が決まってから、裏木戸の脇に屋外の木箱を置く。
      // 食器棚と同じ家の予算で配るが、屋根や地図の入室判定には含めない。
      const heap = lotPoint(h, -2, -depthOf(h) / 2 - 0.5)
      const turned = sideways(h)
      const pile = put('crate', '薪置き', heap.x, heap.y, turned ? 0.56 : 1.4, turned ? 1.4 : 0.56)
      pile.id = h.id + '-fuel'
      room.containers.push(pile)
    }
  }
  distribute(rooms, furnishingDraw)
  const winner = pickSpareBandage(bandages, draw('clinic', 'spareBandage'))
  if (winner)
    addItem(
      land.props.find((p) => p.id === winner.id)!,
      'bandage',
    )
  land.roads.push(...streetPlan)
  section = 'town'
  serial = 0
  const [wellAt, torchAt] = middle[area]!
  mark('well', '井戸', ...wellAt, 1.5, 1.5)
  mark('well', '湧水', ...spring, 1.4, 1.4)
  mark('torch', '松明', ...torchAt, 0.28, 0.28)
  for (let i = 0; i < 8; i++) {
    const width = area === 'D' && i < 2 ? 0.6 : 0.7
    mark('apple', 'リンゴの木', ...spot('fruit', i), width, width)
    mark('branch', '落ち枝', ...spot('branch', i))
    mark('rock', '石', ...spot('rock', i))
  }
  for (let n = 0; n < 6; n++) {
    const x = -12 + n * 3
    if (area === 'D' || area === 'F') mark('straw', '藁束', x, 68)
    if (area === 'D') {
      // 農家から見える畦に次の播種用の穂を残す。
      mark('grain', '穀物の穂', -3 + (n % 3), 8 + Math.floor(n / 3))
      mark('field', '畑', -3 + (n % 3), 10 + Math.floor(n / 3), 1, 1)
    }
  }
  if (area === 'D' || area === 'A') {
    mark('loom', '織機', -11, 3, 1.4, 1)
    for (let n = 0; n < 4; n++)
      inhabit(area + '-hare' + n, '兎', 12, local(n % 2 ? 22 : -22, n < 2 ? 72 : -72))
  }
  if (area === 'A') {
    mark('log', '倒木', -31, -15)
    mark('facility', '製材台', -28, -8)
  }
  if (area === 'B') {
    const gate = mark('door', '城門', 0, 20, 2.6, 0.3)
    gate.barred = true
    mark('facility', '城門', 0, 18.2)
    for (const side of [-1, 1]) mark('stone', '石壁', side * 4.3, 20, 6, 0.4)
  }
  if (area === 'C') {
    mark('scrap', '廃材', 22, -14)
    Object.assign(mark('facility', '取水板', 11, -16), { open: true, ready: 0 })
    mark('facility', 'ふいご', 22, -9)
    for (const x of [12, 19, 25]) mark('post', '坑口の支柱', x, -14, 0.55, 0.55)
  }
  if (area === 'D') {
    mark('stone', '低い石垣', -10, -3, 4, 0.5)
    mark('stone', '低い石垣', -4, -3, 2, 0.5)
    mark('stone', '畑の石垣', -2, 12, 4.8, 0.45)
    mark('stone', '畑の石垣', -4.2, 11, 0.45, 1.6)
    mark('tree', '楡', 7.5, -12, 0.4, 0.4)
    mark('tree', '楡', -20, 6, 0.4, 0.4)
    mark('facility', '水車', 59, 7, 1.25, 3.24)
    church(
      land,
      houses.find((h) => h.name === '教会')!,
      houses.find((h) => h.name === '施療棟')!,
    )
    for (let index = 0; index < 12; index++)
      mark('grave', '墓標', 72 + (index % 4) * 3, -22 - Math.floor(index / 4) * 3, 0.65, 0.45)
    land.roads.push({
      cart: false,
      points: [local(43, 0), local(43, 30), local(58, 30), local(58, template === 2 ? 17 : 0)],
    })
  }
  if (area === 'E') {
    mark('facility', '雨樋', 6, 82)
    for (const [x, y] of [
      [-84, -3],
      [14, 81],
    ] as const)
      for (const side of [-1, 1]) mark('post', '軒柱', x + side * 2, y, 0.4, 0.4)
  }
  if (area === 'F') {
    landingPaths(land)
    mark('facility', '堤ハンドル', -35.5, 42)
    inhabit('F-horse', 'マティスの馬', 70, local(-32, 40))
    inhabit('F-light', '鬼火', 1, local(18, 47))
  }
  for (const [key, job, index] of [
    ['D', 'リーゼ', 2],
    ['A', 'ヨースト', 1],
    ['E', 'ベルタ', 0],
    ['F', 'マティス', 0],
  ] as const) {
    if (area === key) {
      const house = houses[index]!
      const resident = inhabit(area + '-resident', job, 60, lotPoint(house, 0, 5.5))
      resident.home = pos(house)
    }
  }
  if (area === 'E' || area === 'F') {
    const dock = area === 'E' ? 1554 : 2540
    put('sign', '桟橋', dock, 1613.5)
    const boat = put('boat', '川舟', dock, 1614.5, 2.4, 0.9)
    boat.open = false
    boat.stage = 0
    for (let i = 0; i < (area === 'E' ? 2 : 4); i++) put('fish', '魚籠', dock + 5 + 4 * i, 1613)
    if (area === 'E') for (const x of [1850, 2100, 2400]) put('log', '流木', x, 1618, 1.5, 0.7)
  }
  if (area === 'D' || area === 'E') {
    const cart = mark('cart', '荷車', 14, 2.5, 1.4, 1.8)
    cart.open = false
    cart.stage = 0
  }
  // 地下は地上と同じ座標系を用いるが外周を独立した石壁で囲う。
  section = 'cellar'
  serial = 0
  const [sx, sy] = halls[area]!
  if (area !== 'D') {
    const room = (kind: Kind, name: string, x: number, y: number, w = 1, h = 1) =>
      mark(kind, name, sx + x, sy + y, w, h, -1)
    for (const sign of [-1, 1]) {
      room('stone', '石壁', 0, sign * 6, 28, 0.5)
      room('stone', '石壁', sign * 14, 0, 0.5, 12)
    }
    const poses: Record<string, [number, number]> = {
      A: [-7, -15],
      B: [-7, 26],
      C: [34, -15],

      E: [0, 81],
      F: [-7, 35],
    }
    const [tx, ty] = poses[area]!
    for (const end of [0, 1] as const) {
      const outside = mark(
        'stairs',
        spec.underground + '・' + entries[end],
        end ? tx : sx,
        end ? ty : sy,
        1.4,
        1.4,
      )
      if (area === 'E' && !end) Object.assign(outside, tavernSteps, { house: tavernId })
      const below = room('stairs', entries[end] + 'から地上へ', end ? 11 : -11, 0, 1.4, 1.4)
      outside.to = pos(below)
      below.to = pos(outside)
    }
    const cache = room('crate', '木箱', 0, -4)
    if (area === 'E') {
      const door = room('door', '酒場の戸', 5, 0, 0.3, 1.4)
      door.barred = true
      for (const sign of [-1, 1]) room('stone', '石壁', 5, sign * 3.35, 0.35, 5.3)
      room('facility', '地下倉の横木', 3.2, 0)
    } else {
      room('stone', '石壁', -4, area === 'A' || area === 'F' ? 3 : -3, 0.6, 6)
      // 広間の戸は出口側からだけ開く。奥を一巡した後の近道になる。
      const pass = area === 'A' || area === 'F' ? -1.5 : -2
      const gate = room('door', '仕切り戸', 4, pass, 0.3, 1.4)
      gate.barred = true
      for (const sign of [-1, 1]) {
        const start = pass + sign * 0.7,
          end = sign * 5.75
        room('stone', '石壁', 4, (start + end) / 2, 0.4, Math.abs(end - start))
      }
      room('facility', '通路の横木', 5.6, pass).to = pos(gate)
    }
    // 奥の区画へ抜ける二か所の口を、北の壁の両端に開ける。
    const north = land.props.find((p) => p.id === area + '-cellar-0')!
    north.w = 22
    for (const sign of [-1, 1]) room('stone', '石壁', sign * 13.625, -6, 1.25, 0.5)
    if (area === 'C') {
      const lift = mark('facility', '巻き上げ場', 30, -15)
      const lower = room('facility', '巻き上げ場', 11, 3)
      lift.to = pos(lower)
      lower.to = pos(lift)
    }
    if (area === 'F') room('facility', '点検廊の鎖', -5, 2)
    cellars(land, area, local(sx, sy, -1), seed, cache)
  }
  depths(land, area, seed)
  const lairs: Record<string, Pos[]> = {
    ghoul: [local(79, -24)],
    giant: [at(593, 1499, -1)],
    charger: [local(-92, 0)],
    drowned: [local(-40, 43), local(-20, 43), local(10, 43)],
    hound: [local(-18, -31), local(-20, -28)],
    armour: [local(0, 16)],
    wolf: [local(-14, -25)],
    troll: [local(-37, -13)],
    wyvern: [local(14, -25)],
    gargoyle: [local(-84, -3), local(14, 81)],
    basilisk: [local(15, -14)],
    kelpie: [local(-35, 43)],
  }
  for (const monster of ecology.actors) {
    const species = ecology.species.find((s) => s.id === monster.type)!
    if (species.homeArea !== area) continue
    const a = inhabit(
      'm' + monster.id,
      species.name,
      species.hp,
      lairs[monster.type]![monster.slot - 1]!,
      draw('m' + monster.id, 'direction') * Math.PI * 2,
    )
    if (monster.type === 'wyvern') a.z = 6
    if (monster.type === 'gargoyle') a.z = 3.5
    if (monster.type === 'armour') {
      addItem(a, 'poleaxe')
      a.items[0]!.wear = 19
    }
  }
  // 個々の居所を先に決め、全区画の配置後に群れの分を襲撃跡へ回す。
  const choices = [
    ['歩く死者', 60],
    ['這う死者', 32],
    ['走る死者', 44],
    ['元衛兵', 80],
  ] as const
  const candidates = houses.filter(
    (h) =>
      !dwelling(h.id) && distance(h, land.spawn) > 24 && h.name !== '教会' && h.name !== '施療棟',
  )
  // 全員の元の抽選先を先に確保し、平時の家に二体目を入れない。
  // 余った個体だけ同じ地域の近い空室へ。別の家の当選者や荷物は抽選し直さない。
  const den = houses.find((_, i) => protectedDoor(i))
  const occupied = new Set<House>()
  if (den) occupied.add(den)
  const overflow: { actor: Actor; home: House }[] = []
  for (let i = 0; i < spec.undead; i++) {
    const id = area + '-dead' + i
    const type = draw(id, 'type')
    const fixed = i === 0 ? 0 : area === 'D' ? villageRole(i) : ambushRole(id)
    const [name, hp] =
      choices[
        fixed ??
          (type < (area === 'B' ? 0.5 : 0.12)
            ? 3
            : type < 0.63
              ? 0
              : type < (area === 'C' ? 0.95 : 0.8)
                ? 1
                : 2)
      ]
    const angle = draw(id, 'facing') * 2 * Math.PI
    let p: Pos, room: House | undefined
    if (i === 0 && area === 'D') p = local(20.5, 0)
    else if (area === 'D' && i === 1) p = at(585, 1513)
    else if (area === 'D' && cryptPositions[i - 23]) p = cryptPositions[i - 23]!
    else if (i < spec.undead / 2)
      p = local(
        (i % 2 ? 1 : -1) * (30 + draw(id, 'market') * 64),
        ((Math.floor(i / 2) % 3) - 1) * 17 + draw(id, 'side') * 4 - 2,
      )
    else if (i < spec.undead * 0.58)
      p =
        draw(id, 'deep') < 0.6
          ? haunt(area, draw(id, 'vault'))
          : local(sx + draw(id, 'vault') * 14 - 7, sy + draw(id, 'aisle') * 6 - 3, -1)
    else if (i < firstTraveller(spec.undead)) {
      room = candidates[Math.floor(draw(id, 'inside') * candidates.length)]!
      p = roomPoint(room)
    } else p = local(0, 0) // 荷と道の脇の地形が決まってから割り当てる。
    const actor = inhabit(id, name, hp, p, i === 0 ? Math.PI : angle)
    if (
      i < spec.undead / 2 &&
      !(area === 'A' && i < 5) &&
      !(area === 'B' && i === 21) &&
      !(area === 'C' && i === 20) &&
      !(area === 'D' && i < 4)
    )
      streets.push(actor)
    if (room) {
      if (room === den || (room.history === 'intact' && occupied.has(room)))
        overflow.push({ actor, home: room })
      occupied.add(room)
    }
    if (name === '元衛兵') addItem(actor, 'bolt', 2)
    else if (draw(id, 'pocket') < 0.28) addItem(actor, 'cloth', 1)
  }
  for (const { actor, home } of overflow) {
    const spare = candidates
      .filter((h) => !occupied.has(h))
      .toSorted(
        (a, b) =>
          Number(b.history === 'intact') - Number(a.history === 'intact') ||
          distance(home, a) - distance(home, b) ||
          (a.id < b.id ? -1 : a.id > b.id ? 1 : 0),
      )[0]
    if (!spare) throw new InvalidLayout('人型のための空室がない ' + actor.id)
    land.repairs?.push(`予備室へ移動 ${actor.id} ${home.id}から${spare.id}`)
    occupied.add(spare)
    const point = roomPoint(spare)
    Object.assign(actor, point, { home: pos(point) })
  }
  land.actors.push(...actors)
  return {
    center: houses[centreIndex]!,
    neighbors: [...neighbors].map((i) => houses[i]!),
    vacant: vacant.map(({ x, y, w, h, face, reach }) =>
      Object.assign(local(x, y), { w, h, face, reach }),
    ),
  }
}

const roomPoint = (h: House) => (h.history === 'intact' ? lotPoint(h, 0, -1.5) : pos(h))

// 住民と家族は決めた場所から動かさず、ほかの個体がよける。
const kept = (a: Actor) => isFolk(a.name) || !!a.was
function settleActors(g: Land, reserved: Set<Actor>) {
  const placed: Actor[] = []
  const order = [
    ...g.actors.filter(kept),
    ...[...reserved, ...g.actors.filter((a) => !reserved.has(a))].filter((a) => !kept(a)),
  ]
  for (const actor of order) {
    if (!kept(actor) && actor.name !== '鬼火' && !actor.z) {
      const safe = (p: Pos) =>
        distance(p, g.spawn) >= 20 &&
        !blocked(g, p) &&
        !placed.some(
          (a) => a.floor === p.floor && Math.abs(p.x - a.x) < 0.7 && Math.abs(p.y - a.y) < 0.7,
        )
      if (!safe(actor)) {
        let found = false
        for (let i = 1; i <= 240 && !found; i++) {
          const r = Math.sqrt(i) * 0.55
          const spot = at(
            actor.x + Math.cos(i * 2.4) * r,
            actor.y + Math.sin(i * 2.4) * r,
            actor.floor,
          )
          // 家具や他の身体を避ける補正でも、平時の家へ外から押し込まない。
          if (!safe(spot)) continue
          if (actor.id.includes('-dead') && !actor.floor) {
            const h = inside(g, spot)
            if (h?.history === 'intact' || h?.id === 'A-h2') continue
          }
          recordMove(g, '足場', actor, spot)
          Object.assign(actor, spot)
          actor.home = pos(actor)
          found = true
        }
        if (!found) throw new InvalidLayout('個体を置けない ' + actor.id)
      }
    }
    placed.push(actor)
  }
}

export function generate(seed: number): Land {
  return generateWithSurvey(seed).land
}

export function generateWithSurvey(seed: number) {
  return surveyLayout(seed, create)
}
function assemble(seed: number, map?: Land, affected?: Set<string>) {
  const template = Math.floor(
    worldRoll(seed, {
      version: settlementVersion,
      regionId: 'D',
      placeId: 'river',
      purpose: 'layout',
      index: 0,
    }) * 3,
  )
  const g: Land = {
    generatorVersion,
    template,
    repairs: [],
    houses: [],
    roads: routes(),
    spawn: centre('D'),
    actors: [],
    props: [],
  }
  const streets: Actor[] = []
  const raids = design.regions.map(({ id }) =>
    placeRegion(g, id, seed, template, streets, affected?.has(id) ? map : undefined),
  )
  monuments(g, seed)
  masonry(g)
  shelters(g)
  lanes(g)
  bridgehead(g, seed)
  hunt(g, seed)
  roost(g, seed)
  furnace(g, seed)
  inlets(g, seed)
  ambush(g)
  const roads = roadside(g, seed)
  rampart(g, seed)
  secureApproach(g)
  return { g, streets, raids, roads, vacant: raids.map((r) => r.vacant) }
}

export function create(seed: number) {
  let draft = assemble(seed)
  // 石垣、柱、橋詰の置き場所は家の状態にも依存する。遮断された組だけを再判定する。
  const affected = new Set<string>()
  const streetsRepaired: string[] = []
  for (let attempt = 0; ; attempt++) {
    const before = streetsRepaired.length
    for (const { center, neighbors } of draft.raids)
      for (const h of neighbors) {
        if (connected(draft.g, center, h)) continue
        const pair = center.id + '・' + h.id
        if (attempt === 3) throw new InvalidLayout('通りの被害を修復できない ' + pair)
        affected.add(center.id[0]!)
        streetsRepaired.push(`被害が広がる通りを補正 ${pair} ${attempt + 1}巡目`)
      }
    if (before === streetsRepaired.length) break
    draft = assemble(seed, draft.g, affected)
  }
  const { g, streets } = draft
  if (streetsRepaired.length) g.repairs?.unshift(...streetsRepaired)
  const raids = draft.raids.map((v) => v.center)
  const reserved = new Set(
    g.actors.filter((a) => !a.id.includes('-dead') || ambushRole(a.id) === 1),
  )
  const groups = clusters(g, seed, [...reserved])
  for (const group of groups) for (const a of group.members) reserved.add(a)
  // ここで道端の死者のために崖を切ると、所持品や地形の抽選が同じでも道幅が変わる。
  const settled = { ...g, actors: g.actors.filter((a) => !draft.roads.travellers.has(a)) }
  settleActors(settled, reserved)
  checkClusters(groups)
  sleepers(g, seed)
  bluffs(settled)
  populate(g, seed, draft.roads)
  gather(g, seed, groups)
  const facilities = yards(g, seed, streets, groups)
  meadow(g, seed)
  ruins(
    g,
    seed,
    draft.vacant.map((vacant, i) => ({ area: design.regions[i]!.id, vacant })),
  )
  hide(g, seed)
  scatter(g, seed)
  landmarks(g, seed)
  towerRemains(g)
  notes(g)
  checkClusters([...groups, ...facilities])
  checkGatheringSites(g)
  checkAmbush(g)
  checkLanes(g)
  checkBridgehead(g)
  checkCellars(g)
  checkHunt(g)
  checkChurch(g)
  checkRoost(g)
  checkFurnace(g)
  checkInlets(g)
  checkRoadside(g)
  checkRampart(g)
  return { land: g, raids, groups, facilities, metrics: survey(g), lengths: checkPassages(g) }
}
