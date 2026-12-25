import { build, dwelling, join, move, within, type Bit, type Shape } from '../bits.ts'
import { hit } from '../bake.ts'
import { chance, clamp, cloud, fract, grain } from '../grain.ts'
import type { House } from '../house.ts'
import type { Part, Solid } from '../part.ts'
import { box, dye, egg, hull as solid, put, rod, stuff } from '../shapes.ts'
import { tone } from '../tones.ts'
import { hull } from './marsh.ts'
import { blockwork, flags, wall } from './stonework.ts'
import {
  beam,
  deck,
  floorOf,
  net,
  pent,
  poles,
  ropes,
  steps,
  wraps,
  type P,
  type Pole,
} from './timberwork.ts'

const TAU = Math.PI * 2,
  half = Math.PI / 2
const pile = (x: number, y: number, z1: number, r = 0.12, lean = 0.04): Pole => ({
  a: [x, y, -1.6],
  b: [x + lean, y - lean, z1],
  r,
  t: r * 0.9,
})

// ---- 沈んだ家 ----
// 水から出た屋根。棟に歩み板を通し、軒の台から斜めの板で上がる。
// 棟の両端 (x=±long, z=ridge) は桟橋や roofBridge とつなぐ。
type Roof = {
  long: number
  deep: number
  pitch: number
  // 軒の高さ。
  eave: number
  roof: NonNullable<House['roof']>
  seed: number
  // 上がり板の位置と向き。
  climbs: readonly { x: number; side: 1 | -1 }[]
  sag?: number
  tilt?: number
  ruin?: House['ruin']
  gone?: readonly number[]
  dormer?: number
  chimney?: boolean
  more?: Bit
}
function roofSunken(o: Roof, lo: P, hi: P, moss: number): Part {
  const tall = 2.5,
    down = o.eave - tall,
    tan = Math.tan(o.pitch),
    crest = o.eave + o.deep * tan,
    tilt = o.tilt ?? 0,
    top = crest + 0.26 - (o.sag ?? 0) * 0.5
  const { form } = dwelling({
    long: o.long,
    deep: o.deep,
    floors: 1,
    tall,
    pitch: o.pitch,
    sag: o.sag ?? 0.12,
    seed: o.seed,
    base: 'plaster',
    roof: o.roof,
    openings: [
      { side: 1, u: 0.3, z: 1.2, w: 0.9, h: 0.9, fit: 'boarded' },
      { side: 3, u: -0.4, z: 1.2, w: 0.9, h: 0.9, fit: 'dim' },
    ],
    ...(o.ruin ? { ruin: o.ruin.map(([a, b, c, r]) => [a, b, c - down, r] as const) } : {}),
    ...(o.dormer === undefined ? {} : { dormer: o.dormer }),
    ...(o.chimney ? { chimney: true } : {}),
  })
  // 傾いた棟では、短い板を横に並べて段を板の継ぎ目に合わせる。
  const walk = {
    x0: -o.long - 0.35,
    x1: o.long + 0.35,
    y0: -0.45,
    y1: 0.45,
    z: top,
    along: o.tilt ? 'x' : 'y',
    wide: 0.3,
    thick: 0.09,
    seed: o.seed,
    rag: o.tilt ? 0.16 : 0.5,
  } as const
  // 屋根の面に沿う板。桟を打って滑りを止める。
  const ramps = o.climbs.map(({ x, side }): Bit => {
    const y1 = o.deep + 0.55,
      z1 = crest - y1 * tan + 0.34,
      run = y1 - 0.3
    return {
      form: move(
        {
          form: join((p, q, r) => {
            const line = (p / run) * (top - z1),
              h = (r - line) * Math.cos(Math.atan2(top - z1, run))
            const n = Math.floor((q + 0.5) / 0.33),
              e = fract((q + 0.5) / 0.33) * 0.33
            put(
              Math.max(
                Math.abs(q) - 0.49,
                Math.abs(h + 0.03) - 0.035,
                0.02 - Math.min(e, 0.33 - e),
                -p - 0.12 * chance(n, 1, o.seed),
                p - run - 0.2,
              ),
              stuff.plank,
              p,
              q,
              0.3 + 0.5 * chance(n, 2, o.seed),
            )
            put(
              Math.max(
                Math.abs(q) - 0.44,
                Math.abs(h - 0.02) - 0.045,
                Math.abs(fract(p / 0.44) - 0.5) * 0.44 - 0.045,
                -p,
                p - run,
              ),
              stuff.timber,
              q,
              p,
              0.8,
            )
          }),
        },
        x,
        side * y1,
        z1,
        -side * half,
      ).form,
      floors: [
        {
          x,
          y: side * (0.3 + run / 2),
          w: run + 0.1,
          d: 1,
          z: (z1 + top) / 2 + 0.03,
          rise: top - z1,
          turn: -side * half,
          stuff: 'wood',
        },
        { x, y: side * (y1 + 0.42), w: 1.3, d: 0.95, z: z1 + 0.02, stuff: 'wood' },
      ],
      solids: [],
    }
  })
  const landings = o.climbs.map(({ x, side }): Shape => {
    const y1 = o.deep + 0.55,
      z = crest - y1 * tan + 0.36
    return join(
      deck({
        x0: x - 0.65,
        x1: x + 0.65,
        y0: Math.min(side * y1, side * (y1 + 0.9)),
        y1: Math.max(side * y1, side * (y1 + 0.9)),
        z,
        along: 'x',
        seed: o.seed + 3,
      }),
      poles([
        pile(x - 0.55, side * (y1 + 0.75), z + 0.5, 0.1),
        pile(x + 0.55, side * (y1 + 0.75), z - 0.05, 0.1),
        {
          a: [x - 0.7, side * (y1 + 0.72), z - 0.16],
          b: [x + 0.72, side * (y1 + 0.72), z - 0.16],
          r: 0.07,
        },
      ]),
      wraps([{ p: [x - 0.53, side * (y1 + 0.75), z - 0.12], r: 0.12, h: 0.2 }]),
    )
  })
  // 屋根の下は通れない。棟へ向けて細くなる箱を重ねる。
  const body: Solid[] = [
    { x: 0, y: 0, w: o.long * 2, d: o.deep * 2 + 0.1, z0: -2, z1: o.eave, stuff: 'wood' },
  ]
  for (let i = 0; i < 4; i++) {
    const z0 = o.eave + ((crest - o.eave) * i) / 4.4,
      z1 = o.eave + ((crest - o.eave) * (i + 1)) / 4.4
    body.push({
      x: 0,
      y: 0,
      w: o.long * 2 + 0.5,
      d: (2 * (crest - z1)) / tan - 0.1,
      z0,
      z1,
      stuff: 'soft',
    })
  }
  const inside: Bit = {
    form: join(
      form === undefined ? () => undefined : move({ form }, 0, 0, down).form,
      deck({ ...walk, ...(o.gone ? { gone: o.gone } : {}) }),
      // 歩み板を載せる鞍形の木。
      ...Array.from({ length: Math.ceil(o.long / 0.9) * 2 + 1 }, (_, i) => {
        const x = -o.long + (i * 2 * o.long) / (Math.ceil(o.long / 0.9) * 2)
        return beam(x - 0.05, -0.5, top - 0.17, x + 0.05, 0.5, top - 0.05, stuff.timber, 0.5)
      }),
    ),
    floors: [floorOf(walk)],
    solids: body,
  }
  const bits = [inside, ...ramps, { form: join(...landings) }, ...(o.more ? [o.more] : [])]
  return build(lo, hi, tilt ? bits.map((b) => move(b, 0, 0, 0, 0, tilt)) : bits, {
    moss,
    ivy: 0.05,
    seed: o.seed,
  })
}
export const roofSunkenA = (): Part =>
  roofSunken(
    {
      long: 3.3,
      deep: 2.6,
      pitch: 0.7,
      eave: 0.75,
      roof: 'shingle',
      seed: 71,
      sag: 0.14,
      climbs: [{ x: -1.9, side: 1 }],
      ruin: [[1.7, 1.35, 1.6, 0.85]],
    },
    [-4.1, -3.4, -0.6],
    [4.1, 4.3, 3.9],
    0.6,
  )
export const roofSunkenB = (): Part =>
  roofSunken(
    {
      long: 2.5,
      deep: 2.45,
      pitch: 0.74,
      eave: 0.62,
      roof: 'thatch',
      seed: 78,
      sag: 0.2,
      climbs: [
        { x: 0.9, side: 1 },
        { x: -1.1, side: -1 },
      ],
      ruin: [[-1.6, 1.1, 1.9, 0.7]],
    },
    [-3.4, -4.1, -0.6],
    [3.4, 4.1, 4],
    0.75,
  )
