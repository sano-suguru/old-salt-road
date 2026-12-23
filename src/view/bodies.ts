import { colors, tint } from './anatomy'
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
  type Field,
  type Ink,
  type Layer,
} from './sculpt'
import { dyed, glossy, slot, type Volume } from './volume'

// 獣と有翼の怪物の部位。胴は x が頭の側、脚と首は原点から -z へ伸びる形に彫る。
const cache = new Map<string, Volume>()
export function once(key: string, make: () => Volume): Volume {
  let v = cache.get(key)
  if (!v) cache.set(key, (v = make()))
  return v
}
const coarse = 1 / 32,
  fine = 1 / 48
const hide = (v: number, gloss = 1) => glossy(dyed(slot.skin, v), gloss)
const mane = (v: number, gloss = 1) => glossy(dyed(slot.hair, v), gloss)
const cloth = (v: number, gloss = 0) => glossy(dyed(slot.cloth, v), gloss)
const wax = (v: number) => tint(colors.wax, v, 4)

// 骨の浮いた皮。肋の間と腐った面だけが沈む。
const pelt =
  (seed: number, rot: number, gloss = 1): Ink =>
  (x, y, z) => {
    const m = mottle(x, y, z, 13, seed)
    if (m > 1 - rot) return tint(colors.gore, 0.7 + mottle(x, y, z, 30, seed) * 0.7, 4)
    return hide(0.72 + m * 0.4 + (mottle(x * 0.4, y, z, 40, seed + 2) - 0.5) * 0.28, gloss)
  }
const ribs =
  (from: number, to: number, gap: number, ink: Ink): Ink =>
  (x, y, z, d) => {
    if (x > from && x < to && Math.abs(y) > 0.06) {
      const row = ((x + z * 0.25) / gap + 40) % 1
      if (row < 0.38) return tint(colors.bone, 0.62 + row * 0.6, 1)
      if (row > 0.62) return tint(0x2a1814, 1, 3)
    }
    return ink(x, y, z, d)
  }
const iron =
  (v = 1): Ink =>
  (x, y, z) =>
    mottle(x, y, z, 22, 5) > 0.62
      ? tint(0x5b3a26, v)
      : tint(colors.iron, v * (0.8 + mottle(x, y, z, 9, 2) * 0.5), 6)
const leather: Ink = (x, y, z) => tint(colors.leather, 0.8 + mottle(x, y, z, 24, 7) * 0.5, 2)

export type Kind = 'war' | 'drowned' | 'work'
export function horseTrunk(kind: Kind) {
  return once('horse/trunk/' + kind, () => {
    const body = join(
      0.12,
      ball(-0.52, 0, 0.05, 0.33, 0.27, 0.3),
      ball(-0.08, 0, 0, 0.5, 0.265, 0.29),
      ball(0.42, 0, 0.02, 0.27, 0.24, 0.33),
      limb(0.3, 0, 0.27, -0.45, 0, 0.27, 0.1, 0.09),
    )
    const layers: Layer[] = [
      {
        field: body,
        ink:
          kind === 'work'
            ? pelt(3, 0)
            : ribs(
                -0.25,
                0.28,
                0.115,
                pelt(kind === 'war' ? 4 : 6, 0.16, kind === 'drowned' ? 4 : 1),
              ),
      },
      // 肋を覆う皮は背と腹にだけ残る。
      {
        field: swell(body, 0.012),
        ink: (x, y, z) => {
          if (kind === 'work') return 0
          const worn = mottle(x, y, z, 6, 11) + (Math.abs(z - 0.02) < 0.16 ? -0.25 : 0.2)
          return worn > 0.42 ? pelt(8, 0.08, kind === 'drowned' ? 4 : 1)(x, y, z, 0) : 0
        },
      },
    ]
    if (kind === 'work')
      layers.push({
        field: join(
          0,
          slab(0.18, 0, 0.1, 0.035, 0.29, 0.32, 0.03),
          slab(-0.1, 0, 0.26, 0.2, 0.23, 0.1, 0.05),
        ),
        ink: leather,
      })
    if (kind === 'drowned') {
      layers.push({
        field: join(
          0.02,
          ...Array.from({ length: 9 }, (_, i) => {
            const u = 0.4 - i * 0.12,
              s = i % 2 ? 1 : -1
            return limb(u, s * 0.1, 0.31, u - 0.06, s * 0.29, -0.12 - (i % 3) * 0.09, 0.028, 0.016)
          }),
        ),
        ink: (x, y, z) => mane(0.6 + mottle(x, y, z, 26, 3) * 0.7, 5),
      })
    }
    if (kind === 'war') {
      // 首の断面。骨の輪と、黒く乾いた肉。
      layers.push(
        { field: limb(0.4, 0, 0.18, 0.8, 0, 0.74, 0.2, 0.125), ink: pelt(4, 0.2) },
        {
          field: ball(0.84, 0, 0.8, 0.1, 0.12, 0.09),
          ink: (x, y, z) => {
            const r = Math.hypot(y, (x - 0.83) * 0.6 - (z - 0.78) * 0.6)
            return r < 0.035
              ? tint(colors.bone, 1.05, 2)
              : r < 0.05
                ? tint(0x120807, 1, 5)
                : tint(colors.gore, 0.8 + mottle(x, y, z, 34, 1) * 0.6, 6)
          },
        },
        // 裂けた馬衣と胸当て。
        {
          field: carved(
            swell(
              join(0.12, ball(-0.4, 0, 0, 0.5, 0.33, 0.42), ball(0.3, 0, -0.02, 0.4, 0.31, 0.44)),
              0.02,
            ),
            body,
            slab(0, 0, -0.7, 2, 2, 0.34),
          ),
          ink: (x, y, z) => {
            const hem = -0.22 - mottle(x * 1.4, y > 0 ? 3 : 9, 0, 8, 4) * 0.3
            if (z < hem || mottle(x, y, z, 6, 15) > 0.58) return 0
            const band = Math.abs(((x + 2) % 0.44) - 0.22) < 0.02
            return cloth((band ? 0.55 : 0.95) + (mottle(x, y, z, 18, 3) - 0.5) * 0.4)
          },
        },
        {
          field: join(
            0.02,
            slab(0.62, 0, 0.12, 0.06, 0.21, 0.13, 0.05),
            slab(0.5, 0, 0.1, 0.05, 0.29, 0.1, 0.04),
          ),
          ink: iron(),
        },
        // 鞍と、腰から下だけの乗り手。
        {
          field: join(
            0.03,
            slab(-0.1, 0, 0.32, 0.24, 0.17, 0.05, 0.04),
            slab(0.13, 0, 0.42, 0.03, 0.14, 0.08, 0.03),
            slab(-0.33, 0, 0.43, 0.035, 0.16, 0.1, 0.03),
          ),
          ink: leather,
        },
        {
          field: join(
            0.05,
            ball(-0.12, 0, 0.45, 0.13, 0.17, 0.12),
            limb(-0.1, 0.1, 0.42, 0.18, 0.3, 0.16, 0.095, 0.075),
            limb(-0.1, -0.1, 0.42, 0.18, -0.3, 0.16, 0.095, 0.075),
          ),
          ink: (x, y, z) =>
            z > 0.5
              ? tint(colors.gore, 0.7 + mottle(x, y, z, 30, 2) * 0.7, 6)
              : cloth(0.55 + mottle(x, y, z, 20, 9) * 0.3),
        },
        {
          field: limb(-0.13, 0, 0.5, -0.17, 0.015, 0.66, 0.032, 0.024),
          ink: (x, y, z) => tint(((z * 26) | 0) % 2 ? colors.bone : 0x5a4a38, 0.95, 2),
        },
        ...[1, -1].map((s) => ({
          field: join(
            0.02,
            limb(0.18, 0.3 * s, 0.16, 0.08, 0.32 * s, -0.24, 0.065, 0.05),
            slab(0.13, 0.32 * s, -0.29, 0.12, 0.045, 0.045, 0.03),
          ),
          ink: iron(0.85),
        })),
        // 切れた手綱が首から垂れ、歩くたびに胸を打つ。
        ...[1, -1].map((s) => ({
          field: join(
            0.01,
            limb(0.05, 0.12 * s, 0.4, 0.62, 0.17 * s, 0.4, 0.015),
            limb(0.62, 0.17 * s, 0.4, 0.86, 0.11 * s, -0.02 - 0.12 * (s + 1), 0.015),
          ),
          ink: leather,
        })),
      )
    }
    return sculpt(coarse, [-0.95, -0.42, -0.55], [1.05, 0.42, 1.0], layers)
  })
}

