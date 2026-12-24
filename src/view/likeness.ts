import type { Actor, Player } from '../game/model'
import { colors, person, signature, tint, type Build, type Garb, type Headgear } from './anatomy'
import { limpArm, wristband } from './arsenal'
import { outfit } from './costumes'
import type { Paint } from './paint'
import { seedOf, trait, type Placed, type Puppet } from './people'
import { ball, carved, join, limb, lathe, mottle, sculpt, slab, type Ink } from './sculpt'
import { once } from './carvings'
import { chain, frame } from './rig'
import type { Dress } from './volume'

// 誰の体か。体格、服、染料、倍率を、保存する状態から決める。
export type Look = {
  build: Build
  dress: Dress
  size: number
  // 背の丸まりと頭の垂れ。
  slump: number
  // 倒れた体の下へ広がるもの。指定がなければ血。
  spill?: number
  extras?: (p: Paint, at: Placed, dress: Dress, a: Actor | Player, s: Puppet) => void
}
export const corpseLook: Dress = { flash: 0 }

function build(part: Partial<Build>): Build {
  const b = { ...person, ...part, key: '' }
  b.key = signature(b)
  return b
}

const figures: Record<Player['job'], Partial<Build>> = {
  // 肩の張った長身。胴衣を締め、編んだ髪を背に垂らす。
  従士: {
    shoulder: 0.88,
    waist: 0.76,
    hip: 1.02,
    limb: 0.94,
    bust: 0.95,
    depth: 0.9,
    head: 'braid',
    seed: 3,
  },
  // 細身。深い頭巾と肩布。
  弓兵: {
    shoulder: 0.83,
    waist: 0.71,
    hip: 0.98,
    limb: 0.86,
    bust: 0.85,
    depth: 0.85,
    head: 'hood',
    seed: 5,
  },
  // 腕と脚に厚みがある。額に布を締め、束ねた髪を肩の前へ出す。
  工兵: {
    shoulder: 0.87,
    waist: 0.73,
    hip: 1.09,
    limb: 0.96,
    bust: 1.1,
    depth: 0.92,
    head: 'kerchief',
    seed: 7,
  },
  // 修道女の頭布と、丈の長い衣。
  修道騎士: {
    shoulder: 0.84,
    waist: 0.71,
    hip: 1.05,
    limb: 0.88,
    bust: 1.02,
    depth: 0.9,
    head: 'veil',
    seed: 9,
  },
}
type Bearer = Pick<Player, 'job' | 'items' | 'hp' | 'bleeding'>
export function heroine(a: Bearer): Look {
  const gear = outfit(a)
  const garb: Garb = gear.rough
    ? 'shroud'
    : gear.armor === 'mail'
      ? 'mail'
      : gear.armor === 'leather'
        ? 'leather'
        : gear.armor === 'coat'
          ? 'coat'
          : a.job === '工兵'
            ? 'apron'
            : a.job === '修道騎士'
              ? 'gown'
              : 'tunic'
  return {
    build: build({
      ...figures[a.job],
      garb,
      head: gear.helmet
        ? 'kettle'
        : gear.rough && a.job === '修道騎士'
          ? 'loose'
          : figures[a.job].head!,
      boots: gear.boots,
      gloves: !gear.rough,
    }),
    dress: {
      cloth: gear.cloth,
      trim: gear.trim,
      skin: gear.skin,
      hair: gear.hair,
      gore: Math.max(0, Math.min(0.42, (70 - a.hp) / 130)) + (a.bleeding ? 0.12 : 0),
    },
    size: 0.965,
    slump: 0,
  }
}

const dull = [0x4a4438, 0x54483a, 0x3f4240, 0x5a4a3c, 0x46403c, 0x514a3a, 0x3c3a36, 0x5b5140]
const pallor = [0x7a7362, 0x6d6a5a, 0x83775f, 0x6a6556, 0x7a6a5c, 0x757360]
const locks = [0x2a221c, 0x3a3026, 0x4d463c, 0x1d1a18]