// 棟が傾いて片側が深く沈んだ瓦屋根。煙突だけがまっすぐ残る。
export const roofSunkenC = (): Part =>
  roofSunken(
    {
      long: 3.8,
      deep: 2.5,
      pitch: 0.72,
      eave: 0.85,
      roof: 'slate',
      seed: 85,
      sag: 0.1,
      tilt: 0.13,
      dormer: 1.7,
      climbs: [{ x: -1.6, side: -1 }],
      ruin: [[-2.9, 1.5, 1.7, 0.8]],
    },
    [-4.6, -4.1, -0.6],
    [4.6, 3.3, 4.4],
    0.5,
  )

// 1階が水に沈み、2階だけが残る家。窓を戸口に広げ、桟橋の高さ z=0.9 から入る。
export function houseSunken(): Part {
  const tall = 2.7,
    down = 0.9 - tall
  const whole = dwelling({
    long: 3.3,
    deep: 2.4,
    floors: 2,
    tall,
    jetty: 0.4,
    pitch: 1,
    sag: 0.42,
    lean: 0.045,
    seed: 92,
    chimney: true,
    roof: 'slate',
    dormer: -1.4,
    plan: ['水の下の部屋', { cut: 'x', at: 0.45, door: 0.5, wide: 1.15, a: '寝室', b: '物置' }],
    ruin: [
      [2.7, -1.5, 5.9, 1.5],
      [3.6, -2.7, 5.6, 1.3],
    ],
    openings: [
      { side: 0, u: -0.6, z: tall + 0.1, w: 1.15, h: 2.05, fit: 'open' },
      { side: 0, u: -2.3, z: tall + 0.95, w: 0.9, h: 1.05, fit: 'open' },
      { side: 0, u: 1.8, z: tall + 0.95, w: 0.95, h: 1.05, fit: 'boarded' },
      { side: 1, u: 0.1, z: tall + 0.95, w: 0.95, h: 1.05, fit: 'open' },
      { side: 2, u: -1.5, z: tall + 0.95, w: 0.95, h: 1.05, fit: 'dim' },
      { side: 0, u: -2.2, z: 1, w: 1.1, h: 0.9, fit: 'boarded' },
      { side: 1, u: 0.2, z: 1, w: 1.1, h: 0.9, fit: 'dim' },
      { side: 3, u: 0.2, z: 1, w: 1.1, h: 0.9, fit: 'boarded' },
    ],
  })
  // 沈んだ階の部屋と置き場は使わせない。
  const dry = (z: number) => z > tall - 0.5
  const upper: Bit = {
    ...whole,
    rooms: whole.rooms!.filter((r) => dry(r.z)),
    nooks: whole.nooks!.filter((n) => dry(n.z)),
    gaps: whole.gaps!.filter((g) => dry(g.z)),
    floors: whole.floors!.filter((f) => dry(f.z)),
  }
  const front = {
    x0: -1.9,
    x1: 0.75,
    y0: 2.72,
    y1: 4.05,
    z: 0.94,
    along: 'x',
    seed: 4,
    short: [2],
  } as const
  return build(
    [-4.3, -3, -0.6],
    [4.3, 4.4, 8.5],
    [
      move(upper, 0, 0, down),
      {
        form: join(
          deck(front),
          poles([
            pile(-1.75, 3.9, 2.1),
            pile(0.6, 3.9, 0.9),
            { a: [-2, 3.88, 0.74], b: [0.9, 3.88, 0.76], r: 0.08 },
            { a: [-2.95, 3.35, 2.9], b: [-2.2, 2.95, 0.2], r: 0.07 },
          ]),
          wraps([
            { p: [-1.72, 3.88, 0.78], r: 0.14, h: 0.24 },
            { p: [0.62, 3.88, 0.76], r: 0.14, h: 0.24 },
          ]),
          // 入口を示す、窓から下げた布。
          (x, y, z) => {
            const w = 0.1 * Math.sin(z * 3 + x * 2)
            dye(
              Math.max(
                box(x + 2.3, y - 2.95 - w * 0.4, z - 1.45, 0.36, 0.03, 0.5),
                cloud(x * 4, z * 3, 2) > 0.62 && z < 1.3 ? 0.05 : -1,
              ) * 0.8,
              tone.linen,
              0.45 + 0.8 * w,
              0.2,
            )
          },
        ),
        floors: [floorOf(front)],
      },
    ],
    { moss: 0.62, ivy: 0.16, seed: 92 },
  )
}

