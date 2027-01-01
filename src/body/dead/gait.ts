import { clamp, ease, mix, smooth, TAU } from '../../core/math.ts'
import { trait } from '../../core/rng.ts'
import { between, type Pair, type Pose } from '../core/figure.ts'
import { add, blend, type Vec } from '../core/rig.ts'
import { stride } from '../motion/step.ts'

// 死者の歩き方と走り方。足と手は進む向きを基準に置く。体の寸法は腰の高さ hip だけに頼る。
export type Drive = {
  t: number
  seed: number
  phase: number
  // 歩いている度合い、相手を追っている度合い、首を向ける角度。
  go: number
  hunt: number
  turn: number
  hip: number
  // 位相が一周する間に進む距離（m）。
  cycle: number
}
const ankle = 0.065
export const both = (a: Vec, b: Vec): Pair<Vec> => [a, b]
// 肘や膝のように、左右で対称な向き。
export const mirror = (x: number, y: number, z: number): Pair<Vec> => [
  [x, -y, z],
  [x, y, z],
]
// 溜めてから一気に動かす。滑らかに動き続ける人形に見せない。
const snap = (phase: number, n: number, hold = 0.45) => {
  const u = (phase * n) / TAU,
    k = Math.floor(u)
  const f = clamp((u - k - hold) / (1 - hold))
  return ((k + f * f * (3 - 2 * f)) * TAU) / n
}
// 個体ごとに間隔の違う、短いひきつり。0〜1。
export const twitch = (t: number, seed: number, k: number, every = 2.3) => {
  const u = t / every + trait(seed, k) * 9,
    n = Math.floor(u)
  const f = (u - n - trait(seed + n * 7, k + 40) * 0.8) * every
  return f > 0 && f < 0.28 ? Math.sin((f / 0.28) * Math.PI) : 0
}
export const shiver = (t: number, k: number) =>
  Math.sin(t * 31 + k * 2.1) * 0.6 + Math.sin(t * 47 + k) * 0.4

export const base = (hip: number): Pose => ({
  hips: [0, 0, hip - 0.04],
  hipTurn: [0, 0, 0],
  spine: [0.1, 0, 0],
  neck: [0, 0, 0],
  feet: both([0.04, -0.1, ankle], [-0.06, 0.12, ankle]),
  toes: both([0, 0, -0.1], [0, 0, 0.2]),
  hands: both([0.06, -0.24, 0.66], [0.06, 0.24, 0.66]),
  elbows: mirror(-1, 0.2, -0.3),
  knees: mirror(1, 0.15, 0.1),
  grip: [false, false],
  skirt: 0,
  lock: 0,
  face: 0,
})
type Tread = {
  duty: number
  lift: number
  drags?: [number, number]
  wide?: number
  // 折れた足の番号と、前後のずれ。
  lame?: 0 | 1
  lead?: number
  // 1周期の歩数を増やす倍率。
  quick?: number
}
// 歩幅は一周に進む距離から決め、着いた足を滑らせない。
export function tread(p: Pose, m: Drive, o: Tread) {
  const { duty, lift, drags = [0, 0], wide = 0.1, lame, lead = 0, quick = 1 } = o
  for (const i of [0, 1] as const) {
    const off = (i ? 0 : Math.PI) + (i === lame ? 0.5 : 0)
    const [x, z, toe] = stride(
      m.phase * quick + off,
      (m.cycle / quick) * duty,
      lift,
      duty,
      drags[i],
    )
    const ahead = i === lame ? -0.12 : -0.02 + (i ? -lead : lead)
    p.feet[i] = blend(p.feet[i], [x + ahead, (i ? 1 : -1) * wide, ankle + z], m.go)
    // 折れた足は横を向いたまま、甲で地面をこする。
    p.toes[i] = i === lame ? [0.5, 0.5, 1.15] : [toe * m.go, 0, i ? 0.15 : -0.15]
  }
}
type Beats = {
  // 溜めを挟んだ歩みの波。
  a: number
  b: number
  breath: number
  jerk: number
  tic: number
}
type Manner = (p: Pose, m: Drive, w: Beats) => void

