import {
  ball,
  carved,
  hollow,
  join,
  lathe,
  limb,
  mottle,
  plates,
  sculpt,
  slab,
  swell,
  turned,
  within,
  type Field,
  type Ink,
  type Layer,
} from './sculpt'
import { once } from './carvings'
import { dyed, glossy, slot, type Volume } from './volume'

// 人の部位を関節ごとに彫る。寸法は身長約1.76 mの体で、頭は身長の約1/7.4。
export const grain = 1 / 48
export const joints = {
  hip: 0.92,
  waist: 0.12,
  neck: 0.43,
  shoulder: 0.352,
  thigh: 0.44,
  shin: 0.41,
  ankle: 0.07,
  upper: 0.275,
  fore: 0.25,
} as const

export type Garb =
  | 'tunic'
  | 'gown'
  | 'gambeson'
  | 'mail'
  | 'leather'
  | 'coat'
  | 'plate'
  | 'shroud'
  | 'apron'
  | 'bare'
export type Headgear =
  | 'none'
  | 'coif'
  | 'hood'
  | 'cap'
  | 'straw'
  | 'kettle'
  | 'great'
  | 'veil'
  | 'braid'
  | 'loose'
  | 'kerchief'
  | 'crop'
  | 'bun'
  | 'mitre'
export type Build = {
  key: string
  dead: boolean
  // 肩幅、胸の厚み、腰の細さ、尻、手足の太さ。1が標準。
  shoulder: number
  depth: number
  waist: number
  hip: number
  limb: number
  bust: number
  belly: number
  hunch: number
  // 首の傾きと、失った腕（-1が左、1が右）、露出した骨の量。
  crick: number
  lost: number
  bone: number
  garb: Garb
  head: Headgear
  boots: boolean
  gloves: boolean
  // 割れた石、溶けた脂、屍蝋のように、怪物ごとに変わり果てた肌。
  hide: 'skin' | 'stone' | 'tallow' | 'soaked'
  seed: number
}
export const person: Build = {
  key: 'person',
  dead: false,
  shoulder: 1,
  depth: 1,
  waist: 1,
  hip: 1,
  limb: 1,
  bust: 0,
  belly: 0,
  hunch: 0,
  crick: 0,
  lost: 0,
  bone: 0,
  garb: 'tunic',
  head: 'crop',
  boots: true,
  gloves: false,
  hide: 'skin',
  seed: 1,
}

const cloth = (v: number, gloss = 0) => glossy(dyed(slot.cloth, v), gloss)
const trim = (v: number, gloss = 0) => glossy(dyed(slot.trim, v), gloss)
const skin = (v: number, gloss = 1) => glossy(dyed(slot.skin, v), gloss)
const hair = (v: number, gloss = 1) => glossy(dyed(slot.hair, v), gloss)
const scale = (c: number, v: number) =>
  (Math.min(255, ((c >> 16) & 255) * v) << 16) |
  (Math.min(255, ((c >> 8) & 255) * v) << 8) |
  Math.min(255, (c & 255) * v)
export const tint = (c: number, v: number, gloss = 0) => glossy(scale(c, v) || 1, gloss)
export const colors = {
  bone: 0xa89a7c,
  wax: 0xb7a47a,
  gore: 0x3a1713,
  tallow: 0x8d7c50,
  leather: 0x3d2c20,
  iron: 0x4b4c4e,
  steel: 0x74767a,
  sable: 0x2f2d2e,
  linen: 0x8f8673,
  mud: 0x3a2f24,
} as const

// 布は縦の襞と、裾へ向かう汚れで明暗を付ける。
function weave(b: Build, low: number, high: number): Ink {
  return (x, y, z) => {
    const fold = Math.sin(Math.atan2(y, x) * 9 + mottle(x, y, z, 9, b.seed) * 5)
    const dirt = Math.max(0, 1 - (z - low) / (high - low || 1))
    const v =
      0.92 + fold * 0.13 + (mottle(x, y, z, 26, b.seed + 3) - 0.5) * 0.3 - dirt * dirt * 0.28
    return cloth(v)
  }
}
function rings(): Ink {
  // 鎖は段ごとに光る粒をずらす。
  return (x, y, z) => {
    const row = Math.floor(z / grain),
      a = Math.floor((x + y) / grain) + row
    return tint(colors.steel, row % 2 ? 0.55 : a % 2 ? 1.02 : 0.72, 5)
  }
}
const quilt =
  (b: Build): Ink =>
  (x, y, z) => {
    const seam = Math.abs(((Math.atan2(y, x + 0.02) * 9) / Math.PI + 40) % 1) < 0.2
    const row = Math.abs((z * 14 + 20) % 1) < 0.12
    return cloth(
      (seam || row ? 0.66 : 1) + (mottle(x, y, z, 22, b.seed) - 0.5) * 0.28 - (z < -0.1 ? 0.15 : 0),
    )
  }
// 石になった肌は大きな板に割れ、縁が段になっている。
const slabs = (b: Build, x: number, y: number, z: number) => plates(x, y, z * 0.8, 9, b.seed + 40)
const crust = (b: Build, f: Field): Field =>
  b.hide === 'stone'
    ? (x, y, z) => {
        const [id, gap] = slabs(b, x, y, z)
        return f(x, y, z) + (gap < 0.16 ? 0.018 : 0) - id * 0.024
      }
    : f