// 沈んだ礼拝堂。床は z=0、身廊の天井は 6 m。水がある間は塔の上の戸口 z=6.5 から入り、
// 石段を下りて身廊へ出る。身廊の中央は楔のために空ける。
export function chapelSunken(): Part {
  const x0 = -6.4,
    x1 = 2,
    y = 3.35,
    tall = 6,
    thick = 0.5,
    pitch = 0.92
  const crest = tall + y * Math.tan(pitch)
  const lancets = [1.35, 3.6, 5.85].map(
    (u) => ({ u, z: 2.1, w: 0.85, h: 2.7, arch: 'point', fit: 'lead' }) as const,
  )
  const tx = x1 + 2.35,
    r = 2.35,
    high = 9.6,
    belfry = 6.55
  const nave: Bit[] = [
    wall({
      a: [x0, y - thick / 2],
      b: [x1, y - thick / 2],
      z0: -0.6,
      z1: tall,
      thick,
      seed: 3,
      damp: 4.4,
      tall: 0.46,
      wide: 0.9,
      holes: [
        lancets[0]!,
        { u: 3.6, z: 0, w: 1.3, h: 2.5, arch: 'point', open: true },
        lancets[2]!,
      ],
    }),
    wall({
      a: [x1, -y + thick / 2],
      b: [x0, -y + thick / 2],
      z0: -0.6,
      z1: tall,
      thick,
      seed: 5,
      damp: 4.4,
      tall: 0.46,
      wide: 0.9,
      holes: lancets.map((h) => ({ ...h, u: h.u + 0.6 })),
    }),
    wall({
      a: [x0 + thick / 2, -y],
      b: [x0 + thick / 2, y],
      z0: -0.6,
      z1: crest,
      thick,
      seed: 7,
      damp: 4.4,
      tall: 0.46,
      wide: 0.9,
      holes: [{ u: y, z: 1.9, w: 1.7, h: 3.7, arch: 'point', fit: 'lead' }],
      drop: (u) => Math.max(0, Math.abs(u - y) * Math.tan(pitch) - 0.2),
    }),
    wall({
      a: [x1 - thick / 2, y],
      b: [x1 - thick / 2, -y],
      z0: -0.6,
      z1: crest,
      thick,
      seed: 9,
      damp: 4.4,
      tall: 0.46,
      wide: 0.9,
      holes: [{ u: y, z: 0, w: 1.5, h: 2.6, arch: 'point', open: true }],
      drop: (u) => Math.max(0, Math.abs(u - y) * Math.tan(pitch) - 0.2),
    }),
  ]
  const pier: Shape[] = []
  for (const s of [1, -1])
    for (const x of [-6.1, -3.95, -1.7, 0.5])
      if (!(s > 0 && x === -3.95) && !(s > 0 && x === -1.7))
        pier.push(
          blockwork(
            x - 0.3,
            x + 0.3,
            s > 0 ? y - 0.05 : -y - 0.75,
            s > 0 ? y + 0.75 : -y + 0.05,
            -0.6,
            2.6,
            12,
          ),
          blockwork(
            x - 0.26,
            x + 0.26,
            s > 0 ? y - 0.05 : -y - 0.42,
            s > 0 ? y + 0.42 : -y + 0.05,
            2.6,
            4.8,
            14,
          ),
        )
  const slate = (s: number): Shape =>
    pent({
      x0: x0 - 0.25,
      x1: x1 + 0.05,
      y0: 0,
      z0: crest + 0.18,
      y1: s * (y + 0.4),
      z1: tall - 0.4 * Math.tan(pitch) + 0.18,
      cover: 'slate',
      seed: 6 + s,
      holes:
        s > 0
          ? [
              [-3.2, 2.6, 1.7],
              [-1.9, 3.7, 1.1],
            ]
          : [[-0.4, 1.4, 0.9]],
    })
  // 穴の周りを除き、屋根の裏は暗い面にまとめる。
  const attic =
    (form: Shape): Shape =>
    (x, wy, z) => {
      form(x, wy, z)
      if (hit.d >= 0 || z > crest + 0.1 - Math.abs(wy) * Math.tan(pitch)) return
      if (Math.hypot(x + 2.8, wy - 2, z - 8.5) < 3 || Math.hypot(x + 0.4, wy + 0.9, z - 9.4) < 1.7)
        return
      put(hit.d - 1e-4, stuff.dark)
    }
  const truss = (x: number): Pole[] => [
    { a: [x, -y + 0.3, tall - 0.1], b: [x, y - 0.3, tall - 0.1], r: 0.13 },
    { a: [x, -y + 0.3, tall], b: [x, -0.05, crest - 0.25], r: 0.1 },
    { a: [x, y - 0.3, tall], b: [x, 0.05, crest - 0.25], r: 0.1 },
    { a: [x, 0, tall], b: [x, 0, crest - 0.4], r: 0.1 },
  ]
  // 塔。四隅の踊り場をつないで、壁沿いに5回曲がって登る。
  const q = r - thick,
    l = tx - r,
    e = tx + r,
    c = q - 0.48,
    run = 2 * c - 0.96,
    pace = belfry / 5
  const corners = [
    [-c, c],
    [c, c],
    [c, -c],
    [-c, -c],
  ] as const
  const flight = (i: number): Bit => {
    const own = landing(i)
    return {
      ...own,
      form: within([l + thick, -q, i * pace - 0.4], [e - thick, q, (i + 1) * pace + 0.1], own.form),
    }
  }
  const landing = (i: number): Bit => {
    const [ax, ay] = corners[i % 4]!,
      [bx, by] = corners[(i + 1) % 4]!,
      ux = Math.sign(bx - ax),
      uy = Math.sign(by - ay),
      turn = Math.atan2(uy, ux),
      z0 = i * pace,
      n = 6
    const sx = tx + ax + ux * 0.48,
      sy = ay + uy * 0.48
    return {
      form: (x, wy, z) => {
        const p = (x - sx) * ux + (wy - sy) * uy,
          v = (wy - sy) * ux - (x - sx) * uy,
          h = z - z0
        const line = (p / run) * pace
        const far = Math.max(
          -p - 0.96,
          p - run - 0.96,
          Math.abs(v) - 0.5,
          Math.abs(h - pace / 2) - pace,
        )
        if (far > 0.5) {
          put(far, stuff.stone)
          return
        }
        const k = clamp(Math.floor((p / run) * n), -1, n),
          up = k < 0 ? 0 : k >= n ? pace : ((k + 1) / n) * pace
        const worn = 0.03 * (1 - Math.min(1, Math.abs(v) / 0.3))
        const slab = i && p < 0 ? 0.28 : 0.34
        put(
          Math.max(
            h - up + worn,
            p < 0 ? (i ? -slab - h : 1) : Math.min(line, pace) - 0.36 - h,
            -p - (i ? 0.96 : 0),
            p - run - 0.96,
            Math.abs(v) - 0.49,
          ) * 0.9,
          stuff.stone,
          v,
          p,
          k >= 0 && k < n && fract((p / run) * n) < 0.12 ? -1 : 0.2 + 0.5 * chance(k, i, 4),
        )
      },
      floors: [
        {
          x: sx + (ux * run) / 2,
          y: sy + (uy * run) / 2,
          w: run,
          d: 0.98,
          z: z0 + pace / 2 + 0.06,
          rise: pace,
          turn,
          stuff: 'stone',
        },
        { x: tx + bx, y: by, w: 0.98, d: 0.98, z: z0 + pace, stuff: 'stone' },
      ],
    }
  }
  const gate = { u: r, z: belfry, w: 1.2, h: 2.3, arch: 'point', open: true } as const,
    louver = { u: r, z: 7.2, w: 1.1, h: 1.8, arch: 'point' } as const
  const side = (
    a: readonly [number, number],
    b: readonly [number, number],
    seed: number,
    holes: NonNullable<Parameters<typeof wall>[0]['holes']>,
    drop: (u: number) => number,
  ) =>
    wall({ a, b, z0: -0.6, z1: high, thick, seed, damp: 4.4, tall: 0.46, wide: 0.9, holes, drop })
  const i = thick / 2
  const tower: Bit[] = [
    side(
      [l, r - i],
      [e, r - i],
      21,
      [gate, { u: r, z: 3.4, w: 0.4, h: 1.3, arch: 'point' }],
      (u) => 0.4 * Math.max(0, u - 3),
    ),
    side(
      [e - i, r],
      [e - i, -r],
      23,
      [gate, { u: r, z: 3, w: 0.4, h: 1.3, arch: 'point' }],
      (u) => 1.3 * Math.max(0, u - 2.4),
    ),
    side([e, -r + i], [l, -r + i], 25, [louver], (u) => Math.max(0, 1.7 - Math.abs(u - 0.6) * 1.2)),
    side(
      [l + i, -r],
      [l + i, r],
      27,
      [{ u: r, z: 0, w: 1.5, h: 2.6, arch: 'point', open: true, plain: true }, louver],
      () => 0,
    ),
  ]
  const top: Bit = {
    form: join(
      // 鐘楼の床。階段の上は開ける。
      (x, wy, z) => {
        const p = x - tx
        const d = box(p, wy, z - belfry + 0.1, q + 0.05, q + 0.05, 0.1)
        if (d > 0.5) return
        const open = Math.min(
          Math.max(-(wy - c + 0.5), p - c + 0.5),
          Math.max(-(-p - c + 0.5), -(wy + c - 0.5)),
        )
        const n = Math.floor(wy / 0.3)
        put(
          Math.max(d, -open) + (fract(wy / 0.3) < 0.1 ? 0.03 : 0),
          stuff.plank,
          p,
          wy,
          0.2 + 0.6 * chance(n, 3, 2),
        )
      },
      // 尖った屋根は骨組みを残して片側が落ちている。
      (x, wy, z) => {
        const p = x - tx,
          h = z - high + 0.15
        if (h < -0.8 || h > 4.4) return
        const a = Math.max(Math.abs(p), Math.abs(wy)),
          roof = (a - (r + 0.25) * (1 - h / 4.2)) * 0.84,
          across = Math.abs(p) > Math.abs(wy) ? wy : p
        if (roof > 0.3 || roof < -0.5) {
          put(Math.max(roof, -roof - 0.12), stuff.slate)
          return
        }
        const row = Math.floor(h / 0.3),
          k = across / 0.36 + row * 0.5,
          f = 1 - fract(h / 0.3),
          id = chance(Math.floor(k), row, 7)
        const lost = 2.3 + (cloud(p, wy, h) - 0.5) * 1.8 - Math.hypot(p - 1.4, wy + 0.4, h - 1.8)
        put(
          Math.max(roof - 0.03 * f, -roof - 0.12, -h, lost),
          stuff.slate,
          fract(k),
          f,
          clamp(0.5 + (id - 0.5) * 0.6),
        )
      },
      poles([
        ...(
          [
            [1, 1],
            [1, -1],
            [-1, 1],
            [-1, -1],
          ] as const
        ).map(([a, b]): Pole => ({
          a: [tx + a * (r + 0.05), b * (r + 0.05), high - 0.2],
          b: [tx, 0, high + 3.9],
          r: 0.09,
          t: 0.07,
        })),
        { a: [tx + r, 0, high - 0.1], b: [tx + 0.2, 0, high + 3.4], r: 0.07 },
        { a: [tx - q, 0.35, 9.2], b: [tx + q, 0.35, 9.2], r: 0.12 },
        { a: [tx, 0, high + 3.6], b: [tx + 0.1, 0, high + 4.9], r: 0.04, stuff: stuff.iron },
        {
          a: [tx - 0.24, 0, high + 4.5],
          b: [tx + 0.38, 0, high + 4.54],
          r: 0.04,
          stuff: stuff.iron,
        },
      ]),
    ),
    floors: [
      { x: tx + 0.48, y: -0.48, w: 2 * q - 0.96, d: 2 * q - 0.96, z: belfry, stuff: 'wood' },
    ],
  }
  const inside: Bit = {
    form: join(
      flags(x0 + 0.3, x1 - 0.1, -y + 0.3, y - 0.3, 0.02, 0.6, 4),
      flags(l + 0.1, e - 0.3, -r + 0.3, r - 0.3, 0.02, 0.6, 5, 0.7),
      // 奥の段と、割れた祭壇。
      blockwork(x0 + 0.4, x0 + 2.1, -y + 0.45, y - 0.45, -0.1, 0.22, 8, 0.3, 0.9),
      (x, wy, z) => {
        const p = x - x0 - 1.25,
          d = box(p, wy + 0.1 + z * 0.06, z - 0.65, 0.42, 1, 0.42)
        if (d > 0.6) return
        const crack = Math.abs(wy - 0.35 - 0.2 * Math.sin(z * 5)) - 0.05
        put(Math.max(d, -crack), stuff.dressed, wy, z, 0.3)
        put(
          Math.max(box(p, wy + 0.16, z - 1.12, 0.52, 1.14, 0.06), -crack),
          stuff.dressed,
          wy,
          z,
          0.7,
        )
      },
      // 水が引いた後の泥と、垂木から垂れた水草。
      (x, wy, z) => {
        const edge = Math.min(x - x0 - 0.5, x1 - 0.5 - x, y - 0.5 - Math.abs(wy))
        if (z > 1 || edge < -0.4) return
        const h = 0.34 * clamp(0.9 - edge) + (cloud(x * 0.9, wy * 0.9, 3) - 0.62) * 0.7
        put(Math.max(z - h, -edge - 0.1, -0.1 - z) * 0.7, stuff.rubble, x, wy, 0.3)
      },
      poles([...truss(-5), ...truss(-2.4), ...truss(0.2)]),
      weeds([
        [-5, -1.6, 5.9, 1.7],
        [-5, 0.9, 5.9, 2.4],
        [-2.4, 2, 5.9, 1.9],
        [-2.4, -2.2, 5.9, 2.6],
        [0.2, 0.6, 5.9, 2.1],
      ]),
    ),
    floors: [
      { x: (x0 + x1) / 2, y: 0, w: x1 - x0 - 0.6, d: 2 * y - 0.8, z: 0.03, stuff: 'stone' },
      { x: x1 + 0.05, y: 0, w: 1.4, d: 1.5, z: 0.03, stuff: 'stone' },
      { x: tx, y: 0, w: 2 * q, d: 2 * q, z: 0.03, stuff: 'stone' },
      { x: x0 + 1.25, y: 0, w: 1.7, d: 2 * y - 0.9, z: 0.22, stuff: 'stone' },
      { x: x0 + 3.6, y: y - 0.2, w: 1.3, d: 0.9, z: 0.03, stuff: 'stone' },
      { x: tx, y: r - 0.2, w: 1.1, d: 0.9, z: belfry, stuff: 'stone' },
      { x: e - 0.2, y: 0, w: 0.9, d: 1.1, z: belfry, stuff: 'stone' },
    ],
    solids: [
      { x: x0 + 1.25, y: -0.1, w: 0.95, d: 2.2, z0: 0, z1: 1.15, stuff: 'stone', look: false },
      ...[-6.1, 0.5].map((x): Solid => ({
        x,
        y: y + 0.3,
        w: 0.6,
        d: 0.8,
        z0: -0.6,
        z1: 4.5,
        stuff: 'stone',
      })),
      ...[-6.1, -3.95, -1.7, 0.5].map((x): Solid => ({
        x,
        y: -y - 0.3,
        w: 0.6,
        d: 0.8,
        z0: -0.6,
        z1: 4.5,
        stuff: 'stone',
      })),
    ],
    rooms: [
      { name: '身廊', x: (x0 + x1) / 2, y: 0, w: x1 - x0 - 1, d: 2 * y - 1, z: 0, tall },
      { name: '塔の階段', x: tx, y: 0, w: 2 * q, d: 2 * q, z: 0, tall: belfry - 0.2 },
      { name: '鐘のあった部屋', x: tx, y: 0, w: 2 * q, d: 2 * q, z: belfry, tall: 3 },
    ],
    gaps: [
      { kind: 'door', x: x0 + 3.6, y: y - 0.25, z: 0, w: 1.3, h: 2.4, turn: half },
      { kind: 'door', x: x1 - 0.05, y: 0, z: 0, w: 1.5, h: 2.5, turn: 0, fit: 'inner' },
      { kind: 'door', x: tx, y: r - 0.25, z: belfry, w: 1.2, h: 2.1, turn: half },
      { kind: 'door', x: e - 0.25, y: 0, z: belfry, w: 1.2, h: 2.1, turn: 0 },
    ],
    nooks: [
      { x: -2.6, y: 0, z: 0, turn: 0, room: '身廊', use: 'middle' },
      ...[-4, -2.5, -0.9, 0.7].map((x) => ({ x, y: -y + 0.95, z: 0, turn: half, room: '身廊' })),
      ...[-4.2, -0.9, 0.7].map((x) => ({ x, y: y - 0.95, z: 0, turn: -half, room: '身廊' })),
      { x: tx + 1.2, y: -1.2, z: belfry, turn: Math.PI, room: '鐘のあった部屋' },
    ],
    shelter: (x, wy, z) =>
      z < tall - 0.6 &&
      z > -0.05 &&
      Math.abs(wy) < y - 0.6 &&
      x > x0 + 0.6 &&
      x < e - 0.6 &&
      (x < x1 || Math.abs(wy) < q),
  }
  return build(
    [-7, -4.4, -0.6],
    [7.1, 4.4, 14.7],
    [
      ...nave,
      { form: within([-7, -4.3, -0.7], [1.5, 4.3, 5], join(...pier)) },
      { form: within([-7, -4.3, 5], [2.4, 4.3, crest + 0.5], attic(join(slate(1), slate(-1)))) },
      ...tower,
      ...[0, 1, 2, 3, 4].map(flight),
      top,
      inside,
    ],
    { moss: 0.45, ivy: 0.07, seed: 5 },
  )
}
// 梁や杭から垂れる水草の束。位置、上端、長さ。
export function weeds(list: readonly (readonly [number, number, number, number])[]): Shape {
  const form: Shape = (x, y, z) => {
    for (const [a, b, c, l] of list) {
      const p = x - a,
        q = y - b,
        t = (c - z) / l
      const far = Math.hypot(p, q) - 0.45
      if (far > 0.3 || t < -0.2 || t > 1.2) continue
      const k = Math.floor((p + 0.4) / 0.13),
        long = 0.45 + 0.55 * chance(k, Math.floor(a * 7), 4),
        e = (fract((p + 0.4) / 0.13) - 0.5) * 0.13
      put(
        Math.max(
          Math.hypot(e, q - 0.08 * Math.sin(t * 6 + k)) - 0.05 * (1.15 - t / long),
          t - long,
          -t,
          Math.abs(p) - 0.4,
        ) * 0.8,
        stuff.dye,
        tone.moss,
        0.22 + 0.4 * t + 0.16 * chance(k, 3, 3),
        0.12,
      )
    }
  }
  const span = (f: (w: readonly [number, number, number, number]) => number) => list.map(f)
  return within(
    [
      Math.min(...span((w) => w[0])) - 0.5,
      Math.min(...span((w) => w[1])) - 0.5,
      Math.min(...span((w) => w[2] - w[3])),
    ],
    [
      Math.max(...span((w) => w[0])) + 0.5,
      Math.max(...span((w) => w[1])) + 0.5,
      Math.max(...span((w) => w[2])),
    ],
    form,
  )
}

