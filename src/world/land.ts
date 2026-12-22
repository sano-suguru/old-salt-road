import { boatyards, landingPaths, watchHut, towShed } from './marsh'
import { reserveTavern, quayRoad, tavernId, tavernSteps } from './tavern'
import { meadow } from './meadow'
import { connected, neighborhood, type Site } from './corners'
import { yards } from './market'
import { orchard, checkGatheringSites } from './orchards'
import { bluffs } from './bluffs'
import { rampart, checkRampart } from './rampart'
import { lanes, checkLanes } from './lanes'
import { clusters, checkClusters, gather } from './clusters'
import { masonry } from './masonry'
import { ambush, ambushRole, checkAmbush, sleepers } from './ambush'
import { shelters, lodging } from './shelter'
import { bridgehead, checkBridgehead, villageRole } from './bridgehead'
import { cellars, checkCellars } from './cellars'
import { inlets, checkInlets } from './inlets'
import { furnace, checkFurnace } from './furnace'
import { roost, checkRoost, towerRemains } from './roost'
import { hunt, checkHunt } from './hunt'
import { InvalidLayout, recordMove, surveyLayout } from './alternative'
import design from '../../data/design.json'
import ecology from '../../data/ecology.json'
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
const village = centre('D')
type District = {
  sites: Site[]
  stock: Record<string, number>
  entries: [string, string]
  cellar: [number, number]
}
// 町割りが変わっても動かない目印、作業場、退路。座標は街道の交点からの相対値。
const districts: Record<string, District> = {
  A: {
    sites: [
      ['製材所', -28, -8],
      ['小屋', -14, -8],
      ['猟師宅', -14, -25],
    ],
    stock: { 小屋: 10, 猟師宅: 4, 製材所: 4 },
    entries: ['作業階段', '搬出口'],
    cellar: [-28, -15],
  },
  B: {
    sites: [
      ['門楼', 14, 8],
      ['塔', 14, -25],
      ['兵舎', -14, -8],
    ],
    stock: { 兵舎: 8, 塔: 4, 作業場: 6, 門楼: 2 },
    entries: ['番所', '排水路'],
    cellar: [-14, 3],
  },
  C: {
    sites: [
      ['炉屋', 14, -8],
      ['工房', -14, -8],
      ['坑夫宅', 28, -8],
    ],
    stock: { 坑夫宅: 8, 工房: 5, 炉屋: 3 },
    entries: ['斜坑', '巻き上げ場の脇道'],
    cellar: [14, -15],
  },
  D: {
    sites: [
      ['農家', 1, -8],
      ['納屋', 14, 8],
      ['農家', -14, -8],
      ['教会', chapel.x - village.x, chapel.y - village.y],
      ['施療棟', ward.x - village.x, ward.y - village.y],
      ['詰所', 36, -8],
      ['粉屋', 65, 8],
      ['粉屋', 36, 25],
      ['詰所', 65, -8],
    ],
    stock: { 農家: 16, 納屋: 10, 詰所: 2, 粉屋: 2, 教会: 1, 施療棟: 1 },
    entries: ['鐘楼下の階段', '裏庭の搬入口'],
    cellar: [78, -15],
  },
  E: {
    sites: [
      ['店', 14, -8],
      ['門楼', -84, -8],
      ['倉庫', 14, 76],
    ],
    stock: { 家屋: 20, 店: 14, 倉庫: 6, 門楼: 2 },
    entries: ['酒場', '運河の荷揚げ口'],
    cellar: [0, 68],
  },
  F: {
    sites: [
      ['渡守小屋', -14, 25],
      ['漁師宅', 14, 8],
      ['舟小屋', 14, 25],
    ],
    stock: { 漁師宅: 8, 舟小屋: 6, 渡守小屋: 2 },
    entries: ['堤の扉', '下流の出口'],
    cellar: [-28, 34],
  },
}

