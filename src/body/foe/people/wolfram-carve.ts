import { once } from '../../core/carvings.ts'
import {
  ball,
  carved,
  join,
  lathe,
  limb,
  mottle,
  sculpt,
  slab,
  swell,
  turned,
  within,
  type Field,
  type Ink,
  type Layer,
} from '../../core/sculpt.ts'
import type { Vec } from '../../core/rig.ts'
import { bone, dull, hot, pit, skin, tint, warm } from '../../dead/rot.ts'
import { hung, strip } from '../../dead/strips.ts'
import { bodied, framed, mitt, shaft, soleOf } from './body.ts'

// 騎士団長ヴォルフラム。自分で抜いた楔が背から胸へ刺さり、鎧が内側から割れている。
// 体は身長1.8 mほどとして彫り、大きくして置く。左右の鎧の残り方を変え、対称に見せない。
const unit = 1 / 62
// 血の残り。2で光り、0で乾いている。
export type Light = 0 | 1 | 2
const glow = (lit: Light) => (lit === 2 ? hot : lit === 1 ? warm : tint(0x2c1614, 1, 4))

// 使い込んだ鋼。煤と錆は大きな塊で乗り、擦れた所だけが鈍く明るい。
const steel =
  (seed: number, lit = 1): Ink =>
  (x, y, z) => {
    const v = mottle(x, y, z, 5, seed),
      w = mottle(x, y, z, 19, seed + 9)
    const q = v * 0.75 + w * 0.25
    if (q > 0.66) return tint(0x2a1b14, 0.7 + w * 0.5, 1)
    return tint(0x2a2928, (0.3 + q * 1.1) * lit, 4)
  }
// 生きた色の抜けた肌。傷へ近づくほど黒ずむ。
const flesh =
  (seed: number): Ink =>
  (x, y, z) => {
    const v = mottle(x, y, z, 7, seed)
    if (v > 0.72) return tint(0x22151b, 1, 2)
    return skin(0.26 + v * 0.3, 2)
  }
// 厚い布。幅の違う襞を少しだけ入れ、裾ほど泥で暗い。
const mantle =
  (c: number, seed: number, long: number): Ink =>
  (x, y, z) => {
    const v = mottle(x, y, z * 0.35, 13, seed),
      w = mottle(x, y, z, 6, seed + 4)
    if (z < -long * 0.45 && mottle(x, y, z * 0.5, 11, seed + 7) > 0.8) return 0
    return tint(c, (v < 0.3 ? 0.5 : 0.72 + v * 0.4) * (0.7 + w * 0.5) * (1 + (z / long) * 0.35), 1)
  }
const padding =
  (seed: number): Ink =>
  (x, y, z) => {
    const fold = Math.sin(Math.atan2(y, x + 0.02) * 9 + mottle(x, y, z, 6, seed) * 3)
    return tint(
      0x3a322b,
      (fold > 0.3 ? 1.15 : fold < -0.5 ? 0.55 : 0.85) + mottle(x, y, z, 15, seed) * 0.15,
    )
  }

// 楔。世界に打たれた物と同じ八角の鉄で、平たい頭と巻いた帯がある。頭が +x、先が -x。
const octagon = (y: number, z: number) => {
  const a = Math.abs(y),
    b = Math.abs(z)
  return Math.max(a, b, (a + b) * 0.735)
}
type Pile = {
  long: number
  tip: number
  head: number
  thin: number
  bands: readonly number[]
  seed: number
}
const iron =
  (o: Pile, wet: (x: number) => number): Ink =>
  (x, y, z) => {
    const v = mottle(x * 0.6, y, z, 11, o.seed),
      w = mottle(x, y, z, 26, o.seed + 3)
    const run = wet(x) - w * 0.9
    if (run > 0.35) return tint(0x1d0f0c, 0.6 + v * 0.6, 5)
    const q = v * 0.6 + w * 0.4
    if (q > 0.62) return tint(0x26180f, 0.6 + w * 0.6, 1)
    return tint(0x222226, 0.4 + q * 1.1, 3)
  }