// ---- 桟橋 ----
// どれも上の面は z=0.9、幅 1.6 m。端 x=±1.5 で次の部品とつなぐ。
const z = 0.9
const bent = (x: number, y0: number, y1: number, seed: number): Pole[] => [
  pile(
    x,
    y0,
    z + (chance(seed, 1, 3) > 0.5 ? 0.42 : -0.04),
    0.125,
    0.05 * (chance(seed, 2, 3) - 0.5),
  ),
  pile(
    x,
    y1,
    z + (chance(seed, 4, 3) > 0.7 ? 0.5 : -0.04),
    0.125,
    0.05 * (chance(seed, 5, 3) - 0.5),
  ),
  { a: [x + 0.02, y0 - 0.22, z - 0.17], b: [x - 0.02, y1 + 0.24, z - 0.17], r: 0.085 },
]
const ties = (x: number, y0: number, y1: number) => [
  { p: [x, y0, z - 0.16] as P, r: 0.15, h: 0.22 },
  { p: [x, y1, z - 0.16] as P, r: 0.15, h: 0.22 },
]
export function pier(): Part {
  const d = {
    x0: -1.5,
    x1: 1.5,
    y0: -0.8,
    y1: 0.8,
    z,
    along: 'x',
    wide: 0.24,
    seed: 3,
    gone: [8],
    short: [3],
  } as const
  return build(
    [-1.65, -1.2, -1.6],
    [1.65, 1.2, 1.7],
    [
      {
        form: join(
          deck(d),
          poles([
            ...bent(-0.75, -0.68, 0.66, 2),
            ...bent(0.78, -0.66, 0.68, 9),
            { a: [-1.55, -0.5, z - 0.1], b: [1.55, -0.52, z - 0.1], r: 0.06 },
            { a: [-1.55, 0.5, z - 0.1], b: [1.55, 0.5, z - 0.1], r: 0.06 },
          ]),
          wraps([...ties(-0.75, -0.68, 0.66), ...ties(0.78, -0.66, 0.68)]),
          weeds([[0.8, 0.72, 0.5, 0.7]]),
        ),
        floors: [floorOf(d)],
      },
    ],
    { moss: 0.55, seed: 3 },
  )
}
// 腕が -x と +y へ伸びる曲がり角。
export function pierCorner(): Part {
  const a = {
      x0: -1.5,
      x1: 0.8,
      y0: -0.8,
      y1: 0.8,
      z,
      along: 'x',
      wide: 0.25,
      seed: 14,
      short: [7],
    } as const,
    b = {
      x0: -0.8,
      x1: 0.8,
      y0: 0.8,
      y1: 1.5,
      z: z - 0.01,
      along: 'y',
      wide: 0.24,
      seed: 16,
    } as const
  return build(
    [-1.65, -1.2, -1.6],
    [1.2, 1.65, 2],
    [
      {
        form: join(
          deck(a),
          deck(b),
          poles([
            pile(-0.7, -0.68, z - 0.04),
            pile(0.68, -0.68, z + 0.85, 0.14, 0.05),
            pile(0.7, 0.7, z + 0.4),
            pile(-0.72, 0.68, z - 0.04),
            { a: [-0.95, -0.66, z - 0.17], b: [0.95, -0.68, z - 0.17], r: 0.085 },
            { a: [-0.95, 0.7, z - 0.17], b: [0.95, 0.68, z - 0.17], r: 0.085 },
            { a: [-0.5, 0.5, z - 0.1], b: [-0.5, 1.55, z - 0.1], r: 0.06 },
            { a: [0.5, 0.5, z - 0.1], b: [0.5, 1.55, z - 0.1], r: 0.06 },
          ]),
          wraps([
            { p: [0.71, -0.7, z + 0.55], r: 0.15, h: 0.3 },
            { p: [0.71, 0.68, z - 0.16], r: 0.15, h: 0.22 },
            { p: [-0.7, -0.68, z - 0.16], r: 0.15, h: 0.22 },
          ]),
          ropes([{ a: [0.72, -0.72, z + 0.5], b: [1.05, -0.9, -0.2], r: 0.045, sag: -0.1 }]),
        ),
        floors: [floorOf(a), floorOf(b)],
      },
    ],
    { moss: 0.6, seed: 14 },
  )
}
// 中央が 1.2 m 抜けた桟橋。跳ぶか、水へ下りるか、板を渡さないと通れない。
export function pierBroken(): Part {
  const d = {
    x0: -1.5,
    x1: 1.5,
    y0: -0.8,
    y1: 0.8,
    z,
    along: 'x',
    wide: 0.24,
    seed: 22,
    gone: [5, 6, 7],
    short: [4, 8],
  } as const
  return build(
    [-1.75, -1.3, -1.6],
    [1.75, 1.6, 1.7],
    [
      {
        form: join(
          deck(d),
          poles([
            ...bent(-1.05, -0.68, 0.66, 5),
            ...bent(1.1, -0.66, 0.68, 7),
            { a: [-1.55, -0.5, z - 0.1], b: [-0.2, -0.46, z - 0.16], r: 0.06 },
            { a: [-1.55, 0.5, z - 0.1], b: [0.5, 0.62, z - 0.62], r: 0.06 },
            { a: [0.45, -0.5, z - 0.12], b: [1.55, -0.52, z - 0.1], r: 0.06 },
            { a: [0.7, 0.5, z - 0.1], b: [1.55, 0.5, z - 0.1], r: 0.06 },
            { a: [0.02, -0.66, -1.6], b: [0.3, -1.05, 0.55], r: 0.13 },
          ]),
          wraps([...ties(-1.05, -0.68, 0.66), ...ties(1.1, -0.66, 0.68)]),
          // 水へ落ちた板。
          move(
            { form: beam(-0.75, -0.13, -0.06, 0.75, 0.13, 0.06, stuff.plank, 0.6) },
            0.05,
            0.95,
            0.06,
            0.6,
            0.06,
          ).form,
          move(
            { form: beam(-0.6, -0.13, -0.065, 0.6, 0.13, 0.065, stuff.plank, 0.3) },
            -0.08,
            -0.15,
            0.36,
            0.35,
            -0.6,
          ).form,
        ),
        floors: [
          { x: -1.0, y: 0, w: 1, d: 1.6, z, stuff: 'wood' },
          { x: 1.05, y: 0, w: 0.9, d: 1.6, z, stuff: 'wood' },
        ],
      },
    ],
    { moss: 0.62, seed: 22 },
  )
}
// 桟橋から地面へ下りる板階段。-x の端が z=0.9、+x の端が地面。
export function pierStair(): Part {
  const d = { x0: -1.5, x1: -0.35, y0: -0.8, y1: 0.8, z, along: 'x', wide: 0.24, seed: 31 } as const
  return build(
    [-1.65, -1.2, -1.6],
    [1.75, 1.2, 2.1],
    [
      steps({
        x: 1.5,
        y: 0,
        turn: Math.PI,
        run: 1.88,
        z0: 0,
        z1: z - 0.03,
        wide: 1.4,
        seed: 4,
        rail: true,
      }),
      {
        form: join(
          deck(d),
          poles([
            ...bent(-0.95, -0.68, 0.66, 4),
            pile(-0.4, -0.66, z + 0.95, 0.12),
            pile(-0.4, 0.66, z - 0.04),
          ]),
          wraps(ties(-0.95, -0.68, 0.66)),
        ),
        floors: [floorOf(d)],
      },
    ],
    { moss: 0.6, seed: 31 },
  )
}
// 泥の上に寝かせた低い板道。長さ 3 m、幅 1.2 m、z=0.35。
export function boardwalk(): Part {
  const d = {
    x0: -1.5,
    x1: 1.5,
    y0: -0.6,
    y1: 0.6,
    z: 0.35,
    along: 'x',
    wide: 0.27,
    seed: 41,
    rag: 0.24,
    gone: [9],
  } as const
  return build(
    [-1.65, -0.95, -0.8],
    [1.65, 0.95, 0.9],
    [
      {
        form: join(
          deck(d),
          poles([
            { a: [-1.55, -0.4, 0.23], b: [1.55, -0.38, 0.22], r: 0.075 },
            { a: [-1.55, 0.4, 0.22], b: [1.55, 0.42, 0.23], r: 0.075 },
            { a: [-0.9, -0.5, -0.8], b: [-0.92, -0.55, 0.32], r: 0.085 },
            { a: [-0.95, 0.55, -0.8], b: [-0.9, 0.52, 0.52], r: 0.085 },
            { a: [0.9, -0.5, -0.8], b: [0.95, -0.56, 0.58], r: 0.085 },
            { a: [0.88, 0.52, -0.8], b: [0.9, 0.5, 0.3], r: 0.085 },
          ]),
        ),
        floors: [floorOf(d)],
      },
    ],
    { moss: 0.7, grass: 0.1, seed: 41 },
  )
}

