import {
  add,
  bells,
  blank,
  blend,
  bubbles,
  creak,
  crumble,
  dust,
  level,
  loop,
  plates,
  rate,
  reverse,
  ring,
  thud,
  throat,
  warm,
  wash,
  type Throat,
  type Wave,
} from './synth.ts'
import type { BedName, ClipName } from './samples.ts'
import { keysOf } from './table.ts'

type Random = () => number
type Make = (r: Random) => Wave

const vowels = {
  // 喉の奥、開いた口、こもった口、裂けた口
  back: [
    [420, 1, 5],
    [780, 0.6, 6],
    [2300, 0.14, 8],
  ],
  open: [
    [700, 1, 5],
    [1150, 0.7, 6],
    [2600, 0.25, 8],
    [3500, 0.12, 8],
  ],
  shut: [
    [280, 1, 4],
    [620, 0.35, 5],
  ],
  torn: [
    [950, 1, 4],
    [1900, 0.7, 5],
    [3100, 0.5, 6],
    [4300, 0.25, 6],
  ],
  vast: [
    [130, 1, 3],
    [310, 0.8, 4],
    [640, 0.35, 5],
    [1300, 0.08, 6],
  ],
} as const
const voice = (r: Random, mouth: keyof typeof vowels, v: Omit<Throat, 'mouth'>) =>
  throat(r, { ...v, mouth: vowels[mouth] })

// 角笛。息が強くなるほど倍音が開く。
function brass(r: Random, hz: number, s: number) {
  const out = blank(s)
  const phases = Array.from({ length: 14 }, () => r())
  let turns = 0
  for (let i = 0; i < out.length; i++) {
    const t = i / rate
    const near = t / s
    const force = Math.min(1, t / 0.35) * Math.min(1, (1 - near) * 3.2)
    const bend = 1 - 0.045 * Math.exp(-t * 7) + 0.004 * Math.sin(t * 27)
    turns += (hz * bend) / rate
    let y = 0
    for (let k = 1; k <= 14; k++) {
      const p = phases[k - 1]! + ((k * turns) % 1)
      y += Math.sin(p * Math.PI * 2) * (force ** (1 + k * 0.28) / k ** 0.75)
    }
    out[i] = y * (0.92 + 0.08 * r()) * Math.min(1, (1 - near) * 6)
  }
  return out
}

// 何人もの喉が少しずつずれて同じ声を出す。
function chorus(r: Random, hz: number, s: number, n: number, mouth: keyof typeof vowels) {
  const out = blank(s)
  for (let k = 0; k < n; k++) {
    const f = hz * [1, 1.5, 0.5, 1.06, 2, 0.75, 1.41][k % 7]! * (0.985 + r() * 0.03)
    const late = r() * 0.22 * s
    const long = s - late
    add(
      out,
      voice(r, mouth, {
        pitch: [
          [0, f * 0.94],
          [0.3, f],
          [1, f * (0.86 + r() * 0.1)],
        ],
        s: long,
        breath: 0.3,
        rough: 0.05,
        attack: long * 0.3,
      }),
      late,
      1 / Math.sqrt(n),
    )
  }
  return out
}

// 地の底の揺れ。低い塊が不規則に重なる。
function rumble(r: Random, s: number, tone: number, n: number) {
  const out = blank(s)
  for (let k = 0; k < n; k++)
    add(
      out,
      thud(r, { f: 44 + r() * 26, end: 27, s: 0.5 + r() * 0.8, grit: 1.4, tone }),
      r() ** 1.3 * (s - 1.4),
      0.4 + r() * 0.6,
    )
  return add(out, wash(r, { lo: 24, hi: tone * 0.6, s, attack: s * 0.25, rough: 0.7 }), 0, 1.6)
}