// 折れた足を引き、良い足へ体ごと落ちてから引き上げる。頭は肩に寝たまま。
const lamed: Manner = (p, m, { a, b, jerk }) => {
  const { go, hunt, turn, hip } = m
  tread(p, m, { duty: 0.62, lift: 0.07, drags: [0.1, 1], lame: 1 })
  const drop = clamp(a) * go
  p.hips = [-0.02, -0.06 - 0.05 * a * go, hip - 0.05 - 0.09 * drop]
  p.hipTurn = [0.08, -0.2 * drop, 0.22 * b * go]
  p.spine = [0.2 + 0.25 * drop, -0.24 - 0.2 * drop, 0.1 * b]
  p.neck = [0.1 - hunt * 0.35, 0.95 - 0.2 * drop - jerk * 1.3, turn]
  p.hands = both([0.14 + 0.1 * b * go, -0.26, 0.62 - 0.08 * drop], [0.05 - 0.2 * drop, 0.2, 0.7])
}
// 前へ倒れ込み、足が追い付いて止まる。腕は肩からぶら下がる。
const toppling: Manner = (p, m, { a, b, jerk }) => {
  const { go, hunt, turn, hip } = m
  tread(p, m, { duty: 0.62, lift: 0.05, drags: [0.4, 0.4] })
  const fall = 0.42 + 0.3 * a * go
  p.hips = [-0.06, 0.02 * b, hip - 0.1 - 0.05 * Math.abs(a) * go]
  p.hipTurn = [0.12, 0.05 * b * go, 0.1 * b * go]
  p.spine = [fall, 0.12, 0.12 * a]
  p.neck = [0.35 - hunt * 0.75 - fall * 0.4, 0.35 + jerk * 0.6, turn * 0.8]
  p.hands = both(
    [0.36 + 0.16 * a * go, -0.16 + 0.05 * b, 0.55 + 0.06 * b],
    [0.33 - 0.12 * a * go, 0.2, 0.5 - 0.05 * b],
  )
}
// 背が反り、頭は後ろへ落ちたまま、腹から先に進む。つま先だけで小刻みに歩く。
const arched: Manner = (p, m, { a, b, breath, jerk }) => {
  const { go, hunt, turn, hip } = m
  tread(p, m, { duty: 0.55, lift: 0.07, wide: 0.07 })
  p.toes = mirror(0.75, -0.0, 0)
  p.toes[0] = [0.75, 0, 0.3]
  p.toes[1] = [0.75, 0, -0.3]
  for (const i of [0, 1] as const) {
    const [x, y, z] = p.feet[i]
    p.feet[i] = [x, y, z + 0.07]
  }
  p.hips = [0.1, 0.05 * a * go, hip - 0.02 + 0.02 * b * go]
  p.hipTurn = [-0.28, 0.08 * a * go, 0.16 * b * go]
  p.spine = [-0.42 + 0.05 * breath, 0.14 * a * go, 0.1 * b]
  p.neck = [mix(-0.95, -0.35, hunt) + jerk * 0.5, 0.55 + 0.1 * a, turn * 0.6]
  p.hands = both(
    [-0.2 + 0.05 * a, -0.27, 0.72 + 0.03 * b],
    [-0.24 - 0.05 * a, 0.25, 0.7 - 0.03 * b],
  )
  p.elbows = mirror(-0.8, 0.7, 0)
}
// 膨れた体を左右へ放り出すように運ぶ。
const waddling: Manner = (p, m, { a, b, breath, tic }) => {
  const { go, hunt, turn, hip } = m
  tread(p, m, { duty: 0.64, lift: 0.07, drags: [0.1, 0.1], wide: 0.16 })
  p.hips = [0, 0.09 * a * go, hip - 0.05 + 0.03 * Math.abs(b) * go]
  p.hipTurn = [-0.05, -0.16 * a * go, 0.2 * b * go]
  p.spine = [0.02 + 0.03 * breath, 0.34 * a * go + 0.06, 0.16 * b * go]
  p.neck = [0.3 - hunt * 0.3, -0.3 * a * go + 0.25 + tic * 0.6, turn]
  p.hands = both(
    [0.12 + 0.14 * b * go, -0.4 - 0.05 * a, 0.72],
    [0.12 - 0.14 * b * go, 0.38 - 0.05 * a, 0.74],
  )
  p.elbows = mirror(-0.7, 0.8, -0.2)
}
// 腰から折れ、片手の甲を地面に引きずる。もう一方の手は何かを探して上がる。
const folded: Manner = (p, m, { a, b, jerk, tic }) => {
  const { go, hunt, turn, hip } = m
  tread(p, m, { duty: 0.66, lift: 0.05, drags: [0.3, 0.2], wide: 0.12 })
  p.hips = [-0.12, 0.03 * a, hip - 0.16]
  p.hipTurn = [0.35, 0.1 * a * go, 0.12 * b * go]
  p.spine = [0.75 + 0.08 * a * go, 0.3, -0.15 + 0.1 * b]
  p.neck = [-0.75 - 0.25 * hunt + jerk * 0.3, -0.5 + tic * 0.4, turn * 0.7]
  p.hands = both([0.62 + 0.08 * b * go, -0.24, 0.72 + 0.1 * a], [0.28 - 0.06 * a * go, 0.24, 0.12])
}
// 数歩ごとに足がもつれ、両腕を回して踏みとどまる。
const stumbling: Manner = (p, m, { b, jerk }) => {
  const { go, turn, hip, phase } = m
  tread(p, m, { duty: 0.56, lift: 0.1, wide: 0.12 })
  const u = phase / TAU / 2,
    trip = clamp((u - Math.floor(u) - 0.55) / 0.45)
  const e = Math.sin(trip * Math.PI) * go
  p.hips = [-0.04 + 0.1 * e, 0.05 * b, hip - 0.07 - 0.14 * e]
  p.hipTurn = [0.1 + 0.25 * e, 0.1 * b * go, 0.2 * b * go]
  p.spine = [0.18 + 0.6 * e, 0.2 * b * go, -0.2 * b * go]
  p.neck = [0.25 - 0.7 * e, -0.45 + jerk * 0.8, turn]
  p.hands = both(
    [0.12 - 0.5 * e, -0.27 - 0.3 * e, 0.66 + 0.66 * e],
    [0.1 + 0.52 * e, 0.27 + 0.16 * e, 0.66 + 0.32 * e],
  )
}
// 体を横へ向けたまま、足を寄せて進む。顔だけが進む先を向く。
const sidling: Manner = (p, m, { a, b, tic }) => {
  const { go, turn, hip, phase, cycle } = m
  const way = 1.25
  p.face = way
  for (const i of [0, 1] as const) {
    const [x, z] = stride(phase + (i ? 0 : Math.PI * 0.9), cycle * 0.62, 0.06, 0.62)
    // 左足が先に出て、右足が後から寄る。
    p.feet[i] = blend([i ? -0.1 : 0.12, 0, ankle], [x + (i ? -0.13 : 0.15), 0.02, ankle + z], go)
    p.toes[i] = [0, 0, i ? 0.25 : -0.2]
  }
  p.knees = both([0.6, 0.9, 0], [0.1, 1, 0])
  p.hips = [0, 0, hip - 0.08 - 0.03 * Math.abs(a) * go]
  p.hipTurn = [0.06, 0.1 * a * go, way]
  p.spine = [0.22, -0.26 + 0.12 * b * go, -0.35]
  p.neck = [-0.05, 0.3 + tic * 0.5, -0.8 + turn * 0.7]
  p.hands = both([0.34 + 0.05 * a, 0.0, 0.78 + 0.05 * b], [-0.3, 0.16, 0.6])
  p.elbows = both([0, -0.6, -0.8], [-0.8, -0.5, -0.3])
}
// 背を向けて後ろ向きに進む。首だけが真後ろへ捩れ、こちらを見ている。
const backward: Manner = (p, m, { a, b, breath }) => {
  const { go, turn, hip, phase, cycle } = m
  p.face = Math.PI
  for (const i of [0, 1] as const) {
    const [x, z, toe] = stride(phase + (i ? 0 : Math.PI), cycle * 0.6, 0.08, 0.6)
    const y = i ? -0.1 : 0.1
    p.feet[i] = blend([i ? 0.05 : -0.05, y, ankle], [x, y, ankle + z], go)
    p.toes[i] = [-toe * 0.5 * go, 0, i ? 0.2 : -0.2]
  }
  p.knees = both([-1, 0.15, 0], [-1, -0.15, 0])
  p.hips = [-0.02, 0.03 * a * go, hip - 0.07 - 0.03 * Math.abs(a) * go]
  p.hipTurn = [0.04, 0.1 * a * go, Math.PI]
  p.spine = [0.12 + 0.03 * breath, 0.1 * b * go, 0.35]
  p.neck = [0.12, 0.35, 2.35 + turn * 0.5]
  p.hands = both([-0.02 - 0.12 * b * go, 0.27, 0.66], [-0.02 + 0.12 * b * go, -0.27, 0.66])
  p.elbows = both([1, 0.3, -0.3], [1, -0.3, -0.3])
}
// 手足を床に突き、腰を頭より高くして進む。
const quadruped: Manner = (p, m, { a, b, jerk }) => {
  const { go, turn, hip, phase, cycle } = m
  for (const i of [0, 1] as const) {
    const side = i ? 1 : -1
    const [x, z, toe] = stride(phase + (i ? 0 : Math.PI), cycle * 0.64, 0.09, 0.64)
    p.feet[i] = blend([-0.32, side * 0.16, ankle], [x - 0.34, side * 0.16, ankle + z], go)
    p.toes[i] = [0.35 + toe * 0.5 * go, 0, side * 0.35]
    const [u, w] = stride(phase + (i ? Math.PI * 0.8 : -0.2), cycle * 0.64, 0.13, 0.64)
    p.hands[i] = blend([0.46, side * 0.2, 0.06], [u + 0.42, side * 0.2, 0.06 + w], go)
  }
  p.hips = [-0.32, 0.03 * a * go, hip * 0.74 + 0.03 * b * go]
  p.hipTurn = [0.95, 0.12 * a * go, 0.14 * b * go]
  p.spine = [0.4, 0.12, -0.16 * b * go]
  p.neck = [-0.95 + jerk * 0.3, 0.3 + jerk * 0.6, turn]
  p.elbows = mirror(-0.7, 1, 0.3)
  p.knees = mirror(1, 0.8, 0.2)
}
// 膝から下だけで細かく急ぎ、止まると体が前へ残る。胴と腕は棒のように動かない。
const scurrying: Manner = (p, m, { tic }) => {
  const { t, go, turn, hip } = m
  tread(p, m, { duty: 0.56, lift: 0.05, wide: 0.06, quick: 2 })
  const rattle = shiver(t, 4) * go
  p.hips = [-0.02, 0.012 * rattle, hip - 0.05]
  p.hipTurn = [0.02, 0, 0]
  p.spine = [0.06 + 0.16 * (1 - go), 0.03 * rattle, 0]
  p.neck = [0.42 - 0.3 * m.hunt, 0.12 * rattle + tic * 0.7, turn]
  p.hands = both([0.02, -0.215, 0.62], [0.02, 0.215, 0.62])
  p.elbows = mirror(-0.4, 1, 0)
}
// いつも同じ足だけを前へ出し、もう片方を引き寄せる。片腕は顔を隠して上がったまま。
const hitching: Manner = (p, m, { a, b, breath, jerk }) => {
  const { go, turn, hip } = m
  tread(p, m, { duty: 0.66, lift: 0.06, drags: [0, 0.8], lead: 0.13 })
  const heave = clamp(-a) * go
  p.hips = [0.02, -0.05, hip - 0.07 - 0.07 * heave]
  p.hipTurn = [0.05, 0.12, 0.45 + 0.1 * b * go]
  p.spine = [0.16 + 0.12 * heave, 0.22, -0.25]
  p.neck = [0.3, 0.35 + jerk * 0.5, -0.15 + turn]
  p.hands = both([0.25, 0.02, 1.36 + 0.02 * breath], [-0.12 - 0.08 * heave, 0.28, 0.62])
  p.elbows = both([0.3, -1, -0.5], [-1, 0.4, -0.2])
}
// 背筋を伸ばした、生きた人に近い歩き。ただし同じ側の手と足が一緒に出て、首は真上を向く。
const mimicking: Manner = (p, m, { breath, jerk }) => {
  const { go, hunt, turn, hip, phase } = m
  tread(p, m, { duty: 0.6, lift: 0.1, wide: 0.08 })
  const c = Math.cos(phase) * go
  p.hips = [0, 0.03 * Math.sin(phase) * go, hip - 0.035]
  p.hipTurn = [0, 0, 0.12 * c]
  p.spine = [-0.03 + 0.02 * breath, 0, 0.1 * c]
  p.neck = [mix(-1.05, -0.2, hunt) + jerk * 0.9, 0.12, turn]
  p.hands = both([0.04 - 0.3 * c, -0.23, 0.68], [0.04 + 0.3 * c, 0.23, 0.68])
}
const manners = {
  lamed,
  toppling,
  arched,
  waddling,
  folded,
  stumbling,
  sidling,
  backward,
  quadruped,
  scurrying,
  hitching,
  mimicking,
} as const
export type Way = keyof typeof manners

