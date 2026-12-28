import { clamp, ease as smooth, mix, wrap } from '../../core/math.ts'
import { advance, approach, type Puppet } from '../core/puppet.ts'
import { add, along, at, blend, bone, chain, frame, reach, type Vec } from '../core/rig.ts'
import type { Dress, Volumes } from '../core/volume.ts'
import type { Body } from '../index.ts'
import type { Drawn } from '../motion/human.ts'
import type { Subject } from '../subject.ts'
import { dressed, struck } from './giant/brute.ts'
import { lock, nape, shoulder, span, tenant, type Bit } from './giant/lodger.ts'
import { line, phased } from './giant/pose.ts'
import { memory } from './giant/step.ts'

// 間借り人。背を天井に付けて四つ足で這い、真下の相手へ上半身を下げて両手を伸ばす。
// aloft は天井の高さ。0 に近い間は、床を腹ばいで這って壁へ戻る。
const recall = memory(() => ({ up: -1, yaw: 0, sway: 0, swing: 0 }))
// 手足の付け根から見た置き場。[前後、横]
const pads = [
  [0.52, 0.62],
  [-0.5, 0.5],
] as const
function draw(out: Volumes, s: Subject, seconds: number, m: Puppet): Drawn {
  const size = s.size ?? 1,
    k = recall(m),
    high = s.aloft ?? 0,
    dead = s.dead ?? -1
  advance(m, s, seconds, 1.15, { turning: 5 })
  const { dt } = m,
    dress = dressed({}, s),
    want = high > 0.7 && dead < 0 ? 1 : 0
  if (k.up < 0) k.up = want
  // 天井を離れると、手足を縮めて丸まり、床に着いてから広げる。
  k.up = approach(k.up, want, want ? 5 : 9, dt)
  const up = smooth(clamp(k.up)),
    act = s.act,
    u = act ? phased(act) : 0,
    reaches = act?.name === 'grasp' || act?.name === 'hold',
    low = !reaches
      ? 0
      : act.name === 'hold'
        ? 1
        : line(u, [0, 0], [0.45, 0.35], [0.8, 0.45], [1.3, 1], [2.3, 0.92], [3, 0])
  const breath = Math.sin(m.time * 1.3 + m.seed),
    hit = struck(s, 0.4),
    down = clamp((s.stagger ?? 0) * 1.6) * (1 - up)
  const lie = dead < 0 ? down : smooth(clamp(dead / 0.5))
  // 息が絶えると、縮めた手足が伸びる。
  const limp = smooth(clamp((dead - 0.5) / 0.9))
  const z = s.z + high + mix(mix(0.36, 0.13, lie), mix(-0.2, -0.3, low), up) * size
  // 腹を下に向ける。下がる時は、腰を天井に残して頭から降りる。
  const pitch = Math.PI / 2 + mix(-0.12 + 0.04 * breath, 0.05 * breath + low * 0.95, up) - hit * 0.3
  const turnover = mix(lie * 2.7, 0, up)
  k.sway = approach(k.sway, clamp(m.turn * 0.16, -0.3, 0.3), 5, dt)
  k.swing = approach(
    k.swing,
    clamp((m.vx * Math.cos(m.angle) + m.vy * Math.sin(m.angle)) * 0.28, -0.5, 0.5),
    3,
    dt,
  )
  const root = frame(s.x, s.y, z, m.angle, 0, 0, size)
  const crawl = Math.sin(m.phase) * m.go
  const trunk = chain(
    root,
    chain(
      frame(-0.3, 0, 0, k.sway + 0.09 * crawl, 0, turnover),
      frame(0, 0, 0, 0, pitch, 0.07 * crawl),
    ),
  )
  out.put(tenant('trunk'), trunk, dress)
  const plane = s.z + high * up
  const hands: Vec[] = []
  for (const side of [-1, 1] as const)
    for (const back of [0, 1] as const) {
      const from = at(
        trunk,
        back ? [0, 0.12 * side, -0.03] : [shoulder[0], shoulder[1] * side, shoulder[2]],
      )
      // 対角の手足を同時に運ぶ。
      const p = m.phase + (side > 0 === !back ? 0 : Math.PI) + back * 0.5,
        go = Math.cos(p) * 0.2 * m.go,
        lift = Math.max(0, Math.sin(p)) * 0.13 * m.go,
        [px, py] = pads[back],
        jut = 0.05 * Math.sin(m.seed + side * 2 + back)
      let to: Vec = at(root, [px - 0.02 + go + jut, side * (py + jut), 0])
      to = [to[0], to[1], plane + mix(0.03 + lift, -0.04 - lift, up)]
      // 床では、片手を振り上げて引っ掻く。
      if (!back && side > 0 && act?.name === 'claw') {
        const raise = line(u, [0, 0], [0.8, 1], [1.4, 0.1], [2, 0], [3, 0]),
          thrust = line(u, [0, 0], [0.8, -0.35], [1.3, 0.55], [2.2, 0.4], [3, 0])
        to = add(to, along(root, [thrust, -0.25 * clamp(thrust * 2), raise * 0.75]))
      }
      if (lie)
        to = blend(
          to,
          add(
            from,
            along(root, [
              back ? mix(-0.2, -0.95, limp) : mix(0.35, 0.85, limp),
              side * mix(0.5, back ? 0.3 : 0.75, limp),
              mix(0.45, -0.08, limp),
            ]),
          ),
          lie,
        )
      if (!back && low) {
        const look = s.look ?? {
          x: at(root, [0.35, 0, 0])[0],
          y: at(root, [0.35, 0, 0])[1],
          z: s.z + 1.5,
        }
        const open =
            act!.name === 'hold' ? 0.09 : line(u, [0, 0.3], [0.8, 0.42], [1.35, 0.07], [3, 0.2]),
          c = Math.cos(m.angle),
          n = Math.sin(m.angle)
        const deep: Vec = [
          look.x - n * side * open,
          look.y + c * side * open,
          mix(plane - 0.8, look.z - 0.02, clamp(low * 1.6 - 0.6)),
        ]
        to = blend(to, deep, smooth(clamp(low * 2.4)))
      }
      limbs(out, trunk, from, to, side, back, up, reaches && low > 0.5, dress, size, lie)
      if (!back) hands.push(to)
    }
  const top = face(out, s, m, k, trunk, up, low, dress, size)
  tatters(out, m, k, trunk, dress, size, s.z)
  return {
    head: top,
    chest: at(trunk, [0, 0, 0.45]),
    hands: [hands[0]!, hands[1]!],
    feet: [at(root, [-0.4, -0.3, 0]), at(root, [-0.4, 0.3, 0])],
  }
}
function limbs(
  out: Volumes,
  trunk: readonly number[],
  from: Vec,
  to: Vec,
  side: 1 | -1,
  back: 0 | 1,
  up: number,
  hooks: boolean,
  dress: Dress,
  size: number,
  lie: number,
) {
  const t = [...trunk],
    end = side > 0 ? 'R' : 'L'
  const [a, b, first, second]: [number, number, Bit, Bit] = back
    ? [span.thigh, span.shin, `thigh${end}`, `shin${end}`]
    : [span.upper, span.fore, `upper${end}`, `fore${end}`]
  // 肘と膝は、天井では下へ、床では上へ張り出す。
  const bend = add(along(t, [0, side * 0.7, back ? -0.5 : 0.35]), [
    0,
    0,
    mix(1.1, -1.1, up) * (1 - lie * 0.7),
  ])
  const [knee, tip] = reach(from, to, a * size, b * size, bend),
    ahead = along(t, [1, 0, 0])
  out.put(tenant(first), bone(from, knee, ahead, size), dress)
  out.put(tenant(second), bone(knee, tip, ahead, size), dress)
  const out2 = along(t, [0, 0, back ? -1 : 1])
  if (back) out.put(tenant('foot'), bone(tip, add(tip, [0, 0, mix(-1, 1, up)]), out2, size), dress)
  else if (hooks)
    out.put(
      tenant('hook'),
      bone(
        tip,
        add(tip, blend([tip[0] - knee[0], tip[1] - knee[1], tip[2] - knee[2]], [0, 0, -0.3], 0.5)),
        along(t, [0, -side, 0]),
        size,
      ),
      dress,
    )
  else {
    const flat = add(blend(out2, along(t, [0, side, 0]), 0.35), [0, 0, 0.02])
    out.put(tenant('open'), bone(tip, add(tip, flat), [0, 0, mix(-1, 1, up)], size), dress)
  }
}
function face(
  out: Volumes,
  s: Subject,
  m: Puppet,
  k: { yaw: number },
  trunk: readonly number[],
  up: number,
  low: number,
  dress: Dress,
  size: number,
): Vec {
  const from = at([...trunk], nape)
  const want = s.look
    ? wrap(Math.atan2(s.look.y - from[1], s.look.x - from[0]) - m.angle)
    : 0.5 * Math.sin(m.time * 0.4 + m.seed)
  k.yaw = approach(k.yaw, Math.round(clamp(want, -1.4, 1.4) * 5) / 5, 6, m.dt)
  const twitch = 0.12 * Math.max(0, Math.sin(m.time * 2.3 + m.seed)) ** 6
  // 首を折って、顔を相手へ向ける。天井では頭が逆さに下がる。
  const head = frame(
    ...from,
    m.angle + k.yaw,
    mix(-0.15, 0.35 + low * 0.4, up),
    (up * 0.5 + twitch) * (k.yaw > 0 ? 1 : -1),
    size,
  )
  out.put(tenant('head'), head, dress)
  const gape = 0.25 + 0.55 * low + 0.05 * Math.sin(m.time * 1.7)
  out.put(tenant('jaw'), chain(head, frame(0.03, 0, 0.02, 0, gape)), dress)
  const sway = 0.07 * Math.sin(m.time * 1.1 + m.seed)
  for (const [i, [name, x, y, z]] of (
    [
      ['hair', -0.1, 0.05, 0.2],
      ['hair', -0.09, -0.06, 0.18],
      ['wisp', -0.02, 0.09, 0.2],
      ['wisp', -0.02, -0.095, 0.17],
      ['wisp', 0.05, 0.05, 0.26],
    ] as const
  ).entries())
    out.put(
      tenant(name),
      frame(
        ...at(head, [x, y, z]),
        m.angle + k.yaw + i * 1.3,
        sway + 0.05 * Math.sin(i),
        sway * 0.6,
        size,
      ),
      dress,
    )
  return at(head, [0.05, 0, 0.12])
}
function tatters(
  out: Volumes,
  m: Puppet,
  k: { swing: number },
  trunk: readonly number[],
  dress: Dress,
  size: number,
  floor: number,
) {
  for (const [i, [name, x, y, z]] of (
    [
      ['hem', 0.05, 0.1, -0.1],
      ['hem', 0.03, -0.12, -0.08],
      ['strip', 0.09, 0.14, 0.2],
      ['strip', 0.09, -0.13, 0.42],
      ['hem', -0.02, 0.02, -0.15],
      ['hem', 0.1, -0.04, 0.12],
      ['strip', 0.1, 0.1, 0.5],
    ] as const
  ).entries()) {
    const p = at([...trunk], [x, y, z]),
      room = clamp((p[2] - floor) / (lock[name] * size), 0.25, 1),
      f = frame(
        ...p,
        m.angle + (i % 2 ? 0.3 : -0.4),
        -k.swing + 0.05 * Math.sin(m.time * 1.2 + i),
        0.05 * Math.sin(m.time * 0.9 + i * 2),
        size,
      )
    out.put(
      tenant(name),
      f.map((v, j) => (j > 5 && j < 9 ? v * room : v)),
      dress,
    )
  }
}
export const lodger: Body = {
  draw,
  models: () => [{ aloft: 2.5 }, { aloft: 0 }, { dead: 3 }],
}
