import { type Land, pos } from '../game/model'
import { InvalidLayout } from './alternative'
import { path } from './approach'
import type { Site } from './corners'
import { at, centre } from './terrain'
import { cartRadius, nearby } from './space'

// 01C。14店のうち1店を、西門へ続く市場裏の通りに確保する。
// 既存の敷地が当選していれば二軒だけ交換し、他の棟の抽選順や収納IDを保つ。
const index = 30
export const tavernId = 'E-h' + index
const market = centre('E')
const x = market.x - 14,
  y = market.y + 42
export const tavernSteps = at(x, y - 1.5)
export function reserveTavern(sites: Site[]) {
  const shop = sites[index]
  if (shop?.[0] !== '店') throw new InvalidLayout('酒場に充てる店がない')
  const old = sites.findIndex(([, u, v]) => u === x - market.x && v === y - market.y)
  if (old !== -1) {
    const displaced = sites[old]!
    sites[old] = [displaced[0], shop[1], shop[2]]
  }
  sites[index] = ['店', x - market.x, y - market.y]
}

const frontLane = at(x, y - 8)
const rearLane = at(x, y + 9)
const pier = at(1550, 1611)
export function quayRoad(g: Land, lanes: ReadonlySet<number>) {
  g.roads.push({ cart: true, points: [pos(market), pos(pier)] })
  // 裏通りに別の家の正面がある場合は既にその道がある。
  if (!lanes.has(rearLane.y - market.y)) {
    g.roads.push({ cart: false, points: [pos(rearLane), at(market.x, rearLane.y)] })
  }
}

export function checkTavern(g: Land) {
  const town = nearby(g, at(x, y), 5)
  const stair = town.find((b) => b.kind === 'stairs' && b.house === tavernId)
  const front = town.find((b) => b.kind === 'door' && b.house === tavernId && b.y < y)
  const rear = town.find((b) => b.kind === 'door' && b.house === tavernId && b.y > y)
  if (
    !stair ||
    stair.x !== tavernSteps.x ||
    stair.y !== tavernSteps.y ||
    !front ||
    front.barred ||
    front.keyId ||
    !rear?.barred ||
    rear.name !== '裏木戸'
  )
    throw new InvalidLayout('酒場の戸と階段がない')
  if (
    town.some(
      (b) =>
        b !== stair &&
        Math.abs(b.x - stair.x) < (stair.w + b.w) / 2 &&
        Math.abs(b.y - stair.y) < (stair.h + b.h) / 2,
    )
  )
    throw new InvalidLayout('酒場の階段が塞がっている')
  // 横木を抜く前にも地上の大道を通れる。外から入れる正面と中から出る裏口を別々に検査。
  path(g, '西門から市場', [at(1466, 1530), market])
  // 10B・11A。車大工が教える南の道は轍を二本描き、車と押し手の通行幅を保つ。
  path(g, '市場から南の車道', [market, pier], cartRadius)
  const wasOpen = front.open,
    wasOpenRear = rear.open
  try {
    front.open = true
    path(g, '酒場の表通り', [at(market.x, frontLane.y), frontLane, stair])
    front.open = false
    rear.open = true
    path(g, '酒場の裏道', [stair, rearLane, at(market.x, rearLane.y)])
  } finally {
    if (wasOpen === undefined) delete front.open
    else front.open = wasOpen
    if (wasOpenRear === undefined) delete rear.open
    else rear.open = wasOpenRear
  }
}