function pile(key: string, o: Pile, wet: (x: number) => number, more: Layer[] = []) {
  return once(`foe/${key}`, () => {
    const wide = (x: number) => {
      const t = (x + o.tip) / (o.long + o.tip)
      return x < -o.tip + 0.16
        ? 0.012 + ((x + o.tip) / 0.16) * (o.thin - 0.012)
        : o.thin + (o.head * 0.8 - o.thin) * t
    }
    const stem: Field = (x, y, z) =>
      Math.max(octagon(y, z) - Math.max(0.016, wide(x)), -o.tip - x, x - o.long)
    const cap: Field = (x, y, z) =>
      Math.max(
        octagon(y, z) - o.head * (1 + (mottle(x, y, z, 9, o.seed) - 0.5) * 0.16),
        Math.abs(x - o.long + 0.045) - 0.05 - (mottle(0, y, z, 12, o.seed) - 0.5) * 0.03,
      )
    const hoops: Field = (x, y, z) => {
      let out = 1
      for (const b of o.bands)
        out = Math.min(out, Math.max(octagon(y, z) - wide(b) - 0.017, Math.abs(x - b) - 0.018))
      return out
    }
    const ink = iron(o, wet)
    return sculpt(
      1 / 70,
      [-o.tip - 0.03, -o.head * 1.7, -o.head * 1.7],
      [o.long + 0.06, o.head * 1.7, o.head * 1.7],
      [
        { field: stem, ink },
        { field: hoops, ink: (x, y, z, d) => (d < 0.005 ? tint(0x35322d, 1, 4) : ink(x, y, z, d)) },
        { field: cap, ink },
        ...more,
      ],
    )
  })
}
// 胸を貫く楔。原点が胴の中心で、先が胸から出る。
export const lodged = (lit: Light) =>
  pile(
    `wolfram/lodged${lit}`,
    { long: 0.76, tip: 0.66, head: 0.122, thin: 0.066, bands: [0.3, 0.52], seed: 4 },
    (x) => (x < -0.06 ? 1.25 : x < 0.32 ? 1.1 - x * 2.2 : 0),
    lit
      ? [
          {
            field: (x, y, z) =>
              Math.max(
                octagon(y, z) - 0.09,
                Math.abs(z - Math.sin(x * 26) * 0.02 - 0.02) - 0.009,
                x - 0.42,
                -0.36 - x,
              ),
            ink: glow(lit),
          },
        ]
      : [],
  )
// 引きずる楔。細い先の側を布と鎖で巻いて握り、重い頭で地面を削る。
export const dragged = () =>
  pile(
    'wolfram/dragged',
    { long: 1.5, tip: 0.42, head: 0.15, thin: 0.05, bands: [0.55, 0.92, 1.24], seed: 8 },
    (x) => (x > 1.42 ? 0.72 : 0),
    [
      {
        field: (x, y, z) =>
          Math.max(
            octagon(y, z) - 0.062 - Math.abs(Math.sin(x * 34 + y * 12)) * 0.012,
            Math.abs(x - 0.07) - 0.24,
          ),
        ink: (x, y, z) =>
          tint(
            0x3f3629,
            (Math.sin(x * 34 + y * 12) > 0 ? 1.05 : 0.6) + mottle(x, y, z, 20, 3) * 0.2,
          ),
      },
    ],
  )
// 胴の中の楔の向き。頭は左肩の後ろへ高く出て、先は右の脇腹の前へ抜ける。
export const heart: Vec = [0.01, 0.0, 0.26]
export const skew: Vec = [-0.66, -0.72, 0.12]