export function horseNeck(kind: Kind) {
  // 首の付け根から頭の付け根まで。z が下向きに伸びる。
  return once('horse/neck/' + kind, () => {
    const body = join(
      0.05,
      limb(0, 0, 0.05, 0, 0, -0.62, 0.2, 0.115),
      limb(-0.05, 0, 0, -0.03, 0, -0.55, 0.16, 0.11),
    )
    const hairs: Field[] = Array.from({ length: kind === 'drowned' ? 13 : 7 }, (_, i) => {
      const z = -0.02 - i * (kind === 'drowned' ? 0.05 : 0.09),
        s = i % 3 === 0 ? -1 : 1
      return limb(
        -0.15,
        0.02 * s,
        z,
        -0.17 + (i % 2) * 0.1,
        (kind === 'drowned' ? 0.25 : 0.17) * s,
        z + 0.2 + (i % 4) * 0.07,
        0.034,
        0.018,
      )
    })
    return sculpt(
      coarse,
      [-0.36, -0.36, -0.8],
      [0.26, 0.36, 0.46],
      [
        {
          field: body,
          ink: pelt(
            kind === 'drowned' ? 6 : 3,
            kind === 'work' ? 0 : 0.14,
            kind === 'drowned' ? 4 : 1,
          ),
        },
        {
          field: join(0.02, limb(-0.16, 0, 0.02, -0.12, 0, -0.62, 0.05, 0.04), ...hairs),
          ink: (x, y, z) =>
            mane(0.55 + mottle(x, y, z * 0.3, 40, 3) * 0.8, kind === 'drowned' ? 6 : 1),
        },
        // たてがみに絡んだ手と、長い髪。
        ...(kind === 'drowned'
          ? [
              {
                field: join(
                  0.01,
                  ...[
                    [0.24, 0.12, -0.2],
                    [-0.21, -0.02, -0.42],
                  ].flatMap(([y, x, z]) =>
                    [limb(-0.1, y! * 0.6, z! - 0.1, x!, y!, z!, 0.03, 0.036)].concat(
                      [-1, 0, 1].map((f) =>
                        limb(x!, y!, z!, x! + 0.07, y! * 1.12 + f * 0.028, z! + 0.08, 0.016, 0.015),
                      ),
                    ),
                  ),
                ),
                ink: ((x, y, z) => tint(0xa49d88, 0.75 + mottle(x, y, z, 24, 1) * 0.4, 4)) as Ink,
              },
              {
                field: join(
                  0.01,
                  ...[0, 1, 2, 3].map((i) =>
                    limb(
                      -0.08,
                      0.17,
                      -0.5 + i * 0.09,
                      0.04 + i * 0.03,
                      0.22 + 0.02 * i,
                      0.05 + i * 0.08,
                      0.02,
                      0.016,
                    ),
                  ),
                ),
                ink: ((x, y, z) => tint(0x1c1512, 0.8 + mottle(x, y, z, 44, 1), 5)) as Ink,
              },
            ]
          : []),
      ],
    )
  })
}
export function horseHead(kind: Kind) {
  // 原点は後頭。x が鼻先。
  return once('horse/head/' + kind, () => {
    const skull = join(
      0.05,
      ball(0.02, 0, 0, 0.13, 0.105, 0.13),
      limb(0.06, 0, -0.02, 0.4, 0, -0.11, 0.105, 0.075),
      limb(0.02, 0, -0.1, 0.28, 0, -0.16, 0.085, 0.05),
    )
    const bare = kind === 'drowned'
    return sculpt(
      fine,
      [-0.2, -0.2, -0.36],
      [0.56, 0.2, 0.3],
      [
        {
          field: skull,
          ink: (x, y, z) =>
            bare && x > 0.2
              ? tint(colors.bone, 0.75 + mottle(x, y, z, 30, 4) * 0.4, 2)
              : pelt(5, bare ? 0.2 : 0, bare ? 4 : 1)(x, y, z, 0),
        },
        ...(bare
          ? [
              // 唇が落ち、長い歯が並ぶ。
              {
                field: join(
                  0,
                  slab(0.36, 0, -0.17, 0.1, 0.052, 0.022, 0.01),
                  slab(0.34, 0, -0.215, 0.1, 0.042, 0.014, 0.01),
                ),
                ink: ((x) =>
                  ((x * 48) | 0) % 2 ? tint(0xb9ab86, 1, 3) : tint(0x2a1d16, 1)) as Ink,
              },
            ]
          : [
              {
                field: join(
                  0,
                  slab(0.13, 0, -0.06, 0.014, 0.115, 0.13, 0.01),
                  slab(0.31, 0, -0.1, 0.013, 0.09, 0.1, 0.01),
                ),
                ink: leather,
              },
              { field: limb(0.1, 0, 0.115, 0.36, 0, -0.015, 0.024, 0.016), ink: hide(1.5) },
            ]),
        ...[1, -1].flatMap((s) => [
          {
            field: ball(0.13, 0.092 * s, 0.03, 0.03, 0.022, 0.026),
            ink: bare ? tint(0xb9b49b, 1.1, 6) : tint(0x15100d, 1, 6),
          },
          { field: ball(0.44, 0.045 * s, -0.09, 0.02, 0.022, 0.018), ink: tint(0x140c0a, 1, 3) },
          {
            field: limb(-0.03, 0.06 * s, 0.1, bare ? -0.13 : -0.05, 0.085 * s, 0.23, 0.034, 0.016),
            ink: hide(0.8),
          },
        ]),
        {
          field: join(
            0.02,
            limb(0.02, 0, 0.13, 0.2, 0.05, 0.06, 0.035, 0.02),
            limb(-0.05, 0, 0.12, -0.12, 0.1, -0.1, 0.05, 0.03),
          ),
          ink: (x, y, z) => mane(0.6 + mottle(x, y, z, 34, 2) * 0.7, bare ? 6 : 1),
        },
      ],
    )
  })
}
// 脚は上と下の二本。蹄までを下に含める。
export function horseLeg(kind: Kind, hind: boolean, low: boolean) {
  return once('horse/leg/' + [kind, hind, low], () => {
    const ink = pelt(hind ? 12 : 9, kind === 'work' ? 0 : 0.18, kind === 'drowned' ? 4 : 1)
    if (!low)
      return sculpt(
        coarse,
        [-0.25, -0.16, -0.56],
        [0.25, 0.16, 0.2],
        [
          {
            field: join(
              0.05,
              limb(0, 0, 0.03, 0, 0, -0.44, hind ? 0.17 : 0.13, 0.062),
              ball(0, 0, -0.02, hind ? 0.19 : 0.14, 0.1, 0.17),
            ),
            ink,
          },
        ],
      )
    return sculpt(
      fine,
      [-0.12, -0.1, -0.62],
      [0.16, 0.1, 0.08],
      [
        {
          field: join(
            0.03,
            ball(0, 0, 0, 0.06, 0.052, 0.062),
            limb(0, 0, 0, 0, 0, -0.42, 0.044, 0.036),
            ball(0, 0, -0.42, 0.048, 0.045, 0.045),
            limb(0, 0, -0.42, 0.035, 0, -0.5, 0.037, 0.045),
          ),
          ink: (x, y, z, d) =>
            kind === 'war' && z > -0.36 && z < -0.08 && x > 0
              ? iron(0.8)(x, y, z, d)
              : ink(x, y, z, d),
        },
        {
          field: lathe([
            [-0.565, 0.075, 0.066, 0.04],
            [-0.49, 0.052, 0.048, 0.03],
          ]),
          ink: (x, y, z) =>
            z < -0.545 && kind === 'war'
              ? tint(colors.steel, 1, 6)
              : tint(0x2a241e, 0.8 + mottle(x, y, z, 30, 2) * 0.5, 3),
        },
      ],
    )
  })
}
export function tail(kind: string, length: number, thick: number) {
  return once('tail/' + kind, () =>
    sculpt(
      coarse,
      [-0.24, -0.2, -length - 0.1],
      [0.24, 0.2, 0.12],
      [
        {
          field: join(
            0.03,
            limb(0, 0, 0, 0.02, 0, -length * 0.5, thick * 0.6, thick),
            limb(0.02, 0, -length * 0.5, 0, 0.02, -length, thick, thick * 0.4),
            limb(0, 0.02, -length * 0.3, 0.05, 0.06, -length * 0.85, thick * 0.6, thick * 0.3),
          ),
          ink: (x, y, z) =>
            mane(0.5 + mottle(x, y, z * 0.25, 44, 8) * 0.9, kind === 'drowned' ? 5 : 1),
        },
      ],
    ),
  )
}

