import { Cast, Volumes, type Subject } from '../body/index.ts'
import { once } from '../body/core/carvings.ts'
import { between, type Pose } from '../body/core/figure.ts'
import { bone, grain, tint, warm } from '../body/core/ink.ts'
import { add, blend, frame, pointing, type Vec } from '../body/core/rig.ts'
import { ball, carved, mottle, sculpt, type Field } from '../body/core/sculpt.ts'
import { lay } from '../body/gear/present.ts'
import { clamp, least, mix, smooth } from '../core/math.ts'
import { tableOf } from '../core/keys.ts'
import { Air } from '../render/air.ts'
import { isle } from '../render/isle.ts'
import { project } from '../render/screen.ts'
import { Sight, type Lamp } from '../render/sight.ts'
import { heartbeat, skyOf } from '../render/sky.ts'
import type { Shot } from '../render/stage.ts'
import { classes, type ClassId } from '../sim/state.ts'
import type { Pos, Site } from '../world/site.ts'
import type { Space } from '../world/space.ts'
import type { Carver } from './carver.ts'

// 護送の舟。タイトルでは後ろから島へ向かう姿を、クラス選択では乗っている4人を寄って見せる。
// 舟の向き。u は舳先から艫、v は舟の幅。
const deck = -0.35
type Seat = {
  at: readonly [number, number, number]
  // 舟の上で向く角度。
  face: number
  // 黙っている間と、話す間の姿勢。
  rest: Pose
  told: Partial<Pose>
  // 話す間に渡し守の灯りが照らす所と、灯りを持つ手の振れ。
  light: Vec
  swing: number
  // 椀を持つ手。0 は左、1 は右、0.5 は両手。
  cup: number
}
const pose = (p: Omit<Pose, 'hipTurn' | 'skirt' | 'lock' | 'face'>): Pose => ({
  hipTurn: [0, 0, 0],
  skirt: 0,
  lock: 0,
  face: 0,
  ...p,
})
export const seats: Readonly<Record<ClassId, Seat>> = {
  // 舳先で片膝をつき、島を見ている。
  knight: {
    at: [-2.45, 0.05, 0],
    face: 2.2,
    rest: pose({
      hips: [-0.02, 0, 0.5],
      feet: [
        [0.36, -0.13, 0.065],
        [-0.4, 0.13, 0.09],
      ],
      toes: [
        [0, 0, -0.1],
        [1.2, 0, 0],
      ],
      spine: [0.12, 0, 0],
      neck: [-0.12, 0, 0],
      hands: [
        [0.4, -0.1, 0.64],
        [0.38, 0.03, 0.66],
      ],
      elbows: [
        [-0.5, -1, -0.3],
        [-0.5, 1, -0.3],
      ],
      knees: [
        [1, -0.1, 0],
        [1, 0.1, 0],
      ],
      grip: [true, true],
    }),
    told: { neck: [-0.02, 0, -1.35] },
    light: [-1.9, 0.9, 1.3],
    swing: -0.16,
    cup: 0.5,
  },
  // 木箱に腰掛け、背を丸めて手を見ている。
  headsman: {
    at: [-0.95, -0.62, 0],
    face: 0.15,
    rest: pose({
      hips: [-0.15, 0, 0.46],
      feet: [
        [0.34, -0.22, 0.065],
        [0.3, 0.24, 0.065],
      ],
      toes: [
        [0, 0, -0.3],
        [0, 0, 0.35],
      ],
      spine: [0.66, 0, 0],
      neck: [0.42, 0, 0],
      hands: [
        [0.44, -0.09, 0.52],
        [0.44, 0.08, 0.5],
      ],
      elbows: [
        [-0.2, -1, 0],
        [-0.2, 1, 0],
      ],
      knees: [
        [1, -0.5, 0],
        [1, 0.5, 0],
      ],
      grip: [false, false],
    }),
    told: { neck: [-0.45, 0, 0], spine: [0.55, 0, 0] },
    light: [-0.6, 0.55, 1.35],
    swing: -0.06,
    cup: 0.5,
  },
  // 舟の縁にしゃがみ、水面を目で追う。
  hunter: {
    at: [0.25, -1.12, 0.62],
    face: -0.6,
    rest: pose({
      hips: [-0.1, 0, 0.3],
      feet: [
        [0.12, -0.17, 0.065],
        [0.14, 0.17, 0.065],
      ],
      toes: [
        [0, 0, -0.3],
        [0, 0, 0.3],
      ],
      spine: [0.75, 0, 0.1],
      neck: [-0.15, 0, 0.5],
      hands: [
        [0.36, -0.12, 0.12],
        [0.34, 0.1, 0.34],
      ],
      elbows: [
        [-0.3, -1, 0.2],
        [-0.3, 1, 0.2],
      ],
      knees: [
        [1, -0.6, 0.3],
        [1, 0.6, 0.3],
      ],
      grip: [false, false],
    }),
    told: { neck: [-0.45, 0, -0.25] },
    light: [0.6, -0.1, 1.7],
    swing: 0.02,
    cup: 1,
  },
  // 袋にもたれ、手枷をいじっている。
  robber: {
    at: [1.2, -0.1, 0],
    face: 0.5,
    rest: pose({
      hips: [-0.12, 0, 0.14],
      feet: [
        [0.7, -0.16, 0.08],
        [0.4, 0.2, 0.065],
      ],
      toes: [
        [-0.9, -0.2, -0.3],
        [0, 0, 0.2],
      ],
      spine: [-0.38, 0, 0],
      neck: [0.62, 0, 0],
      hands: [
        [0.24, -0.05, 0.56],
        [0.25, 0.05, 0.6],
      ],
      elbows: [
        [-0.2, -1, -0.4],
        [-0.2, 1, -0.4],
      ],
      knees: [
        [1, -0.1, 1],
        [1, 0.3, 1],
      ],
      grip: [true, true],
    }),
    told: { neck: [0.12, 0, -0.15] },
    light: [1.5, 0.95, 1.3],
    swing: 0.06,
    cup: 0.5,
  },
}
// タイトルで島を向いて座る位置、高さ、向き。4人の影が重ならないように離す。
export const ahead: Readonly<Record<ClassId, readonly [number, number, number, number]>> = {
  knight: [-2.35, 0.1, 0, 3],
  headsman: [-1, -0.62, 0, 2.6],
  hunter: [0.75, 1.1, 0.6, -2.9],
  robber: [0.75, -0.3, 0, 2.5],
}
// 話す人の体の、画面の中央からの位置。
const spots: Readonly<Record<ClassId, readonly [x: number, y: number]>> = {
  knight: [-201, -66],
  headsman: [-83, -44],
  hunter: [92, -84],
  robber: [112, 24],
}
export const escorting: Partial<Pose> = {
  hands: [
    [0.52, -0.34, 1.62],
    [0.3, 0.26, 1.05],
  ],
  elbows: [
    [-0.3, -1, -0.6],
    [-0.5, 1, -0.6],
  ],
  grip: [true, true],
  spine: [0.1, 0, 0],
  neck: [0.05, 0, -0.2],
}
export const punting: Partial<Pose> = {
  ...escorting,
  hands: [
    [0.36, -0.1, 1.35],
    [0.34, 0.2, 1.05],
  ],
  spine: [0.18, 0, 0],
}
// 渡し守の足元に積んだ4人の武器。
const pile = [
  ['greataxe', 0, 0, 0.02, 2.9, 'headsman'],
  ['shield', 0.1, -0.35, 0.05, 0.2, 'knight'],
  ['sword', 0.05, 0.1, 0.09, 3.3, 'knight'],
  ['bow', -0.1, 0.05, 0.12, 2.7, 'hunter'],
  ['pickaxe', 0.05, 0.2, 0.06, 3.05, 'robber'],
] as const
// 手枷をつなぐ鎖の輪。一つおきに向きを変えて連ねる。
const link = (n: number) =>
  once(`passage-link${n}`, () =>
    sculpt(
      grain,
      [-0.04, -0.04, -0.045],
      [0.04, 0.04, 0.045],
      [
        {
          field: (x, y, z) =>
            Math.hypot(Math.hypot(n ? x : y, z * 0.7) - 0.013, n ? y : x) - 0.0095,
          ink: tint(0x5a5a62, n ? 1.2 : 0.55, 7),
        },
      ],
    ),
  )