const body = join(
  0.06,
  lathe(
    [
      [-0.12, 0.11, 0.145],
      [0.02, 0.115, 0.14, 0.01],
      [0.15, 0.135, 0.18, 0.005],
      [0.3, 0.14, 0.215, -0.03],
      [0.39, 0.1, 0.18, -0.05],
      [0.47, 0.055, 0.07, -0.01],
    ],
    2.2,
  ),
  limb(-0.05, -0.22, 0.38, -0.05, 0.24, 0.33, 0.07),
  // 楔を抱えて盛り上がった背。
  ball(-0.13, 0.04, 0.33, 0.12, 0.17, 0.13),
)
const plate = join(0.03, swell(body, 0.024), ball(0.06, -0.01, 0.2, 0.115, 0.14, 0.17))
// 胸の傷。楔の先が出る右下を中心に、縁が不揃いに裂ける。
const rent: Vec = [0.13, 0.13, 0.19]
const torn =
  (r: number): Field =>
  (x, y, z) => {
    const u = y - rent[1],
      v = z - rent[2]
    const a = Math.atan2(v, u)
    const jag = 0.72 + 0.3 * Math.sin(a * 3 + 0.7) + 0.24 * Math.sin(a * 7 + 2)
    // 左肩へ向かって長く走る割れ目。
    const run = Math.max(
      Math.abs(u * 0.72 + v * 0.7 + Math.sin(v * 38) * 0.012) - 0.026 + Math.max(0, v) * 0.05,
      -v,
      v - 0.3,
    )
    return Math.max(Math.min(Math.hypot(u, v) - r * jag, run), -0.02 - x)
  }
const shard = (a: number, near: number, far: number, wide: number, lift: number): Field => {
  const c = Math.cos(a),
    s = Math.sin(a)
  return (x, y, z) => {
    const u = y - rent[1],
      v = z - rent[2]
    const q = u * c + v * s,
      w = -u * s + v * c,
      t = (q - near) / (far - near)
    // 内側から押し上げられ、傷の側ほど外へ反る。
    const rise = 0.165 + lift * (1 - t) ** 1.5 - t * 0.02 - Math.abs(y) * 0.2
    return Math.max(
      near - q,
      q - far,
      Math.abs(w) - wide * (0.25 + 0.75 * t),
      Math.abs(x - rise) - 0.0125,
    )
  }
}
const moved =
  (f: Field): Field =>
  (x, y, z) =>
    f(x, y - 0.045, z - 0.06)
const torso = (lit: Light): Layer[] => {
  const hollow = torn(0.13)
  const lump = join(
    0.02,
    ball(0.115, 0.03, 0.17, 0.062, 0.05, 0.055),
    ball(0.11, 0.14, 0.17, 0.06, 0.045, 0.05),
    ball(0.12, 0.13, 0.08, 0.055, 0.05, 0.045),
    ball(0.12, 0.04, 0.07, 0.055, 0.05, 0.04),
  )
  // 押し広げられて外へ折れた肋骨。
  const ribs = [
    limb(0.1, -0.02, 0.2, 0.225, 0.03, 0.21, 0.02, 0.0149),
    limb(0.1, 0.0, 0.11, 0.235, 0.02, 0.075, 0.02, 0.0149),
    limb(0.09, 0.17, 0.2, 0.2, 0.175, 0.225, 0.019, 0.0149),
    limb(0.09, 0.17, 0.1, 0.205, 0.17, 0.06, 0.018, 0.0149),
  ]
  const back = ball(-0.15, -0.17, 0.32, 0.1, 0.1, 0.1)
  return [
    { field: body, ink: padding(3) },
    {
      field: carved(plate, hollow, back),
      ink: (x, y, z, d) => {
        // 腹は横へ重ねた板。胸は一枚。
        if (z < 0.05 && (((z + 0.2) % 0.066) + 0.066) % 0.066 < 0.015) return pit
        return steel(2)(x, y, z, d)
      },
    },
    // 割れ目の奥。
    {
      field: within(swell(plate, -0.012), hollow),
      ink: (x, y, z) => (mottle(x, y, z, 22, 4) > 0.55 ? glow(lit) : tint(0x351213, 1, 6)),
    },
    {
      field: moved(lump),
      ink: (x, y, z) => {
        const v = mottle(x, y, z, 16, 6)
        return v > 0.62
          ? tint(0x4a2c28, 1, 6)
          : v < 0.3
            ? tint(0x32100f, 1, 6)
            : tint(0x351412, 0.75 + v * 0.6, 6)
      },
    },
    { field: moved(join(0, ...ribs)), ink: (x, y, z) => bone(0.6 + mottle(x, y, z, 20, 2) * 0.5) },
    ...[
      shard(0.35, 0.07, 0.17, 0.05, 0.075),
      shard(1.75, 0.075, 0.2, 0.055, 0.1),
      shard(2.75, 0.08, 0.2, 0.05, 0.07),
      shard(-1.9, 0.07, 0.16, 0.045, 0.06),
      shard(-0.7, 0.07, 0.15, 0.04, 0.085),
    ].map((field, i) => ({ field, ink: steel(12 + i) })),
    // 背の入り口。腫れた肉が楔の根元を巻いている。
    {
      field: within(swell(back, 0.006), swell(body, 0.045)),
      ink: (x, y, z) => {
        const v = mottle(x, y, z, 15, 8)
        return v > 0.6 ? tint(0x452823, 1, 5) : v > 0.42 ? tint(0x4c1f1e, 1, 6) : glow(lit)
      },
    },
    // 右の肩から腹へ、残った革帯が垂れる。
    {
      field: within(
        swell(plate, 0.012),
        (_x, y, z) => Math.abs(z - 0.32 + (y - 0.1) * 1.15) - 0.02,
      ),
      ink: (x, y, z) => (x > 0.02 && torn(0.15)(x, y, z) < 0 ? 0 : dull(0x2a1f19, 2)),
    },
  ]
}
const open: Field = (x, y, z) =>
  Math.max(0.03 - x - (z - 0.18) * 0.1, z - 0.24, Math.abs(y) - 0.078)