const grease: Ink = (x, y, z) => tint(colors.tallow, 0.72 + mottle(x, y, z, 20, 7) * 0.5, 6)
// 体から離れて垂れた皮膚。裏は湿って暗い。
const flap = (b: Build, ...strips: Field[]): Layer => ({
  field: join(0.01, ...strips),
  ink: (x, y, z) =>
    mottle(x, y, z, 26, b.seed + 8) > 0.72
      ? tint(0x4a3027, 1, 5)
      : skin(b.hide === 'soaked' ? 1.12 : 0.9, 4),
})
const flesh =
  (b: Build): Ink =>
  (x, y, z) => {
    if (!b.dead) return skin(0.98 + (mottle(x, y, z, 20, b.seed) - 0.5) * 0.12)
    if (b.hide === 'stone') {
      const [id, gap] = slabs(b, x, y, z)
      if (gap < 0.16) return tint(0x15110e, 1)
      return skin(0.62 + id * 0.45 + (mottle(x, y, z, 44, b.seed) - 0.5) * 0.4, 0)
    }
    if (b.hide === 'soaked') {
      // ふやけた皮膚が剥け、縁だけ白く残る。
      const peel = mottle(x, y, z, 11, b.seed + 60)
      if (peel > 0.68) return tint(0x5f4a40, 0.8 + mottle(x, y, z, 34, 2) * 0.4, 5)
      if (peel > 0.62) return skin(1.12, 5)
      return skin(0.88 + (mottle(x, y, z, 24, b.seed) - 0.5) * 0.24, 5)
    }
    const rot = mottle(x, y, z, 17, b.seed + 9),
      vein = mottle(x, y, z, 34, b.seed + 5)
    // 鬱血と剥けた肌。骨が見える傷は量を個体ごとに変える。
    if (rot > 0.93 - b.bone * 0.25) return tint(colors.gore, 0.8 + vein * 0.6, 5)
    return skin(0.78 + rot * 0.34 - (vein > 0.7 ? 0.22 : 0), 2)
  }
const leather =
  (b: Build, v = 1): Ink =>
  (x, y, z) =>
    tint(colors.leather, v * (0.85 + mottle(x, y, z, 24, b.seed) * 0.45), 2)

// 破れと、裂け目から見える傷。生きた人の服には使わない。
function rent(b: Build, ink: Ink, amount: number): Ink {
  if (!b.dead) return ink
  return (x, y, z, d) => {
    const hole = mottle(x, y, z, 8.5, b.seed + 21)
    if (hole > 1 - amount * 0.55) return hole > 1.03 - amount * 0.55 ? 0 : cloth(0.42)
    const stain = mottle(x, y, z, 6, b.seed + 33)
    if (stain > 0.7) return tint(colors.gore, 0.55 + mottle(x, y, z, 30, 2) * 0.4, 1)
    return ink(x, y, z, d)
  }
}

export function torso(b: Build): Volume {
  const w = b.shoulder,
    t = b.depth
  const back = -0.05 * b.hunch
  const trunk = lathe(
    [
      [-0.08, 0.1 * t * (0.55 + 0.45 * b.hip), 0.142 * b.hip],
      [0.01, 0.086 * t * b.waist, 0.114 * b.waist],
      [0.13, 0.1 * t, 0.13 * (0.55 * b.waist + 0.45 * w), back * 0.4],
      [0.25, 0.112 * t, 0.156 * w, back],
      [0.345, 0.082 * t, 0.15 * w, back * 0.8],
      [0.4, 0.05, 0.07, back * 0.3],
      [0.45, 0.042, 0.045, 0.01 * b.hunch],
    ],
    2.35,
  )
  const yoke = limb(back * 0.8, -0.15 * w, 0.338, back * 0.8, 0.15 * w, 0.338, 0.05, 0.05)
  let body: Field = join(0.05, trunk, yoke)
  if (b.bust)
    body = join(
      0.045,
      body,
      ball(0.07 * t, 0.06, 0.203, 0.056 * b.bust, 0.058, 0.055),
      ball(0.07 * t, -0.06, 0.203, 0.056 * b.bust, 0.058, 0.055),
    )
  if (b.belly)
    body = join(0.08, body, ball(0.05, 0, 0.03, 0.1 + 0.1 * b.belly, 0.13 + 0.07 * b.belly, 0.14))
  if (b.hunch) body = join(0.09, body, ball(-0.12, 0, 0.29, 0.07 + 0.05 * b.hunch, 0.12, 0.12))
  body = crust(b, body)
  const layers: Layer[] = []
  const wear = (by: number, ink: Ink, from = -1, to = 0.41) =>
    layers.push({
      field: within(swell(body, by), (_x, _y, z) => Math.max(from - z, z - to)),
      ink,
    })
  // 裂けた服の下に、肋と傷を彫り込んでおく。
  layers.push({
    field: body,
    ink:
      b.dead && b.bone
        ? (x, y, z, d) => {
            if (z > 0.1 && z < 0.31 && x > -0.02 && mottle(0, y, z, 6, b.seed) < b.bone + 0.2)
              return Math.floor(z * 26) % 2
                ? tint(colors.bone, 0.75 + mottle(x, y, z, 30, 1) * 0.4, 1)
                : tint(0x1c0c0a, 1, 3)
            return flesh(b)(x, y, z, d)
          }
        : flesh(b),
  })
  const wool = weave(b, -0.1, 0.4)
  switch (b.garb) {
    case 'bare':
      break
    case 'mail':
      wear(0.014, quilt(b))
      wear(0.026, rings(), -1, 0.4)
      break
    case 'gambeson':
      wear(0.03, rent(b, quilt(b), 0.45), -1, 0.4)
      break
    case 'leather':
      wear(0.012, wool)
      wear(0.026, rent(b, leather(b, 1.45), 0.3), -0.04, 0.35)
      break
    case 'coat':
      wear(0.022, (x, y, z, d) =>
        // 前を合わせた留め具の列と縁。
        x > 0.03 && Math.abs(y - 0.012) < 0.013
          ? Math.floor(z * 30) % 3 === 0
            ? tint(0x8a7448, 1, 5)
            : trim(0.7)
          : z > 0.35
            ? trim(0.9)
            : wool(x, y, z, d),
      )
      break
    case 'plate':
      wear(0.03, (x, y, z) => {
        const plate = Math.floor((z + 1) * 15)
        const lit = (z + 1) * 15 - plate
        if (z < 0.1 && lit < 0.18) return tint(colors.wax, 0.9, 6)
        return tint(
          colors.sable,
          (z > 0.1 ? 1 : 0.8) *
            (0.8 + mottle(x, y, z, 15, b.seed) * 0.5) *
            (Math.abs(y) < 0.012 && x > 0 ? 1.35 : 1),
          3,
        )
      })
      break
    case 'apron':
      wear(0.014, wool)
      wear(0.026, (x, y, z) =>
        x > 0.04 && Math.abs(y) < 0.105 && z < 0.29 ? leather(b, 1.5)(x, y, z, 0) : 0,
      )
      break
    default:
      wear(
        0.016,
        rent(b, wool, b.garb === 'shroud' ? 0.75 : 0.5),
        -1,
        b.garb === 'gown' ? 0.36 : 0.39,
      )
  }
  // 帯と襟。
  if (b.garb !== 'bare' && b.garb !== 'shroud' && b.garb !== 'plate') {
    wear(0.036, leather(b), -0.03, 0.008)
    layers.push({
      field: slab(0.12 * t + 0.02 * b.belly, 0.02, -0.01, 0.02, 0.018, 0.018),
      ink: tint(0x8a7448, 0.9, 6),
    })
  }
  if (b.garb === 'shroud')
    // 番号の布と、腕ごと縛っていた麻紐。
    for (const z of [0.02, 0.16, 0.28])
      wear(0.028, (x, y, u) => tint(0x57492f, 0.8 + mottle(x, y, u, 40, 1) * 0.5), z, z + 0.02)
  const r = 0.27
  return sculpt(grain, [-r, -0.29, -0.13], [r + 0.04, 0.29, 0.47], layers)
}

