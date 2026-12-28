import { clamp, dist, toward } from '../../core/math.ts'
import type { FoeDef } from '../data/foes.ts'
import type { Game } from '../game.ts'
import { harmHero } from '../hurt.ts'
import { rate, type Foe } from '../state.ts'
import { mood } from './dead.ts'
import { face, halt } from './move.ts'
import { lodge } from './lodger.ts'
import { heat, type View } from './sense.ts'

// 天井に張り付いた死者。土埃をこぼしながら真上まで這い、息を止めてから落ちる。
const span = 0.5
function above(g: Game, f: Foe) {
  const room = g.site.room(f),
    cave = g.site.cave(f.layer)
  if (room) return room.z + room.tall - f.z
  return cave?.plan.tall ?? 0
}
export const hang = (g: Game, f: Foe) => {
  f.aloft = Math.max(0, above(g, f) - 0.12)
  if (!f.aloft) delete f.form['up']
}
export function drop(f: Foe) {
  f.form['up'] = 2
  f.vz = 0
}
// 真上へ寄る。戸口の上の壁は越えられず、部屋の中に留まる。
export function creep(g: Game, f: Foe, d: FoeDef, speed: number) {
  const h = g.state.hero,
    a = toward(f, h),
    p = { layer: f.layer, x: f.x, y: f.y, z: f.z + f.aloft! - span },
    z = f.z
  p.x += (Math.cos(a) * speed) / rate
  p.y += (Math.sin(a) * speed) / rate
  g.space.push(p, d.r, span)
  f.x = p.x
  f.y = p.y
  f.z = g.space.stand(f.layer, f.x, f.y, z)
  hang(g, f)
  face(f, d, h)
}
export function ceiling(g: Game, f: Foe, d: FoeDef, v: View): boolean {
  const h = g.state.hero
  if (!f.form['up']) return false
  halt(f)
  // 落ちている間。
  if (f.form['up'] === 2) {
    f.vz -= 9.8 / rate
    f.aloft = Math.max(0, f.aloft! + f.vz / rate)
    if (f.aloft) return true
    f.vz = 0
    delete f.form['up']
    delete f.form['still']
    g.sound('fall', f, 15, { by: f.id, stuff: 'flesh' })
    f.stagger = f.kind === 'lodger' ? 46 : 16
    f.aware = 1
    f.target = 'hero'
    f.seen = { layer: h.layer, x: h.x, y: h.y, z: h.z, t: g.tick }
    mood(g, f, 'chase')
    // 斬り落とされた間借り人は、下の者を押し潰さない。
    if (
      f.kind !== 'lodger' &&
      h.layer === f.layer &&
      dist(f, h) < 0.85 &&
      Math.abs(h.z - f.z) < 1
    ) {
      harmHero(g, { harm: 12, how: 'blunt', by: f.id, from: toward(f, h) })
      h.stagger = Math.max(h.stagger, 16)
    }
    return true
  }
  if (f.kind === 'lodger') return lodge(g, f, d, v)
  // 射られるか、火を近づけられると手を離す。
  if (f.stagger > 0 || f.hurt > g.tick - 5 || heat(g, { ...f, z: f.z }, 1.6) > 0.5) {
    drop(f)
    return true
  }
  if (h.layer !== f.layer || h.dead !== undefined || Math.abs(h.z - f.z) > 1.2) return true
  if (v.d > 9) return true
  if (v.d < 0.7 || f.form['still']) {
    const t = (f.form['still'] = (f.form['still'] ?? 0) + 1)
    if (t === 1)
      g.sound('hush', { ...f, z: f.z + f.aloft! }, 0, { who: f.kind, far: 9, stuff: 'ceiling' })
    if (t > 22) drop(f)
    return true
  }
  if ((g.tick + f.seed) % 40 === 0)
    g.sound('crawl', { ...f, z: f.z + f.aloft! }, 0, { who: f.kind, far: 9, stuff: 'ceiling' })
  // 足音と息を追う。止まって身を低くしていれば、寄ってこない。
  if (h.crouch && h.speed < 0.2) return true
  creep(g, f, d, clamp(0.55 + h.speed * 0.3, 0.55, 1.4))
  return true
}
