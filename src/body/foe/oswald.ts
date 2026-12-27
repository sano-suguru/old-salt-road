import { sag } from '../../core/cord.ts'
import { clamp } from '../../core/math.ts'
import type { Placed } from '../core/figure.ts'
import type { Puppet } from '../core/puppet.ts'
import { at, blend, chain, frame, pointing, type Vec } from '../core/rig.ts'
import type { Dress, Volumes } from '../core/volume.ts'
import { husk } from '../dead/risen.ts'
import type { Drawn } from '../motion/human.ts'
import type { Subject } from '../subject.ts'
import { above, gripped, letGo, phases } from './people/move.ts'
import { axle, build, drum, gaff, rack, sinew, tip } from './people/oswald-carve.ts'
import { march, acts } from './people/oswald-move.ts'

const dress: Dress = { skin: 0x9d948a, cloth: 0x1d1917, trim: 0x3a2a26 }
// 胴の回った角度。巻く間は一押しずつ回り、押し切った所で止まる。
function spun(s: Subject) {
  const { act } = s
  if (act?.name !== 'crank') return 0
  const [w, h, r] = phases(act)
  return -0.5 * w + h * 3.4 + r * 0.4
}
// 兵の首の後ろまで、たるんだ腱を短い筋に分けて張る。
function cords(o: Volumes, s: Subject, from: Vec) {
  for (const to of s.ties ?? []) {
    const a = { x: from[0], y: from[1], z: from[2] }
    const n = Math.max(3, Math.min(9, Math.ceil(Math.hypot(to.x - a.x, to.y - a.y) / 1.6)))
    let last = a
    for (let i = 1; i <= n; i++) {
      const next = sag(a, to, i / n)
      const dir: Vec = [next.x - last.x, next.y - last.y, next.z - last.z]
      const m = pointing([last.x, last.y, last.z], dir)
      const long = Math.hypot(...dir) * 1.04
      for (let j = 0; j < 3; j++) m[j]! *= long
      o.put(sinew(), m, dress)
      last = next
    }
  }
}
export function oswald(out: Volumes, s: Subject, seconds: number, m: Puppet): Drawn {
  const whole = s.form?.['reel'] !== 0
  const burn = clamp(s.form?.['burn'] ?? 0)
  const fire: Vec[] = []
  const gear = (o: Volumes, p: Placed, _dress: Dress) => {
    // 巻き上げ機は、背負う者より大きい。
    const load = chain(p.torso, frame(-0.03, 0, -0.05, 0, 0, 0, 1.28))
    o.put(rack(whole), load, dress)
    const stage = burn > 0 ? Math.min(3, 1 + Math.floor(burn * 2.99)) : 0
    const reel = chain(load, frame(...axle, 0, spun(s)))
    o.put(drum(stage, whole), reel, dress)
    if (burn > 0 && whole) fire.push(at(load, axle), at(load, tip))
    if (whole) cords(o, s, at(load, tip))
    if (s.lost?.includes('armR')) return
    const fall = letGo(s)
    const to = blend(m.tool.last?.blade ?? [0, 0, 1], [0.55, -0.8, 0.1], fall)
    const grip = blend(at(p.hands[1], [0.05, 0, -0.075]), at(p.root, [-0.25, 0.4, 0.13]), fall)
    o.put(gaff(), gripped(p, grip, to, above(to)), dress)
  }
  const spots = husk(
    out,
    s,
    m,
    {
      build: build(),
      size: 1.6 * (s.size ?? 1),
      dress,
      pace: 0.94,
      way: 'waddling',
      dash: 2,
      walk: march,
      rush: march,
      acts,
      grip: [true, true],
      thick: 0.12,
      firm: 0.7,
      drop: 0.95,
      wound: [0.16, -0.05, 0.2],
      extra: gear,
    },
    seconds,
  )
  return fire.length ? { ...spots, glow: [...(spots.glow ?? []), ...fire] } : spots
}