export function shamble(way: Way, m: Drive): Pose {
  const { t, seed, hunt } = m
  const ph = snap(m.phase, 4, 0.4)
  const p = base(m.hip)
  const w: Beats = {
    a: Math.sin(ph),
    b: Math.cos(ph),
    breath: Math.sin(t * 1.3 + seed),
    jerk: twitch(t, seed, 3),
    tic: twitch(t, seed, 5, 3.1),
  }
  manners[way](p, m, w)
  if (hunt < 0.01) return p
  if (way !== 'quadruped') {
    // 相手に気づくと、震えながら片腕ずつ伸ばす。指先は顔より先に出す。
    const first = seed % 2 ? 1 : 0
    for (const i of [0, 1] as const) {
      const far = i === first
      p.hands[i] = blend(
        p.hands[i],
        [
          0.6 + 0.03 * shiver(t, i),
          (i ? 0.13 : -0.13) + 0.06 * w.a,
          (far ? 1.32 : 0.98) + 0.03 * shiver(t, i + 2),
        ],
        hunt * (far ? 0.95 : 0.55),
      )
    }
  }
  // 追う間は、体がどれだけ崩れても顔を上げて相手へ向ける。
  const tilt = clamp(p.neck[1] + p.spine[1], -0.9, 0.9)
  p.neck = blend(p.neck, [-0.45, tilt, m.turn], hunt)
  p.lock = hunt
  return p
}

