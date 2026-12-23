import { falling } from './falling'
import { lowered } from './cut'
import { clearAir } from './air'
import { ticksPerHour } from '../game/sky'
import { nearby } from '../world/space'
import type { Game, House, Prop, Stain } from '../game/model'
import { contacts, type Contact } from '../game/contacts'
import { onSurface } from '../game/pins'
import { water } from '../world/terrain'
import { mat, noise } from './palette'
import { inFrame } from './rainfall'
import { muddy } from '../world/rain'
import { type Camera, type Paint } from './paint'
import { limit } from './pixels'

const faces = new WeakMap<Stain, Prop>()
function surface(g: Game, s: Stain, id: string) {
  const known = faces.get(s)
  if (known) return known
  const face = nearby(g, s, 3).find((b) => b.id === id)
  if (face) faces.set(s, face)
  return face
}
// 塗れた朱から、一時間ほどで錆色に、半日で黒ずんだ染みに変わる。
export function dried(hours: number, fresh: number, stale: number) {
  const t = Math.min(1, hours / 2) * 0.75 + Math.min(1, hours / 12) * 0.25
  let out = 0
  for (const shift of [16, 8, 0]) {
    const a = (fresh >> shift) & 255,
      b = (stale >> shift) & 255
    out |= Math.round(a + (b - a) * t) << shift
  }
  return out
}
function stain(
  p: Paint,
  g: Game,
  s: Stain,
  age: number,
  cut?: ReadonlySet<string>,
  homes?: House[],
) {
  const hours = (age * 30) / ticksPerHour
  if (s.wall) {
    const { id, u, v, side, z: from, travel } = s.wall
    const face = surface(g, s, id)
    if (!face?.hp || age * 4 < travel) return false
    if (
      cut?.has(face.id) ||
      (cut?.has(face.house ?? face.id) &&
        lowered(
          p,
          face,
          homes?.find((h) => h.id === face.house),
          true,
        ))
    )
      return false
    if (face.kind === 'stone' && !face.house && face.name !== '石壁' && from > 0.65) return false
    const at = onSurface(face, u, v)
    const a = at.turn + (face.w < face.h ? -Math.PI / 2 : 0)
    const dx = Math.cos(a),
      dy = Math.sin(a)
    // 戸の桟の手前で、血の筋を木目に沿わせる。視点が裏に回ると戸板に隠れる。
    const x = at.x - 0.04 * dy * side,
      y = at.y + 0.04 * dx * side
    const z = from - 0.14 * travel
    const rim = dried(hours, 0x451d1a, 0x241512),
      core = dried(hours, 0x8e2c20, 0x3a201a)
    for (let i = -1; i <= 1; i++) {
      const h = 0.09 + noise(s.tick, 9 + i) * 0.24
      p.box(x + dx * i * 0.076, y + dy * i * 0.076, z - h, 0.08, 0.009, h + 0.05, rim, 0, a)
      p.box(
        x + dx * i * 0.076 - 0.01 * dy * side,
        y + dy * i * 0.076 + 0.01 * dx * side,
        z - h + 0.05,
        0.067,
        0.009,
        h,
        core,
        0,
        a,
      )
    }
    return true
  }
  const { x, y, angle } = s
  const r = noise(s.tick, 5)
  if (s.drop) {
    const c = dried(hours, 0x7a2219, 0x35201b)
    p.ground(x, y, 0.091, 0.13 + r * 0.09, 0.11 + r * 0.07, c, mat.leaf, angle)
    p.ground(x + (r - 0.5) * 0.5, y + (noise(s.tick, 6) - 0.5) * 0.5, 0.091, 0.07, 0.06, c)
    return true
  }
  if (age < 0.4) return false
  const dx = Math.cos(angle),
    dy = Math.sin(angle)
  p.ground(x, y, 0.091, 0.52, 0.36, dried(hours, 0x471f1c, 0x261815), mat.leaf, angle)
  p.ground(x, y, 0.093, 0.38, 0.22, dried(hours, 0x842e23, 0x3b221c), mat.leaf, angle)
  p.ground(
    x + dx * 0.23 - dy * 0.13,
    y + dy * 0.23 + dx * 0.13,
    0.091,
    0.16,
    0.13,
    dried(hours, 0x65201c, 0x2f1c18),
  )
  return true
}