// 痩せ、膨張、欠損、曲がった背、骨の出た体、大柄の6種。
const frames: Partial<Build>[] = [
  { shoulder: 0.92, waist: 0.8, limb: 0.72, depth: 0.8, bone: 0.5, hip: 0.86 },
  { shoulder: 1.02, waist: 1.35, limb: 1.12, depth: 1.18, belly: 1, hip: 1.12, bone: 0.08 },
  { shoulder: 0.98, waist: 0.92, limb: 0.86, bone: 0.35, lost: 1 },
  { shoulder: 0.95, waist: 0.92, limb: 0.82, hunch: 1, bone: 0.22, crick: 0.16 },
  { shoulder: 0.94, waist: 0.76, limb: 0.66, depth: 0.76, bone: 0.8, hip: 0.82, crick: -0.22 },
  { shoulder: 1.1, waist: 1.08, limb: 1.05, depth: 1.08, hip: 1.02, bone: 0.15 },
]
const trades: readonly (readonly [Garb, Headgear, boolean])[] = [
  ['tunic', 'none', false],
  ['gown', 'veil', false],
  ['apron', 'cap', true],
  ['shroud', 'none', false],
  ['tunic', 'hood', true],
  ['gown', 'coif', false],
  ['coat', 'none', true],
  ['shroud', 'coif', false],
]
function walker(id: string, name: string): Look {
  const seed = seedOf(id)
  const guard = name === '元衛兵'
  const kind = Math.floor(trait(seed, 20) * frames.length)
  const body = frames[name === '走る死者' ? (kind % 2 ? 0 : 4) : kind]!
  const [garb, head, boots] = trades[Math.floor(trait(seed, 21) * trades.length)]!
  const lost =
    name === '這う死者' || guard ? 0 : (body.lost ?? 0) * (trait(seed, 22) > 0.5 ? 1 : -1)
  const pick = <T>(list: readonly T[], k: number) => list[Math.floor(trait(seed, k) * list.length)]!
  return {
    build: build({
      ...body,
      lost,
      dead: true,
      garb: guard ? 'gambeson' : garb,
      head: guard ? (trait(seed, 23) > 0.25 ? 'kettle' : 'coif') : head,
      boots: guard || boots,
      // 体つきと汚れの組み合わせを抑え、彫る形の数に上限を置く。
      seed: 1 + Math.floor(trait(seed, 24) * 3),
    }),
    dress: {
      cloth: guard
        ? pick([0x43413d, 0x4a3b35, 0x3b3f42], 25)
        : garb === 'shroud'
          ? pick([0x8b826c, 0x7a725f, 0x6f6a5c], 25)
          : pick(dull, 25),
      trim: guard ? 0x5b2f28 : pick(dull, 26),
      skin: pick(pallor, 27),
      hair: pick(locks, 28),
      gore: 0.05 + trait(seed, 29) * 0.18,
      seed: trait(seed, 30) * 10,
    },
    size: 0.94 + trait(seed, 31) * 0.1,
    slump: trait(seed, 32) * 0.8 + (body.hunch ?? 0) * 0.4,
  }
}

// 籠の縁から外へ垂れる腕の付け根。
const rims = [
  [-0.24, -0.29, 0.6],
  [-0.12, 0.29, 0.58],
  [-0.36, 0.17, 0.62],
] as const
const fixed = new Map<string, Look>()
const looks = new Map<string, Look>()