// 腰と裾。歩幅に合わせて足が見えるよう、裾の前後を割る。
export function skirt(b: Build): Volume {
  const long =
    b.garb === 'gown'
      ? 0.72
      : b.garb === 'coat'
        ? 0.42
        : b.garb === 'shroud'
          ? 0.5
          : b.garb === 'mail' || b.garb === 'gambeson'
            ? 0.3
            : b.garb === 'plate'
              ? 0.24
              : b.garb === 'bare'
                ? 0.1
                : 0.27
  const h = b.hip
  const flare = b.garb === 'gown' ? 0.085 : b.garb === 'coat' ? 0.07 : 0.045
  const outer = lathe([
    [-long, 0.115 + flare, 0.15 * h + flare],
    [-0.14, 0.118, 0.165 * h],
    [-0.02, 0.112 + 0.05 * b.belly, 0.16 * h + 0.03 * b.belly],
    [0.1, 0.1 * b.depth + 0.03 * b.belly, 0.13 * (0.5 * h + 0.5 * b.waist) + 0.03 * b.belly],
  ])
  const inside = lathe([
    [-long - 0.05, 0.092 + flare, 0.127 * h + flare],
    [-0.13, 0.092, 0.135 * h],
    [-0.1, 0.02, 0.02],
  ])
  const wool = b.garb === 'gambeson' ? quilt(b) : b.garb === 'mail' ? rings() : weave(b, -long, 0)
  const slit = (x: number, y: number, z: number) =>
    b.garb !== 'gown' && b.garb !== 'plate' && z < -0.13 && Math.abs(y) < 0.012 + (-z - 0.13) * 0.09
  return sculpt(
    grain,
    [-0.3, -0.33, -long - 0.02],
    [0.3, 0.33, 0.13],
    [
      {
        field: carved(outer, inside),
        ink: (x, y, z, d) => {
          if (slit(x, y, z)) return 0
          // 引きずった裾はほつれて長さが揃わない。
          const ragged = b.dead ? 0.16 : 0.03
          if (z < -long + ragged * mottle(Math.atan2(y, x), 0, 0, 5, b.seed)) return 0
          if (z < -long + ragged * 0.4 + 0.1 && b.dead)
            return tint(colors.mud, 0.7 + mottle(x, y, z, 24, b.seed) * 0.7, 2)
          if (b.garb === 'coat' && z < -long + 0.05) return trim(0.8)
          if (b.garb === 'plate') {
            const row = Math.floor(-z * 18)
            return tint(colors.sable, (row % 2 ? 1 : 0.7) * (0.8 + mottle(x, y, z, 14, 2) * 0.4), 3)
          }
          if (b.garb === 'bare') return tint(colors.linen, 0.5 + mottle(x, y, z, 22, 3) * 0.4)
          if (b.garb === 'apron' && x > 0.05 && Math.abs(y) < 0.13)
            return leather(b, 1.5)(x, y, z, d)
          return rent(b, wool, 0.5)(x, y, z, d)
        },
      },
    ],
  )
}