const left: Field = (_x, y, z) => y + 0.012 + Math.sin(z * 62) * 0.012
const split: Field = (x, y, z) =>
  Math.max(Math.abs(y - 0.03 - Math.sin(z * 55) * 0.012 + x * 0.2) - 0.0115, 0.2 - z)
const hoary: Ink = (x, y, z) => {
  const s = Math.sin(y * 105 + mottle(x, y, z, 12, 5) * 6)
  return tint(0x55524c, (s > 0.2 ? 1.1 : s < -0.6 ? 0.45 : 0.78) * (z < -0.03 ? 0.75 : 1), 1)
}
const head = (): Layer[] => {
  const skull = join(
    0.03,
    ball(-0.01, 0, 0.2, 0.09, 0.074, 0.095),
    ball(0.045, 0, 0.14, 0.05, 0.05, 0.06),
  )
  const brow = limb(0.075, -0.04, 0.218, 0.075, 0.042, 0.213, 0.02)
  const nose = limb(0.085, 0.002, 0.205, 0.118, 0.006, 0.155, 0.016, 0.018)
  const sockets = join(
    0,
    ball(0.085, -0.033, 0.19, 0.03, 0.021, 0.019),
    ball(0.085, 0.036, 0.186, 0.03, 0.021, 0.019),
  )
  const shell = join(
    0.03,
    swell(skull, 0.024),
    limb(-0.05, 0, 0.26, -0.075, 0.01, 0.31, 0.07, 0.03),
  )
  // 面頬は左半分だけが残る。右の側頭は潰れ、頂まで割れている。
  const visor = join(
    0.02,
    ball(0.06, -0.02, 0.165, 0.085, 0.082, 0.09),
    limb(0.07, -0.02, 0.17, 0.155, -0.015, 0.14, 0.05, 0.02),
  )
  const slit = limb(0.12, -0.02, 0.2, 0.06, -0.1, 0.212, 0.0155)
  const dent = ball(0.02, 0.13, 0.27, 0.06, 0.055, 0.06)
  const beard = join(
    0.02,
    limb(0.075, 0, 0.1, 0.13, -0.02, -0.08, 0.05, 0.03),
    limb(0.05, -0.045, 0.12, 0.1, -0.05, -0.04, 0.034, 0.018),
    limb(0.05, 0.045, 0.12, 0.09, 0.03, -0.03, 0.034, 0.018),
  )
  return [
    { field: limb(-0.04, 0, -0.08, -0.01, 0, 0.13, 0.072, 0.056), ink: flesh(3) },
    {
      field: carved(join(0.012, skull, brow, nose), sockets),
      ink: (x, y, z) => skin(0.5 + mottle(x, y, z, 9, 4) * 0.25, 2),
    },
    { field: within(sockets, swell(skull, -0.004)), ink: pit },
    { field: beard, ink: hoary },
    { field: limb(0.108, -0.04, 0.125, 0.108, 0.04, 0.122, 0.0165), ink: hoary },
    { field: carved(shell, open, split, dent), ink: steel(31, 1.5) },
    { field: carved(within(visor, left), swell(skull, 0.004), slit), ink: steel(33, 1.5) },
    { field: ball(-0.0, -0.1, 0.2, 0.03, 0.02, 0.03), ink: steel(34, 1.5) },
    // 首の後ろを覆う板。左だけが長く残る。
    {
      field: within(
        turned(slab(-0.09, -0.02, 0.1, 0.012, 0.085, 0.07, 0.01), [-0.09, 0, 0.16], -0.5),
        (_x, y) => y - 0.05,
      ),
      ink: steel(35),
    },
  ]
}
// 騎士団長の外套。左の背に半分だけ残り、輪を貫く楔の印が擦れている。
const cape = (seed: number, half: number, long: number, sign: boolean) => () =>
  once(`foe/wolfram/cape${seed}`, () => {
    const fold = (y: number, z: number) =>
      Math.sin(y * 27 + seed + mottle(y, 0, z, 4, seed) * 3) * 0.034 * Math.min(1, 0.25 - z / long)
    const ink = mantle(0x332e27, seed, long)
    return sculpt(
      unit,
      [-0.1, -half * 1.35 - 0.05, -long - 0.06],
      [0.1, half * 1.35 + 0.05, 0.06],
      [
        {
          field: (x, y, z) => {
            const t = -z / long
            const hem = 0.98 - mottle(y, 0, 0, 7, seed) * 0.34 - mottle(y, 0, 0, 21, seed) * 0.1
            // 裾から縦に裂けた所。
            const rip = 0.03 * (t - 0.45) - Math.abs(y - half * 0.3 - Math.sin(z * 9) * 0.03)
            return Math.max(
              -t - 0.03,
              (t - hem) * long,
              Math.abs(x - fold(y, z)) - 0.0165,
              Math.abs(y + Math.sin(z * 7 + seed) * 0.02) - half * (0.8 + 0.5 * t),
              rip,
            )
          },
          ink: (x, y, z, d) => {
            const base = ink(x, y, z, d)
            if (!base) return 0
            const lie = Math.cos(y * 27 + seed + mottle(y, 0, z, 4, seed) * 3)
            if (sign && mottle(x, y, z, 24, 3) < 0.66) {
              const v = z + long * 0.42
              const ring = Math.abs(Math.hypot(y, v) - 0.1) < 0.017
              const wedge = Math.abs(y) < 0.013 + Math.max(0, v + 0.18) * 0.07 && Math.abs(v) < 0.18
              if (ring || wedge) return tint(0x6b6250, 0.62 + lie * 0.12, 1)
            }
            return lie < -0.55 ? tint(0x241f1b, 1, 1) : base
          },
        },
      ],
    )
  })
