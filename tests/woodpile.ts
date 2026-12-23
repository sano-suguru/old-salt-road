import { distance, type Game, type Pos } from '../src/game/model'
import { step } from '../src/game/simulation'
import { transfer } from '../src/game/items'
import { choices, reach } from '../src/ui/interact'
import { parse } from '../src/save/check'
import { depthOf, lotPoint, streetPoint } from '../src/world/frontage'
import { beside, plan } from './stroll'

// 開始地点から通りを歩いて着く農家。手の届く相手と操作一覧だけを使う。
export const farm = 'D-h19'
function controls(g: Game) {
  const h = g.houses.find((b) => b.id === farm)!
  const p = g.player
  const pause = (aim: Pos) =>
    step(g, { x: 0, y: 0, aim, run: false, attack: false, push: false, guard: false })
  const walk = (goal: Pos) => {
    for (const aim of plan(g, p, goal)) {
      const end = g.tick + 480
      while (distance(p, aim) > 0.06) {
        if (g.tick >= end || p.hp <= 0)
          throw Error('立往生 ' + [aim.x, aim.y, p.x, p.y, p.hp, g.notice])
        step(g, {
          x: aim.x - p.x,
          y: aim.y - p.y,
          aim,
          run: false,
          attack: false,
          push: false,
          guard: false,
        })
      }
    }
  }
  const part = (name: string) =>
    g.props.find((b) => b.id === farm + '-fuel' && b.name === name) ??
    g.props.find((b) => b.house === farm && b.name === name)!
  function use(name: string, what: string) {
    const near = reach(g)
    const b = part(name)
    if (!near.includes(b)) throw Error('届かない ' + name + ' ' + near.map((entry) => entry.id))
    const opts = choices(g, b, () => {})
    const o = opts.find((a) => a.name.includes(what))
    if (!o) throw Error(what + ' がない ' + opts.map((a) => a.name))
    o.start()
    // 戸が開ききるまで待つ。
    if (b.kind === 'door') for (let i = 0; i < 30; i++) pause(b)
    return b
  }
  // 裏木戸を出てから、薪置きの前へ寄る。
  const yard = () => {
    const back = -depthOf(h) / 2 - 1.5
    walk(lotPoint(h, 0, back))
    walk(lotPoint(h, -2.5, back))
  }
  return { h, walk, use, yard, pause, part }
}

export function visitYard(g: Game) {
  const { h, walk, use, yard, pause, part } = controls(g)
  const half = depthOf(h) / 2
  walk(streetPoint(h))
  walk(lotPoint(h, 0, half + 0.9))
  use('板戸', '戸を開ける')
  walk(lotPoint(h, 0, 1 - half))
  use('裏木戸', '横木を抜く')
  use('裏木戸', '戸を開ける')
  yard()
  pause(part('薪置き'))
}

export function carryFuel(game: Game, record: (label: string, g: Game) => void) {
  visitYard(game)
  record('yard', game)
  const stock = controls(game).use('薪置き', '中身を見る')
  transfer(game, stock.items[0]!.id, stock, 1)
  record('half', game)
  transfer(game, stock.items[0]!.id, stock)
  record('empty', game)
  transfer(game, game.player.items.find((s) => s.item === 'wood')!.id, stock, 1)
  const g = parse(JSON.stringify(game))
  const { h, walk, use, pause, part } = controls(g)
  use('薪置き', '中身を見る')
  record('return', g)
  const hearth = part('炉')
  walk(lotPoint(h, 0, -depthOf(h) / 2 - 1.5))
  walk(lotPoint(h, 0, 1 - depthOf(h) / 2))
  walk(beside(g, hearth, g.player))
  use('炉', '炉に火を起こす')
  for (let i = 0; i < 120; i++) pause(hearth)
  record('fire', g)
  return g
}
