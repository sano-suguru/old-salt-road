import { changed } from '../world/district'
import { gap, nearby } from '../world/space'
import { sound, type Game, type Prop } from './model'

// 開き始めから通れるまで。走り込んで押し開けると早いが、音が遠くまで届く。
export const swingTicks = 26
export const shoveTicks = 9
export const peekWidth = 0.2

export function swinging(g: Game, b: Prop) {
  return g.hinges?.some((h) => h.id === b.id) ?? false
}
// 戸の開き具合。隙間から見える範囲だけに使い、通行と攻撃は開き切るまで遮る。
export function ajar(g: Game, b: Prop) {
  if (b.open) return 1
  const hinge = g.hinges?.find((h) => h.id === b.id)
  if (hinge) return Math.max(0.05, 1 - (hinge.until - g.tick) / hinge.span)
  return g.player.peek === b.id ? peekWidth : 0
}
export function swing(g: Game, b: Prop, shove: boolean) {
  const span = shove ? shoveTicks : swingTicks
  ;(g.hinges ??= []).push({ id: b.id, until: g.tick + span, span })
  sound(g, b, shove ? '戸を突き開ける' : '戸を開ける', shove ? 13 : 6)
}
export function advanceHinges(g: Game) {
  if (!g.hinges?.length) return
  const left = []
  for (const h of g.hinges) {
    if (g.tick < h.until) {
      left.push(h)
      continue
    }
    const b = g.props.find((p) => p.id === h.id)
    if (!b || b.hp <= 0 || b.barred || b.open) continue
    b.open = true
    changed(g, b)
  }
  if (left.length) g.hinges = left
  else delete g.hinges
}
// 中を覗ける開口。板で塞いだ窓と内側から固めた戸は覗けない。
const spyhole = (b: Prop) =>
  (b.kind === 'door' && !b.reinforced) || (b.kind === 'window' && !b.barred)
// 閉じた戸の前でだけ、覗けることを案内する。開いた戸口は正面に立つだけで中が見える。
export const canPeek = (b: Prop) => b.kind === 'door' && b.hp > 0 && !b.open && spyhole(b)
// 戸口や窓に身を寄せ、閉じた戸なら指一本ぶんだけ開けて中を見る。
export function peek(g: Game, wanted: boolean) {
  const p = g.player
  if (!wanted || p.hp <= 0 || p.ride || p.running || p.guard || p.rest) {
    delete p.peek
    return
  }
  const near = nearby(g, p, 1.2).filter(spyhole)
  const door = near.toSorted((a, b) => gap(p, a) - gap(p, b))[0]
  if (!door) {
    delete p.peek
    return
  }
  if (p.peek === door.id) return
  p.peek = door.id
  if (door.kind === 'door' && door.hp > 0 && !door.open) sound(g, door, '戸が軋む', 2)
}
