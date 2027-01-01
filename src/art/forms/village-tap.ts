import { chance, cloud, fract, grain } from '../grain.ts'
import { wrap, type Part } from '../part.ts'
import { box, dye, put, rod, stuff } from '../shapes.ts'
import { special, tone } from '../tones.ts'
import { knotted } from './cloth.ts'
import { curve, join } from './relics.ts'
import { upheave } from './upheave.ts'
import { coil, vessel } from './veins.ts'
import type { Form } from '../bake.ts'

type P = readonly [number, number, number]
// 塔の足元で、村の者が血を汲んだ口。曲がった骨に管を巻き、先を石の鉢の上へ垂らす。
// 血の来ない間は管が萎び、夜は膨らんで光り、汲みすぎると縄を押し広げて張り切る。+y が見る側。
const mouth: P = [0, 0.34, 1.12]
const post: Form = (() => {
  const path = curve(
    [
      [0.02, -0.5, -0.5],
      [0, -0.52, 0.7],
      [-0.03, -0.46, 1.6],
      [0, -0.2, 2.15],
      [0.02, 0.16, 2.2],
    ],
    4,
  )
  return (x, y, z) => {
    let best = 1e9
    for (let i = 1; i < path.length; i++) {
      const t = i / path.length
      best = Math.min(best, rod(x, y, z, path[i - 1]!, path[i]!, 0.17 - 0.09 * t, 0.165 - 0.09 * t))
    }
    if (best > 0.5) return
    const ring = Math.min(Math.abs(z - 0.62), Math.abs(z - 1.5)) < 0.06
    put(
      best - (ring ? 0.03 : 0) - 0.012 * Math.sin(z * 7),
      stuff.tint,
      ring ? tone.wax : tone.bone,
      ring ? 0.4 : 0.6 + 0.3 * (cloud(z * 1.4, x * 4, 3) - 0.5) - 0.3 * Math.max(0, 0.4 - z),
      1,
    )
  }
})()
// 縁の擦り減った石の鉢。底に、溜まった血か、乾いた輪染みがある。
const basin =
  (level: number): Form =>
  (x, y, z) => {
    const l = Math.hypot(x, y - 0.4),
      a = Math.atan2(y - 0.4, x),
      worn = 0.05 * Math.max(0, cloud(a * 1.7, 3, 5) - 0.4),
      wide = 0.56 + 0.1 * Math.min(1, Math.max(0, z / 0.5))
    if (l > 1.2) return
    put(
      Math.max(l - wide - 0.02 * grain(a * 4, z * 6, 2), z - 0.52 + worn, 0.2 - z, 0.44 - l) * 0.9,
      stuff.dressed,
      a,
      z,
      0.4 + 0.2 * chance(Math.round(a * 3), 1, 4),
    )
    put(
      Math.max(l - 0.36 - 0.1 * grain(a * 3, z * 5, 7), z - 0.26, -0.3 - z),
      stuff.dressed,
      a,
      z,
      0.2,
    )
    const flow = grain(x * 7, y * 7, 4)
    put(
      Math.max(l - 0.5, z - (level ? 0.4 : 0.27), 0.18 - z),
      stuff.tint,
      level ? (flow > 0.74 ? special.blaze : flow > 0.4 ? special.vein : special.ember) : tone.gore,
      level ? 0 : 0.16 + 0.24 * fract(l * 5),
      1,
    )
    // 縁を越えて流れた古い筋。
    if (Math.abs(l - wide) < 0.12 && cloud(a * 4, 2, 9) > 0.6)
      dye(Math.max(l - wide - 0.02, 0.2 - z, z - 0.5 + worn), tone.gore, 0.26, 0.2)
  }