// 巨大な鉄を打った響き。打ち込むほど詰まって高くなる。
function iron(r: Random, hz: number, s: number) {
  return ring(r, {
    s,
    hit: 1.4,
    modes: [
      [hz, 1, s * 0.4],
      [hz * 1.007, 0.8, s * 0.38],
      [hz * 2.32, 0.7, s * 0.28],
      [hz * 3.86, 0.55, s * 0.2],
      [hz * 5.63, 0.42, s * 0.13],
      [hz * 8.1, 0.36, s * 0.08],
      [hz * 11.4, 0.26, s * 0.045],
      [hz * 16.2, 0.2, s * 0.03],
    ],
  })
}

// 正弦の束を、周期が長さの約数になる高さで重ねる。そのまま継ぎ目なく繰り返せる。
function shimmer(r: Random, s: number, tones: readonly (readonly [number, number, number])[]) {
  const out = blank(s)
  for (const [hz, gain, beats] of tones) {
    const f = Math.round(hz * s) / s
    const from = r() * 7
    for (let i = 0; i < out.length; i++) {
      const t = i / rate
      const slow = 0.55 + 0.45 * Math.sin((Math.PI * 2 * beats * t) / s + from)
      out[i]! += Math.sin(Math.PI * 2 * f * t + from) * gain * slow
    }
  }
  return out
}

// 小さな体が出す細かな音。
function flock(s: number, n: number, one: (k: number) => Wave, r: Random, front = 1) {
  const out = blank(s)
  for (let k = 0; k < n; k++) add(out, one(k), r() ** front * s * 0.8, 0.4 + r() * 0.6)
  return out
}

