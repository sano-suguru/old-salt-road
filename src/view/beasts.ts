import type { Actor, Game } from '../game/model'
import type { Flight } from '../game/flight'
import { shallows, wading } from '../game/shore'
import {
  drakeHead,
  drakeJaw,
  drakeLeg,
  drakeNeck,
  drakeTrunk,
  hare,
  horseHead,
  horseLeg,
  horseNeck,
  horseTrunk,
  houndHead,
  houndLeg,
  houndNeck,
  houndRope,
  houndTrunk,
  lizardHead,
  lizardLeg,
  lizardNeck,
  lizardTrunk,
  segment,
  tail,
  wing,
  wolfHead,
  wolfLimb,
  wolfNeck,
  wolfTrunk,
  type Kind,
} from './bodies'
import { shadeWing } from './canopy'
import { likeness } from './likeness'
import { mat } from './palette'
import type { Paint } from './paint'
import {
  assemble,
  gaze,
  footing,
  groundAt,
  puppet,
  stand,
  stride,
  trait,
  type Puppet,
} from './people'
import { joints } from './anatomy'
import { at, bone, chain, frame, pointing, reach, type Frame, type Vec } from './rig'
import type { Dress, Volume } from './volume'

const clamp = (v: number) => Math.max(0, Math.min(1, v))
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const blend = (a: Vec, b: Vec, t: number): Vec => [
  mix(a[0], b[0], t),
  mix(a[1], b[1], t),
  mix(a[2], b[2], t),
]
const ease = (t: number) => t * t * (3 - 2 * t)
const sides = [-1, 1] as const
const turned = (m: Frame, v: Vec): Vec => [
  m[0]! * v[0] + m[3]! * v[1] + m[6]! * v[2],
  m[1]! * v[0] + m[4]! * v[1] + m[7]! * v[2],
  m[2]! * v[0] + m[5]! * v[1] + m[8]! * v[2],
]
const scaled = (m: Frame, x: number, y: number, z: number): Frame =>
  m.map((v, i) => (i < 3 ? v * x : i < 6 ? v * y : i < 9 ? v * z : v))

type Leg = { hip: Vec; upper: Volume; lower: Volume; a: number; b: number; bend: Vec }
type Body = { p: Paint; root: Frame; dress: Dress; size: number }
// 胴に付いた脚を、体の座標で決めた足先へ届かせる。
function leg({ p, root, dress, size }: Body, trunk: Frame, l: Leg, foot: Vec) {
  const hip = at(trunk, l.hip)
  const [knee, end] = reach(hip, at(root, foot), l.a * size, l.b * size, turned(root, l.bend))
  const ahead = turned(root, [1, 0, 0.02])
  p.volumes.put(l.upper, bone(hip, knee, ahead, size), dress)
  p.volumes.put(l.lower, bone(knee, end, ahead, size), dress)
}
// 節をつないだ尾。先ほど細く、遅れて揺れる。
function train(
  { p, root, dress, size }: Body,
  model: Volume,
  from: Vec,
  points: readonly Vec[],
  thick: readonly number[],
) {
  let a = from
  for (const [i, v] of points.entries()) {
    const b = at(root, v)
    const length = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / size
    const t = thick[i]! * size
    p.volumes.put(
      model,
      scaled(bone(a, b, turned(root, [0, 0, -1]), 1), t, t, length * size),
      dress,
    )
    a = b
  }
}
const tremble = (p: Paint, s: Puppet, k: number, rate: number) => {
  const t = p.seconds + trait(s.seed, 2) * 60
  return (
    (Math.sin(t * rate + k * 2.1) * 0.6 + Math.sin(t * rate * 2.37 + k) * 0.4) *
    (1 - clamp(s.strike * 1.6))
  )
}

const coats: Record<string, Dress> = {
  首のない軍馬: { skin: 0x3a322c, hair: 0x17130f, cloth: 0x2b2623, gore: 0.05 },
  水馬: { skin: 0x3b423a, hair: 0x273024, wet: 1, gore: 0.02 },
  マティスの馬: { skin: 0x5d4633, hair: 0x2c2118 },
  死んだ猟犬: { skin: 0x5a4e40, hair: 0x2b241c, gore: 0.16 },
  人狼: { skin: 0xa08064, hair: 0x4b4238, cloth: 0x474235, gore: 0.12 },
  バジリスク: { skin: 0x585c42, hair: 0x33352a, gore: 0.03 },
  兎: { skin: 0x7d6a50 },
  ワイバーン: { skin: 0x4c4a40, hair: 0x2a2924, gore: 0.05 },
}

type Scene = Body & { a: Actor; g: Game; s: Puppet; dead: boolean }

