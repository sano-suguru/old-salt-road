import { chooseLayout, InvalidLayout } from './alternative'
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
import { blocked } from './space'
import { chapel, ward, church, cryptPositions } from './church'
import { generatorVersion } from './version'

export { generatorVersion }
const village = centre('D')
type Site = [name: string, x: number, y: number]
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
  return sites
}

const gear: Record<string, string[]> = {
  小屋: ['club'],
  猟師宅: ['bow', 'arrow', 'leather'],
  製材所: ['axe'],
  兵舎: ['poleaxe', 'mail'],
  塔: ['greatsword'],
  門楼: ['longbow', 'arrow'],
  工房: ['hammer'],
  坑夫宅: ['javelin'],
  農家: ['knife', 'bread', 'clean', 'cloth'],
  納屋: ['staff', 'axe', 'mallet', 'nail', 'plank', 'wood', 'straw', 'wheel', 'torch', 'pack'],
  詰所: ['sword', 'shield', 'bolt', 'arrow'],
  粉屋: ['sledge', 'grain', 'flour'],
  教会: ['mace'],
  施療棟: ['clean', 'cloth', 'pot'],
  倉庫: ['crossbow', 'bolt'],
  渡守小屋: ['spear'],
  漁師宅: ['sling'],
}
const bundle: Record<string, number> = {
  arrow: 6,
  bolt: 4,
  plank: 2,
  nail: 8,
  cloth: 2,
  straw: 2,
  grain: 3,
  wood: 2,
}
const odds: Record<string, string[]> = {
  農家: ['bread', 'grain', 'pot', 'linen'],
  納屋: ['wood', 'straw', 'plank'],
  詰所: ['arrow', 'nail', 'bandage'],
  小屋: ['apple', 'branch', 'meat'],
  工房: ['iron', 'whetstone', 'nail'],
  作業場: ['iron', 'mallet', 'wood'],
  炉屋: ['iron', 'wood', 'flint'],
  施療棟: ['cloth', 'clean', 'bandage'],
  倉庫: ['rope', 'plank', 'iron'],
  漁師宅: ['fish', 'rope', 'grain'],
  舟小屋: ['rope', 'wood', 'plank'],
  家屋: ['bread', 'linen', 'coat', 'shoes'],
  猟師宅: ['arrow', 'meat', 'leather'],
}