// 録音にない音。
const own = {
  warhorn: (r) => brass(r, 116, 2.6),
  hornLow: (r) => brass(r, 77.8, 3.2),
  choir: (r) => chorus(r, 98, 2.6, 7, 'open'),
  choirLow: (r) => chorus(r, 55, 3, 6, 'vast'),
  choirBack: (r) => reverse(chorus(r, 73, 2.4, 6, 'back')),
  // 口を閉じる音と開く音を交互に重ね、一人ずつ息継ぎをずらす。
  prayer: (r) => {
    const out = blank(2.5)
    for (const base of [102, 124, 157, 185]) {
      let t = r() * 0.28
      for (const [mouth, s] of [
        ['shut', 0.4],
        ['back', 0.31],
        ['shut', 0.55],
        ['open', 0.35],
        ['shut', 0.65],
      ] as const) {
        const f = base * (0.95 + r() * 0.1)
        const part = voice(r, mouth, {
          pitch: [
            [0, f],
            [0.45, f * 1.04],
            [1, f * 0.89],
          ],
          s,
          attack: 0.09,
          breath: 0.19,
          rough: 0.025,
          curve: 0.86,
          edge: 0.21,
        })
        add(out, part, t, mouth === 'shut' ? 1 : 0.72)
        t += s * (0.74 + r() * 0.2)
      }
    }
    return out
  },
  earth: (r) => rumble(r, 3.4, 170, 9),
  bodyDeep: (r) => thud(r, { f: 78, end: 30, s: 0.85, grit: 0.9, tone: 320 }),
  // 楔。木槌ではなく鉄の柱の鳴りにする。
  wedge: (r) => iron(r, 68, 3.6),
  wedgeHigh: (r) => iron(r, 103, 2.6),
  // 巨大な節が曲がる。軋みの間隔が一つずつ分かるほど遅い。
  knuckle: (r) =>
    blend(
      3,
      [creak(r, { from: 26, to: 7, s: 3, body: 150, jerk: 0.6, q: 5 }), 1],
      [thud(r, { f: 60, end: 26, s: 1.1, grit: 1, tone: 260 }), 1.2, 0.05],
    ),
  // 目に見据えられた時の、細い光の唸り。
  glare: (r) =>
    shimmer(r, 4, [
      [61, 1, 1],
      [122.5, 0.5, 2],
      [733, 0.16, 3],
      [741, 0.16, 5],
      [1493, 0.13, 7],
      [2217, 0.1, 11],
      [3319, 0.05, 13],
    ]),
  tinnitus: (r) =>
    shimmer(r, 4, [
      [3140, 1, 1],
      [3163, 0.6, 2],
      [5290, 0.35, 3],
      [6120, 0.12, 5],
    ]),
  lens: (r) =>
    blend(
      1.6,
      [wash(r, { lo: 500, hi: 3400, s: 1.6, attack: 1.4, curve: 0.5, glide: 3 }), 0.4],
      [
        ring(r, {
          s: 1.4,
          hit: 0,
          modes: [
            [741, 0.5, 0.8],
            [1493, 0.4, 0.6],
            [2217, 0.3, 0.5],
          ],
        }),
        0.5,
        0.2,
      ],
    ),
  sizzle: (r) =>
    blend(
      1.3,
      [wash(r, { lo: 2800, hi: 7600, s: 1.3, attack: 0.02, rough: 0.8 }), 1],
      [crumble(r, { n: 40, lo: 1800, hi: 6500, s: 1.1, grain: 0.004 }), 0.8],
    ),
  quill: (r) =>
    flock(
      0.75,
      6,
      () => wash(r, { lo: 1900, hi: 4200 + r() * 2000, s: 0.09 + r() * 0.07, rough: 0.6 }),
      r,
    ),
  tick: (r) => thud(r, { f: 620, end: 380, s: 0.07, grit: 0.5, tone: 2600 }),
  refuse: (r) =>
    blend(
      0.36,
      [thud(r, { f: 150, end: 96, s: 0.17, grit: 0.6, tone: 700 }), 1],
      [thud(r, { f: 122, end: 82, s: 0.2, grit: 0.6, tone: 600 }), 0.9, 0.13],
    ),
  // 指先で床を叩いて進む手。
  fingers: (r) =>
    blend(
      0.5,
      ...[0, 0.055, 0.105, 0.16, 0.29].map(
        (at, i) =>
          [
            thud(r, { f: 420 + r() * 260, end: 240, s: 0.06, grit: 0.9, tone: 2400 }),
            0.6 + (i === 4 ? 0.6 : 0),
            at,
          ] as const,
      ),
    ),
  // 自分の鼓動。大きな鼓動と違い、近く、乾いて、小さい。
  ownHeart: (r) =>
    blend(
      0.5,
      [thud(r, { f: 105, end: 62, s: 0.16, grit: 0.25, tone: 420 }), 1],
      [thud(r, { f: 128, end: 78, s: 0.12, grit: 0.25, tone: 460 }), 0.65, 0.19],
    ),
  // 重い体が水と肉の中で向きを変える。
  churn: (r) =>
    blend(
      1.8,
      [bubbles(r, { n: 46, lo: 90, hi: 520, s: 1.8, long: 0.09, rise: 1.5 }), 1],
      [wash(r, { lo: 60, hi: 420, s: 1.8, attack: 0.5, rough: 0.8 }), 1],
    ),
  // 琥珀色の小さな虫。
  mandibles: (r) =>
    blend(
      0.8,
      [crumble(r, { n: 34, lo: 2400, hi: 7000, s: 0.8, grain: 0.0025, q: 9, front: 1 }), 1],
      [bubbles(r, { n: 12, lo: 700, hi: 1900, s: 0.8, long: 0.025, rise: 2.2 }), 0.3],
    ),
} satisfies Record<string, Make>
type PatchName = keyof typeof own
export type Grain = ClipName | PatchName

const foot = (f: number, tone: number, s = 0.26): Make => {
  return (r) => thud(r, { f: f * (0.92 + r() * 0.16), s, grit: 0.7, tone })
}
const brush =
  (lo: number, hi: number, s: number, rough = 0.7): Make =>
  (r) =>
    wash(r, { lo, hi: hi * (0.9 + r() * 0.2), s, attack: s * 0.3, rough })
