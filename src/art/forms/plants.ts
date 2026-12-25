import { bearing } from '../bake.ts'
import { chance, cloud, fract, grain, step } from '../grain.ts'
import { egg, melt, put, rod, stuff } from '../shapes.ts'
import { tone } from '../tones.ts'
import {
  dice,
  foliage,
  limb,
  shade,
  stroke,
  wood,
  type Bounds,
  type Limb,
  type Paintbrush,
  type Plant,
  type Tuft,
} from './trees.ts'

type P = readonly [number, number, number]
type Form = Plant['form']
const TAU = Math.PI * 2
const c = 0.042
const none: Form = () => put(1, stuff.earth)
const bed = (lo: Bounds, hi: Bounds, detail: Plant['detail'], form: Form = none): Plant => ({
  lo,
  hi,
  form,
  detail,
})
const patch = (r: number, h: number, detail: Plant['detail'], form?: Form) =>
  bed([-r, -r, -0.25], [r, r, h], detail, form)

// 根元から先へ反る1枚の葉。wide は太い部分の割合。
type Blade = {
  x: number
  y: number
  turn: number
  tall: number
  lean: number
  band: number
  light: number
  wide?: number
  from?: number
}
function blade(set: Paintbrush, b: Blade) {
  const { x, y, turn, tall, lean, band, light, wide = 0.45, from = -0.15 } = b
  const u = Math.cos(turn),
    v = Math.sin(turn),
    n = Math.ceil((tall + lean) / 0.034),
    // 葉は扇のように広がるので、向きは外と上の間に取る。
    way = bearing(u * 0.45, v * 0.45, 0.8)
  for (let i = 0; i <= n; i++) {
    const t = i / n,
      out = lean * t * t,
      z = from + (tall - from) * (t - 0.28 * (lean / Math.max(tall, 0.1)) * t * t * t),
      ink = shade(band, 0.1 + (light - 0.1) * Math.sqrt(t))
    set(x + u * out, y + v * out, z, ink, way)
    if (t < wide) set(x + u * out - v * c, y + v * out + u * c, z, ink, way)
  }
}
// 草むら。株ごとに寄せて生やし、株の間に暗い隙間を残す。
type Sward = {
  r: number
  tall: number
  clumps: number
  blades: number
  bands: readonly number[]
  seeds?: number
  light?: number
  spread?: number
}
export function sward(seed: number, o: Sward): Plant {
  const pad = o.r + o.tall * 0.35
  return patch(pad, o.tall * 1.15, (set) => {
    const r = dice(seed)
    for (let k = 0; k < o.clumps; k++) {
      const a = k * 2.4 + r(-0.3, 0.3),
        e = o.r * Math.sqrt((k + 0.5) / o.clumps) * 0.92,
        x = Math.cos(a) * e,
        y = Math.sin(a) * e,
        size = (1.05 - 0.35 * (e / o.r) ** 2) * r(0.72, 1.05),
        band = o.bands[Math.floor(r() * o.bands.length)]!
      for (let i = 0; i < o.blades; i++) {
        const turn = r() * TAU,
          tall = o.tall * size * r(0.55, 1),
          lean = (o.spread ?? 0.34) * tall * r(0.2, 1.3),
          base = r(0, 0.09),
          light = (o.light ?? 0.62) * r(0.72, 1.12)
        const b = {
          x: x + Math.cos(turn) * base,
          y: y + Math.sin(turn) * base,
          turn,
          tall,
          lean,
          band,
          light,
        }
        blade(set, b)
        if (o.seeds && r() < o.seeds) {
          const px = b.x + Math.cos(turn) * lean,
            py = b.y + Math.sin(turn) * lean,
            pz = tall * (1 - 0.28 * (lean / tall))
          for (let q = 0; q < 5; q++)
            set(
              px + Math.cos(turn) * q * 0.02,
              py + Math.sin(turn) * q * 0.02,
              pz + 0.02 + q * 0.036,
              shade(tone.hay, 0.5 + q * 0.06),
              bearing(0, 0.3, 0.9),
            )
        }
      }
    }
  })
}
// 葦。茎は真っすぐで、先に穂が一方向へなびく。bent は折れた茎の割合。
export function reeds(seed: number, bent: number, count: number): Plant {
  return patch(1.15, 2.15, (set) => {
    const r = dice(seed),
      wind = 0.7
    for (let i = 0; i < count; i++) {
      const a = i * 2.4,
        e = 0.72 * Math.sqrt((i + 0.5) / count) * r(0.8, 1.1),
        x = Math.cos(a) * e,
        y = Math.sin(a) * e,
        tall = r(1.15, 1.72),
        band = r() < 0.62 ? tone.hay : tone.moss,
        light = r(0.4, 0.68),
        way = bearing(Math.cos(a) * 0.4, Math.sin(a) * 0.4, 0.6)
      const lean = r(0.02, 0.16),
        broken = r() < bent,
        knee = broken ? r(0.4, 0.8) : 1
      const at = (t: number): P => [
        x + Math.cos(wind) * lean * t * t,
        y + Math.sin(wind) * lean * t * t,
        tall * t,
      ]
      stroke(set, [x, y, -0.2], at(knee * 0.5), (t) => shade(band, 0.1 + light * 0.6 * t), way)
      stroke(set, at(knee * 0.5), at(knee), (t) => shade(band, light * (0.7 + 0.3 * t)), way)
      const tip = at(knee)
      if (broken) {
        const fall = r() * TAU,
          l = tall * (1 - knee)
        stroke(
          set,
          tip,
          [tip[0] + Math.cos(fall) * l * 0.8, tip[1] + Math.sin(fall) * l * 0.8, tip[2] - l * 0.5],
          () => shade(tone.hay, light),
          way,
        )
      } else
        for (let q = 0; q < 10; q++) {
          const t = q / 9,
            w = Math.sin(Math.PI * (0.12 + 0.8 * t)) * 0.034
          for (const side of [-1, 0, 1])
            set(
              tip[0] + Math.cos(wind) * t * 0.2 + side * w,
              tip[1] + Math.sin(wind) * t * 0.2,
              tip[2] + t * 0.3 - Math.abs(side) * 0.03,
              shade(tone.hay, 0.34 + 0.3 * t + r(-0.1, 0.06)),
              way,
            )
        }
      for (let q = 0; q < 2; q++) {
        const z = tall * knee * r(0.25, 0.75),
          turn = r() * TAU
        blade(set, {
          x,
          y,
          turn,
          tall: z + r(0.2, 0.42),
          lean: r(0.2, 0.4),
          band: tone.moss,
          light: light + 0.04,
          from: z,
          wide: 0.6,
        })
      }
    }
  })
}
// 蒲。長い葉の間に、茶色い太い穂が立つ。
export function cattail(seed: number): Plant {
  return patch(0.85, 1.85, (set) => {
    const r = dice(seed)
    for (let i = 0; i < 46; i++) {
      const a = r() * TAU,
        e = r(0.05, 0.5)
      blade(set, {
        x: Math.cos(a) * e,
        y: Math.sin(a) * e,
        turn: a + r(-0.5, 0.5),
        tall: r(0.8, 1.45),
        lean: r(0.06, 0.34),
        band: tone.moss,
        light: r(0.42, 0.72),
        wide: 0.7,
      })
    }
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4,
        e = 0.16 + 0.32 * r(),
        x = Math.cos(a) * e,
        y = Math.sin(a) * e,
        top = r(1.2, 1.6)
      stroke(set, [x, y, -0.2], [x, y, top + 0.2], (t) => shade(tone.hay, 0.2 + 0.4 * t), 0)
      for (let z = top - 0.22; z < top; z += 0.036)
        for (let q = 0; q < 9; q++) {
          const u = (q % 3) - 1,
            v = Math.floor(q / 3) - 1
          if (Math.abs(u) + Math.abs(v) < 2 || (z > top - 0.18 && z < top - 0.05))
            set(
              x + u * c,
              y + v * c,
              z,
              shade(tone.clay, 0.24 + 0.24 * ((z - top) / 0.22 + 1)),
              bearing(u, v, 0.3),
            )
        }
    }
  })
}
// 水面に浮く水草。z=0 が水面。
export function weed(seed: number): Plant {
  return bed([-1.35, -1.15, -0.1], [1.35, 1.15, 0.14], (set) => {
    for (let x = -1.3; x < 1.3; x += c)
      for (let y = -1.1; y < 1.1; y += c) {
        const edge = (x / 1.25) ** 2 + (y / 1.05) ** 2,
          thick = cloud(x * 1.7 + seed * 5, y * 1.7, seed) + 0.34 - edge * 0.42
        if (thick < 0.5) continue
        const i = Math.floor(x / c),
          j = Math.floor(y / c),
          q = chance(i >> 1, j >> 1, seed + 3)
        // 縁はまばらな丸い葉、中は重なった塊。
        if (thick < 0.58 && q < 0.45) continue
        const up = thick > 0.7 && q > 0.55
        const ink = shade(
          tone.moss,
          0.42 + 0.5 * (thick - 0.5) + 0.34 * (q - 0.5) + (up ? 0.16 : 0),
        )
        const way = bearing((q - 0.5) * 0.7, (chance(i >> 1, j >> 1, seed) - 0.5) * 0.7, 1)
        set(x, y, 0.005, ink, way)
        if (up) set(x, y, 0.047, ink, way)
      }
  })
}
export function lily(seed: number): Plant {
  return bed([-1.1, -1, -0.1], [1.1, 1, 0.3], (set) => {
    const r = dice(seed)
    const pads = Array.from({ length: 11 }, (_, i) => ({
      x: Math.cos(i * 2.4) * 0.22 * Math.sqrt(i) * 1.25,
      y: Math.sin(i * 2.4) * 0.22 * Math.sqrt(i) * 1.1,
      s: r(0.13, 0.25),
      a: r() * TAU,
      l: r(0.34, 0.6),
    }))
    for (const p of pads)
      for (let x = -p.s; x <= p.s; x += c)
        for (let y = -p.s; y <= p.s; y += c) {
          const l = Math.hypot(x, y),
            gap = Math.abs(((Math.atan2(y, x) - p.a + 9 * Math.PI) % TAU) - Math.PI)
          if (l > p.s || (gap < 0.32 && l > 0.05)) continue
          const rim = l > p.s - 0.05
          set(
            p.x + x,
            p.y + y,
            rim ? 0.047 : 0.005,
            shade(tone.ivy, p.l + (rim ? 0.2 : 0) - (fract((gap * 5) / Math.PI) < 0.16 ? 0.12 : 0)),
            bearing(x * 0.8, y * 0.8, 1),
          )
        }
    for (const i of [2, 6, 9]) {
      const p = pads[i]!
      for (let a = 0; a < 8; a++)
        for (let q = 1; q < 4; q++) {
          const t = (a / 8) * TAU
          set(
            p.x + Math.cos(t) * q * 0.034,
            p.y + Math.sin(t) * q * 0.034,
            0.05 + q * 0.034,
            shade(tone.linen, 0.5 + q * 0.14),
            bearing(Math.cos(t), Math.sin(t), 0.8),
          )
        }
      set(p.x, p.y, 0.1, shade(tone.hay, 0.9), 0)
    }
  })
}
// 茎に向かい合う葉が段になって付く草。
function stalk(
  set: Paintbrush,
  r: ReturnType<typeof dice>,
  x: number,
  y: number,
  tall: number,
  band: number,
  leaf: number,
  light: number,
) {
  const lean = r(-0.12, 0.12),
    lie = r(-0.12, 0.12),
    at = (t: number): P => [x + lean * t, y + lie * t, -0.1 + (tall + 0.1) * t]
  stroke(set, at(0), at(1), (t) => shade(band, 0.12 + light * 0.5 * t), 0)
  const rows = Math.round(tall / 0.11)
  for (let i = 1; i < rows; i++) {
    const t = i / rows,
      p = at(t),
      turn = i * 1.57 + r(-0.3, 0.3),
      l = leaf * (1.1 - 0.75 * t) * r(0.8, 1.15)
    for (const a of [turn, turn + Math.PI]) {
      const u = Math.cos(a),
        v = Math.sin(a)
      for (let q = 1; q * 0.036 < l; q++) {
        const e = q * 0.036,
          w = Math.sin(Math.PI * (0.15 + (0.8 * e) / l)) * 0.06,
          z = p[2] + 0.04 - (e * e) / l / 2.2,
          ink = shade(band, light * (0.55 + 0.45 * t) + 0.14 * (e / l) + (q & 1 ? 0.05 : -0.05))
        set(p[0] + u * e, p[1] + v * e, z, ink, bearing(u * 0.4, v * 0.4, 0.9))
        if (w > 0.03) {
          set(
            p[0] + u * e - v * c,
            p[1] + v * e + u * c,
            z,
            ink,
            bearing(u * 0.4 - v * 0.3, v * 0.4 + u * 0.3, 0.8),
          )
          set(
            p[0] + u * e + v * c,
            p[1] + v * e - u * c,
            z,
            ink - (ink % 10 > 1 ? 1 : 0),
            bearing(u * 0.4 + v * 0.3, v * 0.4 - u * 0.3, 0.8),
          )
        }
      }
    }
  }
  return at(1)
}
export function nettle(seed: number): Plant {
  return patch(0.8, 1.15, (set) => {
    const r = dice(seed)
    for (let i = 0; i < 16; i++) {
      const e = 0.5 * Math.sqrt((i + 0.5) / 16)
      stalk(
        set,
        r,
        Math.cos(i * 2.4) * e,
        Math.sin(i * 2.4) * e,
        r(0.6, 1.05) * (1.1 - e * 0.5),
        tone.ivy,
        0.17,
        r(0.42, 0.62),
      )
    }
  })
}
export function thistle(seed: number): Plant {
  return patch(0.75, 1.5, (set) => {
    const r = dice(seed)
    for (let i = 0; i < 6; i++) {
      const e = 0.42 * Math.sqrt((i + 0.4) / 6),
        x = Math.cos(i * 2.4) * e,
        y = Math.sin(i * 2.4) * e
      const p = stalk(set, r, x, y, r(0.75, 1.25), tone.moss, 0.17, r(0.45, 0.72))
      const heads: P[] = [p]
      for (let k = 0; k < 2; k++) {
        const a = r() * TAU,
          q: P = [p[0] + Math.cos(a) * 0.17, p[1] + Math.sin(a) * 0.17, p[2] - r(0, 0.14)]
        stroke(set, [p[0], p[1], p[2] - 0.22], q, () => shade(tone.moss, 0.5), 0)
        heads.push(q)
      }
      for (const q of heads)
        for (let a = -1; a <= 1; a++)
          for (let b = -1; b <= 1; b++)
            for (let k = 0; k < 4; k++) {
              if (Math.abs(a) + Math.abs(b) === 2 && k !== 3) continue
              const spread = k === 3 ? 1.5 : 1
              set(
                q[0] + a * c * spread,
                q[1] + b * c * spread,
                q[2] + k * c,
                k < 2
                  ? shade(tone.moss, 0.4 + k * 0.15)
                  : shade(tone.linen, 0.62 + (k - 2) * 0.2 + r(-0.1, 0.1)),
                bearing(a, b, 0.8),
              )
            }
    }
  })
}
// 花の群れ。中心ほど詰まり、縁は離れる。花は株ごとに高さを揃える。
export function flowers(seed: number, count: number, tint: (q: number) => number): Plant {
  return patch(0.95, 0.62, (set) => {
    const r = dice(seed)
    const heads = Array.from({ length: count }, () => {
      const a = r() * TAU,
        e =
          0.8 *
          Math.sqrt(r()) *
          (0.55 + 0.5 * cloud(Math.cos(a) * 1.4 + seed, Math.sin(a) * 1.4, 2))
      return { x: Math.cos(a) * e, y: Math.sin(a) * e }
    })
    for (const { x, y } of heads) {
      const tall = 0.16 + 0.26 * cloud(x * 1.8 + 3, y * 1.8, seed) + r(-0.04, 0.05),
        lean = r(-0.05, 0.05)
      for (let k = 0; k < 4; k++)
        blade(set, {
          x,
          y,
          turn: r() * TAU,
          tall: tall * r(0.5, 0.95),
          lean: r(0.04, 0.14),
          band: k ? tone.moss : tone.ivy,
          light: r(0.34, 0.6),
          wide: 0.5,
        })
      const px = x + lean,
        py = y + lean
      stroke(set, [x, y, -0.05], [px, py, tall], (t) => shade(tone.moss, 0.15 + 0.3 * t), 0)
      const petal = tint(r()),
        big = r() < 0.5
      for (const [u, v] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
        [1, 1],
        [-1, -1],
      ] as const) {
        if (!big && u && v) continue
        set(
          px + u * c,
          py + v * c,
          tall + c,
          petal + (v < 0 ? -1 : 0),
          bearing(u * 0.4, v * 0.4, 1),
        )
      }
      set(px, py, tall + c, shade(tone.hay, 0.8), bearing(0, 0, 1))
      set(px, py, tall, petal - 2, 0)
    }
  })
}
// 麦。畝に沿って並び、穂は風下へ垂れる。長さ2 m、幅1 mで、並べて畑にする。
export function wheat(seed: number, dead: boolean): Plant {
  return bed([-1.1, -0.6, -0.25], [1.75, 1.0, 1.25], (set) => {
    const r = dice(seed)
    for (let row = 0; row < 7; row++)
      for (let i = 0; i < 46; i++) {
        const x = -1 + (i + r(0, 1)) / 23,
          y = -0.43 + row * 0.143 + r(-0.03, 0.03),
          lay = cloud(x * 1.1 + seed * 3, y * 1.4, 2)
        // 枯れた畑は、まとまって抜けた所と倒れた所を作る。
        if (dead && (lay < 0.42 || r() < 0.3)) continue
        const tall = (0.92 + 0.16 * lay) * r(0.86, 1.04) * (dead ? r(0.45, 0.95) : 1),
          flat = dead ? step(0.5, 0.62, lay) : step(0.62, 0.72, lay) * 0.5
        const u = 0.12 + flat * 0.6 + r(-0.03, 0.05),
          v = 0.07 + flat * 0.24 + r(-0.04, 0.04),
          top = tall * (1 - 0.55 * flat)
        const band = dead ? (r() < 0.65 ? tone.drift : tone.hay) : tone.hay,
          light = r(0.42, 0.66) * (dead ? 0.8 : 1),
          way = bearing(0.25, 0.3, 0.75)
        stroke(
          set,
          [x, y, -0.12],
          [x + u * 0.5, y + v * 0.5, top * 0.62],
          (t) => shade(band, 0.08 + light * 0.7 * t),
          way,
        )
        stroke(
          set,
          [x + u * 0.5, y + v * 0.5, top * 0.62],
          [x + u, y + v, top],
          (t) => shade(band, light * (0.7 + 0.3 * t)),
          way,
        )
        if (dead && r() < 0.55) continue
        for (let q = 0; q < 5; q++)
          for (let w = 0; w < (q > 0 && q < 4 ? 2 : 1); w++)
            set(
              x + u + q * 0.026 + w * 0.02,
              y + v + w * c,
              top + 0.05 - (q - 1.4) ** 2 * 0.011,
              shade(band, light + 0.2 + (q & 1 ? 0.1 : -0.06)),
              way,
            )
      }
  })
}
const furrow = (x: number, y: number, z: number, high = 0.1) => {
  // 端は地面へ沈め、並べた時に畝がつながるようにする。
  const d =
    Math.max(
      z +
        0.02 -
        high * (0.55 + 0.45 * Math.cos((y / 0.5) * TAU)) -
        (cloud(x * 5, y * 5, 3) - 0.5) * 0.09,
      Math.abs(x) - 1.04,
      Math.abs(y) - 0.52,
      -0.25 - z,
    ) * 0.8
  put(d, stuff.earth)
}
export function cabbage(seed: number): Plant {
  const r = dice(seed)
  const heads = Array.from({ length: 8 }, (_, i) => ({
    x: -0.76 + (i >> 1) * 0.5 + r(-0.04, 0.04),
    y: i & 1 ? 0.25 : -0.25,
    s: r(0.15, 0.19),
    eaten: r() < 0.25,
    turn: r() * TAU,
  }))
  return bed(
    [-1.15, -0.65, -0.25],
    [1.15, 0.65, 0.5],
    (set) => {
      const roll = dice(seed + 9)
      for (const h of heads) {
        const n = h.eaten ? 4 : 9
        for (let i = 0; i < n; i++) {
          const a = h.turn + i * 2.4,
            u = Math.cos(a),
            v = Math.sin(a),
            l = h.s * roll(1.25, 1.55)
          for (let p = 0; p <= 7; p++)
            for (let q = -4; q <= 4; q++) {
              const t = p / 7,
                w = (q / 4) * Math.sin(Math.PI * (0.22 + 0.68 * t)) * 0.13
              const e = l * (0.35 + 0.65 * t),
                x = h.x + u * e - v * w,
                y = h.y + v * e + u * w,
                z = 0.08 + 0.17 * t * (i < 5 ? 0.62 : 1.05) + Math.abs(w) * 0.5
              set(
                x,
                y,
                z,
                shade(
                  i < 5 ? tone.ivy : tone.moss,
                  (i < 5 ? 0.2 : 0.42) + 0.4 * t + (q === 0 ? 0.2 : 0) - Math.abs(q) * 0.01,
                ),
                bearing(u * -0.3 - v * w * 3, v * -0.3 + u * w * 3, 1),
              )
            }
        }
      }
    },
    (x, y, z) => {
      furrow(x, y, z)
      for (const h of heads)
        if (!h.eaten)
          put(
            egg(x - h.x, y - h.y, z - 0.18, h.s, h.s, h.s * 0.86) +
              Math.max(0, 0.02 - Math.abs(cloud(x * 5, y * 5, z * 5) - 0.5) * 0.3),
            stuff.tint,
            tone.moss,
            0.86 + 0.5 * (z - 0.3),
            1,
          )
    },
  )
}
export function turnip(seed: number): Plant {
  const r = dice(seed)
  const heads = Array.from({ length: 10 }, (_, i) => ({
    x: -0.84 + (i >> 1) * 0.41 + r(-0.05, 0.05),
    y: (i & 1 ? 0.25 : -0.25) + r(-0.03, 0.03),
    s: r(0.075, 0.11),
  }))
  return bed(
    [-1.2, -0.7, -0.25],
    [1.2, 0.7, 0.55],
    (set) => {
      const roll = dice(seed + 9)
      for (const h of heads)
        for (let i = 0; i < 9; i++)
          blade(set, {
            x: h.x,
            y: h.y,
            turn: i * 2.4 + roll(-0.3, 0.3),
            tall: roll(0.24, 0.42),
            lean: roll(0.08, 0.26),
            band: tone.moss,
            light: roll(0.5, 0.8),
            wide: 0.95,
            from: 0.1,
          })
    },
    (x, y, z) => {
      furrow(x, y, z)
      for (const h of heads)
        put(
          egg(x - h.x, y - h.y, z - 0.1, h.s, h.s, h.s),
          stuff.tint,
          z > 0.13 ? tone.cloth : tone.linen,
          z > 0.13 ? 0.5 : 0.75,
          1,
        )
    },
  )
}
export function stubble(seed: number): Plant {
  return bed(
    [-1.15, -0.65, -0.25],
    [1.15, 0.65, 0.5],
    (set) => {
      const r = dice(seed)
      for (let i = 0; i < 44; i++) {
        const x = r(-1, 1),
          y = (r() < 0.5 ? -0.25 : 0.25) + r(-0.06, 0.06)
        if (cloud(x * 1.3, y * 2, seed) < 0.46) continue
        const lean = r(-0.12, 0.12)
        stroke(
          set,
          [x, y, 0],
          [x + lean, y + r(-0.08, 0.08), r(0.12, 0.34)],
          (t) => shade(tone.drift, 0.2 + 0.4 * t),
          0,
        )
        if (r() < 0.3)
          blade(set, { x, y, turn: r() * TAU, tall: 0.14, lean: 0.24, band: tone.hay, light: 0.4 })
      }
    },
    (x, y, z) => furrow(x, y, z, 0.13),
  )
}

