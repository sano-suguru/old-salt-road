import type { Placed } from '../core/figure.ts'
import { palm } from '../core/figure.ts'
import type { Puppet } from '../core/puppet.ts'
import { along, blend, chain, frame, norm, pointing, type Vec } from '../core/rig.ts'
import type { Dress, Volumes } from '../core/volume.ts'
import { shamble, type Drive, type Way } from '../dead/gait.ts'
import type { Posed } from '../dead/risen.ts'
import { letGo, strike } from '../foe/people/move.ts'
import { guardOf, isShield, lay, present, sling } from '../gear/present.ts'
import type { Act, Subject } from '../subject.ts'

// 倒れた主人公が、元の服と武器のまま起き上がった姿。
export const ways: Readonly<Record<string, Way>> = {
  knight: 'hitching',
  headsman: 'toppling',
  hunter: 'stumbling',
  robber: 'folded',
}
// 武器は右手に提げて引きずり、相手に気づくと肩まで上げる。
export const drag =
  (way: Way) =>
  (d: Drive, s: Subject): Posed => {
    const p: Posed = shamble(way, d)
    if (s.right) {
      const u = Math.sin(d.phase) * d.go
      p.hands[1] = blend([0.06 + 0.04 * u, 0.36, 0.76], [0.2, 0.4, 1.2 + 0.03 * u], d.hunt)
      p.elbows[1] = [-0.7, 0.9, -0.2]
      p.aim = norm(blend([0.45, 0.14, -0.9], [0.35, 0.2, 1], d.hunt))
    }
    if (s.left) {
      p.hands[0] = blend([0.1, -0.36, 0.82], [0.32, -0.24, 1.06], d.hunt)
      p.elbows[0] = [-0.5, -1, -0.4]
    }
    return p
  }
export const acts = {
  // 肩の後ろまで振りかぶり、体ごと倒れ込みながら叩き下ろす。
  hack: (calm: Posed, d: Drive, act: Act): Posed =>
    strike(
      calm,
      act,
      {
        coil: {
          hips: [-0.12, 0, d.hip - 0.06],
          hipTurn: [-0.05, 0, 0.4],
          spine: [-0.22, 0.05, 0.5],
          neck: [0.1, 0, -0.7],
          hands: [calm.hands[0], [-0.16, 0.34, 1.72]],
          aim: [-0.7, 0.1, 0.7],
        },
        through: {
          hips: [0.06, 0, d.hip - 0.08],
          spine: [0.1, 0, 0],
          hands: [calm.hands[0], [0.42, 0.24, 1.6]],
          aim: [0.7, 0, 0.75],
        },
        hit: {
          hips: [0.2, 0, d.hip - 0.18],
          hipTurn: [0.2, 0, -0.3],
          spine: [0.55, 0, -0.45],
          neck: [-0.5, 0, 0.4],
          hands: [calm.hands[0], [0.62, -0.02, 0.86]],
          aim: [0.85, -0.2, -0.5],
        },
        stuck: 0.55,
      },
      d.t,
    ),
}
export function bearing(out: Volumes, p: Placed, dress: Dress, s: Subject, m: Puppet) {
  const loose = letGo(s) > 0.5
  if (s.back) sling(out, p, s.back, dress)
  if (s.right) {
    if (loose || s.lost?.includes('armR')) lay(out, p, s.right, dress)
    else
      present(
        out,
        p,
        { hand: palm(p.hands[1]), blade: m.tool.last?.blade ?? [1, 0, 0] },
        s.right,
        dress,
        m,
      )
  }
  if (!s.left || !isShield(s.left.item) || s.lost?.includes('armL')) return
  if (loose) sling(out, p, s.left, dress)
  else {
    const face: Vec = along(p.root, [1, 0, 0])
    out.put(
      guardOf(s.left),
      chain(pointing(palm(p.hands[0]), face, [0, 0, 1], p.size), frame(0, 0, 0, -0.7)),
      dress,
    )
  }
}