function addItem(p: Prop | Actor, item: string, count = bundle[item] ?? 1) {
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
      if (h.name === '猟師宅' || h.name === '粉屋' || h.name === '施療棟') {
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
function placeRegion(land: Land, area: string, seed: number, template: number) {
  const { x: cx, y: cy } = centre(area)
  const local = (x: number, y: number, floor = 0) => at(cx + x, cy + y, floor)
  const draw: Draw = (placeId, purpose, index = 0) =>
    worldRoll(seed, { version: generatorVersion, regionId: area, placeId, purpose, index })
  const spec = design.regions.find((r) => r.id === area)!
  const plan = districts[area]!
  const sites = layout(area, draw, template)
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
  const damaged: number[] = [],
    houses: House[] = [],
    bandages: StorageSlot[] = []
  const seen = new Set<string>()
  const targets = sites
    .map(([name], i) => ({ name, i }))
    .filter(({ name, i }) => i > 0 && name !== '教会' && name !== '施療棟')
  const centreIndex = targets[Math.floor(draw('houses', 'raid') * targets.length)]!.i
  const [, raidX, raidY] = sites[centreIndex]!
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
    const nearby = raidY === y && Math.abs(x - raidX) < 16
    const roll = draw(section, 'damage') * 8
    const raid = !publicHouse && !start && (index === centreIndex || roll >= (nearby ? 3 : 7))
    const moved = !start && !raid && roll >= (nearby ? 1 : 5)
    if (raid) {
      entrance.hp = 0
      entrance.open = true
      damaged.push(index)
    }
    const timber = ['納屋', '製材所', '工房', '舟小屋', '作業場', '倉庫', '炉屋'].includes(name)
    const armed = ['教会', '門楼', '詰所', '塔', '兵舎'].includes(name)
    const shelf = mark(
      'shelf',
      timber ? '道具棚' : armed ? '武器架' : name === '施療棟' ? '薬棚' : '食器棚',
      name === '教会' ? x - 4 : x - 2,
      name === '教会' ? y + 3 : name === '施療棟' ? y - 3.5 : y - front * 2,
      1.5,
      0.7,
    )
    shelf.house = h.id
    if (first)
      for (const item of area === 'E' && name === '門楼'
        ? ['bill', 'buckler', 'helmet']
        : (gear[name] ?? []))
        addItem(shelf, item)
    if (!first && draw(section, 'stores') < (raid ? 0.15 : moved ? 0.4 : 0.9)) {
      const list = odds[name] ?? ['wood', 'cloth', 'bread']
      addItem(shelf, list[Math.floor(draw(section, 'contents') * list.length)]!)
    }
    if (area === 'D' && ['施療棟', '詰所', '農家', '納屋'].includes(name)) {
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
    if (publicHouse) continue
    const bed = mark(
      timber ? 'crate' : 'bed',
      timber ? '木箱' : '寝具',
      x + 2,
      y - front * 1.5,
      1.1,
      1.8,
    )
    bed.house = h.id
    const hearth = mark('hearth', '炉', x + 2.3, y + front * 1.7, 1, 1)
    hearth.house = h.id
    if (start) {
      const box = mark('crate', '寝箱', x - 2, y + 1.6)
      box.house = h.id
      for (const item of ['wood', 'pot', 'straw', 'grain', 'flask']) addItem(box, item)
    }
  }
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
  mark('well', '湧水', 4, 34, 1.4, 1.4)
  mark('torch', '松明', -1, -3.5, 0.28, 0.28)
  for (let i = 0; i < 8; i++) {
    const x = -8 - (i % 4) * 5
    const y = 82 + Math.floor(i / 4) * 5
    if (area === 'D' && i < 2)
      mark('apple', 'リンゴの木', i === 0 ? -8 : 7, i === 0 ? 5.5 : 4.5, 0.6, 0.6)
    else mark('apple', 'リンゴの木', x + draw('grove', 'fruit', i), y, 0.7, 0.7)
    mark('branch', '落ち枝', -5 - (i % 4), 4 + i * 3)
    mark('rock', '石', 5 + (i % 4), 4 + i * 3)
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
    mark('facility', '水車', 59, 7)
    church(
      land,
      houses.find((h) => h.name === '教会')!,
      houses.find((h) => h.name === '施療棟')!,
    )
    for (let index = 0; index < 12; index++)
      mark('grave', '墓標', 72 + (index % 4) * 3, -22 - Math.floor(index / 4) * 3, 0.65, 0.45)
    land.roads.push({
      cart: false,
      points: [local(43, 0), local(43, 30), local(58, 30), local(58, 0)],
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
      const below = room('stairs', plan.entries[end] + 'から地上へ', end ? 11 : -11, 0, 1.4, 1.4)
      outside.to = pos(below)
      below.to = pos(outside)
    }
    const cache = room('crate', '木箱', 0, -4)
    for (const item of ['clean', 'mallet', 'rope']) addItem(cache, item)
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
  // 襲撃跡と街道から群れを引き、初動の井戸周辺には置かない。
  const groups = damaged
    .map((i) => houses[i]!)
    .filter((h) => distance(h, land.spawn) >= 32)
    .slice(0, 4)
  const choices = [
    ['歩く死者', 60],
    ['這う死者', 32],
    ['走る死者', 44],
    ['元衛兵', 80],
  ] as const
  const candidates = houses.filter(
    (h) => distance(h, land.spawn) > 24 && h.name !== '教会' && h.name !== '施療棟',
  )
  for (let i = 0; i < spec.undead; i++) {
    const id = area + '-dead' + i
    const type = draw(id, 'type')
    const [name, hp] =
      choices[
        i === 0 || (area === 'D' && (i === 1 || (i >= 23 && i <= 26)))
          ? 0
          : type < (area === 'B' ? 0.5 : 0.12)
            ? 3
            : type < 0.63
              ? 0
              : type < (area === 'C' ? 0.95 : 0.8)
                ? 1
                : 2
      ]
    const angle = draw(id, 'facing') * 2 * Math.PI
    let p: Pos
    const group = groups[Math.floor(i / 5)]
    if (i === 0 && area === 'D') p = local(20.5, 0)
    else if (area === 'D' && i === 1) p = at(585, 1513)
    else if (area === 'D' && cryptPositions[i - 23]) p = cryptPositions[i - 23]!
    else if (group)
      p = at(
        group.x + Math.cos(angle) * (3 + draw(id, 'radius') * 5),
        group.y - Math.sign(group.y - cy) * (5 + draw(id, 'depth') * 3),
      )
    else if (i < spec.undead / 2)
      p = local(
        (i % 2 ? 1 : -1) * (30 + draw(id, 'market') * 64),
        ((Math.floor(i / 2) % 3) - 1) * 17 + draw(id, 'side') * 4 - 2,
      )
    else if (i < spec.undead * 0.58)
      p = local(sx + draw(id, 'vault') * 14 - 7, sy + draw(id, 'aisle') * 6 - 3, -1)
    else if (i < spec.undead * 0.78)
      p = pos(candidates[Math.floor(draw(id, 'inside') * candidates.length)]!)
    else p = local((i % 2 ? 1 : -1) * (110 + draw(id, 'road') * 115), draw(id, 'edge') * 6 - 3)
    const actor = inhabit(id, name, hp, p, i === 0 ? Math.PI : angle)
    if (name === '元衛兵') addItem(actor, 'bolt', 2)
    else if (draw(id, 'pocket') < 0.28) addItem(actor, 'cloth', 1)
  }
  land.actors.push(...actors)
}

function landmarks(g: Land) {
  for (const [index, route] of g.roads.slice(0, 7).entries()) {
    const nodes = route.points
    const len = nodes.slice(1).reduce((m, v, k) => m + distance(nodes[k]!, v), 0)
    const segments = Math.round(len / 140)
    let k = 1,
      base = 0
    for (let n = 1; n < segments; n++) {
      const m = (n * len) / segments
      while (base + distance(nodes[k - 1]!, nodes[k]!) < m) {
        base += distance(nodes[k - 1]!, nodes[k]!)
        k++
      }
      const a = nodes[k - 1]!,
        b = nodes[k]!,
        d = distance(a, b)
      const ux = (b.x - a.x) / d,
        uy = (b.y - a.y) / d
      const shelter = n % 2 === 0
      const ends = design.roads[index]!.ends.map(
        (id) => design.regions.find((r) => r.id === id)!.name,
      )
      g.props.push({
        id: 'road' + index + '-' + n,
        kind: shelter ? 'stone' : 'sign',
        name: shelter ? '崩れた石垣' : ends.join(' ― '),
        x: a.x + ux * (m - base) - uy * 4,
        y: a.y + uy * (m - base) + ux * 4,
        floor: 0,
        w: shelter ? 3 : 0.6,
        h: 0.6,
        hp: 1,
        items: [],
      })
      // 道標の左右には風除けの並木を残す。林道では木立を密にする。
      const trees = index < 2 ? 7 : 3
      for (let tree = 0; tree < trees; tree++) {
        const s = tree % 2 === 0 ? 1 : -1
        const along = (tree - (trees - 1) / 2) * 3.5
        const offset = s * (7 + Math.abs((n % 3) - (tree % 4)))
        const x = a.x + ux * (m - base + along) - uy * offset
        const y = a.y + uy * (m - base + along) + ux * offset
        g.props.push({
          id: 'grove-' + index + '-' + n + '-' + tree,
          kind: 'tree',
          name: '楡',
          x,
          y,
          floor: 0,
          w: 0.45,
          h: 0.45,
          hp: 1,
          items: [],
        })
      }
    }
  }
}

function settleActors(g: Land) {
  const placed: Actor[] = []
  for (const actor of g.actors) {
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
          if (safe(spot)) {
            Object.assign(actor, spot)
            actor.home = pos(actor)
            found = true
          }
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
  const { result, candidate, rejected } = chooseLayout(seed, create)
  if (rejected.length) {
    result.land.repairs?.unshift(
      ...rejected,
      rejected.length === 4 ? '固定案を採用' : '代替案を採用',
    )
    result.land.layoutSeed = candidate
  }
  return result
}
function create(seed: number) {
  const template = Math.floor(
    worldRoll(seed, {
      version: generatorVersion,
      regionId: 'D',
      placeId: 'river',
      purpose: 'layout',
      index: 0,
    }) * 3,
  )
  const g: Land = {
    template,
    repairs: [],
    houses: [],
    roads: routes(),
    spawn: centre('D'),
    actors: [],
    props: [],
  }
  for (const { id } of design.regions) placeRegion(g, id, seed, template)
  landmarks(g)
  secureApproach(g)
  settleActors(g)
  return { land: g, metrics: survey(g), lengths: checkPassages(g) }
}
