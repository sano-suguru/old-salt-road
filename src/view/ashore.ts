import type { Subject } from '../body/index.ts'
import type { Pose } from '../body/core/figure.ts'
import { clamp, mix, smooth } from '../core/math.ts'
import type { Lamp } from '../render/sight.ts'
import type { Thing } from '../render/stage.ts'
import { cast, landingOf } from '../sim/ashore.ts'
import { itemOf } from '../sim/data/items.ts'
import type { Game } from '../sim/game.ts'
import { classes, rate } from '../sim/state.ts'
import { ahead, escorting, punting, seats } from './passage.ts'

// 島へ降ろした護送の舟。渡し守は武器を投げ、島に足を下ろさないまま沖へ戻る。
const berth = { x: -5.35, y: 0 }
const throwing = (now: number): Partial<Pose> => {
  const t = now + 1.5 - cast.throw / rate
  // 腰を入れて振りかぶり、下から放る。
  const back = smooth(0.4, 1.2, t) * (1 - smooth(1.35, 1.6, t)),
    out = smooth(1.35, 1.6, t) * (1 - smooth(1.9, 2.7, t))
  return {
    ...escorting,
    hands: [
      [0.22 - 0.4 * back + 0.42 * out, -0.24, 1.0 - 0.15 * back + 0.45 * out],
      escorting.hands![1],
    ],
    spine: [0.12 - 0.1 * back + 0.25 * out, 0, 0.35 * back - 0.25 * out],
    neck: [0.05, 0, 0],
  }
}
export type Leaving = { riders: Subject[]; lamp: Lamp; thrown: Thing[] }
export function leaving(g: Game, k: number, beat: number): Leaving | undefined {
  const a = g.state.ashore
  if (!a || g.state.hero.layer) return undefined
  const tick = g.tick + k - a.since,
    t = tick / rate,
    off = Math.max(0, (tick - cast.leave) / rate),
    // 押し出してから、ゆっくり速さが乗る。
    far = 1.05 * (off - 2.4 * (1 - Math.exp(-off / 2.4))),
    turn = 0.16 * smooth(3, 26, off),
    fade = 1 - smooth(20, 32, far)
  if (fade <= 0) return undefined
  const x = a.x + berth.x - far * Math.cos(turn * 0.5),
    y = a.y + berth.y - far * Math.sin(turn * 0.5),
    on = (u: number, v: number) => ({
      x: x + Math.cos(turn) * u - Math.sin(turn) * v,
      y: y + Math.sin(turn) * u + Math.cos(turn) * v,
    }),
    bob = 0.02 * Math.sin(t * 1.3)
  const common = { beat, fade }
  const riders: Subject[] = [
    {
      id: 'ashore/skiff',
      kind: 'skiff',
      seed: 1,
      x,
      y,
      z: bob,
      facing: turn,
      left: { item: 'lantern', lit: true },
      ...common,
    },
  ]
  for (const c of classes) {
    if (c === g.state.hero.cls) continue
    const [u, v, up, face] = ahead[c]
    riders.push({
      id: `ashore/${c}`,
      kind: c,
      seed: 20,
      ...on(u, v),
      z: 0.16 + up + bob,
      facing: turn + 0.5 + face,
      seat: seats[c].rest,
      ...common,
    })
  }
  const push = Math.sin(off * 1.3),
    about = smooth(0, 1.4, off)
  riders.push({
    id: 'ashore/escort',
    kind: 'escort',
    seed: 3,
    ...on(2.75, 0.15),
    z: 0.2 + bob,
    facing: turn + mix(0, Math.PI, about),
    seat:
      off > 0
        ? {
            ...punting,
            spine: [0.2 + 0.12 * push, 0, 0],
            hands: [
              [0.36 + 0.12 * push, -0.1, 1.35 - 0.1 * push],
              [0.34 + 0.14 * push, 0.2, 1.05 - 0.12 * push],
            ],
          }
        : throwing(t),
    ...common,
  })
  const from = on(3.1, -0.2),
    way = clamp((tick - cast.throw) / (cast.land - cast.throw))
  const thrown = way
    ? a.arms.map((s, i): Thing => {
        const to = landingOf(a, i)
        return {
          part: itemOf(s.id).part,
          x: mix(from.x, to.x, way),
          y: mix(from.y, to.y, way),
          z: mix(1.25, a.z, way) + 1.5 * way * (1 - way) * 2,
          turn: 0.6 + i + way * 5,
        }
      })
    : []
  return {
    riders,
    lamp: {
      layer: 0,
      ...on(-3.29, 0.95),
      z: 2,
      hue: [1.24, 0.79, 0.4],
      power: 1.1 * fade * (0.95 + 0.05 * Math.sin(t * 11)),
      reach: 6,
    },
    thrown,
  }
}