// 傘と柄。rise は傘の開き具合で、大きいほど鐘形になる。
type Cap = {
  x: number
  y: number
  tall: number
  r: number
  tint: number
  light: number
  rise?: number
}
function toadstool(x: number, y: number, z: number, m: Cap) {
  const u = x - m.x,
    v = y - m.y
  if (u * u + v * v > (m.r + 0.12) ** 2) return
  const l = Math.hypot(u, v),
    q = z - m.tall,
    h = m.r * (m.rise ?? 0.62)
  put(
    rod(x, y, z, [m.x * 0.94, m.y * 0.94, -0.1], [m.x, m.y, m.tall], m.r * 0.3, m.r * 0.2),
    stuff.tint,
    tone.linen,
    0.42 + 0.2 * step(0, m.tall, z),
    1,
  )
  const spot = m.r > 0.12 && cloud(u * 9, v * 9, m.x * 9) > 0.64
  put(
    Math.max(egg(u, v, q, m.r, m.r, h), -q - h * 0.12) * 0.9,
    stuff.tint,
    spot || q < h * 0.05 ? tone.linen : m.tint,
    spot ? 0.8 : q < h * 0.05 ? 0.3 : m.light + 0.22 * (q / h) - 0.18 * (l / m.r) ** 3,
    1,
  )
}
export function mushroomRing(seed: number): Plant {
  const r = dice(seed)
  const caps: Cap[] = Array.from({ length: 19 }, (_, i) => {
    const a = (i / 19) * TAU + r(-0.1, 0.1),
      e = 0.78 + r(-0.09, 0.09)
    return {
      x: Math.cos(a) * e,
      y: Math.sin(a) * e * 0.92,
      tall: r(0.09, 0.22),
      r: r(0.055, 0.12),
      tint: tone.drift,
      light: 0.86,
      rise: r(0.5, 1),
    }
  }).filter((_, i) => i !== 5 && i !== 12)
  return patch(
    1.05,
    0.4,
    (set) => {
      const roll = dice(seed + 9)
      for (let i = 0; i < 150; i++) {
        const a = roll() * TAU,
          e = 0.78 + roll(-0.16, 0.12)
        blade(set, {
          x: Math.cos(a) * e,
          y: Math.sin(a) * e * 0.92,
          turn: roll() * TAU,
          tall: roll(0.06, 0.16),
          lean: 0.05,
          band: tone.moss,
          light: roll(0.4, 0.7),
          from: -0.02,
        })
      }
    },
    (x, y, z) => {
      put(1, stuff.earth)
      for (const m of caps) toadstool(x, y, z, m)
    },
  )
}
// 骨の色をした背の高い茸。傘は濡れて裂け、縁から黒い汁が垂れる。
export function mushroomBig(seed: number): Plant {
  const caps = [
    { x: 0.1, y: -0.08, tall: 1.12, r: 0.42, h: 0.34, lean: 0.1 },
    { x: -0.42, y: 0.16, tall: 0.72, r: 0.25, h: 0.3, lean: -0.12 },
    { x: 0.34, y: 0.34, tall: 0.46, r: 0.17, h: 0.24, lean: 0.06 },
    { x: -0.12, y: 0.46, tall: 0.24, r: 0.1, h: 0.16, lean: 0 },
  ]
  return patch(
    0.95,
    1.65,
    (set) => {
      const roll = dice(seed + 9)
      for (const m of caps)
        for (let i = 0; i < 26 * m.r * 3; i++) {
          const a = roll() * TAU,
            x = m.x + m.lean + Math.cos(a) * m.r * 0.97,
            y = m.y + Math.sin(a) * m.r * 0.97
          stroke(
            set,
            [x, y, m.tall],
            [x, y, m.tall - roll(0.04, 0.22)],
            (t) => shade(tone.gore, 0.5 - 0.3 * t),
            0,
          )
        }
    },
    (x, y, z) => {
      put(
        egg(x, y, z + 0.05, 0.62, 0.55, 0.16) + (cloud(x * 5, y * 5, z * 5) - 0.5) * 0.1,
        stuff.earth,
      )
      for (const m of caps) {
        const u = x - m.x - m.lean,
          v = y - m.y,
          l = Math.hypot(u, v)
        if (l > m.r + 0.3) continue
        const turn = Math.atan2(v, u),
          q = z - m.tall
        put(
          rod(x, y, z, [m.x, m.y, -0.1], [m.x + m.lean, m.y, m.tall], m.r * 0.32, m.r * 0.2),
          stuff.tint,
          tone.pallor,
          0.36 + 0.22 * grain(turn * 3, z * 2, 1),
          1,
        )
        // 傘は細い鐘形で、筋に沿って縁が裂ける。
        const rib = grain(turn * 5 + m.x * 9, 2, 5),
          d = Math.max(
            egg(u, v, q, m.r, m.r, m.h) + 0.03 * (l / m.r) * (rib - 0.5),
            -q - 0.04 + 0.12 * step(0.62, 0.9, rib),
          )
        const shut = l / m.r
        put(
          d * 0.85,
          stuff.tint,
          q < 0.01 ? tone.drift : tone.pallor,
          q < 0.01 ? 0.1 : 0.78 - 0.42 * shut ** 3 - 0.2 * step(0.55, 0.8, rib) * shut,
          1,
        )
      }
    },
  )
}
// 幹に付ける棚茸。背は y=0、手前は +y。
export function shelf(seed: number): Plant {
  const r = dice(seed)
  const rows = Array.from({ length: 7 }, (_, i) => ({
    x: r(-0.17, 0.17),
    z: 0.5 + i * 0.21 + r(-0.05, 0.05),
    r: r(0.14, 0.27) * (1.15 - i * 0.07),
  }))
  return bed(
    [-0.5, -0.25, 0.3],
    [0.5, 0.4, 2.1],
    () => {},
    (x, y, z) => {
      put(1, stuff.earth)
      for (const q of rows) {
        const u = x - q.x,
          l = Math.hypot(u, y),
          w = z - q.z - l * 0.16
        if (Math.abs(w) > 0.3) continue
        const thick = 0.06 * (1.2 - l / q.r)
        const ring = fract((l / q.r) * 2.6)
        put(
          Math.max(
            l - q.r - (cloud(u * 7, y * 7, q.z) - 0.5) * 0.05,
            Math.abs(w) - 0.02 - thick,
            -y - 0.22,
          ) * 0.8,
          stuff.tint,
          w < 0 ? tone.linen : l > q.r * 0.8 ? tone.hay : tone.clay,
          w < 0 ? 0.4 : l > q.r * 0.8 ? 0.78 : 0.34 + ring * 0.24,
          1,
        )
      }
    },
  )
}

