import { clamp } from '../../../core/math.ts'
import { trait } from '../../../core/rng.ts'
import { gaze, type Puppet } from '../../core/puppet.ts'
import type { Vec } from '../../core/rig.ts'
import type { Dress, Volumes } from '../../core/volume.ts'
import { twitch } from '../../dead/gait.ts'
import type { Mind, Subject } from '../../subject.ts'
import {
  four,
  jolted,
  memoOf,
  mixed,
  nudge,
  posed,
  settle,
  swing,
  toppled,
  worn,
  type Memo,
  type Stance,
  type Swing,
} from './pose.ts'
import { roam, sway, type Sway } from './gait.ts'
import { build, show, type Built, type Parts, type Rig } from './rig.ts'

// 獣の一体を動かす共通の流れ。種類ごとに、立ち姿、走る姿、気分、動作だけを書く。
export type Mood = {
  s: Subject
  m: Puppet
  k: Memo
  t: number
  seed: number
  go: number
  trot: number
  gallop: number
  sway: Sway
  // 相手へ首を向ける角度。
  turn: number
  act: Swing
  // 個体ごとに時々起きる、短い引きつり。
  tic: number
}
export type Nature = {
  rig: Rig
  parts: Parts
  size: number
  dress: Dress
  stand: Stance
  // 全力疾走で伸ばす首と、足運びに合わせた揺れの大きさ。
  dash?: Partial<Stance>
  amp?: { rise?: number; pitch?: number; flex?: number; nod?: number }
  moods?: Partial<Record<Mind, (p: Stance, o: Mood) => Stance>>
  // 歩く間も含めて、いつも足す癖。
  habit?: (p: Stance, o: Mood) => Stance
  moves: Readonly<Record<string, (p: Stance, o: Mood) => Stance>>
  fall?: { fore: number; hind: number; reach: number; still?: boolean }
  // 倒れ方が横倒しでない種類。
  drop?: (base: Stance, o: Mood, since: number) => Stance
  // 彫像のように止まった姿と、その度合い。
  still?: readonly [Stance, number]
  look?: { notch: number; most: number }
  turning?: number
  skip?: readonly string[]
}
export type Shown = { built: Built; stance: Stance; mood: Mood; dress: Dress; live: boolean }
export const standing = (
  rig: Rig,
  neck: Vec,
  crest: Vec,
  head: Vec,
  tail: Vec,
  more: Partial<Stance> = {},
): Stance => ({
  at: [0, 0, rig.tall],
  turn: [0, 0, 0],
  waist: [0, 0, 0],
  neck,
  crest,
  head,
  jaw: 0,
  tail,
  feet: four((i): Vec => [...rig.tread.home[i], 0]),
  loose: [0, 0, 0, 0],
  toes: [0, 0, 0, 0],
  limp: 0,
  ...more,
})
export function living(out: Volumes, s: Subject, seconds: number, m: Puppet, n: Nature): Shown {
  const k = memoOf(m)
  m.size = n.size
  const dead = s.dead !== undefined
  const { trot, gallop } = roam(k, m, s, seconds, n.rig.tread, n.turning)
  const { notch = 0, most = 1.3 } = n.look ?? {}
  const turn = dead ? 0 : gaze(m, s, notch, most)
  const act = swing(s.act)
  const t = m.time,
    { seed, go } = m
  const o: Mood = {
    s,
    m,
    k,
    t,
    seed,
    go,
    trot,
    gallop: gallop * go,
    sway: sway(k, m, n.rig.tread.kind),
    turn,
    act,
    tic: twitch(t, seed, 5, 2.7),
  }
  const { tall } = n.rig
  let p = n.stand
  if (!dead || s.rise !== undefined) {
    const { rise = 1, pitch = 1, flex = 0.4, nod = 0.12 } = n.amp ?? {}
    if (n.dash) p = posed(p, n.dash, o.gallop)
    const w = o.sway
    const breath = Math.sin(t * (1.6 + trait(seed, 3)) + seed)
    p = nudge(p, {
      at: [0, 0.03 * tall * w.roll * 4, tall * (w.rise * rise + 0.006 * breath)],
      turn: [w.pitch * pitch, w.roll, 0],
      waist: [-w.flex * flex + 0.012 * breath, -w.roll * 0.6, 0.1 * w.roll],
      neck: [w.nod * nod, 0, 0],
      crest: [w.nod * nod * 0.7 + 0.02 * breath, 0, 0],
      head: [w.nod * nod * 0.4, 0, 0],
    })
    // 曲がるときは頭から曲がり、腰が遅れて付いてくる。
    const into = clamp(m.turn * 0.8, -0.7, 0.7)
    p = nudge(p, {
      turn: [0, into * 0.25 * go, 0],
      waist: [0, 0, -into * 0.6],
      neck: [0, 0, into * 0.5],
      crest: [0, 0, into * 0.7],
      head: [0, 0, into * 0.8],
    })
    const mind = s.mind ?? 'idle'
    if (!s.act) p = n.moods?.[mind]?.(p, o) ?? p
    p = nudge(p, { neck: [0, 0, turn * 0.45], crest: [0, 0, turn * 0.8], head: [0, 0, turn] })
    p = n.habit?.(p, o) ?? p
    if (s.act) p = n.moves[s.act.name]?.(p, o) ?? p
    if (n.still && !s.act) p = mixed(p, n.still[0], n.still[1])
    const h = clamp(((s.beat ?? 0) - 0.35) / 0.4)
    if (h > 0 && !s.act)
      p = nudge(
        p,
        {
          waist: [0.12, 0, 0],
          neck: [-0.4, 0, 0],
          crest: [-0.5, 0, 0],
          head: [-0.5, 0, 0],
          jaw: 0.4,
        },
        h,
      )
    p = settle(k, m, s.act?.name ?? (s.running ? 'run' : mind), s.act ? 0.12 : 0.35, p)
    p = jolted(p, s, m, tall)
    if (s.rise !== undefined) {
      const { reach, fore, hind } = n.fall ?? { reach: tall, fore: 0.2 * tall, hind: 0.4 * tall }
      const flat = toppled(p, s, 9, { half: n.rig.half, reach, fore, hind, still: true })
      p = mixed(flat, p, clamp(s.rise * 1.15) ** 2)
    }
  } else {
    if (k.mode !== 'dead') {
      k.mode = 'dead'
      k.from = k.last ?? p
    }
    const from = k.from ?? p
    const { reach, fore, hind, still } = n.fall ?? {
      reach: tall,
      fore: 0.2 * tall,
      hind: 0.4 * tall,
    }
    p =
      n.drop?.(from, o, s.dead!) ??
      toppled(from, s, s.dead!, { half: n.rig.half, reach, fore, hind, ...(still && { still }) })
    k.last = p
  }
  const built = build(n.rig, m, s, k, p)
  const dress = worn(n.dress, s)
  show(out, built, n.parts, dress, p, [...(n.skip ?? []), ...(s.lost ?? [])])
  return { built, stance: p, mood: o, dress, live: !dead }
}