// 猟犬。皮が背骨に張り付き、鉄輪が首の肉に沈んでいる。
export const houndTrunk = () =>
  once('hound/trunk', () => {
    const body = join(
      0.06,
      ball(0.17, 0, 0, 0.2, 0.105, 0.155),
      limb(0.1, 0, 0.03, -0.3, 0, 0.07, 0.1, 0.065),
      ball(-0.33, 0, 0.03, 0.11, 0.085, 0.1),
    )
    return sculpt(
      fine,
      [-0.5, -0.17, -0.22],
      [0.42, 0.17, 0.22],
      [
        { field: body, ink: ribs(-0.02, 0.3, 0.062, pelt(21, 0.14)) },
        {
          field: limb(0.26, 0, 0.13, -0.36, 0, 0.12, 0.026, 0.024),
          ink: (x) => (((x + 2) * 22) % 1 < 0.45 ? tint(colors.bone, 0.8, 1) : hide(0.7)),
        },
      ],
    )
  })
export const houndNeck = () =>
  once('hound/neck', () =>
    sculpt(
      fine,
      [-0.14, -0.16, -0.36],
      [0.16, 0.16, 0.12],
      [
        { field: limb(0, 0, 0.03, 0, 0, -0.27, 0.095, 0.066), ink: pelt(22, 0.12) },
        {
          field: carved(
            lathe([
              [-0.155, 0.112, 0.108],
              [-0.095, 0.112, 0.108],
            ]),
            lathe([
              [-0.2, 0.07, 0.066],
              [0, 0.07, 0.066],
            ]),
          ),
          ink: iron(1.05),
        },
        {
          field: lathe([
            [-0.2, 0.09, 0.086],
            [-0.16, 0.1, 0.095],
          ]),
          ink: (x, y, z) => tint(colors.gore, 0.8 + mottle(x, y, z, 40, 2) * 0.7, 6),
        },
      ],
    ),
  )