function horse(c: Scene) {
  const { a, p, s, root, dress, size, dead } = c
  const kind: Kind = a.name === '首のない軍馬' ? 'war' : a.name === '水馬' ? 'drowned' : 'work'
  const windup = a.windup ?? 0
  const run = !!a.combat?.dash && !windup
  const go = dead ? 0 : Math.max(s.go, run ? 1 : 0)
  const phase = s.phase * (run ? 0.55 : 1)
  const t = p.seconds
  const breath = kind === 'work' ? Math.sin(t * 1.6 + s.seed) * 0.008 : tremble(p, s, 1, 6) * 0.007
  const bob = run ? Math.sin(phase * 2) * 0.07 : Math.sin(phase * 2) * 0.018 * go
  const bite = kind === 'drowned' && !windup ? clamp(((a.cooldown ?? 0) - 78) / 20) : 0
  const crouch = kind === 'war' ? s.strike * 0.07 : 0
  const trunk = chain(
    root,
    frame(
      -0.05 * s.strike + 0.16 * bite,
      0,
      1.05 + bob + breath - crouch,
      0,
      (run ? Math.sin(phase * 2 + 1) * 0.09 : 0) + crouch * 1.2,
      dead ? 0 : Math.sin(phase) * 0.025 * go,
    ),
  )
  p.volumes.put(horseTrunk(kind), trunk, dress)
  const lame = kind === 'work' ? 0 : 0.35
  for (const f of sides)
    for (const j of sides) {
      const front = f > 0
      // 常歩は四拍、突進は前後の組が続けて着く。
      const beat = run
        ? (front ? 0 : 2.6) + (j > 0 ? 0.5 : 0)
        : (front ? 1.57 : 0) + (j > 0 ? Math.PI : 0)
      const [x, z] = stride(
        phase * (run ? 2 : 1) + beat,
        run ? 1.05 : 0.66,
        run ? 0.34 : 0.17,
        run ? 0.42 : 0.64,
        j < 0 && !front ? lame : 0,
      )
      const rest: Vec = [
        front ? 0.46 : -0.62,
        j * (dead ? 0.06 : 0.17),
        dead ? 0.12 + (j > 0 ? 0.22 : 0) : 0.0,
      ]
      let foot = blend(rest, [rest[0] + x + (front ? 0.02 : 0.04), j * 0.15, z], go)
      if (kind === 'war' && windup && front && j > 0) {
        // 1秒の予備動作に、右の前脚で二度地面を掻く。
        const u = ((30 - windup) / 15) * Math.PI * 2
        foot = [0.46 + 0.42 * (0.5 - 0.5 * Math.cos(u)), 0.17, Math.max(0, Math.sin(u)) * 0.36]
      }
      leg(
        c,
        trunk,
        {
          hip: front ? [0.42, 0.14 * j, -0.1] : [-0.52, 0.13 * j, -0.04],
          upper: horseLeg(kind, !front, false),
          lower: horseLeg(kind, !front, true),
          a: 0.44,
          b: 0.565,
          bend: front ? [1, 0, 0] : [-1, 0, 0],
        },
        foot,
      )
    }
  const sway = Math.sin(t * 1.1 + s.seed) * 0.05
  const dock = at(trunk, [-0.8, 0, 0.2])
  p.volumes.put(
    tail(kind, kind === 'drowned' ? 0.95 : 0.8, 0.075),
    bone(
      dock,
      at(root, dead ? [-1.2, 0.1, 0.55] : [-1.02 - (run ? 0.55 : 0), sway, run ? 1.0 : 0.35]),
      turned(root, [1, 0, 0]),
      size,
    ),
    dress,
  )
  if (kind === 'war') return
  const base = at(trunk, [0.5, 0, 0.16])
  const low = kind === 'drowned' ? 0.16 : 0.05
  const nod = Math.sin(phase * 2 + 0.7) * 0.035 * go
  const poll: Vec = dead
    ? [1.05, 0, 0.82]
    : blend(
        [0.93, tremble(p, s, 3, 5) * 0.02 * low * 4 + s.look * 0.12, 1.72 - low + nod],
        windup ? [0.72, 0, 1.86] : [1.32, 0, 1.28],
        windup ? s.strike : bite,
      )
  const top = at(root, poll)
  const ahead = turned(root, [1, 0, 0])
  p.volumes.put(horseNeck(kind), bone(base, top, ahead, size * 1.02), dress)
  p.volumes.put(
    horseHead(kind),
    chain(
      root,
      frame(
        poll[0],
        poll[1],
        poll[2],
        s.look * 0.5,
        dead ? 0.1 : windup ? 0.3 : bite ? 0.35 : 0.72 + tremble(p, s, 4, 8) * 0.03,
      ),
    ),
    dress,
  )
}

function hound(c: Scene) {
  const { a, p, s, root, dress, size, dead } = c
  const crouch = s.strike
  const after = a.windup || dead ? 0 : clamp(((a.cooldown ?? 0) - 18) / 16)
  const run = s.speed > 1.8
  const go = dead ? 0 : s.go
  const phase = s.phase
  const trunk = chain(
    root,
    frame(
      -0.1 * crouch + 0.2 * after,
      0,
      0.5 - 0.1 * crouch + (run ? Math.sin(phase * 2) * 0.04 : 0),
      0,
      0.22 * crouch -
        0.2 * after +
        (run ? Math.sin(phase * 2 + 1) * 0.16 : 0) +
        tremble(p, s, 1, 11) * 0.012,
      Math.sin(phase) * 0.05 * go,
    ),
  )
  p.volumes.put(houndTrunk(), trunk, dress)
  for (const f of sides)
    for (const j of sides) {
      const front = f > 0
      const beat = run
        ? (front ? 0 : 2.9) + (j > 0 ? 0.6 : 0)
        : (front ? 1.57 : 0) + (j > 0 ? Math.PI : 0)
      const [x, z] = stride(
        phase * (run ? 2 : 1) + beat,
        run ? 0.52 : 0.3,
        run ? 0.16 : 0.09,
        run ? 0.42 : 0.62,
        !front && j < 0 ? 0.7 : 0,
      )
      const rest: Vec = [
        (front ? 0.24 : -0.36) + (front ? 0.16 * crouch + 0.24 * after : 0),
        j * 0.085,
        dead ? 0.1 + (j > 0 ? 0.08 : 0) : front ? after * 0.24 : 0,
      ]
      leg(
        c,
        trunk,
        {
          hip: front ? [0.2, 0.066 * j, -0.05] : [-0.34, 0.056 * j, 0],
          upper: houndLeg(!front, false),
          lower: houndLeg(!front, true),
          a: 0.24,
          b: 0.262,
          bend: front ? [-1, 0, 0] : [-1, 0, 0.1],
        },
        blend(rest, [rest[0] + x, j * 0.08, z], go),
      )
    }
  // 匂いを嗅ぐように頭を下げたまま、ときどき止まって首だけを上げる。
  const sniff = go > 0.4 && !after ? 0.5 + 0.5 * Math.sin(p.seconds * 2.3 + s.seed) : 0.15
  const throat = at(trunk, [0.28, 0, 0.05])
  const nape: Vec = dead
    ? [0.52, 0, 0.42]
    : blend(
        [0.5 - 0.02 * sniff, s.look * 0.08, 0.7 - 0.26 * sniff + tremble(p, s, 2, 14) * 0.008],
        after ? [0.7, 0, 0.62] : [0.4, 0, 0.54],
        Math.max(crouch, after),
      )
  const top = at(root, nape)
  const ahead = turned(root, [0.7, 0, -0.7])
  p.volumes.put(houndNeck(), bone(throat, top, ahead, size), dress)
  p.volumes.put(
    houndHead(),
    chain(
      root,
      frame(
        ...nape,
        s.look * 0.7,
        dead ? 0 : after ? -0.1 : 0.2 + 0.35 * sniff - 0.3 * crouch,
        tremble(p, s, 5, 9) * 0.08,
      ),
    ),
    dress,
  )
  // 切れた綱は首輪から垂れ、走ると後ろへ流れる。
  const ring = at(trunk, [0.36, 0.02, -0.02])
  p.volumes.put(
    houndRope(),
    bone(
      ring,
      at(root, [0.3 - Math.min(0.32, s.speed * 0.09), 0.05 + Math.sin(phase) * 0.06, 0.04]),
      ahead,
      size,
    ),
    dress,
  )
  p.volumes.put(
    tail('hound', 0.3, 0.02),
    bone(
      at(trunk, [-0.42, 0, 0.06]),
      at(root, [-0.62, 0.06 * Math.sin(phase), crouch ? 0.62 : 0.28]),
      ahead,
      size,
    ),
    dress,
  )
}