export function upperArm(b: Build, side: number): Volume {
  const n = joints.upper,
    r = b.limb
  const field = join(
    0.03,
    limb(0, 0, 0, 0, 0, -n, 0.046 * r, 0.036 * r),
    ball(0, -0.004 * side, -0.01, 0.052 * r, 0.05 * r, 0.055 * r),
  )
  const layers: Layer[] = [{ field, ink: flesh(b) }]
  if (b.garb !== 'bare') {
    const short = b.garb === 'shroud' && side > 0 ? 0.12 : 1
    const ink =
      b.garb === 'mail'
        ? rings()
        : b.garb === 'gambeson'
          ? quilt(b)
          : b.garb === 'plate'
            ? (x: number, y: number, z: number) =>
                tint(
                  colors.sable,
                  (Math.floor(-z * 20) % 2 ? 1.1 : 0.75) + mottle(x, y, z, 12, 1) * 0.2,
                  3,
                )
            : weave(b, -n, 0.05)
    layers.push({
      field: within(
        swell(field, b.garb === 'plate' ? 0.022 : b.garb === 'gambeson' ? 0.02 : 0.012),
        (_x, _y, z) => -short - z,
      ),
      ink: rent(b, ink, 0.4),
    })
    if (b.garb === 'leather' || b.garb === 'plate')
      layers.push({
        field: carved(
          ball(0, 0.008 * side, 0.005, 0.085, 0.078, 0.075),
          slab(0, 0, -0.09, 0.2, 0.2, 0.06),
        ),
        ink:
          b.garb === 'plate'
            ? (x, y, z) =>
                tint(colors.sable, z < -0.02 ? 0.6 : 0.95 + mottle(x, y, z, 16, 4) * 0.2, 3)
            : leather(b, 1.3),
      })
  }
  return sculpt(grain, [-0.11, -0.11, -n - 0.07], [0.11, 0.11, 0.09], layers)
}

// 前腕と手。指は握りと、力なく開いた形の二つを用意する。
export function forearm(b: Build, side: number, grip: boolean): Volume {
  const n = joints.fore,
    r = b.limb
  const arm = join(
    0.02,
    limb(0, 0, 0, 0, 0, -0.1, 0.037 * r, 0.036 * r),
    limb(0, 0, -0.1, 0, 0, -n, 0.036 * r, 0.024 * r),
  )
  const palm = slab(0.004, 0, -n - 0.045, 0.022, 0.034, 0.045, 0.018)
  const fingers: Field[] = grip
    ? [
        ball(0.026, 0, -n - 0.062, 0.034, 0.038, 0.036),
        limb(0.02, -0.03 * side, -n - 0.03, 0.05, -0.02 * side, -n - 0.05, 0.013),
      ]
    : [
        ...[-1.4, -0.5, 0.45, 1.3].map((f, i) =>
          limb(
            0.006,
            f * 0.02,
            -n - 0.08,
            0.03 + (i % 2) * 0.014,
            f * (b.dead ? 0.03 : 0.022),
            -n - (b.dead ? 0.165 : 0.145) + (i === 0 || i === 3 ? 0.018 : 0),
            0.0115,
            0.009,
          ),
        ),
        limb(0.01, -0.03 * side, -n - 0.02, 0.04, -0.052 * side, -n - 0.075, 0.0125, 0.01),
      ]
  const hand = join(0.012, palm, ...fingers)
  const layers: Layer[] = [
    { field: crust(b, arm), ink: flesh(b) },
    {
      field: crust(b, hand),
      ink: b.gloves
        ? b.garb === 'plate'
          ? (x, y, z) => tint(colors.sable, 0.7 + mottle(x, y, z, 30, 2) * 0.4, 3)
          : leather(b, 1.2)
        : b.dead
          ? (x, y, z, d) => (z < -n - 0.12 ? tint(0x241a14, 1, 2) : flesh(b)(x, y, z, d))
          : flesh(b),
    },
  ]
  const sleeve =
    b.garb === 'bare'
      ? 0
      : b.garb === 'shroud'
        ? 0.08
        : b.dead
          ? 0.14 + (b.seed % 3) * 0.04
          : n - 0.01
  if (sleeve)
    layers.push({
      field: within(
        swell(arm, b.garb === 'coat' || b.garb === 'gown' ? 0.017 : 0.012),
        (_x, _y, z) => -sleeve - z,
      ),
      ink:
        b.garb === 'plate'
          ? (x, y, z) => tint(colors.sable, 0.9 + mottle(x, y, z, 14, 3) * 0.3, 3)
          : b.garb === 'mail' && !b.dead
            ? (x, y, z, d) => (z < -0.1 ? leather(b, 1.25)(x, y, z, d) : rings()(x, y, z, d))
            : rent(
                b,
                (x, y, z, d) => (z < -sleeve + 0.03 ? trim(0.85) : weave(b, -n, 0)(x, y, z, d)),
                0.4,
              ),
    })
  if (b.hide === 'tallow')
    // 掬っては舐めた脂が固まり、指が一つに繋がっている。
    layers.push({
      field: join(
        0.02,
        slab(0.014, 0, -n - 0.07, 0.024, 0.036, 0.04, 0.02),
        limb(0.02, 0.018, -n - 0.1, 0.03, 0.02, -n - 0.15, 0.019, 0.012),
        limb(0.024, -0.02, -n - 0.1, 0.04, -0.022, -n - 0.14, 0.02, 0.012),
        limb(0.034, -0.02, -n - 0.12, 0.036, -0.024, -n - 0.2, 0.012, 0.006),
        limb(0.022, 0.026, -n - 0.12, 0.024, 0.03, -n - 0.165, 0.013, 0.007),
        limb(0, 0.01, -n + 0.03, 0.012, 0, -n - 0.05, 0.034, 0.04),
      ),
      ink: grease,
    })
  else if (b.dead && !b.gloves && b.hide !== 'stone')
    layers.push(
      flap(
        b,
        limb(-0.034 * r, 0, -0.05, -0.052 * r, 0.008 * side, -0.15, 0.013, 0.006),
        ...(b.hide === 'soaked'
          ? [
              limb(-0.02, 0.03 * side, -0.12, -0.03, 0.05 * side, -n - 0.03, 0.014, 0.006),
              limb(0.02, -0.026 * side, -0.15, 0.03, -0.045 * side, -n - 0.06, 0.012, 0.006),
            ]
          : []),
      ),
    )
  return sculpt(grain, [-0.1, -0.1, -n - 0.2], [0.12, 0.1, 0.07], layers)
}

