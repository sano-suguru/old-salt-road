import { hit, type Form } from '../bake.ts'
import { chance, clamp, cloud, fract, grain, step } from '../grain.ts'
import { dye, put, stuff } from '../shapes.ts'
import { tone } from '../tones.ts'
import { curve } from './relics.ts'
import { near, type P } from './village-kit.ts'

// 施設の柱と梁に使う骨、骨へ縛った綱、綱に結んだ布。
export type Joint = readonly [x: number, y: number, z: number, w: number]
type Limb = {
  path: readonly Joint[]
  seed: number
  // 彫った淡い金の帯を巻く位置。根元からの長さで測る。
  bands?: readonly number[]
  // 新しく切り出した骨。白く、削り跡と乾いた血が残る。
  raw?: boolean
  // 土に汚れる高さ。0なら地面に触れない。
  mud?: number
  // 折れた端。割れ口に骨の殻がささくれて残り、中の細かい穴が見える。
  snap?: 'foot' | 'head' | 'both'
}
export function limb(o: Limb): Form {
  const { path, seed, bands = [], raw = false, mud = 0.5, snap } = o,
    parts = 4,
    line = curve(
      path.map(([x, y, z]): P => [x, y, z]),
      parts,
    ),
    wide = line.map((_, i) => {
      const k = Math.min(path.length - 2, Math.floor(i / parts)),
        t = i / parts - k
      return path[k]![3] + (path[k + 1]![3] - path[k]![3]) * t
    })
  let run = 0
  const all = line.slice(1).map((b, i) => {
    const a = line[i]!,
      v: P = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
      l = Math.hypot(...v),
      q = { a, v, l, from: run, r0: wide[i]!, r1: wide[i + 1]! }
    run += l
    return q
  })
  const most = Math.max(...wide),
    side = (k: 0 | 1 | 2, f: typeof Math.min, by: number) => f(...line.map((p) => p[k])) + by
  return near(
    [side(0, Math.min, -most), side(1, Math.min, -most), side(2, Math.min, -most)],
    [side(0, Math.max, most), side(1, Math.max, most), side(2, Math.max, most)],
    (x, y, z) => {
      let best = 1e9,
        s = 0,
        a = 0,
        // 折れた端から内側への深さと、中心からの離れ。
        deep = 9,
        core = 1
      for (const q of all) {
        const px = x - q.a[0],
          py = y - q.a[1],
          pz = z - q.a[2],
          way = (px * q.v[0] + py * q.v[1] + pz * q.v[2]) / (q.l * q.l),
          t = clamp(way),
          e = px - q.v[0] * t,
          f = py - q.v[1] * t,
          g = pz - q.v[2] * t,
          d = Math.hypot(e, f, g) - q.r0 - (q.r1 - q.r0) * t
        if (d >= best) continue
        best = d
        s = q.from + q.l * t
        a = Math.abs(q.v[2]) > q.l * 0.6 ? Math.atan2(f, e) : Math.atan2(g, Math.hypot(e, f))
        if (!snap) continue
        const along = q.from + q.l * way
        deep = Math.min(snap === 'head' ? 9 : along, snap === 'foot' ? 9 : run - along)
        core =
          Math.hypot(px - q.v[0] * way, py - q.v[1] * way, pz - q.v[2] * way) /
          (q.r0 + (q.r1 - q.r0) * t)
      }
      if (best >= hit.d + 0.2) return
      let band = 9
      for (const at of bands) band = Math.min(band, Math.abs(s - at))
      const old = cloud(s * 0.7, Math.cos(a) + seed, seed),
        // 関節の所で太り、間は痩せる。
        joint = most * (0.12 * Math.sin(s * 1.5 + seed) + 0.07 * Math.sin(s * 3.4 + seed * 2)),
        ridge = most * 0.07 * Math.sin(a * 3 + s * 0.4 + seed),
        crack = Math.abs(fract(grain(s * 0.7, a * 1.4, seed) * 2.3) - 0.5) < 0.035,
        // 新しい骨に残る、鑿で削いだ平たい面。
        hewn = raw ? 0.03 * chance(Math.floor(s / 0.24), Math.round(a * 1.6), seed) : 0,
        blood = raw && cloud(s * 1.3, a * 0.8 + seed, 4) + 0.3 * grain(s * 9, a * 5, seed) > 0.84,
        dirt =
          mud > 0
            ? step(
                mud,
                mud * 0.2 - 0.1,
                z + 0.5 * (old - 0.5) + 0.5 * mud * (grain(a * 3, s * 1.2, seed) - 0.5),
              )
            : 0
      if (deep < most * 3) {
        // 割れ口は斜めに走り、殻の所だけ長く尖る。中身は細かい穴を残して千切れる。
        const slant = most * (0.8 + 0.75 * core * Math.cos(a + seed)),
          tooth = most * 1.3 * (1 - grain(a * 1.9, seed, 7)) * step(0.55, 0.85, core),
          cell = chance(Math.floor(x * 14), Math.floor(y * 14), Math.floor(z * 14) + seed),
          end = slant + (core < 0.7 ? most * (0.22 + 0.3 * cell) : 0) - tooth
        put(
          Math.max(best - joint - ridge, end - deep) * 0.75,
          stuff.tint,
          core < 0.7 ? (cell > 0.6 ? tone.bone : tone.clay) : tone.bone,
          core < 0.7
            ? 0.16 + 0.3 * cell
            : deep < end + 0.08
              ? 0.82
              : (blood ? 0.36 : 0.5) + 0.3 * (old - 0.5) - 0.2 * dirt,
          1,
        )
        return
      }
      put(
        best - joint - ridge + hewn - (band < 0.22 ? 0.05 : 0),
        stuff.tint,
        band < 0.22
          ? band > 0.14
            ? tone.wax
            : tone.bone
          : dirt > 0.6
            ? tone.earth
            : blood
              ? tone.clay
              : tone.bone,
        band < 0.22
          ? band > 0.14
            ? 0.42
            : 0.6 + 0.2 * Math.sin(a * 9)
          : dirt > 0.6
            ? 0.4 + 0.3 * old
            : blood
              ? 0.3 + 0.2 * old
              : (crack ? 0.36 : raw ? 0.56 : 0.6) + 0.32 * (old - 0.5) - 0.24 * dirt - hewn * 3,
        1,
      )
    },
  )
}
// 二点の間でたるむ道筋。low は中央の下がり。
export const sag = (a: P, b: P, low: number, parts = 8): P[] =>
  Array.from({ length: parts + 1 }, (_, i): P => {
    const q = i / parts
    return [
      a[0] + (b[0] - a[0]) * q,
      a[1] + (b[1] - a[1]) * q,
      a[2] + (b[2] - a[2]) * q - low * 4 * q * (1 - q),
    ]
  })
