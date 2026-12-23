import assert from 'node:assert/strict'
import { type Game, type Land, type Prop, distance } from '../src/game/model'
import { start } from './journey'
import { choices, reach } from '../src/ui/interact'
import { move, blocked } from '../src/world/space'
import { beside, plan } from './stroll'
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

// 全域で街道の交点から実際の歩行衝突に従い、井戸と再生資源へ往復する。
export function checkOrchards(land: Land, seed: number) {
  const g = start(land, seed, '従士')
  const p = g.player
  // 1,000シードでは井戸など156点と、林の倒木・クプファー鉱山の廃材に実際に立てて、そこから対象を選択できるかも調べる。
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
    const visit = (b: Prop) => {
      for (const to of plan(g, p, beside(g, b, p))) {
        // 角では片方の軸だけが止まる。実際の操作と同じく、目標へ向け直して進む。
        for (let i = 0; i < 4 && distance(p, to) > 0.001; i++) move(g, p, to.x - p.x, to.y - p.y)
        assert(distance(p, to) < 0.001, region + 'の採集路 ' + b.id + 'に着けない')
      }
    }
    const well = g.props.find((b) => b.id === region + '-town-0')!
    visit(well)
    assert(well.kind === 'well' && reach(g).includes(well), region + 'の井戸が使えない')
    const drink = (source: Prop) => {
      p.water = 65
      options(g, source)
        .find((o) => o.name.includes('その場で水を飲む'))!
        .start()
      assert(p.water > 65)
    }
    drink(well)
    const near = (kind: Prop['kind']) =>
      g.props
        .filter((b) => b.kind === kind && b.id.startsWith(region + '-town-'))
        .toSorted((a, b) => distance(a, home) - distance(b, home))[0]!
    for (const kind of ['branch', 'rock'] as const) {
      const b = near(kind)
      visit(b)
      pick(g, kind, b)
    }
    // 井戸に続いて湧水からも飲む。
    const spring = g.props.find((b) => b.id === region + '-town-1')!
    visit(spring)
    assert(reach(g).includes(spring) && spring.name === '湧水', region + 'の湧水に届かない')
    drink(spring)
    const tree = near('apple')
    visit(tree)
    pick(g, 'apple', tree)
    assert(plan(g, p, home).length, region + 'の交点へ戻れない')
  }
}