export const houndRope = () =>
  once('hound/rope', () =>
    sculpt(
      fine,
      [-0.08, -0.08, -0.5],
      [0.08, 0.08, 0.06],
      [
        {
          field: join(
            0,
            limb(0, 0, 0, 0.02, 0.01, -0.36, 0.019),
            limb(0.02, 0.01, -0.36, 0.045, -0.02, -0.45, 0.015),
            limb(0.02, 0.01, -0.36, -0.02, 0.035, -0.43, 0.015),
          ),
          ink: (x, y, z) => tint(0x6d5c40, ((z * 40 + 40) | 0) % 2 ? 1 : 0.65),
        },
      ],
    ),
  )
export const houndHead = () =>
  once('hound/head', () =>
    sculpt(
      fine,
      [-0.14, -0.13, -0.16],
      [0.32, 0.13, 0.15],
      [
        {
          field: join(
            0.03,
            ball(0.02, 0, 0, 0.09, 0.078, 0.078),
            limb(0.06, 0, -0.012, 0.23, 0, -0.03, 0.055, 0.036),
          ),
          ink: (x, y, z) =>
            x > 0.1 && mottle(x, y, z, 18, 4) > 0.35
              ? tint(colors.bone, 0.75 + mottle(x, y, z, 40, 4) * 0.35, 2)
              : pelt(23, 0.2)(x, y, z, 0),
        },
        {
          field: slab(0.17, 0, -0.058, 0.085, 0.034, 0.012, 0.006),
          ink: (x) => (((x * 48) | 0) % 2 ? tint(0xc4b48c, 1, 3) : tint(0x1a0d0b, 1)),
        },
        { field: limb(0.03, 0, -0.082, 0.2, 0, -0.095, 0.032, 0.02), ink: pelt(24, 0.35) },
        { field: ball(0.255, 0, -0.018, 0.02, 0.024, 0.02), ink: tint(0x100c0b, 1, 6) },
        ...[1, -1].flatMap((s) => [
          { field: ball(0.078, 0.052 * s, 0.028, 0.018, 0.018, 0.016), ink: tint(0xb3ab8c, 1, 6) },
          {
            field: limb(-0.02, 0.055 * s, 0.06, -0.11, 0.085 * s, s > 0 ? 0.11 : 0.02, 0.03, 0.015),
            ink: hide(0.62),
          },
        ]),
      ],
    ),
  )
export const houndLeg = (hind: boolean, low: boolean) =>
  once('hound/leg/' + [hind, low], () =>
    low
      ? sculpt(
          fine,
          [-0.07, -0.06, -0.3],
          [0.11, 0.06, 0.05],
          [
            {
              field: join(
                0.015,
                limb(0, 0, 0, 0, 0, -0.22, 0.03, 0.022),
                slab(0.03, 0, -0.245, 0.05, 0.03, 0.018, 0.012),
              ),
              ink: pelt(26, 0.2),
            },
          ],
        )
      : sculpt(
          fine,
          [-0.12, -0.08, -0.32],
          [0.12, 0.08, 0.09],
          [{ field: limb(0, 0, 0, 0, 0, -0.24, hind ? 0.075 : 0.058, 0.032), ink: pelt(25, 0.15) }],
        ),
  )

// 人狼。背の毛並みの上に、裂けた人の皮膚と服の切れ端が張り付いている。
const fur =
  (seed: number): Ink =>
  (x, y, z) => {
    const m = mottle(x * 0.7, y * 1.5, z * 0.5, 34, seed)
    return mane(0.42 + m * 0.95)
  }
const torn =
  (seed: number, amount: number): Ink =>
  (x, y, z) => {
    const m = mottle(x, y, z, 7, seed)
    if (m > amount) return 0
    if (m > amount - 0.06) return tint(colors.gore, 0.9 + mottle(x, y, z, 40, 1) * 0.6, 6)
    return hide(0.85 + mottle(x, y, z, 26, 3) * 0.3, 2)
  }
export const wolfTrunk = () =>
  once('wolf/trunk', () => {
    const body = join(
      0.09,
      ball(0.24, 0, 0.02, 0.25, 0.225, 0.25),
      limb(0.1, 0, 0.03, -0.38, 0, 0, 0.17, 0.12),
      ball(-0.42, 0, -0.01, 0.15, 0.135, 0.145),
      limb(0.3, 0.16, 0.13, 0.3, -0.16, 0.13, 0.12, 0.12),
    )
    const ruff = join(
      0.03,
      ...Array.from({ length: 14 }, (_, i) =>
        limb(
          0.34 - i * 0.055,
          (i % 2 ? 1 : -1) * 0.05,
          0.2,
          0.2 - i * 0.055,
          (i % 2 ? 1 : -1) * 0.1,
          0.31 - i * 0.006,
          0.05,
          0.016,
        ),
      ),
    )
    return sculpt(
      coarse,
      [-0.68, -0.36, -0.34],
      [0.6, 0.36, 0.42],
      [
        { field: body, ink: fur(31) },
        { field: ruff, ink: fur(33) },
        { field: swell(body, 0.022), ink: torn(35, 0.46) },
      ],
    )
  })
export const wolfNeck = () =>
  once('wolf/neck', () =>
    sculpt(
      coarse,
      [-0.26, -0.24, -0.42],
      [0.22, 0.24, 0.16],
      [
        { field: limb(0, 0, 0.04, 0, 0, -0.32, 0.17, 0.11), ink: fur(32) },
        { field: limb(0, 0, 0.04, 0, 0, -0.28, 0.185, 0.13), ink: torn(36, 0.38) },
      ],
    ),
  )
