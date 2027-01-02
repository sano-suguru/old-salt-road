import { clamp, ease, mix, TAU } from '../../core/math.ts'
import { between, type Pose } from '../core/figure.ts'
import type { Puppet } from '../core/puppet.ts'
import { add, blend, type Vec } from '../core/rig.ts'
import type { Act, Subject } from '../subject.ts'
import { curve, path, type Rows } from './curve.ts'
import { corpse } from './fall.ts'
import { stand } from './live.ts'

// 武器を振る以外の動作。立ち姿か歩く姿を受け取り、手足と背を置き直す。
export type Scene = {
  s: Subject
  m: Puppet
  act: Act
  // 動作の全体に対する進み具合（0〜1）。
  u: number
  // 左手に灯りを持っているか。持っている間は、片手だけで済ませる。
  lamp: boolean
}
export type Manner = {
  // 右手の武器の置き場。hand は握ったまま、away は背か腰、floor は体の横。
  tool: 'hand' | 'away' | 'floor'
  // 両手を使うので、灯りを腰へ下げる。
  hang?: boolean
  // 腰を落とさず立っている動作。伸びた脚の分だけ全体を持ち上げる。
  tall?: boolean
  // 前の姿勢から移る秒数。
  time?: number
  // 手に持つ小物。
  prop?: 'flask' | 'bread' | 'oars' | 'stone'
  // 小物を持つ手。
  side?: 0 | 1
  // 呼吸で動かす割合。
  calm?: number
}
export type Deed = (p: Pose, c: Scene) => Manner
const level = 0.07
const flat = (pitch = 0, turn = 0.1): [Vec, Vec] => [
  [pitch, 0, -turn],
  [pitch, 0, turn],
]
const wave = (t: number, rate: number, seed = 0) => Math.sin(t * rate + seed)
// 灯りを持つ左手は、体の前の低い所で止める。
const lampAt = (z: number): Vec => [0.3, -0.34, z]