type Draw = (placeId: string, purpose: string, index?: number) => number
function layout(area: string, draw: Draw, template: number) {
  const district = districts[area]!
  const sites = district.sites.slice()
  if (area === 'D' && template === 1) sites.push(['納屋', 14, 25], ['納屋', 28, 8])
  const stock = { ...district.stock }
  for (const [name] of sites) stock[name] = stock[name]! - 1
  const plots = []
  for (const side of [-1, 1]) {
    for (let row = 0; row < 4; row++) {
      if (area === 'F' && side === 1 && row > 1) continue
      for (let i = -7; i <= 7; i++) {
        if (!i) continue
        const x = 14 * i,
          y = side * (8 + 17 * row)
        if (
          (area === 'A' && i <= -3) ||
          (area === 'D' && i >= 3) ||
          (area === 'C' && y === -25 && i === 1)
        )
          continue
        if (sites.some(([, px, py]) => Math.abs(px - x) < 12 && Math.abs(py - y) < 12)) continue
        // 中心街から離れるほど空き地が増える。村では三つの街路に異なる偏りを持たせる。
        const weight = 1 / (1 + row + Math.abs(i) / 5) ** 2
        const boost = area === 'D' && [side === -1, side === 1, i > 0][template] ? 4 : 1
        plots.push({
          x,
          y,
          score: -Math.log(1 - draw('plot' + i + '_' + y, 'road')) / (weight * boost),
        })
      }
    }
  }
  plots.sort((a, b) => a.score - b.score)
  for (const [name, count] of Object.entries(stock)) {
    for (let n = 0; n < count; n++) {
      const plot = plots.shift()!
      sites.push([name, plot.x, plot.y])
    }
  }
  if (area === 'E') reserveTavern(sites)
  return sites
}

function addItem(p: Prop | Actor, item: string, count = 1) {
  p.items.push(stack(p.id + '-i' + p.items.length, item, count))
}