export const wolfHead = () =>
  once('wolf/head', () =>
    sculpt(
      fine,
      [-0.26, -0.2, -0.24],
      [0.42, 0.2, 0.26],
      [
        {
          field: join(
            0.04,
            ball(0.03, 0, 0.01, 0.13, 0.11, 0.11),
            limb(0.1, 0, -0.01, 0.31, 0, -0.04, 0.07, 0.045),
          ),
          ink: (x, y, z, d) =>
            x > 0.16 ? tint(0x3a2c26, 0.8 + mottle(x, y, z, 34, 1) * 0.6, 3) : fur(37)(x, y, z, d),
        },
        // 口は耳の下まで裂け、上あごに人の歯も残る。
        {
          field: slab(0.2, 0, -0.08, 0.13, 0.05, 0.016, 0.006),
          ink: (x) => (((x * 48) | 0) % 2 ? tint(0xcdbd92, 1, 4) : tint(0x2a0e0b, 1, 5)),
        },
        { field: join(0.02, limb(0.02, 0, -0.1, 0.27, 0, -0.155, 0.045, 0.026)), ink: fur(38) },
        { field: slab(0.19, 0, -0.118, 0.09, 0.03, 0.02, 0.01), ink: tint(0x5a1b16, 1, 6) },
        { field: ball(0.345, 0, -0.022, 0.024, 0.03, 0.022), ink: tint(0x120d0c, 1, 7) },
        // 後ろへ剥けた人の顔。眼の穴と唇の縁が残る。
        {
          field: carved(
            ball(-0.06, 0, 0.055, 0.14, 0.135, 0.13),
            ball(-0.02, 0, 0, 0.125, 0.11, 0.11),
          ),
          ink: (x, y, z) => {
            if (x > 0.03 && z < 0.09) return 0
            const eye = Math.hypot(x + 0.03, Math.abs(y) - 0.055) < 0.026 && z > 0.1
            if (eye) return tint(0x170c0a, 1)
            return mottle(x, y, z, 12, 5) > 0.8
              ? tint(colors.gore, 1, 5)
              : hide(0.95 + mottle(x, y, z, 26, 6) * 0.2, 2)
          },
        },
        ...[1, -1].flatMap((s) => [
          { field: ball(0.125, 0.062 * s, 0.045, 0.02, 0.02, 0.016), ink: tint(0xc99a4a, 1.1, 7) },
          {
            field: limb(-0.02, 0.075 * s, 0.08, -0.09, 0.115 * s, 0.21, 0.045, 0.016),
            ink: fur(39),
          },
          {
            field: limb(0.27, 0.035 * s, -0.06, 0.275, 0.035 * s, -0.12, 0.016, 0.015),
            ink: tint(0xd2c49c, 1, 4),
          },
        ]),
      ],
    ),
  )
const wolfClaws = (x: number, z: number, down: boolean): Layer => ({
  field: join(
    0,
    ...[-1.5, -0.5, 0.5, 1.5].map((f) =>
      limb(
        x,
        f * 0.034,
        z,
        x + (down ? 0.05 : 0.09),
        f * 0.042,
        z - (down ? 0.13 : 0.045),
        0.019,
        0.015,
      ),
    ),
  ),
  ink: tint(0x8c7f62, 1, 5),
})
export const wolfLimb = (part: 'arm' | 'fore' | 'thigh' | 'shank') =>
  once('wolf/' + part, () => {
    if (part === 'arm')
      return sculpt(
        coarse,
        [-0.18, -0.16, -0.5],
        [0.18, 0.16, 0.16],
        [
          { field: limb(0, 0, 0, 0, 0, -0.38, 0.115, 0.07), ink: fur(41) },
          { field: limb(0, 0, 0.02, 0, 0, -0.3, 0.13, 0.085), ink: torn(42, 0.5) },
        ],
      )
    if (part === 'fore')
      return sculpt(
        fine,
        [-0.14, -0.14, -0.66],
        [0.18, 0.14, 0.08],
        [
          {
            field: join(
              0.03,
              limb(0, 0, 0, 0, 0, -0.38, 0.065, 0.044),
              slab(0.01, 0, -0.42, 0.04, 0.066, 0.055, 0.03),
            ),
            ink: fur(43),
          },
          wolfClaws(0.01, -0.46, true),
          {
            field: join(
              0,
              limb(0.05, 0.03, -0.12, 0.09, 0.05, -0.3, 0.018, 0.015),
              limb(-0.03, -0.05, -0.08, -0.06, -0.07, -0.24, 0.02, 0.015),
            ),
            ink: hide(1, 2),
          },
        ],
      )
    if (part === 'thigh')
      return sculpt(
        coarse,
        [-0.2, -0.16, -0.52],
        [0.2, 0.16, 0.16],
        [
          {
            field: join(
              0.04,
              limb(0, 0, 0, 0, 0, -0.4, 0.135, 0.07),
              ball(-0.03, 0, -0.06, 0.14, 0.1, 0.15),
            ),
            ink: fur(44),
          },
          {
            field: limb(0, 0, 0.03, 0, 0, -0.2, 0.15, 0.13),
            ink: (x, y, z) =>
              z < -0.12 - mottle(x, y, 0, 12, 3) * 0.16
                ? 0
                : cloth(0.6 + mottle(x, y, z, 20, 2) * 0.5),
          },
        ],
      )
    return sculpt(
      fine,
      [-0.14, -0.12, -0.56],
      [0.24, 0.12, 0.1],
      [
        {
          field: join(
            0.03,
            limb(0, 0, 0, -0.06, 0, -0.24, 0.07, 0.036),
            limb(-0.06, 0, -0.24, 0.01, 0, -0.45, 0.036, 0.034),
            slab(0.06, 0, -0.475, 0.085, 0.055, 0.026, 0.02),
          ),
          ink: fur(45),
        },
        wolfClaws(0.12, -0.47, false),
      ],
    )
  })

// バジリスク。固まった蝋が顔を覆い、目も口の端も塞いでいる。脚の先は人の手に似る。
const scales =
  (seed: number): Ink =>
  (x, y, z) => {
    const row = Math.floor(x * 24),
      col = Math.floor((Math.atan2(y, z) * 5 + row * 0.5) * 1.4)
    const v = 0.55 + (((row * 7 + col * 13) % 5) / 5) * 0.35 + mottle(x, y, z, 12, seed) * 0.35
    if (z < -0.06) return hide(v * 1.25, 1)
    return hide(v, 2)
  }
