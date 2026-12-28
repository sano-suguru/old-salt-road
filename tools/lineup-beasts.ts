// 獣、小さな生き物、空を飛ぶ者の姿と動きを、ゲームと同じ投影で PNG に並べる。
import path from 'node:path'
import { Cast, register } from '../src/body/index.ts'
import { Volumes } from '../src/body/core/volume.ts'
import type { Mind, Subject } from '../src/body/subject.ts'
import { beasts } from '../src/body/foe/beasts.ts'
import { shapes } from './lineup.ts'
import { render, sheet } from './preview.ts'
import { usage } from './usage.ts'

usage(`node tools/lineup-beasts.ts <種類…> [--show=gaits,acts,moods,dirs,dead,seeds,line] [--k=48] [--night] [--mask]
  [--act=bite] [--frames=10] [--form=stone:1] [--aloft=2] [--speed=1.2] [--seed=1] [--wide=2 --tall=1.6] [--scale=2] [--out=名前]
gaits は歩く、速足、全力疾走、acts は全ての動作、line は全種類を人と並べる。行が場面、列が時刻か向き。`)

register(beasts)
type Card = {
  speeds: readonly number[]
  acts?: Record<string, readonly [number, number, number]>
  moods?: readonly Mind[]
  wide: number
  tall: number
  aloft?: number
}
const cards: Record<string, Card> = {
  hound: {
    speeds: [0.9, 2.2, 6.5],
    acts: { bite: [0.4, 0.12, 0.5], leap: [0.55, 0.4, 0.6], howl: [0.5, 1, 0.5] },
    moods: ['wary', 'eat', 'rest'],
    wide: 2.2,
    tall: 1.8,
  },
  wolf: {
    speeds: [0.9, 2.4, 7],
    acts: {
      slash: [0.5, 0.14, 0.5],
      leap: [0.6, 0.45, 0.7],
      bite: [0.45, 0.12, 0.5],
      howl: [0.6, 1.2, 0.5],
    },
    moods: ['wary', 'eat', 'flee'],
    wide: 3,
    tall: 2.8,
  },
  charger: {
    speeds: [1.3, 3.2, 9],
    acts: { rear: [0.7, 0.3, 0.6], kick: [0.5, 0.15, 0.6], crash: [0.05, 0.3, 1.6] },
    moods: ['wary', 'rest'],
    wide: 3.8,
    tall: 3.4,
  },
  stag: {
    speeds: [1.2, 3, 8.5],
    acts: { gore: [0.6, 0.16, 0.7], stamp: [0.3, 1.4, 0.3], bellow: [0.6, 1, 0.5] },
    moods: ['idle', 'notice', 'flee'],
    wide: 3.6,
    tall: 3.4,
  },
  kelpie: {
    speeds: [1.2, 3, 8],
    acts: { rear: [0.7, 0.3, 0.6], bite: [0.5, 0.14, 0.6], drag: [0.5, 1.2, 0.6] },
    moods: ['idle', 'chase'],
    wide: 3.8,
    tall: 3.4,
  },
  rat: {
    speeds: [0.6, 1.6, 4],
    acts: { bite: [0.3, 0.1, 0.4] },
    moods: ['idle', 'eat', 'flee'],
    wide: 1.1,
    tall: 0.8,
  },
  hare: { speeds: [0.5, 2, 6], moods: ['idle', 'eat', 'notice'], wide: 1.1, tall: 0.9 },
  dog: {
    speeds: [0.8, 2, 5],
    acts: { bark: [0.2, 0.7, 0.3] },
    moods: ['idle', 'rest', 'wary', 'chase'],
    wide: 2,
    tall: 1.5,
  },
  hen: { speeds: [0.3, 1, 2.4], moods: ['idle', 'eat', 'flee'], wide: 1.1, tall: 0.9 },
  crow: { speeds: [0.3, 1], moods: ['idle', 'eat', 'notice'], wide: 1.6, tall: 1.2, aloft: 0.5 },
  harpy: {
    speeds: [0.6, 1.4],
    acts: { shriek: [0.5, 0.9, 0.5], claw: [0.4, 0.14, 0.5], dive: [0.6, 0.6, 0.6] },
    moods: ['idle', 'eat', 'notice'],
    wide: 3.4,
    tall: 2.6,
    aloft: 1,
  },
  wyvern: {
    speeds: [0.9, 2.4],
    acts: {
      bite: [0.5, 0.14, 0.6],
      tail: [0.6, 0.3, 0.7],
      roar: [0.6, 1.1, 0.5],
      dive: [0.8, 0.8, 0.7],
      snatch: [0.6, 0.35, 0.6],
    },
    moods: ['idle', 'eat'],
    wide: 8,
    tall: 6,
    aloft: 1.2,
  },
  gargoyle: {
    speeds: [0.8, 2.4, 5],
    acts: { claw: [0.45, 0.14, 0.5], leap: [0.6, 0.5, 0.7], drop: [0.3, 0.5, 0.8] },
    moods: ['idle', 'wary'],
    wide: 3.2,
    tall: 2.8,
    aloft: 1,
  },
  leech: {
    speeds: [0.4],
    acts: { latch: [0.4, 0.2, 0.4] },
    moods: ['idle', 'eat'],
    wide: 2,
    tall: 1.2,
  },
  flies: { speeds: [1], moods: ['idle', 'flee'], wide: 2.6, tall: 2.4 },
}
const minds: readonly Mind[] = [
  'idle',
  'work',
  'wander',
  'wary',
  'notice',
  'chase',
  'rest',
  'eat',
  'flee',
]
const args = process.argv.slice(2)
const has = (n: string) => args.includes(`--${n}`)
const option = (n: string, d: string) =>
  args.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? d