const bits =
  (n: number, lo: number, hi: number, s: number, grain = 0.012, front = 1.8): Make =>
  (r) =>
    crumble(r, { n, lo, hi, s, grain, front })
const metal =
  (hz: number, fall: number, s = fall * 1.6): Make =>
  (r) =>
    ring(r, { modes: plates(hz * (0.95 + r() * 0.1), fall, r), s, hit: 0.5 })
const links =
  (n: number, hz: number, s: number): Make =>
  (r) =>
    flock(
      s,
      n,
      () => ring(r, { modes: plates(hz * (0.7 + r() * 0.8), 0.05, r), s: 0.14, hit: 0.2 }),
      r,
    )
const squeal =
  (from: number, to: number, s: number, body = 700): Make =>
  (r) =>
    creak(r, {
      from: from * (0.9 + r() * 0.2),
      to: to * (0.9 + r() * 0.2),
      s,
      body,
      jerk: 0.35,
    })
const cry =
  (
    mouth: keyof typeof vowels,
    from: number,
    to: number,
    v: Omit<Throat, 'mouth' | 'pitch'>,
  ): Make =>
  (r) => {
    const k = 0.93 + r() * 0.14
    return voice(r, mouth, {
      ...v,
      pitch: [
        [0, from * k * 0.85],
        [0.25, from * k * 1.08],
        [1, to * k],
      ],
    })
  }
const air = (lo: number, hi: number, s: number, attack: number): Make => {
  return (r) => wash(r, { lo, hi, s, attack: s * attack, curve: 1.4, rough: 0.3 })
}
const wet = (n: number, lo: number, hi: number, s: number, noise = 0.6): Make => {
  return (r) =>
    blend(
      s,
      [bubbles(r, { n, lo, hi, s, long: 0.05 }), 1],
      [wash(r, { lo: lo * 0.8, hi: hi * 2, s, attack: 0.012, curve: 3, rough: 0.6 }), noise],
    )
}
const both =
  (a: Make, b: Make, gain = 1, at = 0): Make =>
  (r) => {
    const x = a(r)
    const y = b(r)
    return blend(Math.max(x.length / rate, y.length / rate + at), [x, 1], [y, gain, at])
  }