function wolf(c: Scene) {
  const { a, p, s, root, dress, size, dead } = c
  const special = a.combat?.special
  const upright =
    !dead &&
    (special === 'shift' ||
      special === 'open' ||
      (a.windup && special !== 'sprint') ||
      (a.cooldown ?? 0) > 20)
  // 体を起こす途中を滑らかにつなぐ。turn は使わない値なので、立ち上がりの量として持つ。
  rise.set(a, mix(rise.get(a) ?? (upright ? 1 : 0), upright ? 1 : 0, 1 - Math.exp(-s.dt * 10)))
  const up = dead ? 0 : rise.get(a)!
  const change = special === 'shift' || special === 'open' ? 1 : 0
  const shiver = tremble(p, s, 1, 17) * (0.012 + change * 0.04)
  const go = dead ? 0 : s.go
  const run = s.speed > 2.4
  const phase = s.phase
  const after = a.windup || dead ? 0 : clamp(((a.cooldown ?? 0) - 20) / 10)
  const pitch =
    mix(run ? Math.sin(phase * 2 + 1) * 0.16 : 0.02, -0.95 + after * 0.6 + change * 0.25, up) +
    shiver
  const hipsAt: Vec = [
    mix(-0.42, -0.06, up),
    0,
    mix(0.76, 0.8, up) + (run ? Math.sin(phase * 2) * 0.05 : 0),
  ]
  const pelvis = chain(root, frame(...hipsAt, shiver, pitch, Math.sin(phase) * 0.05 * go))
  const trunk = chain(pelvis, frame(0.42, 0, 0))
  p.volumes.put(wolfTrunk(), trunk, dress)
  for (const j of sides) {
    const beat = j > 0 ? Math.PI : 0
    const [hx, hz] = stride(
      phase * (run ? 2 : 1) + (run ? 2.8 + beat * 0.2 : beat),
      run ? 0.8 : 0.5,
      run ? 0.24 : 0.13,
      run ? 0.42 : 0.62,
    )
    const rear: Vec = [mix(-0.5, 0.02, up), j * 0.17, dead ? 0.12 + (j > 0 ? 0.14 : 0) : 0.02]
    leg(
      c,
      trunk,
      {
        hip: [-0.42, 0.11 * j, -0.02],
        upper: wolfLimb('thigh'),
        lower: wolfLimb('shank'),
        a: 0.4,
        b: 0.49,
        bend: [1, 0.15 * j, 0.1],
      },
      blend(rear, [rear[0] + hx, j * 0.15, hz + 0.02], go),
    )
    const [fx, fz] = stride(
      phase * (run ? 2 : 1) + (run ? beat * 0.2 : beat + 1.57),
      run ? 0.8 : 0.5,
      run ? 0.26 : 0.13,
      run ? 0.42 : 0.62,
    )
    const ground: Vec = [0.42, j * 0.2, dead ? 0.14 + (j > 0 ? 0.2 : 0) : 0.02]
    const walk = blend(ground, [0.4 + fx, j * 0.18, fz + 0.02], go)
    const raised: Vec = change
      ? [0.42 + shiver, j * (0.12 + 0.1 * Math.sin(p.seconds * 7)), 1.35]
      : [0.2 + s.strike * 0.05, j * 0.52, 1.75 + (j > 0 ? 0.12 : 0) * s.strike]
    const swipe: Vec = [0.95, j * 0.02, 0.95]
    leg(
      c,
      trunk,
      {
        hip: [0.27, 0.2 * j, 0.06],
        upper: wolfLimb('arm'),
        lower: wolfLimb('fore'),
        a: 0.38,
        b: 0.47,
        bend: [-1, 0.4 * j, -0.1],
      },
      blend(walk, blend(raised, swipe, after), up),
    )
  }
  const base = at(trunk, [0.4, 0, 0.12])
  const howl = change * 0.5
  const nape: Vec = dead
    ? [0.88, 0, 0.62]
    : blend(
        [0.82, s.look * 0.1, 0.98 + shiver],
        [0.42 - howl * 0.2 + after * 0.2, s.look * 0.06, 1.78 - after * 0.2],
        up,
      )
  p.volumes.put(wolfNeck(), bone(base, at(root, nape), turned(root, [0.6, 0, -0.8]), size), dress)
  p.volumes.put(
    wolfHead(),
    chain(
      root,
      frame(
        ...nape,
        s.look * 0.7,
        dead ? 0.1 : 0.2 - howl * 1.6 + after * 0.2,
        tremble(p, s, 6, 13) * 0.07,
      ),
    ),
    dress,
  )
  p.volumes.put(
    tail('wolf', 0.42, 0.05),
    bone(
      at(trunk, [-0.54, 0, 0.02]),
      at(root, [mix(-0.95, -0.42, up), 0.1 * Math.sin(phase), 0.42]),
      turned(root, [1, 0, 0]),
      size,
    ),
    dress,
  )
}
const rise = new WeakMap<Actor, number>()