export function thigh(b: Build): Volume {
  const n = joints.thigh,
    r = 0.5 + 0.5 * b.limb
  const field = limb(0, 0, 0, 0.004, 0, -n, 0.078 * r * (0.5 + 0.5 * b.hip), 0.047 * r)
  const hose: Ink =
    b.garb === 'bare' || (b.dead && b.garb === 'shroud')
      ? flesh(b)
      : (x, y, z) => trim(0.62 + (mottle(x, y, z, 18, b.seed) - 0.5) * 0.3)
  const layers: Layer[] = [
    { field: crust(b, field), ink: flesh(b) },
    { field: swell(field, 0.006), ink: b.garb === 'bare' ? 0 : rent(b, hose, 0.35) },
  ]
  if (b.garb === 'plate')
    layers.push({
      field: within(swell(field, 0.022), (_x, _y, z) => Math.max(z + 0.06, -n + 0.02 - z)),
      ink: (x, y, z) => tint(colors.sable, 0.9 + mottle(x, y, z, 15, 3) * 0.3, 3),
    })
  return sculpt(grain, [-0.12, -0.12, -n - 0.06], [0.12, 0.12, 0.1], layers)
}

export function shin(b: Build): Volume {
  const n = joints.shin,
    r = 0.45 + 0.55 * b.limb
  const field = join(
    0.03,
    limb(0.004, 0, 0, -0.012, 0, -n, 0.047 * r, 0.031 * r),
    ball(-0.02, 0, -0.12, 0.042 * r, 0.044 * r, 0.1),
  )
  const layers: Layer[] = [{ field: crust(b, field), ink: flesh(b) }]
  const hose: Ink = (x, y, z) => trim(0.55 + (mottle(x, y, z, 18, b.seed) - 0.5) * 0.3)
  if (b.garb !== 'bare' && !(b.dead && b.garb === 'shroud'))
    layers.push({ field: swell(field, 0.005), ink: rent(b, hose, 0.6) })
  if (b.boots)
    layers.push({
      field: within(swell(field, 0.015), (_x, _y, z) => z + (b.garb === 'plate' ? 0.02 : 0.12)),
      ink:
        b.garb === 'plate'
          ? (x, y, z) => tint(colors.sable, 0.9 + mottle(x, y, z, 15, 5) * 0.3, 3)
          : (x, y, z, d) => (z > -0.15 ? leather(b, 1.5)(x, y, z, d) : leather(b)(x, y, z, d)),
    })
  return sculpt(grain, [-0.11, -0.1, -n - 0.04], [0.1, 0.1, 0.07], layers)
}

// 足首が原点。つま先は前。
export function foot(b: Build): Volume {
  const field = join(
    0.03,
    limb(-0.045, 0, -0.035, 0.115, 0, -0.045, 0.034, 0.026),
    limb(0, 0, 0.03, 0, 0, -0.03, 0.036),
    ball(0.075, 0, -0.045, 0.055, 0.042, 0.026),
  )
  return sculpt(
    grain,
    [-0.1, -0.07, -0.075],
    [0.17, 0.07, 0.07],
    [
      {
        field: b.boots ? swell(field, 0.006) : field,
        ink: b.boots
          ? b.garb === 'plate'
            ? (x, y, z) => tint(colors.sable, 0.8 + mottle(x, y, z, 15, 5) * 0.4, 3)
            : (x, y, z, d) => (z < -0.055 ? tint(colors.mud, 0.7) : leather(b)(x, y, z, d))
          : (x, y, z, d) =>
              z < -0.03 && mottle(x, y, z, 15, b.seed) > 0.35
                ? tint(colors.mud, 0.9, 2)
                : flesh(b)(x, y, z, d),
      },
    ],
  )
}

// 額から頬へ落ちる髪。
const locksField = (low: number): Field =>
  join(
    0.02,
    ...[1, -1].flatMap((s) => [
      limb(0.062, 0.05 * s, 0.262, 0.05, 0.078 * s, 0.18, 0.026, 0.021),
      limb(0.05, 0.078 * s, 0.18, 0.03, 0.074 * s, low, 0.021, 0.015),
    ]),
  )