const dregs = ball(0.012, 0, 0, 0.066, 0.066, 0.066),
  drink: Field = (x, y, z) => Math.max(dregs(x, y, z), x - 0.034)
// 渡し守が配った骨の椀。口は +x。飲む前は、神の血が底から光る。
const bowl = (full: boolean) =>
  once(`passage-bowl${full ? 'full' : ''}`, () => {
    const cup = ball(0.005, 0, 0, 0.082, 0.082, 0.082),
      hollow = ball(0.03, 0, 0, 0.066, 0.066, 0.066)
    const shell = carved((x, y, z) => Math.max(cup(x, y, z), x - 0.05), hollow)
    return sculpt(
      grain / 1.5,
      [-0.09, -0.09, -0.09],
      [0.06, 0.09, 0.09],
      [
        {
          field: shell,
          ink: (x, y, z) =>
            x > 0.036 ? bone(1.5) : bone(0.7 + 0.5 * mottle(x, y, z, 30, 4) - (full ? 0 : 0.1)),
        },
        ...(full ? [{ field: drink, ink: warm }] : []),
      ],
    )
  })
// 飲む時刻。選ばれた人が最後に飲む。4人の血が一度に脈を打ってから、渡し守が武器を押し出す。
const sips = { first: 0.15, every: 0.7, last: 2.3, swallow: 1.05, down: 1.45 } as const
export const rite = { throb: 4.15, shove: 4.8, over: 5.7 } as const
const sipOf = (c: ClassId, chosen: ClassId) =>
  c === chosen
    ? sips.last
    : sips.first +
      sips.every *
        classes
          .toReversed()
          .filter((v) => v !== chosen)
          .indexOf(c)