type Dash = (p: Pose, m: Drive, a: number, b: number, wild: (k: number) => number) => void
const flail = (m: Drive, i: number) => Math.sin(m.phase * 1.5 + i * 2.6 + m.seed)
// 胴を地面と平行まで倒し、腕は後ろへ流したまま、脚だけで突っ込む。
const diving: Dash = (p, m, a, b, wild) => {
  p.hips = [-0.16, 0.05 * a, m.hip - 0.14 - 0.05 * Math.abs(a)]
  p.hipTurn = [0.45, 0.14 * b + wild(1) * 0.2, 0.25 * b]
  p.spine = [0.85 + 0.12 * a, wild(2) * 0.45, -0.3 * b]
  p.neck = [-0.3, 0.4 * wild(3) + 0.08 * shiver(m.t, 2), m.turn]
  p.hands = both(
    [-0.5 + 0.16 * flail(m, 0), -0.36 - 0.1 * flail(m, 1), 1.0 + 0.26 * flail(m, 2)],
    [-0.42 + 0.16 * flail(m, 3), 0.4 + 0.1 * flail(m, 4), 1.05 + 0.26 * flail(m, 5)],
  )
  p.elbows = mirror(0.1, 1, 0.6)
}
// 四つ足で駆ける。両手で地面を掻き、腰を頭より高く跳ね上げる。
const galloping: Dash = (p, m, a, b, wild) => {
  const { phase, cycle, hip } = m
  for (const i of [0, 1] as const) {
    const side = i ? 1 : -1
    const [x, z, toe] = stride(phase + Math.PI + (i ? 0.5 : 0), cycle * 0.36, 0.26, 0.36)
    p.feet[i] = [x - 0.42, side * 0.17, ankle + z]
    p.toes[i] = [toe + 0.4, 0, 0]
    const [u, w] = stride(phase + (i ? 0.7 : 0), cycle * 0.36, 0.42, 0.36)
    p.hands[i] = [u + 0.52, side * 0.2, 0.1 + w]
  }
  p.hips = [-0.36, 0.03 * b, hip * 0.72 + 0.12 * Math.sin(phase + 0.6)]
  p.hipTurn = [0.95 + 0.22 * a, wild(1) * 0.3, 0.1 * b]
  p.spine = [0.42 - 0.35 * a, wild(2) * 0.35, -0.12 * b]
  p.neck = [-0.25, 0.25 + 0.2 * wild(3), m.turn]
  p.elbows = mirror(-0.7, 0.9, 0.3)
  p.knees = mirror(1, 0.6, 0.2)
}
// 背骨が横へ折れ、片手で地面を突きながら走る。頭は真横に寝て、目だけがこちらを向く。
const careening: Dash = (p, m, a, b) => {
  const jab = clamp(b)
  p.hips = [-0.06, -0.12 + 0.05 * a, m.hip - 0.18 - 0.07 * Math.abs(a)]
  p.hipTurn = [0.25, 0.3 + 0.1 * a, 0.3 * b]
  p.spine = [0.4, 0.75 + 0.14 * a, 0.35 * a]
  p.neck = [-0.2, 1.1 + 0.1 * shiver(m.t, 1), m.turn]
  p.hands = both(
    [0.3 + 0.25 * flail(m, 0), -0.5, 1.15 + 0.3 * flail(m, 1)],
    [0.42 - 0.6 * (1 - jab), 0.5, 0.1 + 0.3 * (1 - jab)],
  )
  p.elbows = both([-0.4, -1, 0.4], [-0.8, 0.8, 0.2])
}
// 折れた脚で跳ねる。着くたびに腰まで沈み、腕を振り回して起き直る。
const bounding: Dash = (p, m, a, b) => {
  const sink = clamp(a) ** 2
  const [x, , z] = p.feet[1]
  p.feet[1] = [x * 0.7 - 0.12, 0.2, Math.max(ankle, z - 0.14)]
  p.toes[1] = [0.5, 0.6, 1.3]
  p.hips = [0.02, -0.08 + 0.13 * b, m.hip - 0.06 - 0.24 * sink]
  p.hipTurn = [0.2 + 0.2 * sink, -0.3 * sink, 0.45 * b]
  p.spine = [0.45 + 0.5 * sink, 0.35 - 0.6 * sink, -0.4 * b]
  p.neck = [-0.3, 0.35 * b, m.turn]
  p.hands = both(
    [0.35 * b - 0.05, -0.55 - 0.1 * a, 1.15 + 0.35 * a],
    [-0.3 * b + 0.15, 0.6, 1.1 - 0.45 * a],
  )
  p.elbows = mirror(-0.5, 1, 0.5)
}
const dashes = [diving, galloping, careening, bounding] as const
// 走り。頭は相手に据えたまま、体だけが速さに付いていけずに崩れる。
export function bolt(style: number, m: Drive): Pose {
  const { seed, phase, cycle } = m
  const n = Math.floor(phase / TAU)
  const wild = (k: number) => trait(seed + n * 13, k) - 0.5
  const p = base(m.hip)
  p.lock = 1
  p.knees = mirror(1, 0.3, 0.3)
  for (const i of [0, 1] as const) {
    const [x, z, toe] = stride(phase + (i ? 0 : Math.PI), cycle * 0.34, 0.34, 0.34)
    p.feet[i] = [x - 0.1, (i ? 0.1 : -0.1) + wild(i + 4) * 0.12, ankle + z]
    p.toes[i] = [toe, 0, 0]
  }
  const dash = dashes[style % dashes.length]!
  dash(p, m, Math.sin(phase), Math.cos(phase), wild)
  // 数歩に一度つんのめり、手をついてそのまま駆け続ける。
  if (dash !== galloping && trait(seed + n * 13, 9) < 0.3) {
    const e = Math.sin((phase - n * TAU) / 2) ** 2
    p.hips = [p.hips[0] - 0.05, p.hips[1], p.hips[2] - 0.3 * e]
    p.spine = [mix(p.spine[0], 1.05, e), p.spine[1], p.spine[2]]
    p.hands = both(
      blend(p.hands[0], [0.75, -0.25, 0.1], e),
      blend(p.hands[1], [0.62, 0.28, 0.1], e),
    )
  }
  return p
}