// 首の付け根が原点。
export function head(b: Build): Volume {
  const c: [number, number, number] = [0.018, 0, 0.185]
  const thin = b.dead ? 0.9 : 1
  const skull = join(
    0.035,
    ball(c[0] - 0.008, 0, 0.2, 0.094, 0.076 * (0.5 + thin / 2), 0.094),
    ball(0.045, 0, 0.128, 0.052, 0.05 * thin, 0.058),
  )
  const neck = limb(
    -0.012,
    0,
    -0.03,
    0.002,
    0,
    0.12,
    0.046 * (0.6 + 0.4 * b.limb),
    0.043 * (0.6 + 0.4 * b.limb),
  )
  const face = join(
    0.018,
    skull,
    limb(0.1, 0, 0.195, 0.116, 0, 0.158, 0.009, 0.014),
    ball(0.088, 0, 0.098, 0.022, 0.026, 0.018),
  )
  const sockets = [1, -1].map((s) =>
    ball(0.104, 0.034 * s, 0.182, b.dead ? 0.024 : 0.012, 0.02, 0.015),
  )
  const layers: Layer[] = [
    { field: neck, ink: flesh(b) },
    { field: b.dead ? carved(crust(b, face), ...sockets) : face, ink: flesh(b) },
  ]
  if (b.dead) {
    // 目と口の蝋。溶けて頬を伝い、口の封は横に割れかけている。
    for (const s of [1, -1]) {
      layers.push({
        field: ball(0.096, 0.034 * s, 0.182, 0.022, 0.021, 0.017),
        ink: (x, y, z) =>
          mottle(x, y, z, 50, b.seed + 2) > 0.74
            ? tint(0x120c0a, 1, 4)
            : tint(colors.wax, 0.95 + z, 6),
      })
      layers.push({
        field: limb(
          0.1,
          0.036 * s,
          0.175,
          0.09,
          0.042 * s,
          0.1 + 0.02 * ((b.seed + s) % 3),
          0.011,
          0.006,
        ),
        ink: tint(colors.wax, 1.05, 6),
      })
    }
    layers.push({
      field: slab(0.098, 0, 0.122, 0.018, 0.033, 0.016, 0.008),
      ink: (x, y, z) =>
        Math.abs(z - 0.122 - 0.006 * Math.sin(y * 160)) < 0.006
          ? tint(0x1a0d0a, 1, 4)
          : tint(colors.wax, 0.9 + mottle(x, y, z, 40, 1) * 0.25, 6),
    })
    layers.push({
      field: limb(0.1, -0.012, 0.115, 0.086, -0.016, 0.055, 0.012, 0.006),
      ink: tint(colors.wax, 0.95, 6),
    })
    if (b.hide === 'tallow')
      // 口へ押し込んだ脂が顎から胸元まで垂れ、唇は塞がっている。
      layers.push({
        field: join(
          0.018,
          ball(0.098, 0, 0.116, 0.032, 0.046, 0.03),
          limb(0.1, 0.022, 0.11, 0.092, 0.026, 0.02, 0.017, 0.008),
          limb(0.104, -0.012, 0.11, 0.1, -0.014, -0.012, 0.019, 0.008),
          limb(0.094, -0.036, 0.115, 0.08, -0.044, 0.045, 0.014, 0.007),
        ),
        ink: (x, y, z, d) =>
          Math.abs(z - 0.12 - 0.008 * Math.sin(y * 120)) < 0.008 && x > 0.1
            ? tint(0x160b08, 1, 5)
            : grease(x, y, z, d),
      })
    else if (b.hide !== 'stone')
      // 頬と顎の下で伸びた皮膚。
      layers.push(
        flap(
          b,
          limb(0.06, 0.05, 0.13, 0.056, 0.058, 0.06, 0.013, 0.006),
          limb(0.075, -0.03, 0.1, 0.066, -0.034, 0.03, 0.012, 0.005),
        ),
      )
    if (b.bone > 0.4)
      layers.push({
        field: within(swell(skull, 0.002), ball(0.03, 0.08, 0.2, 0.075, 0.05, 0.07)),
        ink: (x, y, z) => tint(colors.bone, 0.8 + mottle(x, y, z, 30, 4) * 0.35, 1),
      })
  } else {
    for (const s of [1, -1]) {
      // 伏せたまつ毛の下に、暗い瞳を一画素だけ置く。
      layers.push({
        field: slab(0.09, 0.0325 * s, 0.183, 0.024, 0.0115, 0.0105),
        ink: tint(0x2a1f1b, 1, 5),
      })
      layers.push({ field: slab(0.085, 0.034 * s, 0.206, 0.02, 0.017, 0.008), ink: skin(0.72) })
    }
    layers.push({ field: slab(0.09, 0, 0.125, 0.018, 0.0155, 0.0105), ink: tint(0x7a4238, 1, 2) })
  }
  const strands: Ink = (x, y, z) =>
    hair(0.72 + mottle(Math.atan2(y, x) * 0.3, y * 0.6, z * 0.2, 50, b.seed) * 0.5)
  const scalp = within(swell(skull, 0.016), (x, _y, z) =>
    Math.max(0.105 - z, (x - 0.06) * 0.8 - (z - 0.215) * 1.3),
  )
  const rag: Ink = (x, y, z) =>
    trim(0.85 + (mottle(x, y, z, 28, b.seed) - 0.5) * 0.4 + Math.sin(z * 90 + x * 30) * 0.06)
  const opening = (grow: number, low = 0.085): Field =>
    within(
      swell(join(0.05, skull, neck), grow),
      carved(slab(0, 0, 0.2, 0.4, 0.4, 0.24), ball(0.125, 0, 0.16, 0.085, 0.064, low)),
    )
  switch (b.head) {
    case 'none':
      if (b.dead)
        layers.push({
          field: scalp,
          ink: (x, y, z, d) => (mottle(x, y, z, 22, b.seed) > 0.62 ? strands(x, y, z, d) : 0),
        })
      break
    case 'crop':
      layers.push({
        field: join(0.03, scalp, ball(-0.05, 0, 0.16, 0.06, 0.075, 0.07)),
        ink: strands,
      })
      break
    case 'bun':
      layers.push({ field: scalp, ink: strands })
      layers.push({ field: locksField(0.13), ink: strands })
      layers.push({ field: ball(-0.1, 0, 0.215, 0.05, 0.05, 0.045), ink: strands })
      break
    case 'braid':
      layers.push({ field: scalp, ink: strands })
      layers.push({ field: locksField(0.08), ink: strands })
      layers.push({
        field: join(
          0.02,
          limb(-0.075, 0, 0.17, -0.1, 0.02, 0.06, 0.036, 0.03),
          limb(-0.1, 0.02, 0.06, -0.09, 0.07, -0.03, 0.03, 0.027),
          limb(-0.09, 0.07, -0.03, 0.075, 0.1, -0.09, 0.027, 0.024),
          limb(0.075, 0.1, -0.09, 0.11, 0.075, -0.24, 0.024, 0.016),
        ),
        ink: (_x, y, z) => hair(0.7 + (Math.sin(z * 110 + y * 60) > 0 ? 0.28 : 0)),
      })
      break
    case 'loose':
      // 結うのをやめた髪が、肩の前と背へ落ちる。
      layers.push({ field: scalp, ink: strands })
      layers.push({ field: locksField(-0.06), ink: strands })
      layers.push({
        field: join(
          0.03,
          limb(-0.06, 0, 0.2, -0.105, 0, 0.02, 0.075, 0.07),
          limb(-0.105, 0.03, 0.02, -0.13, 0.05, -0.17, 0.06, 0.035),
          limb(-0.105, -0.03, 0.02, -0.125, -0.06, -0.13, 0.055, 0.03),
          limb(0.03, 0.076, 0.1, 0.085, 0.1, -0.15, 0.024, 0.015),
          limb(0.03, -0.076, 0.1, 0.07, -0.105, -0.1, 0.024, 0.014),
        ),
        ink: (x, y, z) => hair(0.68 + mottle(x * 2, y * 2.5, z * 0.3, 40, 3) * 0.5),
      })
      break
    case 'kerchief':
      // 額で締めた布の下から、束ねた髪を片方の肩の前へ垂らす。
      layers.push({ field: locksField(0.09), ink: strands })
      layers.push({
        field: join(
          0.02,
          limb(-0.07, 0, 0.14, -0.09, -0.04, 0.03, 0.045, 0.04),
          limb(-0.09, -0.04, 0.03, 0.06, -0.115, -0.08, 0.035, 0.032),
          limb(0.06, -0.115, -0.08, 0.115, -0.085, -0.25, 0.032, 0.014),
        ),
        ink: (x, y, z) => hair(0.7 + mottle(x, y * 3, z * 0.3, 44, 5) * 0.45),
      })
      layers.push({
        field: within(swell(skull, 0.026), (x, _y, z) =>
          Math.max(0.12 - z, (x - 0.03) * 0.9 - (z - 0.225) * 1.4),
        ),
        ink: (x, y, z) =>
          tint(
            colors.linen,
            0.62 + mottle(x, y, z, 26, 3) * 0.3 + Math.sin(z * 90 + x * 30) * 0.05,
          ),
      })
      layers.push({ field: limb(-0.09, 0, 0.15, -0.15, 0.03, 0.06, 0.026, 0.012), ink: rag })
      break
    case 'coif':
      layers.push({
        field: opening(0.018),
        ink: (x, y, z) => tint(colors.linen, 0.75 + mottle(x, y, z, 26, b.seed) * 0.35),
      })
      break
    case 'veil':
      layers.push({
        field: opening(0.018),
        ink: (x, y, z) => tint(colors.linen, 0.9 + mottle(x, y, z, 26, 1) * 0.3),
      })
      layers.push({
        field: carved(
          lathe([
            [-0.12, 0.13, 0.15, -0.05],
            [0.08, 0.1, 0.105, -0.03],
            [0.24, 0.105, 0.092, 0],
            [0.31, 0.03, 0.03, -0.01],
          ]),
          slab(0.2, 0, 0.1, 0.165, 0.3, 0.3),
        ),
        ink: (x, y, z) => cloth(0.75 + Math.sin(y * 70) * 0.1 + mottle(x, y, z, 20, 4) * 0.2),
      })
      if (!b.dead) layers.push({ field: locksField(0.15), ink: strands })
      break
    case 'hood':
      if (!b.dead) layers.push({ field: locksField(0.05), ink: strands })
      layers.push({ field: opening(0.026, 0.092), ink: rag })
      layers.push({ field: limb(-0.06, 0, 0.27, -0.15, 0, 0.2, 0.045, 0.014), ink: rag })
      // 肩へかかるケープ。
      layers.push({
        field: carved(
          lathe([
            [-0.13, 0.15 * b.depth, 0.205 * b.shoulder, -0.015],
            [-0.03, 0.115, 0.15 * b.shoulder, -0.015],
            [0.06, 0.07, 0.075],
          ]),
          lathe([
            [-0.16, 0.125 * b.depth, 0.18 * b.shoulder, -0.015],
            [-0.05, 0.09, 0.125 * b.shoulder, -0.015],
            [0.0, 0.03, 0.03],
          ]),
        ),
        ink: rag,
      })
      break
    case 'cap':
      layers.push({ field: scalp, ink: strands })
      layers.push({
        field: within(swell(skull, 0.03), (x, _y, z) => 0.225 - z + x * 0.25),
        ink: rag,
      })
      break
    case 'straw':
      layers.push({ field: scalp, ink: strands })
      layers.push({
        field: join(
          0.02,
          lathe([
            [0.232, 0.24, 0.235],
            [0.25, 0.21, 0.205],
            [0.262, 0.1, 0.1],
          ]),
          lathe([
            [0.25, 0.105, 0.1],
            [0.31, 0.085, 0.08],
            [0.335, 0.05, 0.05],
          ]),
        ),
        ink: (x, y) =>
          tint(
            0x776341,
            0.7 +
              ((Math.floor(Math.hypot(x, y) * 48) + Math.floor(Math.atan2(y, x) * 12)) % 2
                ? 0.35
                : 0),
          ),
      })
      break
    case 'kettle':
      layers.push({
        field: opening(0.018),
        ink: b.dead
          ? (x, y, z) => tint(colors.linen, 0.45 + mottle(x, y, z, 26, 2) * 0.3)
          : rings(),
      })
      layers.push({
        field: join(
          0.012,
          within(swell(skull, 0.03), (_x, _y, z) => 0.232 - z),
          lathe([
            [0.226, 0.17, 0.155],
            [0.242, 0.145, 0.13],
            [0.25, 0.09, 0.08],
          ]),
        ),
        ink: (x, y, z) =>
          tint(
            b.dead && mottle(x, y, z, 14, b.seed) > 0.55 ? 0x553526 : colors.steel,
            (Math.abs(y) < 0.01 && z > 0.25 ? 1.3 : 0.75) + mottle(x, y, z, 20, 6) * 0.25,
            5,
          ),
      })
      break
    case 'great':
      // 覆いの隙間から蝋が垂れる。
      layers.push({
        field: lathe(
          [
            [0.02, 0.105, 0.1, 0.02],
            [0.15, 0.125, 0.108, 0.024],
            [0.25, 0.115, 0.1, 0.012],
            [0.31, 0.06, 0.055, 0],
          ],
          2.4,
        ),
        ink: (x, y, z) => {
          if (x > 0.05 && Math.abs(z - 0.19) < 0.011 && Math.abs(y) > 0.012)
            return tint(0x080606, 1)
          if (
            x > 0.05 &&
            y > 0.03 &&
            y < 0.055 &&
            z < 0.185 &&
            z > 0.05 + mottle(0, y, 0, 60, 3) * 0.06
          )
            return tint(colors.wax, 1, 7)
          if (x > 0.08 && z < 0.14 && Math.floor(y * 40 + 20) % 2 && Math.floor(z * 40) % 2)
            return tint(0x0c0a0a, 1)
          return tint(
            colors.sable,
            (Math.abs(y) < 0.012 && x > 0 ? 1.45 : 0.85) + mottle(x, y, z, 14, 6) * 0.35,
            3,
          )
        },
      })
      break
    case 'mitre':
      // 司教の冠を模した蝋。前後の山は欠け、縁から垂れて固まっている。
      layers.push({
        field: carved(
          within(
            limb(-0.012, 0, 0.23, -0.02, 0, 0.33, 0.092, 0.07),
            (_x, y, z) => z - 0.352 + Math.abs(y) * (y > 0 ? 1.1 : 2.4),
          ),
          slab(-0.012, 0, 0.36, 0.022, 0.12, 0.05),
        ),
        ink: (x, y, z) =>
          tint(
            colors.wax,
            (z < 0.255 || Math.abs(y) < 0.012 ? 0.62 : 0.95) + mottle(x, y, z, 26, 8) * 0.3,
            6,
          ),
      })
      break
  }
  const bent = b.crick
  const bend = (f: Field): Field => (bent ? turned(f, [0, 0, 0.02], 0, bent) : f)
  return sculpt(
    grain,
    [-0.26, -0.26, -0.28],
    [0.27, 0.26, 0.36],
    layers.map((l) => ({ field: bend(l.field), ink: l.ink })),
  )
}