const wood: Ink = (x, y, z) => tint(0x4d3b29, 0.7 + mottle(x, y, z, 22, 3) * 0.6)
function hamper() {
  // 編んだ籠に詰めた腕と足。
  return once('basket', () =>
    sculpt(
      1 / 32,
      [-0.42, -0.36, -0.1],
      [0.04, 0.36, 0.95],
      [
        {
          field: lathe([
            [-0.05, 0.13, 0.2, -0.2],
            [0.3, 0.17, 0.26, -0.21],
            [0.62, 0.19, 0.3, -0.22],
          ]),
          ink: (x, y, z) => {
            const a = Math.floor(Math.atan2(y, x + 0.2) * 7),
              r = Math.floor(z * 22)
            return (a + r) % 2 ? tint(0x5a4830, 1) : tint(0x3a2c1d, 1)
          },
        },
        ...Array.from({ length: 9 }, (_, i) => {
          const a = i * 2.399
          const u = -0.21 + Math.cos(a) * 0.1,
            v = Math.sin(a) * 0.2
          const top = 0.7 + ((i * 7) % 5) * 0.05
          return {
            field: join(
              0.02,
              limb(u, v, 0.5, u + Math.cos(a) * 0.05, v * 1.2, top, 0.05, 0.034),
              i % 3 === 0
                ? ball(u + Math.cos(a) * 0.05, v * 1.2, top + 0.03, 0.075, 0.07, 0.085)
                : limb(
                    u + Math.cos(a) * 0.05,
                    v * 1.2,
                    top,
                    u + Math.cos(a) * 0.12,
                    v * 1.55,
                    top - 0.02 + (i % 2) * 0.12,
                    0.03,
                    0.018,
                  ),
            ),
            ink: (x: number, y: number, z: number) =>
              tint(
                mottle(x, y, z, 12, i) > 0.7 ? colors.gore : 0x7d735f,
                0.75 + mottle(x, y, z, 24, i) * 0.4,
                2,
              ),
          }
        }),
        { field: slab(-0.2, 0, 0.26, 0.2, 0.3, 0.014), ink: wood },
      ],
    ),
  )
}

const rust: Ink = (x, y, z) => tint(0x382a22, 0.6 + mottle(x, y, z, 26, 4) * 0.6, 1)
function keepsakes() {
  // 肌が石になる前に押し込まれ、抜けなくなった通行人の持ち物。胴の座標で彫る。
  const strap = tint(0x3a2618, 1.1, 2)
  return once('spoils', () =>
    sculpt(
      1 / 32,
      [-0.5, -0.42, -0.16],
      [0.34, 0.42, 0.72],
      [
        // 右の肩から突き出た剣の柄。
        { field: limb(-0.1, 0.17, 0.32, -0.21, 0.24, 0.6, 0.019, 0.019), ink: strap },
        { field: limb(-0.16, 0.12, 0.44, -0.125, 0.3, 0.41, 0.018, 0.018), ink: rust },
        { field: ball(-0.218, 0.245, 0.62, 0.032, 0.032, 0.032), ink: rust },
        // 背に沈んだ荷車の輪木と輻。
        { field: limb(-0.2, -0.26, 0.02, -0.27, -0.1, 0.36, 0.026, 0.026), ink: wood },
        { field: limb(-0.27, -0.1, 0.36, -0.2, 0.08, 0.5, 0.026, 0.022), ink: wood },
        { field: limb(-0.22, -0.16, 0.18, -0.16, 0.06, 0.12, 0.018, 0.016), ink: wood },
        // 腹に半ば埋まった鍋と、胸を横切る革帯の留め金。
        {
          field: carved(
            ball(0.2, -0.12, 0.06, 0.085, 0.09, 0.09),
            ball(0.27, -0.12, 0.07, 0.07, 0.066, 0.066),
          ),
          ink: rust,
        },
        { field: limb(0.13, 0.2, 0.33, 0.21, -0.02, 0.17, 0.021, 0.021), ink: strap },
        { field: slab(0.2, 0.05, 0.22, 0.02, 0.034, 0.03), ink: tint(0x8a7448, 0.9, 6) },
        // 脇腹から出た靴の底。
        {
          field: limb(0.09, 0.22, 0.04, 0.15, 0.31, -0.01, 0.036, 0.028),
          ink: tint(0x2a1d14, 1.2, 1),
        },
      ],
    ),
  )
}