function basilisk(c: Scene) {
  const { a, p, s, root, dress, size, dead } = c
  const stare = !!a.combat?.stare || a.combat?.special === 'gaze'
  rise.set(a, mix(rise.get(a) ?? 0, stare && !dead ? 1 : 0, 1 - Math.exp(-s.dt * 8)))
  const up = rise.get(a)!
  const go = dead ? 0 : s.go
  const wave = (k: number) => Math.sin(s.phase - k) * go
  const trunk = chain(
    root,
    frame(-0.05 * s.strike, 0, dead ? 0.24 : 0.36 + up * 0.08, wave(0) * 0.12, -up * 0.22, 0),
  )
  p.volumes.put(lizardTrunk(), trunk, dress)
  for (const f of sides)
    for (const j of sides) {
      const front = f > 0
      const [x, z] = stride(s.phase + (f * j > 0 ? 0 : Math.PI), 0.36, 0.1, 0.66)
      const rest: Vec = [front ? 0.52 : -0.42, j * 0.56, 0.015]
      leg(
        c,
        trunk,
        {
          hip: [front ? 0.36 : -0.38, 0.19 * j, 0.0],
          upper: lizardLeg(false),
          lower: lizardLeg(true),
          a: 0.32,
          b: 0.32,
          bend: [front ? -0.2 : 0.2, 0.5 * j, 1],
        },
        blend(rest, [rest[0] + x, rest[1], z + 0.015], go),
      )
    }
  const base = at(trunk, [0.56, 0, 0.05])
  const bite = a.windup || dead ? 0 : clamp(((a.cooldown ?? 0) - 18) / 14)
  const smell = Math.sin(p.seconds * 0.9 + s.seed) * 0.13
  const nape: Vec = dead
    ? [1.02, 0.12, 0.2]
    : blend(
        [
          1.02 - 0.18 * s.strike * (1 - up) + 0.16 * bite,
          smell + wave(-1) * 0.08,
          0.44 + tremble(p, s, 2, 7) * 0.012,
        ],
        [0.86, 0, 0.98],
        up,
      )
  p.volumes.put(lizardNeck(), bone(base, at(root, nape), turned(root, [0.3, 0, -1]), size), dress)
  p.volumes.put(
    lizardHead(),
    chain(
      root,
      frame(
        ...nape,
        smell * 1.4 * (1 - up),
        dead ? 0.1 : up ? 0.22 : 0.12,
        tremble(p, s, 3, 5) * 0.05,
      ),
    ),
    dress,
  )
  const points: Vec[] = [],
    thick: number[] = []
  for (let k = 1; k <= 6; k++) {
    points.push([
      -0.62 - k * 0.24,
      (dead ? 0.05 * k * k * 0.2 : Math.sin(p.seconds * 0.8 + s.seed - k * 0.7) * 0.03 * k) +
        wave(k * 0.7) * 0.05 * k,
      Math.max(0.05, 0.3 - k * 0.055),
    ])
    thick.push(0.34 - k * 0.045)
  }
  train(c, segment('lizard', 57), at(trunk, [-0.56, 0, 0]), points, thick)
}

function rabbit(c: Scene) {
  const { p, s, root, dress, size, dead } = c
  const go = dead ? 0 : s.go
  const u = Math.sin(s.phase)
  const hop = go * Math.max(0, u) * 0.12
  const struck = clamp(s.hurt)
  const trunk = chain(root, frame(0, 0, 0.115 + hop - 0.03 * struck, 0, -u * 0.35 * go, 0))
  p.volumes.put(hare('body'), trunk, dress)
  const nose = Math.sin(p.seconds * 13 + s.seed) > 0.7 ? 0.05 : 0
  p.volumes.put(
    hare('head'),
    chain(
      trunk,
      frame(
        0.125,
        0,
        0.045 - struck * 0.03,
        dead ? 0 : Math.sin(p.seconds * 0.7 + s.seed) * 0.3 * (1 - go),
        nose - struck * 0.45,
      ),
    ),
    dress,
  )
  for (const f of sides)
    for (const j of sides) {
      const swing = go * u * f * 0.9 + (struck ? f * 0.5 : 0)
      p.volumes.put(
        hare('leg'),
        chain(
          trunk,
          frame(
            f > 0 ? 0.09 : -0.09,
            0.04 * j,
            -0.01,
            0,
            dead ? f * 0.8 : -swing - (f < 0 ? 0.3 : 0),
          ),
        ),
        dress,
        f < 0 ? size * 1.15 : size,
      )
    }
}

// 昼の水馬は背と、水草に見えるたてがみだけを水面に出す。
function sunken(c: Scene) {
  const { p, s, root, dress, size } = c
  const heave = Math.sin(p.seconds * 0.9 + s.seed) * 0.02
  const trunk = chain(root, frame(0, 0, -0.27 + heave, 0, -0.03))
  p.volumes.put(horseTrunk('drowned'), trunk, dress)
  p.volumes.put(
    horseNeck('drowned'),
    bone(
      at(trunk, [0.5, 0, 0.1]),
      at(root, [1.1, 0.12 * Math.sin(p.seconds * 0.5), -0.1]),
      turned(root, [0.3, 0, -1]),
      size,
    ),
    dress,
  )
}