const mail: Ink = (x, y, z) => {
  const v = mottle(x, y, z, 30, 6)
  return tint(0x2c2c2e, 0.45 + v * 0.8, 4)
}
const fringe: Field = (x, y, z) => {
  const q = Math.hypot(x, y / 1.25)
  const hem = -0.3 + (mottle(x, y, 0, 13, 5) - 0.5) * 0.16 - y * 0.25
  return Math.max(Math.abs(q - 0.135 - Math.max(0, -z) * 0.22) - 0.0165, hem - z, z - 0.02)
}
const edge = (z: number, y: number) => z + 0.03 + y * 0.5
export const build = (lit: Light) =>
  bodied(`wolfram${lit}`, () => {
    const thigh = 0.44,
      shin = 0.42,
      upper = 0.35,
      fore = 0.33
    const cloak = 0x332e27,
      grey = 0x4c4944
    return {
      unit,
      room: 1.15,
      bones: framed({
        thigh,
        shin,
        upper,
        fore,
        wide: 0.255,
        tall: [0.41, 0.34],
        neck: [0.09, 0.02, 0.4],
        head: 1,
        apart: 0.12,
      }),
      torso: () => torso(lit),
      pelvis: () => {
        const hips = lathe([
          [-0.18, 0.11, 0.155],
          [-0.02, 0.12, 0.165],
          [0.13, 0.11, 0.145],
        ])
        return [
          { field: hips, ink: padding(8) },
          { field: fringe, ink: mail },
          // 左の腿にだけ草摺が残る。
          {
            field: (x, y, z) =>
              Math.max(
                Math.abs(Math.hypot(x, y / 1.25) - 0.165 - Math.max(0, -z) * 0.3) - 0.016,
                Math.abs(z + 0.11) - 0.13,
                y + 0.045 + x * 0.3,
              ),
            ink: (x, y, z, d) => (((z % 0.08) + 0.08) % 0.08 < 0.017 ? pit : steel(7)(x, y, z, d)),
          },
          {
            field: within(swell(hips, 0.03), (_x, y, z) => Math.abs(z - 0.05 + y * 0.1) - 0.03),
            ink: dull(0x2a1e18, 2),
          },
        ]
      },
      head: () => sculpt(1 / 80, [-0.22, -0.2, -0.13], [0.22, 0.2, 0.42], head()),
      arm: (side) => {
        if (side > 0) {
          // 楔を引く腕。鎧が弾け、腫れた肌が出ている。
          const f = join(
            0.04,
            shaft(upper, 0.088, 0.062, 0.086),
            ball(0, 0.01, 0, 0.112, 0.108, 0.11),
            ball(0.02, 0.0, -0.17, 0.082, 0.076, 0.1),
          )
          return [
            { field: f, ink: flesh(11) },
            {
              field: within(swell(f, 0.012), (_x, y, z) => Math.abs(z + 0.115 + y * 0.35) - 0.026),
              ink: dull(0x33261e, 2),
            },
            {
              field: within(swell(f, 0.02), (x, y, z) =>
                Math.max(
                  z + upper - 0.11 + (mottle(x, y, z, 16, 3) - 0.5) * 0.08,
                  -upper - 0.03 - z,
                ),
              ),
              ink: padding(12),
            },
          ]
        }
        const f = shaft(upper, 0.066, 0.05, 0.064)
        const cap = join(
          0.01,
          within(
            ball(-0.01, -0.02, 0.03, 0.15, 0.155, 0.135),
            (x, y, z) => -0.03 - z - y * 0.5 - x * 0.1,
          ),
          within(
            ball(-0.005, -0.035, -0.035, 0.125, 0.125, 0.12),
            (_x, y, z) => -0.12 - z - y * 0.35,
          ),
          within(ball(0, -0.03, -0.1, 0.098, 0.1, 0.1), (_x, y, z) => -0.18 - z - y * 0.3),
        )
        return [
          { field: f, ink: padding(9) },
          {
            field: within(swell(f, 0.02), (_x, _y, z) => Math.max(-upper + 0.05 - z, z + 0.1)),
            ink: steel(9),
          },
          {
            field: cap,
            ink: (x, y, z, d) =>
              Math.abs(edge(z, y) + 0.004) < 0.008 ? pit : steel(10)(x, y, z, d),
          },
          // 首を守る立て板。
          {
            field: within(
              turned(
                slab(-0.02, 0.05, 0.16, 0.09, 0.014, 0.05, 0.012),
                [0, 0.05, 0.12],
                0.1,
                -0.35,
              ),
              (x, _y, z) => z - 0.215 + Math.max(0, x) * 0.6,
            ),
            ink: steel(14),
          },
          {
            field: join(
              0.01,
              ball(0, 0, -upper, 0.064, 0.066, 0.058),
              limb(-0.02, -0.05, -upper, -0.06, -0.11, -upper + 0.03, 0.032, 0.017),
            ),
            ink: steel(13),
          },
        ]
      },
      hand: (side, grip) => {
        const { palm, fingers } = mitt(fore, side, grip, 0.125, 1.5)
        if (side > 0)
          return [
            { field: join(0.03, shaft(fore, 0.064, 0.052, 0.08), palm), ink: flesh(15) },
            {
              field: within(shaft(fore, 0.075, 0.064, 0.088), (_x, y, z) =>
                Math.max(z + 0.17 - y * 0.3, -fore + 0.02 - z),
              ),
              ink: (x, y, z) => tint(0x2b241b, Math.sin(z * 95 + x * 20) > 0 ? 1 : 0.6),
            },
            { field: fingers, ink: flesh(16) },
          ]
        return [
          { field: shaft(fore, 0.05, 0.04), ink: padding(17) },
          {
            field: within(shaft(fore, 0.07, 0.056, 0.072), (_x, _y, z) =>
              Math.max(z + 0.05, -fore + 0.02 - z),
            ),
            ink: steel(17),
          },
          {
            field: (x, y, z) =>
              Math.max(
                Math.abs(Math.hypot(x, y) - 0.055 - (z + fore) * 0.42) - 0.017,
                Math.abs(z + fore - 0.03) - 0.05,
              ),
            ink: steel(19),
          },
          { field: palm, ink: steel(21) },
          { field: fingers, ink: steel(23) },
        ]
      },
      thigh: (side) => {
        const f = shaft(thigh, 0.092, 0.06, 0.09)
        return side < 0
          ? [
              { field: f, ink: padding(20) },
              {
                field: within(swell(f, 0.018), (_x, _y, z) =>
                  Math.max(z + 0.08, -thigh + 0.05 - z),
                ),
                ink: steel(25),
              },
            ]
          : [{ field: swell(f, 0.008), ink: padding(21) }]
      },
      shin: (side) => {
        const f = shaft(shin, 0.058, 0.042, 0.06, -0.014)
        return side < 0
          ? [
              { field: f, ink: padding(22) },
              { field: within(swell(f, 0.02), (_x, _y, z) => z + 0.05), ink: steel(27) },
              {
                field: join(
                  0.01,
                  ball(0.02, 0, 0, 0.064, 0.066, 0.064),
                  limb(0, -0.05, 0, -0.03, -0.1, 0.01, 0.026, 0.0149),
                ),
                ink: steel(29),
              },
            ]
          : [
              { field: f, ink: flesh(23) },
              {
                field: within(swell(f, 0.013), (x, y, z) =>
                  Math.max(z + 0.15 - y, mottle(x, y, z, 12, 4) - 0.8),
                ),
                ink: (x, y, z) => tint(0x282019, Math.sin(z * 80 + y * 30) > 0 ? 1 : 0.58),
              },
              {
                field: within(ball(0.03, 0, 0.01, 0.06, 0.068, 0.07), (x) => 0.005 - x),
                ink: steel(30),
              },
            ]
      },
      foot: (side) => [
        {
          field: swell(soleOf(1.35), side < 0 ? 0.012 : 0.004),
          ink: side < 0 ? steel(31, 1.5) : padding(32),
        },
      ],
      trail: hung([
        {
          model: cape(3, 0.21, 1.16, true),
          on: 'torso',
          from: [-0.17, -0.09, 0.42],
          to: [-0.26, -0.13, -0.58],
          pull: 24,
          most: 1.2,
        },
        {
          model: cape(8, 0.1, 0.66, false),
          on: 'torso',
          from: [-0.17, 0.16, 0.38],
          to: [-0.22, 0.19, -0.28],
          pull: 34,
          most: 1.2,
        },
        strip('wolfram/3', 11, {
          from: [0.14, -0.03, 0.02],
          to: [0.2, -0.05, -0.56],
          wide: 0.075,
          ink: mantle(cloak, 13, 1),
          pull: 60,
        }),
        strip('wolfram/4', 14, {
          on: 'head',
          from: [-0.08, 0.05, 0.13],
          to: [-0.13, 0.08, -0.24],
          wide: 0.045,
          ink: mantle(grey, 16, 0.4),
          pull: 50,
        }),
        strip('wolfram/5', 17, {
          on: 'head',
          from: [-0.06, -0.06, 0.13],
          to: [-0.1, -0.1, -0.28],
          wide: 0.045,
          ink: mantle(grey, 19, 0.4),
          pull: 46,
        }),
      ]),
    }
  })