function charcoal() {
  // 焼き上がった炭の束。縄で背の板に括ってある。
  return once('load', () =>
    sculpt(
      1 / 32,
      [-0.24, -0.28, -0.06],
      [0.05, 0.28, 0.62],
      [
        { field: slab(0, 0, 0.27, 0.025, 0.17, 0.3), ink: wood },
        ...Array.from({ length: 11 }, (_, i) => {
          const v = -0.17 + (i % 4) * 0.113 + (i % 3) * 0.012,
            u = -0.055 - Math.floor(i / 4) * 0.062
          const lift = ((i * 5) % 7) * 0.02
          return {
            field: limb(u, v, 0.03 + lift, u - 0.01, v * 0.94, 0.42 + lift, 0.036, 0.032),
            ink: (x: number, y: number, z: number) =>
              tint(0x26242a, 0.6 + mottle(x, y, z * 0.4, 30, i) * 0.8, 3),
          }
        }),
        ...[0.13, 0.36].map((z) => ({
          field: slab(-0.1, 0, z, 0.13, 0.23, 0.014),
          ink: tint(0x6a5a40, 0.9),
        })),
      ],
    ),
  )
}
function sounding() {
  return once('pole', () =>
    sculpt(
      1 / 32,
      [-0.08, -0.08, 0],
      [0.08, 0.08, 2.25],
      [
        { field: limb(0, 0, 0.03, 0.01, 0, 2.2, 0.024, 0.02), ink: wood },
        // 数えた分だけ結んだ布が、竿の上に巻き付いている。
        ...Array.from({ length: 6 }, (_, i) => ({
          field: ball(0.008, 0, 1.55 + i * 0.09, 0.036, 0.036, 0.026),
          ink: tint(i % 2 ? 0x8a8068 : 0x5c2b22, 0.9),
        })),
      ],
    ),
  )
}