const feed = (level: number): Form => {
  // 塔から来て柱に巻き、腱の輪をくぐって鉢の上へ垂れる。
  const slack = level ? 0 : 0.2
  const path: P[] = [
    [0.2, -1.5, 2.9 - slack],
    [0.24, -0.95, 2.36 - slack],
    ...coil(0.25, 1.86, 1.28, 0.75, 1.2).map(([x, y, z]): P => [x, y - 0.5, z]),
    [0.2, -0.1, 1.72 - slack * 1.6],
    [0.05, 0.16, 1.62 - slack * 1.8],
    mouth,
  ]
  const r = [0.05, 0.095, 0.135][level]!
  if (level)
    return join(
      vessel({ path: curve(path, 2), r, end: r * 0.8, seed: 3 + level, tie: 'band' }),
      (x, y, z) => {
        // 血の透ける袋と、口から落ちる滴。
        const u = x - 0.04,
          v = y - 0.2,
          w = z - 1.44,
          swell = level === 2 ? 0.25 : 0.17
        const d = (Math.hypot(u / swell, v / swell, w / (swell * 1.25)) - 1) * swell
        if (d < 0.2) {
          const flow = grain(x * 9, y * 9, z * 7),
            net = Math.abs(fract(Math.atan2(v, u) * 1.1 + w * 1.6) - 0.5) < 0.06
          put(
            d - (net ? 0.02 : 0),
            stuff.tint,
            net
              ? tone.gore
              : flow > 0.72
                ? special.blaze
                : flow > 0.34
                  ? special.vein
                  : special.ember,
            net ? 0.4 : 0,
            1,
          )
        }
        for (let i = 0; i < level * 2; i++) {
          const h = 0.98 - i * 0.16
          put(Math.hypot(x, y - 0.36, (z - h) * 0.55) - 0.028, stuff.tint, special.vein, 0, 1)
        }
      },
    )
  return (x, y, z) => {
    let best = 1e9,
      at = 0
    for (let i = 1; i < path.length; i++) {
      const d = rod(x, y, z, path[i - 1]!, path[i]!, 0, 0)
      if (d < best) {
        best = d
        at = i
      }
    }
    const fold = 0.014 * Math.sin(at * 2.3) + 0.016 * Math.sin(Math.atan2(y, z) * 6 + at)
    dye(best - 0.055 - fold, tone.gore, 0.42 + 0.34 * cloud(x * 3, z * 3, 5), 0.3)
  }
}
// 汲む者が使った椀。骨の釘に、ひとつずつ掛けてある。
const cups: Form = (x, y, z) => {
  for (const [i, dx, h] of [
    [0, -0.2, 1.0],
    [1, 0.19, 0.86],
  ] as const) {
    const u = x - dx,
      v = y + 0.36,
      w = z - h,
      l = Math.hypot(u, w)
    put(
      Math.max(l - 0.12, Math.abs(v) - 0.05, 0.03 - v - l * 0.3),
      stuff.tint,
      i ? tone.timber : tone.bone,
      0.5,
      1,
    )
    put(rod(x, y, z, [dx, -0.42, h + 0.12], [dx * 0.4, -0.5, h + 0.3], 0.012), stuff.rope, z, 0)
  }
}
const tap = (level: number): Part => ({
  lo: [-0.95, -1.65, -0.4],
  hi: [0.95, 1.25, 3.05],
  form: wrap(
    join(
      post,
      basin(level),
      feed(level),
      cups,
      upheave({ x: 0, y: -0.45, rx: 0.26, ry: 0.26, reach: 0.42, high: 0.2, seed: 6, paved: true }),
      (x, y, z) => {
        knotted(x, y + 0.47, z - 0.98, 0.2, 0.5, 9, true)
      },
    ),
  ),
  slack: 0.08,
  growth: { moss: 0.08, seed: 3 },
  solids: [
    { x: 0, y: -0.5, w: 0.4, d: 0.4, z0: 0, z1: 2.4, look: false, stuff: 'flesh' },
    { x: 0, y: 0.4, w: 1.1, d: 1.1, z0: 0, z1: 0.55, look: false, stuff: 'stone' },
  ],
  ...(level && {
    glows: [
      {
        x: 0,
        y: 0.5,
        z: 1.3,
        kind: 'blood',
        power: 0.7 + level * 0.35,
        reach: 6 + level * 1.5,
        flame: 0,
      },
    ],
  }),
})
export const tapLimp = tap(0)
export const tapFull = tap(1)
export const tapTaut = tap(2)