// 骨に何重にも巻いた綱。u は骨の向き。
export function lashing(p: P, r: number, tall = 0.16, u: P = [0, 0, 1]): Form {
  const l = Math.hypot(...u),
    [a, b, c] = [u[0] / l, u[1] / l, u[2] / l],
    m = r + tall
  return near([p[0] - m, p[1] - m, p[2] - m], [p[0] + m, p[1] + m, p[2] + m], (x, y, z) => {
    const e = x - p[0],
      f = y - p[1],
      g = z - p[2],
      h = e * a + f * b + g * c,
      out = Math.sqrt(Math.max(0, e * e + f * f + g * g - h * h)),
      turn = fract((h + (e + f) * 0.14) / 0.085)
    put(
      Math.max(out - r - 0.05 * Math.sin(turn * Math.PI), Math.abs(h) - tall),
      stuff.tint,
      tone.bone,
      0.26 + 0.34 * Math.sin(turn * Math.PI) ** 2,
      1,
    )
  })
}
// 綱に結んだ祈りの布。古い物ほど色が抜けて千切れている。
export function rags(path: readonly P[], gap: number, seed: number, long = 0.8): Form {
  const list: { p: P; c: number; s: number; long: number; k: number }[] = []
  let left = gap * 0.6
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1]!,
      b = path[i]!,
      l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]),
      way = Math.atan2(b[1] - a[1], b[0] - a[0])
    for (; left < l; left += gap * (0.6 + 0.8 * chance(list.length, 1, seed))) {
      const q = left / l,
        k = list.length
      list.push({
        p: [a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q, a[2] + (b[2] - a[2]) * q],
        c: Math.cos(way),
        s: Math.sin(way),
        long: long * (0.5 + 0.7 * chance(k, 2, seed)),
        k,
      })
    }
    left -= l
  }
  return (x, y, z) => {
    for (const { p, c, s, long: tall, k } of list) {
      const e = x - p[0],
        f = y - p[1],
        h = p[2] - z + 0.03
      if (Math.abs(e) + Math.abs(f) > 1 || h < -0.8 || h > tall + 0.8) continue
      const u = e * c + f * s,
        v = f * c - e * s - 0.05 * Math.sin(h * 7 + k) - 0.05 * h,
        jag = 0.03 * chance(Math.floor(h / 0.09), k, 3) * h
      dye(
        Math.max(Math.abs(u) - 0.085 + jag, Math.abs(v) - 0.024, h - tall, -h) * 0.8,
        chance(k, 9, seed) < 0.2 ? tone.russet : tone.linen,
        0.38 + 0.32 * chance(k, 4, seed) - 0.12 * h,
        0.24,
      )
      put(Math.hypot(u, v, h - 0.03) - 0.065, stuff.tint, tone.linen, 0.4, 1)
    }
  }
}
// 縦に走る腱の束。上下で広がって骨に付き、間は撚れて締まる。r は細い所の太さ。
export function bundle(foot: P, head: P, r: number, seed: number): Form {
  const v: P = [head[0] - foot[0], head[1] - foot[1], head[2] - foot[2]],
    l = Math.hypot(...v),
    m = r * 2.4,
    lo = (k: 0 | 1 | 2) => Math.min(foot[k], head[k]) - m,
    hi = (k: 0 | 1 | 2) => Math.max(foot[k], head[k]) + m
  return near([lo(0), lo(1), lo(2)], [hi(0), hi(1), hi(2)], (x, y, z) => {
    const px = x - foot[0],
      py = y - foot[1],
      pz = z - foot[2],
      t = clamp((px * v[0] + py * v[1] + pz * v[2]) / (l * l)),
      e = px - v[0] * t,
      f = py - v[1] * t,
      g = pz - v[2] * t,
      s = t * l,
      out = Math.hypot(e, f, g),
      turn = Math.atan2(f, e) + s * 0.5,
      end = Math.min(s, l - s),
      wide = r * (1 + 0.42 * step(0.8, 0, end) + 0.35 * Math.sin(t * Math.PI)),
      cord = Math.abs(Math.sin(turn * 3.5)),
      line = grain(s * 1.6, turn * 3, seed),
      dry = step(1.6, 0.2, end)
    put(
      (out - wide * (0.84 + 0.2 * cord ** 0.6)) * 0.85,
      stuff.tint,
      // 骨に付く端ほど白く、中ほどは赤みが残る。
      line + dry * 0.5 > 0.66 ? tone.pallor : cord < 0.24 ? tone.gore : tone.flesh,
      0.2 + 0.26 * cord + 0.2 * line * dry,
      1,
    )
  })
}
// 根元から倒した座標で形を置く。angle は +x への傾き。
export const leaned = (at: P, angle: number) => {
  const c = Math.cos(angle),
    s = Math.sin(angle)
  return {
    // 立っていた時の点が、倒れた後にある所。
    to: ([x, y, z]: P): P => [
      at[0] + (x - at[0]) * c + z * s,
      y + at[1],
      at[2] + z * c - (x - at[0]) * s,
    ],
    form:
      (form: Form): Form =>
      (x, y, z) => {
        const p = x - at[0],
          q = z - at[2]
        form(at[0] + p * c - q * s, y - at[1], p * s + q * c)
      },
  }
}