// ---- 水門と土手 ----
// 土手と水門の上の道は z=1.2、幅 1.5 m（y=±0.75）。端 x=±2.5 でつなぐ。
const bank = 1.2
export function dyke(): Part {
  const block = solid(0.52, 0.4, 0.34, 4)
  const form: Shape = (x, y, z) => {
    const slope = Math.max(0, z + 0.3) * 0.42
    const d = Math.max(Math.abs(x) - 2.5, Math.abs(y) - 1.42 + slope, z - bank + 0.03, -0.6 - z)
    if (d > 0.7) {
      put(d - 0.1, stuff.stone)
      return
    }
    // 上は踏み固めた土、斜面は荒く積んだ石。
    const lump = (cloud(x * 1.3, y * 1.3, z * 1.3) - 0.5) * 0.16
    if (z > bank - 0.12) put(d * 0.9 + lump * 0.3, stuff.earth)
    else {
      const s = y > 0 ? 1 : -1,
        row = Math.floor(z / 0.36 + 0.2 * Math.sin(x * 1.3 + s)),
        k = x / 0.62 + (row & 1) * 0.5 + chance(row, s, 6) * 0.4,
        c = Math.floor(k),
        a = fract(k) * 0.62,
        b = fract(z / 0.36 + 0.2 * Math.sin(x * 1.3 + s)) * 0.36
      const edge = Math.min(a, 0.62 - a, b, 0.36 - b),
        id = chance(c, row, 12 + s),
        end = Math.abs(x) > 2.42
      put(
        d * 0.85 +
          (end ? 0 : edge < 0.035 ? 0.07 : (id - 0.5) * 0.1 + Math.max(0, 0.12 - edge) * 0.4),
        stuff.stone,
        x,
        z,
        edge < 0.035 && !end ? -1 : id,
      )
    }
    // 上の縁に残る大きな縁石。
    for (const [p, q, t] of [
      [-1.9, 0.78, 1],
      [-0.9, 0.82, 2],
      [1.5, 0.8, 3],
      [0.3, -0.82, 4],
      [2, -0.8, 5],
    ] as const) {
      if (Math.hypot(x - p, y - q, z - bank) > 0.9) continue
      put(block((x - p) * (t & 1 ? 1 : -1), y - q, z - bank + 0.06), stuff.crag, 1, chance(t, 1, 3))
    }
  }
  return build(
    [-2.6, -1.75, -0.6],
    [2.6, 1.75, 1.75],
    [
      {
        form,
        floors: [{ x: 0, y: 0, w: 5, d: 1.6, z: bank, stuff: 'stone' }],
        solids: [{ x: 0, y: 0, w: 5, d: 1.9, z0: -0.6, z1: bank, stuff: 'stone', look: false }],
      },
    ],
    { moss: 0.66, grass: 0.34, seed: 17 },
  )
}
// 土手へ上がる石段。+y の側が地面、-y の端が土手の縁 y=0.95 に付く。
export function dykeStep(): Part {
  const run = 2,
    n = 6
  return build(
    [-1.2, -0.2, -0.6],
    [1.2, 2.4, 1.6],
    [
      {
        form: (x, y, z) => {
          const k = clamp(Math.floor((y / run) * n), 0, n),
            up = bank * (1 - k / n) - 0.03
          const rough = (cloud(x * 2, y * 2, z * 2) - 0.5) * 0.2
          const side = Math.abs(x) - 0.7 - 0.3 * chance(k, x > 0 ? 1 : 2, 3)
          put(
            Math.max(
              side,
              z - up + 0.12 * (chance(k, 5, 3) - 0.5) * x + Math.max(0, Math.abs(x) - 0.66) * 0.7,
              -0.6 - z,
              -y,
              y - run,
            ) *
              0.9 +
              rough * 0.4,
            stuff.stone,
            x,
            z,
            fract((y / run) * n) < 0.1
              ? -1
              : 0.2 + 0.6 * chance(k, Math.floor(x / 0.6 + k * 0.4), 2),
          )
        },
        floors: [
          {
            x: 0,
            y: run / 2,
            w: run,
            d: 1.4,
            z: bank / 2 + 0.04,
            rise: bank,
            turn: -half,
            stuff: 'stone',
          },
        ],
      },
    ],
    { moss: 0.7, grass: 0.2, seed: 6 },
  )
}
function gatework(open: boolean): Part {
  const lift = open ? 1.95 : 0,
    d = {
      x0: -1.35,
      x1: 1.35,
      y0: -0.05,
      y1: 0.78,
      z: bank + 0.02,
      along: 'x',
      wide: 0.25,
      seed: 5,
      short: [8],
    } as const
  const face = -0.42
  const leaf: Shape = (x, y, z0) => {
    const zz = z0 - lift,
      flat = box(x, y - face, zz + 0.05, 1.22, 0.07, 1.15)
    if (flat > 0.5) {
      put(flat - 0.1, stuff.plank)
      return
    }
    const n = Math.floor((zz + 1.1) / 0.3),
      e = fract((zz + 1.1) / 0.3)
    put(
      Math.max(flat, 0) + Math.min(flat, 0) + (e < 0.12 ? 0.03 : 0),
      stuff.plank,
      x,
      zz,
      0.15 + 0.5 * chance(n, 4, 4),
    )
    for (const q of [-0.85, 0.85])
      put(box(x - q, y - face, zz + 0.05, 0.09, 0.12, 1.2), stuff.timber, zz, x, 0.5)
    for (const q of [-0.6, 0.55])
      put(box(x, y - face, zz - q, 1.2, 0.1, 0.05), stuff.iron, 0, 0, 0.5)
  }
  const chainAt = (x: number): Shape => {
    const lo = lift + 1.1,
      hi = 3.45
    return (px, y, z0) => {
      const t = z0 - lo
      if (t < -0.2 || z0 > hi || Math.hypot(px - x, y - face) > 0.6) return
      const n = Math.floor(z0 / 0.2),
        odd = n & 1,
        e = (fract(z0 / 0.2) - 0.5) * 0.2
      const a = odd ? px - x : y - face,
        b = odd ? y - face : px - x
      put(
        Math.max(
          Math.abs(Math.hypot(Math.max(Math.abs(e) - 0.06, 0), a) - 0.055) - 0.026,
          Math.abs(b) - 0.028,
          -t,
          z0 - hi,
        ),
        stuff.iron,
        0,
        0,
        odd,
      )
    }
  }
  const drum: Shape = (x, y, z0) => {
    const p = y - face,
      q = z0 - 3.5,
      l = Math.hypot(p, q)
    if (l > 1 || Math.abs(x) > 2.1) return
    put(Math.max(l - 0.1, Math.abs(x) - 1.75), stuff.timber, x, p, 0.4)
    for (const c of [-0.85, 0.85])
      put(
        Math.max(l - 0.17 - (open ? 0.05 : 0), Math.abs(x - c) - 0.16),
        open ? stuff.iron : stuff.timber,
        x,
        p,
        0.7,
      )
    // 片側に付いた大きな手回し輪。
    const w = Math.abs(x - 1.72) - 0.045,
      a = Math.atan2(q, p)
    put(Math.max(Math.abs(l - 0.52) - 0.05, w), stuff.timber, a, l, 1)
    put(
      Math.max(Math.abs(fract((a * 6) / TAU + 0.2) - 0.5) * l * 1.047 - 0.035, l - 0.72, w),
      stuff.timber,
      l,
      a,
      0.8,
    )
  }
  const cheek = (s: number): Bit => ({
    form: blockwork(
      Math.min(s * 1.3, s * 2.5),
      Math.max(s * 1.3, s * 2.5),
      -1.05,
      0.95,
      -1.2,
      bank - 0.02,
      8 + s,
      0.38,
      0.7,
      0.12,
    ),
    floors: [{ x: s * 1.9, y: 0.05, w: 1.2, d: 1.9, z: bank, stuff: 'stone' }],
    solids: [
      { x: s * 1.9, y: -0.05, w: 1.2, d: 2, z0: -1.2, z1: bank, stuff: 'stone', look: false },
    ],
  })
  return build(
    [-2.65, -1.4, -1.2],
    [2.65, 1.3, 4.35],
    [
      cheek(1),
      cheek(-1),
      {
        form: join(
          within([-1.4, -0.7, lift - 1.3], [1.4, -0.1, lift + 1.3], leaf),
          deck(d),
          chainAt(-0.85),
          chainAt(0.85),
          within([-2, -1.3, 2.7], [2, 0.5, 4.3], drum),
          poles([
            { a: [-1.36, face, -1.2], b: [-1.38, face, 3.95], r: 0.15, t: 0.14 },
            { a: [1.36, face, -1.2], b: [1.36, face, 3.9], r: 0.15, t: 0.14 },
            { a: [-1.75, face, 3.82], b: [1.7, face, 3.8], r: 0.13 },
            { a: [-1.4, 0.75, bank], b: [-1.38, face + 0.1, 3.1], r: 0.085 },
            { a: [1.42, 0.75, bank], b: [1.38, face + 0.1, 3.1], r: 0.085 },
            { a: [-1.4, 0.72, bank - 0.12], b: [1.4, 0.72, bank - 0.12], r: 0.09 },
            { a: [-1.4, 0.05, bank - 0.12], b: [1.4, 0.05, bank - 0.12], r: 0.09 },
          ]),
          wraps([
            { p: [-1.38, face, 3.62], r: 0.16, h: 0.2 },
            { p: [1.36, face, 3.62], r: 0.16, h: 0.2 },
          ]),
          weeds([
            [-0.4, face + 0.12, lift - 0.5, 0.6],
            [0.3, face - 0.12, lift - 0.6, 0.55],
          ]),
        ),
        floors: [floorOf(d)],
        solids: [
          { x: 0, y: face, w: 2.5, d: 0.2, z0: lift - 1.2, z1: lift + 1.1, stuff: 'wood' },
          ...[-1.37, 1.37].map((x): Solid => ({
            x,
            y: face,
            w: 0.3,
            d: 0.3,
            z0: -1.2,
            z1: 3.9,
            stuff: 'wood',
            look: false,
          })),
        ],
      },
    ],
    { moss: 0.5, seed: 9 },
  )
}
export const sluice = (): Part => gatework(false)
export const sluiceOpen = (): Part => gatework(true)

