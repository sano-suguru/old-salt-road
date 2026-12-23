import design from '../../data/design.json' with { type: 'json' }
import { colors, grain, tint } from './anatomy'
import {
  ball,
  carved,
  join,
  lathe,
  limb,
  mottle,
  sculpt,
  slab,
  turned,
  within,
  type Field,
  type Ink,
  type Layer,
} from './sculpt'
import type { Volume } from './volume'

// 握りを原点、穂先を +x、刃の返りを +y、上を +z とした手持ちの道具。
const ash = 0x5d452e
const shaft: Ink = (x, y, z) =>
  tint(ash, 0.75 + mottle(x * 0.25, y, z, 60, 3) * 0.55 - (Math.abs(x) < 0.09 ? 0.2 : 0), 1)
const steel: Ink = (x, y, z) =>
  tint(
    mottle(x, y, z, 18, 7) > 0.72 ? 0x5a3a28 : colors.steel,
    0.85 + mottle(x, y, z, 40, 2) * 0.35,
    6,
  )
const edge: Ink = (x, y, z) => tint(0xa4a6a6, 0.85 + mottle(x, y, z, 30, 2) * 0.3, 7)
const hide: Ink = (x) => tint(0x35251b, Math.floor(x * 44 + 40) % 2 ? 1.1 : 0.75, 1)
const iron: Ink = (x, y, z) => tint(colors.iron, 0.8 + mottle(x, y, z, 22, 5) * 0.4, 5)
const brass = tint(0x7d6638, 1, 6)
const cord = tint(0x8c8064, 1)

const rod = (a: number, b: number, r: number, r2 = r): Field => limb(a, 0, 0, b, 0, 0, r, r2)
function blade(from: number, to: number, width: number, thick = 0.012): Field {
  return (x, y, z) => {
    const t = Math.max(0, Math.min(1, (x - from) / (to - from)))
    const w = width * (t > 0.88 ? 1 - (t - 0.88) / 0.14 : 1 - t * 0.2)
    return Math.max(Math.abs(y) - w, Math.abs(z) - thick, from - x, x - to)
  }
}

const thrusting = new Set(['spear', 'bill', 'javelin'])
export function span(key: string) {
  const spec = design.weapons.find((w) => w.id === key)
  const length = key === 'javelin' ? 1.48 : spec?.phasesS ? spec.rangeM : 1.3
  return Math.max(0.36, length - (thrusting.has(key) ? 0.56 : 0.49))
}