// 走り出す前。動きが止まり、首だけが先に回る。最後に腰を沈めて溜める。
// near は溜めの進み具合。0で気づいた瞬間、1で走り出す。
export function rouse(m: Drive, near: number, full: number): Pose {
  const { t, hip, seed } = m
  const e = clamp((near - 0.62) / 0.38) ** 2
  const s = shiver(t, 3) * 0.02 * (1 - e)
  const still = base(hip)
  still.hips = [-0.03, 0.03, hip - 0.05]
  still.hipTurn = [0.05, 0.08, 0.12]
  still.spine = [0.2 + s, 0.16, -0.1]
  still.neck = [-0.35, 0.55 * (seed % 2 ? 1 : -1), full]
  still.feet = both([0.08, -0.1, ankle], [-0.1, 0.12, ankle])
  still.toes = both([0, 0, -0.1], [0, 0, 0.3])
  still.hands = both([0.1, -0.24, 0.6 + s], [0.05, 0.25, 0.58 - s])
  const coiled: Pose = {
    ...still,
    hips: [-0.18, 0, hip * 0.62],
    hipTurn: [0.5, 0, 0],
    spine: [0.7, 0, 0],
    neck: [0, 0.2, full * 0.4],
    lock: 1,
    hands: both([0.36, -0.28, 0.12], [0.3, 0.3, 0.14]),
  }
  return between(still, coiled, e)
}
// 跳ぶ前の溜め。片手を地面に突き、腰を高く残して体を縮める。
export function coil(m: Drive): Pose {
  const s = 0.03 * shiver(m.t, 9)
  return {
    ...base(m.hip),
    hips: [-0.24, 0, m.hip * 0.6],
    hipTurn: [0.5, -0.25, 0],
    spine: [0.75, -0.2, 0],
    neck: [-0.95, 0.15, m.turn],
    feet: both([-0.5, -0.17, ankle + 0.05], [0.06, 0.18, ankle]),
    toes: both([0.7, 0, 0], [0, 0, 0.2]),
    hands: both([0.42, -0.16 + s, 0.06], [-0.55, 0.42, 0.95 + s]),
    elbows: both([-0.4, -1, 0.3], [-0.6, 0.6, 0.6]),
    knees: mirror(1, 0.45, 0.1),
    lock: 1,
  }
}
// 跳んだ勢いのまま膝と両手で滑り、すぐには立てない。
export function skid(m: Drive): Pose {
  const s = 0.03 * shiver(m.t, 7)
  return {
    ...base(m.hip),
    hips: [0, 0, m.hip * 0.42],
    hipTurn: [0.95, 0.12, 0],
    spine: [0.45, 0.1, 0],
    neck: [0.25 + s, 0.35, 0.2],
    feet: both([-0.62, -0.2, ankle], [-0.4, 0.2, ankle]),
    toes: both([1.1, 0, 0], [0.9, 0, 0]),
    hands: both([0.62, -0.3, 0.05], [0.48, 0.34, 0.05]),
    elbows: mirror(-0.3, 1, 0.4),
    knees: mirror(1, 0.4, -0.4),
    lock: 1,
  }
}
// 全速から跳びかかる。体を伸ばして宙に浮き、両手と口から先に届く。
export function pounce(m: Drive): Pose {
  const s = 0.04 * shiver(m.t, 6)
  return {
    ...base(m.hip),
    hips: [0.05, 0, m.hip * 0.98],
    hipTurn: [0.75, 0.1, 0],
    spine: [0.5, 0, 0.1],
    neck: [-0.35, 0.3, 0],
    feet: both([-0.75, -0.14, 0.42], [-0.5, 0.16, 0.2]),
    toes: both([1.2, 0, 0], [1, 0, 0]),
    hands: both([0.95 + s, -0.2, 1.3], [0.98 - s, 0.22, 1.12]),
    elbows: mirror(-0.3, 1, 0.3),
    knees: mirror(1, 0.3, -0.3),
    lock: 1,
  }
}
// 走り終えて立ち尽くす。背と肩だけが大きく上下し、顔は相手から離さない。
export function spent(m: Drive): Pose {
  const { t, hip, turn } = m
  const heave = Math.sin(t * 7)
  return {
    ...base(hip),
    hips: [-0.1, 0.02, hip - 0.13],
    hipTurn: [0.22, 0.05, 0],
    spine: [0.62 + 0.09 * heave, 0.2, 0.1],
    neck: [-0.35 - 0.08 * heave, 0.4 + twitch(t, m.seed, 7, 1.1) * 0.8, turn],
    feet: both([0.12, -0.16, ankle], [-0.14, 0.17, ankle]),
    toes: both([0, 0, -0.2], [0, 0, 0.5]),
    hands: both([0.32, -0.26, 0.4 + 0.05 * heave], [0.2, 0.3, 0.36 + 0.05 * heave]),
    elbows: mirror(-0.8, 0.8, 0.1),
    knees: mirror(1, 0.3, 0.1),
    lock: 1,
  }
}
// 壁へ額を付けて立つ。時々、額を離しては、また打ち付ける。壁がなければ、うなだれて立つ。
export function brow(m: Drive, wall: boolean): Pose {
  const { t, hip, seed } = m,
    u = (t * 0.16 + trait(seed, 21)) % 1,
    knock = wall && u > 0.8 ? Math.sin(((u - 0.8) / 0.2) * Math.PI * 3) ** 2 : 0,
    breath = Math.sin(t * 1.5 + seed)
  return {
    ...base(hip),
    hips: [-0.06, 0, hip - 0.05],
    hipTurn: [0.06, 0, 0],
    spine: [(wall ? 0.2 : 0.3) - 0.07 * knock + 0.015 * breath, 0.04, 0],
    neck: [0.5 - 0.16 * knock, 0.1 * (seed % 2 ? 1 : -1), 0.05 * twitch(t, seed, 5)],
    feet: both([-0.02, -0.12, ankle], [-0.1, 0.13, ankle]),
    hands: both([0.06, -0.27, 0.62 + 0.01 * breath], [0.03, 0.28, 0.6]),
    elbows: mirror(-0.9, 0.4, 0),
    knees: mirror(1, 0.15, 0),
    lock: 0,
  }
}
// 倒れた姿。うつ伏せと横倒しを個体で分ける。
export function laid(seed: number): Pose {
  const side = trait(seed, 11) > 0.5,
    u = trait(seed, 12),
    v = trait(seed, 13)
  return {
    ...base(0.9),
    hips: [-0.05, 0, side ? 0.15 : 0.11],
    hipTurn: [1.5, side ? 0.9 : 0.06, (u - 0.5) * 0.3],
    spine: [side ? 0.2 : 0, 0.15 * (u - 0.5), (v - 0.5) * 0.5],
    neck: [side ? 0.4 : -0.15, u - 0.5, (v - 0.5) * 1.6],
    feet: both([-0.8 + u * 0.35, -0.15 - u * 0.2, 0.06], [-0.88 + v * 0.1, 0.14 + v * 0.12, 0.06]),
    toes: both([1.3, 0, 0], [1.45, 0, 0.5]),
    hands: both([0.45 + v * 0.45, -0.34 - 0.2 * u, 0.05], [0.1 + u * 0.3, 0.38 + 0.16 * v, 0.05]),
    elbows: mirror(-0.2, 1, 0.2),
    knees: side ? both([0.7, -1, 0.1], [0.7, -1, 0.1]) : mirror(0, 1, 0.25),
  }
}
// 起き上がる。手足を突いて腰から先に吊り上がり、頭は最後まで逆さに垂れる。e は0〜1。
export function risingUp(m: Drive, e: number, to: Pose): Pose {
  const s = shiver(m.t, 5) * 0.025
  const arch: Pose = {
    ...to,
    hips: [-0.12, 0, m.hip * 0.86],
    hipTurn: [1.05, 0.12, 0],
    spine: [0.95 + s, 0.1, 0.1],
    neck: [0.7, 0.3 + s * 4, 0.2],
    feet: both([-0.28, -0.16, ankle], [-0.42, 0.17, ankle]),
    hands: both([0.5, -0.26, 0.06], [0.42, 0.28, 0.06]),
    face: 0,
    lock: 0,
  }
  return e < 0.5
    ? between(laid(m.seed), arch, ease(e / 0.5))
    : between(arch, to, ease(clamp((e - 0.55) / 0.45)))
}
// 掴む動き。wind でのけぞって胸と口を開き、fall で体ごと落ちてくる。
export function seize(p: Pose, m: Drive, wind: number, fall: number): Pose {
  let out = p
  if (wind > 0.01)
    out = between(
      out,
      {
        ...p,
        hips: [-0.12, 0, m.hip - 0.12],
        hipTurn: [-0.1, 0, 0],
        spine: [-0.38, 0.1, 0.25],
        neck: [-0.5 + 0.05 * shiver(m.t, 9), 0.35, 0],
        hands: both([0.22, -0.42, 1.55], [0.12, 0.4, 1.78]),
        elbows: mirror(-0.5, 1, -0.2),
        knees: mirror(1, 0.15, 0.1),
        face: 0,
      },
      wind,
    )
  if (fall > 0.01)
    out = between(
      out,
      {
        ...p,
        hips: [0.2, 0, m.hip - 0.24],
        hipTurn: [0.3, 0, 0],
        spine: [0.85, 0, -0.2],
        neck: [-0.1, 0.3, 0],
        hands: both([0.8, -0.1, 0.85], [0.85, 0.12, 0.95]),
        knees: mirror(1, 0.15, 0.1),
        face: 0,
      },
      fall * fall * (3 - 2 * fall),
    )
  return out
}
// 相手に組み付いたまま、体重を掛けて揺さぶる。
export function mauling(p: Pose, m: Drive): Pose {
  const shake = Math.sin(m.t * 13),
    pull = Math.sin(m.t * 5)
  return {
    ...p,
    hips: [0.1, 0.03 * pull, m.hip - 0.12],
    hipTurn: [0.22, 0, 0],
    spine: [0.4 + 0.06 * shake, 0.08 * pull, 0.12 * shake],
    neck: [0.15 + 0.14 * shake, 0.35 * pull, 0.1 * shake],
    lock: 0,
    face: 0,
    feet: both([0.2, -0.14, ankle], [-0.32, 0.16, ankle]),
    toes: both([0, 0, -0.1], [0.4, 0, 0.2]),
    hands: both([0.5, -0.17 + 0.02 * shake, 1.24], [0.5, 0.17 + 0.02 * shake, 1.16]),
    elbows: mirror(-0.3, 1, -0.4),
    knees: mirror(1, 0.15, 0.1),
  }
}
// 鼓動の瞬間。ひきつりが止まり、背と首が反って、指の先まで固まる。
export function stiffen(p: Pose, m: Drive, k: number): Pose {
  const s = shiver(m.t, 8) * 0.012
  return between(
    p,
    {
      ...p,
      hips: [p.hips[0] * 0.6, p.hips[1] * 0.5, mix(p.hips[2], m.hip - 0.02, 0.6)],
      hipTurn: blend(p.hipTurn, [-0.08, 0, p.hipTurn[2]], 0.7),
      spine: [mix(p.spine[0], -0.2, 0.75) + s, p.spine[1] * 0.4, p.spine[2]],
      neck: [mix(p.neck[0], -0.85, 0.8), p.neck[1] * 0.4 + s * 2, p.neck[2]],
      hands: both(
        blend(p.hands[0], [-0.06, -0.33, 0.7 + s], 0.7),
        blend(p.hands[1], [-0.06, 0.33, 0.7 - s], 0.7),
      ),
      lock: p.lock * 0.3,
    },
    k,
  )
}
// 地面に打った鼓動が解ける直前。手が一度跳ね、首がかくりと戻る。足はその場に残す。
export function stir(p: Pose, left: number, seed: number): Pose {
  const t = 0.82 - left - 0.12 * trait(seed, 4)
  if (t <= 0) return p
  const side = seed % 2 ? 1 : -1,
    jerk = smooth(0, 0.08, t) * smooth(0.25, 0.1, t),
    turn = smooth(0.31, 0.42, t) - 0.3 * smooth(0.45, 0.54, t) + 0.4 * smooth(0.58, 0.68, t),
    lift = 0.12 * jerk + 0.08 * turn
  return {
    ...p,
    neck: add(p.neck, [0.44 * turn, 0.29 * turn * side, 0]),
    hands: both(
      add(p.hands[0], [0.09 * turn, -0.04 * jerk, side < 0 ? lift : lift * 0.45]),
      add(p.hands[1], [0.09 * turn, 0.04 * jerk, side > 0 ? lift : lift * 0.45]),
    ),
  }
}
// 音を聞いて立ち止まる。震えも仕事も止み、背が伸び、顔だけが上がる。
export function hark(p: Pose, m: Drive): Pose {
  return {
    ...p,
    hips: [0, 0, m.hip - 0.03],
    hipTurn: [0, 0, 0],
    spine: [-0.03, 0, 0],
    neck: [-0.22, 0.12, m.turn],
    hands: both([0.03, -0.23, 0.7], [0.03, 0.23, 0.7]),
    lock: 0,
    face: 0,
  }
}
