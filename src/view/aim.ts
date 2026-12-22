import { altitude, height, rise } from '../world/elevation'
import { terrainVersion } from '../world/version'
import { surface } from './surfaces'
import design from '../../data/design.json'
import { type Game, type Pos, type Player, distance } from '../game/model'
import { raycast } from '../game/airspace'
import type { Paint } from './paint'
import { relative } from './pixels'
import { mat } from './palette'
import { cosB, sinB, type projection } from './projection'

type View = ReturnType<typeof projection>
type Point = { x: number; y: number }
type Target = Pos & { z?: number }
const ranged = design.weapons.filter((w) => w.kind === 'ranged')
export function missile(p: Player) {
  const id = p.items.find((i) => i.slot === 'hand' && i.wear !== 0)?.item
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
  mode: 'surface' | 'floor' | 'air',
): Target {
  const p = g.player
  const hills = !p.floor && g.generatorVersion >= terrainVersion
  const base = hills ? height(cx, cy) : 0
  const center = pr.project(cx, cy, base)
  const sx = relative(cursor.x, center.x, 320),
    sy = relative(cursor.y, center.y, 180)
  function plane(z: number) {
    let v = pr.unproject(sx, sy, z)
    // 地表の最大勾配は視線より緩い。最初の平面と同じ画素を保ち、標高差だけ更新する。
    if (hills)
      for (let i = 0; i < 55; i++) {
        const q = pr.unproject(sx, sy, z + height(cx + v.x, cy + v.y) - base)
        if (Math.abs(q.x - v.x) + Math.abs(q.y - v.y) < 1e-10) break
        v = q
      }
    return { x: v.x + cx, y: v.y + cy, floor: p.floor }
  }
  let target: Target = plane(0)
  if (mode === 'surface') return surface(g, pr, target)
  if (mode === 'floor') return target
  const weapon = missile(p)
  if (!weapon) return target
  let nearest = altitude(g, target)
  for (const a of g.actors) {
    if (!a.z || a.hp <= 0 || a.floor !== p.floor) continue
    const level = a.z + 1 + altitude(g, a)
    if (level <= nearest) continue
    // 胴の水平面は標的の足元を基準にする。照準点の真下は別の高さでもよい。
    const v = pr.unproject(sx, sy, level - base)
    const at = { x: cx + v.x, y: cy + v.y, floor: p.floor }
    const z = level - altitude(g, at)
    if (distance(a, at) > (a.name === 'ワイバーン' ? 1 : 0.5)) continue
    // 射手の手元からカーソルが通る胴の点まで。投影の往復誤差だけ許す。
    if (Math.hypot(distance(p, at), z - 1 + rise(g, p, at)) > weapon.rangeM + 1e-9) continue
    if (raycast(g, p, at, 1, z) <= 1) continue
    nearest = level
    target = { ...at, z }
  }
  return target
}

export function sight(p: Paint, g: Game, aim: Target) {
  const shooter = g.player
  const weapon = missile(shooter)
  if (!weapon) return
  const dz = (aim.z ?? 1) - 1 + rise(g, shooter, aim)
  const run = distance(shooter, aim),
    length = Math.hypot(run, dz)
  if (!length || !Number.isFinite(length)) return
  const reach = Math.min(weapon.rangeM, length)
  const dx = (Math.cos(shooter.angle) * run) / length,
    dy = (Math.sin(shooter.angle) * run) / length,
    slope = dz / length
  const end = { x: shooter.x + dx * reach, y: shooter.y + dy * reach, floor: shooter.floor }
  const hit = raycast(g, shooter, end, 1, 1 + slope * reach - rise(g, shooter, end))
  const stop = reach * Math.min(1, hit)
  // 草や暗い床と重なっても読めるように、内部1pxの影を置く。手前の壁では隠れる。
  const level = altitude(g, shooter)
  const u = 1 / p.k,
    v = u / cosB
  const ink = 0x32231c
  for (let d = 0.55; d < stop; d += 0.53) {
    const x = shooter.x + dx * d,
      y = shooter.y + dy * d,
      z = aim.z ? 1 + slope * d + level - altitude(g, { x, y, floor: shooter.floor }) : 0.153
    p.sprite(x, y, z - 2 * v, 2 * u, v, ink, mat.warning)
    p.sprite(x, y, z - v, 2 * u, 2 * v, 0xffecb9, mat.warning)
  }
  if (aim.z || hit <= 1) {
    // 照準だけを投影位置を保ったまま手前へ。胴や壁の中に埋めない。
    const color = hit <= 1 || reach + 1e-9 < length ? 0xff8255 : 0xffea9d
    for (const edge of [1, 0]) {
      // 縁取りと線を同じ深度で重ねると角度によって片方が欠ける。
      const offset = 2 - edge * 0.125
      const x = shooter.x + dx * stop + p.sin * offset,
        y = shooter.y + dy * stop + p.cos * offset,
        z =
          1 +
          slope * stop +
          (offset * sinB) / cosB +
          level -
          altitude(g, { x, y, floor: shooter.floor })
      for (const side of [-1, 1]) {
        const w = 1 + 2 * edge,
          h = 4 + 2 * edge
        const tint = edge ? ink : color
        p.sprite(x, y, z + (side * 3.5 - h / 2) * v, w * u, h * v, tint, mat.warning)
        p.sprite(
          x + side * 3.5 * p.cos * u,
          y - side * 3.5 * p.sin * u,
          z - (w / 2) * v,
          h * u,
          w * v,
          tint,
          mat.warning,
        )
      }
    }
  }
}