function visible(p: Paint, g: Game, c: Camera, h: Contact) {
  return (
    h.floor === g.player.floor &&
    (h.material !== 'blood' || c.blood !== false) &&
    inFrame(p, c, h.x, h.y, h.z)
  )
}
export function fragments(
  p: Paint,
  g: Game,
  c: Camera,
  cut?: ReadonlySet<string>,
  homes?: House[],
  surfaces?: Prop[],
) {
  const budget = limit[c.low || (c.level ?? 0) > 0 ? 'low' : 'normal']
  let marks = 0,
    debris = 0
  if (surfaces)
    for (const roof of surfaces) {
      if (
        !roof.falls ||
        !roof.hp ||
        roof.kind !== 'roof' ||
        roof.floor !== g.player.floor ||
        !inFrame(p, c, roof.x, roof.y, 1)
      )
        continue
      debris += falling(p, roof, (g.tick + c.alpha - roof.falls) / 30, budget.debris - debris)
    }
  const blood = c.blood === false ? [] : (g.blood ?? [])
  for (let i = blood.length - 1; i >= 0 && marks < budget.marks; i--) {
    const s = blood[i]!
    if (s.floor !== g.player.floor || !inFrame(p, c, s.x, s.y, s.wall?.z ?? 0)) continue
    if (stain(p, g, s, (g.tick - s.tick + c.alpha) / 30, cut, homes)) marks++
  }
  const hits = contacts(g)
  for (let i = hits.length - 1; i >= 0; i--) {
    const h = hits[i]!
    const age = (g.tick - h.tick + c.alpha) / 30
    if (age > 24) break
    if (!visible(p, g, c, h)) continue
    if (h.roof) {
      debris += falling(p, h.roof, age, budget.debris - debris)
      continue
    }
    const wood = h.material === 'wood'
    if (age > 0.75 || (!wood && h.material !== 'stone')) continue
    for (let j = 0; j < 8 && debris < budget.debris; j++) {
      const r = noise(h.tick, j)
      const a = h.angle + (noise(j + 18, h.tick) - 0.5) * 2.9
      const travel = 0.085 + age * (1.2 + 2.3 * r)
      const dx = Math.cos(a),
        dy = Math.sin(a)
      const x = h.x + dx * travel,
        y = h.y + dy * travel
      const z = h.z + age * (4.5 * r - 0.35) - age * age * 7
      if (z < 0.08) continue
      if (wood)
        p.rod(
          x,
          y,
          z,
          0.21 * dx,
          0.21 * dy,
          0.18 * Math.sin(j + age * 19),
          1.45 / p.k,
          j % 2 ? 0xffcf83 : 0xae652e,
        )
      else
        p.box(x, y, z, 0.093 + 0.093 * r, 0.12, 0.136, j % 2 ? 0xcebc9b : 0x706e6b, 0, a + age * 6)
      debris++
    }
  }
  return marks
}

// 一つの接触から同じ位相を再現する。画面更新が多くても発生数を増やさない。
export function spray(p: Paint, g: Game, c: Camera, cap: number) {
  const hits = contacts(g)
  let count = 0
  for (let i = hits.length - 1; i >= 0 && count < cap; i--) {
    const h = hits[i]!
    const age = (g.tick - h.tick + c.alpha) / 30
    if (age > 0.75) break
    if (!visible(p, g, c, h)) continue
    if (h.material === 'wood') continue
    if (h.material === 'smoke') {
      // 火種が消えた地点から6コマ。消火後には光も火の粉も付けない。
      const frame = Math.floor(age * 8)
      for (let j = 0; j < 4 && count < cap; j++) {
        const t = frame - j * 0.67
        if (t < 0 || t >= 5) continue
        const x = h.x + t * 0.071 + Math.sin(j * 2) * 0.082
        const size = 0.17 + 0.068 * t
        if (!clearAir(g, h, x, h.y, h.z + 0.04 + t * 0.148 + size * 0.92)) continue
        p.sprite(
          x,
          h.y,
          h.z + 0.04 + t * 0.148,
          size,
          size * 0.92,
          j % 2 ? 0x817a6d : 0xada28e,
          mat.smoke,
        )
        count++
      }
      continue
    }
    const stone = h.material === 'stone',
      metal = h.material === 'metal'
    if (
      stone &&
      ((g.weather === '雨' && muddy(g, h.x, h.y)) || (!h.floor && water(h.x, h.y, g.template)))
    )
      continue
    if (metal && age > 0.28) continue
    const phase = stone ? Math.floor(age * 8) / 8 : age
    for (let j = 0; j < 9 && count < cap; j++) {
      const r = noise(j, h.tick)
      const a = h.angle + (noise(j + 2, h.tick + 21) - 0.5) * (metal ? 3.24 : 2.63)
      const dx = Math.cos(a),
        dy = Math.sin(a)
      const travel = 0.11 + phase * (stone ? 1.42 : 4.8) * (0.52 + r)
      if (h.material === 'blood' && travel * Math.cos(a - h.angle) >= h.travel) continue
      const x = h.x + dx * travel,
        y = h.y + dy * travel
      const z = stone
        ? 0.15 + phase * (0.39 + r * 0.63)
        : h.z + phase * (3.1 * r - 0.78) - phase * phase * 8
      if (z < 0.1) continue
      if (stone) {
        const size = 0.18 + phase * 0.84
        if (!clearAir(g, h, x + 0.48 * phase, y, z + size * 0.79)) continue
        p.sprite(x + 0.48 * phase, y, z, size, size * 0.79, 0xb6a48a, mat.smoke)
      } else if (metal) {
        const length = (0.18 + 0.3 * r) * (1 - age * 3)
        p.rod(
          x,
          y,
          z,
          dx * length,
          dy * length,
          (r - 0.34) * length * 2,
          1.38 / p.k,
          j % 3 === 0 ? 0xfff4b3 : 0xffae49,
          mat.flame,
        )
      } else {
        // 飛ぶ向きへ伸びた、暗い筋。明るさは周りの灯りだけで決まる。
        const length = (0.07 + 0.13 * r) * (1 - age * 0.8)
        p.rod(
          x,
          y,
          z,
          -dx * length,
          -dy * length,
          -(3.1 * r - 0.78 - phase * 16) * length * 0.22,
          (r > 0.7 ? 1.7 : 1) / p.k,
          j % 3 ? 0x3d1210 : 0x571a14,
        )
      }
      count++
    }
  }
  return count
}
