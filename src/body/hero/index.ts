import type { Placed } from '../core/figure.ts'
import { clamp } from '../../core/math.ts'
import { breathe } from '../motion/live.ts'
import { human, type Drawn, type Look } from '../motion/human.ts'
import { settled, type Puppet } from '../core/puppet.ts'
import { chain, frame } from '../core/rig.ts'
import type { Dress, Volumes } from '../core/volume.ts'
import { husk, type Husk } from '../dead/risen.ts'
import { knifeSheath, quiver, shafts, spare, sheathAt } from '../gear/bow.ts'
import { loot, lootAt } from '../gear/loot.ts'
import type { Subject } from '../subject.ts'
import { dressed, type Outfit } from './common.ts'
import { headsman } from './headsman.ts'
import { hunter } from './hunter.ts'
import { knight } from './knight.ts'
import { acts, bearing, drag, ways } from './risen.ts'
import { robber } from './robber.ts'

const outfits: Readonly<Record<string, Outfit>> = { knight, headsman, hunter, robber }
export const heroes = Object.keys(outfits)
const dress: Dress = { hair: 0x67615f, cloth: 0x2a2930, trim: 0x2a2930, skin: 0x967262 }

const kits: Readonly<
  Record<string, (out: Volumes, p: Placed, dress: Dress, s: Subject, m: Puppet) => void>
> = {
  hunter: (out, p, d, s) => {
    out.put(knifeSheath(s.right?.item === 'knife'), chain(p.hips, sheathAt), d)
    if (s.right?.item !== 'bow' && s.back?.item !== 'bow') return
    const at = chain(p.torso, frame(-0.17, 0.05, 0.2, 0, 0, 0.45))
    out.put(quiver(), at, d)
    for (const v of shafts.slice(0, s.arrows)) out.put(spare(), chain(at, v), d)
  },
  robber: (out, p, d, s, m) => {
    // 倒れると袋の紐が切れ、体の横へ転がる。
    const loose = clamp(((s.dead ?? 0) - 0.4) / 0.4)
    out.put(
      loot(),
      loose > 0.5 || (s.act?.name === 'sleep' && settled(m) > 0.6)
        ? chain(p.root, frame(-0.42, -0.62, 0.17, 0.7, 1.2))
        : chain(p.torso, lootAt),
      d,
    )
  },
}
const made = new Map<string, Look>()
function look(kind: string, vein: number, lit: boolean): Look {
  const key = `${kind}/${vein}${lit ? 'lit' : ''}`
  let own = made.get(key)
  if (!own) {
    const o = outfits[kind]!
    const extra = kits[kind]
    own = { build: dressed(o, vein, lit), size: o.size, dress, ...(extra && { extra }) }
    made.set(key, own)
  }
  return own
}
const husks = new Map<string, Husk>()
function fallen(kind: string): Husk {
  let own = husks.get(kind)
  if (!own) {
    const o = outfits[kind]!,
      extra = kits[kind],
      way = ways[kind]!
    own = {
      build: dressed(o, 3, true),
      size: o.size,
      dress: { ...dress, skin: 0x77757a },
      pace: 0.8,
      way,
      dash: 0,
      walk: drag(way),
      acts,
      extra: (out, p, d, s, m) => {
        extra?.(out, p, d, s, m)
        bearing(out, p, d, s, m)
      },
    }
    husks.set(kind, own)
  }
  return own
}
export function hero(out: Volumes, s: Subject, seconds: number, m: Puppet): Drawn {
  if (s.form?.['risen'])
    return husk(out, s, m, { ...fallen(s.kind), grip: [!!s.left, !!s.right] }, seconds)
  const vein = Math.round(clamp(s.vein ?? 0, 0, 4))
  // 血管は脈に合わせて光る。段階が進むほど、光っている時間が長い。
  const pulse = breathe(m.air * 2.2 + 0.2)
  return human(out, s, m, look(s.kind, vein, vein > 0 && pulse > 0.75 - vein * 0.13), seconds)
}