// 羽のように葉の並んだ茎を、株から放射状に伸ばす。
function frond(
  set: Paintbrush,
  r: ReturnType<typeof dice>,
  x: number,
  y: number,
  turn: number,
  long: number,
  tall: number,
  band: number,
  light: number,
) {
  const u = Math.cos(turn),
    v = Math.sin(turn),
    n = Math.ceil(long / 0.03)
  for (let i = 1; i <= n; i++) {
    const t = i / n,
      e = long * t * (1 - 0.12 * t),
      z = tall * Math.sin(Math.PI * Math.min(1, 0.06 + t * 0.78)) ** 0.8,
      px = x + u * e,
      py = y + v * e
    set(px, py, z + 0.03, shade(band, 0.2 + light * 0.75 * t), 0)
    if (i % 3 === 1 || t < 0.14) continue
    const w = 0.19 * long * Math.sin(Math.PI * (0.12 + 0.86 * t)) ** 0.8
    for (const s of [-1, 1])
      for (let q = 1; q * 0.036 < w; q++) {
        const f = q * 0.036
        set(
          px - v * f * s + u * f * 0.45,
          py + u * f * s + v * f * 0.45,
          z - f * 0.32 + 0.01,
          shade(band, light * (0.62 + 0.38 * t) + 0.12 * (f / w) + r(-0.05, 0.05)),
          bearing(u * 0.3 - v * s * 0.35, v * 0.3 + u * s * 0.35, 0.85),
        )
      }
  }
}
export function fern(
  seed: number,
  plants: readonly (readonly [x: number, y: number, size: number])[],
  band: (t: number) => number = () => tone.moss,
): Plant {
  const wide = Math.max(...plants.map((p) => Math.hypot(p[0], p[1]) + p[2] * 1.05)) + 0.1
  return patch(wide, 0.95, (set) => {
    const r = dice(seed)
    for (const [x, y, size] of plants) {
      const n = 9
      for (let i = 0; i < n; i++)
        frond(
          set,
          r,
          x,
          y,
          (i / n) * TAU + r(-0.2, 0.2),
          size * r(0.78, 1.05),
          size * r(0.5, 0.72),
          band(r()),
          r(0.46, 0.84),
        )
      // 中心で巻いた若い芽
      for (let i = 0; i < 3; i++)
        stroke(
          set,
          [x, y, 0],
          [x + r(-0.06, 0.06), y + r(-0.06, 0.06), size * r(0.35, 0.55)],
          (t) => shade(tone.hay, 0.2 + 0.4 * t),
          0,
        )
    }
  })
}