export function beast(
  p: Paint,
  g: Game,
  a: Actor,
  x: number,
  y: number,
  blood: boolean,
  fade: number,
) {
  const dead = a.hp <= 0
  const lengths: Record<string, number> = {
    死んだ猟犬: 0.86,
    人狼: 1.5,
    バジリスク: 0.95,
    兎: 0.55,
  }
  const s = puppet(a, { x, y }, p.seconds, lengths[a.name] ?? 1.85)
  const size =
    a.name === 'バジリスク'
      ? 1.12
      : a.name === '首のない軍馬'
        ? 1.08
        : a.name === '死んだ猟犬'
          ? 1.18
          : 1
  const coat = coats[a.name] ?? coats.マティスの馬!
  const dress: Dress = {
    ...coat,
    fade,
    gore: blood ? (coat.gore ?? 0) : 0,
    wet: Math.max(coat.wet ?? 0, g.weather === '雨' && !a.floor ? 0.5 : 0),
    flash: p.flash && (a.hit ?? 0) > 0 ? 0.6 : 0,
    seed: trait(s.seed, 30) * 9,
  }
  const base = footing(p, x, y) + 0.02
  const day = g.time % 86400 >= 21600 && g.time % 86400 < 68400
  const c: Scene = { p, root: frame(x, y, base, s.angle, 0, 0, size), dress, size, a, g, s, dead }
  if (a.name !== 'マティスの馬' && a.name !== '兎' && !dead) gaze(s, a, g)
  if (dead) {
    // 横倒し。体の軸を寝かせ、脚は伸ばしたまま残す。
    const [half, tall] = a.name.includes('馬')
      ? [0.24, 1.0]
      : a.name === '人狼'
        ? [0.2, 0.7]
        : a.name === '死んだ猟犬'
          ? [0.1, 0.45]
          : [0.05, 0.1]
    if (blood)
      p.ground(
        x,
        y,
        0.085,
        tall * 1.7 + 0.2,
        tall * 1.2 + 0.2,
        0x5a1c16,
        mat.blood,
        a.angle + s.seed,
      )
    if (a.name !== 'バジリスク') {
      const way = trait(s.seed, 14) > 0.5 ? 1 : -1
      c.root = chain(
        frame(x, y, base + half * size, a.angle, 0, (way * Math.PI) / 2, size),
        frame(0, 0, -tall),
      )
    }
  } else if (a.name === '水馬' && !a.windup && !a.hit && !a.cooldown && day && shallows(g, a)) {
    sunken(c)
    return
  }
  if (a.name === '死んだ猟犬') hound(c)
  else if (a.name === '人狼') wolf(c)
  else if (a.name === 'バジリスク') basilisk(c)
  else if (a.name === '兎') rabbit(c)
  else horse(c)
}

type Phase = Flight['phase']
// 落下は直前に描画した姿からだけ補間し、地上の死体や回収物の位置は変えない。
const airborne = new WeakMap<Actor, { x: number; y: number; z: number; tick: number }>()
function phaseOf(a: Actor): Phase {
  if (a.hp <= 0) return 'land'
  const state = a.combat
  if (state?.flight) return state.flight.phase
  if (state?.special === 'climb') return 'climb'
  if (state?.special === 'dive' && a.windup) return 'warn'
  if (state?.dash) return 'dive'
  return a.z ? (a.moving ? 'cruise' : 'perch') : 'land'
}
// 翼の開き具合は、姿勢が替わっても飛ばさない。
const spread = new WeakMap<Actor, number>()

function forecast(p: Paint, a: Actor, phase: Phase, large: boolean, progress: number) {
  const dash = a.combat?.dash
  const width = large ? 1 : 0.5
  if (phase === 'climb' || !(phase === 'warn' || phase === 'dive' || a.windup)) return
  const dx = Math.cos(a.angle),
    dy = Math.sin(a.angle)
  const distance = dash ?? 1
  const tx = a.x + distance * dx,
    ty = a.y + distance * dy
  // 屋根から落ちてくる影は、範囲を描かない設定でも地面に出る。
  if (phase === 'warn' && dash) {
    const u = dash * progress
    shadeWing(
      p.air ?? p,
      a.x + u * dx,
      a.y + u * dy,
      0.152,
      large ? 3.7 : 1.6,
      large ? 3.21 : 1.24,
      0x342420,
      a.angle,
    )
  }
  if (!p.warnings) return
  const warn = 0xffdb75
  if (dash)
    for (const s of sides)
      p.ground(
        a.x + distance * dx * 0.5 - s * dy * width,
        a.y + distance * dy * 0.5 + s * dx * width,
        0.14,
        distance,
        0.122,
        warn,
        mat.warning,
        a.angle,
      )
  p.ground(tx, ty, 0.136, 2 * width, 2 * width, warn, mat.ring)
}