export const lizardTrunk = () =>
  once('lizard/trunk', () => {
    const body = join(
      0.1,
      ball(0.3, 0, 0, 0.32, 0.26, 0.2),
      ball(-0.2, 0, -0.01, 0.42, 0.24, 0.17),
      limb(0.4, 0, 0.12, -0.5, 0, 0.08, 0.1, 0.07),
    )
    return sculpt(
      coarse,
      [-0.72, -0.36, -0.26],
      [0.72, 0.36, 0.42],
      [
        { field: body, ink: scales(51) },
        {
          field: join(
            0.01,
            ...Array.from({ length: 9 }, (_, i) =>
              limb(
                0.42 - i * 0.11,
                0,
                0.16,
                0.34 - i * 0.11,
                0,
                0.33 - Math.abs(i - 3) * 0.024,
                0.036,
                0.016,
              ),
            ),
          ),
          ink: (x, y, z) => tint(colors.bone, 0.5 + mottle(x, y, z, 20, 4) * 0.4, 2),
        },
      ],
    )
  })
export const lizardNeck = () =>
  once('lizard/neck', () =>
    sculpt(
      coarse,
      [-0.24, -0.24, -0.56],
      [0.24, 0.24, 0.16],
      [
        {
          field: limb(0, 0, 0.03, 0, 0, -0.46, 0.17, 0.12),
          ink: (x, y, z) => scales(52)(z, y, -x, 0),
        },
        {
          field: join(
            0.02,
            limb(0.1, 0.05, -0.5, 0.15, 0.05, -0.2, 0.05, 0.02),
            limb(0.1, -0.06, -0.5, 0.14, -0.07, -0.05, 0.045, 0.02),
            limb(0.02, 0.13, -0.5, 0.03, 0.16, -0.28, 0.04, 0.02),
          ),
          ink: (x, y, z) => wax(0.75 + mottle(x, y, z, 18, 3) * 0.4),
        },
      ],
    ),
  )
export const lizardHead = () =>
  once('lizard/head', () =>
    sculpt(
      fine,
      [-0.2, -0.24, -0.26],
      [0.52, 0.24, 0.26],
      [
        {
          field: join(
            0.05,
            ball(0.02, 0, 0, 0.17, 0.17, 0.13),
            limb(0.1, 0, -0.01, 0.38, 0, -0.03, 0.13, 0.08),
          ),
          ink: scales(53),
        },
        {
          field: slab(0.24, 0, -0.105, 0.2, 0.1, 0.02, 0.01),
          ink: (x, y) =>
            (((x * 40) | 0) + ((y * 40) | 0)) % 2 ? tint(0xb7a47a, 0.95, 3) : tint(0x1d0f0c, 1, 4),
        },
        { field: limb(0.03, 0, -0.15, 0.36, 0, -0.155, 0.075, 0.05), ink: scales(54) },
        // 目のあった場所を流れて固まった蝋。口の一部は引き裂かれて開いている。
        {
          field: join(
            0.03,
            ball(0.12, 0, 0.055, 0.21, 0.175, 0.105),
            limb(0.16, 0.13, 0.03, 0.2, 0.15, -0.16, 0.036, 0.02),
            limb(0.24, -0.1, 0.03, 0.27, -0.115, -0.14, 0.03, 0.017),
            limb(0.05, -0.15, 0.03, 0.05, -0.17, -0.2, 0.036, 0.018),
            limb(0.36, 0.03, 0.02, 0.41, 0.035, -0.12, 0.03, 0.016),
          ),
          ink: (x, y, z) => {
            const socket = Math.hypot(x - 0.2, Math.abs(y) - 0.1, z - 0.07)
            return wax((socket < 0.055 ? 0.55 : 0.92) + (mottle(x, y, z, 14, 6) - 0.5) * 0.3)
          },
        },
        ...[1, -1].map((s) => ({
          field: limb(-0.05, 0.1 * s, 0.1, -0.17, 0.15 * s, 0.21, 0.035, 0.016),
          ink: tint(colors.bone, 0.7, 2),
        })),
      ],
    ),
  )
export const lizardLeg = (low: boolean) =>
  once('lizard/leg/' + low, () =>
    low
      ? sculpt(
          fine,
          [-0.12, -0.14, -0.42],
          [0.22, 0.14, 0.08],
          [
            {
              field: join(
                0.02,
                limb(0, 0, 0, 0, 0, -0.27, 0.06, 0.04),
                slab(0.03, 0, -0.3, 0.05, 0.05, 0.022, 0.016),
                ...[-1.5, -0.5, 0.5, 1.5].map((f) =>
                  limb(0.06, f * 0.028, -0.3, 0.16, f * 0.05, -0.32, 0.018, 0.015),
                ),
                limb(0, 0.05, -0.3, 0.04, 0.1, -0.315, 0.018, 0.015),
              ),
              ink: (x, y, z) =>
                z < -0.2
                  ? tint(0x7d735f, 0.8 + mottle(x, y, z, 26, 2) * 0.4, 2)
                  : scales(55)(z, y, x, 0),
            },
          ],
        )
      : sculpt(
          coarse,
          [-0.16, -0.16, -0.42],
          [0.16, 0.16, 0.14],
          [
            {
              field: limb(0, 0, 0, 0, 0, -0.32, 0.115, 0.065),
              ink: (x, y, z) => scales(56)(z, y, x, 0),
            },
          ],
        ),
  )
export const segment = (key: string, seed: number) =>
  // 長さ1の尾の一節。並べる側で太さと長さを決める。
  once('segment/' + key, () =>
    sculpt(
      1 / 20,
      [-0.65, -0.65, -1.25],
      [0.75, 0.65, 0.25],
      [
        {
          field: limb(0, 0, 0, 0, 0, -1, 0.5, 0.42),
          ink: (x, y, z) => scales(seed)(z * 0.35, y * 0.3, -x * 0.3 - 0.05, 0),
        },
        {
          field: limb(-0.42, 0, -0.35, -0.56, 0, -0.1, 0.12, 0.06),
          ink: tint(colors.bone, 0.55, 2),
        },
      ],
    ),
  )