const jobs = ['従士', '弓兵', '工兵', '修道騎士'] as const
// 知った人の服のまま、血の気だけが失せている。
function returned(name: string): Look | undefined {
  const job = jobs.find((j) => j === name)
  const base = job ? heroine({ job, items: [], hp: 30, bleeding: false }) : special(name)
  if (!base) return undefined
  return {
    ...base,
    build: build({ ...base.build, dead: true, crick: 0.1 }),
    dress: { ...base.dress, skin: 0x7a7362, gore: 0.16 },
    slump: 0.45,
  }
}
// 寝台の脚から足首へ延びる鎖。動ける長さだけ床に余る。
function tether(p: Paint, a: Actor | Player) {
  if (!('home' in a) || !a.bound) return
  const x = a.home.x,
    y = a.home.y + 0.62
  const iron = 0x55504a
  p.box(x, y, 0, 0.13, 0.13, 0.09, iron)
  const n = 11
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n
    const slack = Math.sin(t * Math.PI) * Math.max(0, 0.42 - Math.hypot(a.x - x, a.y - y) * 0.3)
    p.box(
      x + (a.x - x) * t + slack,
      y + (a.y - y) * t,
      0.015,
      i % 2 ? 0.085 : 0.04,
      i % 2 ? 0.04 : 0.085,
      0.03,
      iron,
      0,
      Math.atan2(a.y - y, a.x - x),
    )
  }
}
function special(name: string): Look | undefined {
  switch (name) {
    case 'リーゼ':
      return {
        build: build({
          garb: 'apron',
          head: 'veil',
          shoulder: 0.84,
          waist: 0.76,
          hip: 1.02,
          limb: 0.86,
          bust: 0.88,
          depth: 0.86,
          seed: 24,
        }),
        // 洗っても落ちない染みの残る、施療院の前掛け。
        dress: { cloth: 0x35373a, trim: 0x99907a, skin: 0x9c8370, hair: 0x5a4a3a, gore: 0.12 },
        size: 0.95,
        slump: 0.16,
      }
    case 'ティル':
      return {
        build: build({
          garb: 'shroud',
          head: 'hood',
          boots: false,
          shoulder: 0.88,
          waist: 0.82,
          hip: 0.9,
          limb: 0.78,
          depth: 0.82,
          seed: 26,
        }),
        // 灰と泥を塗り、死者の布をかぶっている。
        dress: { cloth: 0x7d745f, trim: 0x877d67, skin: 0x7d6e5c, hair: 0x33281f, gore: 0.05 },
        size: 0.76,
        slump: 0.75,
      }
    case 'ティルの母':
      return {
        build: build({
          garb: 'gown',
          head: 'braid',
          boots: false,
          shoulder: 0.84,
          waist: 0.78,
          hip: 1,
          limb: 0.78,
          bust: 0.85,
          bone: 0.2,
          seed: 28,
        }),
        dress: { cloth: 0x5b5648, trim: 0x474237, skin: 0x8a7c6a, hair: 0x3b2e24 },
        size: 0.95,
        slump: 0.3,
      }
    case 'ベルタの夫':
      return {
        build: build({
          garb: 'tunic',
          head: 'crop',
          boots: false,
          shoulder: 1.08,
          waist: 1.25,
          limb: 0.98,
          depth: 1.1,
          belly: 0.9,
          bone: 0.12,
          seed: 30,
        }),
        dress: { cloth: 0x7b725f, trim: 0x5d5546, skin: 0x7f735f, hair: 0x4d463c },
        size: 1.02,
        slump: 0.5,
        extras: (p, _placed, _dress, a) => tether(p, a),
      }
    case '黒騎士':
      return {
        build: build({
          dead: true,
          garb: 'plate',
          head: 'great',
          shoulder: 1.16,
          limb: 1.15,
          depth: 1.12,
          gloves: true,
          seed: 4,
        }),
        dress: { cloth: 0x2a292b, trim: 0x2b2624, skin: 0x5f594b, gore: 0.02, seed: 1 },
        size: 1.24,
        slump: 0,
        spill: 0x7d6d49,
      }
    case '納骨堂の巨人':
      return {
        build: build({
          dead: true,
          garb: 'shroud',
          head: 'none',
          boots: false,
          shoulder: 1.28,
          limb: 1.45,
          depth: 1.25,
          waist: 1.1,
          belly: 0.5,
          hunch: 1.2,
          bone: 0.3,
          seed: 6,
        }),
        dress: {
          cloth: 0x6d6552,
          trim: 0x4d4436,
          skin: 0x766c5b,
          hair: 0x2c2620,
          gore: 0.09,
          seed: 2,
        },
        size: 1.52,
        slump: 0.5,
        extras: (p, placed, dress, actor) => {
          const back = chain(placed.torso, frame(-0.1, 0, -0.18, 0, 0.12))
          p.volumes.put(hamper(), back, dress)
          // 詰められた腕は、運び手が止まっていても掴むものを探す。
          for (const [i, [u, v, z]] of rims.entries()) {
            const t = p.seconds * (0.9 + i * 0.23) + i * 2
            const grab = actor.hp > 0 ? Math.max(0, Math.sin(t)) ** 6 : 0
            const caught = chain(
              back,
              frame(
                u,
                v,
                z,
                Math.sin(t * 1.3) * 0.2,
                -0.3 - grab * 0.9,
                -Math.sign(v) * (0.35 + grab * 0.5),
                0.72,
              ),
            )
            p.volumes.put(limpArm(), caught, dress)
            if (i < 2)
              p.volumes.put(wristband(), chain(caught, frame(0.02, 0, -0.45, 0, 0, 0, 0.8)), dress)
          }
        },
      }
    case 'ガーゴイル':
      return {
        build: build({
          dead: true,
          garb: 'gown',
          head: 'mitre',
          boots: false,
          shoulder: 0.95,
          limb: 0.82,
          depth: 0.85,
          waist: 0.8,
          bone: 0,
          seed: 22,
        }),
        // 蝋は服も肌も同じ色に塗り込め、濡れたように光る。
        dress: {
          cloth: 0xa89770,
          trim: 0x8f7c55,
          skin: 0xb5a37c,
          hair: 0x9a8862,
          gore: 0,
          wet: 0.35,
          seed: 6,
        },
        size: 0.98,
        slump: 0.3,
        spill: 0x7d6d49,
      }
    case 'トロール':
      return {
        build: build({
          dead: true,
          garb: 'bare',
          head: 'none',
          boots: false,
          shoulder: 1.35,
          limb: 1.6,
          depth: 1.35,
          waist: 1.3,
          belly: 0.9,
          hunch: 1,
          bone: 0,
          hide: 'stone',
          seed: 8,
        }),
        dress: { cloth: 0x4b4738, trim: 0x3f3a2e, skin: 0x4c4a43, hair: 0x2f2c24, seed: 3 },
        size: 1.36,
        slump: 0.55,
        extras: (p, placed, dress) => p.volumes.put(keepsakes(), placed.torso, dress),
      }
    case '食屍鬼':
      return {
        build: build({
          dead: true,
          garb: 'bare',
          head: 'none',
          boots: false,
          shoulder: 0.95,
          limb: 0.74,
          depth: 0.82,
          waist: 0.76,
          hunch: 1.3,
          bone: 0.4,
          hide: 'tallow',
          seed: 10,
        }),
        dress: {
          cloth: 0x3e352b,
          trim: 0x3e352b,
          skin: 0x585143,
          hair: 0x3a3028,
          gore: 0.14,
          seed: 4,
        },
        size: 1.02,
        slump: 1.25,
      }
    case '溺死者':
      return {
        build: build({
          ...frames[1],
          dead: true,
          garb: 'tunic',
          head: 'none',
          boots: false,
          bone: 0.12,
          hide: 'soaked',
          seed: 12,
        }),
        dress: { cloth: 0x3a4038, trim: 0x33372f, skin: 0xa79f8c, hair: 0x20221c, wet: 1, seed: 5 },
        size: 1,
        slump: 0.6,
      }
    case '人狼':
      return {
        build: build({ garb: 'leather', head: 'hood', shoulder: 1.08, limb: 1.04, seed: 14 }),
        dress: { cloth: 0x474235, trim: 0x3b3a2c, skin: 0x9a7a62, hair: 0x33291f },
        size: 1.03,
        slump: 0.1,
      }
    case 'ヨースト':
      return {
        build: build({
          garb: 'tunic',
          head: 'hood',
          shoulder: 1.1,
          limb: 1.1,
          depth: 1.06,
          hunch: 0.55,
          seed: 16,
        }),
        // 煤は服にも肌にも染みている。背の炭は、炉へ納める分。
        dress: { cloth: 0x2b2927, trim: 0x201e1d, skin: 0x5d4b40, hair: 0x1b1817 },
        size: 1.02,
        slump: 0.3,
        extras: (p, placed, dress, a) => {
          if (a.hp > 0) p.volumes.put(charcoal(), chain(placed.torso, frame(-0.15, 0, 0)), dress)
        },
      }
    case 'ベルタ':
      return {
        build: build({
          garb: 'apron',
          head: 'cap',
          shoulder: 1.04,
          waist: 0.98,
          hip: 1.2,
          bust: 1.15,
          limb: 1.12,
          depth: 1.06,
          seed: 18,
        }),
        // 赤茶の頭布と、腕の太い体つきで遠くからも分かる。
        dress: { cloth: 0x75694f, trim: 0x6e3826, skin: 0xa88468, hair: 0x4a3324 },
        size: 0.99,
        slump: 0,
      }
    case 'マティス':
      return {
        build: build({
          garb: 'coat',
          head: 'straw',
          shoulder: 0.98,
          limb: 0.86,
          depth: 0.88,
          seed: 20,
        }),
        dress: { cloth: 0x33403f, trim: 0x4d4a3b, skin: 0x99765e, hair: 0x8a8274 },
        size: 1.06,
        slump: 0.4,
        // 沼の底を探る竿を、岸でも手放さない。
        extras: (p, placed, dress, a) => {
          if (a.hp <= 0) return
          const hand = placed.hands[1]
          const upright = placed.root.slice()
          upright[9] = hand[9]!
          upright[10] = hand[10]!
          upright[11] = placed.root[11]!
          p.volumes.put(sounding(), upright, dress)
        },
      }
  }
  return undefined
}

export function likeness(a: Actor | Player): Look {
  if ('job' in a) return heroine(a)
  // 生きている本人と、起き上がった本人は別の姿で覚える。
  const self = a.was ? a.name + a.was : a.name
  const known = fixed.get(self)
  if (known) return known
  const made = a.was ? returned(a.was) : special(a.name)
  if (made) {
    fixed.set(self, made)
    return made
  }
  const key = a.name + a.id
  let look = looks.get(key)
  if (!look) {
    if (looks.size > 600) looks.clear()
    looks.set(key, (look = walker(a.id, a.name)))
  }
  return look
}