// 灯りは、椀を上げた人へ順に向く。
const litBy = (chosen: ClassId, since: number) =>
  least(
    classes.filter((c) => c !== chosen && sipOf(c, chosen) <= since && since < sips.last - 0.1),
    (c) => -sipOf(c, chosen),
  ) ?? chosen
const across = Math.cos(deck),
  aside = Math.sin(deck)
// 画面の奥が舟のどちら側になるか。
const angleOf = (way: number) => Math.atan2(-Math.cos(way), -Math.sin(way))
const views = {
  title: { angle: angleOf(deck + Math.PI + 0.5), tilt: 0.245, k: 43, right: -0.42, up: 3 },
  classes: { angle: angleOf(deck + Math.PI + 0.95), tilt: 0.4, k: 100, right: 0, up: 0.62 },
} as const
type Passenger = keyof typeof views

export class Passage {
  private cast = new Cast()
  private bodies = new Volumes()
  private air = new Air()
  private sight = new Sight()
  private carver: Pick<Carver, 'ready'>
  private chosen: ClassId = 'knight'
  private since = 0
  // 顔を上げている度合いと、灯りの向き。
  private raised = tableOf(classes, () => 0)
  private light: Vec = [...seats.knight.light]
  private swing = seats.knight.swing
  private eye: Vec = [...spots.knight, 0]
  // 全員の断面が揃ったか。揃うまで舟を見せない。
  ready = false
  constructor(carver: Pick<Carver, 'ready'>) {
    this.carver = carver
  }
  // 椀を口へ運び始めた時刻と、前のコマの頭の位置。
  private handed: number | undefined
  private heads: Partial<Record<ClassId, Vec>> = {}
  get given() {
    return this.handed !== undefined
  }
  // 椀を渡してからの秒数。
  passed(seconds: number) {
    return this.handed === undefined ? -1 : seconds - this.handed
  }
  give(seconds: number) {
    this.handed = seconds
  }
  choose(c: ClassId, seconds: number) {
    this.handed = undefined
    if (c === this.chosen) return
    this.chosen = c
    this.since = seconds
  }
  frame(
    kind: Passenger,
    site: Site,
    space: Space,
    at: Pos,
    seconds: number,
    dt: number,
    set: { bright: number; flash: number; plain: boolean; still?: boolean },
  ): Shot {
    this.bodies.count = 0
    this.bodies.models.length = 0
    this.air.clear()
    const view = views[kind],
      title = kind === 'title',
      since = seconds - (this.handed ?? Infinity),
      // 飲み終えた後の一打は、舟の4人にそろって打つ。
      struck = since > rite.throb ? Math.exp(-(since - rite.throb) * 3.2) : 0,
      beat = set.still ? 0 : Math.max(heartbeat(seconds), struck) * (0.4 + 0.6 * set.flash),
      facing = Math.atan2(Math.cos(view.angle), Math.sin(view.angle)),
      floor = 0.16,
      seen = litBy(this.chosen, since)
    const on = (u: number, v: number) => ({
      x: at.x + across * u - aside * v,
      y: at.y + aside * u + across * v,
    })
    const figures: { x: number; y: number; z: number; tall: number }[] = []
    const lamps: Lamp[] = []
    const base = { layer: at.layer, hue: [1.24, 0.79, 0.4] as const, reach: 3.4 }
    const hands: (readonly Vec[])[] = []
    const talking = seconds - this.since,
      now = classes.indexOf(this.chosen),
      ease = 1 - Math.exp(-dt * 5.5)
    let whole = true,
      flame: Vec = [at.x, at.y, 0]
    const shove = clamp((since - rite.shove) / 0.7)
    classes.forEach((c, i) => {
      const seat = seats[c],
        [u, v] = title ? ahead[c] : seat.at,
        p = on(u, v)
      this.raised[c] += ((!title && c === this.chosen ? 1 : 0) - this.raised[c]) * ease
      const up = this.raised[c],
        idle = 1 - up
      const sip = title ? -1 : since - sipOf(c, this.chosen),
        // 元から背を丸めている者は、急に下ろすと髪が跳ね上がる。
        bent = clamp(seat.rest.spine[0] + seat.rest.neck[0]),
        lifted = smooth(0, 0.5, sip) * (1 - smooth(sips.down, sips.down + 0.45 + 0.4 * bent, sip)),
        tip = smooth(0.45, 0.75, sip) * (1 - smooth(sips.down - 0.15, sips.down + 0.1, sip))
      const own = between(seat.rest, { ...seat.rest, ...seat.told }, Math.max(up, lifted))
      // 話していない間の癖。水面を追う、手を握り直す、手枷を引く。
      if (c === 'headsman') own.neck = add(own.neck, [0.05 * Math.sin(seconds * 0.5) * idle, 0, 0])
      if (c === 'hunter') own.neck = add(own.neck, [0, 0, 0.28 * Math.sin(seconds * 0.8) * idle])
      if (c === 'robber') {
        const tug = Math.sin(seconds * 7) * Math.max(0, Math.sin(seconds * 1.7)) * 0.022 * idle
        own.hands = [own.hands[0], add(own.hands[1], [tug, 0, -tug])]
        own.neck = add(own.neck, [0, 0, 0.06 * Math.sin(seconds * 0.9) * idle])
      }
      // 隣の者は、話している人へちらりと目をやる。
      if (!title && Math.abs(i - now) === 1) {
        const g = smooth(1.1, 1.5, talking) * (1 - smooth(2.4, 3, talking))
        own.neck = blend(own.neck, [-0.12, 0, i < now ? 0.55 : -0.55], g * 0.8)
      }
      const z = floor + (title ? ahead[c][2] : seat.at[2]),
        turn = facing + (title ? ahead[c][3] : seat.face)
      if (sip > 0) {
        // 顎を上げて飲み干し、喉を焼かれて体を折る。
        const burn = smooth(sips.down, sips.down + 0.3, sip) * (1 - smooth(2.3, 3.2, sip)),
          cough = Math.sin(sip * 19) * burn
        own.spine = blend(own.spine, [Math.min(own.spine[0], 0.1) - 0.16 * tip, 0, 0], lifted)
        own.neck = blend(own.neck, [-0.15 - 0.5 * tip, 0, 0], lifted)
        const room = 1 - bent
        own.spine = add(own.spine, [0.3 * burn * room + 0.03 * cough + 0.12 * struck, 0, 0])
        own.neck = add(own.neck, [0.35 * burn * room - 0.16 * struck, 0, 0.05 * cough])
        const head = this.heads[c]
        if (head) {
          const [dx, dy] = [head[0] - p.x, head[1] - p.y],
            mouth: Vec = [
              dx * Math.cos(turn) + dy * Math.sin(turn),
              dy * Math.cos(turn) - dx * Math.sin(turn),
              head[2] - z,
            ]
          const held = (side: number) =>
            add(mouth, [0.17 - 0.03 * tip, 0.065 * side, -0.13 + 0.07 * tip])
          own.hands = [blend(own.hands[0], held(-1), lifted), blend(own.hands[1], held(1), lifted)]
          own.elbows = [
            blend(own.elbows[0], [-0.2, -1, -0.5], lifted),
            blend(own.elbows[1], [-0.2, 1, -0.5], lifted),
          ]
        }
      }
      const drunk = sip > sips.swallow
      const s: Subject = {
        id: `passage/${c}`,
        kind: c,
        seed: 20,
        ...p,
        z,
        facing: turn,
        beat,
        seat: own,
        // 飲んだ血は、喉から腕へ透けていく。
        ...(drunk && { vein: sip > sips.swallow + 0.6 ? 2 : 1 }),
      }
      // 飲んだ後の体は、選んでいる間に頼んでおく。
      if (!title) for (const vein of [1, 2]) this.carver.ready({ ...s, vein })
      if (this.carver.ready(s)) {
        const { head, hands: pair } = this.cast.draw(this.bodies, s, seconds)
        this.heads[c] = head
        hands[i] = pair
        if (!title) this.bowl(pair, head, seat.cup, { lifted, tip, full: !drunk })
      } else whole = false
      figures.push({ x: s.x, y: s.y, z: s.z, tall: 1.2 })
    })
    // 渡し守。タイトルでは竿で舟を押し、選ぶ間は灯りを人へ向ける。
    {
      const [u, v, face] = title ? [2.75, 0.15, 3] : [2.95, -0.35, 2.9],
        push = Math.sin(seconds * 0.75),
        kick = shove < 1 ? Math.sin(Math.PI * shove) : 0
      this.swing += (seats[seen].swing - this.swing) * ease
      this.eye = blend(this.eye, [...spots[seen], 0], ease)
      const own: Partial<Pose> = title
        ? {
            ...punting,
            spine: [0.2 + 0.1 * push, 0, 0],
            hands: [
              add(punting.hands![0], [0.1 * push, 0, -0.08 * push]),
              add(punting.hands![1], [0.12 * push, 0, -0.1 * push]),
            ],
          }
        : {
            ...escorting,
            hands: [add(escorting.hands![0], [0, this.swing, 0]), escorting.hands![1]],
            feet: [
              [0.02 + 0.34 * kick, -0.1, 0.065 + 0.05 * kick],
              [-0.02, 0.1, 0.065],
            ],
          }
      const m: Subject = {
        id: 'passage/escort',
        kind: 'escort',
        seed: 3,
        ...on(u, v),
        z: 0.2,
        facing: facing + face,
        beat,
        seat: own,
        ...(!title && { left: { item: 'lantern', lit: true } }),
      }
      if (this.carver.ready(m)) {
        const f = this.cast.draw(this.bodies, m, seconds).flame
        if (f) {
          flame = f
          lamps.push({ ...base, reach: 3, x: f[0], y: f[1], z: f[2], power: 0.8 })
        }
      } else whole = false
      figures.push({ x: m.x, y: m.y, z: 0.2, tall: 1.8 })
    }
    const flicker = 1 + 0.05 * set.flash * Math.sin(seconds * 11) * Math.sin(seconds * 7.3)
    {
      const boat: Subject = {
        id: 'passage/skiff',
        kind: 'skiff',
        seed: 1,
        ...on(0, 0),
        z: 0,
        facing: deck,
        beat,
        ...(title && { left: { item: 'lantern', lit: true } }),
      }
      if (this.carver.ready(boat)) flame = this.cast.draw(this.bodies, boat, seconds).flame ?? flame
      else whole = false
    }
    this.ready = whole
    if (title) {
      const [x, y, z] = flame
      lamps.push({ ...base, reach: 6, x, y, z, power: 1.7 * flicker })
    } else {
      this.light = blend(this.light, seats[seen].light, ease)
      const [u, v, z] = this.light
      lamps.push({ ...base, ...on(u, v), z, power: 1.1 * flicker })
    }
    // 脈を打つ間は、体の中の血が周りを照らす。
    if (struck > 0.05)
      for (const p of figures.slice(0, 4))
        lamps.push({
          ...base,
          hue: [1.4, 0.42, 0.1],
          reach: 1.6,
          ...p,
          z: p.z + 0.7,
          power: struck,
        })
    if (whole) this.chains(hands)
    for (const [item, du, dv, dz, turn, whose] of pile) {
      const slid = whose === this.chosen ? smooth(0.25, 1, shove) * 0.75 : 0
      const p = on((title ? 2 : 2.1) + du - slid, (title ? 0.5 : 0.35) + dv + slid * 0.3),
        placed = {
          root: frame(p.x, p.y, 0.17 + dz, turn + deck),
          size: 1,
        }
      lay(this.bodies, placed, { item }, {})
    }
    this.sight.illuminate(space, lamps, at)
    this.sight.look(
      space,
      { ...at, z: at.z, facing, crouch: false, storey: 'passage' },
      seconds,
      15,
    )
    const camera = {
      x: at.x + Math.cos(view.angle) * view.right,
      y: at.y - Math.sin(view.angle) * view.right,
      z: view.up + 0.02 * Math.sin(seconds * 1.2),
      k: view.k,
      angle: view.angle,
      tilt: view.tilt,
    }
    const bow = project(camera, ...flame)
    return {
      camera,
      layer: at.layer,
      cut: undefined,
      lit: true,
      sky: skyOf({ hour: 0.6, weather: 'clear', strength: 0, layer: at.layer, seconds }),
      // 高さ0は、手前の物を抜いて見せる相手がいない印。
      hero: { ...at, tall: 0 },
      indoors: false,
      things: [],
      bodies: this.bodies,
      figures,
      pressed: 0,
      loomed: 0,
      sight: this.sight,
      air: this.air,
      beat,
      gore: 1,
      mood: [set.bright * mix(0.96, 1.02, clamp(title ? 1 : 0)), 1, 0, 0],
      pulse: [0, 0, 1, seconds],
      seconds,
      plain: set.plain,
      offing: {
        ahead: title,
        row: title ? isle.row : 78,
        alive: set.still ? 0 : 1,
        force: 0.4 + 0.6 * set.flash,
        lantern: [320 + bow.x, 180 + bow.y, title ? flicker : 0.55 * flicker],
        rim: title ? 1 : 0.25,
        spot: title
          ? undefined
          : [
              320 + this.eye[0],
              180 + this.eye[1],
              1 -
                0.75 *
                  smooth(rite.throb - 0.35, rite.throb, since) *
                  (1 - smooth(rite.throb + 0.5, rite.shove + 0.3, since)),
            ],
      },
    }
  }
  // 飲むまでは片手か両手で持ち、口へ運ぶ間は両手で挟む。
  private bowl(
    [a, b]: readonly Vec[],
    head: Vec,
    cup: number,
    o: { lifted: number; tip: number; full: boolean },
  ) {
    const at = add(blend(a!, b!, mix(cup, 0.5, o.lifted)), [0, 0, 0.045 * (1 - 0.6 * o.lifted)]),
      to: Vec = [head[0] - at[0], head[1] - at[1], 0],
      far = Math.hypot(to[0], to[1]) || 1
    const way: Vec = [(to[0] / far) * o.tip, (to[1] / far) * o.tip, 1 - 0.95 * o.tip]
    this.bodies.put(bowl(o.full), pointing(at, way, [-to[1], to[0], 0.01]), {})
  }
  // 手首から手首へ、4人を一本の鎖でつなぐ。
  private chains(hands: readonly (readonly Vec[])[]) {
    const hang = (a: Vec, b: Vec, sag: number, low: number) => {
      const long = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]),
        n = Math.max(2, Math.round((long + sag * 1.4) / 0.052))
      let last = a
      for (let k = 1; k <= n; k++) {
        const t = k / n,
          to: Vec = [
            mix(a[0], b[0], t),
            mix(a[1], b[1], t),
            Math.max(low, mix(a[2], b[2], t) - sag * 4 * t * (1 - t)),
          ]
        this.bodies.put(
          link(k % 2),
          pointing(last, [to[0] - last[0], to[1] - last[1], to[2] - last[2] + 1e-4], [0, 0.3, 1]),
          {},
        )
        last = to
      }
    }
    hands.forEach((pair, i) => {
      hang(pair[0]!, pair[1]!, 0.05, 0)
      const next = hands[i + 1]
      if (next) hang(pair[1]!, next[0]!, 0.32, 0.18)
    })
  }
}