// 水門を動かす巻き上げ機の小屋。石の台は土手と同じ高さ z=1.2。
export function sluiceHouse(): Part {
  const main = dwelling({
    long: 2.2,
    deep: 1.95,
    floors: 1,
    tall: 2.7,
    pitch: 1.12,
    sag: 0.12,
    lean: -0.02,
    seed: 104,
    base: 'plaster',
    roof: 'shingle',
    plan: ['巻き上げ機の部屋'],
    openings: [
      { side: 1, u: -0.3, z: 0.1, w: 1.15, h: 2.05, fit: 'open' },
      { side: 0, u: 0.3, z: 0.95, w: 1.25, h: 1, fit: 'open' },
      { side: 3, u: 0, z: 1, w: 0.85, h: 0.9, fit: 'open' },
      { side: 2, u: -0.8, z: 1.05, w: 0.7, h: 0.7, fit: 'dim' },
    ],
  })
  const base = { x0: -3.5, x1: 2.35, y0: -2.1, y1: 2.1 }
  return build(
    [-5.2, -2.6, -0.6],
    [4.2, 2.7, 8.6],
    [
      move(main, 0, 0, bank),
      {
        form: join(
          (x, y, z) =>
            blockwork(
              base.x0,
              base.x1,
              base.y0,
              base.y1,
              -0.6,
              bank - 0.01,
              31,
              0.4,
              0.78,
              0.14,
            )(x, y, z),
          // 屋根の下から外へ出る、鎖を掛ける梁と滑車。
          poles([
            { a: [-0.4, 0, bank + 4.35], b: [3.7, 0, bank + 4.4], r: 0.13 },
            { a: [2.15, 0, bank + 3], b: [3.1, 0, bank + 4.3], r: 0.085 },
            { a: [-3.35, 1.9, 0.9], b: [-3.4, 1.88, bank + 1.05], r: 0.075 },
            { a: [-3.35, 0.55, 0.9], b: [-3.38, 0.56, bank + 1], r: 0.075 },
            { a: [-3.4, 0.4, bank + 0.9], b: [-3.4, 2.05, bank + 0.94], r: 0.05 },
          ]),
          (x, y, z) => {
            const p = x - 3.45,
              q = z - bank - 4.1,
              l = Math.hypot(p, q)
            if (Math.hypot(p, y) > 0.7) return
            put(
              Math.max(l - 0.24 + (Math.abs(y) < 0.04 ? 0.05 : 0), Math.abs(y) - 0.075),
              stuff.timber,
              p,
              q,
              1,
            )
            put(Math.max(l - 0.07, Math.abs(y) - 0.12), stuff.iron, 0, 0, 0.5)
            // 重りの石。
            put(rod(x, y, z, [3.68, 0, bank + 4.1], [3.68, 0, 2.2], 0.04), stuff.iron, 0, 0, 0.6)
            put(box(x - 3.68, y, z - 1.9, 0.2, 0.18, 0.26) - 0.04, stuff.dressed, x, z, 0.4)
          },
        ),
        floors: [
          {
            x: (base.x0 + base.x1) / 2,
            y: 0,
            w: base.x1 - base.x0,
            d: 4.2,
            z: bank,
            stuff: 'stone',
          },
        ],
        solids: [
          {
            x: (base.x0 + base.x1) / 2,
            y: 0,
            w: base.x1 - base.x0,
            d: 4.2,
            z0: -0.6,
            z1: bank - 0.05,
            stuff: 'stone',
            look: false,
          },
        ],
      },
      {
        form: move({ form: dykeStair }, base.x0, -0.9, 0, half).form,
        floors: [
          {
            x: base.x0 - 0.8,
            y: -0.9,
            w: 1.6,
            d: 1.3,
            z: bank / 2 + 0.03,
            rise: bank,
            stuff: 'stone',
          },
        ],
      },
    ],
    { moss: 0.5, ivy: 0.13, seed: 104 },
  )
}
// 石の台へ上がる段。+y へ下りる。
const dykeStair: Shape = (x, y, z) => {
  const n = 5,
    run = 1.6
  if (Math.abs(x) > 1.3 || y < -0.6 || y > run + 0.6) return
  const k = clamp(Math.floor((y / run) * n), 0, n),
    up = bank * (1 - k / n) - 0.03
  put(
    Math.max(Math.abs(x) - 0.68, z - up, -0.6 - z, -y, y - run) * 0.9 +
      (cloud(x * 2, y * 2, z * 2) - 0.5) * 0.05,
    stuff.stone,
    x,
    z,
    fract((y / run) * n) < 0.1 ? -1 : 0.2 + 0.6 * chance(k, Math.floor(x / 0.6 + k * 0.4), 2),
  )
}

