import { clamp, ease as smooth, mix, TAU } from '../../core/math.ts'
import { trait } from '../../core/rng.ts'
import { advance, approach, gaze, type Puppet } from '../core/puppet.ts'
import { at, blend, chain, frame, pointing, sub, type Frame, type Vec } from '../core/rig.ts'
import type { Volumes } from '../core/volume.ts'
import type { Body } from '../index.ts'
import type { Row } from '../motion/curve.ts'
import type { Drawn } from '../motion/human.ts'
import type { Subject } from '../subject.ts'
import { gut, pitch } from './giant/bowel.ts'
import { dressed, pulsing, struck } from './giant/brute.ts'
import { phased, rung } from './giant/pose.ts'
import { memory } from './giant/step.ts'

// 腸の蛇。胴は頭が通った跡を覚えてたどり、節ごとに太りながら進む。
// 潜る深さも頭から尾へ遅れて伝わるので、同じ穴へ順に吸い込まれて見える。
const count = 12,
  neck = 6
type Mark = { x: number; y: number }
type Trace = {
  path: Mark[]
  depth: number[]
  last: number[]
  from: number[]
  mode: string
  since: number
}
const recall = memory((): Trace => ({
  path: [],
  depth: [],
  last: [],
  from: [],
  mode: '',
  since: -9,
}))
const gap = 0.12
function record(t: Trace, m: Puppet, s: Subject) {
  const { path } = t
  const head = path[0]
  if (!head || Math.hypot(head.x - s.x, head.y - s.y) > 2) {
    // 初めて見た時は、緩くうねった跡を後ろに置く。
    path.length = 0
    let { x, y } = s
    const bend = trait(m.seed, 4) * TAU
    for (let i = 0; i < (count * pitch) / gap + 8; i++) {
      path.push({ x, y })
      const a = m.angle + 0.75 * Math.sin(i * 0.085 + bend) - 0.75 * Math.sin(bend)
      x -= Math.cos(a) * gap
      y -= Math.sin(a) * gap
    }
    return
  }
  // 先頭は今の位置に合わせ続け、決まった長さごとに跡を固定する。
  const next = path[1]!
  path[0] = { x: s.x, y: s.y }
  const far = Math.hypot(s.x - next.x, s.y - next.y)
  if (far > gap) {
    const n = Math.floor(far / gap)
    for (let i = 1; i <= n; i++)
      path.splice(1, 0, {
        x: next.x + ((s.x - next.x) * i * gap) / far,
        y: next.y + ((s.y - next.y) * i * gap) / far,
      })
    path.length = Math.min(path.length, Math.ceil((count * pitch) / gap) + 8)
  }
}
// 先頭から d m 戻った跡の位置。
function back(path: readonly Mark[], d: number): Mark {
  let left = d
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1]!,
      b = path[i]!
    const n = Math.hypot(a.x - b.x, a.y - b.y)
    if (left <= n || i === path.length - 1) {
      const k = n ? left / n : 0
      return { x: mix(a.x, b.x, k), y: mix(a.y, b.y, k) }
    }
    left -= n
  }
  return path[0]!
}
// 首の起こし、節ごとの曲げ、頭の角度、左右、口の開き、前後の出、沈み、縮み
const rest = [1.1, -0.36, 0.25, 0, 0.3, 0, 0, 0]
const acts: Record<string, readonly Row[]> = {
  // 体を高く持ち上げ、頂で口を開き切る。
  rear: [
    [0, ...rest],
    [0.4, 0.1, -0.05, 0, 0, 0, -0.2, 0, 0.12],
    [0.85, 1.45, -0.1, -0.2, 0, 0.05, -0.1, 0, -0.05],
    [1, 1.5, -0.14, -0.35, 0, 0.1, -0.1, 0, -0.05],
    [1.25, 1.5, -0.2, -0.6, 0, 1.1, 0.05, 0, -0.06],
    [2, 1.45, -0.2, -0.65, 0, 1.0, 0.05, 0, -0.04],
    [3, ...rest],
  ],
  // S字に縮んでから、口を開いて一直線に突く。
  lunge: [
    [0, ...rest],
    [0.65, 1.95, -0.5, 0.75, 0, 0.1, -0.1, 0, 0.08],
    [0.9, 2.15, -0.56, 0.85, 0, 0.5, -0.2, 0, 0.1],
    [1.05, 0.22, -0.05, 0, 0, 1.05, 1.2, 0, -0.12],
    [1.5, 0.1, -0.03, 0.05, 0, 0.0, 1.4, 0, -0.14],
    [2.1, 0.1, -0.1, 0.1, 0.25, 0.0, 0.9, 0, 0],
    [3, ...rest],
  ],
  // 弓なりに跳ね上がり、頭から地面へ刺さる。
  dive: [
    [0, ...rest],
    [0.75, 1.5, -0.3, 0, 0, 0.1, -0.2, 0, 0.08],
    [1, 1.55, -0.55, -0.2, 0, 0.3, 0.1, 0, 0],
    [1.6, 1.25, -0.85, -0.3, 0, 0.2, 0.5, 0.3, -0.05],
    [2, 0.6, -0.6, -0.2, 0, 0, 0.7, 1.6, 0],
    [2.5, 0, -0.2, 0, 0, 0, 0.6, 2.4, 0],
    [3, 0, 0, 0, 0, 0, 0.3, 2.6, 0],
  ],
}
const reeling = [0.05, 0.05, 0.1, 0.35, 0.7, -0.3, 0, 0.1]
const fallen: readonly Row[] = [
  [0.4, 1.3, 0.05, -0.1, 0.2, 1.1, -0.2, 0, 0],
  [0.95, 0.0, 0.0, 0.1, 0.35, 0.8, 0.2, 0, 0],
  [1.15, 0.1, -0.06, 0.1, 0.35, 0.9, 0.2, 0, 0],
  [1.35, 0.0, 0.0, 0.1, 0.38, 0.75, 0.2, 0, 0],
]
function pick(s: Subject, m: Puppet, k: Trace): number[] {
  const live = s.dead === undefined
  const keys = s.act && acts[s.act.name]
  const mode = !live ? 'dead' : (s.stagger ?? 0) > 0 ? 'reel' : keys ? s.act!.name : 'live'
  if (mode !== k.mode) {
    k.from = k.last
    k.since = k.mode ? m.time : -9
    k.mode = mode
  }
  let to = [...rest]
  if (mode === 'reel') to = [...reeling]
  else if (!live) to = rung(clamp(s.dead!, 0.4, 1.35), fallen)
  else if (keys) to = rung(phased(s.act!), keys)
  if (live) {
    const t = m.time,
      hush = keys ? 0 : 1
    to[0]! += hush * (0.1 * Math.sin(t * 0.9 + m.seed) - 0.5 * m.go)
    to[1]! += hush * 0.16 * m.go
    to[3]! +=
      hush *
      (0.5 * Math.sin(t * 0.7 + m.seed * 2) * (1 - 0.6 * m.go) + 0.25 * Math.sin(m.phase) * m.go)
    // 口の縁が、匂いを嗅ぐように不規則にめくれる。
    to[4]! += hush * 0.22 * clamp(Math.sin(t * 1.9) * 2 - 1)
    if (s.act?.name === 'rear' && to[4]! > 0.8) to[3]! += 0.07 * Math.sin(t * 26)
    const h = struck(s),
      p = pulsing(s) * hush
    to[0]! += 0.3 * h + 0.5 * p
    to[3]! += 0.6 * h * (m.seed % 2 ? 1 : -1)
    to[4]! += 0.6 * h + 0.5 * p
    to[5]! -= 0.4 * h
  }
  const e = smooth(clamp((m.time - k.since) / (mode === 'live' ? 0.4 : 0.15)))
  k.last = k.from.length ? to.map((v, i) => mix(k.from[i]!, v, e)) : to
  return k.last
}
const thick = (i: number) => (i < count - 4 ? 1 : 1 - (i - count + 5) * 0.17)
function draw(out: Volumes, s: Subject, seconds: number, m: Puppet): Drawn {
  const size = s.size ?? 1
  advance(m, s, seconds, 1.6 * size, { turning: 5 })
  const k = recall(m)
  record(k, m, s)
  const live = s.dead === undefined
  const [rise = 0, curl = 0, nod = 0, yaw = 0, gape = 0, push = 0, sink = 0, squash = 0] = pick(
    s,
    m,
    k,
  )
  const look = live && !s.act ? gaze(m, s, 6, 1.3) : (m.look = approach(m.look, 0, 5, m.dt))
  const dress = dressed({ wet: 0.2 }, s)
  const deep = clamp(s.form?.['deep'] ?? 0)
  // 深さは節から節へ遅れて伝わる。
  const want = Math.max(deep, clamp(sink))
  if (k.depth.length === 0) k.depth = Array.from({ length: count + 1 }, () => want)
  k.depth[0] = approach(k.depth[0]!, want, 14, m.dt)
  const rate = 7 + m.speed * 3
  for (let i = 1; i <= count; i++) k.depth[i] = approach(k.depth[i]!, k.depth[i - 1]!, rate, m.dt)
  const flat = live ? 1 : mix(1, 0.62, smooth(clamp(s.dead! / 1.6)))
  const ground = (d: number) => s.z + mix(0.4 * flat, -1.15, d) * size
  const joints: Vec[] = []
  for (let i = 0; i <= count; i++) {
    const p = back(k.path, i * pitch * size)
    const hump = Math.sin(m.phase - i * 1.3)
    // 進む間は、波が頭から尾へ抜けるように節が持ち上がる。
    const lift =
      0.13 * Math.max(0, hump) * m.go + (live ? 0.02 * Math.sin(m.time * 1.4 - i * 0.9) : 0)
    joints.push([p.x, p.y, ground(k.depth[i]!) + (lift + (i === 0 ? 0.03 : 0)) * size])
  }
  const segment = (from: Vec, to: Vec, i: number, wave: number): Frame => {
    // from が頭の側。長さに合わせて伸び縮みさせ、縮んだ分だけ太らせる。
    const d = sub(from, to),
      long = Math.hypot(...d) || 1e-3
    const f = pointing(from, d)
    const r = thick(i) * (1 + wave) * size
    const roll = chain(f, frame(0, 0, 0, 0, 0, 0.35 * Math.sin(i * 1.9 + m.seed)))
    return roll.map((v, j) =>
      j < 3 ? v * (long / pitch) : j < 6 ? v * r * (2 - flat) ** 0.6 : j < 9 ? v * r * flat : v,
    )
  }
  const kinds = ['ring', 'bare', 'ring', 'gorged', 'ring', 'bare'] as const
  for (let i = 0; i < count; i++) {
    if (k.depth[i]! > 0.97 && k.depth[i + 1]! > 0.97) continue
    const wave =
      0.1 * Math.sin(m.phase - i * 1.3 + 0.6) * m.go +
      (live ? 0.02 * Math.sin(m.time * 1.7 - i * 0.8) : -0.06)
    out.put(gut(kinds[(i + m.seed) % 6]!), segment(joints[i]!, joints[i + 1]!, i, wave), dress)
  }
  // 潜って進む時は首も寝かせ、頭だけが地上に残らないようにする。
  const up = 1 - (sink > 0.05 ? 0 : k.depth[0])
  const { head, spine } = fore(
    out,
    s,
    m,
    joints[0]!,
    [rise * up, curl * up, nod * up, yaw + look * 0.7, gape, push * size, squash],
    dress,
    segment,
    size,
  )
  // 地面を破っている所に土を盛る。
  const cross: number[] = []
  for (let i = 0; i < count; i++) if (k.depth[i]! > 0.5 !== k.depth[i + 1]! > 0.5) cross.push(i)
  for (const i of cross.slice(0, 2)) {
    const [x, y] = blend(joints[i]!, joints[i + 1]!, 0.5)
    out.put(gut('spoil'), frame(x, y, s.z, i, 0, 0, size), dress)
  }
  if (deep > 0.9 && k.depth[0] > 0.9 && live) {
    // 潜って進む間は、土の盛り上がりが筋になって動く。突き上げる前は、頭の上が大きく膨らむ。
    const near = clamp((s.form?.['wait'] ?? 0) / 26)
    for (let i = 0; i < 6; i++) {
      const p = back(k.path, i * 0.62 * size),
        quake = 0.05 * Math.sin(m.time * 23 + i * 2) * Math.max(m.go, near)
      const big = (i ? 0.95 - i * 0.12 : 1 + near * 0.55) * size
      out.put(
        gut('spoil'),
        frame(p.x, p.y, s.z - 0.03 - i * 0.02 + quake, i * 1.9 + m.seed, 0, 0, big),
        dress,
      )
    }
  } else if (sink > 0.05 && sink < 2.3) {
    out.put(gut('spoil'), frame(head[9]!, head[10]!, s.z, 1, 0, 0, size * clamp(sink * 2)), dress)
  }
  const mouth = at(head, [0.3, 0, 0])
  const spots: Drawn = {
    head: mouth,
    chest: joints[1]!,
    hands: [mouth, joints[6]!],
    feet: [joints[0]!, joints[count]!],
  }
  return live && k.depth[0] < 0.8 ? { ...spots, glow: [mouth, spine] } : spots
}
type Bend = readonly [number, number, number, number, number, number, number]
// 起き上がる首と、裂けた口。
function fore(
  out: Volumes,
  s: Subject,
  m: Puppet,
  root: Vec,
  [rise, curl, nod, yaw, gape, push, squash]: Bend,
  dress: ReturnType<typeof dressed>,
  segment: (from: Vec, to: Vec, i: number, wave: number) => Frame,
  size: number,
) {
  const long = pitch * (1 - squash) * size
  let f = frame(...root, m.angle, -rise)
  const flex = push / neck
  let from = root
  let spine = root
  // 前へ出る分は首を伸ばし、足りない分は節の間隔で補う。
  for (let i = 0; i < neck; i++) {
    const step = long * 0.86 + flex
    f = chain(f, frame(step, 0, 0, yaw / neck, -curl * 0.9))
    const to: Vec = [
      f[9]!,
      f[10]!,
      Math.max(f[11]!, s.dead === undefined && gape > -1 ? f[11]! : s.z + 0.3),
    ]
    const m2 = segment(to, from, 0, -0.03 * i + 0.05 * Math.sin(m.time * 2 + i))
    out.put(gut(i % 2 ? 'bare' : 'ring'), m2, dress)
    if (i === 2) spine = to
    from = to
    f = [...f.slice(0, 9), ...to]
  }
  const head = chain(f, frame(0.16 * size, 0, 0, 0, -nod, 0, size))
  out.put(gut('collar'), head, dress)
  const sway = m.time * 1.1
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU + 0.3
    const own = 1.0 + 0.24 * trait(m.seed, 60 + i)
    const open = gape * (0.85 + 0.3 * trait(m.seed, 70 + i)) + 0.05 * Math.sin(sway + i * 2)
    // 閉じると先が重なり、開くと花のように外へめくれる。
    const leaf = chain(
      chain(head, frame(0.1, 0, 0, 0, 0, a)),
      frame(0, 0, 0.33, 0, 0.5 - open * 1.35, 0, own),
    )
    out.put(gut('petal'), leaf, dress)
  }
  return { head, spine }
}
export const bowel: Body = {
  draw,
  models: () => [{}, { form: { deep: 0.5 } }, { form: { deep: 1 } }],
}
