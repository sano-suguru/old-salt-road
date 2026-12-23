import { rampartVersion } from './version'
import { worldRoll } from './random'
import { at, centre } from './terrain'
import { cartRadius, blocked, gap, nearby } from './space'
import { path } from './approach'
import { InvalidLayout } from './alternative'
import { pos, type Land, type Prop } from '../game/model'

// 南の軍道に張り出した門から、家並みと平行に外壁を折り返す。
// 道の中心線に見えない制限を付けず、実際の石の幅で車輪を止める。
const town = centre('B')
const gateY = town.y + 20
const wallY = town.y + 14
const turn = 9
const edge = 61
const gaps = [35]
const sides = [-1, 1]
export function rampart(g: Land, seed: number) {
  for (const side of sides) {
    const x = (offset: number) => town.x + side * offset
    let serial = 0
    function stone(u: number, y: number, w: number, h: number) {
      g.props.push({
        ...at(x(u), y),
        kind: 'stone',
        name: '城塞の壁',
        stage: 480,
        id: 'B-rampart-' + side + '-' + serial++,
        w,
        h,
        hp: 1,
        items: [],
      })
    }
    const end = gateY - 0.3
    stone(turn, (wallY + end) / 2, 0.9, end - wallY)
    let start = turn
    // 門脇のほかに、家と家の間を抜ける二本の路地に幅1.3 mの切れ目。
    for (const next of [...gaps, edge]) {
      const stop = next === edge ? edge : next - 0.65
      const count = Math.ceil((stop - start) / 6)
      const w = (stop - start) / count
      for (let i = 0; i < count; i++) stone(start + (i + 0.5) * w, wallY, w, 0.9)
      start = next + 0.65
    }
  }
  // 門楼裏の曲がり角に伏せた元衛兵。人数と装備、他の群れの抽選は変えない。
  const guard = g.actors.find((a) => a.id === 'B-dead21')!
  const house = g.houses.find((h) => h.id === 'B-h0')!
  const chance = worldRoll(seed, {
    version: rampartVersion,
    regionId: 'B',
    placeId: house.id,
    purpose: 'guard',
    index: 0,
  })
  const ambush = at(
    house.x - (chance < (house.history === 'raid' ? 0.75 : 0.25) ? 3 : 0),
    wallY - 1.4,
  )
  Object.assign(guard, ambush, { home: pos(ambush), angle: Math.PI })
}

// 隣り合う部材の実間隔を調べる。正面の一点だけで判定すると、端や角から
// 抜ける隙間を拾えない。開門後の荷車道は checkPassages で再検査する。
export function checkRampart(g: Land) {
  const entrance = at(town.x, gateY)
  const gate = nearby(g, entrance, 0).find((b) => b.kind === 'door' && b.name === '城門')
  if (!gate?.hp || !gate.barred || gate.open || gate.w !== 2.6)
    throw new InvalidLayout('城門の開口が不正')
  for (const side of sides) {
    const x = (offset: number) => town.x + side * offset
    // 門が閉じていたら10 m後退して左右に切り返す。門前の水場にも車輪を取られない。
    for (let offset = 0; offset <= 11; offset += 0.5) {
      const y = gateY + 10
      if (blocked(g, at(x(offset), y), cartRadius) || blocked(g, at(x(offset), y + 1.25)))
        throw new InvalidLayout('門前の荷車の切り返し')
    }
    const wing = nearby(g, at(x(4), gateY), 0).find((b) => b.kind === 'stone')
    const rubble = nearby(g, at(x(turn), gateY), 0).find((b) => b.kind === 'stone')
    const wall = g.props
      .filter((p) => p.id.startsWith('B-rampart-' + side + '-'))
      .toSorted((a, b) => (a.x - b.x) * side)
    let last: Prop = gate
    for (const b of [wing, rubble, ...wall]) {
      if (!b?.hp || b.kind !== 'stone') throw new InvalidLayout('城壁の欠落')
      const dx = Math.max(0, Math.abs(b.x - last.x) - (last.w + b.w) / 2)
      const dy = Math.max(0, Math.abs(b.y - last.y) - (last.h + b.h) / 2)
      if (Math.hypot(dx, dy) >= 2 * cartRadius) throw new InvalidLayout('城壁に荷車が通る隙間')
      last = b
    }
    if (gap(at(x(edge), wallY), last) > 0.01) throw new InvalidLayout('城壁の端が短い')
    for (const lane of [7.8, ...gaps]) {
      const y = lane === 7.8 ? gateY : wallY
      path(g, '城壁の歩行路', [at(x(lane), y - 1.5), at(x(lane), y + 1.5)])
      if (!blocked(g, at(x(lane), y), cartRadius)) throw new InvalidLayout('城壁の歩行路が広すぎる')
    }
  }
}
