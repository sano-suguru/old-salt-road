import { barrier, intercept, nearby, solid } from '../world/space'
import { between, contact, entry } from './airspace'
import { distance, type Actor, type Game, type Player, type Pos, type Prop } from './model'
import { forward, within } from './strikes'

export const eligible = (a: Actor) => a.hp > 0 && a.name !== 'マティスの馬' && a.name !== '鬼火'
export const radius = (a: Actor) =>
  a.name === '首のない軍馬' ? 0.6 : a.name === '納骨堂の巨人' ? 0.8 : 0.3
type Target = Actor | Player

// 跳躍と突進の一歩を、飛行と共通の線分で調べる。時刻が等しいときは
// 障害物を先に止め、同種同士なら保存上の固定IDで接触を選ぶ。
export function collision(g: Game, a: Actor, next: Pos, targets: Target[]) {
  const r = radius(a)
  let time = Infinity,
    obstacle: Prop | undefined,
    body: Target | undefined
  for (const part of nearby(g, between(a, next, 0.5), r + distance(a, next) / 2 + 1e-8)) {
    if (!solid(part, 'walk') && !(part.kind === 'cart' && part.hp && a.name === '首のない軍馬'))
      continue
    const t = entry(a, next, part, r)
    if (t === Infinity || t > time || (t === time && obstacle && obstacle.id < part.id)) continue
    time = t
    obstacle = part
  }
  for (const b of targets) {
    if (a === b || b.hp <= 0 || ('name' in b && (!eligible(b) || b.z))) continue
    const t = contact(a, next, b, r + ('name' in b ? radius(b) : 0.3))
    if (t === Infinity || t > time || (t === time && (!body || body.id < b.id))) continue
    if (barrier(g, between(a, next, t), b)) continue
    time = t
    obstacle = undefined
    body = b
  }
  return { time, obstacle, body }
}

// 予備後に閉じた戸と、標的が退いた後にも残る柱。部材の中心が扇形外でも
// 近い面、角、弧の両端から接触を調べる。別の壁に隠れた部分は打たない。
export function swingContact(g: Game, a: Actor, b: Prop, reach: number, arc: number) {
  const minX = b.x - b.w / 2,
    maxX = b.x + b.w / 2,
    minY = b.y - b.h / 2,
    maxY = b.y + b.h / 2
  let first = Infinity
  const test = (p: Pos) => {
    const d = distance(a, p)
    if (d >= first || d > reach + 1e-8 || !within(a, p, a.angle, arc)) return
    const front = barrier(g, a, p)
    if (!front || front === b) first = d
  }
  test({
    x: Math.max(minX, Math.min(maxX, a.x)),
    y: Math.max(minY, Math.min(maxY, a.y)),
    floor: a.floor,
  })
  for (const x of [minX, maxX]) for (const y of [minY, maxY]) test({ x, y, floor: a.floor })
  for (const offset of [-1, 0, 1]) {
    const end = forward(a, a.angle + (offset * arc * Math.PI) / 360, reach)
    const t = intercept(a, end, b)
    if (t !== Infinity) test(between(a, end, t))
  }
  return first
}