export type Parts = {
  torso: Volume
  skirt: Volume
  head: Volume
  upper: readonly [Volume, Volume]
  open: readonly [Volume, Volume]
  grip: readonly [Volume, Volume]
  thigh: Volume
  shin: Volume
  foot: Volume
}
const lazy = <T>(make: () => T) => {
  let value: T | undefined
  return () => (value ??= make())
}
const made = new Map<string, Parts>()
export const signature = (b: Build) => Object.values(b).join('/')
// 同じ体格と服の部位は一度だけ彫る。画面に出るまで計算しない。
export function parts(b: Build): Parts {
  const old = made.get(b.key)
  if (old) return old
  const one = (name: string, make: (b: Build) => Volume) =>
    lazy(() => once(b.key + '/' + name, () => make(b)))
  const pair = (name: string, make: (b: Build, side: number) => Volume) => {
    const left = one(name + '左', () => make(b, -1)),
      right = one(name + '右', () => make(b, 1))
    return lazy(() => [left(), right()] as const)
  }
  const get = {
    torso: one('torso', torso),
    skirt: one('skirt', skirt),
    head: one('head', head),
    upper: pair('upper', upperArm),
    open: pair('open', (_, side) => forearm(b, side, false)),
    grip: pair('grip', (_, side) => forearm(b, side, true)),
    thigh: one('thigh', thigh),
    shin: one('shin', shin),
    foot: one('foot', foot),
  }
  const out: Parts = {
    get torso() {
      return get.torso()
    },
    get skirt() {
      return get.skirt()
    },
    get head() {
      return get.head()
    },
    get upper() {
      return get.upper()
    },
    get open() {
      return get.open()
    },
    get grip() {
      return get.grip()
    },
    get thigh() {
      return get.thigh()
    },
    get shin() {
      return get.shin()
    },
    get foot() {
      return get.foot()
    },
  }
  made.set(b.key, out)
  return out
}
export { hollow }