function forge(key: string): Volume {
  const n = span(key)
  const lo: [number, number, number] = [-0.7, -0.45, -0.45],
    hi: [number, number, number] = [n + 0.3, 0.45, 0.45]
  const layers: Layer[] = []
  const add = (field: Field, ink: Ink | number) => layers.push({ field, ink })
  switch (key) {
    case 'knife':
    case 'sword':
    case 'greatsword': {
      const big = key === 'greatsword',
        small = key === 'knife'
      const hilt = big ? 0.2 : small ? 0.05 : 0.075
      add(rod(-(big ? 0.24 : small ? 0.06 : 0.11), hilt, 0.016), hide)
      add(
        ball(-(big ? 0.26 : small ? 0.07 : 0.13), 0, 0, small ? 0.018 : 0.028),
        small ? hide : steel,
      )
      if (!small) add(slab(hilt, 0, 0, 0.014, big ? 0.17 : 0.105, 0.016, 0.008), iron)
      const w = big ? 0.036 : small ? 0.017 : 0.027
      add(blade(hilt, n, w), edge)
      add(blade(hilt, n - (small ? 0.05 : 0.14), w * 0.45, 0.016), steel)
      break
    }
    case 'spear':
    case 'javelin':
      add(rod(key === 'javelin' ? -0.55 : -0.62, n - 0.16, 0.0165), shaft)
      add(rod(n - 0.24, n - 0.12, 0.024, 0.019), iron)
      add((x, y, z) => {
        const t = (x - n + 0.17) / 0.17
        return Math.max(
          -t,
          t - 1,
          Math.abs(y) - 0.038 * Math.sin(Math.min(1, t + 0.22) * 3.1),
          Math.abs(z) - 0.012,
        )
      }, edge)
      break
    case 'bill':
      add(rod(-0.66, n - 0.2, 0.0185), shaft)
      add(rod(n - 0.36, n - 0.18, 0.027), iron)
      add(blade(n - 0.24, n, 0.022), edge)
      add(limb(n - 0.2, 0.02, 0, n - 0.12, 0.13, 0, 0.018, 0.012), steel)
      add(limb(n - 0.12, 0.13, 0, n - 0.2, 0.17, 0, 0.012, 0.008), edge)
      add(limb(n - 0.22, -0.02, 0, n - 0.22, -0.09, 0, 0.016, 0.009), steel)
      break
    case 'axe':
    case 'hatchet':
    case 'poleaxe': {
      const long = key === 'poleaxe'
      const at = n - 0.07
      add(rod(long ? -0.6 : -0.14, n, long ? 0.02 : 0.0175, 0.0165), shaft)
      add(slab(at, 0, 0, 0.034, 0.034, 0.026, 0.01), iron)
      const bit = long ? 0.2 : 0.13
      const fan: Field = (x, y, z) => {
        const t = y / bit
        return Math.max(
          -t,
          t - 1,
          Math.abs(x - at) - 0.03 - 0.075 * t * t,
          Math.abs(z) - 0.019 + 0.01 * t,
        )
      }
      add(fan, steel)
      add(
        within(fan, (_x, y) => bit * 0.8 - y),
        edge,
      )
      if (long) {
        add(rod(n, n + 0.15, 0.015, 0.005), edge)
        add(limb(at, -0.03, 0, at - 0.02, -0.11, 0, 0.018, 0.008), steel)
      } else add(slab(at, -0.045, 0, 0.024, 0.02, 0.022), iron)
      break
    }
    case 'mace':
      add(rod(-0.2, n - 0.06, 0.018), iron)
      add(rod(-0.19, 0.09, 0.0225), hide)
      add(ball(n - 0.06, 0, 0, 0.055), iron)
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3
        const c = Math.cos(a),
          s = Math.sin(a)
        add((x, y, z) => {
          const r = y * c + z * s,
            q = Math.abs(-y * s + z * c)
          const t = Math.abs(x - n + 0.06) / 0.085
          return Math.max(-r, r - 0.095 * (1.1 - t * 0.7), q - 0.011, t - 1)
        }, edge)
      }
      break
    case 'hammer':
    case 'mallet':
    case 'crudeMallet':
    case 'sledge': {
      const big = key === 'sledge',
        wood = key === 'crudeMallet'
      add(rod(big ? -0.42 : -0.14, n, 0.018), shaft)
      add(
        slab(n - 0.05, 0, 0, big ? 0.055 : 0.038, big ? 0.125 : 0.085, big ? 0.055 : 0.036, 0.012),
        wood ? shaft : iron,
      )
      if (key === 'hammer') add(limb(n - 0.05, -0.06, 0, n - 0.07, -0.15, 0, 0.022, 0.006), edge)
      break
    }
    case 'club':
      add(join(0.03, rod(-0.16, n * 0.55, 0.019, 0.03), rod(n * 0.5, n, 0.034, 0.044)), shaft)
      for (let i = 0; i < 7; i++) {
        const a = i * 2.4,
          x = n - 0.05 - i * 0.045
        add(
          limb(
            x,
            Math.cos(a) * 0.03,
            Math.sin(a) * 0.03,
            x,
            Math.cos(a) * 0.068,
            Math.sin(a) * 0.068,
            0.009,
            0.006,
          ),
          edge,
        )
      }
      break
    case 'staff':
      add(turned(rod(-0.55, n, 0.019, 0.022), [0, 0, 0], 0, 0, 0.012), shaft)
      add(rod(-0.58, -0.5, 0.0235), iron)
      add(ball(n, 0, 0, 0.035, 0.032, 0.03), shaft)
      break
    case 'bow':
    case 'longbow': {
      // 弓は握りから上下へ反る。弦は引きの深さに合わせて別に渡す。
      const r = key === 'bow' ? 0.56 : 0.82
      add(
        (x, y, z) => {
          const t = Math.abs(z) / r
          const at = 0.02 - 0.2 * t * t + (t > 0.9 ? (t - 0.9) * 0.4 : 0)
          return Math.max(t - 1, Math.hypot(x - at, y) - 0.0205 + 0.009 * t)
        },
        (x, y, z) => (Math.abs(z) < 0.07 ? hide(z, 0, 0, 0) : shaft(z, y, x, 0)),
      )
      return sculpt(grain, [-0.3, -0.05, -0.9], [0.1, 0.05, 0.9], layers)
    }
    case 'crossbow':
      add(slab(0.16, 0, -0.01, 0.44, 0.026, 0.034, 0.012), shaft)
      add(slab(0.25, 0, 0.025, 0.34, 0.011, 0.012), brass)
      add((x, y, z) => {
        const t = Math.abs(y) / 0.42
        return Math.max(t - 1, Math.hypot(x - 0.56 + 0.2 * t * t, z - 0.01) - 0.022 + 0.009 * t)
      }, steel)
      add(limb(0.59, 0, -0.01, 0.68, 0, -0.01, 0.034, 0.03), iron)
      add(limb(0.0, 0, -0.03, 0.08, 0, -0.1, 0.012), iron)
      break
    case 'sling':
      add(ball(0.5, 0, 0, 0.05, 0.035, 0.02), hide)
      add(limb(0, 0.012, 0, 0.47, 0.03, 0, 0.008), cord)
      add(limb(0, -0.012, 0, 0.47, -0.03, 0, 0.008), cord)
      break
    default:
      add(rod(-0.14, n * 0.75, 0.0185), shaft)
  }
  return sculpt(grain, lo, hi, layers)
}
const made = new Map<string, Volume>()
export function weapon(id: string) {
  const key = id === 'crudeKnife' ? 'knife' : id === 'crudeStaff' ? 'staff' : id
  let v = made.get(key)
  if (!v) made.set(key, (v = forge(key)))
  return v
}

