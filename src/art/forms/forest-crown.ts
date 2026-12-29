import { join, within, type Shape } from '../bits.ts'
import { chance } from '../grain.ts'
import { wrap, type Part } from '../part.ts'
import { hit } from '../bake.ts'
import { stuff } from '../shapes.ts'
import { tone } from '../tones.ts'
import { mane } from './hair-ties.ts'
import { cords, curve, tress, type Cord } from './relics.ts'
import type { P } from './timberwork.ts'
import { foliage, type Tuft } from './trees.ts'

const TAU = Math.PI * 2

type Crown = { seed: number; reach: number; tones: readonly number[]; hung: number }
// 髪の幹の上へかぶせる樹冠。原点が幹の先になり、束が枝のように分かれて、葉と房を下げる。
export function hairCrown(o: Crown): Part {
  const q = (i: number, k: number) => chance(i, k, o.seed)
  // 枝は長さと高さを揃えず、片側へ寄せて伸ばす。枝の間は空け、幹の分かれ目を見せる。
  const n = 7,
    lean = q(0, 50) * TAU
  const ends = Array.from({ length: n }, (_, i): P => {
    const a = (i / n) * TAU + q(i, 1) * 0.9 + o.seed,
      far = 0.78 + 0.34 * Math.cos(a - lean),
      l = o.reach * far * (0.62 + 0.55 * q(i, 2))
    return [Math.cos(a) * l, Math.sin(a) * l, 0.2 + (2.9 * ((i * 3) % n)) / n + 0.6 * q(i, 3)]
  })
  const boughs: Cord[] = [...ends, [0.4, -0.3, 3.5] as P].flatMap((e, i) =>
    Array.from({ length: 4 }, (_, j): Cord => {
      const w = (k: number) => (q(i * 9 + j, k) - 0.5) * 0.5,
        // 束の先は、葉の塊の中で指のように開く。
        a = j * 1.6 + q(i, 21) * 6,
        open = j ? 0.75 : 0.2
      return {
        path: curve([
          [w(4) * 0.8, w(5) * 0.8, -1.9],
          [e[0] * 0.16 + w(4), e[1] * 0.16 + w(5), -0.5],
          [e[0] * 0.55 + w(6), e[1] * 0.55 + w(7), e[2] * 0.55 + 0.1],
          [e[0] + Math.cos(a) * open, e[1] + Math.sin(a) * open, e[2] + 0.2],
        ]),
        r: 0.24,
        end: 0.05,
        stuff: stuff.hair,
        s: q(i, 10 + j),
      }
    }),
  )
  const leaves: Tuft[] = [...ends, [0.4, -0.3, 3.5] as P].flatMap((e, i) => {
    const hue = o.tones[Math.floor(q(i, 20) * o.tones.length)]!,
      big = 0.72 + 0.5 * q(i, 25)
    return Array.from({ length: 6 }, (_, j): Tuft => {
      const a = j * 2.2 + q(i, 21) * 6,
        off = j ? (0.75 + 0.75 * q(i * 9 + j, 22)) * big : 0,
        r = (j ? 0.34 + 0.34 * q(i * 9 + j, 23) : 0.86) * big
      return {
        x: e[0] + Math.cos(a) * off,
        y: e[1] + Math.sin(a) * off,
        z: e[2] + 0.2 + (j ? 1.1 * (q(i * 9 + j, 24) - 0.55) : 0.3),
        r,
        h: r * (0.5 + 0.25 * q(i * 9 + j, 26)),
        tone: hue,
      }
    })
  })
  // 葉の下から、先のほどけた房が垂れる。
  const hung = Array.from({ length: o.hung }, (_, i) => {
    const e = ends[i % n]!,
      t = 0.55 + 0.45 * q(i, 30)
    return mane({
      x: e[0] * t,
      y: e[1] * t,
      z0: -1.2 - 2.2 * q(i, 31),
      z1: 0.9 + e[2] * 0.5,
      r: 0.13 + 0.07 * q(i, 32),
      seed: i + o.seed,
      count: 6,
    })
  })
  const wide = o.reach * 1.35 + 1.9
  return {
    // 枝ごと、梢ほど大きくしなる。
    limber: { from: -1, give: 0.03 },
    lo: [-wide, -wide, -3.4],
    hi: [wide, wide, 5.4],
    form: wrap(join(cords(boughs, 0.06), ...hung)),
    growth: { moss: 0.1, seed: o.seed },
    slack: 0.2,
    // 日の届かない森なので、葉の面を一段暗くする。
    detail: foliage(leaves, o.seed, { thick: 0.56, under: tone.ivy, light: -0.19 }),
  }
}
// 森の真ん中の主役。家がまるごと入る太さの束が根のように分かれて地面へ入る。
export function greatTrunk(): Part {
  const r = 1.9,
    tall = 15,
    core = tress({ r, tall, seed: 10, locks: 15 })
  const roots: Cord[] = Array.from({ length: 13 }, (_, i) => {
    const q = (k: number) => chance(i, k, 41),
      a = (i / 13) * TAU + 0.3 * q(1),
      far = 3.1 + 1.6 * q(2),
      at = (l: number, z: number, t = 0): P => [Math.cos(a + t) * l, Math.sin(a + t) * l, z]
    return {
      path: curve([
        at(r * 0.75, 3.6 + 2 * q(3)),
        at(r * 1.1, 1.7),
        at(far * 0.62, 0.5 + 0.3 * q(4), 0.12),
        at(far * 0.85, 0.12, 0.3 * (q(5) - 0.3)),
        at(far, -0.5, 0.5 * (q(5) - 0.3)),
      ]),
      r: 0.4 + 0.12 * q(6),
      end: 0.16,
      stuff: stuff.hair,
      s: q(7),
    }
  })
  const base: Shape = within([-5, -5, -0.7], [5, 5, 6], cords(roots, 0.12))
  return {
    lo: [-5, -5, -0.6],
    hi: [5, 5, tall],
    form: wrap(join(core, base)),
    growth: { moss: 0.3, seed: 10 },
    slack: 0.25,
    solids: [0, Math.PI / 4].flatMap((turn) => [
      { x: 0, y: 0, w: r * 2, d: r * 2, z0: -0.6, z1: tall, turn, look: true, stuff: 'soft' },
      { x: 0, y: 0, w: r * 2.9, d: r * 2.9, z0: -0.6, z1: 0.8, turn, look: false, stuff: 'soft' },
    ]),
  }
}
// 根元から密に伸びた髪の垣。幅 4 m。人は通れず、道の脇と広場の縁をふさぐ。
export function hairThicket(seed: number, tones: readonly number[]): Part {
  const q = (i: number, k: number) => chance(i, k, seed)
  const stems: Cord[] = Array.from({ length: 26 }, (_, i): Cord => {
    const x = -2 + (4 * (i + q(i, 1))) / 26,
      y = (q(i, 2) - 0.5) * 0.9,
      tall = 2.1 + 1.7 * q(i, 3),
      lean = (q(i, 4) - 0.5) * 1.5
    return {
      path: curve([
        [x, y, -0.3],
        [x + 0.12 * Math.sin(i), y * 1.1, tall * 0.35],
        [x + lean * 0.5, y * 0.9 + 0.14 * Math.cos(i * 2), tall * 0.72],
        [x + lean, y + (q(i, 5) - 0.5) * 0.6, tall],
      ]),
      r: 0.12 + 0.1 * q(i, 6),
      end: 0.04,
      stuff: stuff.hair,
      s: q(i, 7),
    }
  })
  const leaves = Array.from({ length: 11 }, (_, i): Tuft => {
    const r = 0.42 + 0.34 * q(i, 11),
      high = i < 7
    return {
      x: -1.9 + 3.8 * (high ? i / 6 : (i - 7) / 3) + 0.4 * (q(i, 12) - 0.5),
      y: (q(i, 13) - 0.5) * 1.1 + (high ? 0 : 0.35),
      z: high ? 2.4 + 1.1 * q(i, 14) : 0.4 + 0.35 * q(i, 14),
      r,
      h: r * 0.7,
      tone: tones[Math.floor(q(i, 15) * tones.length)]!,
    }
  })
  return {
    limber: { from: 0.4, give: 0.045 },
    lo: [-2.8, -1.4, -0.4],
    hi: [2.8, 1.5, 4.3],
    form: wrap(cords(stems, 0.05)),
    growth: { moss: 0.3, seed },
    slack: 0.15,
    detail: foliage(leaves, seed, { thick: 0.55, under: tone.ivy, light: -0.1 }),
    solids: [{ x: 0, y: 0, w: 4, d: 0.9, z0: -0.6, z1: 3.2, stuff: 'soft', look: true }],
  }
}
// 吊り縄の束の先を、葉のまばらな枝へ分ける。切り口が空へ向いて見えないようにする。
export function leafy(part: Part, tops: readonly P[], seed: number): Part {
  const twigs = tops.flatMap(([x, y, z], i) =>
    Array.from({ length: 6 }, (_, j) => {
      const q = (k: number) => chance(i * 11 + j, k, seed),
        lean = chance(i, 9, seed) * TAU,
        a = lean + (j - 2.5) * 0.78 + q(1) * 0.6,
        off = (1.7 - 0.36 * Math.abs(j - 2.5)) * (0.65 + 0.5 * q(2)),
        up = 0.95 - 1.2 * q(3)
      return { x, y, z, i, j, q, tip: [x + Math.cos(a) * off, y + Math.sin(a) * off, z + up] as P }
    }),
  )
  const boughs = twigs.map(({ x, y, z, tip, q }): Cord => ({
    path: curve([
      [x, y, z - 1.3],
      [x + (tip[0] - x) * 0.2, y + (tip[1] - y) * 0.2, z - 0.2],
      [x + (tip[0] - x) * 0.65, y + (tip[1] - y) * 0.65, z + 0.35 + 0.3 * q(7)],
      tip,
    ]),
    r: 0.13,
    end: 0.03,
    stuff: stuff.hair,
    s: q(8),
  }))
  // 葉は半分ほどの枝にだけ残す。
  const leaves = twigs
    .filter(({ q }) => q(10) > 0.36)
    .flatMap(({ i, j, tip }) =>
      Array.from({ length: 3 }, (_, m): Tuft => {
        const q = (k: number) => chance(i * 31 + j * 5 + m, k, seed + 3),
          r = (m ? 0.16 : 0.3) + 0.16 * q(1)
        return {
          x: tip[0] + (m ? (q(2) - 0.5) * 0.9 : 0),
          y: tip[1] + (m ? (q(3) - 0.5) * 0.9 : 0),
          z: tip[2] + (m ? -0.35 * q(4) : 0.08),
          r,
          h: r * (0.5 + 0.35 * q(5)),
          tone: chance(i, j, seed + 8) > 0.86 ? tone.russet : tone.ivy,
        }
      }),
    )
  const wide = (k: 0 | 1, f: typeof Math.min, by: number) => f(...tops.map((t) => t[k])) + by
  const spread = wrap(cords(boughs, 0.05))
  const paint = foliage(leaves, seed, { thick: 0.52, under: tone.ivy, light: -0.17 })
  return {
    ...part,
    limber: { from: Math.min(...tops.map(([, , z]) => z)) - 0.6, give: 0.035 },
    form: (x, y, z) => {
      part.form(x, y, z)
      const old = { ...hit }
      spread(x, y, z)
      if (hit.d >= old.d) Object.assign(hit, old)
    },
    lo: [
      Math.min(part.lo[0], wide(0, Math.min, -2.1)),
      Math.min(part.lo[1], wide(1, Math.min, -2.1)),
      part.lo[2],
    ],
    hi: [
      Math.max(part.hi[0], wide(0, Math.max, 2.1)),
      Math.max(part.hi[1], wide(1, Math.max, 2.1)),
      Math.max(part.hi[2], ...tops.map((t) => t[2] + 1.4)),
    ],
    detail: (set) => {
      part.detail?.(set)
      paint(set)
    },
  }
}
