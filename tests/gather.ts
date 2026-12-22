import assert from 'node:assert/strict'
import { type Game, type Land, type Prop, distance } from '../src/game/model'
import { start } from '../src/game/simulation'
import { choices, reach } from '../src/ui/interact'
import { move, blocked } from '../src/world/space'
import { centre } from '../src/world/terrain'

const yields = {
  branch: ['branch', '枝', 12],
  rock: ['stone', '石', 12],
  apple: ['apple', 'リンゴ', 24],
} as const

type Crop = keyof typeof yields
const options = (g: Game, b: Prop) => choices(g, b, () => assert.fail('採集時に収納を開いた'))

// 調べるキーと同じ一覧から採る。地図は全職で共有するため未収穫に戻す。
export function pick(g: Game, kind: Crop, source?: Prop) {
  const [item, label, hours] = yields[kind]
  const target = reach(g).find(
    (t): t is Prop => 'kind' in t && t.kind === kind && (!source || source === t),
  )
  assert(target, '手が届かない ' + label)
  assert.equal(target.ready, undefined)
  const action = options(g, target).find((o) => o.name === label + 'を採る')
  assert(action, label + 'を採れない')
  action.start()
  assert.equal(g.player.items.find((s) => s.item === item)?.count, 1, g.notice)
  assert.equal(target.ready, g.time + hours * 3600)
  delete target.ready
}

// 09A。全域で街道の交点から実際の歩行衝突に従い、井戸と再生資源へ往復する。
// 最短距離は測らず、砦の外壁は門西の切れ目、葦原の運河は東端から迂回する。
export function checkOrchards(land: Land, seed: number) {
  const g = start(land, seed, '従士')
  const p = g.player
  // 1,000シードでは井戸など156点と、林の倒木・銅山の廃材に実際に立てて、そこから対象を選択できるかも調べる。
  // 各集落での往復とは分け、ここではその場所までの歩行距離を主張しない。
  const steps = [
    [1.25, 0],
    [-1.25, 0],
    [0, 1.25],
    [0, -1.25],
  ] as const
  let points = 0
  const yards: string[] = []
  for (const b of g.props) {
    // 運河の流木も log だが、採集先は製材所裏の倒木だけ。
    const yard = b.kind === 'scrap' || (b.kind === 'log' && b.name === '倒木')
    if (!(yard || b.kind in yields || b.kind === 'well') || !b.id.includes('-town-')) continue
    if (yard) yards.push(b.kind)
    else points++
    const accessible = steps.some(([dx, dy]) => {
      Object.assign(p, { x: b.x + dx, y: b.y + dy, floor: 0 })
      return !blocked(g, p) && reach(g).includes(b)
    })
    assert(accessible, '採集の足場がない ' + b.id)
  }
  assert.equal(points, 6 * 26)
  assert.deepEqual(yards.toSorted(), ['log', 'scrap'])
  for (const region of 'ABCDEF') {
    const home = centre(region)
    Object.assign(p, home)
    p.items = p.items.filter((s) => s.slot === 'bag')
    function go(x: number, y: number) {
      const to = { x: home.x + x, y: home.y + y, floor: 0 }
      move(g, p, to.x - p.x, to.y - p.y)
      assert(
        distance(p, to) < 0.001,
        region +
          'の採集路 ' +
          x +
          ',' +
          y +
          'に着けない ' +
          (p.x - home.x).toFixed(2) +
          ',' +
          (p.y - home.y).toFixed(2),
      )
    }
    go(-2.5, -1)
    const well = reach(g).find((t): t is Prop => 'kind' in t && t.kind === 'well')
    assert(well, region + 'の井戸が使えない')
    p.water = 65
    options(g, well)
      .find((o) => o.name.includes('その場で水を飲む'))!
      .start()
    assert(p.water > 65)
    go(-4, 3)
    pick(g, 'branch')
    go(4, 3)
    pick(g, 'rock')
    go(0, 3)
    // 井戸に続いて湧水からも飲む。井戸と異なる六つの帰路を確かめる。
    const spring = g.props.find((b) => b.id === region + '-town-1')!
    const x = spring.x - home.x
    const y = spring.y - home.y
    const path: [number, number][] = []
    if (region === 'B') path.push([0, 16], [-7.8, 16], [-7.8, 21], [0, 21])
    if (region === 'D') path.push([3, 3])
    const road = region === 'D' ? 3 : 0
    if (region === 'F') path.push([0, 32], [x - 1.5, 32])
    else path.push([road, y])
    for (const at of path) go(...at)
    go(x - Math.sign(x) * 1.5, y)
    assert(reach(g).includes(spring) && spring.name === '湧水', region + 'の湧水に届かない')
    p.water = 65
    options(g, spring)
      .find((o) => o.name.includes('その場で水を飲む'))!
      .start()
    assert(p.water > 65)
    for (const at of path.toReversed()) go(...at)
    go(0, 3)
    path.length = 0
    if (region === 'B') path.push([0, 16], [-7.8, 16], [-7.8, 21], [0, 21])
    if (region === 'F') path.push([0, 32], [32, 32], [32, 55], [0, 55])
    if (region === 'D') path.push([3, 3], [3, 72], [0, 72])
    const tree = g.props.find((b) => b.id === region + '-town-' + (region === 'D' ? 9 : 3))!
    const tx = tree.x - home.x,
      ty = tree.y - home.y
    path.push([0, ty], [tx - Math.sign(tx) * 1.4, ty])
    for (const at of path) go(...at)
    pick(g, 'apple', tree)
    path.pop()
    for (const at of path.toReversed()) go(...at)
    go(0, 3)
    go(0, 0)
  }
}