function wings(
  c: Body,
  trunk: Frame,
  s: Puppet,
  open: number,
  beat: number,
  large: boolean,
  dead: boolean,
) {
  const { p, root, dress, size } = c
  for (const j of sides) {
    const shoulder = at(trunk, large ? [0.42, 0.24 * j, 0.24] : [-0.1, 0.1 * j, 0.34])
    // 左側は翼を裏返して使う。膜は薄いので表裏で形が変わらない。
    const place = (from: Vec, to: Vec, lead: Vec, chord: number, long: number) => {
      const y: Vec = [to[0] - from[0], to[1] - from[1], to[2] - from[2]]
      const n = Math.hypot(...y) || 1
      const m = pointing(from, y, lead, 1)
      // pointing は x を向きに合わせる。膜の y へ入れ替える。
      const out: Frame = [m[6]!, m[7]!, m[8]!, m[0]!, m[1]!, m[2]!, m[3]!, m[4]!, m[5]!, ...from]
      return scaled(out, size * chord, (n / long) * 1, size)
    }
    const ragged = 0.9 + trait(s.seed, 40 + (j > 0 ? 1 : 0)) * 0.1
    if (!large) {
      const tip = at(
        root,
        dead
          ? [-0.3, 1.1 * j, 0.06]
          : blend([-0.5, 0.2 * j, 0.42], [0.1 - beat * 0.05, 1.5 * j, 1.25 + beat * 0.55], open),
      )
      p.volumes.put(
        wing('wax'),
        place(
          shoulder,
          tip,
          turned(root, blend([-0.5, 0.6 * j, 0.3], [1, 0, 0.15], open)),
          0.42 + 0.78 * open,
          1.25,
        ),
        dress,
      )
      continue
    }
    const wristAt: Vec = dead
      ? [j > 0 ? 0.7 : 0.1, 1.5 * j, 0.25]
      : blend([0.85, 0.72 * j, 0.1], [0.62, 1.95 * j, 1.75 + beat * 0.62], open)
    const tipAt: Vec = dead
      ? [j > 0 ? -0.9 : -1.8, 2.7 * j, 0.1]
      : blend(
          [-1.85, 0.95 * j, 0.95],
          [-0.35 - Math.abs(beat) * 0.2, 4.5 * j, 1.75 + beat * 1.5],
          open * ragged,
        )
    const wrist = at(root, wristAt),
      tip = at(root, tipAt)
    p.volumes.put(
      wing('arm'),
      place(
        shoulder,
        wrist,
        turned(root, blend([0.9, 0.5 * j, 0.1], [1, 0, 0.12], open)),
        dead ? 0.7 : 0.42 + 0.58 * open,
        1.9,
      ),
      dress,
    )
    p.volumes.put(
      wing('hand'),
      place(
        wrist,
        tip,
        turned(root, blend([0.6, 0.7 * j, 0.5], [1, 0.25 * j, 0.12], open)),
        dead ? 0.75 : 0.36 + 0.64 * open,
        2.75,
      ),
      dress,
    )
  }
}

export function winged(
  p: Paint,
  g: Game,
  a: Actor,
  anchorX: number,
  anchorY: number,
  blood: boolean,
  fade = 1,
) {
  const dead = a.hp <= 0
  const large = a.name === 'ワイバーン'
  const phase = phaseOf(a)
  let x = anchorX,
    y = anchorY,
    z = dead ? 0 : (a.z ?? 0)
  const previous = airborne.get(a)
  if (!dead && z > 0) {
    const position = previous ?? { x, y, z, tick: g.tick }
    Object.assign(position, { x, y, z, tick: g.tick })
    if (!previous) airborne.set(a, position)
  } else if (dead && previous && a.diedAt !== undefined && g.tick - previous.tick <= 35) {
    const fraction = Math.min(1, (g.time - a.diedAt) / 24 / Math.sqrt(previous.z / 4.905))
    x = previous.x + (anchorX - previous.x) * fraction
    y = previous.y + (anchorY - previous.y) * fraction
    z = previous.z * (1 - fraction * fraction)
    if (fraction === 1) airborne.delete(a)
  } else if (previous) airborne.delete(a)
  const s = puppet(a, { x, y }, p.seconds, large ? 1.9 : 1.1)
  const glide = phase === 'cruise' || phase === 'rise' || phase === 'glide',
    dive = phase === 'dive',
    wind = phase === 'warn'
  const progress = wind ? Math.max(0, 1 - (a.windup ?? 0) / (large ? 48 : 27)) : 0
  // ワイバーンは翼を畳み、ガーゴイルは開く動きで降下を知らせる。
  const want = dead
    ? 0.5
    : wind
      ? large
        ? 1 - progress * 0.75
        : 0.2 + progress * 0.8
      : dive
        ? large
          ? 0.4
          : 1
        : glide || phase === 'climb'
          ? phase === 'climb'
            ? 0.25
            : 1
          : large
            ? clamp(((a.cooldown ?? 0) - 70) / 24) * 0.8
            : 0
  const open = mix(spread.get(a) ?? want, want, 1 - Math.exp(-s.dt * 13))
  spread.set(a, open)
  const flap = p.seconds * (phase === 'rise' ? 7.5 : 5) + s.seed
  const beat = glide
    ? Math.sin(flap) * (phase === 'glide' ? 0.15 : 0.7)
    : tremble(p, s, 9, 8) * 0.03
  const ground = groundAt(p, x, y)
  if (!dead || z > 0) {
    // 地に降りた後は、体が落とす影だけにする。
    if (phase !== 'climb' && phase !== 'perch' && phase !== 'land')
      shadeWing(
        p.air ?? p,
        x,
        y,
        0.09,
        large ? 4.4 : 1.3,
        large ? 1.6 + 6 * open : 0.9 + 2 * open,
        0x40372c,
        s.angle,
      )
    if (!dead) forecast(p, a, phase, large, progress)
  } else if (blood)
    p.ground(x, y, 0.088, large ? 3 : 1.4, large ? 2.2 : 1, 0x5a1c16, mat.blood, a.angle)
  if (!large) {
    saint(p, g, a, x, y, ground + z + 0.03, s, phase, open, beat, progress, blood, fade)
    return
  }
  const dress: Dress = {
    ...coats.ワイバーン!,
    fade,
    gore: blood ? 0.06 : 0,
    wet: g.weather === '雨' ? 0.5 : 0,
    flash: p.flash && (a.hit ?? 0) > 0 ? 0.6 : 0,
    seed: 3,
  }
  const root = frame(
    x,
    y,
    ground + z + 0.02,
    s.angle,
    0,
    dead ? 0.35 : glide ? Math.max(-0.4, Math.min(0.4, -s.turn * 0.7)) : 0,
  )
  const c: Body = { p, root, dress, size: 1 }
  const feeding = !dead && !!a.combat?.feast
  const gait = dead ? 0 : phase === 'land' ? s.go : 0
  const height = dead
    ? 0.36
    : glide || dive
      ? 0.95 - beat * 0.12
      : 1.12 - s.strike * 0.12 + Math.abs(Math.sin(s.phase)) * 0.05 * gait
  const pitch = dive ? 0.55 : glide ? 0.04 + Math.sin(flap + 1) * 0.05 : feeding ? 0.32 : -0.06
  const trunk = chain(root, frame(0, 0, height, 0, pitch, Math.sin(s.phase) * 0.06 * gait))
  p.volumes.put(drakeTrunk(), trunk, dress)
  const bite = !a.windup && !glide && !dead ? clamp(((a.cooldown ?? 0) - 60) / 14) : 0
  const tear = Math.max(0, Math.sin(p.seconds * 5.1 + s.seed))
  const nape: Vec = dead
    ? [1.55, 0.5, 0.2]
    : feeding
      ? [1.5, Math.sin(p.seconds * 2.2) * 0.16, 0.42 + tear * 0.3]
      : dive
        ? [1.65, 0, 0.42]
        : glide
          ? [1.72, s.look * 0.2, 1.16 + Math.sin(flap + 2) * 0.05]
          : blend(
              [
                1.32,
                s.look * 0.4 + Math.sin(p.seconds * 0.6) * 0.1,
                1.72 + tremble(p, s, 2, 6) * 0.02,
              ],
              bite ? [1.95, 0, 0.95] : [0.95, 0, 2.0],
              Math.max(bite, s.strike),
            )
  const base = at(trunk, [0.68, 0, 0.1])
  p.volumes.put(drakeNeck(), bone(base, at(root, nape), turned(root, [0.4, 0, -1]), 1), dress)
  const skull = chain(
    root,
    frame(
      ...nape,
      s.look * 0.5,
      dead ? 0.1 : feeding ? 0.9 : glide || dive ? 0.15 : 0.3 - s.strike * 0.5,
      feeding ? Math.sin(p.seconds * 5) * 0.25 : 0,
    ),
  )
  p.volumes.put(drakeHead(), skull, dress)
  const gape = dead
    ? 0.35
    : Math.max(
        s.strike * 0.7,
        feeding ? tear * 0.5 : 0,
        dive ? 0.6 : 0.08 + 0.05 * Math.sin(p.seconds * 1.4),
      )
  p.volumes.put(drakeJaw(), chain(skull, frame(0.03, 0, -0.13, 0, gape)), dress)
  for (const j of sides) {
    const [fx, fz] = stride(s.phase + (j > 0 ? Math.PI : 0), 0.8, 0.22, 0.62)
    const foot: Vec = dead
      ? [-0.9, 0.5 * j, 0.1]
      : glide
        ? [-1.25, 0.24 * j, 0.6]
        : dive
          ? [0.5, 0.34 * j, 0.0]
          : blend([-0.12, 0.42 * j, 0.02], [-0.12 + fx, 0.36 * j, fz + 0.02], gait)
    leg(
      c,
      trunk,
      {
        hip: [-0.5, 0.2 * j, -0.05],
        upper: drakeLeg(false),
        lower: drakeLeg(true),
        a: 0.52,
        b: 0.62,
        bend: [glide ? 0.2 : 1, 0, 0.2],
      },
      foot,
    )
  }
  const points: Vec[] = [],
    thick: number[] = []
  for (let k = 1; k <= 7; k++) {
    const q = k / 7
    points.push([
      -0.9 - q * 2.5,
      dead ? q * q * 0.9 : Math.sin(p.seconds * 1.1 + s.seed - k * 0.55) * 0.42 * q,
      dead
        ? 0.1
        : height * (1 - (glide || dive ? 0.05 : 0.72) * q) +
          (glide ? Math.sin(flap - k * 0.6) * 0.2 * q : 0),
    ])
    thick.push(0.4 * (1 - q * 0.8))
  }
  train(c, segment('drake', 69), at(trunk, [-0.85, 0, -0.02]), points, thick)
  wings(c, trunk, s, open, beat, true, dead)
}

