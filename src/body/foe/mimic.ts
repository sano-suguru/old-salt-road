import { clamp, ease as smooth, mix, TAU } from '../../core/math.ts'
import { trait } from '../../core/rng.ts'
import { advance, approach, gaze, type Puppet } from '../core/puppet.ts'
import {
  add,
  along,
  at,
  blend,
  bone,
  chain,
  frame,
  reach,
  sub,
  type Frame,
  type Vec,
} from '../core/rig.ts'
import { trail } from '../core/sway.ts'
import type { Dress, Volumes } from '../core/volume.ts'
import type { Body } from '../index.ts'
import type { Row } from '../motion/curve.ts'
import type { Drawn } from '../motion/human.ts'
import type { Subject } from '../subject.ts'
import { dressed, pulsing, struck } from './giant-brute.ts'
import { chin, lips, tress } from './giant-mimic.ts'
import { phased, rung } from './giant-pose.ts'
import { both, memory, planted, tread, type Foot } from './giant-step.ts'

// 声を真似るもの。髪の束を柱のように突いて立ち、冠から多くの口を吊る。
// 髪を切られるほど（form.hair が減るほど）低く下がり、奥の喉が見える。
// form.hidden=1 では口を引き上げ、髪を真っ直ぐ垂らして木に紛れる。
type State = {
  feet: Foot[]
  last: number[]
  from: number[]
  mode: string
  since: number
  hair: number
  hidden: number
}
const recall = memory((): State => ({
  feet: [],
  last: [],
  from: [],
  mode: '',
  since: -9,
  hair: -1,
  hidden: 0,
}))
// 高さ、前へ倒す、右へ傾ける、右へ回す、髪の広がり、口の開き、口を前へ集める度合い、鞭の横、鞭の上下、巻き、伸び、左の鞭も使う度合い
const rest = [0, 0.05, 0, 0, 0, 0.28, 0, 0.5, -1.35, 0.1, 0.55, 0]
const acts: Record<string, readonly Row[]> = {
  // 口が一斉に閉じて前へ集まり、髪が膨らんでから声を出す。
  call: [
    [0, ...rest],
    [0.5, -0.25, 0.12, 0, 0, -0.5, -0.05, 0.7, 0.5, -1.35, 0.1, 0.5, 0],
    [0.92, -0.32, 0.16, 0, 0, -0.6, -0.05, 1, 0.5, -1.35, 0.1, 0.5, 0],
    [1.15, 0.3, -0.12, 0, 0, 1.0, 1.1, 1.1, 0.9, -0.6, 0.1, 0.6, 1],
    [2, 0.25, -0.1, 0, 0, 0.85, 1.0, 1, 0.9, -0.7, 0.1, 0.6, 1],
    [3, ...rest],
  ],
  // 髪の縄を頭の上まで振り上げ、斜めに打ち下ろす。
  lash: [
    [0, ...rest],
    [0.55, 0.1, -0.1, 0.12, 0.35, 0.2, 0.3, 0, 1.5, 0.9, 0.12, 0.9, 0],
    [0.88, 0.15, -0.16, 0.16, 0.5, 0.25, 0.4, 0, 2.2, 1.15, 0.2, 1, 0],
    [1.12, -0.1, 0.18, -0.05, -0.15, 0.1, 0.5, 0.2, 0.45, -0.1, -0.02, 1.1, 0],
    [1.7, -0.15, 0.2, -0.1, -0.5, 0.1, 0.4, 0.2, -1.1, -0.42, -0.04, 1.05, 0],
    [2.3, -0.1, 0.14, -0.06, -0.3, 0, 0.2, 0, -0.9, -0.9, 0.05, 0.8, 0],
    [3, ...rest],
  ],
  // 左右の縄を低く引いてから前へ伸ばし、巻き取って喉へ寄せる。
  snatch: [
    [0, ...rest],
    [0.6, -0.4, 0.2, 0, 0, -0.3, 0, 0.2, 1.7, -0.7, 0.24, 0.75, 1],
    [0.9, -0.5, 0.24, 0, 0, -0.4, 0, 0.3, 1.9, -0.65, 0.3, 0.75, 1],
    [1.2, -0.2, 0.22, 0, 0, 0.2, 0.6, 0.3, 0.12, -0.42, 0.0, 1.35, 1],
    [1.7, -0.2, 0.15, 0, 0, 0.2, 0.8, 0.2, 0.1, -0.4, 0.05, 1.2, 1],
    [2.2, 0.1, -0.12, 0, 0, 0.3, 1, 0.3, 0.3, -0.35, 0.5, 0.75, 1],
    [3, ...rest],
  ],
  // 髪を切られて縮み上がり、口がばらばらに叫ぶ。
  recoil: [
    [0, ...rest],
    [0.5, 0.55, -0.3, 0.1, 0.3, 0.7, 1, -0.2, 1.4, 0.3, 0.3, 0.7, 1],
    [1, 0.5, -0.32, -0.1, 0.2, 0.8, 1.1, -0.2, 1.5, 0.4, 0.35, 0.7, 1],
    [1.5, -0.7, 0.1, 0.12, 0, 0.3, 0.7, 0, 0.8, -1, 0.1, 0.55, 1],
    [2, -0.5, 0.05, -0.05, 0, 0.1, 0.4, 0, 0.7, -1.2, 0.1, 0.55, 0.6],
    [3, ...rest],
  ],
}
const reeling = [-0.6, 0.3, 0.2, 0.3, 0.3, 0.8, 0, 0.8, -1.1, 0.1, 0.55, 0.5]
const gone = [-2.05, 0.35, 0.25, 0.2, 0.5, 0.6, 0, 1.0, -0.75, 0.06, 0.8, 1]
function pick(s: Subject, m: Puppet, k: State): number[] {
  const live = s.dead === undefined
  const keys = s.act && acts[s.act.name]
  const mode = !live ? 'dead' : (s.stagger ?? 0) > 0 ? 'reel' : keys ? s.act!.name : 'live'
  if (mode !== k.mode) {
    k.from = k.last
    k.since = k.mode ? m.time : -9
    k.mode = mode
  }
  let to = [...rest]
  if (mode === 'dead') to = [...gone]
  else if (mode === 'reel') to = [...reeling]
  else if (keys) to = rung(phased(s.act!), keys)
  if (live) {
    const hush = keys ? 0 : 1
    to[0]! += 0.08 * Math.sin(m.time * 0.8 + m.seed) - 1.35 * (1 - k.hair) - 0.12 * m.go
    to[2]! += hush * (0.06 * Math.sin(m.time * 0.5 + m.seed) + 0.08 * Math.sin(m.phase) * m.go)
    to[1]! += 0.12 * m.go
    const h = struck(s),
      p = pulsing(s) * hush
    to[0]! += 0.14 * h
    to[1]! -= 0.3 * h
    to[4]! += 0.7 * h + 0.3 * p
    to[5]! += h + p
  }
  const t = clamp((m.time - k.since) / (mode === 'dead' ? 1.1 : mode === 'live' ? 0.45 : 0.16))
  // 倒れる時は、吊り糸が切れたように真っ直ぐ落ちる。
  const e =
    mode === 'dead'
      ? t < 0.7
        ? (t / 0.7) ** 2
        : 1 - 0.05 * Math.sin((Math.PI * (t - 0.7)) / 0.3)
      : smooth(t)
  k.last = k.from.length ? to.map((v, i) => mix(k.from[i]!, v, e)) : to
  return k.last
}
const top = 3.35
// 髪の束。角度、付け根の半径、種類、切られる順。正面は幕のように開け、奥の喉を見せる。
type Lock = { a: number; kind: 0 | 1 | 2; r: number; order: number }
const locks = Array.from({ length: 15 }, (_, i): Lock => {
  const a = ((i + 0.5) / 15) * TAU
  const front = Math.cos(a)
  return {
    a,
    kind: front > 0.75 ? 2 : front > 0.2 ? 1 : i % 3 === 1 ? 1 : 0,
    r: 0.14 + 0.1 * (i % 2),
    order: trait(i, 9),
  }
}).filter((l) => Math.cos(l.a) < 0.86)
// 口の吊られた所。角度、半径、冠からの長さ、大きさ、唇の種類。
const mouths = [
  { a: 0.1, r: 0.98, drop: 1.25, size: 1.75, kind: 0 },
  { a: 0.62, r: 1.0, drop: 1.85, size: 1.3, kind: 1 },
  { a: -0.55, r: 1.02, drop: 1.6, size: 1.5, kind: 2 },
  { a: -0.15, r: 1.05, drop: 2.2, size: 1.35, kind: 1 },
  { a: 1.25, r: 1.02, drop: 1.15, size: 1.35, kind: 2 },
  { a: -1.2, r: 1.0, drop: 2.2, size: 1.25, kind: 0 },
  { a: -1.0, r: 0.95, drop: 0.85, size: 1.2, kind: 1 },
  { a: 2.0, r: 1.0, drop: 1.9, size: 1.35, kind: 0 },
  { a: -2.0, r: 1.0, drop: 1.4, size: 1.4, kind: 2 },
  { a: 2.9, r: 1.0, drop: 1.6, size: 1.35, kind: 1 },
  { a: 0.75, r: 0.9, drop: 0.7, size: 1.15, kind: 2 },
] as const
function draw(out: Volumes, s: Subject, seconds: number, m: Puppet): Drawn {
  const size = s.size ?? 1
  advance(m, s, seconds, 2.2 * size, { turning: 2.6 })
  const k = recall(m)
  const live = s.dead === undefined
  const hair = clamp(s.form?.['hair'] ?? 1),
    hidden = live ? clamp(s.form?.['hidden'] ?? 0) : 0
  k.hidden = k.hair < 0 ? hidden : approach(k.hidden, hidden, 3, m.dt)
  k.hair = k.hair < 0 ? hair : approach(k.hair, hair, 2.2, m.dt)
  const q = pick(s, m, k)
  const [high = 0, lean = 0, roll = 0, yaw = 0, flare = 0, open = 0] = q
  const look = live && !s.act ? gaze(m, s, 5, 0.8) : (m.look = approach(m.look, 0, 4, m.dt))
  const dress = dressed({ wet: 0.1 }, s)
  const tree = k.hidden
  const root = frame(s.x, s.y, s.z, m.angle, 0, 0, size)
  const base = chain(
    root,
    frame(
      0,
      0,
      top + high * (1 - tree) + 0.25 * tree,
      (yaw + look * 0.5) * (1 - tree),
      lean * (1 - tree),
      roll * (1 - tree),
    ),
  )
  out.put(tress('crown'), chain(base, frame(0, 0, 0, 0, -lean, -roll, live ? 1 : 0.8)), dress)
  const body = chain(
    base,
    frame(
      0.12 + 0.12 * (1 - k.hair) - 0.2 * tree,
      0,
      -1.05 + 0.35 * tree,
      Math.PI * tree,
      0.06 * Math.sin(m.time * 1.3),
      0,
      0.96 + 0.04 * Math.sin(m.time * 2.2),
    ),
  )
  out.put(tress(live ? 'knot' : 'husk'), body, dress)
  stilts(out, s, m, k, root, body, dress, size, live)
  // 切られる順が残りの割合を超えた束は、付け根の切り株だけになる。
  const floor = s.z - base[11]!
  for (const [i, l] of locks.entries()) {
    const cut = l.order > k.hair * 1.02
    const gust = 0.05 * Math.sin(m.time * 0.9 + i * 1.7) + 0.1 * m.go * Math.sin(m.phase + i)
    const spread = (0.06 + 0.45 * flare) * (1 - tree) - 0.16 * tree
    const dir = chain(
      base,
      frame(
        Math.cos(l.a) * l.r,
        Math.sin(l.a) * l.r,
        0.02,
        l.a,
        -lean * Math.cos(l.a) * 0.8 - spread + gust,
        0,
      ),
    )
    const long = [3.3, 2.6, 1.9][l.kind]!
    const swayed = trail(m.bobs, `l${i}`, dir, [0, 0, 0], [0.7, 0, -long * 0.8], m.dt, 22, 3.6, 1.2)
    // 地面より下へは伸びず、余った分は縮めて溜まる。
    const squeeze = cut ? 0.24 : Math.min(1, Math.max(0.3, (-floor - 0.04) / (long * size)))
    out.put(
      tress(`lock${l.kind}`),
      swayed.map((v, j) => (j > 5 && j < 9 ? v * squeeze : j < 6 ? v * (1 - 0.25 * tree) : v)),
      dress,
    )
  }
  const lit = chorus(out, m, k, base, dress, q, open, live, size, s)
  const tips = whips(out, m, base, dress, q, tree, live, s)
  const core = at(body, [0.7, 0, 0])
  const spots: Drawn = {
    head: lit[0] ?? core,
    chest: core,
    hands: tips,
    feet: [at(root, [0, -0.6, 0]), at(root, [0, 0.6, 0])],
  }
  return live && tree < 0.5 ? { ...spots, glow: [core, ...lit] } : spots
}
// 髪の柱。地面に着いた先を世界の位置で覚え、体が離れたら突き直す。
function stilts(
  out: Volumes,
  s: Subject,
  m: Puppet,
  k: State,
  root: Frame,
  body: Frame,
  dress: Dress,
  size: number,
  live: boolean,
) {
  const n = 5
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) / n) * TAU + 0.3
    const wide = (1.15 + 0.35 * (1 - k.hair)) * (1 - 0.55 * k.hidden) * (live ? 1 : 1.15)
    const home = at(root, [Math.cos(a) * wide, Math.sin(a) * wide, 0.03])
    const foot = (k.feet[i] ??= planted(
      add(home, [(trait(m.seed, i) - 0.5) * 0.25, (trait(m.seed, i + 9) - 0.5) * 0.25, 0]),
    ))
    const free =
      live &&
      k.feet[(i + 1) % n]?.u !== undefined &&
      k.feet[(i + 1) % n]!.u >= 1 &&
      k.feet[(i + n - 1) % n]!.u >= 1
    const spot = tread(foot, home, m, { reach: 0.5 * size, lift: 0.5 * size, time: 0.4 }, free)
    const from = at(body, [Math.cos(a) * 0.45, Math.sin(a) * 0.45, -0.45])
    const far = Math.hypot(...sub(from, spot))
    const each = Math.max(0.9 * size, far * 0.53)
    const [knee, end] = reach(from, spot, each, each, along(root, [Math.cos(a), Math.sin(a), 0.6]))
    rod(out, from, knee, 1.35, dress, size)
    rod(out, knee, end, 1.05, dress, size)
  }
}
// 二点の間を縄でつなぐ。長さは z の倍率で合わせる。
function rod(out: Volumes, a: Vec, b: Vec, r: number, dress: Dress, size: number) {
  const n = Math.hypot(...sub(a, b))
  if (n < 1e-3) return
  const f = bone(a, b, [0.3, 0.9, 0.1])
  out.put(
    tress('rope'),
    f.map((v, i) => (i < 6 ? v * r * size : i < 9 ? (v * n) / 0.6 : v)),
    dress,
  )
}
function chorus(
  out: Volumes,
  m: Puppet,
  k: State,
  base: Frame,
  dress: Dress,
  q: readonly number[],
  open: number,
  live: boolean,
  size: number,
  s: Subject,
): Vec[] {
  const gather = q[6]!,
    tree = k.hidden
  const lit: Vec[] = []
  mouths.forEach((w, i) => {
    const own = trait(m.seed, i + 40)
    // 一つずつ違う拍で囁く。時々、全部が同時に止まる。
    const hush = Math.sin(m.time * 0.41 + m.seed) > 0.72 ? 0 : 1
    const mutter = live
      ? Math.max(0, Math.sin(m.time * (5 + own * 4) + i * 3)) *
        clamp(Math.sin(m.time * (0.6 + own * 0.5) + i * 2.1) * 2.5) *
        0.45 *
        hush
      : 0
    const gape = Math.max(0, open * (0.8 + 0.4 * own) + mutter * (s.act ? 0.3 : 1)) * (1 - tree)
    const bob = 0.07 * Math.sin(m.time * (0.7 + own * 0.5) + i) + 0.25 * gather * (own - 0.4)
    const a = w.a * (1 - 0.4 * clamp(gather)) + 0.1 * Math.sin(m.time * 0.6 + i)
    const r = (w.r + 0.55 * clamp(gather) * Math.max(0, Math.cos(w.a))) * (1 - 0.65 * tree)
    const drop = w.drop * (1 - 0.35 * clamp(gather) * own) * (1 - 0.6 * tree) + bob
    const from = at(base, [Math.cos(a) * 0.42, Math.sin(a) * 0.42, 0])
    const edge = at(base, [Math.cos(a) * r, Math.sin(a) * r, 0])
    const hung: Vec = [edge[0], edge[1], Math.max(s.z + 0.3 * size, base[11]! - drop * size)]
    const still = frame(...from)
    const f = trail(m.mate, `m${i}`, still, [0, 0, 0], sub(hung, from), m.dt, 30, 3.2, 1.3)
    const spot = at(f, sub(hung, from))
    const bend: Vec = blend(from, spot, 0.35)
    const over: Vec = [
      bend[0] + (spot[0] - from[0]) * 0.3,
      bend[1] + (spot[1] - from[1]) * 0.3,
      bend[2] + 0.1,
    ]
    rod(out, from, over, 0.55, dress, size)
    rod(out, over, add(spot, [0, 0, 0.18 * size * w.size]), 0.42, dress, size)
    // 口は、集まるほど相手の方を揃って向く。
    const face =
      m.angle +
      a * (1 - 0.85 * clamp(gather)) +
      m.look * 0.6 +
      0.35 * Math.sin(m.time * 0.5 + i * 2.4) * (1 - clamp(gather))
    const nod = -0.5 - 0.25 * gape + 0.15 * Math.sin(m.time * 0.9 + i) + (live ? 0 : 0.9)
    const head = frame(...spot, face, nod, 0.2 * Math.sin(i * 2.2 + m.time * 0.4), w.size * size)
    const glow = live && gape > 0.3
    out.put(lips(w.kind), head, dress)
    out.put(chin(w.kind, glow), chain(head, frame(-0.06, 0, -0.005, 0, gape * 0.9)), dress)
    if (glow && lit.length < 3) lit.push(at(head, [0.12, 0, -0.05]))
  })
  return lit
}
// 打つための髪の縄。使わない間は体の脇に垂れる。
function whips(
  out: Volumes,
  m: Puppet,
  base: Frame,
  dress: Dress,
  q: readonly number[],
  tree: number,
  live: boolean,
  s: Subject,
): [Vec, Vec] {
  const [side = 0, pitch = 0, curl = 0, long = 0, pairing = 0] = q.slice(7)
  const size = Math.hypot(base[0]!, base[1]!, base[2]!)
  return both((i): Vec => {
    const hand = i ? 1 : -1
    const use = hand > 0 ? 1 : pairing
    const w = mix(rest[7]!, side, use) * hand * (1 - tree),
      p = mix(mix(rest[8]!, pitch, use), -1.52, tree),
      c = mix(rest[9]!, curl, use) * (1 - tree),
      l = mix(rest[10]!, long, use) * (1 - 0.3 * tree)
    let from = at(base, [0.25, hand * 0.45, -0.25])
    let tip = from
    for (let j = 0; j < 8; j++) {
      const bend = p + c * j * (p > 0 ? -1 : 1) * 1.2 + 0.05 * Math.sin(m.time * 1.6 - j * 0.7)
      const yaw = m.angle + w + hand * c * j * 0.9 + 0.06 * Math.sin(m.time * 1.1 - j * 0.6)
      const n = 0.56 * l * size
      tip = [
        from[0] + Math.cos(yaw) * Math.cos(bend) * n,
        from[1] + Math.sin(yaw) * Math.cos(bend) * n,
        Math.max(s.z + 0.06, from[2] + Math.sin(bend) * n),
      ]
      if (j < 7) rod(out, from, tip, 1.15 - j * 0.09, dress, size)
      else out.put(tress('barb'), bone(from, tip, along(base, [1, 0, 0]), size), dress)
      from = tip
    }
    return live ? tip : from
  })
}
export const mimic: Body = {
  draw,
  models: () => [{}, { act: { name: 'call', t: 1.5, wind: 1, hit: 1, rest: 1 } }],
}
