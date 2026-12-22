import { distance, type Game } from '../src/game/model'
import { step } from '../src/game/simulation'
import { transfer } from '../src/game/items'
import { choices, reach } from '../src/ui/interact'
import { at } from '../src/world/terrain'
import { woodpileVersion } from '../src/world/version'
import { parse } from '../src/save/check'

// 石橋村の作中の道を歩く。引き継ぎ前後とも手の届く相手と操作一覧を使う。
function controls(g: Game) {
  const walk = (x: number, y: number) => {
    const aim = at(x, y),
      p = g.player,
      end = g.tick + 480
    while (distance(p, aim) > 0.06) {
      if (g.tick >= end || p.hp <= 0) throw Error('立往生 ' + [x, y, p.x, p.y, p.hp])
      step(g, { x: x - p.x, y: y - p.y, aim, run: false, attack: false, push: false, guard: false })
    }
  }
  function use(which: string, what: string) {
    const near = reach(g)
    const b = near.find((entry) => entry.id === 'D-h20-' + which)
    if (!b || !('kind' in b)) throw Error('届かない ' + which + ' ' + near.map((entry) => entry.id))
    const opts = choices(g, b, () => {})
    const o = opts.find((a) => a.name.includes(what))
    if (!o) throw Error(what + ' がない ' + opts.map((a) => a.name))
    o.start()
    return b
  }
  return { walk, use }
}

export function visitYard(g: Game) {
  const { walk, use } = controls(g)
  walk(504, 1511)
  walk(504, 1545)
  walk(482, 1545)
  walk(482, 1547.6)
  use('0', '戸を開ける')
  walk(482, 1554.6)
  use('14', '横木を抜く')
  use('14', '戸を開ける')
  walk(482, 1557)
  walk(479.5, 1557)
  step(g, { x: 0, y: 0, aim: at(480, 1556), run: false, attack: false, push: false, guard: false })
}

export function carryFuel(game: Game, record: (label: string, g: Game) => void) {
  visitYard(game)
  record('yard', game)
  if (game.generatorVersion < woodpileVersion) return game
  const stock = controls(game).use('fuel', '中身を見る')
  transfer(game, stock.items[0]!.id, stock, 1)
  record('half', game)
  transfer(game, stock.items[0]!.id, stock)
  record('empty', game)
  transfer(game, game.player.items.find((s) => s.item === 'wood')!.id, stock, 1)
  const g = parse(JSON.stringify(game))
  const { walk, use } = controls(g)
  use('fuel', '中身を見る')
  record('return', g)
  walk(482, 1557)
  walk(482, 1554.4)
  walk(481.5, 1554.4)
  use('31', '炉に火を起こす')
  for (let i = 0; i < 120; i++)
    step(g, {
      x: 0,
      y: 0,
      aim: at(480.25, 1554.6),
      run: false,
      attack: false,
      push: false,
      guard: false,
    })
  record('fire', g)
  return g
}