// 全身を蝋で固められた聖人。軒では膝を抱えて像に見え、首だけが先に動く。
function saint(
  p: Paint,
  g: Game,
  a: Actor,
  x: number,
  y: number,
  base: number,
  s: Puppet,
  phase: Phase,
  open: number,
  beat: number,
  progress: number,
  blood: boolean,
  fade: number,
) {
  const look = likeness(a)
  const dress: Dress = {
    ...look.dress,
    fade,
    gore: blood ? (look.dress.gore ?? 0) : 0,
    flash: p.flash && (a.hit ?? 0) > 0 ? 0.6 : 0,
  }
  const root = frame(x, y, base, s.angle, 0, 0, look.size)
  const pose = stand()
  const t = p.seconds
  const watch = a.hp > 0 ? gaze(s, a, g) : 0
  const dead = a.hp <= 0
  if (dead) {
    pose.hips = [-0.1, 0, 0.16]
    pose.hipTurn = [1.5, 0.2, 0.1]
    pose.spine = [-0.1, 0, 0.2]
    pose.feet = [
      [-0.7, -0.24, 0.06],
      [-0.86, 0.12, 0.06],
    ]
    pose.hands = [
      [0.6, -0.4, 0.05],
      [0.32, 0.5, 0.05],
    ]
    pose.toes = [1.4, 1.4]
    pose.skirt = 0.9
  } else if (phase === 'perch' || phase === 'warn') {
    const lift = ease(progress)
    pose.hips = [-0.12, 0, 0.44 + 0.2 * lift]
    pose.hipTurn = [0.35, 0, 0]
    pose.spine = [0.45 - lift * 0.3, 0, 0]
    pose.neck = [-0.6 - lift * 0.3, Math.round(Math.sin(t * 0.31 + s.seed) * 2) * 0.12, watch]
    pose.feet = [
      [0.06, -0.17, 0.07],
      [0.06, 0.17, 0.07],
    ]
    pose.hands = [
      // 掌を合わせたまま固められ、降りる前にだけ剥がれる。
      blend([0.42, -0.025, 0.86], [0.1, -0.85, 1.35], lift),
      blend([0.42, 0.025, 0.86], [0.1, 0.85, 1.35], lift),
    ]
    pose.elbows = [
      [0.2, -0.6, -1],
      [0.2, 0.6, -1],
    ]
    pose.knees = [1, 0, 0.9]
  } else if (phase === 'climb') {
    const u = Math.sin(t * 7)
    pose.hips = [0.12, 0, 0.8]
    pose.spine = [0.12, u * 0.14, 0]
    pose.neck = [-0.7, 0, watch * 0.4]
    pose.hands = [
      [0.42, -0.24, 1.55 + u * 0.24],
      [0.42, 0.24, 1.55 - u * 0.24],
    ]
    pose.feet = [
      [0.3, -0.16, 0.2 - u * 0.16],
      [0.3, 0.16, 0.2 + u * 0.16],
    ]
  } else if (phase === 'land') {
    const go = s.go
    // 四つん這いで進む。一歩ごとに体が沈んで止まり、次の手を伸ばしてから動く。
    const hold = Math.sin(s.phase * 2) * 0.5 + 0.5
    const rear = s.strike
    pose.hips = [-0.3 + rear * 0.16, 0, 0.5 + rear * 0.2 + hold * 0.05 * go]
    pose.hipTurn = [0.55 - rear * 0.4, Math.sin(s.phase) * 0.1 * go, Math.sin(s.phase) * 0.12 * go]
    pose.spine = [0.72 - rear * 0.85, Math.sin(s.phase) * 0.16 * go, -Math.sin(s.phase) * 0.2 * go]
    pose.neck = [-1.12 + rear * 0.6, 0.28 * (1 - rear) + tremble(p, s, 3, 9) * 0.05, watch]
    pose.knees = [1, 0, 0.5]
    for (const i of [0, 1] as const) {
      const j = i ? 1 : -1
      const [fx, fz] = stride(s.phase + (i ? 0 : Math.PI), 0.55, 0.12, 0.6)
      const [hx, hz] = stride(s.phase + (i ? Math.PI : 0) + 0.5, 0.6, 0.2, 0.55)
      pose.feet[i] = [-0.28 + fx * go, 0.17 * j, 0.07 + fz * go]
      pose.toes[i] = 0.5
      pose.hands[i] = blend([0.5 + hx * go, 0.24 * j, 0.05 + hz * go], [0.3, 0.42 * j, 1.55], rear)
      pose.elbows[i] = [-0.5, j, 0.35]
    }
  } else {
    const down = phase === 'dive'
    pose.hips = [-0.1, 0, down ? 1.05 : 0.95 - beat * 0.08]
    pose.hipTurn = [down ? 1.75 : 1.12, 0, 0]
    pose.spine = [-0.18, 0, 0]
    pose.neck = [-0.85, 0, watch * 0.5]
    pose.feet = [
      [down ? -0.85 : -0.82, -0.12, down ? 1.4 : 0.62],
      [down ? -0.8 : -0.9, 0.12, down ? 1.3 : 0.7],
    ]
    pose.toes = [1.3, 1.3]
    pose.hands = down
      ? [
          [0.95, -0.16, 0.55],
          [0.95, 0.16, 0.5],
        ]
      : [
          [0.35, -0.42, 0.72 + beat * 0.1],
          [0.35, 0.42, 0.72 + beat * 0.1],
        ]
  }
  // 像の頭は、下から見上げて釣り合うように大きく作られている。
  const torso = chain(
    chain(root, frame(...pose.hips, pose.hipTurn[2], pose.hipTurn[0], pose.hipTurn[1])),
    frame(0, 0, joints.waist, pose.spine[2], pose.spine[0], pose.spine[1]),
  )
  const helm = chain(
    torso,
    frame(0.01, 0, joints.neck, pose.neck[2], pose.neck[0], pose.neck[1], 1.22),
  )
  const placed = assemble(p, look.build, dress, root, pose, helm)
  look.extras?.(p, placed, dress, a, s)
  wings({ p, root, dress, size: look.size }, placed.torso, s, open, beat, false, dead)
}