function once(key: string, make: () => Volume) {
  let v = made.get(key)
  if (!v) made.set(key, (v = make()))
  return v
}
export const string = () =>
  once('string', () =>
    sculpt(
      grain,
      [0, -grain / 2, -grain / 2],
      [1, grain / 2, grain / 2],
      [{ field: rod(0, 1, 0.0106), ink: cord }],
    ),
  )
export const arrow = () =>
  once('arrow', () =>
    sculpt(
      grain,
      [-0.02, -1.5 * grain, -1.5 * grain],
      [0.8, 1.5 * grain, 1.5 * grain],
      [
        { field: rod(0, 0.74, 0.0107), ink: shaft },
        { field: rod(0.7, 0.78, 0.02, 0.008), ink: edge },
        { field: slab(0.05, 0, 0, 0.06, 0.03, 0.0104), ink: tint(0x8f8873, 1) },
        { field: slab(0.05, 0, 0, 0.06, 0.0104, 0.03), ink: tint(0x8f8873, 1) },
      ],
    ),
  )

// 盾は握りを原点、表を +x に向ける。
export function shieldModel(large: boolean, broken: boolean) {
  return once('shield' + large + broken, () => {
    const r = large ? 0.36 : 0.22
    const dome: Field = (x, y, z) => {
      const q = Math.hypot(y, z)
      return Math.max(q - r, Math.abs(x - 0.06 + q * q * 0.35) - 0.019)
    }
    return sculpt(
      grain,
      [-0.1, -0.4, -0.4],
      [0.16, 0.4, 0.4],
      [
        {
          field: broken ? carved(dome, limb(0, 0.1, 0.4, 0, 0.32, 0.05, 0.11)) : dome,
          ink: (x, y, z) => {
            const q = Math.hypot(y, z)
            if (q > r - 0.03) return iron(x, y, z, 0)
            const board = Math.floor((y + 1) * 13)
            const groove = (y + 1) * 13 - board < 0.16
            const cross = large && (Math.abs(y) < 0.03 || Math.abs(z - 0.05) < 0.03)
            return tint(
              cross ? 0x7a7260 : large ? 0x4a2f26 : 0x46382a,
              (groove ? 0.55 : 0.9) + mottle(x, y, z, 15, board) * 0.35,
              1,
            )
          },
        },
        { field: ball(0.06, 0, 0, 0.07, 0.075, 0.075), ink: steel },
        { field: limb(-0.03, 0, -0.08, -0.03, 0, 0.08, 0.012), ink: hide },
      ],
    )
  })
}

