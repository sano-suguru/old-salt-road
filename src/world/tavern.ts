import { type Land, pos } from '../game/model'
import { InvalidLayout } from './alternative'
import { path } from './approach'
import { arm, at, centre } from './terrain'
import { cartRadius, nearby } from './space'

// 14店のうち1店を、市場裏の通りに確保する。
export const tavernId = 'E-h3'
const market = centre('E')
const x = market.x - 14,
  y = market.y + 42
export const tavernSteps = at(x, y - 1.5)
const frontLane = at(x, y - 8)
const rearLane = at(x, y + 9)
const pier = at(1550, 1611)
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
  path(g, '西門から市場', [...arm('E-west').slice(0, -1).toReversed(), market])
  // 車大工が教える南の道は轍を二本描き、車と押し手の通行幅を保つ。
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
