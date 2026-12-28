import { clamp, ease as smooth } from '../../core/math.ts'
import { approach, type Puppet } from '../core/puppet.ts'
import { add, along, at, bone, chain, frame, reach, type Vec } from '../core/rig.ts'
import { trail } from '../core/sway.ts'
import type { Volumes } from '../core/volume.ts'
import type { Body } from '../index.ts'
import type { Drawn } from '../motion/human.ts'
import type { Subject } from '../subject.ts'
import { brute, lamps, pulsing, struck, type Shown } from './giant/brute.ts'
import { line, phased, play } from './giant/pose.ts'
import { memory } from './giant/step.ts'
import { acts, cycle, down, fall, reeling, stance, turned } from './giant/sexton-acts.ts'
import { hinge, organ, sextonBuild } from './giant/sexton.ts'

// 墓守。段階（form.phase）が進むと、直立した像の姿勢が崩れ、
// 血管の光輪が開き、三段階目では肋骨の脇から二本目の腕が出る。
type State = { phase: number; open: number; vein: number; low: number }
const recall = memory((): State => ({ phase: -1, open: 0, vein: 0, low: 0 }))
function draw(out: Volumes, s: Subject, seconds: number, m: Puppet): Drawn {
  const size = 3.9 * (s.size ?? 1)
  const k = recall(m)
  const live = s.dead === undefined
  const want = clamp(s.form?.['phase'] ?? 1, 1, 3)
  k.phase = k.phase < 0 ? want : approach(k.phase, want, 2.2, m.dt)
  // 胸が開いている間は膝をつき、胸を剣の届く高さまで下ろす。
  const spent =
    live && !!s.form?.['open'] && (!s.act || (s.act.name === 'pulse' && phased(s.act) > 2.1))
  k.low = approach(k.low, spent ? 1 : 0, spent ? 5 : 3, m.dt)
  const stand = stance(k.phase)
  const flip = s.seed % 2 === 0
  const name = s.act?.name ?? ''
  const stretch =
    s.act && name === 'reach'
      ? line(phased(s.act), [0.9, 0], [1.15, 1], [1.75, 0.9], [2.4, 0]) * 0.62
      : 0
  const shown = brute(out, s, seconds, m, {
    build: sextonBuild(k.phase > 2.5),
    size,
    dress: { wet: 0.15 },
    cycle,
    turning: 3,
    stance: (o, turn) => play(stand(o, turn), [{ t: 0 }, { t: 1, ...down }], smooth(k.low)),
    acts: flip ? turned : acts,
    stagger: reeling,
    fall,
    give: 0.5,
    lost: s.lost,
    long: flip ? [1 + stretch, 1] : [1, 1 + stretch],
  })
  const { p, u } = shown
  // 鼓動を打ち出した直後と、膝を突いている間は、胸が開いたままになる。
  let gape = clamp(s.form?.['open'] ?? 0)
  if (name === 'pulse')
    gape = Math.max(gape, line(u, [0, 0], [0.92, 0], [1.08, 1], [2.3, 1], [3, 0]))
  if (name === 'kneel')
    gape = Math.max(gape, line(u, [0, 0], [0.7, 0], [1.05, 0.9], [2.2, 0.9], [3, 0]))
  if (!live) gape = Math.max(gape, clamp(s.dead! * 3))
  k.open = approach(k.open, gape, 14, m.dt)
  k.vein = approach(k.vein, clamp(s.form?.['vein'] ?? 0), 3, m.dt)
  const core = chest(out, s, m, k, shown)
  halo(out, s, m, k, shown)
  mantle(out, m, k, shown)
  relics(out, m, shown)
  veins(out, s, k, shown)
  if (k.phase > 2.02 && !s.lost?.includes('arms')) second(out, m, k, shown)
  const face = at(p.head, [0.14, 0, 0.2])
  return lamps(shown.spots, live, k.open > 0.4 ? [core, core, face] : [core, face])
}
function chest(out: Volumes, s: Subject, m: Puppet, k: State, { p, dress, live }: Shown): Vec {
  const beat = live ? 0.05 * Math.sin(m.time * 5) ** 8 + 0.3 * pulsing(s) : -0.2
  const fly = 1.55 * smooth(k.open) + 0.08 * beat
  for (const i of [0, 1] as const) {
    const side = i ? 1 : -1
    out.put(
      organ(i ? 'gate1' : 'gate0'),
      chain(p.torso, frame(-0.01, hinge * side, 0, side * fly)),
      dress,
    )
  }
  const f = chain(
    p.torso,
    frame(0.03 + 0.05 * k.open, 0, 0.27, 0, 0.1, 0, 1.15 + beat + 0.18 * k.open),
  )
  out.put(organ(live ? 'heart' : 'still'), f, dress)
  return at(f, [0.1, 0, 0])
}
// 背から立つ血管の枝。中央ほど長く、段階が進むと数と開きが増える。
function halo(out: Volumes, s: Subject, m: Puppet, k: State, { p, dress, live, u }: Shown) {
  const bow = clamp(k.phase - 1),
    wild = clamp(k.phase - 2)
  const flare = live
    ? (s.act?.name === 'pulse'
        ? line(u, [0, 0], [0.92, -0.35], [1.1, 0.45], [2.1, 0.3], [3, 0])
        : 0) +
      0.12 * pulsing(s) -
      0.25 * struck(s)
    : -0.45 * clamp(s.dead! / 1.5)
  for (let i = -4; i <= 4; i++) {
    const n = Math.abs(i)
    const grown = n < 3 ? 1 : n === 3 ? bow : wild
    if (grown < 0.05) continue
    const spread = i * (0.37 + 0.02 * bow + 0.02 * wild) * (1 + 0.5 * flare)
    const size = (0.98 - 0.085 * n) * (0.82 + 0.12 * bow + 0.12 * wild) * grown * (1 + 0.25 * flare)
    const sway = 0.035 * Math.sin(m.time * 1.3 + i * 1.9)
    const f = chain(
      p.torso,
      frame(
        -0.15,
        i * 0.035,
        0.44 - n * 0.045,
        0,
        -0.42 - 0.9 * Math.min(0, flare) * -1 + sway,
        spread,
        size,
      ),
    )
    const swayed = trail(m.bobs, `h${i}`, f, [0, 0, 0], [0, 0, 0.5], m.dt, 90, 7, 0.4)
    out.put(
      organ(!live ? 'withered' : n % 2 ? 'branch1' : 'branch0'),
      i < 0 ? chain(swayed, frame(0, 0, 0, Math.PI)) : swayed,
      dress,
    )
  }
}
// 引きずる膜。床に着いた分だけ縮める。
function mantle(out: Volumes, m: Puppet, k: State, { p, root, dress, live }: Shown) {
  for (let i = -4; i <= 4; i++) {
    // 外側の布は肩を越えて前へ掛かり、体の脇を隠す。
    const from = at(p.torso, [-0.13 + 0.013 * i * i, i * 0.09, 0.5 - 0.003 * i * i])
    const n = Math.max(0.12, (from[2] - root[11]! - 0.03) / (1.62 * p.size))
    const lean = 0.05 + 0.1 * m.go + 0.03 * Math.sin(m.time * 0.8 + i)
    const f = chain(
      [...root.slice(0, 9), ...from],
      frame(0, 0, 0, -i * 0.19, lean, i * (0.06 + 0.05 * clamp(k.phase - 1))),
    )
    const s = trail(m.bobs, `t${i}`, f, [0, 0, 0], [0, 0, -0.9], m.dt, 14, 3.2, 1.1)
    out.put(
      organ(i % 2 || !live ? 'train1' : 'train0'),
      s.map((v, j) => (j > 5 && j < 9 ? v * Math.min(1.08, n) : v)),
      dress,
    )
  }
}
// 腰と肩に下げた、人の頭骨の束。
const hung: readonly (readonly [on: 'hips' | 'torso', at: Vec, n: 0 | 1])[] = [
  ['hips', [0.17, -0.12, 0.05], 0],
  ['hips', [0.18, 0.09, 0.03], 1],
  ['hips', [0, 0.2, 0.04], 0],
  ['hips', [-0.02, -0.21, 0.05], 1],
  ['hips', [-0.12, 0.12, 0.05], 1],
  ['torso', [-0.05, -0.42, 0.55], 1],
  ['torso', [0.1, 0.36, 0.5], 0],
]
function relics(out: Volumes, m: Puppet, { p, root, dress }: Shown) {
  const upright = root.slice(0, 9).map((v) => v / p.size)
  for (const [i, [on, from, n]] of hung.entries()) {
    const f = chain([...upright, ...at(p[on], from)], frame(0, 0, 0, i * 1.1, 0, 0))
    // 床に着く分は、横へ流す。
    const swayed = trail(m.bobs, `k${i}`, f, [0, 0, 0], [0, 0, -1], m.dt, 22, 2.2, 0.9)
    out.put(organ(n ? 'keepsake1' : 'keepsake0'), swayed, dress)
  }
}
// 主人公が使った血の分だけ、管が手足を覆っていく。
function veins(out: Volumes, s: Subject, k: State, { p, root, dress, live }: Shown) {
  if (!live || k.vein < 0.04) return
  const ahead = along(root, [1, 0, 0])
  const runs: [string, Vec, Vec][] = []
  for (const i of [0, 1] as const) {
    const [knee, ankle] = p.legs[i]
    const wrist = at(p.hands[i], [0, 0, 0]),
      elbow = at(p.hands[i], [0, 0, 0.5])
    runs.push([i ? 'armR' : 'armL', elbow, wrist])
    runs.push(['legs', at(p.hips, [0, i ? 0.13 : -0.13, 0]), knee])
    runs.push([i ? 'armR' : 'armL', at(p.torso, [-0.03, i ? 0.31 : -0.31, 0.5]), elbow])
    runs.push(['legs', knee, ankle])
  }
  // 腕の先から始めて、体の中心へ進む。
  runs.forEach(([part, a, b], i) => {
    const t = clamp(k.vein * 5 - Math.floor(i / 2) * 1.1)
    if (t < 0.05 || s.lost?.includes(part)) return
    out.put(
      organ('vine'),
      bone(b, a, ahead, p.size).map((v, j) => (j > 5 && j < 9 ? v * t : v)),
      dress,
    )
  })
}
// 三段階目に脇から出る細い腕。前へ差し出し、手を開いたまま小刻みに探る。
function second(out: Volumes, m: Puppet, k: State, { p, root, dress, live, u }: Shown) {
  const grown = smooth(clamp(k.phase - 2))
  const body = sextonBuild(false).parts
  const size = p.size * 0.74 * grown
  for (const i of [0, 1] as const) {
    const side = i ? 1 : -1
    const from = at(p.torso, [-0.02, 0.2 * side, 0.2])
    const t = m.time * 0.9 + i * 2.4
    const push = live ? Math.sin(Math.PI * clamp(u / 2.4)) : 0
    const aim = live
      ? at(root, [
          0.42 + 0.06 * Math.sin(t) + 0.25 * push,
          side * (0.62 + 0.05 * Math.sin(t * 1.4)),
          1.0 + 0.08 * Math.sin(t * 0.7) + 0.1 * push,
        ])
      : at(root, [0.3, side * 0.75, 0.08])
    const [elbow, wrist] = reach(from, aim, 0.5 * size, 0.55 * size, along(root, [-0.6, side, 0.5]))
    const ahead = along(root, [1, 0, 0])
    out.put(body.arms[i], bone(from, elbow, ahead, size), dress)
    out.put(body.open[i], bone(elbow, wrist, add(ahead, [0, 0, 0.3]), size), dress)
  }
}
export const sexton: Body = {
  draw,
  models: () => [{ form: { vein: 1 } }, { form: { phase: 3 } }, { form: { phase: 3 }, dead: 2 }],
}