// 松明は握りから上へ。燃えさしは布が灰になる。
export function torchModel(state: 'fresh' | 'lit' | 'spent') {
  return once('torch' + state, () =>
    sculpt(
      grain,
      [-0.08, -0.08, -0.25],
      [0.08, 0.08, 0.5],
      [
        { field: limb(0, 0, -0.22, 0, 0, 0.32, 0.017, 0.021), ink: (x, y, z) => shaft(z, y, x, 0) },
        {
          field: limb(0, 0, 0.27, 0, 0, 0.4, 0.043, 0.037),
          ink: (x, y, z) =>
            state === 'spent'
              ? tint(mottle(x, y, z, 30, 2) > 0.5 ? 0x6b675f : 0x17130f, 1)
              : state === 'lit'
                ? tint(mottle(x, y, z, 26, 2) > 0.52 ? 0x9a4418 : 0x1d1410, 1)
                : tint(0x7c6c48, Math.floor(z * 60 + Math.atan2(y, x)) % 2 ? 1 : 0.65),
        },
      ],
    ),
  )
}

export function packModel(big: boolean) {
  return once('pack' + big, () =>
    sculpt(
      grain,
      [-0.3, -0.25, -0.05],
      [0.05, 0.25, 0.52],
      [
        {
          field: big
            ? join(
                0.04,
                slab(-0.12, 0, 0.2, 0.1, 0.16, 0.19, 0.07),
                slab(-0.2, 0, 0.13, 0.06, 0.11, 0.1, 0.05),
              )
            : slab(-0.075, 0, 0.12, 0.06, 0.12, 0.12, 0.05),
          ink: (x, y, z) => tint(0x4c3d2a, 0.75 + mottle(x, y, z, 14, 1) * 0.5),
        },
        ...(big
          ? [
              {
                field: limb(-0.12, -0.2, 0.43, -0.12, 0.2, 0.43, 0.052),
                ink: ((x, y, z) => tint(0x5c5647, 0.75 + mottle(x, y, z, 20, 2) * 0.4)) as Ink,
              },
              { field: slab(-0.12, 0.1, 0.43, 0.058, 0.013, 0.058), ink: hide },
              { field: slab(-0.12, -0.1, 0.43, 0.058, 0.013, 0.058), ink: hide },
            ]
          : []),
        { field: slab(-0.12, 0, big ? 0.32 : 0.2, 0.11, 0.018, 0.09), ink: hide },
      ],
    ),
  )
}
export const quiverModel = () =>
  once('quiver', () =>
    sculpt(
      grain,
      [-0.08, -0.08, -0.3],
      [0.08, 0.08, 0.42],
      [
        { field: limb(0, 0, -0.26, 0, 0, 0.22, 0.045, 0.052), ink: (x, y, z) => hide(z, y, x, 0) },
        ...[-0.028, 0.002, 0.03].map((v, i) => ({
          field: limb(0.012 * (i - 1), v, 0.1, 0.012 * (i - 1), v * 1.4, 0.36 - i * 0.03, 0.0108),
          ink: ((_x, _y, z) => (z > 0.26 ? tint(0x8f8873, 0.95) : tint(ash, 1))) as Ink,
        })),
      ],
    ),
  )

