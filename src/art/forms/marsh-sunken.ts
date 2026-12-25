import { build, dwelling, join, move, type Bit, type Shape } from '../bits.ts'
import { chance, cloud, fract } from '../grain.ts'
import type { House } from '../house.ts'
import type { Part, Solid } from '../part.ts'
import { box, dye, put, stuff } from '../shapes.ts'
import { tone } from '../tones.ts'
import { pile } from './marsh-water.ts'
import { beam, deck, floorOf, poles, wraps, type P } from './timberwork.ts'

const half = Math.PI / 2

// 水に沈んだ階。入れず、上からも見えないので中を埋める。
const sunk = (long: number, deep: number, z: number): Bit => ({
  form: (x, y, h) =>
    put(Math.max(Math.abs(x) - long + 0.14, Math.abs(y) - deep + 0.14, h - z), stuff.dark),
})
// 水から出た屋根。棟に歩み板を通し、軒の台から斜めの板で上がる。
// 棟の両端 (x=±long) は桟橋や足場とつなぐ。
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
      move({ form }, 0, 0, down).form,
      sunk(o.long, o.deep, 0.4).form,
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
      pitch: 0.67,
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
      long: 3.1,
      deep: 2.5,
      pitch: 0.67,
      eave: 0.85,
      roof: 'slate',
      seed: 85,
      sag: 0.1,
      tilt: 0.13,
      dormer: 1.7,
      climbs: [{ x: -1.6, side: -1 }],
      ruin: [[-2.2, 1.5, 1.6, 0.8]],
    },
    [-3.9, -4.1, -0.6],
    [3.9, 3.3, 4.4],
    0.5,
  )

// 1階が水に沈み、2階だけが残る家。窓を戸口に広げ、桟橋の高さ z=0.9 から入る。
export function houseSunken(): Part {
  const tall = 2.7,
    down = 0.9 - tall
  const whole = dwelling({
    long: 3.05,
    deep: 2.4,
    floors: 2,
    tall,
    jetty: 0.4,
    pitch: 0.78,
    sag: 0.42,
    lean: 0.045,
    seed: 92,
    chimney: true,
    roof: 'slate',
    plan: ['水の下の部屋', { cut: 'x', at: 0.45, door: 0.5, wide: 1.15, a: '寝室', b: '物置' }],
    ruin: [
      [2.45, -1.5, 5.5, 1.5],
      [3.35, -2.7, 5.3, 1.4],
    ],
    openings: [
      { side: 0, u: -0.6, z: tall + 0.1, w: 1.15, h: 2.05, fit: 'open' },
      { side: 0, u: -2.1, z: tall + 0.95, w: 0.9, h: 1.05, fit: 'open' },
      { side: 0, u: 1.7, z: tall + 0.95, w: 0.95, h: 1.05, fit: 'boarded' },
      { side: 1, u: 0.1, z: tall + 0.95, w: 0.95, h: 1.05, fit: 'open' },
      { side: 2, u: -1.5, z: tall + 0.95, w: 0.95, h: 1.05, fit: 'dim' },
      { side: 0, u: -2, z: 1, w: 1.1, h: 0.9, fit: 'boarded' },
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
      sunk(3.05, 2.4, 0.72),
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
    { moss: 0.5, ivy: 0.1, seed: 92 },
  )
}