// ---- 漁と水辺の物 ----
// 柳で編んだ鰻の筌。3つを杭へ掛けてある。
export function eelTrap(): Part {
  const one = (x: number, y: number, z: number, long: number, r: number) => {
    // x の向きへ細くなる籠。口は内側へ絞る。太い輪と縦の骨で形を見せる。
    if (Math.abs(x) > long + 0.4 || Math.hypot(y, z) > r + 0.4) return
    const t = (x + long) / (2 * long),
      w = t < 0.22 ? r * (1 - 1.2 * (0.22 - t)) : r * (1 - 0.82 * ((t - 0.22) / 0.78) ** 1.7),
      l = Math.hypot(y, z),
      a = Math.atan2(z, y)
    const ringed = [0.03, 0.28, 0.52, 0.76, 0.95].some((q) => Math.abs(t - q) * 2 * long < 0.045),
      stave = Math.abs(fract((a * 7) / TAU) - 0.5) > 0.36
    dye(
      Math.max(l - w - (ringed ? 0.045 : stave ? 0.018 : 0), w - 0.075 - l, Math.abs(x) - long) *
        0.8,
      tone.hay,
      ringed ? 0.62 : stave ? 0.44 : 0.24,
      0.1,
    )
    put(Math.max(l - w + 0.05, x + long - 0.16, -x - long + 0.1), stuff.dark)
  }
  return build(
    [-1.2, -1.1, -0.8],
    [1.2, 1.2, 2.3],
    [
      {
        form: join(
          (x, y, z) => {
            one(x * 0.98 + y * 0.2, y * 0.98 - x * 0.2 - 0.55, z - 0.3, 0.85, 0.3)
            one(-x * 0.96 + y * 0.28, y * 0.96 + x * 0.28 + 0.42, z - 0.29, 0.8, 0.29)
            // 3つ目は竿から下げ、口を下に向ける。
            one(z - 1.05, x + 0.1, y - 0.02, 0.7, 0.27)
          },
          poles([
            { a: [0.75, 0, -0.8], b: [0.7, -0.02, 2.1], r: 0.08 },
            { a: [-0.85, 0.05, -0.8], b: [-0.78, 0.02, 2], r: 0.075 },
            { a: [-0.95, 0.03, 1.9], b: [0.9, 0, 1.98], r: 0.055 },
          ]),
          ropes([{ a: [-0.1, 0.02, 1.95], b: [-0.1, 0.02, 1.7], r: 0.04 }]),
          wraps([
            { p: [0.7, -0.01, 1.95], r: 0.1, h: 0.18 },
            { p: [-0.78, 0.02, 1.92], r: 0.1, h: 0.18 },
          ]),
        ),
        solids: [{ x: 0, y: 0, w: 1.5, d: 1.1, z0: 0, z1: 0.75, look: false, stuff: 'soft' }],
      },
    ],
    { moss: 0.1 },
  )
}
export function netRack(): Part {
  return build(
    [-1.9, -0.9, -0.6],
    [1.9, 0.9, 2.6],
    [
      {
        form: join(
          poles([
            { a: [-1.6, -0.5, -0.6], b: [-1.45, 0.06, 2.35], r: 0.08 },
            { a: [-1.55, 0.55, -0.6], b: [-1.45, -0.08, 2.3], r: 0.075 },
            { a: [1.55, -0.5, -0.6], b: [1.5, 0.06, 2.15], r: 0.08 },
            { a: [1.62, 0.52, -0.6], b: [1.48, -0.08, 2.2], r: 0.075 },
            { a: [-1.75, 0, 2.15], b: [1.78, 0, 2.02], r: 0.07, bow: 0.04 },
            { a: [-1.55, 0.3, 1.05], b: [1.6, 0.3, 0.95], r: 0.05 },
          ]),
          wraps([
            { p: [-1.46, 0, 2.14], r: 0.12, h: 0.22 },
            { p: [1.49, 0, 2.04], r: 0.12, h: 0.22 },
          ]),
          net({ a: [-1.3, 0.07, 2.12], b: [0.55, 0.07, 2.06], drop: 1.75, sag: 0.16, seed: 2 }),
          net({
            a: [-0.1, -0.08, 2.1],
            b: [1.35, -0.08, 2.03],
            drop: 1.2,
            sag: 0.1,
            seed: 7,
            mesh: 0.2,
          }),
          // 網の浮き。
          (x, y, z) => {
            for (const [a, c] of [
              [-1, 0.45],
              [-0.55, 0.4],
              [-0.05, 0.5],
              [0.4, 0.42],
            ] as const)
              dye(egg(x - a, y - 0.14, z - c, 0.09, 0.07, 0.09), tone.drift, 0.6, 0.2)
          },
        ),
        solids: [
          { x: 0, y: 0, w: 3.1, d: 0.5, z0: 0, z1: 2, look: false, open: true, stuff: 'soft' },
        ],
      },
    ],
    { moss: 0.15 },
  )
}
export function boatWreck(): Part {
  return build(
    [-2.8, -1.7, -0.6],
    [2.8, 1.7, 2],
    [
      {
        form: join(
          hull({
            x: 0,
            y: 0,
            z: 0.72,
            long: 2.45,
            half: 0.92,
            deep: 0.85,
            roll: 0.42,
            turn: 0.12,
            gone: 0.5,
            seed: 8,
          }),
          poles([
            { a: [-0.3, 0.1, 0.2], b: [0.25, -1.5, 1.7], r: 0.07 },
            { a: [1.2, 1.35, 0.06], b: [2.3, 0.75, 0.12], r: 0.05 },
          ]),
          (x, y, z) => {
            // 船底に溜まった泥。
            const d = Math.max(Math.hypot(x / 2.1, (y + 0.1) / 0.75) - 1, 0)
            put(
              Math.max(z - 0.24 - 0.2 * (cloud(x * 1.2, y * 1.2, 4) - 0.5) + d, -0.6 - z, d - 0.1) *
                0.7,
              stuff.rubble,
              x,
              y,
              0.4,
            )
          },
          ropes([{ a: [2.38, 0.3, 0.95], b: [2.45, 1.4, 0.04], r: 0.045, sag: 0.1 }]),
        ),
        solids: [
          {
            x: 0,
            y: 0.1,
            w: 3.9,
            d: 1.5,
            z0: -0.6,
            z1: 0.8,
            look: false,
            stuff: 'wood',
            turn: 0.12,
          },
        ],
      },
    ],
    { moss: 0.6, grass: 0.24, seed: 8 },
  )
}
// 半ば沈んだ杭の列。長さ 3 m。
export function stakeRow(): Part {
  const list: Pole[] = Array.from({ length: 11 }, (_, i) => {
    const q = (k: number) => chance(i, k, 6),
      x = -1.45 + i * 0.29,
      tall = i === 4 || i === 5 ? 0.25 : 0.75 + 0.8 * q(1)
    return {
      a: [x, 0.1 * (q(2) - 0.5), -0.8],
      b: [x + 0.22 * (q(3) - 0.5), 0.3 * (q(4) - 0.5), tall],
      r: 0.1 + 0.03 * q(5),
      s: q(6),
    }
  })
  return build(
    [-1.8, -0.5, -0.8],
    [1.8, 0.5, 1.8],
    [
      {
        form: join(
          poles(list),
          poles([
            { a: [-1.55, 0.14, 0.55], b: [-0.3, 0.16, 0.5], r: 0.05 },
            { a: [0.3, 0.13, 0.42], b: [1.6, 0.14, 0.6], r: 0.05 },
          ]),
          weeds([
            [-1, 0.14, 0.62, 0.6],
            [0.9, 0.13, 0.6, 0.55],
          ]),
          wraps([
            { p: [-1.2, 0.02, 0.55], r: 0.15, h: 0.18 },
            { p: [1.15, 0.02, 0.55], r: 0.15, h: 0.18 },
          ]),
        ),
        solids: [{ x: 0, y: 0, w: 3, d: 0.3, z0: -0.8, z1: 1, look: false, stuff: 'wood' }],
      },
    ],
    { moss: 0.55 },
  )
}
// 刈った葦の束。立てて寄せ合わせ、上を縛る。
export function reedStack(): Part {
  return build(
    [-1.25, -1.2, -0.3],
    [1.25, 1.2, 2.7],
    [
      {
        form: (x, y, z) => {
          for (let i = 0; i < 9; i++) {
            const a = i * 2.4,
              r0 = i < 2 ? 0.12 : 0.62 + 0.18 * chance(i, 1, 4),
              r1 = i < 2 ? 0.05 : 0.18
            const base: P = [Math.cos(a) * r0, Math.sin(a) * r0, -0.1],
              top: P = [
                Math.cos(a + 0.2) * r1,
                Math.sin(a + 0.2) * r1,
                1.75 + 0.35 * chance(i, 2, 4),
              ]
            const d = rod(x, y, z, base, top, 0.27, 0.14)
            if (d > 0.4) {
              put(d, stuff.thatch)
              continue
            }
            const t = Math.atan2(y - base[1], x - base[0])
            put(
              d + (grain(t * 6, z * 0.8, i) - 0.5) * 0.09,
              stuff.thatch,
              z * 0.8,
              t * 0.5 + i,
              0.35 + 0.5 * chance(i, 4, 4),
            )
            // 開いた穂先。
            const e = rod(x, y, z, top, [top[0] * 2.4, top[1] * 2.4, top[2] + 0.42], 0.12, 0.28)
            put(Math.max(e, 0.1 - grain(x * 13, y * 13, z * 2) * 0.24), stuff.thatch, z, t, 0.75)
          }
          const l = Math.hypot(x, y)
          put(
            Math.max(Math.abs(l - 0.42) - 0.06, Math.abs(z - 1.42 - 0.05 * x) - 0.05),
            stuff.rope,
            Math.atan2(y, x) * 0.4,
            0,
          )
          // 1束だけ倒れている。
          const q = rod(x, y, z, [-0.9, 0.95, 0.16], [0.75, 1, 0.2], 0.17, 0.13)
          put(q + (grain(x * 1.2, z * 14, y * 14) - 0.5) * 0.07, stuff.thatch, x, z * 2 + y, 0.5)
          put(Math.max(q - 0.03, Math.abs(x + 0.1) - 0.05), stuff.rope, y, z)
        },
        solids: [{ x: 0, y: 0, w: 1.3, d: 1.3, z0: 0, z1: 1.9, stuff: 'soft' }],
      },
    ],
    { moss: 0.12 },
  )
}
// 霧の中で鳴る浮き。樽3つの筏に、小さな鐘を吊る。
export function bellBuoy(): Part {
  const barrel = (x: number, y: number, z: number, i: number) => {
    // x の向きに寝かせた樽。
    const l = Math.hypot(y, z),
      r = 0.27 + 0.05 * Math.cos(x * 2.6)
    if (l > r + 0.4 || Math.abs(x) > 0.95) return
    const a = Math.atan2(z, y)
    put(
      Math.max(l - r + (fract(a * 2.2) < 0.1 ? 0.025 : 0), Math.abs(x) - 0.55),
      stuff.plank,
      x,
      a * 0.35,
      chance(Math.floor(a * 2.2), i, 1) * 0.8,
    )
    for (const q of [-0.4, 0.4])
      put(Math.max(l - r - 0.03, Math.abs(x - q) - 0.04), stuff.iron, 0, 0, 0.5)
  }
  return build(
    [-1.1, -1.2, -0.6],
    [1.1, 1.2, 2.5],
    [
      {
        form: join(
          (x, y, z) => {
            for (let i = 0; i < 3; i++) {
              const a = (i * TAU) / 3 + 0.3
              const p = x - Math.cos(a) * 0.52,
                q = y - Math.sin(a) * 0.52,
                t = a + half
              barrel(
                p * Math.cos(t) + q * Math.sin(t),
                q * Math.cos(t) - p * Math.sin(t),
                z - 0.1,
                i,
              )
            }
            // 胴の広がった鐘。
            const l = Math.hypot(x + 0.02 * z, y),
              t = (z - 1.12) / 0.56,
              out = 0.34 * (0.52 + 0.48 * (1 - clamp(t)) ** 2.2)
            dye(
              Math.max(l - out, 1.12 - z, z - 1.68, Math.min(out - 0.05 - l, z - 1.6)),
              t < 0.16 ? tone.wax : tone.verdigris,
              t < 0.16 ? 0.4 : 0.72,
              0.3,
            )
            put(rod(x, y, z, [0, 0, 1.55], [0.09, 0.03, 1.02], 0.036), stuff.iron, 0, 0, 0.5)
            put(egg(x - 0.09, y - 0.03, z - 1.0, 0.08, 0.08, 0.09), stuff.iron, 0, 0, 0.4)
          },
          poles([
            { a: [-0.55, -0.4, 0.3], b: [-0.05, -0.04, 2.12], r: 0.06 },
            { a: [0.6, -0.35, 0.3], b: [0.05, -0.04, 2.15], r: 0.06 },
            { a: [0.02, 0.62, 0.3], b: [0, 0.05, 2.18], r: 0.06 },
            { a: [-0.42, -0.28, 0.85], b: [0.45, -0.24, 0.88], r: 0.04 },
          ]),
          wraps([{ p: [0, -0.01, 1.96], r: 0.12, h: 0.26 }]),
          ropes([
            { a: [0, 0, 1.95], b: [0, 0, 1.66], r: 0.045 },
            { a: [0.75, 0.3, 0.2], b: [1, 0.95, -0.5], r: 0.045 },
          ]),
          deck({
            x0: -0.55,
            x1: 0.55,
            y0: -0.5,
            y1: 0.55,
            z: 0.44,
            along: 'x',
            wide: 0.22,
            seed: 3,
            gone: [3],
          }),
          weeds([[0.35, 0.72, 0.25, 0.6]]),
        ),
        solids: [{ x: 0, y: 0, w: 1.2, d: 1.2, z0: -0.4, z1: 1.8, look: false, stuff: 'wood' }],
      },
    ],
    { moss: 0.45 },
  )
}