const surfaced = new WeakMap<Actor, number>()
// 浅瀬の溺死者。待つ間は切れた綱と指だけを水面に出し、音に応じて手から浮かぶ。
export function lurking(p: Paint, g: Game, a: Actor, x: number, y: number, fade: number) {
  const ford = wading(g, a)
  const awake = !ford || !!(a.windup || a.cooldown || a.hit || a.search)
  if (!awake) surfaced.set(a, g.tick)
  const ticks = g.tick - (surfaced.get(a) ?? -100)
  if (!ford || a.windup || a.cooldown || a.hit || (awake && ticks >= 13)) return false
  const pull = awake ? ticks / 13 : 0
  const s = puppet(a, { x, y }, p.seconds, 1)
  const look = likeness(a)
  const ground = groundAt(p, x, y)
  const rope = tail('rope', 0.7, 0.024)
  const drift = Math.sin(p.seconds * 0.7 + s.seed)
  const float = frame(x, y, ground + 0.03, a.angle)
  p.volumes.put(
    rope,
    bone(at(float, [0.1, 0, 0]), at(float, [0.8, 0.2 + drift * 0.08, 0]), [0, 0, 1]),
    { hair: 0x6d5c40, wet: 1, fade },
  )
  p.volumes.put(
    rope,
    bone(at(float, [0.75, 0.2 + drift * 0.08, 0]), at(float, [0.4, 0.55, 0]), [0, 0, 1]),
    { hair: 0x6d5c40, wet: 1, fade },
  )
  const pose = stand()
  pose.hands = [
    [0.3, -0.12, 1.98],
    [0.36, 0.16, 1.9 + drift * 0.02],
  ]
  pose.neck = [-0.5, 0, 0]
  const depth = -1.93 + ease(pull) * 0.75
  assemble(
    p,
    look.build,
    { ...look.dress, fade },
    frame(x, y, ground + depth, a.angle, 0, 0, look.size),
    pose,
  )
  return true
}
