import design from '../../data/design.json'
import { type Game, type Pos, type Player, distance } from '../game/model'
import { raycast } from '../game/airspace'
import type { Paint } from './paint'
import { relative } from './pixels'
import { sinB, type projection } from './projection'

type View = ReturnType<typeof projection>
type Point = { x: number; y: number }
type Target = Pos & { z?: number }
const ranged = design.weapons.filter((w) => w.kind === 'ranged')
export function missile(p: Player) {
  const id = p.items.find((i) => i.slot === 'hand')?.item
  return ranged.find((w) => w.id === id)
}

// 先読みは画面中央からの入力だけで決める。選んだ胴の高さや前フレームの
// カメラ位置を使うと、空中と床の切替で視点が往復してしまう。
export function lookAhead(pr: View, cursor: Point | null) {
  if (!cursor) return { x: 0, y: 0 }
  const v = pr.unproject(cursor.x - 320, cursor.y - 180, 0)
  const factor = Math.min(2 / 3, 10 / Math.max(0.1, Math.hypot(v.x, v.y)))
  return { x: v.x * factor, y: v.y * factor }
}

// 07C。同じ平行視線上では、胴を通る水平面が高いほど手前にある。
// 胴の中心への自動補正をせず、射撃と同じ線分で射手からの遮蔽を調べる。
export function pick(
  g: Game,
  pr: View,
  cx: number,
  cy: number,
  cursor: Point,
  air: boolean,
): Target {
  const p = g.player
  const center = pr.project(cx, cy, 0)
  const sx = relative(cursor.x, center.x, 320),
    sy = relative(cursor.y, center.y, 180)
  function plane(z: number) {
    const v = pr.unproject(sx, sy, z)
    return { x: v.x + cx, y: v.y + cy, floor: p.floor }
  }
  let target: Target = plane(0)
  if (!air) return target
  for (const a of g.actors) {
    if (!a.z || a.hp <= 0 || a.floor !== p.floor || a.z + 1 <= (target.z ?? 0)) continue
    const z = a.z + 1,
      at = plane(z)
    if (distance(a, at) > (a.name === 'ワイバーン' ? 1 : 0.5)) continue
    if (raycast(g, p, at, 1, z) <= 1) continue
    target = { ...at, z }
  }
  return target
}

export function sight(p: Paint, g: Game, aim: Target) {
  const shooter = g.player
  const w = missile(shooter)
  if (!w) return
  const dz = (aim.z ?? 1) - 1
  const run = distance(shooter, aim),
    length = Math.hypot(run, dz)
  if (!length || !Number.isFinite(length)) return
  const reach = Math.min(w.rangeM, length)
  const dx = (Math.cos(shooter.angle) * run) / length,
    dy = (Math.sin(shooter.angle) * run) / length,
    slope = dz / length
  const end = { x: shooter.x + dx * reach, y: shooter.y + dy * reach, floor: shooter.floor }
  const hit = raycast(g, shooter, end, 1, 1 + slope * reach)
  const stop = reach * Math.min(1, hit)
  for (let d = 0.55; d < stop; d += 0.53) {
    const x = shooter.x + dx * d,
      y = shooter.y + dy * d
    if (aim.z) p.box(x, y, 1 + slope * d - 0.05, 0.105, 0.105, 0.105, 0xffecc2)
    else p.ground(x, y, 0.153, 0.124, 0.124, 0xfce3a4)
  }
  if (aim.z || hit <= 1) {
    // 照準だけを投影位置を保ったまま手前へ。胴や壁の中に埋めない。
    const offset = 2
    const x = shooter.x + dx * stop + p.sin * offset,
      y = shooter.y + dy * stop + p.cos * offset,
      z = 1 + slope * stop + (offset * sinB) / Math.sqrt(1 - sinB * sinB)
    const color = hit <= 1 || reach < length ? 0xff8255 : 0xffea9d
    for (const side of [-1, 1]) {
      p.rod(x, y, z + side * 0.23, 0, 0, side * 0.23, 0.085, color)
      p.rod(
        x + side * 0.23 * p.cos,
        y - side * 0.23 * p.sin,
        z,
        side * 0.23 * p.cos,
        -side * 0.23 * p.sin,
        0,
        0.085,
        color,
      )
    }
  }
}