// 録音の代わり。録音と同じ名前で引けるので、鳴らし方の表は一つで済む。
const spare: Record<ClipName, Make> = {
  stepEarth: foot(92, 600),
  stepGrass: brush(900, 4200, 0.3),
  stepStraw: brush(1500, 5200, 0.3, 0.9),
  stepMud: wet(6, 180, 600, 0.32, 1),
  stepStone: both(foot(170, 2600, 0.14), bits(3, 1800, 4200, 0.12, 0.004), 0.5),
  stepWood: both(foot(132, 1200, 0.22), metal(210, 0.03), 0.4),
  boardCreak: squeal(38, 22, 0.7, 480),
  stepWater: wet(9, 380, 1500, 0.4, 1),
  drag: brush(300, 1800, 0.75, 0.9),
  dragBody: brush(140, 1100, 1.1, 0.8),
  rush: foot(110, 900, 0.18),
  gear: links(6, 1500, 0.45),
  hoof: both(foot(240, 1900, 0.16), metal(410, 0.025), 0.5),
  paw: both(brush(200, 1500, 0.8), foot(90, 700), 0.8, 0.3),
  collar: links(4, 2900, 0.35),
  moan: cry('back', 112, 82, { s: 1, breath: 0.3, rough: 0.12 }),
  horde: (r) => chorus(r, 92, 2, 6, 'back'),
  womanMoan: cry('back', 214, 168, { s: 1.2, breath: 0.35, rough: 0.08 }),
  wheeze: cry('back', 74, 60, { s: 1.3, breath: 1.3, rough: 0.3, attack: 0.4 }),
  throat: cry('shut', 62, 48, { s: 1.4, breath: 0.5, rough: 0.4, growl: [22, 0.7] }),
  breath: air(500, 2300, 0.55, 0.45),
  gasp: air(900, 3600, 0.5, 0.75),
  pant: air(700, 2700, 0.6, 0.3),
  heave: air(260, 1500, 1, 0.4),
  bark: cry('open', 118, 70, { s: 0.5, breath: 0.7, rough: 0.35, growl: [34, 0.6], attack: 0.03 }),
  hurt: cry('open', 175, 120, { s: 0.35, breath: 0.4, rough: 0.12, attack: 0.02 }),
  grunt: cry('open', 285, 215, { s: 0.36, breath: 0.4, rough: 0.08, attack: 0.02 }),
  sob: cry('open', 330, 240, { s: 0.8, breath: 0.8, rough: 0.12, growl: [6, 0.8] }),
  manSob: cry('back', 170, 120, { s: 1.2, breath: 0.8, rough: 0.16, growl: [5, 0.8] }),
  scream: cry('torn', 720, 520, { s: 1.2, breath: 0.3, rough: 0.12, attack: 0.04, edge: 0.7 }),
  deathcry: cry('open', 330, 190, { s: 1.4, breath: 0.5, rough: 0.25, attack: 0.05, edge: 0.6 }),
  yell: cry('open', 240, 215, { s: 1.5, breath: 0.12, rough: 0.03, attack: 0.08 }),
  laugh: cry('open', 128, 92, { s: 1.6, breath: 0.4, rough: 0.12, growl: [4.6, 1] }),
  titter: cry('open', 310, 250, { s: 1.5, breath: 0.4, rough: 0.08, growl: [6.2, 1] }),
  whisper: air(900, 3200, 0.22, 0.4),
  mutant: cry('back', 72, 58, { s: 1.6, breath: 0.9, rough: 0.35, growl: [5, 0.8] }),
  crack: bits(3, 1300, 3600, 0.16, 0.006, 4),
  bone: both(bits(6, 700, 2400, 0.32, 0.009), foot(210, 1600, 0.12), 0.5),
  chew: both(bits(9, 500, 1900, 0.9, 0.012, 1), wet(14, 200, 700, 0.9), 0.7),
  gore: wet(16, 130, 640, 0.6, 1.2),
  growl: cry('shut', 70, 52, { s: 1.3, breath: 0.5, rough: 0.3, growl: [27, 0.8] }),
  snarl: cry('open', 128, 92, { s: 0.9, breath: 0.8, rough: 0.35, growl: [36, 0.8] }),
  woof: cry('open', 240, 120, { s: 0.34, breath: 0.5, rough: 0.25, attack: 0.015, edge: 0.6 }),
  beast: cry('back', 96, 66, { s: 1.3, breath: 0.7, rough: 0.35, growl: [30, 0.85] }),
  howl: cry('open', 420, 300, { s: 2.6, breath: 0.12, rough: 0.03, attack: 0.6 }),
  troll: cry('vast', 58, 40, { s: 1.8, breath: 0.6, rough: 0.35, growl: [19, 0.7] }),
  lizard: cry('shut', 48, 36, { s: 1.2, breath: 0.7, rough: 0.3, growl: [15, 0.9] }),
  hiss: air(1400, 6200, 1.2, 0.2),
  shriek: cry('torn', 560, 340, { s: 1.3, breath: 0.5, rough: 0.3, attack: 0.06, edge: 0.7 }),
  harpy: cry('torn', 880, 620, { s: 1.4, breath: 0.5, rough: 0.25, growl: [48, 0.6], edge: 0.8 }),
  eagle: cry('torn', 610, 760, { s: 1.6, breath: 0.2, rough: 0.05, edge: 0.7 }),
  neigh: cry('open', 760, 330, { s: 1.5, breath: 0.4, rough: 0.16, growl: [11, 0.8], edge: 0.7 }),
  bray: cry('open', 190, 110, { s: 1.6, breath: 0.6, rough: 0.3, growl: [24, 0.7] }),
  caw: cry('torn', 480, 400, { s: 0.28, breath: 0.6, rough: 0.3, growl: [70, 0.7], attack: 0.02 }),
  squeak: cry('torn', 2100, 1700, { s: 0.4, breath: 0.2, rough: 0.2, growl: [14, 0.9], edge: 0.9 }),
  quills: bits(38, 1600, 5200, 1.1, 0.004, 1),
  deep: cry('vast', 52, 36, { s: 2.2, breath: 0.5, rough: 0.2, growl: [11, 0.5] }),
  purr: cry('shut', 84, 70, { s: 1.9, breath: 0.4, rough: 0.2, growl: [24, 0.85] }),
  roar: cry('open', 110, 64, { s: 1.9, breath: 1, rough: 0.4, growl: [31, 0.6], edge: 0.6 }),
  tusk: cry('open', 210, 96, { s: 1.4, breath: 0.5, rough: 0.3, growl: [22, 0.6] }),
  bellow: cry('vast', 82, 62, { s: 2.2, breath: 0.2, rough: 0.06 }),
  snort: air(180, 1300, 0.7, 0.12),
  panting: air(800, 3000, 0.6, 0.35),
  wing: air(90, 620, 0.7, 0.4),
  hide: brush(180, 1500, 0.7),
  cloth: brush(600, 3200, 0.3),
  leather: both(brush(300, 1500, 0.6), squeal(55, 40, 0.5, 900), 0.4),
  creak: squeal(46, 74, 1.1, 640),
  creakLong: squeal(30, 19, 2, 420),
  bigCreak: squeal(24, 40, 1.5, 330),
  groaning: squeal(16, 9, 2.6, 190),
  hinge: squeal(150, 260, 0.7, 1500),
  doorShut: both(foot(88, 700, 0.5), bits(4, 900, 2400, 0.3), 0.5, 0.03),
  doorBang: both(foot(105, 1100, 0.4), metal(180, 0.04), 0.6),
  knock: both(foot(190, 1500, 0.16), metal(330, 0.02), 0.5),
  splinter: both(bits(18, 600, 3200, 0.7, 0.014, 2.4), foot(130, 1500, 0.2)),
  breach: both(bits(34, 300, 2400, 1.5, 0.02), foot(70, 700, 0.6), 1.3),
  collapse: both(bits(60, 180, 1600, 2.2, 0.03, 1.2), foot(48, 400, 1.2), 1.5),
  timber: both(foot(74, 600, 0.7), squeal(24, 16, 0.9, 300), 0.6, 0.1),
  dragWood: both(brush(160, 1200, 1, 0.9), squeal(40, 30, 0.9, 340), 0.7),
  chop: both(foot(160, 1700, 0.18), bits(4, 900, 2600, 0.15), 0.7),
  glass: links(12, 3600, 0.6),
  pane: both(links(20, 2900, 1.2), bits(10, 2400, 6000, 0.3), 0.6),
  pottery: both(bits(16, 900, 3200, 0.7, 0.011), links(5, 1500, 0.5), 0.6),
  latch: links(2, 1300, 0.18),
  key: links(6, 2600, 0.5),
  bolt: both(brush(400, 1900, 0.4), links(2, 900, 0.2), 1, 0.3),
  chain: links(14, 1900, 0.9),
  chainDrag: links(30, 1400, 1.5),
  mail: links(26, 3400, 1),
  plate: metal(520, 0.12),
  iron: metal(980, 0.2),
  nail: both(metal(2100, 0.06), foot(300, 2200, 0.08), 0.7),
  spike: both(metal(720, 0.14), foot(150, 1300, 0.2)),
  grate: squeal(210, 320, 1.2, 1900),
  screech: squeal(330, 520, 1.4, 2300),
  ratchet: (r) =>
    blend(1.1, ...Array.from({ length: 9 }, (_, i) => [metal(700, 0.02)(r), 1, i * 0.12] as const)),
  clank: metal(240, 0.5, 1.5),
  toll: (r) => ring(r, { modes: bells(220, 2.6), s: 3.1, hit: 0.6 }),
  handbell: (r) => ring(r, { modes: bells(980, 1.4), s: 2.6, hit: 0.3 }),
  jingle: links(5, 3300, 0.45),
  coins: links(14, 4200, 0.6),
  foghorn: (r) => brass(r, 138, 3),
  punch: foot(120, 1300, 0.24),
  bodyfall: both(foot(72, 500, 0.5), brush(200, 1200, 0.4), 0.4),
  swing: air(380, 1700, 0.32, 0.55),
  bow: both(metal(190, 0.09), air(900, 3000, 0.2, 0.2), 0.4),
  arrowWood: both(foot(230, 2400, 0.14), metal(420, 0.05), 0.5, 0.01),
  arrowSoft: foot(150, 1200, 0.2),
  rock: both(foot(66, 700, 0.6), bits(10, 400, 1700, 0.7, 0.02), 0.8),
  chip: both(bits(8, 1400, 4200, 0.35, 0.008), foot(260, 2400, 0.1), 0.6),
  rubble: bits(34, 300, 1900, 1.2, 0.02, 1.2),
  boulders: both(bits(40, 120, 900, 2.2, 0.05, 1), foot(50, 400, 1), 1.4),
  slide: both(bits(90, 160, 1300, 3, 0.02, 0.9), brush(50, 500, 3), 1.2),
  grind: both(brush(90, 900, 1.4, 0.9), squeal(26, 20, 1.4, 260), 0.8),
  claw: bits(4, 2400, 5600, 0.3, 0.007),
  scratch: brush(1100, 4200, 0.8, 1),
  pick: both(metal(1650, 0.05), bits(9, 900, 3000, 0.4), 0.8, 0.01),
  shovel: both(brush(500, 3400, 0.5, 0.8), foot(100, 700, 0.3), 0.7, 0.3),
  splash: wet(24, 420, 1900, 0.8, 1.2),
  plunge: wet(34, 130, 800, 1.3, 1.6),
  drop: (r) => bubbles(r, { n: 1, lo: 700, hi: 1300, s: 0.35, long: 0.09, rise: 1.9 }),
  oar: wet(20, 260, 1100, 1.1, 1),
  gurgle: wet(30, 140, 620, 1.4, 0.4),
  boil: wet(18, 80, 380, 1.4, 0.4),
  pour: wet(60, 500, 1700, 1.3, 0.5),
  sunkIron: (r) => ring(r, { modes: plates(118, 1, r), s: 2.4, hit: 0.3 }),
  match: both(air(1800, 6000, 0.7, 0.1), bits(12, 2000, 5200, 0.4, 0.004), 0.6),
  flare: air(120, 1300, 0.9, 0.25),
  ember: bits(16, 1100, 4600, 1.2, 0.005, 1),
  sawing: (r) =>
    blend(
      1.9,
      ...Array.from(
        { length: 4 },
        (_, i) => [brush(700, 3000, 0.42, 0.9)(r), 1, i * 0.47] as const,
      ),
    ),
  millwheel: wet(50, 200, 900, 1.9, 1),
  millgear: squeal(14, 14, 1.9, 380),
  wagon: both(squeal(18, 26, 1.5, 420), bits(20, 200, 900, 1.5, 0.02, 1), 0.7),
  wheelSqueak: squeal(210, 300, 0.55, 1700),
  sluice: wet(90, 300, 1500, 2.2, 1.6),
  paper: brush(1700, 5200, 0.6, 1),
  thunder: (r) => rumble(r, 3.4, 420, 14),
}