// 膝をついて手を動かす。右膝を床に着け、両手で代わる代わる押さえ、削り、確かめる。
const work: Deed = (p, { act, lamp }) => {
  const t = act.t
  const push = Math.max(0, wave(t, 7.5)) ** 0.7 * (wave(t, 0.9) > -0.6 ? 1 : 0.15)
  const look = clamp(wave(t, 0.8, 2) * 6 - 4.6)
  p.hips = [-0.12, 0.02, 0.45 - push * 0.012]
  p.hipTurn = [0.12, 0, 0.1]
  p.feet = [
    [0.2, -0.15, level],
    [-0.5, 0.13, 0.09],
  ]
  p.toes = [
    [0, 0, -0.15],
    [1.15, 0, 0.1],
  ]
  p.spine = [0.5 + push * 0.07 - look * 0.24, 0.05, 0.08 * wave(t, 3.7)]
  p.neck = [0.22 - look * 0.4, 0, -0.1 + look * 0.5]
  p.hands = [
    lamp ? lampAt(0.62) : [0.4 + 0.015 * wave(t, 3.1), -0.1, 0.3],
    [0.42 + push * 0.09, 0.07 - push * 0.03, 0.34 - push * 0.05],
  ]
  p.elbows = [
    [-0.6, -1, 0.1],
    [-0.6, 1, 0.2],
  ]
  p.grip = [lamp, true]
  p.skirt = 0.1
  return { tool: 'away', time: 0.35, calm: 0.4 }
}
// 炉端に座る。膝に前腕を預け、ときどき火へ手をかざす。
const sit: Deed = (p, { s, m, lamp }) => {
  const seat = s.form?.['seat'] ?? 0.3
  const warm = ease(clamp(wave(m.time, 0.42, m.seed) * 2.4 - 0.7))
  const nod = 0.03 * wave(m.time, 0.7, m.seed)
  p.hips = [-0.16, 0, seat + 0.06]
  p.hipTurn = [-0.12, 0, 0]
  p.feet = [
    [0.36, -0.16, level],
    [0.48, 0.13, level],
  ]
  p.toes = flat(0, 0.2)
  p.knees = [
    [0.6, -0.5, 1],
    [0.6, 0.4, 1],
  ]
  p.spine = [0.42 - warm * 0.05, 0.04, 0.06]
  p.neck = [0.1 + nod, -0.03, -0.06]
  const top = seat + 0.32
  p.hands = [
    lamp ? lampAt(top) : blend([0.3, -0.07, top - 0.02], [0.52, -0.14, top + 0.14], warm),
    blend([0.33, 0.04, top - 0.04], [0.54, 0.12, top + 0.12], warm),
  ]
  p.elbows = [
    [-0.4, -1, -0.3],
    [-0.4, 1, -0.3],
  ]
  p.grip = [lamp, false]
  p.skirt = 0
  return { tool: 'floor', time: 0.6, calm: 0.5 }
}
// 横を向いて膝を抱え、腕を枕にして眠る。
const sleep: Deed = (p, { m }) => {
  const air = wave(m.time, 1.25, m.seed)
  p.hips = [0, 0, 0.17]
  p.hipTurn = [-1.5, 1.15, 0]
  p.spine = [0.32 + air * 0.02, 0, 0.1]
  p.neck = [0.35, 0.1, 0]
  p.feet = [
    [0.52, 0.28, 0.09],
    [0.6, 0.12, 0.07],
  ]
  p.toes = [
    [-0.6, 1.2, 0.8],
    [-0.6, 1.2, 0.8],
  ]
  p.knees = [
    [0.4, 1, 0.1],
    [0.4, 1, 0],
  ]
  p.hands = [
    [-0.34, 0.4, 0.1],
    [-0.52, 0.22, 0.07],
  ]
  p.elbows = [
    [0.3, 1, 0.3],
    [0.3, 1, -0.2],
  ]
  p.grip = [false, false]
  p.skirt = -0.9
  return { tool: 'floor', time: 0.9, calm: 0 }
}
// 伏せて倒れていた体が、鼓動に二度突き上げられて息を吹き返し、手をついて立ち上がる。
const pose = (o: Partial<Pose>): Pose => ({ ...stand(), ...o })
const reared = pose({
    // 息を吸い込み、肘で上体を反らす。
    hips: [-0.08, 0, 0.14],
    hipTurn: [1.42, 0.06, 0],
    spine: [-0.72, 0, 0.12],
    neck: [-0.75, 0.1, -0.1],
    feet: [
      [-0.94, -0.14, 0.06],
      [-0.86, 0.19, 0.06],
    ],
    toes: [
      [1.3, 0, -0.1],
      [1.45, 0, 0.1],
    ],
    knees: [
      [0.1, -1, 0.1],
      [0.1, 1, 0.1],
    ],
    hands: [
      [0.5, -0.27, 0.05],
      [0.38, 0.3, 0.05],
    ],
    elbows: [
      [-0.6, -1, 0.3],
      [-0.6, 1, 0.3],
    ],
    skirt: 0.6,
  }),
  crawling = pose({
    // 四つん這いになり、頭を垂れて咳き込む。
    hips: [-0.3, 0.03, 0.44],
    hipTurn: [1.18, 0.05, 0.06],
    spine: [0.24, 0, 0],
    neck: [0.62, 0, 0.12],
    feet: [
      [-0.72, -0.16, 0.08],
      [-0.6, 0.15, 0.08],
    ],
    toes: [
      [1.3, 0, -0.1],
      [1.2, 0, 0.1],
    ],
    knees: [
      [0.9, -0.2, -0.5],
      [0.9, 0.2, -0.5],
    ],
    hands: [
      [0.36, -0.22, 0.04],
      [0.27, 0.24, 0.04],
    ],
    elbows: [
      [-0.5, -1, 0.2],
      [-0.5, 1, 0.2],
    ],
    skirt: 0.5,
  }),
  kneeling = pose({
    // 片膝を立て、膝に手を突いて体を支える。
    hips: [-0.12, 0.02, 0.47],
    hipTurn: [0.3, 0, 0.1],
    spine: [0.52, 0.05, 0.12],
    neck: [0.34, 0, -0.1],
    feet: [
      [0.2, -0.15, level],
      [-0.5, 0.13, 0.09],
    ],
    toes: [
      [0, 0, -0.15],
      [1.15, 0, 0.1],
    ],
    hands: [
      [0.27, -0.15, 0.53],
      [0.33, 0.24, 0.06],
    ],
    elbows: [
      [-0.5, -1, 0.3],
      [-0.6, 0.8, 0.2],
    ],
    skirt: 0.15,
  })