// 施療院が患者の手首に巻いた番号の布。三本の縫い取りを数の代わりにする。
export const wristband = () =>
  once('band', () =>
    sculpt(
      grain,
      [-0.09, -0.09, -0.02],
      [0.09, 0.09, 0.14],
      [
        {
          field: carved(
            lathe([
              [0, 0.058, 0.056],
              [0.055, 0.064, 0.062],
              [0.11, 0.06, 0.058],
            ]),
            limb(0, 0, -0.05, 0, 0, 0.17, 0.034),
          ),
          ink: (x, y, z) => {
            const turn = Math.atan2(y, x) / 0.52
            const stitch = z > 0.028 && z < 0.09 && Math.abs(turn) < 1.8
            if (stitch && Math.abs(turn - Math.round(turn)) < 0.24) return tint(0x5b2a1f, 1)
            if (z < 0.016) return tint(0x4d5b54, 0.9)
            return tint(0xaaa28d, 0.7 + mottle(x, y, z, 26, 7) * 0.4)
          },
        },
        // 結び残した端が手の甲へ垂れる。
        {
          field: limb(0.055, -0.02, 0.02, 0.066, -0.03, -0.014, 0.018),
          ink: tint(0x8d866f, 0.95),
        },
      ],
    ),
  )
// 籠の縁から垂れる、番号の付いた腕。肩の側を原点にする。
export const limpArm = () =>
  once('limp', () =>
    sculpt(
      grain,
      [-0.08, -0.08, -0.66],
      [0.08, 0.08, 0.06],
      [
        {
          field: join(
            0.02,
            limb(0, 0, 0, 0, 0.01, -0.24, 0.044, 0.034),
            limb(0, 0.01, -0.24, 0.02, 0, -0.47, 0.034, 0.023),
          ),
          ink: (x, y, z) =>
            tint(
              mottle(x, y, z, 14, 5) > 0.72 ? 0x55464a : 0x827763,
              0.7 + mottle(x, y, z, 30, 2) * 0.45,
            ),
        },
        {
          field: join(
            0.012,
            ball(0.022, 0, -0.5, 0.03, 0.022, 0.04),
            limb(0.032, 0.012, -0.52, 0.045, 0.016, -0.6, 0.0149),
            limb(0.02, -0.012, -0.52, 0.03, -0.018, -0.61, 0.0149),
          ),
          ink: (x, y, z) => tint(0x6e6354, 0.75 + mottle(x, y, z, 30, 4) * 0.4),
        },
      ],
    ),
  )

// 遺体を炉へ引き寄せる長い鉤。穂先は +x、鉤の口は -z。
export const furnaceHook = () =>
  once('hook', () =>
    sculpt(
      grain,
      [-0.24, -0.06, -0.24],
      [1.26, 0.06, 0.08],
      [
        {
          field: limb(-0.22, 0, 0, 0.94, 0, 0, 0.0235, 0.019),
          ink: (x, y, z) => tint(ash, 0.6 + mottle(x * 0.3, y, z, 40, 9) * 0.5),
        },
        {
          field: join(
            0.012,
            limb(0.88, 0, 0, 1.18, 0, 0.012, 0.028, 0.019),
            limb(1.18, 0, 0.012, 1.225, 0, -0.07, 0.019, 0.018),
            limb(1.225, 0, -0.07, 1.16, 0, -0.17, 0.018, 0.016),
            limb(1.16, 0, -0.17, 1.06, 0, -0.17, 0.016, 0.0149),
          ),
          ink: (x, y, z) => tint(mottle(x, y, z, 20, 3) > 0.6 ? 0x5a3527 : 0x45423f, 1, 2),
        },
        // 溶けた脂がこびりついて垂れる。
        {
          field: join(
            0.02,
            ball(1.0, 0, -0.012, 0.075, 0.032, 0.03),
            limb(1.03, 0.008, -0.02, 1.03, 0.008, -0.1, 0.017, 0.0149),
          ),
          ink: (x, y, z) => tint(0xa08d63, 0.75 + mottle(x, y, z, 22, 5) * 0.35, 3),
        },
      ],
    ),
  )