const hum = (lo: number, hi: number, rough = 0.5, grow = 0): Make => {
  return (r) => {
    const x = wash(r, { lo, hi, s: 7, attack: 0.01, curve: 0.001, rough })
    return grow ? add(x, bits(150, 1200, 5000, 7, 0.004, 1)(r), 0, grow) : x
  }
}
const held = (s: number, mouth: keyof typeof vowels, hz: number, n: number): Make => {
  return (r) => {
    const out = blank(s)
    for (let k = 0; k < n; k++) {
      const one = cry(mouth, hz * (0.8 + r() * 0.5), hz * (0.7 + r() * 0.3), {
        s: 1.4 + r() * 1.4,
        breath: 0.4,
        rough: 0.12,
      })(r)
      add(out, one, r() * (s - 2.8), 0.4 + r() * 0.6)
    }
    return out
  }
}
const beds: Record<BedName, Make> = {
  windOpen: hum(60, 520, 0.5),
  windWood: hum(300, 1900, 0.5),
  windTown: hum(240, 1100, 0.6),
  room: both(hum(50, 240, 0.4), squeal(6, 6, 6, 300), 0.2),
  cave: hum(30, 150, 0.4),
  marsh: both(hum(300, 1300, 0.5), wet(60, 300, 900, 7, 0), 0.3),
  fire: hum(50, 420, 0.8, 0.4),
  rain: hum(1100, 5200, 0.1, 0.5),
  roof: hum(400, 2100, 0.2, 0.8),
  dread: (r) =>
    shimmer(r, 7, [
      [65, 1, 1],
      [69, 0.8, 2],
      [92, 0.6, 3],
      [131, 0.3, 2],
    ]),
  strain: (r) =>
    shimmer(r, 7, [
      [311, 0.5, 1],
      [330, 0.5, 2],
      [466, 0.35, 3],
      [659, 0.2, 2],
    ]),
  pulse: (r) => {
    const out = blank(8)
    for (let i = 0; i < 8; i++)
      add(out, thud(r, { f: 70, end: 40, s: 0.4, grit: 0.4, tone: 200 }), i, i % 2 ? 0.7 : 1)
    return out
  },
  flies: (r) => {
    const x = hum(300, 1500, 0.7)(r)
    add(x, squeal(228, 232, 7, 900)(r), 0, 0.8)
    return add(x, squeal(251, 243, 7, 1200)(r), 0, 0.6)
  },
  crowd: held(8, 'back', 96, 22),
  voices: held(8, 'shut', 128, 40),
  blood: both(hum(40, 180, 0.7), wet(50, 80, 330, 7, 0), 1),
}

export const isOwn = (name: string): name is PatchName => name in own
export const patchNames = keysOf(own)
// 継ぎ目なく繰り返せるように作った物。ほかは末尾を細らせる。
const endless = new Set<string>(['glare', 'tinnitus'])
export function patch(name: Grain, take = 0): Wave {
  const r = dust(take * 7919 + 17, name)
  const make: Make = isOwn(name) ? own[name] : spare[name]
  if (endless.has(name)) {
    const x = make(r)
    let top = 0
    for (const v of x) top = Math.max(top, Math.abs(v))
    for (let i = 0; i < x.length; i++) x[i]! *= 0.4 / top
    return x
  }
  return level(make(r))
}
export function patchBed(name: BedName): Wave {
  const x = loop(warm(make(name), 1.2), 1)
  let sum = 0
  let top = 0
  for (const v of x) {
    sum += v * v
    top = Math.max(top, Math.abs(v))
  }
  const gain = Math.min(0.13 / Math.sqrt(sum / x.length), 0.85 / top)
  for (let i = 0; i < x.length; i++) x[i]! *= gain
  return x
}
const make = (name: BedName) => beds[name](dust(3, 'bed:' + name))