// 秒ごとの姿。同じ姿を続けて書いた間は、そのまま止まる。
const waking: readonly (readonly [number, 'prone' | Pose])[] = [
  [1.25, 'prone'],
  [1.5, reared],
  [1.75, reared],
  [2.15, crawling],
  [2.42, crawling],
  [2.8, kneeling],
  [2.92, kneeling],
]
const rise: Deed = (p, { s, act }) => {
  const down = corpse(s.seed, 'face'),
    get = (v: 'prone' | Pose) => (v === 'prone' ? down : v),
    t = act.t
  const n = waking.findIndex(([at]) => t < at)
  let now: Pose
  if (n === 0) now = down
  else if (n < 0) now = between(kneeling, { ...p }, ease(clamp((t - 2.92) / 0.44)))
  else {
    const [a, from] = waking[n - 1]!,
      [b, to] = waking[n]!
    now = between(get(from), get(to), ease((t - a) / (b - a)))
  }
  // 鼓動が胸を下から突き上げ、手足が遅れて跳ねる。二度目の方が強い。
  const kick = (at: number, by: number) =>
    t < at ? 0 : by * Math.min(1, (t - at) / 0.05) * Math.exp(-(t - at) * 6.5)
  const jolt = kick(0.27, 0.6) + kick(0.87, 1.15),
    // 息が整うまでの、咳と震え。
    cough = clamp((t - 1.6) / 0.3) * clamp((2.95 - t) / 0.4) * Math.max(0, wave(t, 15)) ** 2
  now.hips = add(now.hips, [0, 0, 0.055 * jolt])
  now.spine = add(now.spine, [-0.34 * jolt + 0.13 * cough, 0, 0.09 * jolt])
  now.neck = add(now.neck, [0.3 * jolt + 0.12 * cough, 0, 0])
  now.hands = [
    add(now.hands[0], [-0.03 * jolt, 0, 0.03 * jolt]),
    add(now.hands[1], [0.04 * jolt, 0.02 * jolt, 0.05 * jolt]),
  ]
  now.grip = [jolt > 0.3 || (t > 1.6 && t < 2.1), jolt > 0.3]
  Object.assign(p, now)
  return { tool: t < 2.5 ? 'floor' : 'hand', time: 0.01, calm: 0 }
}
// 右膝を突き、左の掌を地面へ打ち付ける。打った後は腕から背へ震えが抜け、頭を垂れて耐える。
const palmDown = pose({
  hips: [-0.1, 0.02, 0.42],
  hipTurn: [0.5, 0, -0.16],
  spine: [0.62, -0.1, -0.22],
  neck: [-0.35, 0, 0.12],
  feet: [
    [0.2, -0.17, level],
    [-0.54, 0.14, 0.09],
  ],
  toes: [
    [0, 0, -0.15],
    [1.15, 0, 0.1],
  ],
  hands: [
    [0.46, -0.06, 0.035],
    [-0.02, 0.42, 0.5],
  ],
  elbows: [
    [-0.3, -1, 0.35],
    [-0.8, 0.8, 0.2],
  ],
  skirt: 0.2,
})
const raised = pose({
  ...palmDown,
  hips: [-0.12, 0.02, 0.6],
  hipTurn: [0.2, 0, -0.35],
  spine: [0.1, 0.05, -0.4],
  neck: [0.05, 0, 0.3],
  hands: [
    [0.3, -0.34, 1.42],
    [-0.04, 0.4, 0.66],
  ],
  elbows: [
    [-0.5, -1, 0.1],
    [-0.8, 0.8, 0.2],
  ],
})
const quell: Deed = (p, { act }) => {
  const { t, wind } = act
  // 腰を落としながら掌を振り上げ、終わりの0.15秒で落とす。
  const up = ease(clamp(t / (wind - 0.18))),
    down = clamp((t - (wind - 0.16)) / 0.13) ** 2,
    since = t - wind,
    back = ease(clamp((since - 0.3) / 0.3))
  let now = between({ ...p }, raised, up)
  now = between(now, palmDown, down)
  if (since > 0) {
    const jolt = Math.exp(-since * 7),
      shake = Math.sin(since * 70) * 0.012 * Math.exp(-since * 4)
    now.hips = add(now.hips, [0, 0, -0.03 * jolt])
    now.spine = add(now.spine, [0.14 * jolt + shake * 3, 0, shake * 2])
    now.neck = add(now.neck, [0.5 * ease(clamp(since / 0.14)), 0, shake * 5])
  }
  Object.assign(p, back > 0 ? between(now, stand(), back) : now)
  p.grip = [up > 0.2 && down < 0.4, true]
  return { tool: 'hand', time: 0.02, calm: 0 }
}
// 瓶を口へ運び、顎を上げて飲み、口を拭う。
const flaskPath: Rows = [
  [0, 0.12, 0.2, 0.92],
  [3, 0.26, 0.12, 1.2],
  [5.5, 0.21, 0.03, 1.49],
  [10, 0.2, 0.02, 1.52],
  [11.5, 0.16, 0.0, 1.44],
  [13, 0.2, 0.1, 1.2],
  [15, 0.12, 0.2, 0.92],
]
const drink: Deed = (p, { act, u, lamp }) => {
  const t = u * 15
  const tip = clamp((t - 4.5) / 2) * clamp((11 - t) / 1.2)
  const side = lamp ? 1 : 0,
    sign = side ? 1 : -1
  const [x, y, z] = path(flaskPath, t, [0, 0, 0])
  p.hands[side] = [x, y * sign, z + 0.008 * wave(act.t, 9) * tip]
  p.elbows[side] = [-0.35, sign * 1, -0.35 + tip * 0.5]
  p.grip[side] = true
  p.spine = add(p.spine, [-0.1 * tip, 0, 0.08 * sign])
  p.neck = add(p.neck, [-0.42 * tip, 0, 0])
  return { tool: lamp ? 'away' : 'hand', tall: true, prop: 'flask', side, calm: 0.5 }
}
// 干し肉や堅いパンを噛みちぎる。噛む間は顎と肩が小さく動く。
const eat: Deed = (p, { act, lamp }) => {
  const t = act.t
  const bite = clamp(wave(t, 2.1, -1.2) * 3 - 1.3)
  const chew = wave(t, 11) * (1 - bite)
  const side = lamp ? 1 : 0,
    sign = side ? 1 : -1
  p.hands[side] = add(blend([0.27, 0.09 * sign, 1.2], [0.2, 0.02 * sign, 1.51], ease(bite)), [
    bite * 0.02 * wave(t, 14),
    0,
    0,
  ])
  p.elbows[side] = [-0.4, sign, -0.6]
  p.grip[side] = true
  if (!side) p.hands[1] = [0.24, 0.1, 1.08]
  p.spine = add(p.spine, [0.12, 0, 0])
  p.neck = add(p.neck, [0.14 - bite * 0.1 + chew * 0.03, bite * 0.12 * sign, 0])
  return { tool: 'away', tall: true, prop: 'bread', side, calm: 0.6, time: 0.3 }
}
// 梯子。右手と左足、左手と右足を組にして、交互に一段ずつ上げる。
const climb: Deed = (p, { act }) => {
  const v = act.t / 1.1
  const rung = 0.3
  const limb = (shift: number) => {
    const w = v + shift - Math.floor(v + shift)
    // 半分は桟に掛けて体を上げ、残りで次の桟へ伸ばす。
    return w < 0.58
      ? { up: rung * (0.5 - w / 0.58), off: 0 }
      : {
          up: rung * (ease((w - 0.58) / 0.42) - 0.5),
          off: Math.sin(((w - 0.58) / 0.42) * Math.PI),
        }
  }
  const [a, b] = [limb(0), limb(0.5)]
  const sway = Math.sin(v * TAU)
  p.hips = [0, sway * 0.035, 0.86 + 0.02 * Math.cos(v * 2 * TAU)]
  p.hipTurn = [0.06, sway * 0.12, sway * 0.12]
  p.spine = [0.14, -sway * 0.16, -sway * 0.16]
  p.neck = [-0.42, 0, sway * 0.05]
  p.feet = [
    [0.24 - b.off * 0.1, -0.13, 0.36 + b.up],
    [0.24 - a.off * 0.1, 0.13, 0.36 + a.up],
  ]
  p.toes = [
    [-0.05 + b.off * 0.4, 0, -0.1],
    [-0.05 + a.off * 0.4, 0, 0.1],
  ]
  p.knees = [
    [1, -0.6, 0],
    [1, 0.6, 0],
  ]
  p.hands = [
    [0.33 - a.off * 0.07, -0.15, 1.52 + a.up],
    [0.33 - b.off * 0.07, 0.15, 1.52 + b.up],
  ]
  p.elbows = [
    [-0.5, -0.8, -0.8],
    [-0.5, 0.8, -0.8],
  ]
  p.grip = [true, true]
  p.skirt = 0.05
  return { tool: 'away', hang: true, tall: true, time: 0.25, calm: 0.2 }
}
// 荷車の柄を両脇で握り、体を前へ倒して引く。一歩ごとに腰から前へ押し出す。
const pull: Deed = (p, { m }) => {
  const step = Math.sin(m.phase * 2) * m.go
  p.hips = add(p.hips, [0.06, 0, -0.07])
  p.hipTurn = add(p.hipTurn, [0.18, 0, 0])
  p.spine = add(p.spine, [0.36 + step * 0.04, 0, 0])
  p.neck = add(p.neck, [-0.24, 0, 0])
  p.hands = [
    [-0.06 + step * 0.015, -0.33, 0.8],
    [-0.06 + step * 0.015, 0.33, 0.8],
  ]
  p.elbows = [
    [-1, -0.5, 0.1],
    [-1, 0.5, 0.1],
  ]
  p.grip = [true, true]
  return { tool: 'away', hang: true, tall: true, time: 0.3, calm: 0.5 }
}
// 重い物を両手で押す。肩を入れ、後ろ足で床を蹴る。
const push: Deed = (p, { act, m }) => {
  const heft = 0.5 + 0.5 * wave(act.t, 5.2)
  p.hips = add(p.hips, [-0.16, 0, -0.17])
  p.hipTurn = add(p.hipTurn, [0.32, 0, 0])
  p.spine = add(p.spine, [0.42 + heft * 0.05, 0, 0.06])
  p.neck = add(p.neck, [-0.1 + heft * 0.12, 0, 0])
  if (m.go < 0.4) {
    p.feet = [
      [0.02, -0.12, level],
      [-0.52, 0.13, 0.1],
    ]
    p.toes = [
      [0, 0, -0.1],
      [0.5 + heft * 0.12, 0, 0.1],
    ]
  }
  p.hands = [
    [0.5, -0.19, 1.08],
    [0.5, 0.19, 1.1],
  ]
  p.elbows = [
    [-0.4, -1, -0.4],
    [-0.4, 1, -0.4],
  ]
  p.grip = [false, false]
  return { tool: 'away', hang: true, tall: true, time: 0.25, calm: 0.3 }
}
// 櫂。体を前へ倒して水へ入れ、足を踏ん張って背で引き、手首を返して戻す。
const oar: Rows = [
  // 手の前後と高さ、背、腕の曲げ。
  [0, 0.66, 0.66, 0.5],
  [0.12, 0.67, 0.74, 0.52],
  [0.5, 0.22, 0.76, -0.22],
  [0.6, 0.2, 0.64, -0.24],
  [0.8, 0.44, 0.62, 0.1],
  [1, 0.66, 0.66, 0.5],
]
const rowing = (t: number) => curve(oar, (t / 2.3) % 1)
const row: Deed = (p, { act, s }) => {
  const [x, z, back] = rowing(act.t)
  const seat = s.form?.['seat'] ?? 0.3
  p.hips = [-0.12, 0, seat + 0.06]
  p.hipTurn = [back! * 0.25, 0, 0]
  p.spine = [0.1 + back! * 0.75, 0, 0]
  p.neck = [-back! * 0.6, 0, 0.1 * wave(act.t, 0.5)]
  p.feet = [
    [0.62, -0.14, 0.12],
    [0.62, 0.14, 0.12],
  ]
  p.toes = flat(-0.35)
  p.knees = [
    [0.3, -0.3, 1],
    [0.3, 0.3, 1],
  ]
  p.hands = [
    [x!, -0.16, seat + z! - 0.3],
    [x!, 0.16, seat + z! - 0.3],
  ]
  p.elbows = [
    [-0.8, -0.8, -0.3],
    [-0.8, 0.8, -0.3],
  ]
  p.grip = [true, true]
  return { tool: 'floor', hang: true, prop: 'oars', time: 0.5, calm: 0.3 }
}
// 戸に寄って、片目だけ出して覗く。息を殺し、体は壁の陰に残す。
const peek: Deed = (p, { act, lamp }) => {
  const out = ease(clamp(act.t / 0.5)) * (0.86 + 0.14 * wave(act.t, 1.3))
  p.hips = [0.05, 0.03 + 0.06 * out, waistDrop(0.12)]
  p.hipTurn = [0.08, 0.06, 0.22]
  p.spine = [0.2, 0.34 * out, -0.12]
  p.neck = [-0.12, -0.1 * out, 0.12 + 0.1 * wave(act.t, 0.9)]
  p.feet = [
    [0.2, -0.1, level],
    [-0.2, 0.13, 0.09],
  ]
  p.toes = [
    [0, 0, -0.1],
    [0.35, 0, 0.3],
  ]
  if (!lamp) {
    p.hands[0] = [0.36, -0.14, 1.34]
    p.elbows[0] = [-0.3, -1, -0.5]
    p.grip[0] = false
  }
  return { tool: 'hand', tall: true, time: 0.3, calm: 0.25 }
}
const waistDrop = (by: number) => 0.908 - by
// 掴まれて振りほどく。肩を固められたまま体を左右へよじり、最後に肘を張って押し離す。
const caught: Deed = (p, { act, m }) => {
  const free = act.power ?? 0
  const heave = wave(act.t, 8.5, m.seed) * (1 - free),
    jerk = wave(act.t, 13.7, m.seed * 2) * (1 - free)
  p.hips = [-0.1 + heave * 0.02 + free * 0.14, heave * 0.05, waistDrop(0.13)]
  p.hipTurn = [-0.1, heave * 0.12, heave * 0.2]
  p.spine = [-0.26 + free * 0.5, heave * 0.18, heave * 0.42 + jerk * 0.08]
  p.neck = [-0.3 + jerk * 0.1, 0.25 * heave, -heave * 0.3 + 0.3]
  p.feet = [
    [0.22, -0.17, level],
    [-0.3, 0.17, 0.09 + Math.max(0, jerk) * 0.05],
  ]
  p.toes = [
    [0, 0, -0.2],
    [0.45, 0, 0.3],
  ]
  p.hands = [
    blend([0.24, -0.17 + jerk * 0.04, 1.3 + heave * 0.05], [0.52, -0.16, 1.32], free),
    blend([0.27, 0.16 + jerk * 0.03, 1.24 - heave * 0.06], [0.54, 0.16, 1.28], free),
  ]
  p.elbows = [
    [-0.2, -1, -0.2 + heave * 0.6],
    [-0.2, 1, -0.2 - heave * 0.6],
  ]
  p.grip = [false, true]
  return { tool: 'hand', tall: true, time: 0.12, calm: 0 }
}
// 短い踏み替え。膝を抜いて低く滑り、着いた足で受け止める。
const dodge: Deed = (p, { m, u }) => {
  const e = Math.sin(Math.PI * clamp(u) ** 0.7)
  const way = m.go > 0.2 ? Math.atan2(m.vy, m.vx) - m.angle : Math.PI
  const c = Math.cos(way),
    d = Math.sin(way)
  const lead = d > 0 || (Math.abs(d) < 0.2 && c > 0) ? 1 : 0
  const reach = 0.36 * Math.sin(Math.PI * Math.min(1, u * 1.25)),
    trail = 0.34 * Math.sin(Math.PI * clamp(u * 1.1 - 0.1))
  p.hips = [c * 0.05 * e, d * 0.05 * e, waistDrop(0.06 + 0.19 * e)]
  p.hipTurn = [0.16 * e + c * 0.1 * e, d * 0.2 * e, 0]
  p.spine = [0.34 * e + c * 0.08, d * 0.12 * e, 0.12]
  p.neck = [-0.36 * e, -d * 0.2 * e, 0]
  for (const i of [0, 1] as const) {
    const y = i ? 0.12 : -0.12
    const by = i === lead ? reach : -trail
    const lift =
      i === lead ? Math.sin(Math.PI * clamp(u * 2)) : Math.sin(Math.PI * clamp(u * 2 - 0.9))
    p.feet[i] = [(i ? -0.1 : 0.12) + c * by, y + d * by, level + 0.09 * lift]
    p.toes[i] = [i === lead ? 0 : 0.5 * e, 0, i ? 0.15 : -0.15]
  }
  p.hands[0] = [0.24, -0.26 - e * 0.08, 1.04 - 0.1 * e]
  return { tool: 'hand', tall: true, time: 0.06, calm: 0 }
}
// 物を投げる。右足に乗って引き、左足を踏み込んで肩から放る。
const tossHand: Rows = [
  [0, 0.12, 0.26, 0.94],
  [4, -0.12, 0.4, 1.2],
  [8, -0.3, 0.32, 1.52],
  [9.6, 0.1, 0.26, 1.74],
  [11, 0.52, 0.12, 1.5],
  [14, 0.44, -0.12, 0.98],
  [20, 0.12, 0.2, 0.9],
]
const tossBody: Rows = [
  [0, 0, 0, 0, 0, 0],
  [4, 0.6, -0.04, 0.05, -0.1, 0.06],
  [8, 1.1, -0.2, 0.1, -0.17, 0.09],
  [10, 0.1, 0.16, 0, 0.12, 0.1],
  [12, -0.6, 0.42, -0.06, 0.25, 0.17],
  [20, 0, 0, 0, 0, 0],
]
const toss: Deed = (p, { act }) => {
  const t = spread(act, 9, 2, 9)
  const [turn, bow, side, ahead, dip] = curve(tossBody, t)
  p.hands[1] = path(tossHand, t, [0, 0, 0])
  p.elbows[1] = [-0.7, 0.8, 0.1]
  p.grip[1] = t < 10.4
  twist(p, turn!, bow!, side!, ahead!, dip!)
  const step = clamp((t - 5) / 5) * clamp((20 - t) / 5)
  p.feet = [
    [mix(0.12, 0.5, ease(step)), -0.13, level + 0.1 * Math.sin(Math.PI * clamp((t - 5) / 5))],
    [-0.16, 0.13, level + 0.04 * step],
  ]
  p.toes = [
    [0, 0, -0.1],
    [0.6 * step, 0, 0.2],
  ]
  return {
    tool: 'away',
    tall: true,
    time: 0.12,
    side: 1,
    calm: 0.2,
    ...(t < 10.4 && { prop: 'stone' as const }),
  }
}
// 鉤を投げる。左手で縄ごと回し、腰を返して前へ放り、張った縄を体重で引く。
const castHand: Rows = [
  [0, 0.2, -0.36, 1],
  [4, -0.12, -0.46, 1.2],
  [7, -0.2, -0.36, 1.6],
  [9.5, 0.3, -0.24, 1.72],
  [11, 0.6, -0.1, 1.46],
  [15, 0.58, -0.08, 1.32],
  [18, 0.36, -0.2, 1.16],
  [24, 0.14, -0.34, 1.06],
  [30, 0.2, -0.36, 1],
]
const castBody: Rows = [
  [0, 0, 0, 0, 0, 0],
  [4, -0.55, 0, -0.04, -0.08, 0.06],
  [8, -0.95, -0.12, -0.08, -0.12, 0.08],
  [11, 0.45, 0.3, 0.04, 0.2, 0.14],
  [15, 0.4, 0.26, 0.03, 0.18, 0.13],
  [21, -0.35, -0.24, -0.05, -0.16, 0.24],
  [30, 0, 0, 0, 0, 0],
]
const cast: Deed = (p, { act }) => {
  const t = spread(act, 10, 5, 15)
  const [turn, bow, side, ahead, dip] = curve(castBody, t)
  p.hands[0] = path(castHand, t, [0, 0, 0])
  p.elbows[0] = [-0.7, -0.8, 0]
  p.grip[0] = true
  twist(p, turn!, bow!, side!, ahead!, dip!)
  const step = clamp((t - 6) / 4) * clamp((30 - t) / 6)
  p.feet = [
    [mix(0.1, 0.3, step), -0.15, level],
    [mix(-0.12, -0.3, step), 0.15, level + 0.03 * step],
  ]
  p.toes = [
    [0, 0, -0.1],
    [0.4 * step, 0, 0.3],
  ]
  return { tool: 'hand', tall: true, time: 0.08, calm: 0 }
}
const spread = (act: Act, wind: number, hit: number, rest: number) => {
  if (act.t < act.wind) return (act.t / act.wind) * wind
  if (act.t < act.wind + act.hit) return wind + ((act.t - act.wind) / act.hit) * hit
  return wind + hit + clamp((act.t - act.wind - act.hit) / Math.max(0.01, act.rest)) * rest
}
export function twist(
  p: Pose,
  turn: number,
  bow: number,
  side: number,
  ahead: number,
  dip: number,
) {
  const low = turn * 0.45,
    high = turn * 1.05
  p.hips = add(p.hips, [ahead, 0, -dip])
  // 体をひねっても、傾きは相手の方向へ保つ。
  p.hipTurn = add(p.hipTurn, [
    bow * 0.3 * Math.cos(low),
    side * 0.4 - bow * 0.3 * Math.sin(low),
    low,
  ])
  p.spine = add(p.spine, [
    bow * 0.75 * Math.cos(high),
    side * 0.7 - bow * 0.75 * Math.sin(high),
    high - low,
  ])
  // 顔は相手へ向けたままにする。
  p.neck = add(p.neck, [-bow * 0.7, -side * 0.6, -turn * 0.85])
}
// 押し返す。左肩を入れ、腰ごとぶつけて腕を伸ばす。盾があれば盾で押す。
const shoveHand: Rows = [
  [0, 0.26, -0.18, 1.16],
  [4, 0.14, -0.16, 1.2],
  [6, 0.36, -0.1, 1.24],
  [8, 0.62, -0.06, 1.28],
  [11, 0.58, -0.06, 1.24],
  [16, 0.2, -0.28, 1.02],
]
const shove: Deed = (p, { act }) => {
  const t = spread(act, 5, 3, 8)
  const e = clamp((t - 4) / 3) * clamp((16 - t) / 5)
  p.hands[0] = path(shoveHand, t, [0, 0, 0])
  p.hands[1] = [0.12 + 0.12 * e, 0.3, 1.14]
  p.elbows = [
    [-0.4, -1, -0.5],
    [-0.8, 0.8, -0.3],
  ]
  twist(p, 0.35 + e * 0.35, -0.08 + e * 0.42, 0, -0.08 + e * 0.32, 0.08 + e * 0.12)
  p.feet = [
    [mix(0.14, 0.52, ease(e)), -0.12, level + 0.06 * Math.sin(Math.PI * clamp((t - 3) / 4))],
    [-0.2, 0.14, level + 0.04 * e],
  ]
  p.toes = [
    [0, 0, -0.1],
    [0.15 + 0.5 * e, 0, 0.2],
  ]
  return { tool: 'hand', tall: true, time: 0.07, calm: 0 }
}
// 話す。手のひらを見せ、指し、胸に当て、また下ろす。間と手ぶりは人ごとに違える。
const talk: Deed = (p, { m, lamp }) => {
  const t = m.time + (m.seed % 97)
  const say = clamp(wave(t, 0.62) * 2 + 0.7)
  const beat = wave(t, 4.3) * say
  const kind = Math.floor(t / 3.1 + (m.seed % 5)) % 3
  const right: Vec =
    kind === 0
      ? [0.36, 0.2, 1.08 + beat * 0.05]
      : kind === 1
        ? [0.42, 0.08, 1.2 + beat * 0.03]
        : [0.2, 0.02, 1.17 + beat * 0.015]
  p.hands[1] = blend(p.hands[1], right, say * 0.9)
  p.elbows[1] = [-0.6, 0.7, -0.9]
  if (!lamp && kind === 0) p.hands[0] = blend(p.hands[0], [0.32, -0.22, 1.03 - beat * 0.05], say)
  p.spine = add(p.spine, [0.03 + 0.02 * beat, 0, 0.06 * wave(t, 1.1)])
  p.neck = add(p.neck, [0.05 * beat, 0.06 * wave(t, 0.9), 0.08 * wave(t, 1.4)])
  p.grip[1] = kind === 1
  return { tool: 'away', tall: true, time: 0.4, calm: 0.8 }
}
// 怯える。壁際で小さくなり、頭を抱えて震える。
const cower: Deed = (p, { m }) => {
  const shiver = wave(m.time, 41) * 0.007 + wave(m.time, 27) * 0.005
  p.hips = [-0.12, 0, 0.36]
  p.hipTurn = [0.25, 0, 0]
  p.feet = [
    [0.12, -0.12, level],
    [-0.1, 0.14, 0.1],
  ]
  p.toes = [
    [0, 0, -0.1],
    [0.6, 0, 0.1],
  ]
  p.spine = [0.72 + shiver, 0.06, shiver * 3]
  p.neck = [0.46 + shiver * 2, 0.1, 0.12 * wave(m.time, 0.7)]
  p.hands = [
    [0.3 + shiver, -0.13, 1.03],
    [0.24, 0.1 + shiver, 1.08],
  ]
  p.elbows = [
    [0.7, -0.8, -0.7],
    [0.7, 0.8, -0.7],
  ]
  p.grip = [false, false]
  return { tool: 'floor', time: 0.3, calm: 0.3 }
}
// 落ちている物へ片手を伸ばす。低い物ほど深く腰を落とす。寄る間は左足を前へ、右足を後ろへ開く。
// 拾った物は、この姿勢の手の中に現れ、ここから構えへ移る。
const pick: Deed = (p, { s, m, act, lamp }) => {
  const side = s.form?.['side'] === 0 ? 0 : 1,
    y = side ? 1 : -1,
    to = s.look ?? { x: s.x, y: s.y, z: s.z }
  const dx = (to.x - s.x) / m.size,
    dy = (to.y - s.y) / m.size,
    c = Math.cos(m.angle),
    q = Math.sin(m.angle),
    high = clamp((to.z - s.z) / m.size, 0.02, 1.5),
    low = clamp((0.95 - high) / 0.9),
    wide = 0.35 + 0.65 * m.go
  p.hips = [0.06, 0, mix(0.9, 0.46, low)]
  p.hipTurn = [0.45 * low, 0, -0.18 * y * low]
  p.spine = [0.1 + 0.85 * low, 0.1 * y * low, -0.3 * y * low]
  p.neck = [-0.25 * low, 0, 0.1 * y * low]
  p.feet = [
    [mix(0.05, 0.3, low), -0.13, level],
    [mix(-0.05, -0.42, low * wide), 0.13, level + 0.05 * low],
  ]
  p.toes = [
    [0, 0, -0.12],
    [0.75 * low, 0, 0.14],
  ]
  const grasp: Vec = [clamp(dx * c + dy * q, 0.05, 0.85), clamp(dy * c - dx * q, -0.6, 0.6), high]
  const rest: Vec = [mix(0.06, 0.2, low), -0.3 * y, mix(0.84, 0.62, low)]
  const other: Vec = side && lamp ? lampAt(mix(1, 0.72, low)) : rest
  p.hands = side ? [other, grasp] : [grasp, other]
  p.elbows = [
    [-0.7, -0.9, 0.2],
    [-0.7, 0.9, 0.2],
  ]
  p.grip = side ? [lamp, false] : [false, !!s.right]
  p.skirt = 0.08 * low
  if (!s.right) {
    // 地面に寝ていた向きのまま手に入り、剣は抜き身から鞘へ納める。
    const a = (s.form?.['point'] ?? 0) - m.angle
    m.tool.last = { blade: [Math.cos(a), Math.sin(a), 0.05], edge: undefined }
    m.bare = 1
  }
  return { tool: side && s.right ? 'away' : 'hand', time: Math.max(0.12, act.wind - 0.07), calm: 0 }
}

export const deeds: Readonly<Record<string, Deed>> = {
  work,
  sit,
  sleep,
  rise,
  quell,
  drink,
  eat,
  climb,
  pull,
  push,
  row,
  peek,
  caught,
  dodge,
  throw: toss,
  cast,
  shove,
  talk,
  cower,
  pick,
}