// 低木。塊を寄せ、根元に枝を見せる。
export function shrub(
  seed: number,
  wide: number,
  tall: number,
  band: number,
  under: number,
): Plant {
  const r = dice(seed),
    crown: Tuft[] = [],
    limbs: Limb[] = []
  for (let i = 0; i < 15; i++) {
    const t = Math.sqrt((i + 0.3) / 15),
      a = i * 2.4,
      q = wide * r(0.24, 0.42),
      e = (wide - q * 0.7) * t,
      z = tall * (0.78 - 0.5 * t * t) * r(0.82, 1.08)
    crown.push({
      x: Math.cos(a) * e,
      y: Math.sin(a) * e,
      z,
      r: q,
      h: q * r(0.62, 0.85),
      tone: band,
    })
    if (i % 2) limb(limbs, [0, 0, -0.4], a, 1.2 - t * 0.6, z + 0.35, 0.05, r, 0.2, -0.2, 2, 0.6)
  }
  const paint = foliage(crown, seed, { thick: 0.5, under })
  return bed(
    [-wide * 1.2 - 0.1, -wide * 1.2 - 0.1, -0.5],
    [wide * 1.2 + 0.1, wide * 1.2 + 0.1, tall * 1.25 + 0.1],
    (set) => {
      const s = dice(seed + 9)
      paint(set)
      // 塊から飛び出す若い枝。輪郭を丸いままにしない。
      for (const q of crown)
        for (let i = 0; i < 5; i++) {
          const turn = Math.atan2(q.y, q.x) + s(-1.2, 1.2)
          blade(set, {
            x: q.x + Math.cos(turn) * q.r * 0.6,
            y: q.y + Math.sin(turn) * q.r * 0.6,
            turn,
            tall: q.z + q.h * s(0.7, 1.7),
            lean: s(0.1, 0.3),
            band,
            light: s(0.4, 0.75),
            from: q.z,
            wide: 0.8,
          })
        }
    },
    wood(limbs, { flare: 0, rough: 0.03 }),
  )
}
// 弓なりに伸びて絡む茨。黒い実を付ける。
export function bramble(seed: number): Plant {
  const r = dice(seed),
    canes: { a: P; b: P; high: number }[] = []
  for (let i = 0; i < 27; i++) {
    const a = r() * TAU,
      e = r(0.05, 0.6),
      turn = a + r(-0.9, 0.9),
      l = r(0.7, 1.35),
      from: P = [Math.cos(a) * e, Math.sin(a) * e, -0.1]
    canes.push({
      a: from,
      b: [from[0] + Math.cos(turn) * l, from[1] + Math.sin(turn) * l, 0.02],
      high: r(0.3, 0.8),
    })
  }
  const at = (q: (typeof canes)[number], t: number): P => [
    q.a[0] + (q.b[0] - q.a[0]) * t,
    q.a[1] + (q.b[1] - q.a[1]) * t,
    q.a[2] + 0.1 * t + q.high * Math.sin(Math.PI * t) ** 0.75,
  ]
  return patch(1.75, 1.05, (set) => {
    const roll = dice(seed + 9)
    for (const q of canes) {
      const n = 46
      for (let i = 0; i < n; i++) {
        const p = at(q, i / n),
          s = at(q, (i + 1) / n)
        stroke(set, p, s, () => shade(tone.flesh, 0.32 + 0.2 * (i % 3 === 0 ? 1 : 0)), 0)
        if (i % 4 === 0)
          set(
            p[0] + roll(-0.06, 0.06),
            p[1] + roll(-0.06, 0.06),
            p[2] + 0.05,
            shade(tone.drift, 0.6),
            0,
          )
        if (i % 3 !== 1 || i < 5) continue
        // 葉は3枚ひと組で、枝の上側に付く。
        const a = roll() * TAU,
          red = roll() < 0.05,
          light = roll(0.22, 0.5) + 0.16 * (p[2] / 0.85)
        for (let k = 0; k < 3; k++) {
          const u = Math.cos(a + k * 2.1),
            v = Math.sin(a + k * 2.1)
          for (let e = 1; e < 4; e++) {
            const ink = shade(red ? tone.russet : tone.ivy, light + e * 0.05)
            set(
              p[0] + u * e * c,
              p[1] + v * e * c,
              p[2] + 0.04 - e * 0.012,
              ink,
              bearing(u * 0.4, v * 0.4, 0.9),
            )
            if (e === 2)
              set(
                p[0] + u * e * c - v * c,
                p[1] + v * e * c + u * c,
                p[2] + 0.02,
                ink,
                bearing(u * 0.4, v * 0.4, 0.9),
              )
          }
        }
        if (roll() < 0.2)
          for (let k = 0; k < 4; k++)
            set(
              p[0] + (k & 1) * c,
              p[1] + (k >> 1) * c,
              p[2] - 0.06,
              shade(tone.iron, k ? 0.12 : 0.5),
              0,
            )
      }
    }
  })
}
// 生け垣。x の両端は揃え、並べてつなげる。
export function hedge(seed: number, end: boolean): Plant {
  const r = dice(seed),
    crown: Tuft[] = [],
    half = end ? 0.75 : 1,
    limbs: Limb[] = []
  // 段をずらして積み、横縞に見えないようにする。
  for (let i = 0; i < (end ? 4 : 5); i++)
    for (let k = 0; k < 4; k++)
      for (const side of [-1, 1]) {
        const x = -0.86 + (i + (k & 1) * 0.5 + (side > 0 ? 0.25 : 0)) * 0.38,
          round = x > half - 0.4 && end ? 0.6 : 1
        crown.push({
          x: x + r(-0.1, 0.1),
          y: side * (0.2 - k * 0.03) * round + r(-0.05, 0.05),
          z: (0.26 + k * 0.33) * (round < 1 ? 0.92 : 1) + r(-0.12, 0.12),
          r: r(0.22, 0.38),
          h: r(0.18, 0.3),
          tone: k === 3 && r() < 0.5 ? tone.moss : tone.ivy,
        })
      }
  for (let i = 0; i < 4; i++)
    limb(limbs, [-0.75 + i * 0.4, 0, -0.5], i * 2, 1.4, 1.5, 0.05, r, 0.3, 0, 3, 0.5)
  const paint = foliage(crown, seed, { thick: 0.62, leaf: 'small', light: -0.03 })
  return bed(
    [-1.02, -0.65, -0.5],
    [end ? half + 0.05 : 1.02, 0.65, 1.8],
    (set) => {
      const roll = dice(seed + 9)
      paint(set)
      // 刈られずに伸びた枝
      for (let i = 0; i < 12; i++) {
        const x = roll(-0.9, half - 0.2),
          y = roll(-0.3, 0.3)
        blade(set, {
          x,
          y,
          turn: roll() * TAU,
          tall: roll(1.45, 1.66),
          lean: roll(0, 0.12),
          band: tone.moss,
          light: 0.7,
          from: 1.2,
        })
      }
    },
    wood(limbs, { flare: 0, rough: 0.03 }),
  )
}
// 地面を這うツタ。葉は重なり、蔓の筋に沿って並ぶ。
export function ivyMat(seed: number): Plant {
  return patch(1.3, 0.35, (set) => {
    const r = dice(seed)
    for (let i = 0; i < 20; i++) {
      let a = i * 2.4,
        x = 0,
        y = 0
      for (let q = 0; q < 34 * r(0.6, 1); q++) {
        a += r(-0.45, 0.45)
        x += Math.cos(a) * 0.036
        y += Math.sin(a) * 0.036
        const high = 0.03 + 0.13 * (0.5 + 0.5 * Math.cos(Math.min(3.1, Math.hypot(x, y) * 2.6)))
        set(x, y, high * 0.5, shade(tone.timber, 0.4), 0)
        for (let k = 0; k < 2; k++) {
          const u = x + r(-0.12, 0.12),
            v = y + r(-0.12, 0.12),
            z = high + r(-0.01, 0.05),
            ink = shade(r() < 0.12 ? tone.moss : tone.ivy, r(0.28, 0.78)),
            way = bearing(r(-0.4, 0.4), r(-0.2, 0.5), 0.9)
          for (const [e, f] of [
            [0, 0],
            [1, 0],
            [0, 1],
            [1, 1],
            [-1, 0],
          ] as const)
            set(u + e * c, v + f * c, z, ink, way)
          set(u, v, z + c, ink + (ink % 10 ? 0 : 1), way)
        }
      }
    }
  })
}
export const mossMound = (seed: number) => (x: number, y: number, z: number) => {
  const d =
    melt(
      egg(x + 0.15, y, z + 0.05, 0.72, 0.55, 0.38),
      egg(x - 0.42, y - 0.2, z + 0.05, 0.42, 0.38, 0.24),
      0.2,
    ) +
    (cloud(x * 2.6, y * 2.6, z * 2.6 + seed) - 0.5) * 0.22
  put(d * 0.85, stuff.tint, tone.moss, 0.34 + 1.1 * (cloud(x * 6, y * 6, z * 6) - 0.5) + z * 0.7)
}
// 地面から浮いて絡む根。
export function roots(seed: number): Plant {
  const r = dice(seed),
    limbs: Limb[] = []
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU + r(-0.3, 0.3),
      e = r(0.7, 1.35)
    let p: P = [Math.cos(a) * e, Math.sin(a) * e, -0.4],
      turn = a + Math.PI + r(-0.6, 0.6)
    const long = r(1.6, 2.4),
      thick = r(0.07, 0.16),
      high = r(0.25, 0.62)
    for (let k = 1; k <= 7; k++) {
      turn += r(-0.5, 0.5)
      const q: P = [
        p[0] + (Math.cos(turn) * long) / 7,
        p[1] + (Math.sin(turn) * long) / 7,
        -0.3 + (0.3 + high) * Math.sin((Math.PI * k) / 7.4) ** 0.8,
      ]
      limbs.push([p, q, thick * (1.1 - k * 0.07), thick * (1.1 - (k + 1) * 0.07)])
      p = q
    }
  }
  const form = wood(limbs, { flare: 0, rough: 0.06 })
  return bed([-1.75, -1.75, -0.5], [1.75, 1.75, 0.95], () => {}, form)
}
export function leafPile(seed: number): Plant {
  const high = (x: number, y: number) =>
    0.42 *
    Math.max(0, 1 - (x / 0.85) ** 2 - (y / 0.7) ** 2) *
    (0.7 + 0.7 * cloud(x * 2.4 + seed, y * 2.4, 1))
  return patch(
    1.2,
    0.5,
    (set) => {
      const r = dice(seed)
      for (let i = 0; i < 1500; i++) {
        const a = r() * TAU,
          e = Math.sqrt(r()) * (i % 6 ? 0.92 : 1.12),
          x = Math.cos(a) * e,
          y = Math.sin(a) * e * 0.84,
          z = high(x, y) + r(0, 0.03),
          q = r(),
          band = q < 0.42 ? tone.russet : q < 0.6 ? tone.hay : q < 0.8 ? tone.clay : tone.drift,
          ink = shade(band, r(0.12, 0.62)),
          way = bearing(r(-0.6, 0.6), r(-0.6, 0.6), 0.8)
        set(x, y, z, ink, way)
        set(x + (q > 0.5 ? c : 0), y + (q > 0.5 ? 0 : c), z, ink, way)
      }
    },
    (x, y, z) =>
      put(Math.max(z - high(x, y), Math.hypot(x, y) - 1) * 0.7, stuff.tint, tone.russet, 0.16, 1),
  )
}