export const hare = (part: 'body' | 'head' | 'leg') =>
  once('hare/' + part, () => {
    const coat: Ink = (x, y, z) =>
      z < -0.03 ? hide(1.35) : hide(0.8 + mottle(x, y, z, 40, 2) * 0.35)
    if (part === 'body')
      return sculpt(
        1 / 64,
        [-0.2, -0.1, -0.1],
        [0.16, 0.1, 0.12],
        [
          {
            field: join(
              0.05,
              ball(-0.07, 0, 0.005, 0.1, 0.07, 0.078),
              ball(0.07, 0, 0, 0.065, 0.052, 0.058),
            ),
            ink: coat,
          },
          { field: ball(-0.17, 0, 0.035, 0.028, 0.026, 0.028), ink: hide(1.55) },
        ],
      )
    if (part === 'head')
      return sculpt(
        1 / 64,
        [-0.2, -0.08, -0.06],
        [0.12, 0.08, 0.1],
        [
          {
            field: join(
              0.02,
              ball(0, 0, 0, 0.052, 0.038, 0.042),
              ball(0.045, 0, -0.012, 0.03, 0.024, 0.025),
            ),
            ink: coat,
          },
          ...[1, -1].flatMap((s) => [
            {
              field: limb(-0.02, 0.018 * s, 0.03, -0.14, 0.035 * s, 0.075, 0.017, 0.012),
              ink: hide(0.72),
            },
            { field: ball(0.018, 0.035 * s, 0.01, 0.01, 0.01, 0.01), ink: tint(0x120e0c, 1, 7) },
          ]),
        ],
      )
    return sculpt(
      1 / 64,
      [-0.05, -0.04, -0.14],
      [0.09, 0.04, 0.04],
      [
        {
          field: join(
            0.015,
            limb(0, 0, 0, 0, 0, -0.1, 0.03, 0.017),
            limb(0, 0, -0.11, 0.06, 0, -0.115, 0.017, 0.015),
          ),
          ink: coat,
        },
      ],
    )
  })

// ワイバーン。胸骨と背骨が皮を突き上げ、羽膜には穴と裂け目が残る。
export const drakeTrunk = () =>
  once('drake/trunk', () => {
    const body = join(
      0.16,
      ball(0.38, 0, 0, 0.46, 0.36, 0.4),
      limb(0.2, 0, 0.02, -0.75, 0, -0.02, 0.27, 0.16),
      ball(-0.72, 0, -0.03, 0.26, 0.22, 0.21),
    )
    const starved = carved(
      body,
      ball(-0.25, 0.32, -0.1, 0.42, 0.16, 0.2),
      ball(-0.25, -0.32, -0.1, 0.42, 0.16, 0.2),
    )
    return sculpt(
      1 / 24,
      [-1.1, -0.5, -0.55],
      [0.95, 0.5, 0.62],
      [
        { field: starved, ink: ribs(-0.05, 0.68, 0.14, pelt(61, 0.06, 2)) },
        {
          field: swell(starved, 0.025),
          ink: (x, y, z) =>
            Math.abs(z) > 0.2 || mottle(x, y, z, 5, 62) > 0.5 ? scales(63)(x, y, z, 0) : 0,
        },
        {
          field: join(
            0.02,
            limb(0.6, 0, -0.38, 0, 0, -0.3, 0.07, 0.03),
            ...Array.from({ length: 12 }, (_, i) =>
              limb(
                0.6 - i * 0.14,
                0,
                0.3 - i * 0.012,
                0.5 - i * 0.14,
                0,
                0.5 - i * 0.02,
                0.05,
                0.02,
              ),
            ),
          ),
          ink: (x, y, z) => tint(colors.bone, 0.6 + mottle(x, y, z, 14, 6) * 0.4, 2),
        },
      ],
    )
  })
export const drakeHead = () =>
  once('drake/head', () =>
    sculpt(
      1 / 32,
      [-0.45, -0.34, -0.4],
      [0.85, 0.34, 0.45],
      [
        {
          field: join(
            0.06,
            ball(0.02, 0, 0, 0.23, 0.19, 0.17),
            limb(0.12, 0, 0, 0.62, 0, -0.07, 0.15, 0.085),
          ),
          ink: (x, y, z) =>
            x > 0.2 && mottle(x, y, z, 7, 2) > 0.45
              ? tint(colors.bone, 0.7 + mottle(x, y, z, 20, 3) * 0.3, 2)
              : scales(64)(x, y, z, 0),
        },
        ...[1, -1].flatMap((s) => [
          { field: ball(0.17, 0.14 * s, 0.075, 0.05, 0.042, 0.036), ink: tint(0xb98d3c, 1.1, 7) },
          {
            field: join(
              0.02,
              limb(-0.05, 0.12 * s, 0.1, -0.22, 0.2 * s, 0.25, 0.055, 0.035),
              limb(-0.22, 0.2 * s, 0.25, -0.38, 0.17 * s, 0.38, 0.035, 0.018),
            ),
            ink: tint(colors.bone, 0.6, 3),
          },
        ]),
        ...[1, -1].flatMap((s) =>
          [0.26, 0.38, 0.5, 0.6].map((x) => ({
            field: limb(
              x,
              0.085 * s,
              -0.1,
              x + 0.01,
              0.085 * s,
              -0.2 - (x > 0.55 ? 0.05 : 0),
              0.024,
              0.017,
            ),
            ink: tint(0xbfae83, 1, 4),
          })),
        ),
        // 食い残しの布が牙に掛かる。
        {
          field: join(
            0.01,
            limb(0.42, 0.09, -0.17, 0.4, 0.12, -0.36, 0.03, 0.02),
            limb(0.42, 0.09, -0.17, 0.48, 0.1, -0.31, 0.024, 0.018),
          ),
          ink: (x, y, z) => tint(0x6f675a, 0.7 + mottle(x, y, z, 20, 2) * 0.4),
        },
      ],
    ),
  )
