import { clamp, ease as smooth } from '../../core/math.ts'
import type { Placed } from '../core/figure.ts'
import type { Puppet } from '../core/puppet.ts'
import { add, at, blend, chain, frame, square, type Vec } from '../core/rig.ts'
import { trail } from '../core/sway.ts'
import type { Dress, Volumes } from '../core/volume.ts'
import { base, shiver, tread, twitch, type Drive } from '../dead/gait.ts'
import { husk, type Posed } from '../dead/risen.ts'
import type { Drawn } from '../motion/human.ts'
import type { Act, Subject } from '../subject.ts'
import { chainLinks } from './people-arms.ts'
import { held, phases, strike } from './people-move.ts'
import { scale, build, dress, rock, beam } from './people-blind-carve.ts'

// 倒れた支柱と岩の下で、頭と腕だけがもがく。
function pinnedPose(d: Drive): Posed {
  const { t, seed } = d
  const heave = Math.max(0, Math.sin(t * 1.5 + seed)) ** 2
  const claw = Math.sin(t * 2.3)
  const s = shiver(t, 2) * 0.02 * heave
  return {
    ...base(d.hip),
    hips: [-0.32, 0, 0.17 + 0.03 * heave],
    hipTurn: [1.42 - 0.08 * heave, 0.06, 0.06],
    spine: [-0.02 - 0.22 * heave + s, 0.05, 0.05 * claw],
    neck: [-0.75 - 0.2 * heave, 0.2 * claw, 0.3 * Math.sin(t * 0.9)],
    feet: [
      [-0.98, -0.24, 0.08],
      [-0.9 + 0.05 * claw * heave, 0.28, 0.08 + 0.1 * heave],
    ],
    toes: [
      [1.3, 0, -0.2],
      [1.2, 0, 0.3],
    ],
    knees: [
      [0.2, -1, 0.3],
      [0.2, 1, 0.3],
    ],
    hands: [
      [0.72 + 0.1 * claw, -0.42, 0.09 + 0.16 * Math.max(0, claw)],
      [0.66 - 0.1 * claw, 0.44, 0.09 + 0.16 * Math.max(0, -claw)],
    ],
    elbows: [
      [-0.3, -1, 0.6],
      [-0.3, 1, 0.6],
    ],
    lock: 0,
  }
}
function lumber(d: Drive, s: Subject): Posed {
  if (s.form?.['pinned']) return pinnedPose(d)
  const p: Posed = base(d.hip)
  const { phase, go, t, seed, hunt } = d
  const u = Math.sin(phase),
    w = Math.cos(phase)
  tread(p, d, { duty: 0.64, lift: 0.09, wide: 0.17 })
  // 足が着いた瞬間だけ、体が深く沈む。
  const beat = phase / Math.PI
  const thud = Math.exp(-(beat - Math.floor(beat)) * 5) * go
  const breath = Math.sin(t * 0.95 + seed)
  p.hips = [-0.06, 0.05 * u * go, d.hip - 0.09 - 0.05 * thud]
  p.hipTurn = [0.14, -0.06 * u * go, 0.12 * w * go]
  p.spine = [0.3 + 0.03 * breath + 0.08 * thud, 0.07 * u * go, -0.12 * w * go]
  // 目ではなく耳を向ける。首を傾け、片耳ずつ前へ出す。
  const listen = Math.sin(t * 0.55 + seed)
  p.neck = [
    -0.66 + 0.06 * thud,
    0.26 * Math.sign(listen) * smooth(clamp(Math.abs(listen) * 2)) + 0.2 * twitch(t, seed, 6, 3),
    d.turn * 0.6 - 0.25 * listen,
  ]
  // 両手で交互に前を探る。
  const reach = 0.5 + 0.5 * Math.sin(t * 1.3 + seed)
  p.hands = [
    [0.4 + 0.16 * reach + 0.08 * w * go, -0.46 + 0.14 * reach, 0.44 + 0.34 * reach],
    [0.56 - 0.16 * reach - 0.08 * w * go, 0.36 + 0.1 * reach, 0.78 - 0.34 * reach],
  ]
  p.elbows = [
    [-0.5, -1, 0.1],
    [-0.5, 1, 0.1],
  ]
  p.knees = [
    [1, -0.4, 0],
    [1, 0.4, 0],
  ]
  if (hunt > 0.01) {
    p.hands = [
      blend(p.hands[0], [0.62, -0.42, 0.92 + 0.02 * shiver(t, 2)], hunt),
      blend(p.hands[1], [0.58, 0.46, 1.0], hunt),
    ]
    p.spine = add(p.spine, [0.12 * hunt, 0, 0])
  }
  return p
}
// 音へ向かって頭を下げて突進する。腕で前の物を払い除ける。
function ram(d: Drive, s: Subject): Posed {
  if (s.form?.['pinned']) return pinnedPose(d)
  const p = lumber({ ...d, hunt: 0 }, s)
  const u = Math.sin(d.phase),
    w = Math.cos(d.phase)
  tread(p, d, { duty: 0.4, lift: 0.17, wide: 0.15, lead: 0.02 })
  p.hips = [0.02, 0.05 * u, d.hip - 0.1 + 0.05 * Math.abs(w)]
  p.hipTurn = [0.32, -0.06 * u, 0.2 * w]
  p.spine = [0.55, 0.06 * u, -0.25 * w]
  p.neck = [-0.75, 0.15, 0]
  p.hands = [
    [0.66 + 0.16 * w, -0.34, 0.82 - 0.1 * u],
    [0.62 - 0.16 * w, 0.36, 0.86 + 0.1 * u],
  ]
  p.elbows = [
    [-0.2, -1, 0.3],
    [-0.2, 1, 0.3],
  ]
  return p
}
const feet: Posed['feet'] = [
  [0.16, -0.22, 0.065],
  [-0.16, 0.24, 0.065],
]
const acts: Record<string, (calm: Posed, d: Drive, act: Act, s: Subject) => Posed> = {
  slam: (calm, d, act) => {
    const s = 0.012 * shiver(d.t, 4)
    return strike(
      calm,
      act,
      {
        coil: {
          hips: [-0.12, 0, d.hip - 0.02],
          hipTurn: [-0.1, 0, 0],
          spine: [-0.32 + s, 0, 0],
          neck: [-0.1, 0, 0],
          feet,
          hands: [
            [0.02, -0.16, 1.66],
            [0.02 + s, 0.16, 1.68],
          ],
          elbows: [
            [0.5, -1, 0],
            [0.5, 1, 0],
          ],
          grip: [true, true],
        },
        through: {
          hips: [0.04, 0, d.hip - 0.08],
          spine: [0.15, 0, 0],
          feet,
          hands: [
            [0.62, -0.14, 1.36],
            [0.62, 0.14, 1.36],
          ],
          elbows: [
            [0, -1, 0],
            [0, 1, 0],
          ],
          grip: [true, true],
        },
        hit: {
          hips: [0.1, 0, d.hip - 0.28],
          hipTurn: [0.35, 0, 0],
          spine: [0.72, 0, 0],
          neck: [-0.95, 0, 0],
          feet,
          hands: [
            [0.86, -0.14, 0.17],
            [0.86, 0.14, 0.17],
          ],
          elbows: [
            [-0.2, -1, 0.3],
            [-0.2, 1, 0.3],
          ],
          grip: [true, true],
        },
        stuck: 0.55,
      },
      d.t,
    )
  },
  sweep: (calm, d, act) =>
    strike(
      calm,
      act,
      {
        coil: {
          hips: [-0.1, 0.06, d.hip - 0.18],
          hipTurn: [0.15, 0, 0.45],
          spine: [0.38, 0.15, 0.75],
          neck: [-0.3, 0, -0.8],
          feet,
          hands: [
            [0.42, -0.2, 0.3],
            [-0.45, 0.72, 0.85],
          ],
        },
        through: {
          hips: [0.05, 0, d.hip - 0.22],
          hipTurn: [0.2, 0, 0.1],
          spine: [0.55, 0, 0.1],
          feet,
          hands: [
            [0.2, -0.5, 0.32],
            [0.72, 0.52, 0.4],
          ],
        },
        hit: {
          hips: [0.06, -0.04, d.hip - 0.22],
          hipTurn: [0.2, 0, -0.35],
          spine: [0.58, -0.1, -0.55],
          neck: [-0.8, 0, 0.5],
          feet,
          hands: [
            [-0.15, -0.6, 0.45],
            [0.78, -0.28, 0.36],
          ],
        },
        follow: {
          spine: [0.5, -0.15, -1],
          hands: [
            [-0.25, -0.62, 0.55],
            [0.35, -0.66, 0.6],
          ],
        },
      },
      d.t,
    ),
  // 膝を突き、左右の手を代わるがわる地面へ這わせる。
  grope: (calm, d, act) => {
    const a = Math.sin(d.t * 3.1),
      b = Math.cos(d.t * 3.1)
    return held(calm, act, {
      ...calm,
      hips: [-0.16, 0.04 * a, d.hip * 0.62],
      hipTurn: [0.5, 0, 0.08 * a],
      spine: [0.62, 0.08 * a, 0.2 * a],
      neck: [-0.95, 0.5 * Math.sign(b), -0.2 * a],
      feet: [
        [0.16, -0.25, 0.065],
        [-0.42, 0.24, 0.065],
      ],
      toes: [
        [0, 0, -0.2],
        [0.9, 0, 0.2],
      ],
      hands: [
        [0.72 + 0.14 * a, -0.36 - 0.2 * b, 0.1 + 0.12 * Math.max(0, b)],
        [0.72 - 0.14 * a, 0.36 - 0.2 * b, 0.1 + 0.12 * Math.max(0, -b)],
      ],
      lock: 0,
    })
  },
  // 全ての動きを止め、耳の後ろへ手を当てる。息も止める。
  hark: (calm, d, act) =>
    held(calm, act, {
      ...calm,
      hips: [-0.03, 0.03, d.hip - 0.1],
      hipTurn: [0.08, 0, 0.1],
      spine: [0.24, -0.1, 0.25],
      neck: [-0.6, -0.55, 0.65 + 0.12 * twitch(d.t, d.seed, 12, 1.2)],
      feet,
      hands: [
        [0.42, -0.42, 0.62],
        [0.36, 0.27, 1.36],
      ],
      elbows: [
        [-0.5, -1, 0],
        [-0.3, 1, -0.4],
      ],
      lock: 0,
    }),
  charge: (calm, d, act, s) => {
    const [w, , r] = phases(act)
    if (act.t < act.wind) {
      // 頭を低くし、後ろ足で地面を掻く。
      const paw = Math.max(0, Math.sin(d.t * 9))
      return held(
        calm,
        { ...act, hit: 9 },
        {
          ...calm,
          hips: [-0.2, 0, d.hip - 0.24],
          hipTurn: [0.35, 0, 0],
          spine: [0.55 + 0.03 * shiver(d.t, 3) * w, 0, 0],
          neck: [-0.4, 0, 0],
          feet: [
            [0.18, -0.22, 0.065],
            [-0.3 - 0.12 * paw, 0.24, 0.065 + 0.06 * paw],
          ],
          hands: [
            [0.5, -0.36, 0.13],
            [0.44, 0.5, 0.42],
          ],
        },
      )
    }
    const run = ram(d, s)
    return r > 0
      ? held(run, { ...act, t: act.rest * r, wind: act.rest, hit: 9, rest: 1 }, calm)
      : run
  },
  // 足元の岩を掴み、肩の上から投げる。
  hurl: (calm, d, act) => {
    const lift = smooth(clamp((act.t / act.wind - 0.4) / 0.35))
    const pick: Posed = {
      ...calm,
      hips: [-0.06, 0.03, d.hip - 0.3],
      hipTurn: [0.4, 0, 0],
      spine: [0.7, 0.1, 0.1],
      neck: [-0.4, 0.3, 0],
      feet,
      hands: [
        [0.35, -0.42, 0.3],
        [0.52, 0.3, 0.17],
      ],
      grip: [false, true],
    }
    const cock = {
      hips: [-0.16, 0.04, d.hip - 0.12] as Vec,
      hipTurn: [-0.05, 0, 0.45] as Vec,
      spine: [-0.18, 0.1, 0.6] as Vec,
      neck: [-0.1, -0.2, -0.8] as Vec,
      feet,
      hands: [
        [0.55, -0.3, 1.1],
        [-0.38, 0.42, 1.5],
      ] as Posed['hands'],
      grip: [false, true] as Posed['grip'],
    }
    if (act.t < act.wind && lift < 1) {
      const low = held(calm, { ...act, wind: act.wind * 0.36, hit: 9 }, pick)
      return lift > 0 ? held(low, { ...act, t: lift, wind: 1, hit: 9 }, { ...calm, ...cock }) : low
    }
    return strike(
      calm,
      { ...act },
      {
        coil: cock,
        hit: {
          hips: [0.14, 0, d.hip - 0.16],
          hipTurn: [0.15, 0, -0.35],
          spine: [0.5, -0.05, -0.6],
          neck: [-0.4, 0, 0.4],
          feet,
          hands: [
            [-0.2, -0.55, 0.7],
            [0.88, 0.02, 1.05],
          ],
          grip: [false, false],
        },
        follow: {
          hands: [
            [-0.25, -0.55, 0.7],
            [0.6, -0.4, 0.5],
          ],
          grip: [false, false],
        },
      },
      d.t,
    )
  },
}
// 投げた岩。落ちる先は form.toX, form.toY（世界座標）で受け取る。
function thrown(out: Volumes, p: Placed, s: Subject, m: Puppet) {
  const { act } = s
  if (act?.name !== 'hurl') return
  const [w, h] = phases(act)
  if (w < 0.36 || act.t >= act.wind + act.hit) return
  const palm = at(p.hands[1], [0.05, 0, -0.14])
  if (h <= 0) {
    out.put(rock(), square([...p.hands[1].slice(0, 9), ...palm], p.size), dress)
    return
  }
  const start = at(p.root, [0.88, 0.02, 1.05])
  const land: Vec = [
    s.form?.['toX'] ?? start[0] + Math.cos(m.angle) * 5,
    s.form?.['toY'] ?? start[1] + Math.sin(m.angle) * 5,
    s.z + 0.2,
  ]
  const [x, y, z] = blend(start, land, h)
  out.put(rock(), frame(x, y, z + 4 * h * (1 - h), m.angle, h * 9, h * 3, p.size), dress)
}
function trappings(out: Volumes, p: Placed, _dress: Dress, s: Subject, m: Puppet) {
  thrown(out, p, s, m)
  // 手枷の鎖。千切れた端が手首から垂れて揺れる。
  for (const i of [0, 1] as const) {
    if (s.lost?.includes(i ? 'armR' : 'armL')) continue
    const from = at(p.hands[i], [-0.06, 0, 0.07])
    const seat = square([...p.root.slice(0, 9), ...from], p.size * (i ? 0.62 : 0.86))
    // 手が地面に近いときは、鎖を後ろへ寝かせて床へ沈めない。
    const room = clamp((from[2] - s.z) / (0.6 * p.size * (i ? 0.62 : 0.86)))
    const lay = chain(seat, frame(0, 0, 0, 0, Math.acos(room) * 0.98))
    out.put(
      chainLinks(),
      trail(m.bobs, `chain${i}`, lay, [0, 0, 0], [0, 0, -0.55], m.dt, 45, 3, Math.asin(room)),
      dress,
    )
  }
  if (!s.form?.['pinned']) return
  const jolt = 0.012 * Math.max(0, Math.sin(m.time * 1.5 + s.seed)) ** 2
  out.put(beam(), chain(p.root, frame(-0.12, 0, 0.4 + jolt, 0.25, 0.1, 0.1 + jolt)), dress)
  for (const [x, y, z, turn, big] of [
    [-0.35, -0.16, 0.42, 0.4, 1.15],
    [-0.42, 0.2, 0.4, 2, 1.3],
    [-0.72, -0.05, 0.27, 1.1, 1.2],
    [-0.15, 0.42, 0.13, 3, 1.05],
    [-0.5, -0.46, 0.13, 4, 1.2],
  ] as const)
    out.put(rock(), chain(p.root, frame(x, y, z + jolt, turn, 0.3 * turn, 0, big)), dress)
}
export function blind(out: Volumes, s: Subject, seconds: number, m: Puppet): Drawn {
  const pinned = !!s.form?.['pinned']
  const { act: _act, mind: _mind, ...still } = s
  return husk(
    out,
    pinned ? still : s,
    m,
    {
      build: build(),
      size: scale * (s.size ?? 1),
      dress,
      pace: 0.86,
      way: 'waddling',
      dash: 2,
      walk: lumber,
      rush: ram,
      acts,
      thick: 0.1,
      firm: 0.8,
      drop: 1.15,
      wound: [-0.2, 0, 0.3],
      extra: trappings,
    },
    seconds,
  )
}