function wallRing(h: House, doorSide: number, doorWidth: number, put: Put) {
  // 外壁を一メートル単位に割る。戸口と窓枠には別の当たり判定を持たせる。
  function part(x: number, y: number, w: number, d: number, kind: Kind = 'wall') {
    const b = put(kind, kind === 'door' ? '板戸' : kind === 'window' ? '窓' : '木壁', x, y, w, d)
    b.house = h.id
    return b
  }
  const halfGap = doorWidth / 2
  const front = part(h.x, h.y + (doorSide * h.h) / 2, doorWidth, 0.22, 'door')
  front.open = false
  for (const side of [-1, 1]) {
    const y = h.y + (side * h.h) / 2
    if (side !== doorSide) {
      if (
        h.tavern ||
        h.id === watchHut ||
        h.id === towShed ||
        ['農家', '猟師宅', '粉屋', '施療棟'].includes(h.name)
      ) {
        const back = part(h.x, y, doorWidth, 0.22, 'door')
        back.name = '裏木戸'
        back.barred = true
      } else part(h.x, y, doorWidth, 0.22)
    }
    for (const end of [-1, 1]) {
      for (let k = halfGap; k < h.w / 2; k++) {
        const size = Math.min(1, h.w / 2 - k)
        part(h.x + end * (k + size / 2), y, size, 0.22)
      }
    }
    for (let j = 0; j < h.h; j++) {
      // 身廊と施療室から同じ屋根の下へ抜ける。回廊側の二面は中央が開いている。
      if (
        ((h.name === '教会' && side === 1) || (h.name === '施療棟' && side === -1)) &&
        j >= h.h / 2 - 1 &&
        j < h.h / 2 + 1
      )
        continue
      part(
        h.x + (side * h.w) / 2,
        h.y - h.h / 2 + j + 0.5,
        0.22,
        1,
        j === Math.floor(h.h / 2) ? 'window' : 'wall',
      )
    }
  }
  return front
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
  const plan = districts[area]!
  const sites = layout(area, draw, template)
  if (area === 'F') boatyards(sites, seed)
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
  const { index: centreIndex, neighbors } = neighborhood(
    seed,
    area,
    sites,
    draw('houses', 'raid'),
    map,
  )
  const roads = new Set<number>()
  for (const [index, [name, x, y]] of sites.entries()) {
    section = 'h' + index
    serial = 0
    const first = !seen.has(name)
    seen.add(name)
    const start = area === 'D' && index === 0
    const front = -Math.sign(y)
    const publicHouse = name === '教会' ? chapel : name === '施療棟' ? ward : undefined
    const h: House = {
      id: area + '-' + section,
      name,
      ...local(x, y),
      w: publicHouse?.w ?? (start ? 8 : 7 + Math.floor(draw(section, 'width') * 3)),
      h: publicHouse?.h ?? 7,
    }
    if (h.id === tavernId) h.tavern = true
    land.houses.push(h)
    houses.push(h)
    if (!publicHouse) roads.add(y + front * 8)
    const entrance = wallRing(h, front, publicHouse ? 2 : 1.4, put)
    if (name === '教会') entrance.name = '教会の正門'
    const isGate = area === 'B' && index === 0
    if (isGate) {
      // 門楼の横に荷車の通れる別の門を残す。
      entrance.name = '番所の戸'
    }
    const nearby = neighbors.has(index)
    const roll = draw(section, 'damage') * 8
    const raid =
      !publicHouse &&
      !start &&
      !protectedDoor(index) &&
      (index === centreIndex || roll >= (nearby ? 3 : 7))
    const moved = !start && !raid && roll >= (nearby ? 1 : 5)
    if (raid) {
      entrance.hp = 0
      entrance.open = true
    }
    const room = furnish(
      h,
      front,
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
      const pile = put('crate', '薪置き', h.x - 2, h.y - front * (h.h / 2 + 0.5), 1.4, 0.56)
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
  for (const y of roads)
    if (y !== 0) {
      const left = area === 'A' ? -35 : area === 'D' ? -108 : -105
      const right = area === 'D' ? 44 : 105
      land.roads.push({ cart: false, points: [local(left, y), local(right, y)] })
    }
  land.roads.push({ cart: true, points: [local(-110, 0), local(110, 0)] })
  section = 'town'
  serial = 0
  mark('well', '井戸', -4, area === 'D' ? -1 : -2, 1.5, 1.5)
  const { spring, spot } = orchard(area, seed)
  mark('well', '湧水', ...spring, 1.4, 1.4)
  mark('torch', '松明', -1, -3.5, 0.28, 0.28)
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
    quayRoad(land, roads)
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
    inhabit('F-horse', '渡守の馬', 70, local(-32, 40))
    inhabit('F-light', '鬼火', 1, local(18, 47))
  }
  for (const [key, job, index] of [
    ['A', '炭焼き', 1],
    ['E', '車大工', 0],
    ['F', '渡守', 0],
  ] as const) {
    if (area === key) {
      const house = houses[index]!
      const resident = inhabit(
        area + '-resident',
        job,
        60,
        at(house.x, house.y - Math.sign(house.y - cy) * 5.5),
      )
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
  const [sx, sy] = plan.cellar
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
        spec.underground + '・' + plan.entries[end],
        end ? tx : sx,
        end ? ty : sy,
        1.4,
        1.4,
      )
      if (area === 'E' && !end) Object.assign(outside, tavernSteps, { house: tavernId })
      const below = room('stairs', plan.entries[end] + 'から地上へ', end ? 11 : -11, 0, 1.4, 1.4)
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
      for (const sign of [-1, 1])
        room('stone', '石壁', 4 * sign, (area === 'A' || area === 'F' ? 1 : sign) * 3, 0.6, 6)
    }
    if (area === 'C') {
      const lift = mark('facility', '巻き上げ場', 30, -15)
      const lower = room('facility', '巻き上げ場', 11, 3)
      lift.to = pos(lower)
      lower.to = pos(lift)
    }
    if (area === 'F') room('facility', '点検廊の鎖', -5, 2)
    cellars(land, area, local(sx, sy, -1), seed, cache)
  }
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
      !lodging.some(([, id]) => id === h.id) &&
      distance(h, land.spawn) > 24 &&
      h.name !== '教会' &&
      h.name !== '施療棟',
  )
  // 14。全員の元の抽選先を先に確保し、平時の家に二体目を入れない。
  // 余った個体だけ同じ地域の近い空室へ。別の家の当選者や荷物は抽選し直さない。
  const den = houses.find((_, i) => protectedDoor(i))
  const occupied = new Set<House>()
  if (den) occupied.add(den)
  const overflow: { actor: Actor; home: House }[] = []
  const roomPoint = (h: House) =>
    h.history === 'intact' ? at(h.x, h.y + Math.sign(h.y - cy) * 1.5) : pos(h)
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
      p = local(sx + draw(id, 'vault') * 14 - 7, sy + draw(id, 'aisle') * 6 - 3, -1)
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
    land.repairs?.push(`予備室へ移動 ${actor.id} ${home.id}→${spare.id}`)
    occupied.add(spare)
    const point = roomPoint(spare)
    Object.assign(actor, point, { home: pos(point) })
  }
  land.actors.push(...actors)
  return { center: houses[centreIndex]!, neighbors: [...neighbors].map((i) => houses[i]!) }
}

function settleActors(g: Land, reserved: Set<Actor>) {
  const placed: Actor[] = []
  const order = [...reserved, ...g.actors.filter((a) => !reserved.has(a))]
  for (const actor of order) {
    if (actor.name !== '鬼火' && !actor.z) {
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
  return { g, streets, raids, roads }
}

function create(seed: number) {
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
  towerRemains(g)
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