export const drakeJaw = () =>
  once('drake/jaw', () =>
    sculpt(
      1 / 32,
      [-0.1, -0.2, -0.14],
      [0.66, 0.2, 0.14],
      [
        {
          field: limb(0, 0, 0, 0.56, 0, -0.01, 0.095, 0.055),
          ink: (x, y, z) => (z > 0.02 ? tint(0x431613, 1, 6) : scales(65)(x, y, z, 0)),
        },
        ...[1, -1].flatMap((s) =>
          [0.24, 0.36, 0.48].map((x) => ({
            field: limb(x, 0.06 * s, 0.03, x, 0.065 * s, 0.11, 0.02, 0.016),
            ink: tint(0xbfae83, 1, 4),
          })),
        ),
      ],
    ),
  )
export const drakeNeck = () =>
  once('drake/neck', () =>
    sculpt(
      1 / 24,
      [-0.3, -0.26, -1.05],
      [0.3, 0.26, 0.2],
      [
        {
          field: limb(0, 0, 0.05, 0, 0, -0.95, 0.21, 0.125),
          ink: (x, y, z) => scales(66)(z, y, -x, 0),
        },
        {
          field: join(
            0.01,
            ...Array.from({ length: 7 }, (_, i) =>
              limb(-0.13, 0, -0.05 - i * 0.13, -0.25 + i * 0.012, 0, 0.0 - i * 0.13, 0.036, 0.02),
            ),
          ),
          ink: tint(colors.bone, 0.6, 2),
        },
      ],
    ),
  )
export const drakeLeg = (low: boolean) =>
  once('drake/leg/' + low, () =>
    low
      ? sculpt(
          1 / 32,
          [-0.26, -0.28, -0.72],
          [0.42, 0.28, 0.12],
          [
            {
              field: join(
                0.02,
                limb(0, 0, 0, 0, 0, -0.52, 0.085, 0.05),
                limb(0, 0, -0.56, -0.18, 0, -0.62, 0.035, 0.02),
                ...[-1, 0, 1].map((f) =>
                  limb(0, f * 0.03, -0.55, 0.23, f * 0.13, -0.6, 0.05, 0.03),
                ),
              ),
              ink: (x, y, z) => scales(67)(z, y, x, 0),
            },
            {
              field: join(
                0,
                ...[-1, 0, 1].map((f) =>
                  limb(0.23, f * 0.13, -0.6, 0.34, f * 0.17, -0.65, 0.028, 0.017),
                ),
              ),
              ink: tint(0x8a7c5e, 1, 5),
            },
          ],
        )
      : sculpt(
          1 / 24,
          [-0.26, -0.24, -0.66],
          [0.26, 0.24, 0.2],
          [
            {
              field: limb(0, 0, 0, 0, 0, -0.52, 0.19, 0.08),
              ink: (x, y, z) => scales(68)(z, y, x, 0),
            },
          ],
        ),
  )
// 翼は骨と膜を一枚で彫る。膜は x が後ろ、y が翼端の向き。穴と裂け目から向こうが見える。
export function wing(part: 'arm' | 'hand' | 'wax') {
  return once('wing/' + part, () => {
    const u = 1 / 24
    if (part === 'wax')
      // 固まった蝋の垂れ幕。縁が溶けたまま止まっている。
      return sculpt(
        1 / 32,
        [-1.15, -0.06, -0.12],
        [0.14, 1.32, 0.12],
        [
          {
            field: slab(-0.45, 0.62, 0, 0.62, 0.66, 0.026),
            ink: (x, y, z) => {
              const run =
                0.95 -
                y * 0.42 -
                Math.abs(Math.sin(y * 11)) * 0.2 -
                mottle(x * 0.3, y, 0, 13, 2) * 0.22
              if (-x > run || x > 0.02) return 0
              if (mottle(x, y, 0, 6, 71) > 0.78) return 0
              return wax(0.62 + mottle(x, y * 2, z, 12, 5) * 0.5)
            },
          },
          {
            field: limb(0, 0, 0, 0, 1.25, 0, 0.06, 0.026),
            ink: (x, y, z) => wax(0.75 + mottle(x, y, z, 16, 3) * 0.4),
          },
        ],
      )
    const arm = part === 'arm'
    const span = arm ? 1.9 : 2.75
    const spars = arm
      ? [limb(0, 0, 0, 0, span, 0, 0.085, 0.055)]
      : [
          limb(0, 0, 0, -0.18, span, 0, 0.05, 0.02),
          limb(0, 0, 0, -1.0, 1.95, 0, 0.042, 0.018),
          limb(0, 0, 0, -1.62, 0.95, 0, 0.042, 0.018),
        ]
    return sculpt(
      u,
      [-1.95, -0.12, -0.12],
      [0.2, span + 0.08, 0.12],
      [
        {
          field: slab(-0.9, span / 2, 0, 0.95, span / 2, 0.022),
          ink: (x, y, z) => {
            const v = y / span
            // 翼端へ細くなる扇形。骨の間で縁がたわむ。
            const edge = arm
              ? 1.55 - 0.12 * Math.sin(v * Math.PI)
              : Math.max(
                  0,
                  1.62 * Math.sqrt(Math.max(0, 1 - v ** 1.7)) - 0.2 * Math.abs(Math.sin(v * 9.4)),
                )
            if (x > 0 || -x > edge) return 0
            const hole = mottle(x, y, 0, 3.6, arm ? 72 : 73)
            if (hole > 0.76) return 0
            // 裂け目は骨に沿って後縁から入る。
            const rip = Math.abs(((v * (arm ? 4 : 5) + 0.13) % 1) - 0.5)
            if (rip < 0.05 * Math.max(0, -x - edge * 0.45) * 2 && -x > edge * 0.45) return 0
            const veins = Math.abs(Math.sin((x * 3 + y * 5) * 2 + mottle(x, y, 0, 6, 3) * 4)) < 0.12
            if (hole > 0.71) return tint(colors.gore, 0.9, 3)
            return veins ? tint(0x4a2a26, 1, 2) : hide(0.62 + mottle(x, y, z, 9, 74) * 0.45, 1)
          },
        },
        {
          field: join(0.01, ...spars),
          ink: (x, y, z) =>
            mottle(x, y, z, 9, 75) > 0.7
              ? tint(colors.bone, 0.7, 2)
              : hide(0.55 + mottle(x, y, z, 20, 76) * 0.4, 2),
        },
      ],
    )
  })
}
