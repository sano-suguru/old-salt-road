import { clamp, mix } from '../../core/math.ts'
import type { Placed } from '../core/figure.ts'
import { approach, type Puppet } from '../core/puppet.ts'
import { along, at, blend, chain, norm, pointing, type Vec } from '../core/rig.ts'
import type { Dress, Volumes } from '../core/volume.ts'
import { husk } from '../dead/risen.ts'
import type { Drawn } from '../motion/human.ts'
import type { Subject } from '../subject.ts'
import { letGo } from './people/move.ts'
import { build, dragged, heart, lodged, seep, skew, type Light } from './people/wolfram-carve.ts'
import { acts, stalk, swings } from './people/wolfram-move.ts'

const size = 2.0
const dress: Dress = { skin: 0x9a8f84, cloth: 0x6a6152, trim: 0x2a2226 }
// 地面に置かれた楔の頭。手が動いた分だけ、同じ長さの先で付いてくる。
const heads = new WeakMap<Puppet, { x: number; y: number; hold: number }>()
const long = 1.42
function haul(p: Placed, s: Subject, m: Puppet, grip: Vec): Vec {
  const reach = long * p.size
  const back = along(p.root, [-1, 0.2, 0])
  const h = heads.get(m) ?? { x: grip[0] + back[0] * reach, y: grip[1] + back[1] * reach, hold: 0 }
  heads.set(m, h)
  const drop = Math.min(reach * 0.9, grip[2] - s.z - 0.13 * p.size)
  const flat = Math.sqrt(reach * reach - drop * drop)
  let dx = h.x - grip[0],
    dy = h.y - grip[1]
  const n = Math.hypot(dx, dy)
  if (n < 0.05 || n > reach * 2) [dx, dy] = [back[0], back[1]]
  const k = flat / Math.hypot(dx, dy)
  h.x = grip[0] + dx * k
  h.y = grip[1] + dy * k
  h.hold = approach(h.hold, s.guard || (s.act && swings.includes(s.act.name)) ? 1 : 0, 9, m.dt)
  return [dx * k, dy * k, -drop]
}
function stakes(lit: Light) {
  return (out: Volumes, p: Placed, _dress: Dress, s: Subject, m: Puppet) => {
    const seat = chain(p.torso, pointing(heart, skew))
    out.put(lodged(), seat, dress)
    out.put(seep(lit), seat, dress)
    if (s.lost?.includes('armR')) return
    const grip = at(p.hands[1], [0.05, 0, -0.08])
    const trail = haul(p, s, m, grip)
    const fall = letGo(s)
    const hold = heads.get(m)!.hold * (1 - fall)
    const swung = along(p.root, m.tool.last?.blade ?? [-1, 0.2, -0.3])
    const lie: Vec = at(p.root, [0.1, 0.62, 0.13])
    const [dx, dy, dz] = norm(
      blend(blend(norm(trail), norm(swung), hold), along(p.root, [-1, 0.45, 0]), fall),
    )
    // 振った頭が地面へ潜らないようにする。
    const from = blend(grip, lie, fall)
    const low = (from[2] - s.z - 0.12 * p.size) / (long * p.size)
    out.put(
      dragged(),
      pointing(from, [dx, dy, Math.max(dz, -Math.max(0, low))], [0, 0, 1], p.size),
      dress,
    )
  }
}
export function wolfram(out: Volumes, s: Subject, seconds: number, m: Puppet): Drawn {
  const drain = clamp(s.form?.['drain'] ?? 0)
  const lit: Light = s.dead !== undefined || drain > 0.8 ? 0 : drain > 0.35 ? 1 : 2
  return husk(
    out,
    s,
    m,
    {
      build: build(lit),
      size: size * (s.size ?? 1),
      dress,
      pace: mix(1.0, 0.75, drain),
      way: 'waddling',
      dash: 2,
      walk: stalk,
      rush: stalk,
      acts,
      thick: 0.05,
      firm: s.guard ? 0.9 : 0.7,
      drop: 1.1,
      wound: [0.24, 0.1, 0.12],
      extra: stakes(lit),
    },
    seconds,
  )
}