// 向かい合う二羽の鳥。前の持ち主の家と、その床下にだけある印。横幅が約0.8 m。
const birds = (u: number, v: number) => {
  const one = (s: number) => {
    const x = s * u - 0.22,
      y = v
    return Math.min(
      // 胴、首と頭、くちばし、上げた尾、脚。
      (Math.hypot(x / 1.6, y) - 0.085) * 1.1,
      rod(x, y, 0, [-0.1, 0.03, 0], [-0.13, 0.15, 0], 0.045, 0.05),
      rod(x, y, 0, [-0.15, 0.16, 0], [-0.21, 0.13, 0], 0.024, 0.012),
      rod(x, y, 0, [0.1, 0.03, 0], [0.2, 0.17, 0], 0.04, 0.03),
      rod(x, y, 0, [0, -0.06, 0], [0, -0.2, 0], 0.02),
      rod(x, y, 0, [-0.06, -0.2, 0], [0.06, -0.2, 0], 0.018),
    )
  }
  return Math.min(one(1), one(-1))
}
// 床の上げ戸。白い木で二羽の鳥を嵌めてあり、鍵穴の周りだけが手の脂で黒い。
export const floorHatch: Part = {
  lo: [-0.66, -0.66, -0.08],
  hi: [0.66, 0.66, 0.18],
  form: wrap((x, y, z) => {
    const plank = Math.round(x / 0.27),
      u = Math.abs(x - plank * 0.27),
      rim = Math.max(Math.abs(x), Math.abs(y)),
      frame = rim > 0.54,
      mark = birds(x, y - 0.12) < 0,
      touched = Math.hypot(x, y + 0.34) < 0.17
    const gap = !frame && u > 0.12 ? 0.03 : frame && rim < 0.57 ? 0.04 : 0
    put(
      box(x, y, z, 0.64, 0.64, frame ? 0.1 : 0.075) + gap,
      stuff.tint,
      mark ? tone.bone : tone.timber,
      mark
        ? 0.6 + 0.2 * grain(x * 6, y * 6, 1)
        : (touched ? 0.18 : frame ? 0.34 : 0.56) +
            0.22 * grain(x * 14, y * 2.2, plank) +
            0.1 * chance(plank, 3, 1) -
            (gap ? 0.3 : 0),
      1,
    )
    put(box(x, y + 0.34, z - 0.08, 0.09, 0.1, 0.022), stuff.iron, 0, 0, 0.7)
    put(box(x, y + 0.35, z - 0.1, 0.018, 0.04, 0.012), stuff.tint, tone.iron, 0.02, 1)
    put(Math.hypot(Math.hypot(x - 0.3, y + 0.34) - 0.09, z - 0.1) - 0.02, stuff.iron, 0, 0, 0.8)
  }),
  slack: 0.05,
}
// 戸口と、床下の梯子の前に敷いた石。同じ二羽の鳥を彫り、白い石を嵌めてある。
export const birdStone: Part = {
  lo: [-0.72, -0.56, -0.12],
  hi: [0.72, 0.56, 0.08],
  form: wrap((x, y, z) => {
    const mark = birds(x, y) < 0,
      worn = 0.05 * cloud(x * 3, y * 3, 6),
      edge = 0.05 * cloud(x * 5, y * 5, 2)
    put(
      Math.max(
        Math.abs(x) - 0.68 + edge,
        Math.abs(y) - 0.5 + edge,
        Math.abs(z + 0.04) - 0.08 + worn * 0.5,
      ),
      stuff.tint,
      mark ? tone.bone : tone.stone,
      mark ? 0.72 - worn * 2 : 0.4 + 0.24 * cloud(x * 7, y * 7, 4) - worn,
      1,
    )
  }),
  slack: 0.05,
}

// 焼け跡の一枚だけ、切り口も釘も新しい。片端がわずかに浮いている。
export const looseBoard: Part = {
  lo: [-0.86, -0.39, -0.06],
  hi: [0.96, 0.39, 0.34],
  form: wrap((x, y, z) => {
    const u = z - 0.13 - x * 0.125,
      fibre = grain(x * 1.8, y * 16, 3),
      split = Math.abs(y - 0.05 + 0.045 * x) < 0.012 && x > 0.43
    // 持ち上がった木口の奥に、煤で黒い床下が覗く。
    put(box(x - 0.34, y, z - 0.015, 0.56, 0.2, 0.03), stuff.tint, tone.timber, 0.045, 1)
    put(
      box(x, y, u, 0.77, 0.19, 0.05) + (split ? 0.055 : 0),
      stuff.tint,
      tone.hay,
      (x > 0.7 ? 0.87 : 0.73) + 0.18 * fibre,
      1,
    )
    for (const side of [-1, 1]) {
      put(
        box(x, y + 0.28 * side, z - 0.024, 0.8, 0.076, 0.034),
        stuff.tint,
        tone.timber,
        0.2 + 0.11 * fibre,
        1,
      )
      put(box(x + 0.6, y + 0.11 * side, u - 0.046, 0.034, 0.034, 0.024), stuff.iron, 0, 0, 0.8)
    }
  }),
  slack: 0.04,
}