const named = args.filter((a) => !a.startsWith('--'))
const kinds = named.length ? named : Object.keys(beasts)
const shows = option('show', option('act', '') ? 'acts' : 'gaits').split(',')
const k = Number(option('k', '48')),
  night = has('night'),
  mask = has('mask'),
  scale = Number(option('scale', '1')),
  seed = Number(option('seed', '1'))
const form = Object.fromEntries(
  option('form', '')
    .split(',')
    .filter(Boolean)
    .map((p) => [p.split(':')[0]!, Number(p.split(':')[1])]),
)
const asked = minds.find((v) => v === option('mind', ''))
const extra: Partial<Subject> = {
  ...(option('aloft', '') && { aloft: Number(option('aloft', '0')) }),
  ...(asked && { mind: asked }),
  ...(option('beat', '') && { beat: Number(option('beat', '0')) }),
  ...(option('stagger', '') && { stagger: Number(option('stagger', '0')) }),
  ...(has('hurt') && { hurt: 0.08 }),
}
const tiles: Uint8Array[] = []
// 1行。long 秒を cols 枚に分ける。at は時刻ごとの状態を返す。
function row(
  kind: string,
  size: readonly [number, number],
  cols: number,
  long: number,
  speed: number,
  at: (t: number) => Partial<Subject>,
  face = 35,
  number = seed,
) {
  const [w, h] = size
  const cast = new Cast(),
    angle = (face * Math.PI) / 180,
    way = angle + (Number(option('strafe', '0')) * Math.PI) / 180
  let next = 0
  for (let i = -45; next < cols; i++) {
    const t = i / 30
    const due = (next * long) / Math.max(1, cols)
    const shot = t + 1e-6 >= due
    const now = shot ? due : t
    const s: Subject = {
      id: 'a',
      kind,
      seed: number,
      x: Math.cos(way) * speed * now,
      y: Math.sin(way) * speed * now,
      z: 0,
      facing: angle,
      running: speed > 4 || has('run'),
      form,
      ...extra,
      ...at(now),
    }
    const out = new Volumes()
    cast.draw(out, s, now + 10)
    if (!shot) continue
    next++
    const tile = render(
      shapes(out, s.x, s.y),
      w,
      h,
      k,
      Math.PI / 6,
      { night, ground: !mask },
      w / 2,
      h * (cards[kind]?.aloft && s.aloft ? 0.82 : 0.72),
    )
    if (mask)
      for (let j = 0; j < tile.length; j += 3) {
        const empty = tile[j] === (night ? 0x14 : 0x55) && tile[j + 1] === (night ? 0x15 : 0x56)
        tile.fill(empty ? 0xc8 : 0x10, j, j + 3)
      }
    tiles.push(tile)
  }
}
for (const show of shows) {
  tiles.length = 0
  const frames = Number(option('frames', show === 'dirs' ? '8' : '10'))
  const cardsOf = kinds.map((q) => cards[q] ?? { speeds: [1], wide: 3, tall: 3 })
  const wide = Number(option('wide', String(Math.max(...cardsOf.map((c) => c.wide))))),
    tall = Number(option('tall', String(Math.max(...cardsOf.map((c) => c.tall)))))
  const size = [Math.round(wide * k), Math.round(tall * k)] as const
  const face = Number(option('face', '-8'))
  kinds.forEach((kind, n) => {
    const card = cardsOf[n]!
    const up = card.aloft && !form['stone'] ? card.aloft : 0
    if (show === 'gaits') {
      const own = option('speed', '')
      for (const v of own ? [Number(own)] : card.speeds)
        row(
          kind,
          size,
          frames,
          Math.min(1.2, (1.3 * wide * 0.42) / v + 0.12),
          v,
          () => ({ mind: v > 4 ? 'chase' : 'wander' }),
          face,
        )
      if (up) row(kind, size, frames, 0.9, 4, () => ({ aloft: up }), face)
    } else if (show === 'acts')
      for (const [name, [wind, hit, rest]] of Object.entries(card.acts ?? {})) {
        if (option('act', name) !== name) continue
        const whole = wind + hit + rest
        const high = ['dive', 'snatch', 'drop'].includes(name) ? up * 1.6 : 0
        row(
          kind,
          size,
          frames,
          whole * 1.1,
          0,
          (t) => ({
            mind: 'chase',
            aloft: high,
            ...(t >= 0 && t < whole && { act: { name, t, wind, hit, rest } }),
          }),
          face,
        )
      }
    else if (show === 'moods')
      for (const mind of card.moods ?? []) row(kind, size, frames, 3, 0, () => ({ mind }), face)
    else if (show === 'dirs')
      for (let i = 0; i < frames; i++) row(kind, size, 1, 1, 0, () => ({}), i * (360 / frames) + 10)
    else if (show === 'dead')
      row(kind, size, frames, 1.3, 0, (t) => (t >= 0 ? { dead: t } : { hurt: 1 }), face)
    else if (show === 'seeds')
      for (let i = 0; i < frames; i++) row(kind, size, 1, 1, 0, () => ({}), face, i)
    else if (show === 'line') row(kind, size, 1, 1, 0, () => ({}), face)
  })
  const file = path.resolve(
    'coverage/lineup',
    `beasts-${option('out', `${kinds.length > 4 ? 'all' : kinds.join('-')}-${show}${night ? '-night' : ''}${mask ? '-mask' : ''}-${k}`)}.png`,
  )
  const cols = Number(option('cols', String(show === 'line' ? 5 : frames)))
  sheet(file, tiles, size[0], size[1], cols, scale)
  console.log(file, `${size[0] * cols * scale}×${size[1] * Math.ceil(tiles.length / cols) * scale}`)
}
