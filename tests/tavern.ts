import type { Game } from '../src/game/model'
import { transfer } from '../src/game/items'
import { at } from '../src/world/terrain'
import { parse } from '../src/save/check'
import { hands, type Capture } from './hands'

export function openTavern(g: Game, show?: Capture) {
  const p = g.player
  const { walk, act, defend, fail } = hands(g)
  Object.assign(p, at(1536, 1566))
  show?.(g, 'street', 210, 24)
  show?.(g, 'west', 120, 16)
  g.weather = '雨'
  walk(1536, 1567.5)
  act('板戸', '開ける')
  defend(330, true)
  walk(1536, 1574.5)
  act('裏木戸', '横木を抜く')
  act('裏木戸', '開ける')
  walk(1536, 1570.5)
  show?.(g, 'entry', 30, 24)
  act('・酒場', '通り抜ける')
  walk(1545, 1598)
  walk(1541, 1598)
  defend(510, true)
  p.crouch = true
  walk(1553, 1598)
  show?.(g, 'bar', 210, 24)
  const bar = act('地下倉の横木', '横木を抜く')
  if (!bar.open) fail('横木')
  p.crouch = false
  defend(510, true)
  walk(1559, 1598)
  defend(330)
  walk(1559, 1595.3)
  const keg = act('荷樽', '中身を見る')
  const cargo = keg.items.find((s) => s.item === 'grain')!
  transfer(g, cargo.id, keg)
  walk(1559, 1598)
  walk(1561, 1598)
  act('荷揚げ口から地上へ', '通り抜ける')
  walk(1553.5, 1613.34)
  const boat = act('川舟', '中身を見る')
  transfer(g, cargo.id, boat)
  if (!boat.items.some((s) => s.id === cargo.id)) fail('舟に積めない')
  return JSON.stringify(g)
}
export function carry(run: string, under: boolean, show?: Capture) {
  const g = parse(run)
  const { walk, act, fail } = hands(g)
  const p = g.player
  const boat = act('川舟', '中身を見る')
  const cargo = boat.items.find((s) => s.item === 'grain')!
  transfer(g, cargo.id, boat)
  const start = g.tick,
    wet = p.wet
  show?.(g, 'boat', 30, 24)
  show?.(g, 'quay', 210, 16, true)
  walk(1550, 1611)
  if (under) {
    act('・運河の荷揚げ口', '通り抜ける')
    walk(1550, 1598)
    show?.(g, 'cellar', 30, 16)
    walk(1539, 1598)
    act('酒場から地上へ', '通り抜ける')
  } else {
    walk(1546, 1594)
    walk(1536, 1576.5)
  }
  walk(1536, 1573.4)
  const box = act('木箱', '中身を見る')
  transfer(g, cargo.id, box)
  if (!box.items.some((s) => s.id === cargo.id)) fail('預けられない')
  const ticks = g.tick - start,
    soaked = p.wet - wet
  show?.(g, 'inside', 210, 24)
  walk(1536, 1579)
  show?.(g, 'rear', 30, 16)
  show?.(g, 'shore', 300, 12, true)
  return { g, ticks, wet: soaked, id: cargo.id }
}