// 切り株。割れた縁と年輪を見せる。
export function stump(x: number, y: number, z: number) {
  const turn = Math.atan2(y, x),
    l = Math.hypot(x, y),
    root = 0.24 * Math.max(0, 0.42 - Math.max(z, -0.2)) * (1.2 + Math.sin(turn * 5 + 1)) * 1.4,
    // 切り口は斜めで、倒れた側に折れ残りが立つ。
    splinter =
      0.3 * step(0.24, 0.36, l) * step(0.7, 0.2, Math.abs(turn - 2.2)) * grain(turn * 9, 1, 3),
    top = 0.44 + 0.16 * y + splinter
  const side = l - 0.4 - root - (cloud(x * 5, y * 5, z * 2) - 0.5) * 0.1,
    lid = z - top
  if (lid > side - 0.03 && l < 0.4)
    put(
      Math.max(side, lid) * 0.8,
      stuff.tint,
      tone.hay,
      0.5 +
        0.2 * step(0.25, 0.6, fract(l * 11 + (cloud(x * 3, y * 3, 1) - 0.5) * 1.6)) -
        (l < 0.09 ? 0.3 : 0),
      1,
    )
  else put(Math.max(side, lid) * 0.8, stuff.bark, z, turn * 0.4)
}
// 倒木。x に沿って横たわる。hollow なら中が抜けて、身を伏せられる。
export const log = (half: number, r0: number, hollow: number, seed: number) => {
  const r = dice(seed),
    stubs = Array.from({ length: 4 }, (_, i) => ({
      x: -half * 0.6 + i * half * 0.45,
      a: r(0.2, 2.9),
      l: r(0.25, 0.55),
      g: r(0.06, 0.1),
    }))
  return (x: number, y: number, z: number) => {
    const bend = 0.09 * Math.sin(x * 1.1 + seed),
      R = r0 * (1 - 0.1 * (x / half)),
      v = y - bend,
      w = z - R * 0.86,
      turn = Math.atan2(w, v),
      l = Math.hypot(v, w)
    const rough = (cloud(x * 1.6, turn * 1.8, seed) - 0.5) * 0.14
    // 端は斜めに裂けて、筋ごとに長さが違う。
    const ragged =
      0.3 * (grain(turn * 2.6 + 9, l * 9, seed + (x > 0 ? 3 : 1)) - 0.3) +
      (x > 0 ? 0.12 : -0.1) * Math.sin(turn)
    const end = Math.abs(x) - half + ragged,
      side = l - R - rough
    let d = Math.max(side, end)
    if (hollow) {
      d = Math.max(d, hollow - l + rough * 0.6)
      // 上側の抜けた穴。中が見えるので、隠れ場所だと分かる。
      d = Math.max(d, -(egg(x - 0.35, v + 0.1, w - R, 0.62, 0.34, 0.4) + rough))
    }
    if (d > 0.5) put(d * 0.8, stuff.bark)
    else if (hollow && l < hollow + 0.07) put(d * 0.8, stuff.tint, tone.timber, 0.24)
    else if (end > side - 0.03)
      put(d * 0.8, stuff.tint, tone.hay, 0.34 + 0.22 * step(0.3, 0.7, fract(l * 12 + rough * 6)))
    else {
      // 皮の剥がれた所は、まとめて白い木肌にする。
      const raw = cloud(x * 0.8, turn * 0.9, seed + 6) > 0.6
      put((d + (raw ? 0.025 : 0)) * 0.8, raw ? stuff.plank : stuff.bark, x, turn * 0.5, 0.75)
    }
    for (const s of stubs) {
      const a: P = [s.x, Math.cos(s.a) * R * 0.8, R * 0.86 + Math.sin(s.a) * R * 0.8],
        b: P = [s.x + 0.12, Math.cos(s.a) * (R + s.l), R * 0.86 + Math.sin(s.a) * (R + s.l)]
      put(rod(x, y, z, a, b, s.g, s.g * 0.7) * 0.9, stuff.bark, z, x)
    }
  }
}
